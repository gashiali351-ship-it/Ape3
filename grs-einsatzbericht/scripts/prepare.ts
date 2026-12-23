import {copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {FPS, MARKE, ZEIT} from '../src/config';
import type {Ebenen, Medium, Punkt, Szene, VideoDaten} from '../src/typen';
import {bereiteAnime, findeGlanzpunkte} from './lib/ebenen';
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
  // Anime-Bilder: auf 9:16 bringen und in Figur + Hintergrund trennen
  const anime = await bereiteAnime(skript.flatMap((s) => [...(s.typ === 'anime' ? [s.datei] : []), ...(s.figur ? [s.figur] : [])]));
  // echte Fotos und Clips
  const cache = new Map<string, Medium>();
  const foto = async (datei: string, ab = 0) => {
    const schluessel = `${datei}@${ab}`;
    if (!cache.has(schluessel)) cache.set(schluessel, await bereiteMedium(datei, ab));
    return cache.get(schluessel)!;
  };
  const medium = async (s: {typ: 'anime' | 'foto'; datei: string; ab?: number}) =>
    s.typ === 'anime' ? anime.get(s.datei)!.medium : foto(s.datei, s.ab);
  for (const s of skript) {
    await medium(s);
    if (s.paar) await foto(s.paar);
  }
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  const mitFigur = [...anime.values()].filter((a) => a.ebenen).length;
  info(`${anime.size} Anime-Bilder (${mitFigur} mit freigestellter Figur), ${cache.size} Fotos und Clips bereit`);
  if (anime.size && mitFigur === 0) {
    warne('In keinem Anime-Bild wurde eine Figur gefunden: kein Parallax, keine Aura. Figur ganz und klar vom Hintergrund abgesetzt ins Bild setzen.');
  }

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
    const m = await medium(s);
    const ebenen = s.typ === 'anime' ? anime.get(s.datei)!.ebenen : undefined;
    // Power-up: die Figur aus "figur", sonst die aus der letzten Anime-Szene davor (oder der naechsten danach)
    let kraft: Ebenen | undefined;
    if (s.paar) {
      const nachbarn = [...skript.slice(0, i).reverse(), ...skript.slice(i + 1)].filter((x) => x.typ === 'anime');
      kraft = s.figur ? anime.get(s.figur)!.ebenen : nachbarn.map((x) => anime.get(x.datei)!.ebenen).find(Boolean);
      if (!kraft) warne(`Szene ${s.nr}: keine freigestellte Figur für das Power-up${s.figur ? ' in "figur"' : ''} – die Aura läuft ohne Figur.`);
    }
    // Sparkles: auf sauberen Flaechen (jedes Nachher-Foto) und wo das Skript "glanz" verlangt
    let glanzpunkte: Punkt[] = [];
    if (s.phase === 'nachher' || s.effekte.includes('glanz')) glanzpunkte = await findeGlanzpunkte(m);
    szenen.push({
      typ: s.typ,
      look: s.typ === 'anime' ? 'anime' : (s.phase as 'vorher' | 'nachher'),
      medium: m,
      ebenen,
      effekte: s.effekte,
      schnee: s.schnee,
      glanzpunkte,
      paar: s.paar ? await foto(s.paar) : undefined,
      kraft,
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

  // Intro: 2 Anime-Bilder + 1 echtes Vorher-Foto
  const titel = skript[0].ort;
  const kartenZiel = findeOrt(titel);
  if (!kartenZiel) warne(`"${titel}" kenne ich auf der Karte nicht – es wird ganz München markiert.`);
  const bilder = skript.filter((s, i) => s.typ === 'anime' && skript.findIndex((x) => x.datei === s.datei) === i).slice(0, 2);
  const echtes = skript.find((s) => s.phase === 'vorher') ?? skript.find((s) => s.typ === 'foto');
  const kollage: VideoDaten['kollage'] = [];
  for (const s of bilder) kollage.push({medium: await medium(s), look: 'anime'});
  if (echtes) kollage.push({medium: await medium(echtes), look: echtes.phase as 'vorher' | 'nachher'});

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
