/**
 * Alle Stellschrauben der Vorlage an einem Ort.
 * Fuer ein normales neues Video muss hier NICHTS geaendert werden.
 */

export const FPS = 30;
export const BREITE = 1080;
export const HOEHE = 1920;

/** TikTok-Safe-Zones: hier darf kein wichtiger Text liegen (px). */
export const SAFE = {oben: 180, unten: 400, rechts: 140, links: 48};

export const FARBEN = {
  grund: '#0B1A2E',
  tief: '#040A14',
  akzent: '#5EC8F2',
  weiss: '#FFFFFF',
  grau: '#A9B7C6',
};

export const MARKE = {
  rubrik: 'EINSATZBERICHT',
  slogan: 'Make it shine',
  fusszeile: 'München · mingashine.de',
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

  blurUebergang: 8,
  /** Jeder wievielte harte Schnitt wird ein kurzer Blur-Uebergang? */
  blurJeder: 4,
};

/** Mindest- und Wunschlaengen je Szenenart (Frames). */
export const SZENENLAENGE = {
  ki: {min: s(1.5), wunsch: s(2.5)},
  zahl: {min: s(2.3), wunsch: s(2.6)},
  foto: {min: s(2.4), wunsch: s(3)},
  wischer: {min: s(3.3), wunsch: s(4.2)},
  wischerDirekt: {min: s(2.4), wunsch: s(3)},
  /** Ab dieser sichtbaren Laenge wird automatisch auf einen neuen Bildausschnitt geschnitten. */
  zwischenschnittAb: s(3.2),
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
};

export const WHISPER = {
  version: '1.5.5',
  /** tiny | base | small | medium – groesser = genauer, aber langsamer */
  modell: 'medium' as 'tiny' | 'base' | 'small' | 'medium',
  sprache: 'de' as const,
  /** Hilft Whisper bei Eigennamen */
  hinweis: 'Mingashine, Reinigungsfirma aus München.',
};

/** Was Whisper gern falsch schreibt -> richtig. Gross/Klein und Satzzeichen egal, auch mehrere Woerter. */
export const WOERTERBUCH: Record<string, string> = {
  'minga shine': 'Mingashine',
  'minga schein': 'Mingashine',
  'minger shine': 'Mingashine',
};

/** Der Markenname muss immer stimmen: faengt auch Varianten wie "Mingaschein" oder "Mingashinene". */
export const MARKE_VERHOERT = /^ming(a|er)?sc?h/i;
