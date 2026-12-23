import {existsSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {RenderInternals} from '@remotion/renderer';

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const EINGABE = path.join(WURZEL, 'input');
export const BUILD = path.join(WURZEL, 'build');
export const PUBLIC = path.join(BUILD, 'public');
export const TEMP = path.join(BUILD, 'temp');
export const AUSGABE = path.join(WURZEL, 'out');

/** Fehler, den der Nutzer selbst beheben kann – wird ohne Stacktrace angezeigt. */
export class Bedienfehler extends Error {}

export const warnungen: string[] = [];
export const warne = (text: string) => {
  warnungen.push(text);
  console.log(`  ⚠️  ${text}`);
};
export const schritt = (text: string) => console.log(`\n▸ ${text}`);
export const info = (text: string) => console.log(`  ${text}`);

/** Benutzt das ffmpeg, das Remotion mitbringt – es muss nichts extra installiert werden. */
export const ffmpeg = async (bin: 'ffmpeg' | 'ffprobe', args: string[]): Promise<string> => {
  try {
    const {stdout} = await RenderInternals.callFf({
      bin,
      args,
      indent: false,
      logLevel: 'error',
      binariesDirectory: null,
      cancelSignal: undefined,
    });
    return stdout;
  } catch (e) {
    const stderr = String((e as {stderr?: string}).stderr ?? (e as Error).message);
    throw new Error(`${bin} ist fehlgeschlagen:\n${stderr.split('\n').slice(-6).join('\n')}`);
  }
};

const norm = (name: string) => name.normalize('NFC').toLowerCase();

/** Findet eine Datei unabhaengig von Gross-/Kleinschreibung und Umlaut-Kodierung (Mac!). */
export const finde = (ordner: string, name: string): string | null => {
  if (!existsSync(ordner)) return null;
  const treffer = readdirSync(ordner).find((d) => norm(d) === norm(path.basename(name)));
  return treffer ? path.join(ordner, treffer) : null;
};

export const dateien = (ordner: string) =>
  existsSync(ordner) ? readdirSync(ordner).filter((d) => !d.startsWith('.')) : [];

export const zeigeFehler = (e: unknown) => {
  if (e instanceof Bedienfehler) console.error(`\n✖ ${e.message}\n`);
  else console.error(e);
  process.exit(1);
};

/** Ueberschreibt nie ein fertiges Video: ..._2.mp4, ..._3.mp4 */
export const freierName = (basis: string) => {
  let pfad = path.join(AUSGABE, `${basis}.mp4`);
  for (let i = 2; existsSync(pfad); i++) pfad = path.join(AUSGABE, `${basis}_${i}.mp4`);
  return pfad;
};

/** Heutiges Datum in Deutschland, JJJJ-MM-TT */
export const tagIso = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Berlin'}).format(new Date());
