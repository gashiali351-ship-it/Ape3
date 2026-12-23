/**
 * Alle Stellschrauben der Vorlage an einem Ort.
 * Fuer ein normales neues Video muss hier NICHTS geaendert werden.
 */

export const FPS = 30;
export const BREITE = 1080;
export const HOEHE = 1920;
export const SCHRIFT = 'Inter';

/** TikTok-Safe-Zones: hier darf kein wichtiger Text liegen (px). */
export const SAFE = {oben: 180, unten: 400, rechts: 140, links: 48};

/** Nur Reserve: Der echte Akzent wird bei jedem Lauf aus dem Logo gelesen (das blaue "R"). */
export const AKZENT_RESERVE = '#1E88E5';

export const FARBEN = {
  grund: '#0B1A2E',
  tief: '#040A14',
  /** kommt aus dem Logo, gesetzt in Einsatzbericht.tsx */
  akzent: 'var(--akzent)',
  weiss: '#FFFFFF',
  grau: '#A9B7C6',
};

export const MARKE = {
  rubrik: 'EINSATZBERICHT',
  kurz: 'GRS',
  name: "Gashi's Reinigungsservice",
  fusszeile: 'München · gashis-rs.de',
  logo: 'logo-grs.png',
};

const s = (sekunden: number) => Math.round(sekunden * FPS);

export const ZEIT = {
  intro: s(3),
  outro: s(3),
  /** Stille vor dem ersten Wort */
  stimmeStart: s(0.2),
  /** Luft zwischen letztem Wort und Outro */
  nachStimme: s(0.4),

  /** Foto-Kachel: reinfliegen, halten, auf Vollbild zoomen */
  kachelRein: s(0.4),
  kachelHalt: s(0.5),
  kachelZoom: s(0.43),

  /** Vorher/Nachher-Wischer */
  wischerVorlauf: s(0.4),
  wischer: s(0.8),
  sweep: s(0.6),

  /** Zahlen-Momente */
  zahlVerzoegerung: s(0.15),
  zahlRein: s(0.35),
  zahlHalt: s(1.5),
  zahlRaus: s(0.25),

  /** Unschaerfe-Uebergang aus dem Intro und ins Outro */
  blurUebergang: 8,
  /** Ueberblendung zwischen den Szenen */
  blende: 9,
};

/** Trailer: fuenf Einstellungen, dazwischen ein einziges Bild vom Ergebnis, dann Standbild, Rueckspulen, Texttafel */
export const TRAILER = {
  schuss: s(0.43),
  ergebnis: 1,
  frage: s(1),
  spulen: s(0.55),
  tafel: s(0.95),
};
export const MONTAGE_FRAMES = 5 * TRAILER.schuss + TRAILER.ergebnis;
export const TRAILER_FRAMES = MONTAGE_FRAMES + TRAILER.frage + TRAILER.spulen + TRAILER.tafel;
export const AUFRUF_FRAMES = s(4);
/** Kleiner Hinweis kurz vor der Haelfte des Videos */
export const HINWEIS = {dauer: s(2.7), vorHaelfte: s(0.3)};

/** Mindest- und Wunschlaengen je Szenenart (Frames). */
export const SZENENLAENGE = {
  ki: {min: s(3), wunsch: s(3.5)},
  zahl: {min: s(3), wunsch: s(3.5)},
  foto: {min: s(2.4), wunsch: s(3)},
  wischer: {min: s(3.3), wunsch: s(4.2)},
  wischerDirekt: {min: s(2.4), wunsch: s(3)},
  /** Lange Standfotos bekommen Detail-Ausschnitte. Clips nie, die bewegen sich selbst. */
  zwischenschnitt: s(2.5),
};

export const AUDIO = {
  /** Lautheit der Stimme (RMS der gesprochenen Stellen, dBFS) */
  stimmeDb: -16,
  /** Musik relativ zur Stimme */
  musikDb: -18,
  /** Zusaetzliche Absenkung, solange gesprochen wird */
  duckingDb: -5,
  klick: 0.5,
  klickIntro: 0.28,
  shine: 0.55,
  hit: 0.7,
  schlag: 0.75,
  zischen: 0.6,
  spulen: 0.55,
  plopp: 0.5,
  /** Musik im Trailer: Montage lauter, beim Standbild fast weg (dB) */
  musikMontageDb: 10,
  musikFrageDb: -12,
  /** Musik beim Aufruf (dB) */
  musikAufrufDb: 9,
};

export const WHISPER = {
  version: '1.5.5',
  /** tiny | base | small | medium – groesser = genauer, aber langsamer */
  modell: 'medium' as 'tiny' | 'base' | 'small' | 'medium',
  sprache: 'de' as const,
  /** Hilft Whisper bei Eigennamen und Fachwoertern. Normale Saetze schreiben: Whisper ahmt Stil und Satzzeichen nach. */
  hinweis:
    "Ein Einsatzbericht von GRS, Gashi's Reinigungsservice aus München. Heute geht es in die Küche: Kalk, Fett und weiße Beläge, von der Spüle bis zum Abfluss. Das Team nimmt Schwamm und Handschuhe, schrubbt Bad und Fliesen, und am Ende glänzt der Edelstahl wieder wie neu.",
};

/** Was Whisper gern falsch schreibt -> richtig. Gross/Klein und Satzzeichen egal, auch mehrere Woerter. */
export const WOERTERBUCH: Record<string, string> = {
  'abfluß': 'Abfluss',
  geschruppt: 'geschrubbt',
  'g r s': 'GRS',
  'ge er es': 'GRS',
  'ge er ess': 'GRS',
  'ge er s': 'GRS',
  'gashis reinigungsservice': "Gashi's Reinigungsservice",
  'gaschis reinigungsservice': "Gashi's Reinigungsservice",
};

/** Der Markenname muss immer stimmen: faengt auch zusammengezogene Varianten ab. */
export const MARKE_VERHOERT: [RegExp, string][] = [
  [/^g[.\-]?\s?r[.\-]?\s?s\.?(?=[^\p{L}]|$)/iu, 'GRS'],
  [/^ge?-?er-?e?ss?(?=[^\p{L}]|$)/iu, 'GRS'],
  [/^gas(c?h)i['’]?s(?=[^\p{L}]|$)/iu, "Gashi's"],
];
