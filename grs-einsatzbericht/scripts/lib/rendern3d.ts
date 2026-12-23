import {mkdirSync, renameSync, rmSync} from 'node:fs';
import {availableParallelism} from 'node:os';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, renderMedia, selectComposition} from '@remotion/renderer';
import {MARKE} from '../../src/config';
import {SZENEN} from '../../src/szenen3d/szenen';
import {bereiteLogo, legeSchriftAb, leseAkzent} from './medien';
import {Bedienfehler, EINGABE, finde, info, PUBLIC, schritt, WURZEL} from './werkzeug';

/** GPU: "angle" ist auf Mac/Windows schnell, "swangle" rechnet ohne Grafikkarte */
export type Gl = 'angle' | 'swangle';
export const STANDARD_GL: Gl = process.env.CHROME_PFAD ? 'swangle' : 'angle';

/** Rendert 3D-Szenen nach input/ki/<name>.mp4. Mit `logo` traegt die Figur ein anderes Logo, solche Clips brauchen einen eigenen `ordner`. */
export const rendere3d = async (namen: string[], {proben = 6, parallel, skala = 1, gl = STANDARD_GL, ordner = path.join(EINGABE, 'ki'), logo: aufdruck}: {proben?: number; parallel?: number; skala?: number; gl?: Gl; ordner?: string; logo?: string} = {}) => {
  const falsch = namen.find((n) => !SZENEN[n]);
  if (falsch) throw new Bedienfehler(`Szene "${falsch}" gibt es nicht. Vorhanden: ${Object.keys(SZENEN).join(', ')}`);

  schritt(`${namen.length} 3D-Szenen rendern`);
  const browserExecutable = process.env.CHROME_PFAD ?? null;
  const chromiumOptions = {gl};
  await ensureBrowser({browserExecutable});
  legeSchriftAb();
  const logo = finde(EINGABE, MARKE.logo);
  if (!logo) throw new Bedienfehler(`input/${MARKE.logo} fehlt – daraus kommt die Farbe der Arbeitskleidung.`);
  await bereiteLogo(logo);
  const akzent = await leseAkzent(logo);
  const serveUrl = await bundle({entryPoint: path.join(WURZEL, 'src/index.ts'), publicDir: PUBLIC});
  mkdirSync(ordner, {recursive: true});

  // Ohne Grafikkarte rechnet jeder Browser auf genau einem Kern: lieber mehrere Clips nebeneinander
  const ohneGpu = gl === 'swangle';
  const offen = [...namen];
  const arbeiter = async () => {
    for (let name = offen.shift(); name; name = offen.shift()) {
      const start = Date.now();
      const inputProps = {name, akzent, proben, logo: aufdruck};
      const composition = await selectComposition({serveUrl, id: 'Szene3D', inputProps, browserExecutable, chromiumOptions, logLevel: 'error'});
      // Erst fertig rendern, dann umbenennen: ein Abbruch hinterlaesst nie einen halben Clip
      const teil = path.join(ordner, `.${name}.teil.mp4`);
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
        scale: skala,
        concurrency: ohneGpu ? 1 : null,
        timeoutInMilliseconds: 120_000,
        outputLocation: teil,
      });
      renameSync(teil, path.join(ordner, `${name}.mp4`));
      info(`${name}.mp4 (${Math.round((Date.now() - start) / 1000)} s)`);
    }
  };
  await Promise.all(Array.from({length: parallel ?? (ohneGpu ? availableParallelism() : 1)}, arbeiter));
  rmSync(serveUrl, {recursive: true, force: true});
};
