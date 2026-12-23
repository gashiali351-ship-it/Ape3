import {cpSync, existsSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import {FPS, MARKE, TEASER} from '../src/config';
import type {TeaserDaten} from '../src/typen';
import {baueAmbient} from './lib/ambient';
import {rendereFilm} from './lib/film';
import {bereiteLogo, bereiteMedium, legeSchriftAb, leseAkzent} from './lib/medien';
import {rendere3d, STANDARD_GL} from './lib/rendern3d';
import {schneideStimme} from './lib/schnitt';
import {setzeStimme} from './lib/stimmplan';
import {countdown, ladeTeaserText, planeTeaser, ticken} from './lib/teaser';
import {bereiteStimme, dekodiere, schreibeWav, type Stimme} from './lib/ton';
import {AUSGABE, Bedienfehler, BUILD, EINGABE, finde, freierName, info, PUBLIC, schritt, tagIso, warne, warnungen, WURZEL, zeigeFehler} from './lib/werkzeug';
import {transkribiere} from './lib/whisper';

/**
 * Teaser "Aus GRS wird etwas Neues".
 *   npm run teaser                        Video mit heutigem Datum und Countdown
 *   npm run teaser -- --bilder            nur fuenf Standbilder
 *   npm run teaser -- --datum 27.12.2026  Version fuer einen anderen Tag
 */
const {values: optionen} = parseArgs({
  options: {
    datum: {type: 'string'},
    bilder: {type: 'boolean', default: false},
    /** halbe Aufloesung zum schnellen Pruefen */
    schnell: {type: 'boolean', default: false},
  },
});

const deutsch = (iso: string) => iso.split('-').reverse().join('.');

const bereiteTeaser = async (datum: string): Promise<TeaserDaten> => {
  schritt('Eingaben prüfen');
  const text = ladeTeaserText();
  const zaehler = countdown(datum, text.zieldatum);
  info(`${datum}: ${zaehler}`);
  legeSchriftAb();
  cpSync(path.join(WURZEL, 'assets'), PUBLIC, {recursive: true});
  const logo = finde(EINGABE, MARKE.logo);
  if (!logo) throw new Bedienfehler(`input/${MARKE.logo} fehlt.`);
  await bereiteLogo(logo);
  const kleidung = await leseAkzent(logo);

  schritt('Stimme und Untertitel');
  const aufnahme = finde(EINGABE, 'teaser-voiceover.mp3');
  let stimme: Stimme | null = null;
  let gehoert = null;
  if (aufnahme) {
    const roh = await transkribiere(aufnahme, ['München'], {datei: path.join(EINGABE, 'teaser-untertitel.json'), hinweis: TEASER.whisper});
    const {spur, woerter} = schneideStimme(await dekodiere(aufnahme), roh, [], [], 0.3);
    stimme = bereiteStimme(spur);
    gehoert = woerter;
  } else warne('input/teaser-voiceover.mp3 fehlt – der Teaser läuft ohne Stimme, die Untertitel nach geschätztem Sprechtempo.');
  const plan = planeTeaser(text, gehoert, stimme?.dauer);
  const {szenen, endeAb, gesamtFrames, stuecke} = plan;

  schritt('Ton mischen');
  const turm = szenen.at(-1)!.von;
  const muetze = szenen.at(-2)!.von;
  const stern = turm + TEASER.stern;
  schreibeWav(
    path.join(PUBLIC, 'teaser-ambient.wav'),
    baueAmbient({
      gesamtFrames, endeAb, tippenAb: endeAb + TEASER.tippenAb, hoehepunkt: stern, spannungAb: muetze + TEASER.muetzeAb,
      spricht: (f) => stuecke.some((s) => f >= s.frame && f < s.frame + (s.bis - s.von) * FPS),
    }),
  );
  if (stimme) schreibeWav(path.join(PUBLIC, 'teaser-stimme.wav'), setzeStimme(stimme.spur, stuecke, gesamtFrames));

  const datumFertig = endeAb + TEASER.tippenAb + text.zieldatum.length * TEASER.tippTakt;
  const film = [
    {datei: 'zischen', ab: TEASER.blitz - 11, laut: 0.5},
    {datei: 'hit', ab: TEASER.blitz, laut: 0.62},
    {datei: 'schlag', ab: TEASER.blitz, laut: 0.36},
    ...ticken(szenen),
    {datei: 'schalter', ab: szenen.find((s) => s.name === 'teaser-schluessel')!.von + 16, laut: 0.5},
    {datei: 'hit', ab: muetze + TEASER.muetzeAb, laut: 0.7},
    {datei: 'zischen', ab: turm + 6, laut: 0.35},
    {datei: 'shine', ab: stern - 2, laut: 0.7},
    // klingt ueber das Ende hinaus und nimmt den Stern mit hinunter zum Datum
    {datei: 'sternfall', ab: endeAb - 6, laut: 0.75},
  ];
  const ende = [
    ...[...text.zieldatum].map((_, i) => ({datei: 'tipp', ab: endeAb + TEASER.tippenAb + i * TEASER.tippTakt, laut: 0.42})),
    {datei: 'hit', ab: datumFertig, laut: 0.3},
    {datei: 'shine', ab: datumFertig + 13, laut: 0.35},
    {datei: 'zischen', ab: datumFertig + 34, laut: 0.25},
  ];

  const daten: TeaserDaten = {
    gesamtFrames, endeAb,
    links: `${text.ort}  ${datum}`,
    countdown: zaehler,
    hook: text.hook, zieldatum: text.zieldatum, spruch: text.spruch, folgen: text.folgen,
    kleidung,
    szenen: szenen.map((s) => ({...s, medium: null})),
    untertitel: plan.untertitel,
    toene: [...film, ...ende],
    audio: {stimme: stimme ? 'teaser-stimme.wav' : null, ambient: 'teaser-ambient.wav'},
  };
  info(`Gesamtlänge ${(gesamtFrames / FPS).toFixed(1)} s`);
  return daten;
};

/** Fuenf Standbilder zum Freigeben. Fehlende Clips werden direkt aus der 3D-Szene gerechnet. */
const zeigeBilder = async (daten: TeaserDaten) => {
  schritt('Standbilder rendern');
  const ab = (name: string) => daten.szenen.find((s) => s.name === name)!.von;
  const bilder: [string, number][] = [
    ['1_hook', TEASER.blitz + 27],
    ['2_fenster-mit-turm', ab('teaser-fenster') + 64],
    ['3_muetze-ab', ab('teaser-muetze') + 97],
    ['4_leuchtender-turm', ab('teaser-turm') + TEASER.stern + 6],
    ['5_datum', daten.gesamtFrames - 12],
  ];
  const ordner = path.join(AUSGABE, 'teaser_bilder');
  mkdirSync(ordner, {recursive: true});
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  const chromiumOptions = {gl: STANDARD_GL};
  await ensureBrowser({browserExecutable});
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  await Promise.all(
    [0, 1, 2].map(async (k) => {
      const puppeteerInstance = await openBrowser('chrome', {browserExecutable, chromiumOptions});
      const composition = await selectComposition({serveUrl, id: 'Teaser', inputProps: daten, puppeteerInstance, chromiumOptions});
      for (const [name, frame] of bilder.filter((_, i) => i % 3 === k)) {
        await renderStill({serveUrl, composition, inputProps: daten, puppeteerInstance, chromiumOptions, frame, output: path.join(ordner, `${name}.png`), logLevel: 'error', timeoutInMilliseconds: 120_000});
        info(`out/teaser_bilder/${name}.png`);
      }
      await puppeteerInstance.close({silent: true});
    }),
  );
  rmSync(serveUrl, {recursive: true, force: true});
};

const main = async () => {
  const start = Date.now();
  const datum = optionen.datum ?? deutsch(tagIso());
  const daten = await bereiteTeaser(datum);
  const clip = (name: string) => path.join(EINGABE, 'ki', `${name}.mp4`);
  if (!optionen.bilder) {
    const fehlen = daten.szenen.map((s) => s.name).filter((n) => !existsSync(clip(n)));
    if (fehlen.length) await rendere3d(fehlen, {proben: 5});
  }
  for (const s of daten.szenen) if (existsSync(clip(s.name))) s.medium = await bereiteMedium(clip(s.name));
  writeFileSync(path.join(BUILD, 'teaser.json'), JSON.stringify(daten, null, 2));
  if (optionen.bilder) {
    await zeigeBilder(daten);
    if (warnungen.length) console.log(`\nHinweise:\n${warnungen.map((w) => `  ⚠️  ${w}`).join('\n')}`);
    return;
  }
  const ziel = freierName(`teaser_${datum.split('.').reverse().join('-')}${optionen.schnell ? '_vorschau' : ''}`);
  await rendereFilm({id: 'Teaser', inputProps: daten, ziel, schnell: optionen.schnell, start, lufs: TEASER.lufs});
};

main().catch(zeigeFehler);
