import {FPS} from '../../src/config';
import {RATE, type Stereo} from './ton';

const TAU = Math.PI * 2;
const klemme = (x: number) => Math.min(1, Math.max(0, x));
const weich = (t: number, a: number, b: number) => {
  const p = klemme((t - a) / (b - a));
  return p * p * (3 - 2 * p);
};

export type AmbientPlan = {
  gesamtFrames: number;
  /** Der Turm blendet aus: ab hier sinkt der Klang ... */
  endeAb: number;
  /** ... bis hierhin fast auf null, danach traegt ein leiser Nachklang das Datum */
  tippenAb: number;
  /** Spannung waechst bis zu diesem Frame (Turmspitze) */
  hoehepunkt: number;
  spannungAb: number;
  /** Spricht die Stimme in diesem Frame? */
  spricht: (frame: number) => boolean;
};

/**
 * Dunkler Ambient-Bass, komplett selbst erzeugt (lizenzfrei): Grundton D mit Quinte, langsam schwebend.
 * Die Obertoene bei 110–300 Hz tragen den Bass auch auf dem Handylautsprecher.
 */
export const baueAmbient = (plan: AmbientPlan): Stereo => {
  const n = Math.ceil((plan.gesamtFrames / FPS) * RATE);
  const [ende, tippen, hoch, ab] = [plan.endeAb, plan.tippenAb, plan.hoehepunkt, plan.spannungAb].map((f) => f / FPS);
  let keim = 987654321;
  const rausch = () => ((keim = (keim * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

  // Absenkung unter der Stimme: schnell runter, langsam hoch
  const duck = new Float32Array(Math.ceil(n / 480) + 2);
  let g = 1;
  for (let i = 0; i < duck.length; i++) {
    const frame = (i / 100) * FPS;
    const ziel = plan.spricht(frame) || plan.spricht(frame + 4) ? 0.62 : 1;
    g += (ziel - g) * (ziel < g ? 0.12 : 0.03);
    duck[i] = g;
  }

  const aus: Stereo = [new Float32Array(n), new Float32Array(n)];
  // [Hz, Staerke, Verstimmung zwischen links und rechts]
  const bass: [number, number, number][] = [[36.71, 0.55, 0.05], [73.42, 0.5, 0.11], [110, 0.26, 0.17], [146.83, 0.2, 0.23], [220, 0.085, 0.31], [293.66, 0.05, 0.4]];
  // Flaeche beim Turm: aus der leeren Quinte wird ein offener Dur-Klang
  const licht: [number, number][] = [[293.66, 0.5], [369.99, 0.3], [440, 0.42], [587.33, 0.28], [880, 0.16]];
  for (const k of [0, 1] as const) {
    let [tief, luft, luft2, wind] = [0, 0, 0, 0];
    const seite = k ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const r = rausch();
      // Spielzeit im Film, nach der Stille nur noch Nachklang
      // nach dem Stern loest sich die Spannung, statt auf dem Hoehepunkt abzureissen
      const film = Math.min(1, 0.35 + t / 1.2) * (1 - 0.45 * weich(t, hoch + 0.1, ende)) * (1 - weich(t, ende - 0.25, tippen + 0.25)) ** 1.5;
      const nach = weich(t, tippen - 0.1, tippen + 1.9) * Math.min(1, (plan.gesamtFrames / FPS - t) / 0.6);
      if (film === 0 && nach === 0) continue;
      const spannung = weich(t, ab, hoch) * (1 - 0.55 * weich(t, hoch, ende + 0.2));
      const atem = 0.78 + 0.22 * Math.sin(TAU * 0.16 * t - 1.2);
      let x = 0;
      for (const [hz, s, v] of bass) x += s * Math.sin(TAU * (hz + (seite * v) / 2) * t + hz) * (hz > 100 ? 0.65 + 0.35 * Math.sin(TAU * (0.07 + hz / 4000) * t + seite) : 1);
      // leise angezerrt, dadurch hoert man den Bass auch klein
      x = Math.tanh(x * 1.5) * 0.62 * atem;
      tief += 0.012 * (r - tief);
      x += tief * 1.5 * (0.5 + 0.5 * Math.sin(TAU * 0.09 * t + seite));
      // Wind, der bis zum Stern immer heller wird
      const a = 1 - Math.exp((-TAU * (280 + 5200 * spannung ** 3)) / RATE);
      luft += a * (r - luft);
      luft2 += a * (luft - luft2);
      wind += 0.02 * (luft2 - wind);
      x += (luft2 - wind) * (0.12 + 0.75 * spannung ** 2);
      const klang = weich(t, hoch - 1.1, hoch) ;
      let hell = 0;
      if (klang > 0 || nach > 0) for (const [hz, s] of licht) hell += s * Math.sin(TAU * (hz + seite * 0.35) * t) * (0.8 + 0.2 * Math.sin(TAU * 0.4 * t + hz));
      const d = duck[Math.floor(i / 480)];
      aus[k][i] = 0.3 * ((x + hell * 0.42 * klang) * film * d + (0.5 * x + 0.16 * hell) * nach);
    }
  }
  return aus;
};
