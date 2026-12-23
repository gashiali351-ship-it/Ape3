import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {AUDIO, FPS} from '../../src/config';
import {Bedienfehler, ffmpeg, TEMP} from './werkzeug';

export const RATE = 48000;
type Stereo = [Float32Array, Float32Array];

const db = (wert: number) => Math.pow(10, wert / 20);

export const dekodiere = async (datei: string): Promise<Stereo> => {
  mkdirSync(TEMP, {recursive: true});
  const wav = path.join(TEMP, 'dekodiert.wav');
  try {
    await ffmpeg('ffmpeg', ['-y', '-i', datei, '-vn', '-ac', '2', '-ar', String(RATE), '-c:a', 'pcm_s16le', wav]);
  } catch (e) {
    throw new Bedienfehler(`${path.basename(datei)} lässt sich nicht als Ton lesen.\n  ${(e as Error).message}`);
  }
  const b = readFileSync(wav);
  const start = b.indexOf('data', 12, 'latin1') + 8;
  const n = Math.floor((b.length - start) / 4);
  const l = new Float32Array(n);
  const r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    l[i] = b.readInt16LE(start + i * 4) / 32768;
    r[i] = b.readInt16LE(start + i * 4 + 2) / 32768;
  }
  return [l, r];
};

export const schreibeWav = (datei: string, [l, r]: Stereo) => {
  const b = Buffer.alloc(44 + l.length * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + l.length * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(l.length * 4, 40);
  const klemme = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < l.length; i++) {
    b.writeInt16LE(klemme(l[i]), 44 + i * 4);
    b.writeInt16LE(klemme(r[i]), 46 + i * 4);
  }
  writeFileSync(datei, b);
};

/** RMS je 10-ms-Fenster */
const FENSTER = RATE / 100;
const pegel = ([l, r]: Stereo) => {
  const aus = new Float32Array(Math.ceil(l.length / FENSTER));
  for (let f = 0; f < aus.length; f++) {
    let summe = 0;
    const bis = Math.min(l.length, (f + 1) * FENSTER);
    for (let i = f * FENSTER; i < bis; i++) summe += (l[i] * l[i] + r[i] * r[i]) / 2;
    aus[f] = Math.sqrt(summe / FENSTER);
  }
  return aus;
};

/** Lautheit nur der lauten Stellen (Pausen zaehlen nicht mit). */
const lautheit = (p: Float32Array) => {
  const sortiert = Float32Array.from(p).sort();
  const schwelle = sortiert[Math.floor(sortiert.length * 0.95)] * 0.1;
  let summe = 0;
  let n = 0;
  for (const x of p) if (x > schwelle) (summe += x * x), n++;
  return {rms: Math.sqrt(summe / Math.max(1, n)), schwelle};
};

/** Weicher Limiter, damit nichts uebersteuert. */
const limit = (x: number) => {
  const a = Math.abs(x);
  return a <= 0.6 ? x : Math.sign(x) * (0.6 + 0.2 * Math.tanh((a - 0.6) / 0.2));
};

export type Stimme = {spur: Stereo; aktiv: boolean[]; ende: number; dauer: number};

/** Stimme auf einheitliche Lautheit bringen und Sprechpausen erkennen. */
export const bereiteStimme = async (datei: string): Promise<Stimme> => {
  const [l, r] = await dekodiere(datei);
  if (l.length < RATE) throw new Bedienfehler('voiceover.mp3 ist kürzer als 1 Sekunde.');
  const p = pegel([l, r]);
  const {rms, schwelle} = lautheit(p);
  if (rms < 1e-4) throw new Bedienfehler('voiceover.mp3 ist stumm.');
  const faktor = db(AUDIO.stimmeDb) / rms;
  for (let i = 0; i < l.length; i++) {
    l[i] = limit(l[i] * faktor);
    r[i] = limit(r[i] * faktor);
  }
  const aktiv = Array.from(p, (x) => x > schwelle);
  return {spur: [l, r], aktiv, ende: (aktiv.lastIndexOf(true) + 1) / 100, dauer: l.length / RATE};
};

/** Musik loopen, auf -18 dB zur Stimme pegeln, unter der Stimme ducken, ein-/ausblenden. */
export const bereiteMusik = async (
  datei: string,
  gesamtFrames: number,
  stimme: Stimme,
  stimmeStart: number,
  /** Zusaetzlicher Pegel in dB je Frame, z. B. fuer den Trailer */
  zusatzDb: (frame: number) => number = () => 0,
): Promise<Stereo> => {
  const quelle = await dekodiere(datei);
  const laenge = quelle[0].length;
  const n = Math.ceil((gesamtFrames / FPS) * RATE);
  const {rms} = lautheit(pegel(quelle));
  const basis = rms > 1e-5 ? db(AUDIO.stimmeDb + AUDIO.musikDb) / rms : 0;

  // Ducking-Kurve je 10 ms: 150 ms Vorlauf, Pausen unter 350 ms ueberbruecken, dann weiche Rampen
  const fenster = Math.ceil(n / FENSTER) + 1;
  const start = Math.round((stimmeStart / FPS) * 100);
  const gain = new Float32Array(fenster);
  let g = 1;
  for (let f = 0; f < fenster; f++) {
    let spricht = false;
    for (let k = -35; k <= 15 && !spricht; k++) spricht = stimme.aktiv[f - start + k] ?? false;
    const ziel = spricht ? db(AUDIO.duckingDb) : 1;
    g += (ziel - g) * (ziel < g ? 0.12 : 0.03);
    gain[f] = g * db(zusatzDb((f / 100) * FPS));
  }

  const blende = Math.min(RATE, Math.floor(laenge / 4));
  const schleife = laenge - blende;
  const ein = 0.05 * RATE;
  const aus = 1.5 * RATE;
  return quelle.map((k) => {
    const ziel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const pos = i % schleife;
      let x = k[pos];
      // Uebergang am Loop-Punkt weich ueberblenden
      if (i >= schleife && pos < blende) x = x * (pos / blende) + k[schleife + pos] * (1 - pos / blende);
      const f = i / FENSTER;
      const f0 = Math.floor(f);
      const duck = gain[f0] + (gain[f0 + 1] - gain[f0]) * (f - f0);
      ziel[i] = limit(x * basis * duck * Math.min(1, i / ein, (n - i) / aus));
    }
    return ziel;
  }) as Stereo;
};
