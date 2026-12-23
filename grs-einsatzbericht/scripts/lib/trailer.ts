import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import type {SkriptSzene} from './skript';
import {Bedienfehler, EINGABE, finde} from './werkzeug';

type Bild = {datei: string; ab?: number};
export type TrailerPlan = {
  trailer: {
    satz: string;
    frage: string;
    rueckblende: string;
    fokus: [number, number];
    schreck: Bild;
    vorher: Bild;
    handschuhe: Bild;
    schrubben: Bild;
    nachher: Bild;
    staunt: Bild;
  } | null;
  hinweis: string | null;
  aufruf: {frage: string; zeilen: string[]; figur: Bild} | null;
};

const DATEI = 'input/trailer.json';
const clip = (name: string): Bild => {
  const datei = finde(path.join(EINGABE, 'ki'), `${name}.mp4`);
  if (!datei) throw new Bedienfehler(`${DATEI} braucht den Clip input/ki/${name}.mp4. Erzeugen mit: npm run szenen -- ${name}`);
  return {datei};
};

/** Liest input/trailer.json. Fehlt die Datei oder ein Teil davon, faellt genau dieser Teil weg. */
export const ladeTrailer = (szenen: SkriptSzene[]): TrailerPlan => {
  const datei = path.join(EINGABE, 'trailer.json');
  if (!existsSync(datei)) return {trailer: null, hinweis: null, aufruf: null};

  let roh: Record<string, unknown>;
  try {
    roh = JSON.parse(readFileSync(datei, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Bedienfehler(`${DATEI} ist kein gültiges JSON: ${(e as Error).message}`);
  }
  const pruefe = (was: string, objekt: unknown, erlaubt: string[]) => {
    if (typeof objekt !== 'object' || objekt === null || Array.isArray(objekt)) throw new Bedienfehler(`${DATEI}: "${was}" muss ein Block { ... } sein.`);
    const fremd = Object.keys(objekt).find((k) => !erlaubt.includes(k));
    if (fremd) throw new Bedienfehler(`${DATEI}: unbekanntes Feld "${fremd}" in "${was}". Erlaubt: ${erlaubt.join(', ')}.`);
    return objekt as Record<string, unknown>;
  };
  const text = (was: string, wert: unknown) => {
    if (typeof wert !== 'string' || !wert.trim()) throw new Bedienfehler(`${DATEI}: "${was}" fehlt oder ist leer.`);
    return wert.trim();
  };
  pruefe('trailer.json', roh, ['trailer', 'hinweis', 'aufruf']);

  let trailer: TrailerPlan['trailer'] = null;
  if (roh.trailer) {
    const t = pruefe('trailer', roh.trailer, ['satz', 'frage', 'rueckblende', 'fokus']);
    const fokus = t.fokus ?? [50, 60];
    if (!Array.isArray(fokus) || fokus.length !== 2 || !fokus.every((n) => typeof n === 'number' && n >= 0 && n <= 100)) {
      throw new Bedienfehler(`${DATEI}: "fokus" sind zwei Zahlen von 0 bis 100, z. B. [50, 60] (Prozent von links, von oben).`);
    }
    // Dasselbe Bildpaar wie beim Wischer, sonst das erste Vorher- und das letzte Nachher-Bild
    const paar = szenen.find((s) => s.paar);
    const vorher = szenen.find((s) => s.phase === 'vorher');
    const nachher = szenen.findLast((s) => s.phase === 'nachher');
    if (!paar && !(vorher && nachher)) throw new Bedienfehler(`${DATEI}: Der Trailer braucht im script.json ein Vorher- und ein Nachher-Foto.`);
    trailer = {
      satz: text('satz', t.satz),
      frage: text('frage', t.frage),
      rueckblende: text('rueckblende', t.rueckblende),
      fokus: fokus as [number, number],
      schreck: clip('kundin-schreck'),
      vorher: paar ? {datei: paar.paar!} : {datei: vorher!.datei, ab: vorher!.ab},
      handschuhe: clip('handschuhe'),
      schrubben: clip('schrubben'),
      nachher: paar ? {datei: paar.datei} : {datei: nachher!.datei, ab: nachher!.ab},
      staunt: clip('kundin-staunt'),
    };
  }

  let aufruf: TrailerPlan['aufruf'] = null;
  if (roh.aufruf) {
    const a = pruefe('aufruf', roh.aufruf, ['frage', 'zeilen']);
    if (!Array.isArray(a.zeilen) || a.zeilen.length < 1 || a.zeilen.length > 2) throw new Bedienfehler(`${DATEI}: "zeilen" braucht einen oder zwei Texte in [ ].`);
    aufruf = {frage: text('aufruf.frage', a.frage), zeilen: a.zeilen.map((z, i) => text(`zeilen ${i + 1}`, z)), figur: clip('zeigt')};
  }
  return {trailer, hinweis: roh.hinweis ? text('hinweis', roh.hinweis) : null, aufruf};
};
