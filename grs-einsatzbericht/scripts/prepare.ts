import {copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {FPS, MARKE, ZEIT} from '../src/config';
import type {Medium, Szene, VideoDaten} from '../src/typen';
import {bereiteLogo, bereiteMedium, leseAkzent} from './lib/medien';
import {findeOrt} from './lib/orte';
import {ladeSkript} from './lib/skript';
import {bereiteMusik, bereiteStimme, schreibeWav} from './lib/ton';
import {baueUntertitel} from './lib/untertitel';
import {Bedienfehler, BUILD, EINGABE, finde, info, PUBLIC, schritt, warne, WURZEL} from './lib/werkzeug';
import {transkribiere} from './lib/whisper';
import {planeSzenen} from './lib/zeitplan';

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
  const medium = async (datei: string, ab = 0) => {
    const schluessel = `${datei}@${ab}`;
    if (!cache.has(schluessel)) cache.set(schluessel, await bereiteMedium(datei, ab));
    return cache.get(schluessel)!;
  };
  for (const s of skript) {
    await medium(s.datei, s.ab);
    if (s.paar) await medium(s.paar);
  }
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  info(`${cache.size} Medien bereit`);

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
  const plan = planeSzenen(skript, woerter, outroStart);

  const szenen: Szene[] = [];
  for (const [i, s] of skript.entries()) {
    szenen.push({
      typ: s.typ,
      look: s.typ === 'ki' ? 'ki' : (s.phase as 'vorher' | 'nachher'),
      medium: await medium(s.datei, s.ab),
      paar: s.paar ? await medium(s.paar) : undefined,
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

  // Intro: 2 KI-Szenen + 1 echtes Vorher-Foto
  const titel = skript[0].ort;
  const kartenZiel = findeOrt(titel);
  if (!kartenZiel) warne(`"${titel}" kenne ich auf der Karte nicht – es wird ganz München markiert.`);
  const ki = skript.filter((s, i) => s.typ === 'ki' && skript.findIndex((x) => x.datei === s.datei) === i).slice(0, 2);
  const foto = skript.find((s) => s.phase === 'vorher') ?? skript.find((s) => s.typ === 'foto');
  const kollage: VideoDaten['kollage'] = [];
  for (const s of ki) kollage.push({medium: await medium(s.datei, s.ab), look: 'ki'});
  if (foto) kollage.push({medium: await medium(foto.datei, foto.ab), look: foto.phase as 'vorher' | 'nachher'});

  const video: VideoDaten = {
    gesamtFrames,
    introFrames: ZEIT.intro,
    outroStart,
    datum: optionen.datum ?? datum ?? heute(),
    titel,
    akzent,
    kartenZiel: kartenZiel ?? findeOrt('München')!,
    kollage,
    szenen,
    untertitel: baueUntertitel(woerter, ZEIT.stimmeStart, outroStart),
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
