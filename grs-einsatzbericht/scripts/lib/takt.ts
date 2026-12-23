import type {Wort} from './whisper';

/** Sprechpause in Sekunden */
export type Pause = {von: number; bis: number};

/** Findet Sprechpausen in Mono-Samples: leiser als -40 dB unter `voll`, mindestens 0,12 s */
export const findePausen = (samples: Int16Array | Float32Array, rate: number, voll = 32768): Pause[] => {
  const GRENZE = voll * 10 ** (-40 / 20);
  const pausen: Pause[] = [];
  let beginn = 0;
  for (let i = 0; i <= samples.length; i++) {
    if (i < samples.length && Math.abs(samples[i]) < GRENZE) continue;
    if (i - beginn >= 0.12 * rate) pausen.push({von: beginn / rate, bis: i / rate});
    beginn = i + 1;
  }
  return pausen;
};

/** Weiter als das verrutscht Whisper nicht */
const FENSTER = 1;
const SATZENDE = /[.!?…:,;]["“”»«]?$/;

/**
 * Whisper verrutscht bei laengeren Aufnahmen um einige Zehntel. Die Sprechpausen im Ton sind exakt:
 * Jeder Teilsatz (nach einem Satzzeichen) rastet am Ende der passenden Pause ein, die Woerter dazwischen ziehen mit.
 */
export const rasteEin = (woerter: Wort[], pausen: Pause[]): Wort[] => {
  if (woerter.length < 2) return woerter;
  const teile: Wort[][] = [[]];
  woerter.forEach((w, i) => {
    teile.at(-1)!.push(w);
    if (SATZENDE.test(w.text) && woerter[i + 1]) teile.push([]);
  });
  const zeichen = teile.map((t) => t.map((w) => w.text).join(' ').length);
  const proZeichen = (woerter.at(-1)!.bis - woerter[0].von) / zeichen.reduce((a, b) => a + b, 0);

  // Kuerzester Weg: nah an Whisper, an langen Pausen, und jeder Teilsatz ungefaehr so lang wie sein Text
  type Knoten = {t: number; ende?: number; summe: number; vorher?: Knoten};
  let ebene: Knoten[] = [{t: woerter[0].von, summe: 0}];
  teile.slice(1).forEach((teil, i) => {
    const soll = teil[0].von;
    const kandidaten = [
      ...pausen
        .filter((p) => Math.abs(p.bis - soll) < FENSTER)
        .map((p) => ({t: p.bis, ende: p.von, kosten: Math.abs(p.bis - soll) - Math.min(p.bis - p.von, 0.6)})),
      // keine passende Pause: Whisper-Zeit behalten
      {t: soll, ende: undefined, kosten: 0.35},
    ];
    ebene = kandidaten.flatMap(({t, ende, kosten}) => {
      const wege = ebene
        .filter((v) => v.t < t - 0.1)
        .map((v) => ({t, ende, vorher: v, summe: v.summe + kosten + 0.6 * Math.abs(t - v.t - zeichen[i] * proZeichen)}));
      return wege.length ? [wege.reduce((a, b) => (b.summe < a.summe ? b : a))] : [];
    });
  });
  if (ebene.length === 0) return woerter;

  const anker: Knoten[] = [];
  for (let k: Knoten | undefined = ebene.reduce((a, b) => (b.summe < a.summe ? b : a)); k; k = k.vorher) anker.unshift(k);

  const schluss = woerter.at(-1)!.bis;
  return teile.flatMap((teil, i) => {
    const [altVon, altBis] = [teil[0].von, teile[i + 1]?.[0].von ?? schluss];
    const [neuVon, neuBis] = [anker[i].t, anker[i + 1]?.t ?? Math.max(schluss, anker[i].t + 0.2)];
    const f = altBis > altVon ? (neuBis - neuVon) / (altBis - altVon) : 1;
    const schiebe = (t: number) => Math.round((neuVon + (t - altVon) * f) * 100) / 100;
    // Beginnt ein Wort erst in der Pause danach, hat Whisper den Takt verloren: Woerter nach Laenge auf das Gesprochene verteilen
    const stille = anker[i + 1]?.ende;
    if (stille !== undefined && stille > neuVon && teil.some((w) => schiebe(w.von) > stille - 0.08)) {
      const laenge = teil.map((w) => w.text.length + 1);
      const summe = laenge.reduce((a, b) => a + b, 0);
      const ab = (k: number) => Math.round((neuVon + ((stille - neuVon) * laenge.slice(0, k).reduce((a, b) => a + b, 0)) / summe) * 100) / 100;
      return teil.map((w, k) => ({...w, von: ab(k), bis: ab(k + 1)}));
    }
    return teil.map((w, k) => ({
      ...w,
      von: schiebe(w.von),
      bis: k === teil.length - 1 ? Math.max(schiebe(w.von), anker[i + 1]?.ende ?? neuBis) : schiebe(w.bis),
    }));
  });
};
