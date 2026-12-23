export type Medium = {
  art: 'bild' | 'clip';
  /** Pfad relativ zum public-Ordner */
  src: string;
  /** nur Clips: Laenge in Frames */
  frames?: number;
};

export type Look = 'ki' | 'vorher' | 'nachher';

export type Szene = {
  typ: 'ki' | 'foto';
  look: Look;
  medium: Medium;
  /** Vorher-Foto fuer den Wischer */
  paar?: Medium;
  ort: string;
  zahl?: string;
  /** nur Fotos: Ausschnitt [Prozent von links, Prozent von oben, Zoom] */
  nah?: [number, number, number];
  /** Geraeusche, Frames ab Szenenbeginn */
  toene: {datei: string; ab: number; laut: number; bis?: number}[];
  /** Startframe im Video */
  von: number;
  dauer: number;
  /** So lange laeuft die Szene unter der naechsten weiter */
  nachlauf: number;
  /** hart = nur bei Zahlen, blende = weich ins naechste Bild, blur = aus dem Intro, kachel = Foto fliegt rein */
  uebergang: 'hart' | 'blende' | 'blur' | 'kachel';
  /** Frames (relativ), an denen auf einen neuen Bildausschnitt geschnitten wird */
  schnitte: number[];
  /** nur Fotos mit Kachel */
  kachel?: {rein: number; halt: number; zoom: number};
  /** nur Nachher-Fotos mit Paar */
  wischer?: {start: number; dauer: number; sweep: number};
};

export type UntertitelWort = {text: string; von: number};
export type UntertitelBlock = {von: number; bis: number; woerter: UntertitelWort[]};

/** Schnelle Montage ganz am Anfang */
export type TrailerDaten = {
  satz: string;
  frage: string;
  rueckblende: string;
  /** Ziel des Crash-Zooms im Vorher-Bild, Prozent von links / oben */
  fokus: [number, number];
  medien: Record<'schreck' | 'vorher' | 'handschuhe' | 'schrubben' | 'nachher' | 'staunt', Medium>;
};
export type AufrufDaten = {frage: string; zeilen: string[]; figur: Medium};

/**
 * Aufbau: Trailer | Story (Intro, Szenen) | Aufruf | Outro.
 * Alle Zeiten ausser gesamtFrames zaehlen ab Beginn der Story.
 */
export type VideoDaten = {
  gesamtFrames: number;
  /** Laenge des Trailers = Beginn der Story im Video, 0 ohne Trailer */
  storyAb: number;
  introFrames: number;
  /** Ende der Szenen, Beginn des Aufrufs */
  storyEnde: number;
  outroStart: number;
  trailer: TrailerDaten | null;
  hinweis: {text: string; von: number; dauer: number} | null;
  aufruf: AufrufDaten | null;
  datum: string;
  titel: string;
  /** Akzentfarbe aus dem Logo, #rrggbb */
  akzent: string;
  /** Indizes in FLAECHEN (src/daten/muenchen.ts) */
  kartenZiel: number[];
  kollage: {medium: Medium; look: Look}[];
  szenen: Szene[];
  untertitel: UntertitelBlock[];
  audio: {stimme: string | null; musik: string | null};
};

export type TeaserSzene = {
  /** Name der 3D-Szene */
  name: string;
  von: number;
  dauer: number;
  /** So lange laeuft die Szene unter der naechsten weiter */
  nachlauf: number;
  /** Ueberblendung am Anfang in Frames, 0 = harter Schnitt */
  blende: number;
  /** Fertiger Clip. Fehlt er, wird die 3D-Szene direkt gerechnet (nur fuer Standbilder) */
  medium: Medium | null;
};
/** `umbruch` = dieses Wort beginnt eine neue Zeile */
export type SpendeUntertitel = {von: number; bis: number; woerter: {text: string; von: number; umbruch?: boolean}[]};
export type SpendeDaten = {
  gesamtFrames: number;
  /** Beginn des Logo-Outros */
  endeAb: number;
  marke: {kurz: string; zeile: string; fusszeile: string; logo: string};
  ort: string;
  fern: string;
  /** Grosse Texte: Startframe je Wort */
  hook: {text: string; zeiten: number[]};
  landung: {text: string; zeiten: number[]};
  /** Farbe der Arbeitskleidung, immer dieselbe wie im Spuelen-Video */
  kleidung: string;
  szenen: TeaserSzene[];
  untertitel: SpendeUntertitel[];
  toene: {datei: string; ab: number; laut: number; bis?: number}[];
  audio: {stimme: string | null; musik: string | null};
};
export type TeaserDaten = {
  gesamtFrames: number;
  /** Schnitt auf Schwarz */
  endeAb: number;
  /** "MÜNCHEN  23.12.2026" */
  links: string;
  /** "NOCH 9 TAGE" */
  countdown: string;
  hook: string;
  zieldatum: string;
  spruch: string;
  folgen: string;
  /** Farbe der Arbeitskleidung aus dem Logo */
  kleidung: string;
  szenen: TeaserSzene[];
  untertitel: UntertitelBlock[];
  toene: {datei: string; ab: number; laut: number; bis?: number}[];
  audio: {stimme: string | null; ambient: string | null};
};
