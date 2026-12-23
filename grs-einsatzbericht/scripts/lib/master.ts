import {mkdirSync, renameSync} from 'node:fs';
import path from 'node:path';
import {dekodiere, RATE, schreibeWav, type Stereo} from './ton';
import {ffmpeg, info, TEMP} from './werkzeug';

const dB = (x: number) => 10 ** (x / 20);

/** Lautheit nach ITU-R BS.1770 (LUFS) mit absolutem und relativem Tor. Filterwerte gelten fuer 48 kHz. */
export const lautheit = (spur: Stereo): number => {
  const biquad = (x: Float32Array, [b0, b1, b2, a1, a2]: number[]) => {
    const y = new Float32Array(x.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < x.length; i++) {
      const w = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x[i], y1, w];
      y[i] = w;
    }
    return y;
  };
  const k = spur.map((s) => biquad(biquad(s, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]));
  const [block, schritt] = [0.4 * RATE, 0.1 * RATE];
  const bloecke: number[] = [];
  for (let a = 0; a + block <= spur[0].length; a += schritt) {
    let summe = 0;
    for (const s of k) for (let i = a; i < a + block; i++) summe += s[i] * s[i];
    bloecke.push(summe / block);
  }
  const lufs = (e: number) => -0.691 + 10 * Math.log10(Math.max(e, 1e-12));
  const mittel = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0);
  const laut = bloecke.filter((e) => lufs(e) > -70);
  const tor = lufs(mittel(laut)) - 10;
  return lufs(mittel(laut.filter((e) => lufs(e) > tor)));
};

/** Limiter mit Vorausschau: nimmt Spitzen 5 ms vorher weich zurueck und laesst in 0,25 s wieder los */
export const begrenze = ([l, r]: Stereo, decke: number): Stereo => {
  const n = l.length;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = Math.min(1, decke / Math.max(1e-9, Math.abs(l[i]), Math.abs(r[i])));
  const [vor, nach] = [1 / (0.005 * RATE), 1 / (0.25 * RATE)];
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + vor);
  for (let i = 1; i < n; i++) g[i] = Math.min(g[i], g[i - 1] + nach);
  return [l, r].map((s) => s.map((x, i) => x * g[i])) as Stereo;
};

/** Bringt den Ton eines fertigen Videos auf Ziel-Lautheit. Das Bild wird nur kopiert. */
export const meistere = async (video: string, ziel: number, decke = -1.6) => {
  mkdirSync(TEMP, {recursive: true});
  const roh = await dekodiere(video);
  const vorher = lautheit(roh);
  let verstaerkung = ziel - vorher;
  let fertig = roh;
  // Der Limiter kostet etwas Lautheit: zweimal nachmessen und ausgleichen
  for (let i = 0; i < 3; i++) {
    fertig = begrenze(roh.map((s) => s.map((x) => x * dB(verstaerkung))) as Stereo, dB(decke));
    verstaerkung += ziel - lautheit(fertig);
  }
  const wav = path.join(TEMP, 'master.wav');
  const neu = path.join(TEMP, 'master.mp4');
  schreibeWav(wav, fertig);
  await ffmpeg('ffmpeg', ['-y', '-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'libfdk_aac', '-b:a', '256k', '-movflags', '+faststart', neu]);
  renameSync(neu, video);
  info(`Lautstärke ${vorher.toFixed(1)} -> ${lautheit(fertig).toFixed(1)} LUFS`);
};
