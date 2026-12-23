import {copyFileSync, existsSync, mkdirSync, readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {AKZENT_RESERVE, BREITE, FARBEN, FPS, HOEHE, MARKE} from '../../src/config';
import type {Medium} from '../../src/typen';
import {istClip} from './skript';
import {Bedienfehler, ffmpeg, info, PUBLIC, warne, WURZEL} from './werkzeug';

const ZIEL = path.join(PUBLIC, 'medien');

export const legeSchriftAb = () => {
  mkdirSync(path.join(PUBLIC, 'schrift'), {recursive: true});
  for (const g of [500, 600, 700, 800]) {
    copyFileSync(
      path.join(WURZEL, 'node_modules/@fontsource/inter/files', `inter-latin-${g}-normal.woff2`),
      path.join(PUBLIC, 'schrift', `inter-${g}.woff2`),
    );
  }
};

/** Groesse + Aenderungszeit im Namen: getauschte Dateien werden neu aufbereitet, der Rest bleibt gecacht. */
const zielname = (quelle: string, endung: string, ab = 0) => {
  const {size, mtimeMs} = statSync(quelle);
  const ordner = path.basename(path.dirname(quelle));
  const name = path.basename(quelle).replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-');
  return `${ordner}-${name}-${size.toString(36)}${Math.round(mtimeMs).toString(36)}${ab ? `-ab${Math.round(ab * 100)}` : ''}.${endung}`;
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

const clip = async (quelle: string, ab: number): Promise<Medium> => {
  const name = zielname(quelle, 'mp4', ab);
  const ziel = path.join(ZIEL, name);
  if (!existsSync(ziel)) {
    info(`Clip aufbereiten: ${path.basename(quelle)}`);
    // Einheitlich 1080x1920, 30 fps, ohne Ton – egal ob Kling, Runway, Sora oder Handy.
    await ffmpeg('ffmpeg', [
      '-y', ...(ab ? ['-ss', String(ab)] : []), '-i', quelle, '-an', '-map_metadata', '-1',
      '-vf', `scale=${BREITE}:${HOEHE}:flags=lanczos:force_original_aspect_ratio=increase,crop=${BREITE}:${HOEHE},format=yuv420p`,
      '-r', String(FPS), '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-g', '15', '-movflags', '+faststart',
      ziel,
    ]);
  }
  const frames = await videoFrames(ziel);
  if (frames < FPS) warne(`${path.basename(quelle)} ${ab ? `ab Sekunde ${ab} ` : ''}ist kürzer als 1 Sekunde.`);
  return {art: 'clip', src: `medien/${name}`, frames};
};

export const bereiteMedium = async (quelle: string, ab = 0): Promise<Medium> => {
  mkdirSync(ZIEL, {recursive: true});
  try {
    return istClip(quelle) ? await clip(quelle, ab) : await bild(quelle);
  } catch (e) {
    throw new Bedienfehler(`${path.basename(quelle)} lässt sich nicht lesen – Datei beschädigt?\n  ${(e as Error).message}`);
  }
};

/** Schneidet das Logo zu. Schwarze und dunkelgraue Teile werden weiss, sonst verschwinden sie auf dem dunklen Grund. */
export const bereiteLogo = async (quelle: string, name = 'logo.png') => {
  mkdirSync(ZIEL, {recursive: true});
  const {data, info: bild} = await sharp(quelle)
    .ensureAlpha()
    .trim()
    .resize({width: 1280, height: 840, fit: 'inside'})
    .raw()
    .toBuffer({resolveWithObject: true});
  let deckend = 0;
  let dunkel = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    deckend++;
    const {s, l} = hsl(data[i], data[i + 1], data[i + 2]);
    if (l < 0.35 && (s < 0.35 || l < 0.1)) dunkel++;
  }
  if (deckend > bild.width * bild.height * 0.98) {
    warne(`${path.basename(quelle)} hat keinen transparenten Hintergrund – im Outro ist ein Kasten zu sehen.`);
  } else if (dunkel > deckend * 0.1) {
    for (let i = 0; i < data.length; i += 4) {
      const {s, l} = hsl(data[i], data[i + 1], data[i + 2]);
      // Kantenpixel zwischen Schwarz und Farbe nur so weit aufhellen, wie sie farblos sind
      const farbig = Math.min(1, (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])) / 90);
      if (l < 0.5 || s < 0.35) for (let k = 0; k < 3; k++) data[i + k] = Math.round(255 + (data[i + k] - 255) * farbig);
    }
    info(`${path.basename(quelle)}: dunkle Teile für den dunklen Hintergrund auf Weiß gedreht`);
  }
  await sharp(data, {raw: {width: bild.width, height: bild.height, channels: 4}}).png().toFile(path.join(ZIEL, name));
};

const hsl = (r: number, g: number, b: number) => {
  const [x, n] = [Math.max(r, g, b) / 255, Math.min(r, g, b) / 255];
  const d = x - n;
  const l = (x + n) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const h = d === 0 ? 0 : x === R ? ((G - B) / d + 6) % 6 : x === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return {h: h * 60, s, l};
};
const hex = (rgb: number[]) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
const helligkeit = (rgb: number[]) => {
  const [r, g, b] = rgb.map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kontrast = (a: number[], b: number[]) => {
  const [x, y] = [helligkeit(a), helligkeit(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/**
 * Liest das Blau aus dem Logo: die haeufigste kraeftige Farbe im Blaubereich.
 * Ist sie auf dem dunkelblauen Grund kaum zu sehen, wird sie bei gleichem Farbton aufgehellt.
 */
export const leseAkzent = async (quelle: string): Promise<string> => {
  const {data} = await sharp(quelle).resize(400, 400, {fit: 'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  const faecher = new Map<number, {n: number; summe: number[]}>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const {h, s, l} = hsl(r, g, b);
    if (h < 185 || h > 255 || s < 0.35 || l < 0.12 || l > 0.85) continue;
    const fach = Math.round(h / 6) * 100 + Math.round(l * 12);
    const f = faecher.get(fach) ?? {n: 0, summe: [0, 0, 0]};
    f.n++;
    f.summe = f.summe.map((x, k) => x + [r, g, b][k]);
    faecher.set(fach, f);
  }
  const bestes = [...faecher.values()].sort((a, b) => b.n - a.n)[0];
  if (!bestes || bestes.n < 30) {
    warne(`In ${MARKE.logo} ist kein Blau zu finden – Akzentfarbe ${AKZENT_RESERVE} aus der Reserve.`);
    return AKZENT_RESERVE;
  }
  const logo = bestes.summe.map((x) => x / bestes.n);
  const grund = [1, 3, 5].map((i) => parseInt(FARBEN.grund.slice(i, i + 2), 16));
  let farbe = logo;
  while (kontrast(farbe, grund) < 3.4) farbe = farbe.map((x) => x + (255 - x) * 0.05);
  info(`Akzentfarbe aus dem Logo: ${hex(logo)}${farbe === logo ? '' : ` – auf Dunkelblau zu dunkel, aufgehellt auf ${hex(farbe)}`}`);
  return hex(farbe);
};
