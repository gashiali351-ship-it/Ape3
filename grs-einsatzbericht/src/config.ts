/**
 * Alle Stellschrauben der Vorlage an einem Ort.
 * Fuer ein normales neues Video muss hier NICHTS geaendert werden.
 */

export const FPS = 30;
export const BREITE = 1080;
export const HOEHE = 1920;
/** HUD und Untertitel: clean */
export const SCHRIFT = 'Inter';
/** Zahlen-Momente und Panel-Label: Manga */
export const SCHRIFT_MANGA = 'Bangers';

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


/**
 * ANIME-MODUS – der Look aller Videos. Die Regeln dazu stehen in STYLE.md.
 * Wer hier einen Wert aendert, aendert ihn dort mit.
 */
export const STIL = {
  /** Aura, Sparkles, Speedlines, Glanz. Fest – kommt NICHT aus dem Logo. */
  himmelblau: '#5CC8FF',
  himmelblauHell: '#C9EEFF',
  himmelblauTief: '#1E9BE6',
  /** Konturen, Panel-Rahmen, Schlagschatten */
  tinte: '#05060C',
  papier: '#FFFFFF',

  /** Clips bewegen sich selbst. Dazu kommt nur ein leichter Push-in: so viel groesser ist das Bild am Ende der Szene. */
  pushIn: 0.04,

  /** Manga-Panel fuer echte Fotos (px im 1080x1920-Bild) */
  panel: {b: 1000, h: 1440, x: 540, y: 990, rahmen: 18, steg: 5, schatten: 16},
  /** Speedlines und Aura flackern "auf Zweiern/Dreiern" wie handgezeichnet */
  flackern: {speedlines: 2, aura: 3},
  korn: 0.18,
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

  /** Foto-Kachel: reinfliegen, halten, zum Manga-Panel wachsen */
  kachelRein: s(0.4),
  kachelHalt: s(0.5),
  kachelZoom: s(0.43),

  /** Vorher/Nachher-Wischer: Vorher steht kurz, Nachher wischt von links rein, danach laeuft ein Glanz drueber */
  wischerVorlauf: s(0.4),
  wischer: s(0.8),
  sweep: s(0.6),

  /** Impact-Frame: weisser Blitz (Frames), danach Screen-Shake (Frames, Ausschlag in px) */
  blitz: 2,
  shake: 10,
  shakePx: 26,
  /** Aura ("effekt": "aura"): startet so viele Frames nach dem Schnitt und ist nach so vielen voll da */
  auraStart: 6,
  auraRein: 12,
  /** Speedlines ("effekt": "speed"): so lange mit voller Kraft, danach laufen sie ruhiger weiter */
  speedlines: s(0.7),

  /** Zahlen-Momente: schlagen direkt nach dem Blitz ein */
  zahlVerzoegerung: 2,
  zahlRein: s(0.2),
  zahlHalt: s(1.5),
  zahlRaus: s(0.25),

  /** Unschaerfe-Uebergang aus dem Intro und ins Outro */
  blurUebergang: 8,
  /** Ueberblendung zwischen den Szenen */
  blende: 9,
};

/**
 * Mindest- und Wunschlaengen je Szenenart (Frames).
 * Geschnitten wird immer dort, wo der Untertitel zum naechsten Satz springt – die Laengen entscheiden nur, an welchem Satz.
 */
export const SZENENLAENGE = {
  clip: {min: s(2.2), wunsch: s(3.5)},
  zahl: {min: s(2.6), wunsch: s(3.5)},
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
  /** derselbe Schlag, leiser: Impact-Frame bei Zahlen */
  impact: 0.4,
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
