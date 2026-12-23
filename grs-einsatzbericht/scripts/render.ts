import {existsSync, mkdirSync, rmSync, statSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, selectComposition} from '@remotion/renderer';
import {bereiteVor, zeigeFehler} from './prepare';
import {AUSGABE, info, PUBLIC, schritt, TEMP, warnungen, WURZEL} from './lib/werkzeug';

const {values: optionen} = parseArgs({
  options: {
    /** z. B. --datum 22.12. */
    datum: {type: 'string'},
    /** halbe Aufloesung zum schnellen Pruefen */
    schnell: {type: 'boolean', default: false},
  },
});

/** Ueberschreibt nie ein fertiges Video: ..._2.mp4, ..._3.mp4 */
const freierName = (basis: string) => {
  let pfad = path.join(AUSGABE, `${basis}.mp4`);
  for (let i = 2; existsSync(pfad); i++) pfad = path.join(AUSGABE, `${basis}_${i}.mp4`);
  return pfad;
};

const main = async () => {
  const start = Date.now();
  const video = await bereiteVor({datum: optionen.datum});

  schritt('Video rendern');
  // Eigener Chrome moeglich (z. B. auf Servern), sonst laedt Remotion einmalig den passenden.
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  await ensureBrowser({browserExecutable});
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  const composition = await selectComposition({serveUrl, id: 'Einsatzbericht', inputProps: video, browserExecutable});

  mkdirSync(AUSGABE, {recursive: true});
  const ort = video.titel.toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]+/gu, '-');
  const tag = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Berlin'}).format(new Date());
  // Mit Platzhaltern ist es eine Arbeitsfassung – das steht dann auch im Dateinamen
  const platzhalter = video.szenen.filter((s) => s.platzhalter).length;
  const ziel = freierName(`einsatzbericht_${ort}_${tag}${platzhalter ? '_PLATZHALTER' : ''}${optionen.schnell ? '_vorschau' : ''}`);

  let zuletzt = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps: video,
    browserExecutable,
    codec: 'h264',
    crf: optionen.schnell ? 26 : 19,
    // Filmkorn treibt die Dateigroesse: Deckel, damit auch 80 s unter ~70 MB bleiben (Upload-Limits)
    encodingMaxRate: '6800k',
    encodingBufferSize: '13600k',
    scale: optionen.schnell ? 0.5 : 1,
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'jpeg',
    jpegQuality: 95,
    audioCodec: 'aac',
    audioBitrate: '256k',
    outputLocation: ziel,
    onProgress: ({progress}) => {
      const p = Math.floor(progress * 20) * 5;
      if (p > zuletzt) info(`${(zuletzt = p)} %`);
    },
  });
  rmSync(serveUrl, {recursive: true, force: true});
  rmSync(TEMP, {recursive: true, force: true});

  const mb = statSync(ziel).size / 1024 / 1024;
  console.log(`\n✔ Fertig: out/${path.basename(ziel)} (${mb.toFixed(1)} MB, ${Math.round((Date.now() - start) / 1000)} s)`);
  if (warnungen.length) console.log(`\nHinweise:\n${warnungen.map((w) => `  ⚠️  ${w}`).join('\n')}`);
  if (platzhalter) {
    console.log(`\n⛔ ${platzhalter} von ${video.szenen.length} Szenen sind Platzhalter. Das ist eine Arbeitsfassung – NICHT posten.`);
  }
};

main().catch(zeigeFehler);
