import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {MARKE} from '../../src/config';
import {Bedienfehler, EINGABE, finde, info, warne} from './werkzeug';

/** `ordner` = hier liegen die Clips, in denen das Logo auf der Kleidung zu sehen ist */
export type Marke = {name: string; zeile: string; fusszeile: string; logo: string; ordner: string; privat: boolean};

const PRIVAT = path.join(EINGABE, 'privat');

/** Zweite Marke aus input/privat/marke.json. Der Ordner wird nie auf GitHub geladen. */
const ladePrivat = (): Marke | null => {
  const datei = path.join(PRIVAT, 'marke.json');
  if (!existsSync(datei)) return null;
  let m: Record<string, unknown>;
  try {
    m = JSON.parse(readFileSync(datei, 'utf8'));
  } catch (e) {
    throw new Bedienfehler(`input/privat/marke.json ist kein gültiges JSON: ${(e as Error).message}`);
  }
  for (const f of ['name', 'zeile', 'fusszeile', 'logo']) if (typeof m[f] !== 'string' || !m[f]) throw new Bedienfehler(`input/privat/marke.json: "${f}" fehlt oder ist leer.`);
  const {name, zeile, fusszeile} = m as Record<string, string>;
  const logo = finde(PRIVAT, m.logo as string);
  if (!logo) throw new Bedienfehler(`input/privat/${m.logo} fehlt.`);
  // Anderes Logo = anderer Ordner, so bleibt nie ein altes Logo in einem fertigen Clip stehen
  const kennung = createHash('sha1').update(readFileSync(logo)).digest('hex').slice(0, 8);
  return {name, zeile, fusszeile, logo, ordner: path.join(PRIVAT, 'ki', kennung), privat: true};
};

/** Marke laut "brand" in input/script.json. Ohne die Zeile gilt die Marke aus input/privat, sonst GRS. */
export const ladeMarke = (): Marke => {
  let wunsch: unknown;
  try {
    const kopf = JSON.parse(readFileSync(path.join(EINGABE, 'script.json'), 'utf8').replace(/^\uFEFF/, ''));
    wunsch = Array.isArray(kopf) ? undefined : kopf.brand;
  } catch (e) {
    throw new Bedienfehler(`input/script.json lässt sich nicht lesen: ${(e as Error).message}`);
  }
  const logo = finde(EINGABE, MARKE.logo);
  if (!logo) throw new Bedienfehler(`input/${MARKE.logo} fehlt.`);
  const grs: Marke = {name: MARKE.kurz, zeile: MARKE.name, fusszeile: MARKE.fusszeile, logo, ordner: path.join(EINGABE, 'ki'), privat: false};
  const privat = ladePrivat();
  const alle = privat ? [privat, grs] : [grs];
  const marke = wunsch === undefined ? alle[0] : alle.find((m) => m.name.toLowerCase() === String(wunsch).trim().toLowerCase());
  if (!marke) throw new Bedienfehler(`input/script.json: "brand": "${wunsch}" gibt es nicht. Vorhanden: ${alle.map((m) => `"${m.name}"`).join(', ')}.${privat ? '' : '\n  Die zweite Marke steht in input/privat/marke.json, und der Ordner fehlt auf diesem Rechner.'}`);
  if (wunsch === undefined && !privat) warne('input/privat/marke.json fehlt – das Video läuft unter GRS.');
  info(`Marke: ${marke.name}`);
  return marke;
};
