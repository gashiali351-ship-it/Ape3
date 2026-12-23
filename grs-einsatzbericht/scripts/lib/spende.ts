import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {SPENDE, ZEIT} from '../../src/config';
import type {SpendeDaten} from '../../src/typen';
import {planeStimme} from './stimmplan';
import {Bedienfehler, EINGABE, warne} from './werkzeug';
import {nackt, type Wort} from './whisper';

const ZEILEN = ['feierabend', 'licht', 'abschluss'] as const;
export type SpendeText = {ort: string; fern: string; hook: string; landung: string; untertitel: Record<(typeof ZEILEN)[number], string>};

/** Liest input/spende.json und haelt die Regeln des Videos ein: keine Zahlen, keine Betraege. */
export const ladeSpendeText = (): SpendeText => {
  const datei = path.join(EINGABE, 'spende.json');
  if (!existsSync(datei)) throw new Bedienfehler('input/spende.json fehlt.');
  let t: SpendeText;
  try {
    t = JSON.parse(readFileSync(datei, 'utf8'));
  } catch (e) {
    throw new Bedienfehler(`input/spende.json ist kein gültiges JSON: ${(e as Error).message}`);
  }
  const pruefe = (wo: string, x: unknown) => {
    if (typeof x !== 'string' || !x.trim()) throw new Bedienfehler(`input/spende.json: "${wo}" fehlt oder ist leer.`);
    if (/\d|%|€|\bprozent\b|\beuro\b/i.test(x)) throw new Bedienfehler(`input/spende.json: "${wo}" enthält eine Zahl, einen Prozentsatz oder einen Betrag. Das ist in diesem Video ausgeschlossen.`);
  };
  for (const f of ['ort', 'fern', 'hook', 'landung'] as const) pruefe(f, t?.[f]);
  for (const z of ZEILEN) pruefe(`untertitel.${z}`, t.untertitel?.[z]);
  if (t.landung.split('|').length !== 2) throw new Bedienfehler('input/spende.json: "landung" braucht genau einen "|" – links München, rechts die Ferne.');
  return t;
};

const ohneUmbruch = (x: string) => x.replace(/\s*\/\s*/g, ' ');

/** Verteilt Text und Stimme auf die Szenen. Ohne Aufnahme bauen sich die Texte zuegig auf und stehen dann so lange wie moeglich. */
export const planeSpende = (text: SpendeText, gehoert: Wort[] | null, dauer = 0) => {
  const [hier, fern] = text.landung.split('|').map((x) => x.trim());
  if (gehoert) {
    const bekannt = new Set([text.hook, text.landung, ...ZEILEN.map((z) => text.untertitel[z])].join(' ').split(/[\s|/]+/).map(nackt));
    const fremd = gehoert.filter((w) => !bekannt.has(nackt(w.text))).map((w) => w.text);
    if (fremd.length) warne(`Gehört, steht aber nicht in input/spende.json: "${fremd.join(' ')}". Verhört? Dann in input/spende-untertitel.json korrigieren.`);
  }
  const stumm = !gehoert;
  // Reihenfolge = Reihenfolge der Szenen
  const alle: Record<string, string> = {hook: text.hook, feierabend: text.untertitel.feierabend, licht: text.untertitel.licht, hier, fern, abschluss: text.untertitel.abschluss};
  const zeilen = Object.fromEntries(Object.entries(alle).map(([k, v]) => [k, ohneUmbruch(v)]).filter(([k]) => !stumm || ZEILEN.includes(k as (typeof ZEILEN)[number])));
  const film = SPENDE.szenen.map((s) => ({...s, zeile: s.zeile && s.zeile in zeilen ? s.zeile : undefined}));
  const plan = planeStimme(
    {
      titel: 'Das Video', aufnahme: 'spende-voiceover.mp3', szenen: film, auftakt: SPENDE.blitz, nachlauf: ZEIT.blurUebergang,
      schluss: {soll: SPENDE.outro, mindestens: SPENDE.outro - 10, stimmeAb: 20}, maxFrames: SPENDE.maxFrames, tempo: 0.85,
    },
    zeilen, gehoert, dauer,
  );
  const {szenen, endeAb, jeZeile} = plan;
  const von = (name: string) => szenen.find((s) => s.name === name)!.von;

  // Zeilenumbruch laut "/" und Standzeit bis kurz vor die naechste Zeile
  const untertitel: SpendeDaten['untertitel'] = ZEILEN.flatMap((z) => {
    const teile = text.untertitel[z].split('|').map((b) => b.trim());
    const letzte = szenen.find((s) => s.von > von(SPENDE.szenen.find((x) => x.zeile === z)!.name) && SPENDE.szenen.find((x) => x.name === s.name)!.zeile)?.von ?? endeAb;
    return jeZeile[z].map((b, i, je) => {
      let n = 0;
      const neu = new Set(teile[i].split('/').slice(0, -1).map((x) => (n += x.trim().split(/\s+/).length)));
      return {von: b.von, bis: stumm && i === je.length - 1 ? Math.max(b.bis, letzte - 6) : b.bis, woerter: b.woerter.map((w, k) => ({...w, ...(stumm ? {von: b.von + k * 3} : {}), ...(neu.has(k) ? {umbruch: true} : {})}))};
    });
  });

  // Grosse Texte: mit Stimme im Takt der Woerter, sonst Wort fuer Wort ab Szenenbeginn
  const woerter = (x: string) => x.trim().split(/\s+/).length;
  const zeiten = (z: string, x: string, ab: number, takt: number) => (stumm ? Array.from({length: woerter(x)}, (_, i) => ab + i * takt) : jeZeile[z].flatMap((b) => b.woerter.map((w) => w.von)));
  return {
    ...plan,
    untertitel,
    hook: {text: ohneUmbruch(text.hook), zeiten: zeiten('hook', text.hook, SPENDE.blitz, 3)},
    landung: {text: `${hier} ${fern}`, zeiten: [...zeiten('hier', hier, von('spende-fenster') + 16, 4), ...zeiten('fern', fern, von('spende-kind') + 16, 4)]},
    von,
  };
};

/** Meldet, wenn eine Zeile zu lang fuer den Rahmen ist (geschaetzt) */
export const pruefeBreite = (untertitel: SpendeDaten['untertitel']) => {
  for (const b of untertitel) {
    const zeilen = b.woerter.reduce<string[]>((a, w, i) => (i === 0 || w.umbruch ? [...a, w.text] : [...a.slice(0, -1), `${a.at(-1)} ${w.text}`]), []);
    for (const z of zeilen) if (z.length > 29) warne(`Untertitelzeile "${z}" ist zu lang und bricht von selbst um – mit "/" oder "|" teilen.`);
  }
};
