import {FPS} from '../../src/config';
import type {TeaserDaten, UntertitelBlock} from '../../src/typen';
import {RATE, type Stereo} from './ton';
import {warne} from './werkzeug';
import {nackt, type Wort} from './whisper';

/** Eine Zeile mit Zeiten in Sekunden ab ihrem ersten Wort. `quelle` = Ausschnitt der Aufnahme. */
type Gesprochen = {bloecke: Wort[][]; dauer: number; quelle?: {von: number; bis: number}};

const aehnlich = (a: string, b: string) => {
  if (!a || !b) return 0;
  let vorher = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const jetzt = [i];
    for (let k = 1; k <= b.length; k++) jetzt.push(Math.min(vorher[k] + 1, jetzt[k - 1] + 1, vorher[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)));
    vorher = jetzt;
  }
  return 1 - vorher[b.length] / Math.max(a.length, b.length);
};

/** Ordnet Soll-Woerter der Reihe nach den gehoerten zu: beste Gesamtsumme, Luecken erlaubt */
const ordneZu = (soll: string[], gehoert: Wort[]): (number | null)[] => {
  const [n, m] = [soll.length, gehoert.length];
  const wert = Array.from({length: n + 1}, () => new Float64Array(m + 1));
  const passt = (i: number, k: number) => {
    const s = aehnlich(nackt(soll[i]), nackt(gehoert[k].text));
    return s >= 0.55 ? s : -1;
  };
  for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) wert[i][k] = Math.max(wert[i + 1][k], wert[i][k + 1], passt(i, k) + wert[i + 1][k + 1]);
  const aus: (number | null)[] = Array(n).fill(null);
  for (let i = 0, k = 0; i < n && k < m; ) {
    if (passt(i, k) > 0 && Math.abs(wert[i][k] - passt(i, k) - wert[i + 1][k + 1]) < 1e-9) aus[i++] = k++;
    else if (wert[i][k] === wert[i][k + 1]) k++;
    else i++;
  }
  return aus;
};

/** Ohne Aufnahme: ungefaehres Sprechtempo, damit man den Teaser schon sehen kann */
const schaetze = (bloecke: string[][], tempo = 1): Gesprochen => {
  let t = 0;
  const aus = bloecke.map((b) =>
    b.map((text) => {
      const w = {text, von: t, bis: t + (0.13 + 0.05 * text.length) * tempo};
      t = w.bis + (/[.!?]$/.test(text) ? 0.3 : /,$/.test(text) ? 0.12 : 0.02) * tempo;
      return w;
    }),
  );
  return {bloecke: aus, dauer: aus.at(-1)!.at(-1)!.bis};
};

export type Stimmplan = {
  untertitel: UntertitelBlock[];
  /** dieselben Bloecke, sortiert nach Zeile */
  jeZeile: Record<string, UntertitelBlock[]>;
  szenen: Omit<TeaserDaten['szenen'][number], 'medium'>[];
  endeAb: number;
  gesamtFrames: number;
  /** Ausschnitte der Aufnahme (s) und ihr Platz im Video (Frame) */
  stuecke: {von: number; bis: number; frame: number}[];
};

export type Filmplan = {
  /** "Der Teaser" */
  titel: string;
  aufnahme: string;
  szenen: readonly {name: string; dauer: number; blende: number; zeile?: string; ab?: number}[];
  /** Hier beginnt, was die Aufnahme vor der ersten Zeile sagt */
  auftakt: number;
  /** So lange laeuft die letzte Szene unter dem Schluss weiter */
  nachlauf: number;
  schluss: {soll: number; mindestens: number; stimmeAb: number};
  maxFrames: number;
  /** Ohne Aufnahme: geschaetzte Sprechdauer mal diesem Faktor */
  tempo?: number;
};

/** Setzt jede gesprochene Zeile auf ihre Szene. Braucht sie laenger, waechst die Szene mit. "|" trennt die Bloecke einer Zeile. */
export const planeStimme = (film: Filmplan, zeilentext: Record<string, string>, gehoert: Wort[] | null, dauer = 0): Stimmplan => {
  const ZEILEN = Object.keys(zeilentext);
  const soll = ZEILEN.map((z) => zeilentext[z].split('|').map((b) => b.trim().split(/\s+/)));
  const zeilen: Gesprochen[] = soll.map((b) => schaetze(b, film.tempo));
  let vorspann: {von: number; bis: number} | null = null;
  let rest: {von: number; bis: number} | null = null;

  if (gehoert) {
    const treffer = ordneZu(soll.flat(2), gehoert);
    let pos = 0;
    const je = soll.map((bloecke) => {
      const n = bloecke.flat().length;
      return treffer.slice(pos, (pos += n));
    });
    const da = je.map((t) => t.filter((x) => x !== null).length >= t.length / 2);
    const erste = je.map((t) => t.find((x) => x !== null) ?? null);
    const LUFT = 0.05;
    let ersterIndex: number | null = null;
    let letzterIndex: number | null = null;
    ZEILEN.forEach((z, i) => {
      if (!da[i]) return warne(`"${zeilentext[z].replace(/\s*\|\s*/g, ' ')}" ist in ${film.aufnahme} nicht zu hören. Der Untertitel läuft ohne Stimme.`);
      const a = erste[i]!;
      const naechste = erste.slice(i + 1).find((x, k) => da[i + 1 + k] && x !== null) ?? null;
      const letzter = naechste !== null ? naechste - 1 : je[i].findLast((x) => x !== null)!;
      ersterIndex ??= a;
      letzterIndex = letzter;
      const start = gehoert[a].von;
      // Woerter ohne Treffer liegen gleichmaessig zwischen ihren Nachbarn
      const zeiten = je[i].map((x) => (x === null ? null : gehoert[x].von - start));
      zeiten.forEach((x, k) => {
        if (x !== null) return;
        const links = k ? zeiten[k - 1]! : 0;
        const r = zeiten.findIndex((y, q) => q > k && y !== null);
        zeiten[k] = r < 0 ? links + 0.25 : links + (zeiten[r]! - links) / (r - k + 1);
      });
      let w = 0;
      const flach = soll[i].flat();
      const bloecke = soll[i].map((b) => b.map((t) => {
        const k = w++;
        const von = zeiten[k]!;
        return {text: t, von, bis: k + 1 < flach.length ? zeiten[k + 1]! : gehoert[letzter].bis - start};
      }));
      const bis = Math.min(gehoert[letzter].bis + 0.14, gehoert[letzter + 1]?.von ?? dauer);
      zeilen[i] = {bloecke, dauer: bis - start, quelle: {von: Math.max(0, start - LUFT, letzter >= 0 && a > 0 ? gehoert[a - 1].bis : 0), bis}};
    });
    if (ersterIndex !== null && ersterIndex > 0) vorspann = {von: Math.max(0, gehoert[0].von - LUFT), bis: Math.min(gehoert[ersterIndex - 1].bis + 0.14, gehoert[ersterIndex].von)};
    if (letzterIndex !== null && letzterIndex < gehoert.length - 1) rest = {von: gehoert[letzterIndex + 1].von - LUFT, bis: dauer};
  }

  // Szenen: eine Zeile gehoert zu ihrer Szene und allen folgenden ohne eigene Zeile
  const laengen = film.szenen.map((s) => s.dauer);
  const LUFT_DANACH = 6;
  film.szenen.forEach((s, i) => {
    if (!s.zeile) return;
    let bis = i + 1;
    while (bis < film.szenen.length && !film.szenen[bis].zeile) bis++;
    const brauch = s.ab! + Math.ceil(zeilen[ZEILEN.indexOf(s.zeile)].dauer * FPS) + LUFT_DANACH;
    for (let fehlt = brauch - laengen.slice(i, bis).reduce((a, b) => a + b, 0), k = i; fehlt > 0; fehlt--, k = k + 1 < bis ? k + 1 : i) laengen[k]++;
  });
  if (vorspann) laengen[0] = Math.max(laengen[0], film.auftakt + Math.ceil((vorspann.bis - vorspann.von) * FPS) + LUFT_DANACH);

  let von = 0;
  const szenen = film.szenen.map((s, i) => {
    const eintrag = {name: s.name, von, dauer: laengen[i], nachlauf: film.szenen[i + 1]?.blende ?? film.nachlauf, blende: s.blende};
    von += laengen[i];
    return eintrag;
  });
  const endeAb = von;
  const mindestens = Math.max(film.schluss.mindestens, rest ? film.schluss.stimmeAb + Math.ceil((rest.bis - rest.von) * FPS) + 8 : 0);
  const ende = Math.max(mindestens, Math.min(film.schluss.soll, film.maxFrames - endeAb));
  const gesamtFrames = endeAb + ende;
  if (gesamtFrames > film.maxFrames) warne(`${film.titel} ist ${(gesamtFrames / FPS).toFixed(1)} s lang, geplant sind höchstens ${film.maxFrames / FPS} s. Die Aufnahme ist zu lang oder zu langsam gesprochen.`);

  const stuecke: Stimmplan['stuecke'] = [];
  if (vorspann) stuecke.push({...vorspann, frame: film.auftakt});
  const untertitel: UntertitelBlock[] = [];
  const jeZeile: Stimmplan['jeZeile'] = {};
  film.szenen.forEach((s, i) => {
    if (!s.zeile) return;
    const start = szenen[i].von + s.ab!;
    const zeile = zeilen[ZEILEN.indexOf(s.zeile)];
    // Der Ausschnitt beginnt ein Haar vor dem ersten Wort
    if (zeile.quelle) stuecke.push({...zeile.quelle, frame: start - (zeile.quelle.bis - zeile.quelle.von - zeile.dauer) * FPS});
    const naechsteSzene = szenen.find((_, k) => k > i && film.szenen[k].zeile)?.von ?? endeAb;
    jeZeile[s.zeile] = zeile.bloecke.map((b, k) => {
      const naechster = zeile.bloecke[k + 1];
      return {
        von: Math.max(0, start + Math.round(b[0].von * FPS) - 1),
        bis: Math.min(naechster ? start + Math.round(naechster[0].von * FPS) - 1 : Infinity, start + Math.round(b.at(-1)!.bis * FPS) + 14, naechsteSzene),
        woerter: b.map((w) => ({text: w.text, von: Math.max(0, start + Math.round(w.von * FPS) - 1)})),
      };
    });
    untertitel.push(...jeZeile[s.zeile]);
  });
  if (rest) stuecke.push({...rest, frame: endeAb + film.schluss.stimmeAb});
  return {untertitel, jeZeile, szenen, endeAb, gesamtFrames, stuecke};
};

/** Legt die Ausschnitte an ihren Platz, jede Kante 5 ms weich */
export const setzeStimme = ([l, r]: Stereo, stuecke: Stimmplan['stuecke'], gesamtFrames: number): Stereo => {
  const n = Math.ceil((gesamtFrames / FPS) * RATE);
  const kante = 0.005 * RATE;
  return [l, r].map((q) => {
    const ziel = new Float32Array(n);
    for (const s of stuecke) {
      const [a, b, z] = [Math.round(s.von * RATE), Math.min(q.length, Math.round(s.bis * RATE)), Math.round((s.frame / FPS) * RATE)];
      for (let i = a; i < b; i++) if (z + i - a >= 0 && z + i - a < n) ziel[z + i - a] += q[i] * Math.min(1, (i - a) / kante, (b - i) / kante);
    }
    return ziel;
  }) as Stereo;
};
