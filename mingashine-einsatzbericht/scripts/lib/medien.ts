import {existsSync, mkdirSync, readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {BREITE, FPS, HOEHE} from '../../src/config';
import type {Medium} from '../../src/typen';
import {istClip} from './skript';
import {Bedienfehler, ffmpeg, info, PUBLIC, warne} from './werkzeug';

const ZIEL = path.join(PUBLIC, 'medien');

/** Groesse + Aenderungszeit im Namen: getauschte Dateien werden neu aufbereitet, der Rest bleibt gecacht. */
const zielname = (quelle: string, endung: string) => {
  const {size, mtimeMs} = statSync(quelle);
  const ordner = path.basename(path.dirname(quelle));
  const name = path.basename(quelle).replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-');
  return `${ordner}-${name}-${size.toString(36)}${Math.round(mtimeMs).toString(36)}.${endung}`;
};

const ladeBild = async (quelle: string) => {
  if (!/\.hei[cf]$/i.test(quelle)) return sharp(quelle);
  // iPhone-Fotos: sharp kann kein HEIC lesen
  const {default: convert} = await import('heic-convert');
  const jpg = await convert({buffer: readFileSync(quelle), format: 'JPEG', quality: 0.95});
  return sharp(Buffer.from(jpg));
};

const bild = async (quelle: string): Promise<Medium> => {
  const name = zielname(quelle, 'jpg');
  const ziel = path.join(ZIEL, name);
  if (!existsSync(ziel)) {
    const eingang = await ladeBild(quelle);
    // rotate() ohne Argument uebernimmt die EXIF-Drehung; Metadaten (auch GPS!) fallen dabei weg.
    // 1.5-fache Videogroesse reicht fuer Push-in und Detail-Ausschnitte.
    await eingang
      .rotate()
      .resize({width: BREITE * 1.5, height: HOEHE * 1.5, fit: 'outside', withoutEnlargement: true})
      .flatten({background: '#0B1A2E'})
      .jpeg({quality: 92, chromaSubsampling: '4:4:4'})
      .toFile(ziel);
    const {width, height} = await sharp(ziel).metadata();
    if (Math.max(width / BREITE, height / HOEHE) < 0.55 || Math.min(width, height) < 600) {
      warne(`${path.basename(quelle)} ist klein (${width}×${height}) und wird im Vollbild unscharf.`);
    }
  }
  return {art: 'bild', src: `medien/${name}`};
};

export const videoFrames = async (datei: string) => {
  const daten = JSON.parse(await ffmpeg('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', datei]));
  const spur = daten.streams.find((s: {codec_type: string}) => s.codec_type === 'video');
  return Math.floor(Number(spur?.duration ?? daten.format.duration) * FPS);
};

const clip = async (quelle: string): Promise<Medium> => {
  const name = zielname(quelle, 'mp4');
  const ziel = path.join(ZIEL, name);
  if (!existsSync(ziel)) {
    info(`Clip aufbereiten: ${path.basename(quelle)}`);
    // Einheitlich 1080x1920, 30 fps, ohne Ton – egal ob Kling, Runway, Sora oder Handy.
    await ffmpeg('ffmpeg', [
      '-y', '-i', quelle, '-an',
      '-vf', `scale=${BREITE}:${HOEHE}:force_original_aspect_ratio=increase,crop=${BREITE}:${HOEHE},format=yuv420p`,
      '-r', String(FPS), '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-g', '15', '-movflags', '+faststart',
      ziel,
    ]);
  }
  const frames = await videoFrames(ziel);
  if (frames < FPS) warne(`${path.basename(quelle)} ist kürzer als 1 Sekunde.`);
  return {art: 'clip', src: `medien/${name}`, frames};
};

export const bereiteMedium = async (quelle: string): Promise<Medium> => {
  mkdirSync(ZIEL, {recursive: true});
  try {
    return istClip(quelle) ? await clip(quelle) : await bild(quelle);
  } catch (e) {
    throw new Bedienfehler(`${path.basename(quelle)} lässt sich nicht lesen – Datei beschädigt?\n  ${(e as Error).message}`);
  }
};

export const bereiteLogo = async (quelle: string) => {
  mkdirSync(ZIEL, {recursive: true});
  await sharp(quelle)
    .trim()
    .resize({width: 1280, height: 840, fit: 'inside'})
    .png()
    .toFile(path.join(ZIEL, 'logo.png'))
    .catch(() => sharp(quelle).png().toFile(path.join(ZIEL, 'logo.png')));

  const {data, info: bildinfo} = await sharp(quelle).resize(200).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  let hell = 0;
  let deckend = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    deckend++;
    hell += 0.21 * data[i] + 0.72 * data[i + 1] + 0.07 * data[i + 2];
  }
  if (deckend > bildinfo.width * bildinfo.height * 0.98) {
    warne('logo.png hat keinen transparenten Hintergrund – im Outro ist ein Kasten zu sehen.');
  } else if (deckend && hell / deckend < 70) {
    warne('logo.png ist sehr dunkel – auf dem dunkelblauen Outro kaum lesbar. Besser die helle Logo-Version nehmen.');
  }
};
