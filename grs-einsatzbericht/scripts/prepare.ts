import {copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {FPS, MARKE, ZEIT} from '../src/config';
import {clipTempo} from '../src/tempo';
import type {Figurspur, Medium, Punkt, Szene, VideoDaten} from '../src/typen';
import {bereiteFigurspur, findeGlanzpunkte} from './lib/figur';
import {bereiteLogo, bereiteMedium, leseAkzent} from './lib/medien';
import {findeOrt} from './lib/orte';
import {istClip, ladeSkript} from './lib/skript';
import {bereiteMusik, bereiteStimme, schreibeWav} from './lib/ton';
import {baueUntertitel} from './lib/untertitel';
import {Bedienfehler, BUILD, EINGABE, finde, info, PUBLIC, schritt, warne, WURZEL} from './lib/werkzeug';
import {transkribiere} from './lib/whisper';
import {planeSzenen, rasteIntro, schnittstellen} from './lib/zeitplan';

const heute = () =>
  new Intl.DateTimeFormat('de-DE', {day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin'}).format(new Date());

export const legeSchriftAb = () => {
  mkdirSync(path.join(PUBLIC, 'schrift'), {recursive: true});
  for (const g of [500, 600, 700, 800]) {
    copyFileSync(
      path.join(WURZEL, 'node_modules/@fontsource/inter/files', `inter-latin-${g}-normal.woff2`),
      path.join(PUBLIC, 'schrift', `inter-${g}.woff2`),
    );
  }
  // Manga-Schrift fuer Zahlen-Momente und Panel-Label
  copyFileSync(
    path.join(WURZEL, 'node_modules/@fontsource/bangers/files/bangers-latin-400-normal.woff2'),
    path.join(PUBLIC, 'schrift', 'bangers.woff2'),
  );
};

/** Liest /input, bereitet alles auf und schreibt build/video.json. */
export const bereiteVor = async (optionen: {datum?: string} = {}): Promise<VideoDaten> => {
  schritt('Eingaben prüfen');
  const {szenen: skript, datum} = ladeSkript();
  const pflicht = (name: string) => {
    const pfad = finde(EINGABE, name);
    if (!pfad) throw new Bedienfehler(`input/${name} fehlt.`);
    return pfad;
  };
  const voiceover = pflicht('voiceover.mp3');
  const logo = pflicht(MARKE.logo);
  const musikDatei = finde(EINGABE, 'musik.mp3');
  if (!musikDatei) warne('input/musik.mp3 fehlt – das Video wird ohne Musik gerendert.');

  legeSchriftAb();
  cpSync(path.join(WURZEL, 'assets'), PUBLIC, {recursive: true});

  schritt('Bilder und Clips aufbereiten');
  const cache = new Map<string, Medium>();
  const lade = async (datei: string, ab = 0) => {
    const schluessel = `${datei}@${ab}`;
    if (!cache.has(schluessel)) cache.set(schluessel, await bereiteMedium(datei, ab));
    return cache.get(schluessel)!;
  };
  /** Fehlt die Datei, gibt es kein Medium: die Szene zeigt dann ihren Platzhalter. */
  const medium = async (s: {datei: string; fehlt: boolean; ab?: number}) => (s.fehlt ? undefined : lade(s.datei, s.ab));
  for (const s of skript) {
    await medium(s);
    if (s.paar && !s.paarFehlt) await lade(s.paar);
  }
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  const fehlende = skript.flatMap((s) => [...(s.fehlt ? [s.anzeige] : []), ...(s.paarFehlt ? [`input/fotos/${path.basename(s.paar!)}`] : [])]);
  info(`${cache.size} Clips und Fotos bereit${fehlende.length ? `, ${fehlende.length} fehlen` : ''}`);
  for (const datei of fehlende) warne(`${datei} fehlt – an der Stelle steht ein Platzhalter.`);

  schritt('Stimme und Untertitel');
  const stimme = await bereiteStimme(voiceover);
  if (stimme.dauer < 30 || stimme.dauer > 80) {
    warne(`Sprachaufnahme ist ${stimme.dauer.toFixed(0)} s lang – gedacht sind 30–80 s.`);
  }
  const alsWort = (ort: string) => ort.toLocaleLowerCase('de-DE').replace(/(^|[\s-])\p{L}/gu, (b) => b.toLocaleUpperCase('de-DE'));
  const woerter = await transkribiere(voiceover, skript.map((s) => alsWort(s.ort)));

  schritt('Zeitplan');
  const outroStart = Math.max(
    ZEIT.stimmeStart + Math.ceil(stimme.ende * FPS) + ZEIT.nachStimme,
    ZEIT.intro + 2 * FPS,
  );
  const gesamtFrames = outroStart + ZEIT.outro;
  // Geschnitten wird dort, wo der Untertitel zum naechsten Satz springt
  const untertitel = baueUntertitel(woerter, ZEIT.stimmeStart, outroStart);
  const stellen = schnittstellen(untertitel);
  const introFrames = rasteIntro(stellen);
  const plan = planeSzenen(skript, woerter, stellen, introFrames, outroStart);

  const EFFEKTNAME = {speed: 'Speedlines', fahrt: 'Speedlines (Fahrt)', aura: 'Aura', glanz: 'Sparkles'} as const;
  const szenen: Szene[] = [];
  for (const [i, s] of skript.entries()) {
    const m = await medium(s);
    const paar = s.paar && !s.paarFehlt ? await lade(s.paar) : undefined;
    const name = `Szene ${s.nr} (${path.basename(s.datei)})`;
    const laenge = plan[i].dauer + plan[i].nachlauf;

    // Fehlt etwas, zeigt die Szene einen Platzhalter – mit dem, was im Skript steht und was dort gesprochen wird
    let platzhalter: Szene['platzhalter'];
    const fehltPaar = Boolean(s.paar && s.paarFehlt);
    if (s.fehlt || fehltPaar) {
      const gesprochen = woerter
        .filter((w) => {
          const f = Math.round(w.von * FPS) + ZEIT.stimmeStart;
          return f >= plan[i].von - 1 && f < plan[i].von + plan[i].dauer - 1;
        })
        .map((w) => w.text)
        .join(' ');
      // auf der Karte steht die Datei, die fehlt: die der Szene, sonst das Vorher-Foto fuer den Wischer
      const fehlt = s.fehlt ? s.anzeige : `input/fotos/${path.basename(s.paar!)}`;
      const phase = s.fehlt && s.phase === 'nachher' ? 'NACHHER' : 'VORHER';
      platzhalter = {
        art: s.typ === 'clip' ? 'clip' : 'aufnahme',
        titel: s.typ === 'clip' ? `SZENE ${String(s.nummer).padStart(2, '0')}` : `${istClip(fehlt) ? 'VIDEO' : 'FOTO'} ${phase}`,
        datei: fehlt,
        beschreibung: s.beschreibung,
        gesprochen,
        effekte: s.effekte.map((e) => EFFEKTNAME[e]),
      };
    } else if (m?.art === 'clip' && m.frames! < laenge) {
      const tempo = clipTempo(m.frames!, laenge);
      const text = `${name}: Clip ist ${(m.frames! / FPS).toFixed(1)} s lang, die Szene ${(laenge / FPS).toFixed(1)} s`;
      if (m.frames! / tempo < laenge - 3) warne(`${text} – er läuft mit halbem Tempo und bleibt dann auf dem letzten Bild stehen. Längeren Clip nehmen.`);
      else info(`${text} – läuft mit ${Math.round(tempo * 100)} % Tempo`);
    }

    // Aura: Figur Bild fuer Bild freistellen, damit die Aura hinter ihr liegt
    let figur: Figurspur | undefined;
    if (m && s.effekte.includes('aura')) {
      const gebraucht = Math.ceil(laenge * clipTempo(m.frames!, laenge)) + 1;
      figur = (await bereiteFigurspur(m, gebraucht, name)) ?? undefined;
    }
    // Sparkles nur, wo das Skript "glanz" verlangt
    let glanzpunkte: Punkt[] = [];
    if (m && s.effekte.includes('glanz')) glanzpunkte = await findeGlanzpunkte(m);

    szenen.push({
      typ: s.typ,
      look: s.typ === 'clip' ? 'clip' : (s.phase as 'vorher' | 'nachher'),
      medium: m,
      platzhalter,
      effekte: s.effekte,
      schnee: s.schnee,
      glanzpunkte,
      figur,
      paar,
      ort: s.ort,
      zahl: s.zahl,
      ...plan[i],
    });
  }

  schritt('Musik mischen');
  schreibeWav(path.join(PUBLIC, 'stimme.wav'), stimme.spur);
  if (musikDatei) {
    schreibeWav(path.join(PUBLIC, 'musik.wav'), await bereiteMusik(musikDatei, gesamtFrames, stimme, ZEIT.stimmeStart));
    info('Musik -18 dB, unter der Stimme geduckt');
  }

  // Intro: die ersten 2 Clips + 1 echtes Vorher-Foto
  const titel = skript[0].ort;
  const kartenZiel = findeOrt(titel);
  if (!kartenZiel) warne(`"${titel}" kenne ich auf der Karte nicht – es wird ganz München markiert.`);
  const echtes = skript.find((s) => s.phase === 'vorher') ?? skript.find((s) => s.typ === 'foto');
  const kollage: VideoDaten['kollage'] = [];
  for (const s of [...skript.filter((x) => x.typ === 'clip').slice(0, 2), ...(echtes ? [echtes] : [])]) {
    const nr = skript.indexOf(s);
    kollage.push({medium: await medium(s), look: szenen[nr].look, titel: szenen[nr].platzhalter?.titel});
  }

  const video: VideoDaten = {
    gesamtFrames,
    introFrames,
    outroStart,
    datum: optionen.datum ?? datum ?? heute(),
    titel,
    akzent,
    kartenZiel: kartenZiel ?? findeOrt('München')!,
    kollage,
    szenen,
    untertitel,
    audio: {stimme: 'stimme.wav', musik: musikDatei ? 'musik.wav' : null},
  };
  writeFileSync(path.join(BUILD, 'video.json'), JSON.stringify(video, null, 2));
  info(`Gesamtlänge ${(gesamtFrames / FPS).toFixed(1)} s`);
  return video;
};

export const zeigeFehler = (e: unknown) => {
  if (e instanceof Bedienfehler) console.error(`\n✖ ${e.message}\n`);
  else console.error(e);
  process.exit(1);
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(EINGABE)) mkdirSync(EINGABE);
  bereiteVor().catch(zeigeFehler);
}
