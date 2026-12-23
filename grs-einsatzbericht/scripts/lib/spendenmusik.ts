import {FPS} from '../../src/config';
import {RATE, type Stereo} from './ton';

const TAU = Math.PI * 2;
const klemme = (x: number) => Math.min(1, Math.max(0, x));
const weich = (t: number, a: number, b: number) => {
  const p = klemme((t - a) / (b - a));
  return p * p * (3 - 2 * p);
};
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export type MusikPlan = {
  gesamtFrames: number;
  /** Beginn des Outros: Schlussakkord */
  endeAb: number;
  /** Hier teilt sich das Licht: ab da ist die Musik am weitesten */
  teilung: number;
  spricht: (frame: number) => boolean;
};

/** Warme Akkorde in D-Dur, kein Mollakkord traegt allein: [Bass, Toene der Flaeche, Toene der Zupffigur] */
const AKKORDE = {
  D: [38, [57, 62, 66, 69], [62, 66, 69, 74, 76, 74]],
  G: [43, [59, 62, 66, 69], [62, 67, 69, 74, 78, 74]],
  A: [45, [57, 61, 64, 69], [61, 64, 69, 73, 76, 73]],
  Fis: [42, [57, 62, 66, 69], [62, 66, 69, 73, 74, 69]],
  Hm: [47, [57, 62, 66, 69], [62, 66, 69, 74, 78, 74]],
} as const;
const FOLGE: (keyof typeof AKKORDE)[] = ['D', 'G', 'D', 'G', 'Fis', 'A', 'Hm', 'G', 'A'];

/**
 * Ruhige, warme Musik, komplett selbst erzeugt (lizenzfrei): 80 Schlaege je Minute, weiche Flaeche,
 * gedaempftes Klavier in Achteln, tiefer Bass. Ein Akkord dauert drei Schlaege; der letzte loest sich genau zum Logo auf.
 */
export const baueSpendenmusik = (plan: MusikPlan): Stereo => {
  const n = Math.ceil((plan.gesamtFrames / FPS) * RATE);
  const [ende, teilung, laenge] = [plan.endeAb / FPS, plan.teilung / FPS, plan.gesamtFrames / FPS];
  // Taktlaenge so gedehnt, dass genau `takte` Akkorde bis zum Outro passen
  const takte = Math.max(4, Math.round(ende / 2.25));
  const takt = ende / takte;
  const folge = [...Array.from({length: takte}, (_, i) => FOLGE[Math.max(0, FOLGE.length - takte) + (i % FOLGE.length)] ?? 'A'), 'D' as const];
  folge[0] = 'D';
  const trocken: Stereo = [new Float32Array(n), new Float32Array(n)];

  const ton = (ab: number, midi: number, laut: number, dauer: number, seite: number, art: 'klavier' | 'flaeche' | 'bass') => {
    const f = hz(midi);
    const von = Math.max(0, Math.round(ab * RATE));
    const bis = Math.min(n, Math.round((ab + dauer) * RATE));
    for (const k of [0, 1] as const) {
      const g = laut * (1 + (k ? seite : -seite) * 0.45);
      const stimm = art === 'flaeche' ? (k ? 1.0016 : 0.9984) : 1;
      for (let i = von; i < bis; i++) {
        const t = i / RATE - ab;
        let x = 0;
        if (art === 'klavier') {
          // Obertoene klingen schneller aus als der Grundton: gedaempft, wie Filz auf den Saiten
          for (let h = 1; h <= 5; h++) x += Math.sin(TAU * f * h * Math.sqrt(1 + 0.0004 * h * h) * t) * (0.62 ** (h - 1) / h) * Math.exp(-t * (1.5 + 1.5 * h + f / 700));
          x *= Math.min(1, t / 0.007);
        } else if (art === 'flaeche') {
          const huelle = weich(t, 0, 0.9) * (1 - weich(t, dauer - 1.3, dauer));
          for (let h = 1; h <= 4; h++) x += (Math.sin(TAU * f * h * stimm * t + h) + 0.6 * Math.sin(TAU * f * h * (2 - stimm) * 1.0007 * t)) / h ** 2.1;
          x *= huelle * (0.9 + 0.1 * Math.sin(TAU * 0.31 * (t + ab) + midi));
        } else {
          x = (Math.sin(TAU * f * t) + 0.42 * Math.sin(TAU * f * 2 * t) + 0.16 * Math.sin(TAU * f * 3 * t)) * Math.min(1, t / 0.05) * (1 - weich(t, dauer - 0.7, dauer)) * (0.55 + 0.45 * Math.exp(-t * 1.1));
        }
        trocken[k][i] += x * g;
      }
    }
  };

  folge.forEach((name, i) => {
    const ab = i * takt;
    const schluss = i === takte;
    const [bass, flaeche, figur] = AKKORDE[name];
    const dauer = schluss ? laenge - ab : takt + 1.1;
    const weite = 0.75 + 0.25 * weich(ab, teilung - 2.5, teilung);
    flaeche.forEach((m, k) => ton(ab - (i ? 0.35 : 0), m, 0.052 * weite, dauer + 0.35, (k - 1.5) / 2, 'flaeche'));
    if (ab + takt > teilung) ton(ab - 0.2, flaeche[3] + 12, 0.014, dauer + 0.2, 0.5, 'flaeche');
    ton(ab, bass, 0.15 * weite, schluss ? dauer : takt + 0.35, 0, 'bass');
    if (schluss) [62, 66, 69, 74, 78].forEach((m, k) => ton(ab + 0.05 + k * 0.07, m, 0.17 - 0.015 * k, 3, (k - 2) / 3, 'klavier'));
    else figur.forEach((m, k) => ton(ab + (k * takt) / 6 + (k ? 0.006 * Math.sin(i * 7 + k * 3) : 0), m, (k === 0 ? 0.16 : k === 3 ? 0.13 : 0.095) * weite, 2.6, (k - 2.5) / 3.4, 'klavier'));
  });

  // Raum: acht Kammfilter je Seite und zwei Allpaesse (Schroeder)
  const raum = (q: Float32Array, versatz: number) => {
    const aus = new Float32Array(n);
    for (const d0 of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) {
      const d = d0 + versatz;
      const puffer = new Float32Array(d);
      let tief = 0;
      for (let i = 0, p = 0; i < n; i++, p = (p + 1) % d) {
        const y = puffer[p];
        tief = y * 0.62 + tief * 0.38;
        puffer[p] = q[i] + tief * 0.87;
        aus[i] += y * 0.125;
      }
    }
    for (const d of [556 + versatz, 341 + versatz]) {
      const puffer = new Float32Array(d);
      for (let i = 0, p = 0; i < n; i++, p = (p + 1) % d) {
        const y = puffer[p];
        puffer[p] = aus[i] + y * 0.5;
        aus[i] = y - aus[i] * 0.5;
      }
    }
    return aus;
  };
  const hall = [raum(trocken[0], 0), raum(trocken[1], 23)];

  // unter der Stimme leiser: schnell runter, langsam hoch
  const duck = new Float32Array(Math.ceil(n / 480) + 2);
  let g = 1;
  for (let i = 0; i < duck.length; i++) {
    const frame = (i / 100) * FPS;
    const ziel = plan.spricht(frame) || plan.spricht(frame + 4) ? 0.5 : 1;
    g += (ziel - g) * (ziel < g ? 0.12 : 0.03);
    duck[i] = g;
  }
  return trocken.map((q, k) => q.map((x, i) => {
    const t = i / RATE;
    return Math.tanh((x + hall[k][i] * 0.5) * 1.1) * 0.8 * duck[Math.floor(i / 480)] * Math.min(1, t / 0.02) * klemme((laenge - t) / 0.9);
  })) as Stereo;
};
