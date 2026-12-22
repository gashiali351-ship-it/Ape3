import {mkdirSync, rmSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, selectComposition} from '@remotion/renderer';
import {MARKE} from '../src/config';
import {SZENEN} from '../src/szenen3d/szenen';
import {legeSchriftAb, zeigeFehler} from './prepare';
import {bereiteLogo, leseAkzent} from './lib/medien';
import {Bedienfehler, EINGABE, finde, info, PUBLIC, schritt, WURZEL} from './lib/werkzeug';

/**
 * Rendert die animierten 3D-Szenen nach input/ki/<name>.mp4.
 *   npm run szenen                     alle
 *   npm run szenen -- klingeln tuer    nur diese
 */
const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    /** Bilder pro Frame fuer Kantenglaettung und Bewegungsunschaerfe */
    proben: {type: 'string', default: '6'},
    /** Wie viele Clips gleichzeitig */
    parallel: {type: 'string'},
    skala: {type: 'string', default: '1'},
    /** GPU: "angle" ist auf Mac/Windows schnell, "swangle" rechnet ohne Grafikkarte */
    gl: {type: 'string', default: process.env.CHROME_PFAD ? 'swangle' : 'angle'},
  },
});

// Ohne Grafikkarte rechnet jeder Browser auf genau einem Kern: lieber mehrere Clips nebeneinander
const ohneGpu = values.gl === 'swangle';

const main = async () => {
  const namen = positionals.length ? positionals : Object.keys(SZENEN);
  const falsch = namen.find((n) => !SZENEN[n]);
  if (falsch) throw new Bedienfehler(`Szene "${falsch}" gibt es nicht. Vorhanden: ${Object.keys(SZENEN).join(', ')}`);

  schritt(`${namen.length} 3D-Szenen rendern`);
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  const chromiumOptions = {gl: values.gl as 'angle' | 'swangle'};
  await ensureBrowser({browserExecutable});
  legeSchriftAb();
  const logo = finde(EINGABE, MARKE.logo);
  if (!logo) throw new Bedienfehler(`input/${MARKE.logo} fehlt – daraus kommt die Farbe der Arbeitskleidung.`);
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  mkdirSync(path.join(EINGABE, 'ki'), {recursive: true});

  const offen = [...namen];
  const arbeiter = async () => {
    for (let name = offen.shift(); name; name = offen.shift()) {
      const start = Date.now();
      const inputProps = {name, akzent, proben: Number(values.proben)};
      const composition = await selectComposition({serveUrl, id: 'Szene3D', inputProps, browserExecutable, chromiumOptions, logLevel: 'error'});
      await renderMedia({
        serveUrl,
        composition,
        inputProps,
        browserExecutable,
        chromiumOptions,
        logLevel: 'error',
        codec: 'h264',
        crf: 14,
        pixelFormat: 'yuv420p',
        colorSpace: 'bt709',
        imageFormat: 'jpeg',
        jpegQuality: 96,
        muted: true,
        scale: Number(values.skala),
        concurrency: ohneGpu ? 1 : null,
        timeoutInMilliseconds: 120_000,
        outputLocation: path.join(EINGABE, 'ki', `${name}.mp4`),
      });
      info(`${name}.mp4 (${Math.round((Date.now() - start) / 1000)} s)`);
    }
  };
  await Promise.all(Array.from({length: Number(values.parallel ?? (ohneGpu ? availableParallelism() : 1))}, arbeiter));
  rmSync(serveUrl, {recursive: true, force: true});
};

main().catch(zeigeFehler);
