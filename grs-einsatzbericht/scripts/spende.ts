import {cpSync, existsSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {FPS, MARKE, SPENDE} from '../src/config';
import type {SpendeDaten} from '../src/typen';
import {rendereFilm} from './lib/film';
import {ladeMarke, type Marke} from './lib/marke';
import {bereiteLogo, bereiteMedium, legeSchriftAb, leseAkzent} from './lib/medien';
import {rendere3d, STANDARD_GL} from './lib/rendern3d';
import {schneideStimme} from './lib/schnitt';
import {ladeSpendeText, planeSpende, pruefeBreite} from './lib/spende';
import {baueSpendenmusik} from './lib/spendenmusik';
import {setzeStimme} from './lib/stimmplan';
import {bereiteStimme, dekodiere, schreibeWav, type Stimme} from './lib/ton';
import {AUSGABE, Bedienfehler, BUILD, EINGABE, finde, freierName, info, PUBLIC, schritt, tagIso, warnungen, WURZEL, zeigeFehler} from './lib/werkzeug';
import {transkribiere} from './lib/whisper';

/**
 * "Jeder Auftrag hilft doppelt".
 *   npm run spende               Video
 *   npm run spende -- --bilder   nur vier Standbilder zum Freigeben
 * Die Marke steht als "brand" in input/script.json.
 */
const {values: optionen} = parseArgs({
  options: {
    bilder: {type: 'boolean', default: false},
    /** halbe Aufloesung zum schnellen Pruefen */
    schnell: {type: 'boolean', default: false},
  },
});

const LOGO = 'medien/logo-spende.png';
const chromiumOptions = {gl: STANDARD_GL};

const bereiteSpende = async (marke: Marke): Promise<SpendeDaten> => {
  schritt('Eingaben prüfen');
  const text = ladeSpendeText();
  legeSchriftAb();
  cpSync(path.join(WURZEL, 'assets'), PUBLIC, {recursive: true});
  await bereiteLogo(marke.logo, path.basename(LOGO));
  // Die Kleidung bleibt blau wie im Spuelen-Video, egal welche Marke darauf steht
  const kleidung = await leseAkzent(finde(EINGABE, MARKE.logo) ?? marke.logo);

  schritt('Stimme und Untertitel');
  const aufnahme = finde(EINGABE, 'spende-voiceover.mp3');
  let stimme: Stimme | null = null;
  let gehoert = null;
  if (aufnahme) {
    const roh = await transkribiere(aufnahme, ['München'], {datei: path.join(EINGABE, 'spende-untertitel.json'), hinweis: SPENDE.whisper});
    const {spur, woerter} = schneideStimme(await dekodiere(aufnahme), roh, [], [], 0.3);
    stimme = bereiteStimme(spur);
    gehoert = woerter;
  } else info('input/spende-voiceover.mp3 fehlt – Texteinblendungen mit ruhiger Musik.');
  const plan = planeSpende(text, gehoert, stimme?.dauer);
  const {szenen, endeAb, gesamtFrames, stuecke, untertitel, von} = plan;
  pruefeBreite(untertitel);

  schritt('Ton mischen');
  const teilung = von('spende-stadt') + SPENDE.teilung;
  schreibeWav(
    path.join(PUBLIC, 'spende-musik.wav'),
    baueSpendenmusik({gesamtFrames, endeAb, teilung, spricht: (f) => stuecke.some((s) => f >= s.frame && f < s.frame + (s.bis - s.von) * FPS)}),
  );
  if (stimme) schreibeWav(path.join(PUBLIC, 'spende-stimme.wav'), setzeStimme(stimme.spur, stuecke, gesamtFrames));

  const daten: SpendeDaten = {
    gesamtFrames, endeAb,
    marke: {kurz: marke.name.toLocaleUpperCase('de-DE'), zeile: marke.zeile, fusszeile: marke.fusszeile, logo: LOGO},
    ort: text.ort, fern: text.fern, hook: plan.hook, landung: plan.landung, kleidung,
    szenen: szenen.map((s) => ({...s, medium: null})),
    untertitel,
    toene: [
      {datei: 'zischen', ab: 0, laut: 0.3},
      {datei: 'hit', ab: SPENDE.blitz, laut: 0.45},
      {datei: 'shine', ab: SPENDE.blitz + 5, laut: 0.45},
      {datei: 'shine', ab: von('spende-aufstieg') + 6, laut: 0.3},
      {datei: 'sternfall', ab: teilung - 4, laut: 0.4},
      {datei: 'shine', ab: teilung, laut: 0.45},
      {datei: 'shine', ab: von('spende-fenster') + SPENDE.fensterAn, laut: 0.22},
      {datei: 'hit', ab: endeAb + 2, laut: 0.3},
      {datei: 'shine', ab: endeAb + 12, laut: 0.35},
    ],
    audio: {stimme: stimme ? 'spende-stimme.wav' : null, musik: 'spende-musik.wav'},
  };
  info(`Gesamtlänge ${(gesamtFrames / FPS).toFixed(1)} s`);
  return daten;
};

/** Vier Standbilder zum Freigeben. Fehlende Clips werden direkt aus der 3D-Szene gerechnet. */
const zeigeBilder = async (daten: SpendeDaten) => {
  schritt('Standbilder rendern');
  const szene = (name: string) => daten.szenen.find((s) => s.name === name)!;
  const bilder: [string, number][] = [
    ['1_hook', SPENDE.blitz + 34],
    ['2_lichter-ueber-muenchen', szene('spende-stadt').von + SPENDE.teilung + 30],
    ['3_in-muenchen-und-weltweit', szene('spende-abschluss').von - 10],
    ['4_abschluss', daten.endeAb - 12],
  ];
  const ordner = path.join(AUSGABE, 'spende_bilder');
  mkdirSync(ordner, {recursive: true});
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  await ensureBrowser({browserExecutable});
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  await Promise.all(
    bilder.map(async ([name, frame]) => {
      const puppeteerInstance = await openBrowser('chrome', {browserExecutable, chromiumOptions});
      const composition = await selectComposition({serveUrl, id: 'Spende', inputProps: daten, puppeteerInstance, chromiumOptions});
      await renderStill({serveUrl, composition, inputProps: daten, puppeteerInstance, chromiumOptions, frame, output: path.join(ordner, `${name}.png`), logLevel: 'error', timeoutInMilliseconds: 200_000});
      info(`out/spende_bilder/${name}.png`);
      await puppeteerInstance.close({silent: true});
    }),
  );
  rmSync(serveUrl, {recursive: true, force: true});
};

const main = async () => {
  const start = Date.now();
  const marke = ladeMarke();
  const daten = await bereiteSpende(marke);
  const mitLogo = SPENDE.szenen.filter((s) => 'figur' in s).map((s) => s.name as string);
  const ordner = (name: string) => (mitLogo.includes(name) ? marke.ordner : path.join(EINGABE, 'ki'));
  const clip = (name: string) => path.join(ordner(name), `${name}.mp4`);
  if (!optionen.bilder) {
    const fehlen = daten.szenen.map((s) => s.name).filter((n) => !existsSync(clip(n)));
    const eigene = fehlen.filter((n) => mitLogo.includes(n));
    const uebrige = fehlen.filter((n) => !mitLogo.includes(n));
    if (uebrige.length) await rendere3d(uebrige, {proben: 5});
    if (eigene.length) await rendere3d(eigene, {proben: 5, ordner: marke.ordner, logo: LOGO});
  }
  for (const s of daten.szenen) if (existsSync(clip(s.name))) s.medium = await bereiteMedium(clip(s.name));
  writeFileSync(path.join(BUILD, 'spende.json'), JSON.stringify(daten, null, 2));
  if (optionen.bilder) {
    await zeigeBilder(daten);
    if (warnungen.length) console.log(`\nHinweise:\n${warnungen.map((w) => `  ⚠️  ${w}`).join('\n')}`);
    return;
  }
  if (!daten.szenen.every((s) => s.medium)) throw new Bedienfehler('Es fehlen Clips.');
  const ziel = freierName(`spende_${marke.name.toLowerCase()}_${tagIso()}${optionen.schnell ? '_vorschau' : ''}`);
  await rendereFilm({id: 'Spende', inputProps: daten, ziel, schnell: optionen.schnell, start, lufs: SPENDE.lufs});
};

main().catch(zeigeFehler);
