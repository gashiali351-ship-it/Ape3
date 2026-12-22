import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {downloadWhisperModel, installWhisperCpp, transcribe} from '@remotion/install-whisper-cpp';
import {WHISPER, WOERTERBUCH} from '../../src/config';
import {Bedienfehler, EINGABE, ffmpeg, info, schritt, TEMP, WURZEL} from './werkzeug';

/** Zeiten in Sekunden, relativ zum Anfang von voiceover.mp3 */
export type Wort = {text: string; von: number; bis: number};

const DATEI = path.join(EINGABE, 'untertitel.json');
const WHISPER_ORDNER = path.join(WURZEL, '.whisper', 'programm');
const MODELL_ORDNER = path.join(WURZEL, '.whisper', 'modelle');

export const nackt = (s: string) =>
  s.normalize('NFC').toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]+/gu, '');

/** Ersetzt bekannte Verhoerer (config.ts -> WOERTERBUCH), auch wenn Whisper sie in zwei Woerter zerlegt. */
const korrigiere = (woerter: Wort[]): Wort[] => {
  const regeln = Object.entries(WOERTERBUCH).map(([falsch, richtig]) => ({
    muster: falsch.split(/\s+/).map(nackt),
    richtig,
  }));
  const aus: Wort[] = [];
  for (let i = 0; i < woerter.length; ) {
    const regel = regeln.find(({muster}) => muster.every((m, k) => woerter[i + k] && nackt(woerter[i + k].text) === m));
    if (!regel) {
      aus.push(woerter[i++]);
      continue;
    }
    const letztes = woerter[i + regel.muster.length - 1];
    const satzzeichen = letztes.text.match(/[.,!?:;…]+$/)?.[0] ?? '';
    aus.push({text: regel.richtig + satzzeichen, von: woerter[i].von, bis: letztes.bis});
    i += regel.muster.length;
  }
  return aus;
};

const richteWhisperEin = async () => {
  if (!existsSync(WHISPER_ORDNER)) {
    schritt('Whisper wird einmalig installiert (dauert ein paar Minuten)');
    try {
      await installWhisperCpp({to: WHISPER_ORDNER, version: WHISPER.version, printOutput: false});
    } catch (e) {
      rmSync(WHISPER_ORDNER, {recursive: true, force: true});
      throw new Bedienfehler(
        'Whisper konnte nicht installiert werden.\n' +
          '  Mac: im Terminal einmal "xcode-select --install" ausführen, danach nochmal starten.\n' +
          `  Details: ${(e as Error).message}`,
      );
    }
  }
  const modell = path.join(MODELL_ORDNER, `ggml-${WHISPER.modell}.bin`);
  if (!existsSync(modell)) {
    schritt(`Sprachmodell "${WHISPER.modell}" wird einmalig geladen`);
    mkdirSync(MODELL_ORDNER, {recursive: true});
    let zuletzt = 0;
    try {
      await downloadWhisperModel({
        model: WHISPER.modell,
        folder: MODELL_ORDNER,
        printOutput: false,
        onProgress: (geladen, gesamt) => {
          const p = Math.floor((geladen / gesamt) * 10) * 10;
          if (p > zuletzt) info(`${(zuletzt = p)} %`);
        },
      });
    } catch (e) {
      rmSync(modell, {force: true});
      throw new Bedienfehler(`Das Sprachmodell konnte nicht geladen werden – Internetverbindung prüfen.\n  Details: ${(e as Error).message}`);
    }
  }
};

const speichere = (hash: string, woerter: Wort[]) => {
  const zeilen = woerter.map((w) => `    ${JSON.stringify(w)}`).join(',\n');
  writeFileSync(
    DATEI,
    `{\n  "hinweis": "Automatisch erzeugt. Tippfehler hier direkt im Feld text korrigieren und neu rendern.",\n  "voiceover": "${hash}",\n  "woerter": [\n${zeilen}\n  ]\n}\n`,
  );
};

/**
 * Wort-Zeitstempel zur Sprachaufnahme. Ergebnis landet in input/untertitel.json und wird erst dann
 * neu erzeugt, wenn sich voiceover.mp3 aendert – Handkorrekturen bleiben also erhalten.
 */
export const transkribiere = async (voiceover: string): Promise<Wort[]> => {
  const hash = createHash('md5').update(readFileSync(voiceover)).digest('hex');
  if (existsSync(DATEI)) {
    try {
      const alt = JSON.parse(readFileSync(DATEI, 'utf8'));
      if (alt.voiceover === hash) {
        info(`Untertitel aus input/untertitel.json (${alt.woerter.length} Wörter)`);
        return alt.woerter;
      }
    } catch (e) {
      throw new Bedienfehler(`input/untertitel.json ist kein gültiges JSON: ${(e as Error).message}\n  Reparieren oder Datei löschen.`);
    }
  }

  await richteWhisperEin();
  schritt('Sprachaufnahme wird transkribiert');
  mkdirSync(TEMP, {recursive: true});
  const wav = path.join(TEMP, 'whisper.wav');
  await ffmpeg('ffmpeg', ['-y', '-i', voiceover, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);

  const {transcription} = await transcribe({
    inputPath: wav,
    whisperPath: WHISPER_ORDNER,
    whisperCppVersion: WHISPER.version,
    model: WHISPER.modell,
    modelFolder: MODELL_ORDNER,
    language: WHISPER.sprache,
    tokenLevelTimestamps: true,
    splitOnWord: true,
    printOutput: false,
    additionalArgs: [['--prompt', WHISPER.hinweis]],
  });

  // Whisper liefert Wortteile; ein fuehrendes Leerzeichen heisst "neues Wort"
  const woerter: Wort[] = [];
  for (const {text, offsets} of transcription) {
    const sauber = text.trim();
    if (!sauber || /^[[(].*[\])]$/.test(sauber)) continue;
    const vorher = woerter.at(-1);
    if (vorher && (!text.startsWith(' ') || !/[\p{L}\p{N}]/u.test(sauber))) {
      vorher.text += sauber;
      vorher.bis = offsets.to / 1000;
    } else {
      woerter.push({text: sauber, von: offsets.from / 1000, bis: offsets.to / 1000});
    }
  }
  if (woerter.length === 0) throw new Bedienfehler('Whisper hat in voiceover.mp3 keine Sprache erkannt.');

  const fertig = korrigiere(woerter);
  speichere(hash, fertig);
  info(`${fertig.length} Wörter erkannt -> input/untertitel.json (dort Tippfehler korrigieren)`);
  return fertig;
};
