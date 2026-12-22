import {FPS} from '../../src/config';
import type {UntertitelBlock} from '../../src/typen';
import {nackt, type Wort} from './whisper';

/** Laengere Bloecke werden vor einem neuen Teilsatz ("und …", "bis …") geteilt */
const MAX_WOERTER = 7;
const MAX_ZEICHEN = 42;
/** So viel passt gerade noch in zwei Zeilen: bis hier bleibt ein Satzteil immer ganz */
const ZWEI_ZEILEN = 54;
/** Sprechpause, die wie ein Satzzeichen zaehlt */
const PAUSE = 0.35;
const ZEICHEN = /[.!?…:,;–]["“”»«]?$/;

const liste = (s: string) => new Set(s.split(' '));
/** Hinter diesen Woertern wird nie getrennt: sie gehoeren zum naechsten Wort. */
const HAENGT = liste(
  'der die das den dem des ein eine einen einem einer eines kein keine keinen keinem mein meine dein deine sein seine ihr ihre unser unsere unseren dieser diese dieses diesen und oder aber sondern denn weil dass wenn ob als wie so sehr ganz nur noch nicht im in am an auf aus bei beim mit nach von vom vor zu zum zur für über unter durch gegen ohne um bis seit während pro je',
);
/** Mit diesen Woertern beginnt ein neuer Satzteil: davor darf getrennt werden. */
const BEGINNT = liste(
  'der die das den dem ein eine einen einem einer kein keine keinen unser unsere unseren und oder aber sondern denn weil dass wenn ob als wie im in am an auf aus bei beim mit nach von vom vor zum zur für über unter durch gegen ohne um bis seit während',
);

/** Hier faengt ein neuer Teilsatz an – die beste Stelle ueberhaupt. */
const TEILSATZ = liste('und oder aber sondern denn weil dass wenn ob als bis');

const text = (g: Wort[]) => g.map((w) => w.text).join(' ');

/** Erst an Satzzeichen und Sprechpausen trennen – das sind die Stellen, an denen man auch beim Lesen absetzt. */
const satzteile = (woerter: Wort[]) => {
  const aus: Wort[][] = [[]];
  woerter.forEach((w, i) => {
    aus.at(-1)!.push(w);
    const naechstes = woerter[i + 1];
    if (naechstes && (ZEICHEN.test(w.text) || naechstes.von - w.bis > PAUSE)) aus.push([]);
  });
  return aus.filter((g) => g.length);
};

/** Zu lang fuer einen Block: an der Fuge zwischen zwei Satzteilen teilen, moeglichst gleich lang. */
const teile = (g: Wort[]): Wort[][] => {
  if (g.length <= MAX_WOERTER && text(g).length <= MAX_ZEICHEN) return [g];
  const stellen = g.slice(1).map((w, i) => {
    const k = i + 1;
    const [links, rechts] = [g.slice(0, k), g.slice(k)];
    const fuge = BEGINNT.has(nackt(w.text)) && !HAENGT.has(nackt(g[k - 1].text));
    const kosten = Math.abs(text(links).length - text(rechts).length) + (Math.min(links.length, rechts.length) < 2 ? 40 : 0) - (TEILSATZ.has(nackt(w.text)) ? 25 : 0);
    return {links, rechts, fuge, kosten};
  });
  const passt = text(g).length <= ZWEI_ZEILEN;
  // Gibt es keine saubere Fuge, bleibt der Satzteil lieber ganz (dann eben drei Zeilen)
  const beste = stellen.filter((s) => s.fuge && (!passt || TEILSATZ.has(nackt(s.rechts[0].text)))).sort((a, b) => a.kosten - b.kosten)[0];
  return beste ? [...teile(beste.links), ...teile(beste.rechts)] : [g];
};

/** Bloecke enden nur an Satzzeichen, Sprechpausen oder zwischen zwei Satzteilen. */
export const baueUntertitel = (woerter: Wort[], versatzFrames: number, ende: number): UntertitelBlock[] => {
  const gruppen = satzteile(woerter).flatMap(teile);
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
