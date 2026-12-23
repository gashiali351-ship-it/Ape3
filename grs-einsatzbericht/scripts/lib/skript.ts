import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {Bedienfehler, dateien, EINGABE, finde} from './werkzeug';

export type SkriptSzene = {
  nr: number;
  typ: 'ki' | 'foto';
  datei: string;
  paar?: string;
  phase: 'story' | 'vorher' | 'nachher';
  ort: string;
  zahl?: string;
  /** Szene startet, wenn dieser Text gesprochen wird */
  bei?: string;
  /** feste Laenge in Sekunden */
  dauer?: number;
  /** nur Clips: erst ab dieser Sekunde benutzen */
  ab?: number;
  /** So viele Sekunden schweigt die Stimme vor dem Stichwort */
  pause?: number;
  /** nur Fotos: naeher ran, [Prozent von links, Prozent von oben, Zoom] */
  nah?: [number, number, number];
  /** Uebergang in diese Szene hinein; ohne Angabe entscheidet die Vorlage */
  uebergang?: 'blende' | 'schnitt' | 'kachel';
};

const BILD = /\.(jpe?g|png|webp|avif|heic|heif)$/i;
const CLIP = /\.(mp4|mov|webm|m4v|mkv)$/i;
export const istClip = (datei: string) => CLIP.test(datei);

const ERLAUBT = ['typ', 'datei', 'ort', 'phase', 'paar', 'zahl', 'bei', 'dauer', 'ab', 'pause', 'nah', 'uebergang'];

const suche = (typ: 'ki' | 'foto', name: string, nr: number, feld: string) => {
  const ordner = typ === 'ki' ? 'ki' : 'fotos';
  const pfad = finde(path.join(EINGABE, ordner), name);
  if (pfad) return pfad;
  const da = dateien(path.join(EINGABE, ordner));
  throw new Bedienfehler(
    `Szene ${nr}: "${feld}": "${name}" liegt nicht in input/${ordner}/.\n` +
      `  Vorhanden: ${da.length ? da.join(', ') : '(Ordner ist leer)'}`,
  );
};

export type Skript = {
  szenen: SkriptSzene[];
  datum: string | null;
  /** Saetze der Aufnahme, die im Video fehlen sollen */
  weglassen: string[];
};

export const ladeSkript = (): Skript => {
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

  const kopf = (Array.isArray(roh) ? {szenen: roh} : (roh ?? {})) as Record<string, unknown>;
  const fremd = Object.keys(kopf).find((k) => !['szenen', 'datum', 'weglassen', 'brand'].includes(k));
  if (fremd) throw new Bedienfehler(`input/script.json: unbekanntes Feld "${fremd}". Erlaubt: brand, szenen, datum, weglassen.`);
  const liste = kopf.szenen;
  const datum = (kopf.datum as string | undefined) ?? null;
  const weglassen = kopf.weglassen ?? [];
  if (!Array.isArray(weglassen) || !weglassen.every((x) => typeof x === 'string' && x.trim())) {
    throw new Bedienfehler('input/script.json: "weglassen" ist eine Liste von Sätzen, z. B. ["Nicht mehr, nicht weniger."].');
  }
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
    if (typ !== 'ki' && typ !== 'foto') throw new Bedienfehler(`Szene ${nr}: "typ" muss "ki" oder "foto" sein.`);
    if (typeof s.datei !== 'string' || !s.datei) throw new Bedienfehler(`Szene ${nr}: "datei" fehlt.`);
    if (!BILD.test(s.datei) && !istClip(s.datei)) {
      throw new Bedienfehler(`Szene ${nr}: Dateityp von "${s.datei}" wird nicht unterstützt (jpg, png, webp, heic, mp4, mov, webm).`);
    }

    const phase = (s.phase ?? (typ === 'ki' ? 'story' : undefined)) as SkriptSzene['phase'];
    if (typ === 'ki' && phase !== 'story') throw new Bedienfehler(`Szene ${nr}: KI-Szenen haben immer "phase": "story".`);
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
    if (s.uebergang !== undefined && !(typ === 'ki' ? ['blende', 'schnitt'] : ['blende', 'schnitt', 'kachel']).includes(String(s.uebergang))) {
      throw new Bedienfehler(`Szene ${nr}: "uebergang" muss "blende" oder "schnitt" sein (bei Fotos auch "kachel").`);
    }

    if (s.pause !== undefined && !(typeof s.pause === 'number' && s.pause > 0 && s.pause <= 5 && typeof s.bei === 'string')) {
      throw new Bedienfehler(`Szene ${nr}: "pause" ist eine Zahl in Sekunden (bis 5) und braucht ein Stichwort in "bei".`);
    }
    if (s.nah !== undefined && !(typ === 'foto' && Array.isArray(s.nah) && s.nah.length === 3 && s.nah.every((n) => typeof n === 'number') && s.nah[0] >= 0 && s.nah[0] <= 100 && s.nah[1] >= 0 && s.nah[1] <= 100 && s.nah[2] >= 1 && s.nah[2] <= 3)) {
      throw new Bedienfehler(`Szene ${nr}: "nah" geht nur bei Fotos und braucht drei Zahlen: Prozent von links, Prozent von oben, Zoom 1–3. Beispiel: [40, 60, 1.5].`);
    }

    if (typeof s.ort === 'string' && s.ort.trim()) ort = s.ort.trim().toLocaleUpperCase('de-DE');
    return {
      nr,
      typ,
      datei: suche(typ, s.datei, nr, 'datei'),
      paar: s.paar === undefined ? undefined : suche('foto', String(s.paar), nr, 'paar'),
      phase,
      ort,
      zahl: s.zahl === undefined ? undefined : String(s.zahl),
      bei: typeof s.bei === 'string' ? s.bei : undefined,
      dauer: s.dauer as number | undefined,
      ab: s.ab as number | undefined,
      pause: s.pause as number | undefined,
      nah: s.nah as SkriptSzene['nah'],
      uebergang: s.uebergang as SkriptSzene['uebergang'],
    };
  });

  const erster = szenen.find((s) => s.ort)?.ort;
  if (!erster) throw new Bedienfehler('Mindestens eine Szene (am besten die erste) braucht einen "ort", z. B. "SCHWABING".');
  for (const s of szenen) s.ort ||= erster;
  return {szenen, datum, weglassen};
};
