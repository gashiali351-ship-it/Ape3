import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {TEASER} from '../../src/config';
import type {TeaserDaten} from '../../src/typen';
import {planeStimme, type Stimmplan} from './stimmplan';
import {Bedienfehler, EINGABE, warne} from './werkzeug';
import type {Wort} from './whisper';

const ZEILEN = ['nacht', 'fenster', 'schnitte', 'muetze', 'turm'] as const;
type Zeile = (typeof ZEILEN)[number];
export type TeaserText = {zieldatum: string; ort: string; hook: string; untertitel: Record<Zeile, string>; spruch: string; folgen: string};

/** Liest input/teaser.json und sagt bei Fehlern genau, was nicht stimmt. */
export const ladeTeaserText = (): TeaserText => {
  const datei = path.join(EINGABE, 'teaser.json');
  if (!existsSync(datei)) throw new Bedienfehler('input/teaser.json fehlt.');
  let t: TeaserText;
  try {
    t = JSON.parse(readFileSync(datei, 'utf8'));
  } catch (e) {
    throw new Bedienfehler(`input/teaser.json ist kein gültiges JSON: ${(e as Error).message}`);
  }
  for (const f of ['zieldatum', 'ort', 'hook', 'spruch', 'folgen'] as const) {
    if (typeof t?.[f] !== 'string' || !t[f].trim()) throw new Bedienfehler(`input/teaser.json: "${f}" fehlt oder ist leer.`);
  }
  for (const z of ZEILEN) {
    if (typeof t.untertitel?.[z] !== 'string' || !t.untertitel[z].trim()) throw new Bedienfehler(`input/teaser.json: "untertitel" braucht "${z}".`);
    for (const teil of t.untertitel[z].split('|')) {
      if (teil.trim().split(/\s+/).length > 4) warne(`Untertitel "${teil.trim()}" hat mehr als 4 Wörter – mit "|" teilen.`);
    }
  }
  tagNummer(t.zieldatum, 'input/teaser.json: "zieldatum"');
  return t;
};

/** TT.MM.JJJJ -> fortlaufende Tagesnummer */
export const tagNummer = (datum: string, wo = 'Datum') => {
  const m = datum.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  const ms = m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : NaN;
  const d = new Date(ms);
  if (!m || d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) throw new Bedienfehler(`${wo} "${datum}" ist kein Datum. Erwartet: TT.MM.JJJJ, z. B. 01.01.2027.`);
  return ms / 86_400_000;
};

/** "NOCH 9 TAGE", am Tag davor "NOCH 1 TAG", am Tag selbst "HEUTE" */
export const countdown = (heute: string, ziel: string) => {
  const tage = tagNummer(ziel) - tagNummer(heute);
  if (tage < 0) throw new Bedienfehler(`Der ${ziel} ist schon vorbei – der Countdown ergibt keinen Sinn mehr.`);
  return tage === 0 ? 'HEUTE' : tage === 1 ? 'NOCH 1 TAG' : `NOCH ${tage} TAGE`;
};

/** Setzt die gesprochenen Zeilen auf die Szenen des Teasers */
export const planeTeaser = (text: TeaserText, gehoert: Wort[] | null, dauer = 0): Stimmplan =>
  planeStimme(
    {
      titel: 'Der Teaser', aufnahme: 'teaser-voiceover.mp3', szenen: TEASER.szenen, auftakt: TEASER.blitz, nachlauf: TEASER.uebergang,
      schluss: {soll: TEASER.ende, mindestens: TEASER.endeMin, stimmeAb: TEASER.tippenAb}, maxFrames: TEASER.maxFrames,
    },
    Object.fromEntries(ZEILEN.map((z) => [z, text.untertitel[z]])),
    gehoert, dauer,
  );

/** Uhrticken ab den schnellen Schnitten: wird bis zur Muetze immer schneller, setzt aus und zieht zum Stern noch einmal an */
export const ticken = (szenen: Stimmplan['szenen']): TeaserDaten['toene'] => {
  const ab = (name: string) => szenen.find((s) => s.name === name)!.von;
  const reihe = (von: number, bis: number, erst: number, letzt: number, laut: number) => {
    const aus: TeaserDaten['toene'] = [];
    for (let f = von, i = 0; f < bis - 2; i++) {
      aus.push({datei: i % 2 ? 'tack' : 'tick', ab: Math.round(f), laut: laut * (0.75 + (0.25 * (f - von)) / (bis - von))});
      f += erst * (letzt / erst) ** ((f - von) / (bis - von));
    }
    return aus;
  };
  const [schnitte, muetze, turm] = [ab('teaser-mopp'), ab('teaser-muetze') + TEASER.muetzeAb, ab('teaser-turm')];
  return [...reihe(schnitte, muetze, 13, 3.5, 0.6), ...reihe(muetze + 30, turm + TEASER.stern, 13, 4, 0.32)];
};
