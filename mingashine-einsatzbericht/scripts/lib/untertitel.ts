import {FPS} from '../../src/config';
import type {UntertitelBlock} from '../../src/typen';
import type {Wort} from './whisper';

const MAX_ZEICHEN = 26;
const PAUSE = 0.5;
/** Damit soll kein Block enden – liest sich abgehackt. */
const SCHWACH = new Set(
  'der die das den dem des ein eine einen einem einer und oder aber in im am an auf aus bei mit nach von vom zu zum zur für ist sind war hat haben wir er sie es ich kein keine wie als dass so'.split(' '),
);

/** Kosten eines Blocks – je kleiner, desto besser. */
const kosten = (gruppe: Wort[], letzteGruppe: boolean) => {
  const zeichen = gruppe.map((w) => w.text).join(' ').length;
  let k = [0, 9, 1.5, 0, 0.8][gruppe.length];
  if (zeichen > MAX_ZEICHEN) k += (zeichen - MAX_ZEICHEN) * 1.5;
  for (let i = 0; i < gruppe.length - 1; i++) {
    if (/[.!?…:]$/.test(gruppe[i].text)) k += 7;
    else if (/[,;–]$/.test(gruppe[i].text)) k += 2.5;
    if (gruppe[i + 1].von - gruppe[i].bis > PAUSE) k += 6;
  }
  const ende = gruppe.at(-1)!.text;
  if (!letzteGruppe && SCHWACH.has(ende.toLowerCase())) k += 2;
  if (/[.!?…:,;]$/.test(ende)) k -= 1;
  return k;
};

/** Teilt den Text optimal in Bloecke zu 2–4 Woertern (dynamische Programmierung). */
export const baueUntertitel = (woerter: Wort[], versatzFrames: number, ende: number): UntertitelBlock[] => {
  const n = woerter.length;
  const beste = [0, ...Array<number>(n).fill(Infinity)];
  const zurueck = Array<number>(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    for (let g = 1; g <= Math.min(4, i); g++) {
      const k = beste[i - g] + kosten(woerter.slice(i - g, i), i === n);
      if (k < beste[i]) {
        beste[i] = k;
        zurueck[i] = g;
      }
    }
  }
  const gruppen: Wort[][] = [];
  for (let i = n; i > 0; i -= zurueck[i]) gruppen.unshift(woerter.slice(i - zurueck[i], i));

  const frame = (sekunden: number) => Math.round(sekunden * FPS) + versatzFrames;
  return gruppen.map((gruppe, i) => {
    const naechster = gruppen[i + 1] ? frame(gruppen[i + 1][0].von) - 1 : ende;
    return {
      von: Math.max(0, frame(gruppe[0].von) - 1),
      // steht noch kurz nach, raeumt aber immer rechtzeitig fuer den naechsten Block
      bis: Math.min(naechster, frame(gruppe.at(-1)!.bis) + 14),
      woerter: gruppe.map((w) => ({text: w.text, von: Math.max(0, frame(w.von) - 1)})),
    };
  });
};
