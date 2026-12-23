import {mkdirSync, rmSync, statSync} from 'node:fs';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, selectComposition} from '@remotion/renderer';
import {meistere} from './master';
import {AUSGABE, info, PUBLIC, schritt, TEMP, warnungen, WURZEL} from './werkzeug';

/** Rendert eine Komposition nach `ziel` und meldet Groesse, Dauer und Hinweise. Mit `lufs` wird der Ton am Ende auf diese Lautheit gebracht. */
export const rendereFilm = async ({id, inputProps, ziel, schnell, start, lufs}: {id: string; inputProps: Record<string, unknown>; ziel: string; schnell: boolean; start: number; lufs?: number}) => {
  schritt('Video rendern');
  // Eigener Chrome moeglich (z. B. auf Servern), sonst laedt Remotion einmalig den passenden.
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  await ensureBrowser({browserExecutable});
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  const composition = await selectComposition({serveUrl, id, inputProps, browserExecutable});

  mkdirSync(AUSGABE, {recursive: true});
  let zuletzt = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    browserExecutable,
    codec: 'h264',
    crf: schnell ? 26 : 19,
    // Filmkorn treibt die Dateigroesse: Deckel, damit auch 80 s unter ~70 MB bleiben (Upload-Limits)
    encodingMaxRate: '6800k',
    encodingBufferSize: '13600k',
    scale: schnell ? 0.5 : 1,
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
  if (lufs !== undefined) await meistere(ziel, lufs);
  rmSync(TEMP, {recursive: true, force: true});

  const mb = statSync(ziel).size / 1024 / 1024;
  console.log(`\n✔ Fertig: out/${path.basename(ziel)} (${mb.toFixed(1)} MB, ${Math.round((Date.now() - start) / 1000)} s)`);
  if (warnungen.length) console.log(`\nHinweise:\n${warnungen.map((w) => `  ⚠️  ${w}`).join('\n')}`);
};
