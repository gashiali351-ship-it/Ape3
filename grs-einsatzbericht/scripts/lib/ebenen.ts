import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {BREITE, HOEHE} from '../../src/config';
import type {Ebenen, Medium, Punkt} from '../../src/typen';
import {Bedienfehler, info, PUBLIC, TEMP, warne, WURZEL} from './werkzeug';

const ZIEL = path.join(PUBLIC, 'medien');
/** 1,25-fache Videogroesse: genug Reserve fuer Kamerafahrt und Parallax */
const B = BREITE * 1.25;
const H = HOEHE * 1.25;

export type AnimeBild = {medium: Medium; ebenen?: Ebenen};
type Meta = {abdeckung: number; sicher: number; kasten: [number, number, number, number] | null; grund?: 'keine' | 'unsicher'};

const EINRICHTEN =
  'Die Trennung in Figur und Hintergrund braucht Python mit rembg. Einmalig einrichten:\n' +
  '    pip install "rembg[cpu]"\n' +
  '  Danach noch einmal rendern. (Anderes Python benutzen: Umgebungsvariable PYTHON_PFAD setzen.)';

/** Startet scripts/ebenen.py einmal fuer alle offenen Bilder – das Modell wird so nur einmal geladen. */
const trenne = (auftraege: {ein: string; figur: string; hintergrund: string}[]): Meta[] => {
  const skript = path.join(WURZEL, 'scripts/ebenen.py');
  const kandidaten = [process.env.PYTHON_PFAD, 'python3', 'python', 'py'].filter((k): k is string => Boolean(k));
  let ohneRembg = false;
  for (const python of kandidaten) {
    const lauf = spawnSync(python, [skript], {
      input: JSON.stringify(auftraege),
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    if (lauf.error) continue; // dieses Python gibt es hier nicht
    if (lauf.status === 0) return JSON.parse(lauf.stdout);
    if (lauf.status === 3) {
      ohneRembg = true; // Python da, rembg fehlt – vielleicht hat es ein anderes Python
      continue;
    }
    // Windows legt "python3" als Platzhalter an, der nur auf den Store verweist: weiter zum naechsten
    if (!lauf.stderr.includes('EBENEN-START')) continue;
    throw new Error(`scripts/ebenen.py ist fehlgeschlagen:\n${lauf.stderr.trim().split('\n').slice(-6).join('\n')}`);
  }
  throw new Bedienfehler(ohneRembg ? EINRICHTEN : `Python wurde nicht gefunden. ${EINRICHTEN}`);
};

/**
 * Bringt alle Anime-Bilder auf 9:16 und trennt jedes in Figur und Hintergrund.
 * Ergebnisse liegen in build/ und werden wiederverwendet, bis sich die Bilddatei aendert.
 */
export const bereiteAnime = async (quellen: string[]): Promise<Map<string, AnimeBild>> => {
  mkdirSync(ZIEL, {recursive: true});
  mkdirSync(TEMP, {recursive: true});
  const bilder = new Map<string, AnimeBild>();
  const offen: {quelle: string; basis: string; ein: string; figur: string; hintergrund: string}[] = [];

  for (const quelle of new Set(quellen)) {
    const {size, mtimeMs} = statSync(quelle);
    const name = path.basename(quelle).replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-');
    const basis = `anime-${name}-${size.toString(36)}${Math.round(mtimeMs).toString(36)}`;
    const jpg = path.join(ZIEL, `${basis}.jpg`);
    bilder.set(quelle, {medium: {art: 'bild', src: `medien/${basis}.jpg`, seite: B / H}});

    if (existsSync(path.join(ZIEL, `${basis}-ebenen.json`)) && existsSync(jpg)) continue;
    try {
      const {width = 0, height = 0} = await sharp(quelle).rotate().metadata();
      if (width / height > 0.75) warne(`${path.basename(quelle)} ist kein Hochformat (${width}×${height}) – links und rechts wird viel abgeschnitten.`);
      else if (width < BREITE * 0.6) warne(`${path.basename(quelle)} ist klein (${width}×${height}) und wird unscharf.`);
      const voll = sharp(quelle).rotate().resize({width: B, height: H, fit: 'cover'}).flatten({background: '#0B1A2E'});
      const ein = path.join(TEMP, `${basis}.png`);
      await voll.clone().png().toFile(ein);
      await voll.clone().jpeg({quality: 92, chromaSubsampling: '4:4:4'}).toFile(jpg);
      offen.push({quelle, basis, ein, figur: path.join(ZIEL, `${basis}-figur.png`), hintergrund: path.join(ZIEL, `${basis}-hintergrund.jpg`)});
    } catch (e) {
      throw new Bedienfehler(`${path.basename(quelle)} lässt sich nicht lesen – Datei beschädigt?\n  ${(e as Error).message}`);
    }
  }

  if (offen.length) {
    info(`${offen.length === 1 ? '1 Anime-Bild' : `${offen.length} Anime-Bilder`} in Figur und Hintergrund trennen (rembg) …`);
    const metas = trenne(offen.map(({ein, figur, hintergrund}) => ({ein, figur, hintergrund})));
    offen.forEach((o, i) => writeFileSync(path.join(ZIEL, `${o.basis}-ebenen.json`), JSON.stringify(metas[i])));
  }

  for (const [quelle, bild] of bilder) {
    const basis = bild.medium.src.replace(/^medien\//, '').replace(/\.jpg$/, '');
    const {kasten, grund, sicher}: Meta = JSON.parse(readFileSync(path.join(ZIEL, `${basis}-ebenen.json`), 'utf8'));
    if (!kasten) {
      if (grund === 'unsicher') {
        warne(
          `${path.basename(quelle)}: Figur nicht sauber freigestellt (nur ${Math.round(sicher * 100)} % sicher) – läuft als eine Ebene, ohne Parallax und Aura. ` +
            'Hilft: Figur ganz im Bild, klare dunkle Kontur, deutlich heller oder dunkler als der Hintergrund.',
        );
      } else {
        info(`${path.basename(quelle)}: keine Figur im Bild – läuft als eine Ebene (nur Kamerafahrt)`);
      }
      continue;
    }
    const [x0, y0, x1, y1] = kasten;
    bild.ebenen = {
      hintergrund: `medien/${basis}-hintergrund.jpg`,
      figur: `medien/${basis}-figur.png`,
      kasten: {x: x0, y: y0, b: x1 - x0, h: y1 - y0},
    };
  }
  return bilder;
};

/**
 * Sucht die hellsten Stellen eines aufbereiteten Bildes: dort sitzen die Sparkles ("sauber glaenzt").
 * Greift nacheinander das hellste Feld und haelt Abstand zu den schon gewaehlten.
 */
export const findeGlanzpunkte = async (medium: Medium, anzahl = 9): Promise<Punkt[]> => {
  if (medium.art !== 'bild') return [];
  const [w, h] = [36, Math.round(36 / medium.seite)];
  const grau = await sharp(path.join(PUBLIC, medium.src)).greyscale().resize(w, h, {fit: 'fill'}).blur(1).raw().toBuffer();
  const felder: Punkt[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [px, py] = [(x + 0.5) / w, (y + 0.5) / h];
      // Raender bleiben frei: dort sitzt der Panel-Rahmen
      if (px < 0.1 || px > 0.9 || py < 0.1 || py > 0.9) continue;
      felder.push({x: px, y: py, g: grau[y * w + x] / 255});
    }
  }
  felder.sort((a, b) => b.g - a.g);
  const punkte: Punkt[] = [];
  for (const f of felder) {
    if (punkte.length >= anzahl) break;
    if (punkte.every((p) => Math.hypot(p.x - f.x, (p.y - f.y) / medium.seite) > 0.17)) punkte.push(f);
  }
  const hellste = punkte[0]?.g || 1;
  return punkte.map((p) => ({x: +p.x.toFixed(3), y: +p.y.toFixed(3), g: +(p.g / hellste).toFixed(2)}));
};
