import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import type {Effekt} from '../../src/typen';
import {Bedienfehler, EINGABE, finde} from './werkzeug';

export type SkriptSzene = {
  nr: number;
  typ: 'clip' | 'foto';
  /** voller Pfad; fehlt die Datei, nur der Name */
  datei: string;
  /** Datei liegt nicht im Ordner: die Szene laeuft als Platzhalter */
  fehlt: boolean;
  /** so steht die Datei auf dem Platzhalter, z. B. "input/clips/szene05.mp4" */
  anzeige: string;
  /** Nummer auf dem Platzhalter: aus dem Dateinamen (szene05 -> 5), sonst die Stelle im Skript */
  nummer: number;
  /** was der Clip zeigen soll – steht auf dem Platzhalter, solange der Clip fehlt */
  beschreibung?: string;
  paar?: string;
  paarFehlt: boolean;
  phase: 'story' | 'vorher' | 'nachher';
  ort: string;
  zahl?: string;
  /** Szene startet mit dem Satz, in dem dieser Text gesprochen wird */
  bei?: string;
  /** Wunschlaenge in Sekunden */
  dauer?: number;
  /** nur Clips: erst ab dieser Sekunde benutzen */
  ab?: number;
  /** Uebergang in diese Szene hinein; ohne Angabe entscheidet die Vorlage */
  uebergang?: 'blende' | 'schnitt' | 'kachel';
  /** nur gezielt: speed, fahrt, aura, glanz */
  effekte: Effekt[];
  schnee: boolean;
};

const BILD = /\.(jpe?g|png|webp|avif|heic|heif)$/i;
const CLIP = /\.(mp4|mov|webm|m4v|mkv)$/i;
export const istClip = (datei: string) => CLIP.test(datei);

const ERLAUBT = ['typ', 'datei', 'beschreibung', 'ort', 'phase', 'paar', 'zahl', 'bei', 'dauer', 'ab', 'uebergang', 'effekt', 'schnee'];
const EFFEKTE: Effekt[] = ['speed', 'fahrt', 'aura', 'glanz'];
const ORDNER = {clip: 'clips', foto: 'fotos'} as const;

const suche = (typ: 'clip' | 'foto', name: string) => finde(path.join(EINGABE, ORDNER[typ]), name);
/** Gross-/Kleinschreibung und Umlaut-Kodierung duerfen keine zweite Datei vortaeuschen */
const gleich = (pfad: string) => path.basename(pfad).normalize('NFC').toLowerCase();

export const ladeSkript = (): {szenen: SkriptSzene[]; datum: string | null} => {
  const datei = path.join(EINGABE, 'script.json');
  if (!existsSync(datei)) throw new Bedienfehler('input/script.json fehlt.');

  let roh: unknown;
  const text = readFileSync(datei, 'utf8').replace(/^\uFEFF/, '');
  try {
    roh = JSON.parse(text);
  } catch (e) {
    const typografisch = /[„“”]\s*[:,}\]]/.test(text)
      ? '\n  Vermutlich typografische Anführungszeichen („ “) – in JSON sind nur gerade " erlaubt.'
      : '\n  Häufigste Ursachen: fehlendes Komma zwischen zwei Szenen oder ein Komma zu viel nach der letzten.';
    throw new Bedienfehler(`input/script.json ist kein gültiges JSON: ${(e as Error).message}${typografisch}`);
  }

  const liste = Array.isArray(roh) ? roh : (roh as {szenen?: unknown})?.szenen;
  const datum = Array.isArray(roh) ? null : ((roh as {datum?: string}).datum ?? null);
  if (!Array.isArray(liste) || liste.length === 0) {
    throw new Bedienfehler('input/script.json enthält keine Szenen (erwartet wird eine Liste [ {...}, {...} ]).');
  }

  let ort = '';
  const szenen = liste.map((s: Record<string, unknown>, i): SkriptSzene => {
    const nr = i + 1;
    const unbekannt = Object.keys(s).filter((k) => !ERLAUBT.includes(k));
    if (unbekannt.length) {
      throw new Bedienfehler(`Szene ${nr}: unbekanntes Feld "${unbekannt[0]}". Erlaubt: ${ERLAUBT.join(', ')}.`);
    }
    const {typ} = s;
    if (typ === 'ki' || typ === 'anime') {
      throw new Bedienfehler(
        `Szene ${nr}: "typ": "${typ}" gibt es nicht mehr. Jede Szene ist jetzt ein eigener Clip: "typ": "clip", Datei in input/clips/ (szene01.mp4 …).`,
      );
    }
    if (typ !== 'clip' && typ !== 'foto') throw new Bedienfehler(`Szene ${nr}: "typ" muss "clip" oder "foto" sein.`);
    if (typeof s.datei !== 'string' || !s.datei) throw new Bedienfehler(`Szene ${nr}: "datei" fehlt.`);
    if (!BILD.test(s.datei) && !istClip(s.datei)) {
      throw new Bedienfehler(`Szene ${nr}: Dateityp von "${s.datei}" wird nicht unterstützt (mp4, mov, webm, jpg, png, webp, heic).`);
    }
    if (typ === 'clip' && !istClip(s.datei)) {
      throw new Bedienfehler(`Szene ${nr}: "${s.datei}" ist ein Standbild. Clip-Szenen brauchen einen Clip mit echter Bewegung (mp4, mov, webm) in input/clips/.`);
    }
    if (s.beschreibung !== undefined && typeof s.beschreibung !== 'string') {
      throw new Bedienfehler(`Szene ${nr}: "beschreibung" ist ein Text: was der Clip zeigen soll.`);
    }

    const phase = (s.phase ?? (typ === 'clip' ? 'story' : undefined)) as SkriptSzene['phase'];
    if (typ === 'clip' && phase !== 'story') throw new Bedienfehler(`Szene ${nr}: Clips haben immer "phase": "story".`);
    if (typ === 'foto') {
      if (phase !== 'vorher' && phase !== 'nachher') {
        throw new Bedienfehler(`Szene ${nr}: Fotos brauchen "phase": "vorher" oder "nachher".`);
      }
      if (s.paar !== undefined && (istClip(s.datei) || istClip(String(s.paar)))) {
        throw new Bedienfehler(`Szene ${nr}: Der Vorher/Nachher-Wischer ("paar") braucht zwei Bilder, keine Clips.`);
      }
    }
    if (s.paar !== undefined && phase !== 'nachher') {
      throw new Bedienfehler(`Szene ${nr}: "paar" geht nur bei Fotos mit "phase": "nachher".`);
    }
    if (s.dauer !== undefined && !(typeof s.dauer === 'number' && s.dauer >= 1)) {
      throw new Bedienfehler(`Szene ${nr}: "dauer" muss eine Zahl in Sekunden sein (mindestens 1).`);
    }

    if (s.ab !== undefined && !(typeof s.ab === 'number' && s.ab >= 0 && istClip(s.datei))) {
      throw new Bedienfehler(`Szene ${nr}: "ab" ist die Startsekunde in einem Clip (Zahl ab 0) und geht nicht bei Bildern.`);
    }
    if (s.uebergang !== undefined && !(typ === 'clip' ? ['blende', 'schnitt'] : ['blende', 'schnitt', 'kachel']).includes(String(s.uebergang))) {
      throw new Bedienfehler(`Szene ${nr}: "uebergang" muss "blende" oder "schnitt" sein (bei Fotos auch "kachel").`);
    }
    const effekte = (s.effekt === undefined ? [] : Array.isArray(s.effekt) ? s.effekt : [s.effekt]) as Effekt[];
    const falsch = effekte.find((e) => !EFFEKTE.includes(e));
    if (falsch !== undefined) {
      throw new Bedienfehler(`Szene ${nr}: "effekt": "${falsch}" kenne ich nicht. Möglich: ${EFFEKTE.join(', ')}.`);
    }
    const nurClip = effekte.find((e) => e !== 'glanz');
    if (typ === 'foto' && nurClip) {
      throw new Bedienfehler(`Szene ${nr}: "effekt": "${nurClip}" geht nur bei Clips. Echte Fotos bleiben echt (erlaubt ist dort nur "glanz" auf einem Nachher-Foto).`);
    }
    if (typ === 'foto' && effekte.includes('glanz') && phase !== 'nachher') {
      throw new Bedienfehler(`Szene ${nr}: "effekt": "glanz" geht bei Fotos nur auf "phase": "nachher" – Dreck glänzt nicht.`);
    }
    if (s.schnee !== undefined && !(typeof s.schnee === 'boolean' && typ === 'clip')) {
      throw new Bedienfehler(`Szene ${nr}: "schnee" ist true oder false und geht nur bei Clips.`);
    }

    if (typeof s.ort === 'string' && s.ort.trim()) ort = s.ort.trim().toLocaleUpperCase('de-DE');
    const pfad = suche(typ, s.datei);
    const paar = s.paar === undefined ? undefined : String(s.paar);
    const paarPfad = paar === undefined ? null : suche('foto', paar);
    const ziffern = path.basename(s.datei).match(/(\d+)\.[^.]+$/);
    return {
      nr,
      typ,
      datei: pfad ?? s.datei,
      fehlt: !pfad,
      anzeige: `input/${ORDNER[typ]}/${path.basename(s.datei)}`,
      nummer: typ === 'clip' && ziffern ? Number(ziffern[1]) : nr,
      beschreibung: typeof s.beschreibung === 'string' && s.beschreibung.trim() ? s.beschreibung.trim() : undefined,
      paar: paar === undefined ? undefined : (paarPfad ?? paar),
      paarFehlt: paar !== undefined && !paarPfad,
      phase,
      ort,
      zahl: s.zahl === undefined ? undefined : String(s.zahl),
      bei: typeof s.bei === 'string' ? s.bei : undefined,
      dauer: s.dauer as number | undefined,
      ab: s.ab as number | undefined,
      uebergang: s.uebergang as SkriptSzene['uebergang'],
      effekte,
      // draussen schneit es; bei Szenen in der Wohnung im Skript "schnee": false setzen
      schnee: typ === 'clip' && s.schnee !== false,
    };
  });

  // Jede Szene hat ihr EIGENES Bild: dieselbe Datei darf nie in zwei Szenen stehen –
  // auch nicht als Kopie unter anderem Namen (deshalb zaehlt zusaetzlich der Inhalt).
  const orte = new Map<string, {nrn: number[]; namen: Set<string>}>();
  const merke = (schluessel: string, s: SkriptSzene) => {
    const ort = orte.get(schluessel) ?? {nrn: [], namen: new Set<string>()};
    if (!ort.nrn.includes(s.nr)) ort.nrn.push(s.nr);
    ort.namen.add(path.basename(s.datei));
    orte.set(schluessel, ort);
  };
  for (const s of szenen) {
    merke(`name:${s.typ}/${gleich(s.datei)}`, s);
    if (!s.fehlt) merke(`inhalt:${createHash('sha1').update(readFileSync(s.datei)).digest('hex')}`, s);
  }
  const doppelt = new Map<string, string>();
  for (const {nrn, namen} of orte.values()) {
    if (nrn.length < 2) continue;
    const dateien = [...namen];
    doppelt.set(
      nrn.join('+'),
      dateien.length === 1
        ? `${dateien[0]} steht in Szene ${nrn.join(' und ')}.`
        : `${dateien.join(' und ')} (Szene ${nrn.join(' und ')}) sind dieselbe Datei unter zwei Namen.`,
    );
  }
  if (doppelt.size) {
    throw new Bedienfehler(
      [...doppelt.values()].join('\n  ') +
        '\n  Ein Bild oder Clip darf nie in zwei Szenen vorkommen: jede Szene braucht ihre eigene Datei.' +
        '\n  (Aus einem langen Handyvideo für zwei Szenen zwei verschiedene Ausschnitte schneiden.)',
    );
  }

  const erster = szenen.find((s) => s.ort)?.ort;
  if (!erster) throw new Bedienfehler('Mindestens eine Szene (am besten die erste) braucht einen "ort", z. B. "SCHWABING".');
  for (const s of szenen) s.ort ||= erster;
  return {szenen, datum};
};
