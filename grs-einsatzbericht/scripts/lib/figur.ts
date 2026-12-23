import {spawn} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {FPS} from '../../src/config';
import type {Figurspur, Medium, Punkt} from '../../src/typen';
import {ffmpeg, info, PUBLIC, TEMP, warne, WURZEL} from './werkzeug';

type Ergebnis = {abdeckung: number; sicher: number; kasten: [number, number, number, number][] | null; grund?: 'keine' | 'unsicher'};
type Meta = Ergebnis & {frames: number};

const EINRICHTEN = 'Einmalig einrichten: pip install "rembg[cpu]" (anderes Python: Umgebungsvariable PYTHON_PFAD setzen).';
/** Python oder rembg fehlt: einmal melden, danach nicht bei jeder Szene neu versuchen */
let ohnePython: string | null = null;

const nr = (i: number) => String(i).padStart(4, '0');

/** Startet scripts/figur.py und zeigt den Fortschritt. null = dieses Python gibt es nicht oder es ist keins. */
const laufe = (python: string, auftrag: object): Promise<{status: number | null; stdout: string; stderr: string} | null> =>
  new Promise((fertig) => {
    const lauf = spawn(python, [path.join(WURZEL, 'scripts/figur.py')], {stdio: ['pipe', 'pipe', 'pipe']});
    let [stdout, stderr, zuletzt] = ['', '', 0];
    lauf.on('error', () => fertig(null));
    lauf.stdout.on('data', (d) => (stdout += d));
    lauf.stderr.on('data', (d) => {
      stderr += d;
      const stand = String(d).match(/FORTSCHRITT (\d+)\/(\d+)/);
      if (stand && Number(stand[1]) - zuletzt >= 25) info(`  ${(zuletzt = Number(stand[1]))} von ${stand[2]} Bildern`);
    });
    lauf.on('close', (status) => fertig({status, stdout, stderr}));
    lauf.stdin.on('error', () => undefined);
    lauf.stdin.end(JSON.stringify(auftrag));
  });

const stelleFrei = async (auftrag: object): Promise<Ergebnis | null> => {
  const kandidaten = [process.env.PYTHON_PFAD, 'python3', 'python', 'py'].filter((k): k is string => Boolean(k));
  let ohneRembg = false;
  for (const python of kandidaten) {
    const lauf = await laufe(python, auftrag);
    if (!lauf) continue;
    if (lauf.status === 0) return JSON.parse(lauf.stdout);
    if (lauf.status === 3) {
      ohneRembg = true; // Python da, rembg fehlt – vielleicht hat es ein anderes Python
      continue;
    }
    // Windows legt "python3" als Platzhalter an, der nur auf den Store verweist: weiter zum naechsten
    if (!lauf.stderr.includes('FIGUR-START')) continue;
    throw new Error(`scripts/figur.py ist fehlgeschlagen:\n${lauf.stderr.trim().split('\n').slice(-6).join('\n')}`);
  }
  ohnePython = ohneRembg ? 'rembg ist nicht installiert' : 'Python wurde nicht gefunden';
  return null;
};

/**
 * Aura auf einem Clip: stellt die Figur in jedem gebrauchten Bild frei.
 * Ergebnis liegt in build/ und wird wiederverwendet, bis sich der Clip aendert oder die Szene laenger wird.
 * null = keine brauchbare Freistellung; die Aura laeuft dann vereinfacht ueber dem Clip (Grund wird gemeldet).
 */
export const bereiteFigurspur = async (medium: Medium, frames: number, szene: string): Promise<Figurspur | null> => {
  const anzahl = Math.max(1, Math.min(medium.frames ?? frames, frames));
  const ordner = `${medium.src.replace(/\.[^.]+$/, '')}-aura`;
  const ziel = path.join(PUBLIC, ordner);
  const metaDatei = path.join(ziel, 'meta.json');
  const vereinfacht = 'die Aura läuft vereinfacht über dem Clip statt hinter der Figur';

  let meta: Meta | null = existsSync(metaDatei) ? JSON.parse(readFileSync(metaDatei, 'utf8')) : null;
  if (!meta || meta.frames < anzahl) {
    if (ohnePython) return null;
    rmSync(ziel, {recursive: true, force: true});
    mkdirSync(path.join(ziel, 'bild'), {recursive: true});
    mkdirSync(path.join(ziel, 'figur'), {recursive: true});
    const quelle = path.join(PUBLIC, medium.src);
    await ffmpeg('ffmpeg', ['-y', '-i', quelle, '-frames:v', String(anzahl), '-start_number', '0', '-q:v', '2', path.join(ziel, 'bild', '%04d.jpg')]);
    info(`${szene}: Figur für die Aura in ${anzahl} Bildern freistellen (rembg, ca. ${Math.max(1, Math.round((anzahl * 1.5) / 60))} min, nur beim ersten Mal) …`);
    const ergebnis = await stelleFrei({
      bilder: Array.from({length: anzahl}, (_, i) => path.join(ziel, 'bild', `${nr(i)}.jpg`)),
      figuren: Array.from({length: anzahl}, (_, i) => path.join(ziel, 'figur', `${nr(i)}.webp`)),
    });
    if (!ergebnis) {
      rmSync(ziel, {recursive: true, force: true});
      warne(`${szene}: ${ohnePython} – ${vereinfacht}. ${EINRICHTEN}`);
      return null;
    }
    meta = {...ergebnis, frames: anzahl};
    // ohne brauchbare Figur werden die Bilder nicht gebraucht; das Ergebnis bleibt gemerkt
    if (!meta.kasten) for (const teil of ['bild', 'figur']) rmSync(path.join(ziel, teil), {recursive: true, force: true});
    writeFileSync(metaDatei, JSON.stringify(meta));
  }

  if (!meta.kasten) {
    warne(
      meta.grund === 'keine'
        ? `${szene}: im Clip ist keine Figur zu erkennen – ${vereinfacht}.`
        : `${szene}: Figur nicht sauber freigestellt (nur ${Math.round(meta.sicher * 100)} % sicher) – ${vereinfacht}. ` +
            'Hilft: Figur ganz im Bild, klare dunkle Kontur, deutlich heller oder dunkler als der Hintergrund.',
    );
    return null;
  }
  return {ordner, frames: meta.frames, kasten: meta.kasten};
};

/**
 * Sucht die hellsten Stellen eines aufbereiteten Bildes: dort sitzen die Sparkles ("sauber glaenzt").
 * Greift nacheinander das hellste Feld und haelt Abstand zu den schon gewaehlten.
 */
export const findeGlanzpunkte = async (medium: Medium, anzahl = 9): Promise<Punkt[]> => {
  let quelle = path.join(PUBLIC, medium.src);
  if (medium.art === 'clip') {
    // Clip: ein Bild aus dem hinteren Drittel – dort ist die Flaeche schon sauber
    mkdirSync(TEMP, {recursive: true});
    const bild = path.join(TEMP, `glanz-${path.basename(medium.src)}.jpg`);
    await ffmpeg('ffmpeg', ['-y', '-ss', (((medium.frames ?? 0) * 0.7) / FPS).toFixed(2), '-i', quelle, '-frames:v', '1', '-q:v', '3', bild]);
    quelle = bild;
  }
  const [w, h] = [36, Math.round(36 / medium.seite)];
  const grau = await sharp(quelle).greyscale().resize(w, h, {fit: 'fill'}).blur(1).raw().toBuffer();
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
