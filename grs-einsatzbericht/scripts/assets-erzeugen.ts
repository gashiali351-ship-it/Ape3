/**
 * Erzeugt die Soundeffekte und das Filmkorn in /assets – selbst synthetisiert, also lizenzfrei.
 * Nur noetig, wenn du daran drehen willst: npx tsx scripts/assets-erzeugen.ts
 */
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {RATE, schreibeWav} from './lib/ton';
import {WURZEL} from './lib/werkzeug';

const ASSETS = path.join(WURZEL, 'assets');
let keim = 1234567;
const zufall = () => {
  keim = (keim * 1103515245 + 12345) & 0x7fffffff;
  return keim / 0x7fffffff;
};
const rausch = () => zufall() * 2 - 1;
const TAU = Math.PI * 2;

const baue = (sekunden: number, f: (t: number, kanal: 0 | 1) => number, spitze: number) => {
  const n = Math.round(sekunden * RATE);
  const kanaele = ([0, 1] as const).map((k) => Float32Array.from({length: n}, (_, i) => f(i / RATE, k)));
  let max = 0;
  for (const k of kanaele) for (const x of k) max = Math.max(max, Math.abs(x));
  for (const k of kanaele) for (let i = 0; i < n; i++) k[i] *= (spitze / max) * Math.min(1, (n - i) / (0.02 * RATE));
  return kanaele as [Float32Array, Float32Array];
};

/** einpoliger Tiefpass je Kanal */
const tiefpass = (hz: number) => {
  const y = [0, 0];
  const a = 1 - Math.exp((-TAU * hz) / RATE);
  return (x: number, k: number) => (y[k] += a * (x - y[k]));
};

mkdirSync(path.join(ASSETS, 'sfx'), {recursive: true});
mkdirSync(path.join(ASSETS, 'korn'), {recursive: true});

// Klick: Kamera-Ausloeser (zwei kurze Anschlaege) mit leichtem Luftzug davor
{
  const hell = tiefpass(6500);
  const dumpf = tiefpass(1500);
  const schlag = (t: number, t0: number, k: 0 | 1) => {
    const d = t - t0;
    if (d < 0) return 0;
    return hell(rausch(), k) * Math.exp(-d * 260) * 1.6 + Math.sin(TAU * 1900 * d) * Math.exp(-d * 190) * 0.5 + Math.sin(TAU * 170 * d) * Math.exp(-d * 60) * 0.55;
  };
  const wav = baue(
    0.42,
    (t, k) => {
      const luft = dumpf(rausch(), k) * Math.exp(-(((t - 0.09) / 0.05) ** 2)) * 0.8;
      return luft + schlag(t, 0.13, k) + schlag(t, 0.185, k) * 0.6;
    },
    0.8,
  );
  schreibeWav(path.join(ASSETS, 'sfx/klick.wav'), wav);
}

// Shine: aufsteigendes Glitzern
{
  const toene = [1318.5, 1568, 1975.5, 2637, 3136, 3951, 5274];
  const luft = tiefpass(9000);
  const wav = baue(
    1.9,
    (t, k) => {
      let x = 0;
      toene.forEach((hz, i) => {
        const d = t - i * 0.075;
        if (d < 0) return;
        const seite = k === 0 ? 1 - i / 9 : 0.3 + i / 9;
        x += seite * Math.exp(-d * 3.6) * Math.min(1, d * 400) * (Math.sin(TAU * hz * d) + 0.35 * Math.sin(TAU * hz * 2.756 * d) * Math.exp(-d * 7));
      });
      const r = rausch();
      const zisch = (r - luft(r, k)) * Math.exp(-(((t - 0.42) / 0.26) ** 2)) * 0.9;
      return x + zisch;
    },
    0.6,
  );
  schreibeWav(path.join(ASSETS, 'sfx/shine.wav'), wav);
}

// Hit: tiefer Schlag mit Nachhall fuer das Outro
{
  const anschlag = tiefpass(2400);
  const raum = tiefpass(700);
  let phase = [0, 0];
  const wav = baue(
    2.8,
    (t, k) => {
      phase[k] += (TAU * (40 + 75 * Math.exp(-t * 16))) / RATE;
      const boom = Math.tanh(Math.sin(phase[k]) * 1.8) * Math.exp(-t * 2.1);
      const knall = anschlag(rausch(), k) * Math.exp(-t * 34) * 1.5;
      const hall = raum(rausch(), k) * Math.exp(-t * 2.4) * 0.55;
      const glanz = (Math.sin(TAU * 659.3 * t) + Math.sin(TAU * 988 * t) * 0.7 + Math.sin(TAU * 1318.5 * t) * 0.5) * Math.exp(-t * 2) * 0.07;
      return boom + knall + hall + glanz;
    },
    0.85,
  );
  schreibeWav(path.join(ASSETS, 'sfx/hit.wav'), wav);
}

// Filmkorn: neutralgrau, per "overlay" ueber das Bild gelegt
const G = 480;
for (let i = 0; i < 8; i++) {
  const korn = Buffer.alloc(G * G);
  for (let p = 0; p < korn.length; p++) {
    const gauss = Math.sqrt(-2 * Math.log(zufall() + 1e-9)) * Math.cos(TAU * zufall());
    korn[p] = Math.max(0, Math.min(255, 128 + gauss * 62));
  }
  await sharp(korn, {raw: {width: G, height: G, channels: 1}}).blur(0.6).png().toFile(path.join(ASSETS, `korn/${i}.png`));
}

// Schlag: kurzer, trockener Treffer fuer die Schnitte im Trailer
{
  const knack = tiefpass(5200);
  const phase = [0, 0];
  const wav = baue(
    0.5,
    (t, k) => {
      phase[k] += (TAU * (48 + 130 * Math.exp(-t * 38))) / RATE;
      return Math.tanh(Math.sin(phase[k]) * 2.2) * Math.exp(-t * 11) + knack(rausch(), k) * Math.exp(-t * 55) * 1.3;
    },
    0.85,
  );
  schreibeWav(path.join(ASSETS, 'sfx/schlag.wav'), wav);
}

// Zischen: Luftzug fuer Crash-Zoom und Pfeil
{
  const [tief, hoch] = [[0, 0], [0, 0]];
  const wav = baue(
    0.42,
    (t, k) => {
      const huelle = Math.sin(Math.PI * Math.min(1, t / 0.4)) ** 2;
      const a = 1 - Math.exp((-TAU * (500 + 5200 * huelle)) / RATE);
      tief[k] += a * (rausch() - tief[k]);
      hoch[k] += 0.05 * (tief[k] - hoch[k]);
      return (tief[k] - hoch[k]) * huelle;
    },
    0.7,
  );
  schreibeWav(path.join(ASSETS, 'sfx/zischen.wav'), wav);
}

// Spulen: Videoband laeuft rueckwaerts, Zwitschern wird schneller, bremst am Ende ab
{
  const band = tiefpass(4200);
  const phase = [0, 0];
  const wav = baue(
    0.6,
    (t, k) => {
      const tempo = Math.min(1, t / 0.12) * (1 - 0.75 * Math.max(0, (t - 0.44) / 0.16));
      const stufe = Math.floor(t * 34) * 7.13 + k * 0.4;
      phase[k] += (TAU * tempo * (900 + 1500 * Math.abs(Math.sin(stufe)))) / RATE;
      const flattern = 0.55 + 0.45 * Math.sin(TAU * 34 * t);
      return (Math.sin(phase[k]) * 0.5 * flattern + band(rausch(), k) * 0.55) * tempo;
    },
    0.6,
  );
  schreibeWav(path.join(ASSETS, 'sfx/spulen.wav'), wav);
}

// Plopp: Nachricht erscheint
{
  const phase = [0, 0];
  const wav = baue(
    0.22,
    (t, k) => {
      phase[k] += (TAU * (420 + 520 * Math.min(1, t / 0.05))) / RATE;
      return Math.sin(phase[k]) * Math.min(1, t * 500) * Math.exp(-t * 26);
    },
    0.6,
  );
  schreibeWav(path.join(ASSETS, 'sfx/plopp.wav'), wav);
}

// Klingel: Ding-Dong, der zweite Ton 0,42 s nach dem ersten
{
  const ton = (d: number, hz: number) =>
    d < 0 ? 0 : Math.min(1, d * 900) * (Math.sin(TAU * hz * d) * Math.exp(-d * 3.4) + 0.4 * Math.sin(TAU * hz * 2.76 * d) * Math.exp(-d * 8) + 0.16 * Math.sin(TAU * hz * 5.4 * d) * Math.exp(-d * 18));
  const wav = baue(1.7, (t, k) => ton(t - k * 0.0006, 698.5) + ton(t - 0.42 - k * 0.0006, 554.4), 0.6);
  schreibeWav(path.join(ASSETS, 'sfx/klingel.wav'), wav);
}

// Schritte: Ferse, dann Ballen. Zwei Varianten, damit es nicht nach Maschine klingt
for (const nr of [1, 2]) {
  const sohle = tiefpass(nr === 1 ? 1500 : 1900);
  const wav = baue(
    0.24,
    (t, k) => {
      const tritt = (d: number, kraft: number) =>
        d < 0 ? 0 : kraft * (Math.sin(TAU * (nr === 1 ? 88 : 98) * d) * Math.exp(-d * 42) + sohle(rausch(), k) * Math.exp(-d * 75) * 2.4);
      return tritt(t, 1) + tritt(t - 0.075, 0.45);
    },
    0.7,
  );
  schreibeWav(path.join(ASSETS, `sfx/schritt${nr}.wav`), wav);
}

// Schalter: Lichtschalter, trocken und kurz
{
  const hell = tiefpass(5200);
  const knack = (d: number, k: number) => (d < 0 ? 0 : hell(rausch(), k) * Math.exp(-d * 420) * 1.5 + Math.sin(TAU * 1250 * d) * Math.exp(-d * 240) * 0.7 + Math.sin(TAU * 240 * d) * Math.exp(-d * 95) * 0.6);
  schreibeWav(path.join(ASSETS, 'sfx/schalter.wav'), baue(0.16, (t, k) => knack(t, k) + 0.5 * knack(t - 0.032, k), 0.7));
}

// Klatsch: Haende treffen aufeinander
{
  const haut = tiefpass(3600);
  const raum = tiefpass(1500);
  const wav = baue(0.42, (t, k) => haut(rausch(), k) * (Math.exp(-t * 85) + 0.55 * Math.exp(-(((t - 0.011) / 0.004) ** 2))) * 2 + raum(rausch(), k) * Math.exp(-t * 15) * 0.32 + Math.sin(TAU * 185 * t) * Math.exp(-t * 60) * 0.4, 0.85);
  schreibeWav(path.join(ASSETS, 'sfx/klatsch.wav'), wav);
}

// Schrubb: rauer Schwamm auf Stahl, hin und her
{
  const oben = tiefpass(5200);
  const unten = tiefpass(900);
  const wav = baue(
    2,
    (t, k) => {
      const zug = Math.abs(Math.sin(Math.PI * t * 2.9)) ** 0.7;
      const x = oben(rausch(), k);
      return (x - unten(x, k)) * zug * Math.min(1, t * 20);
    },
    0.5,
  );
  schreibeWav(path.join(ASSETS, 'sfx/schrubb.wav'), wav);
}

// Henkel: Metallbuegel am Eimer
{
  const wav = baue(0.5, (t, k) => {
    const klirr = (d: number, f: number) => (d < 0 ? 0 : (Math.sin(TAU * 1720 * f * d) * 0.6 + Math.sin(TAU * 2630 * f * d) * 0.5 + Math.sin(TAU * 4110 * f * d) * 0.35) * Math.exp(-d * 26) * Math.min(1, d * 2000));
    return klirr(t - k * 0.0004, 1) + 0.55 * klirr(t - 0.085, 1.09) + 0.3 * klirr(t - 0.15, 0.96) + Math.sin(TAU * 150 * t) * Math.exp(-t * 45) * 0.8;
  }, 0.5);
  schreibeWav(path.join(ASSETS, 'sfx/henkel.wav'), wav);
}

// Tick: Uhrwerk, trocken, mit leisem Gehaeuse. Zwei Toene fuer Tick und Tack
for (const [name, hoch] of [['tick', 1], ['tack', 0.82]] as const) {
  const hell = tiefpass(7000);
  const wav = baue(
    0.12,
    (t, k) => hell(rausch(), k) * Math.exp(-t * 900) * 1.2 + (Math.sin(TAU * 2450 * hoch * t) * 0.8 + Math.sin(TAU * 3920 * hoch * t) * 0.45) * Math.exp(-t * 210) + Math.sin(TAU * 610 * hoch * t) * Math.exp(-t * 90) * 0.5,
    0.6,
  );
  schreibeWav(path.join(ASSETS, `sfx/${name}.wav`), wav);
}

// Tipp: eine Taste, tief und satt
{
  const hell = tiefpass(3800);
  const wav = baue(0.14, (t, k) => hell(rausch(), k) * Math.exp(-t * 320) * 1.4 + Math.sin(TAU * 185 * t) * Math.exp(-t * 55) * 0.9 + Math.sin(TAU * 92 * t) * Math.exp(-t * 34) * 0.7, 0.7);
  schreibeWav(path.join(ASSETS, 'sfx/tipp.wav'), wav);
}

// Sternfall: der Shine-Klang schwingt lange nach, darueber rieseln Glockentoene abwaerts – traegt den Uebergang zum Datum
{
  const akkord = [587.33, 880, 1174.66, 1479.98, 1760].map((hz, i) => ({hz, s: 0.5 / (1 + i * 0.55), ab: 2.6 - i * 0.28}));
  const leiter = [2349.32, 2217.46, 1975.53, 1760, 1479.98, 1318.51, 1174.66, 987.77, 880, 739.99, 659.26, 587.33];
  const luft = tiefpass(5200);
  const dumpf = tiefpass(900);
  const wav = baue(
    3.4,
    (t, k) => {
      const seite = k ? 1 : -1;
      let x = 0;
      for (const {hz, s, ab} of akkord) x += s * Math.sin(TAU * (hz + seite * 0.7) * t) * Math.exp((-t * 3) / ab) * Math.min(1, t / 0.05);
      leiter.forEach((hz, i) => {
        const a = t - 0.1 - i * 0.072;
        if (a > 0) x += 0.34 * Math.sin(TAU * hz * a + 1.4 * Math.sin(TAU * hz * 2.01 * a) * Math.exp(-a * 9)) * Math.exp(-a * 5.5) * Math.min(1, a / 0.004) * (0.7 + 0.3 * seite * Math.sin(i * 1.9));
      });
      const r = rausch();
      const h = luft(r, k) - dumpf(r, k);
      return x + h * 0.55 * Math.sin(Math.PI * Math.min(1, t / 1.1)) ** 2 * Math.exp(-t * 0.9);
    },
    0.55,
  );
  schreibeWav(path.join(ASSETS, 'sfx/sternfall.wav'), wav);
}
console.log('assets/ neu erzeugt');
