import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import type {Effekt} from '../../src/typen';
import {Bedienfehler, dateien, EINGABE, finde} from './werkzeug';

export type SkriptSzene = {
  nr: number;
  typ: 'anime' | 'foto';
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
  /** Uebergang in diese Szene hinein; ohne Angabe entscheidet die Vorlage */
  uebergang?: 'blende' | 'schnitt' | 'kachel';
  /** Action-Momente: speed, fahrt, aura, glanz */
  effekte: Effekt[];
  schnee: boolean;
  /** nur Nachher mit Paar: Anime-Bild, dessen Figur das Power-up macht */
  figur?: string;
};

const BILD = /\.(jpe?g|png|webp|avif|heic|heif)$/i;
const CLIP = /\.(mp4|mov|webm|m4v|mkv)$/i;
export const istClip = (datei: string) => CLIP.test(datei);

const ERLAUBT = ['typ', 'datei', 'ort', 'phase', 'paar', 'zahl', 'bei', 'dauer', 'ab', 'uebergang', 'effekt', 'schnee', 'figur'];
const EFFEKTE: Effekt[] = ['speed', 'fahrt', 'aura', 'glanz'];
const ORDNER = {anime: 'anime', foto: 'fotos'} as const;

/** Fehlende Dateien werden gesammelt und am Ende zusammen gemeldet – nicht eine pro Anlauf. */
const fehlend: Record<'anime' | 'fotos', Set<string>> = {anime: new Set(), fotos: new Set()};
const suche = (typ: 'anime' | 'foto', name: string) => {
  const pfad = finde(path.join(EINGABE, ORDNER[typ]), name);
  if (!pfad) fehlend[ORDNER[typ]].add(name);
  return pfad ?? name;
};
const meldeFehlende = () => {
  const zeilen = (['anime', 'fotos'] as const)
    .filter((ordner) => fehlend[ordner].size)
    .map((ordner) => {
      const da = dateien(path.join(EINGABE, ordner));
      return (
        `In input/${ordner}/ fehlt: ${[...fehlend[ordner]].join(', ')}\n` +
        `  Vorhanden: ${da.length ? da.join(', ') : '(Ordner ist leer)'}` +
        (ordner === 'anime' ? '\n  Alle Bildszenen kommen als fertige Anime-Bilder im Hochformat in diesen Ordner (siehe STYLE.md).' : '')
      );
    });
  if (zeilen.length) throw new Bedienfehler(zeilen.join('\n'));
};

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
    if (typ === 'ki') {
      throw new Bedienfehler(
        `Szene ${nr}: "typ": "ki" gibt es nicht mehr. Bildszenen sind jetzt Anime-Bilder: "typ": "anime", Datei in input/anime/.`,
      );
    }
    if (typ !== 'anime' && typ !== 'foto') throw new Bedienfehler(`Szene ${nr}: "typ" muss "anime" oder "foto" sein.`);
    if (typeof s.datei !== 'string' || !s.datei) throw new Bedienfehler(`Szene ${nr}: "datei" fehlt.`);
    if (!BILD.test(s.datei) && !istClip(s.datei)) {
      throw new Bedienfehler(`Szene ${nr}: Dateityp von "${s.datei}" wird nicht unterstützt (jpg, png, webp, heic, mp4, mov, webm).`);
    }
    if (typ === 'anime' && istClip(s.datei)) {
      throw new Bedienfehler(`Szene ${nr}: Anime-Szenen sind Standbilder (png, jpg, webp). Die Bewegung macht die Vorlage.`);
    }

    const phase = (s.phase ?? (typ === 'anime' ? 'story' : undefined)) as SkriptSzene['phase'];
    if (typ === 'anime' && phase !== 'story') throw new Bedienfehler(`Szene ${nr}: Anime-Szenen haben immer "phase": "story".`);
    if (typ === 'foto') {
      if (phase !== 'vorher' && phase !== 'nachher') {
        throw new Bedienfehler(`Szene ${nr}: Fotos brauchen "phase": "vorher" oder "nachher".`);
      }
      if (s.paar !== undefined && (istClip(s.datei) || istClip(String(s.paar)))) {
        throw new Bedienfehler(`Szene ${nr}: Das Power-up von Vorher zu Nachher ("paar") braucht zwei Bilder, keine Clips.`);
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
    if (s.uebergang !== undefined && !(typ === 'anime' ? ['blende', 'schnitt'] : ['blende', 'schnitt', 'kachel']).includes(String(s.uebergang))) {
      throw new Bedienfehler(`Szene ${nr}: "uebergang" muss "blende" oder "schnitt" sein (bei Fotos auch "kachel").`);
    }
    const effekte = (s.effekt === undefined ? [] : Array.isArray(s.effekt) ? s.effekt : [s.effekt]) as Effekt[];
    const falsch = effekte.find((e) => !EFFEKTE.includes(e));
    if (falsch !== undefined) {
      throw new Bedienfehler(`Szene ${nr}: "effekt": "${falsch}" kenne ich nicht. Möglich: ${EFFEKTE.join(', ')}.`);
    }
    if (effekte.includes('aura') && typ !== 'anime') {
      throw new Bedienfehler(`Szene ${nr}: "effekt": "aura" geht nur bei Anime-Szenen – die Aura sitzt an der Figur.`);
    }
    if (s.schnee !== undefined && !(typeof s.schnee === 'boolean' && typ === 'anime')) {
      throw new Bedienfehler(`Szene ${nr}: "schnee" ist true oder false und geht nur bei Anime-Szenen.`);
    }
    if (s.figur !== undefined && !(typeof s.figur === 'string' && s.paar !== undefined)) {
      throw new Bedienfehler(`Szene ${nr}: "figur" geht nur zusammen mit "paar" (das Power-up vor dem Nachher-Foto).`);
    }

    if (typeof s.ort === 'string' && s.ort.trim()) ort = s.ort.trim().toLocaleUpperCase('de-DE');
    return {
      nr,
      typ,
      datei: suche(typ, s.datei),
      paar: s.paar === undefined ? undefined : suche('foto', String(s.paar)),
      phase,
      ort,
      zahl: s.zahl === undefined ? undefined : String(s.zahl),
      bei: typeof s.bei === 'string' ? s.bei : undefined,
      dauer: s.dauer as number | undefined,
      ab: s.ab as number | undefined,
      uebergang: s.uebergang as SkriptSzene['uebergang'],
      effekte,
      // draussen schneit es; bei Szenen in der Wohnung im Skript "schnee": false setzen
      schnee: typ === 'anime' && s.schnee !== false,
      figur: s.figur === undefined ? undefined : suche('anime', String(s.figur)),
    };
  });
  meldeFehlende();

  const erster = szenen.find((s) => s.ort)?.ort;
  if (!erster) throw new Bedienfehler('Mindestens eine Szene (am besten die erste) braucht einen "ort", z. B. "SCHWABING".');
  for (const s of szenen) s.ort ||= erster;
  return {szenen, datum};
};
