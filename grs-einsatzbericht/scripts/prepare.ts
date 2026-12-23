import {copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {interpolate} from 'remotion';
import {AUDIO, AUFRUF_FRAMES, FPS, GERAEUSCHE, HINWEIS, MARKE, MONTAGE_FRAMES, TRAILER, TRAILER_FRAMES, ZEIT} from '../src/config';
import type {Medium, Szene, VideoDaten} from '../src/typen';
import {bereiteLogo, bereiteMedium, leseAkzent} from './lib/medien';
import {findeOrt} from './lib/orte';
import {schneideStimme} from './lib/schnitt';
import {ladeSkript} from './lib/skript';
import {bereiteMusik, bereiteStimme, dekodiere, schreibeWav} from './lib/ton';
import {ladeTrailer} from './lib/trailer';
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

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
/** Musik im Trailer: Montage laut, Standbild und Rueckspulen fast still, zur Story wieder normal */
const trailerPegel = (frame: number) =>
  interpolate(
    frame,
    [MONTAGE_FRAMES - 1, MONTAGE_FRAMES + 3, TRAILER_FRAMES - TRAILER.tafel, TRAILER_FRAMES],
    [AUDIO.musikMontageDb, AUDIO.musikFrageDb, AUDIO.musikFrageDb, 0],
    GEKLEMMT,
  );
/** Beim Aufruf spricht niemand: Musik traegt die vier Sekunden bis zum Logo */
const aufrufPegel = (frame: number) =>
  interpolate(frame, [0, 10, AUFRUF_FRAMES, AUFRUF_FRAMES + 20], [0, AUDIO.musikAufrufDb, AUDIO.musikAufrufDb, 0], GEKLEMMT);

/** Geraeusche zum Clip: Zeiten im Clip -> Frames in der Szene */
const geraeusche = (datei: string, ab: number, dauer: number): Szene['toene'] =>
  (GERAEUSCHE[path.parse(datei).name] ?? [])
    .map(({datei, bei, laut, bis}) => ({datei, laut, ab: Math.round((bei - ab) * FPS), bis: bis === undefined ? undefined : Math.round((bis - ab) * FPS)}))
    .filter((t) => t.ab >= 0 && t.ab < dauer);

/** Liest /input, bereitet alles auf und schreibt build/video.json. */
export const bereiteVor = async (optionen: {datum?: string} = {}): Promise<VideoDaten> => {
  schritt('Eingaben prüfen');
  const {szenen: skript, datum, weglassen} = ladeSkript();
  const extra = ladeTrailer(skript);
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
  let trailer: VideoDaten['trailer'] = null;
  if (extra.trailer) {
    const {satz, frage, rueckblende, fokus, ...bilder} = extra.trailer;
    const medien = {} as NonNullable<VideoDaten['trailer']>['medien'];
    for (const [name, b] of Object.entries(bilder)) medien[name as keyof typeof medien] = await medium(b.datei, b.ab);
    trailer = {satz, frage, rueckblende, fokus, medien};
  }
  const aufruf = extra.aufruf ? {...extra.aufruf, figur: await medium(extra.aufruf.figur.datei)} : null;
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  info(`${cache.size} Medien bereit`);

  schritt('Stimme und Untertitel');
  const alsWort = (ort: string) => ort.toLocaleLowerCase('de-DE').replace(/(^|[\s-])\p{L}/gu, (b) => b.toLocaleUpperCase('de-DE'));
  const gehoert = await transkribiere(voiceover, skript.map((s) => alsWort(s.ort)));
  const {spur, woerter} = schneideStimme(await dekodiere(voiceover), gehoert, skript, weglassen);
  const stimme = bereiteStimme(spur);
  if (stimme.dauer < 30 || stimme.dauer > 80) {
    warne(`Sprachaufnahme ist ${stimme.dauer.toFixed(0)} s lang – gedacht sind 30–80 s.`);
  }

  schritt('Zeitplan');
  const storyEnde = Math.max(
    ZEIT.stimmeStart + Math.ceil(stimme.ende * FPS) + ZEIT.nachStimme,
    ZEIT.intro + 2 * FPS,
  );
  const storyAb = trailer ? TRAILER_FRAMES : 0;
  const outroStart = storyEnde + (aufruf ? AUFRUF_FRAMES : 0);
  const gesamtFrames = storyAb + outroStart + ZEIT.outro;
  const plan = planeSzenen(skript, woerter, storyEnde);
  const hinweisEnde = Math.round(gesamtFrames / 2) - HINWEIS.vorHaelfte - storyAb;

  const enthuellt = skript.findIndex((s) => s.phase === 'vorher');
  const szenen: Szene[] = [];
  for (const [i, s] of skript.entries()) {
    szenen.push({
      typ: s.typ,
      look: s.typ === 'ki' ? 'ki' : (s.phase as 'vorher' | 'nachher'),
      medium: await medium(s.datei, s.ab),
      paar: s.paar ? await medium(s.paar) : undefined,
      ort: s.ort,
      zahl: s.zahl,
      nah: s.nah,
      toene: s.typ === 'ki' ? geraeusche(s.datei, s.ab ?? 0, plan[i].dauer) : i === enthuellt ? [{datei: 'hit', ab: 0, laut: AUDIO.enthuellung}] : [],
      ...plan[i],
    });
  }

  schritt('Musik mischen');
  schreibeWav(path.join(PUBLIC, 'stimme.wav'), stimme.spur);
  if (musikDatei) {
    // Schweigt die Stimme vor einer Szene, traegt die Musik und faellt genau zum Stichwort wieder ab
    const pausen = skript.flatMap((s, i) => (s.pause ? [[plan[i].von - s.pause * FPS, plan[i].von]] : []));
    const pausenPegel = (f: number) =>
      pausen.reduce((db, [von, bis]) => db + interpolate(f, [von, von + 14, bis - 5, bis + 2], [0, AUDIO.musikPauseDb, AUDIO.musikPauseDb, 0], GEKLEMMT), 0);
    const pegel = (f: number) => pausenPegel(f - storyAb) + (trailer ? trailerPegel(f) : 0) + (aufruf ? aufrufPegel(f - storyAb - storyEnde) : 0);
    schreibeWav(path.join(PUBLIC, 'musik.wav'), await bereiteMusik(musikDatei, gesamtFrames, stimme, storyAb + ZEIT.stimmeStart, pegel));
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
    storyAb,
    introFrames: ZEIT.intro,
    storyEnde,
    outroStart,
    trailer,
    hinweis: extra.hinweis ? {text: extra.hinweis, von: hinweisEnde - HINWEIS.dauer, dauer: HINWEIS.dauer} : null,
    aufruf,
    datum: optionen.datum ?? datum ?? heute(),
    titel,
    akzent,
    kartenZiel: kartenZiel ?? findeOrt('München')!,
    kollage,
    szenen,
    untertitel: baueUntertitel(woerter, ZEIT.stimmeStart, storyEnde),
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
