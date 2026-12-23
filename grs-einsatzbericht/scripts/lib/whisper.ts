import {createHash} from 'node:crypto';
import {createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {Readable, Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {setTimeout as warte} from 'node:timers/promises';
import {installWhisperCpp, transcribe} from '@remotion/install-whisper-cpp';
import {MARKE_VERHOERT, WHISPER, WOERTERBUCH} from '../../src/config';
import {findePausen, rasteEin} from './takt';
import {Bedienfehler, EINGABE, ffmpeg, info, schritt, TEMP, WURZEL} from './werkzeug';

/** Zeiten in Sekunden, relativ zum Anfang von voiceover.mp3 */
export type Wort = {text: string; von: number; bis: number};

const DATEI = path.join(EINGABE, 'untertitel.json');
const WHISPER_ORDNER = path.join(WURZEL, '.whisper', 'programm');
const MODELL_ORDNER = path.join(WURZEL, '.whisper', 'modelle');

export const nackt = (s: string) =>
  s.normalize('NFC').toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]+/gu, '');

/** Ersetzt bekannte Verhoerer (config.ts -> WOERTERBUCH), auch wenn Whisper sie in zwei Woerter zerlegt. */
export const korrigiere = (woerter: Wort[]): Wort[] => {
  const regeln = Object.entries(WOERTERBUCH).map(([falsch, richtig]) => ({
    muster: falsch.split(/\s+/).map(nackt),
    richtig,
  }));
  const aus: Wort[] = [];
  for (let i = 0; i < woerter.length; ) {
    const regel = regeln.find(({muster}) => muster.every((m, k) => woerter[i + k] && nackt(woerter[i + k].text) === m));
    if (!regel) {
      const w = woerter[i++];
      aus.push({...w, text: MARKE_VERHOERT.reduce((t, [muster, richtig]) => t.replace(muster, richtig), w.text)});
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
  // Auf das fertige Programm pruefen, nicht auf den Ordner: eine abgebrochene Installation wird so wiederholt
  if (!existsSync(path.join(WHISPER_ORDNER, process.platform === 'win32' ? 'main.exe' : 'main'))) {
    rmSync(WHISPER_ORDNER, {recursive: true, force: true});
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
  if (existsSync(modell)) return;
  schritt(`Sprachmodell "${WHISPER.modell}" wird einmalig geladen`);
  mkdirSync(MODELL_ORDNER, {recursive: true});
  try {
    await ladeModell(modell);
  } catch (e) {
    throw new Bedienfehler(
      `Das Sprachmodell konnte nicht geladen werden – Internetverbindung prüfen oder in ein paar Minuten nochmal starten.\n  Details: ${(e as Error).message}`,
    );
  }
};

/** Laedt in eine .teil-Datei und benennt erst um, wenn alles da ist – ein Abbruch hinterlaesst nie ein kaputtes Modell. */
const ladeModell = async (ziel: string) => {
  const url = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${path.basename(ziel)}`;
  let antwort = await fetch(url);
  for (let versuch = 1; (antwort.status === 429 || antwort.status >= 500) && versuch <= 4; versuch++) {
    info(`Server ausgelastet, neuer Versuch in ${versuch * 20} s`);
    await antwort.body?.cancel();
    await warte(versuch * 20_000);
    antwort = await fetch(url);
  }
  if (!antwort.ok || !antwort.body) throw new Error(`Server antwortet mit Status ${antwort.status}`);

  const gesamt = Number(antwort.headers.get('content-length'));
  let geladen = 0;
  let zuletzt = 0;
  const zaehler = new Transform({
    transform(stueck, _, weiter) {
      geladen += stueck.length;
      const p = Math.floor((geladen / gesamt) * 10) * 10;
      if (p > zuletzt) info(`${(zuletzt = p)} %`);
      weiter(null, stueck);
    },
  });
  const teil = `${ziel}.teil`;
  await pipeline(Readable.fromWeb(antwort.body as never), zaehler, createWriteStream(teil));
  if (geladen !== gesamt) throw new Error(`nur ${geladen} von ${gesamt} Bytes erhalten`);
  renameSync(teil, ziel);
};

const speichere = (datei: string, hash: string, woerter: Wort[]) => {
  const zeilen = woerter.map((w) => `    ${JSON.stringify(w)}`).join(',\n');
  writeFileSync(
    datei,
    `{\n  "hinweis": "Automatisch erzeugt. Tippfehler hier direkt im Feld text korrigieren und neu rendern.",\n  "voiceover": "${hash}",\n  "woerter": [\n${zeilen}\n  ]\n}\n`,
  );
};

/**
 * Wort-Zeitstempel zur Sprachaufnahme. Ergebnis landet in input/untertitel.json (oder `datei`) und wird erst dann
 * neu erzeugt, wenn sich voiceover.mp3 aendert – Handkorrekturen bleiben also erhalten.
 * `orte` nur angeben, wenn ein Einsatzort vorkommt: Whisper schreibt den Hinweis sonst als gesprochen mit.
 */
export const transkribiere = async (voiceover: string, orte: string[], {datei = DATEI, hinweis = WHISPER.hinweis} = {}): Promise<Wort[]> => {
  const name = `input/${path.basename(datei)}`;
  const hash = createHash('md5').update(readFileSync(voiceover)).digest('hex');
  if (existsSync(datei)) {
    try {
      const alt = JSON.parse(readFileSync(datei, 'utf8'));
      if (alt.voiceover === hash) {
        info(`Untertitel aus ${name} (${alt.woerter.length} Wörter)`);
        return alt.woerter;
      }
    } catch (e) {
      throw new Bedienfehler(`${name} ist kein gültiges JSON: ${(e as Error).message}\n  Reparieren oder Datei löschen.`);
    }
  }

  await richteWhisperEin();
  schritt('Sprachaufnahme wird transkribiert');
  mkdirSync(TEMP, {recursive: true});
  const wav = path.join(TEMP, 'whisper.wav');
  await ffmpeg('ffmpeg', ['-y', '-i', voiceover, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '-map_metadata', '-1', '-bitexact', wav]);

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
    // Vokabelhilfe. Nur Ortsnamen anhaengen, keine Satzfetzen: deren Satzzeichen landen sonst mitten im Text
    additionalArgs: [['--prompt', orte.length ? `Einsatzort: ${[...new Set(orte)].join(' und ')}. ${hinweis}` : hinweis]],
  });

  // Whisper liefert Wortteile; ein fuehrendes Leerzeichen heisst "neues Wort"
  const woerter: Wort[] = [];
  // In Stille erfindet Whisper gern Regieanweisungen: "[Musik]", "[Siehe Video ...]", auch ueber mehrere Woerter
  let klammer = false;
  for (const {text, offsets} of transcription) {
    const sauber = text.trim();
    if (/^[[(]/.test(sauber)) klammer = true;
    if (klammer) {
      if (/[\])][.,!?]?$/.test(sauber)) klammer = false;
      continue;
    }
    if (!sauber) continue;
    const vorher = woerter.at(-1);
    if (vorher && (!text.startsWith(' ') || !/[\p{L}\p{N}]/u.test(sauber))) {
      vorher.text += sauber;
      vorher.bis = offsets.to / 1000;
    } else {
      woerter.push({text: sauber, von: offsets.from / 1000, bis: offsets.to / 1000});
    }
  }
  if (woerter.length === 0) throw new Bedienfehler(`Whisper hat in ${path.basename(voiceover)} keine Sprache erkannt.`);

  // Wellenform hinter dem 44 Byte langen WAV-Kopf (ffmpeg haengt mit -bitexact keine Zusatzfelder an)
  const pcm = readFileSync(wav).subarray(44);
  const pausen = findePausen(new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length & ~1))), 16000);
  const fertig = rasteEin(korrigiere(woerter), pausen);
  speichere(datei, hash, fertig);
  info(`${fertig.length} Wörter erkannt -> ${name} (dort Tippfehler korrigieren)`);
  return fertig;
};
