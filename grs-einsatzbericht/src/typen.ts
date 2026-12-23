export type Medium = {
  art: 'bild' | 'clip';
  /** Pfad relativ zum public-Ordner */
  src: string;
  /** nur Clips: Laenge in Frames */
  frames?: number;
  /** Breite / Hoehe */
  seite: number;
};

/** Ein Anime-Bild, in zwei Ebenen getrennt. Beide Dateien sind gleich gross und liegen deckungsgleich. */
export type Ebenen = {
  hintergrund: string;
  figur: string;
  /** Rahmen der Figur in Anteilen des Bildes (0..1) */
  kasten: {x: number; y: number; b: number; h: number};
};

export type Look = 'anime' | 'vorher' | 'nachher';

/** speed = radiale Speedlines, fahrt = waagrechte, aura = Figur laedt auf, glanz = Sparkles */
export type Effekt = 'speed' | 'fahrt' | 'aura' | 'glanz';
/** Stelle im Bild in Anteilen (0..1), g = Staerke 0..1 */
export type Punkt = {x: number; y: number; g: number};

export type Szene = {
  typ: 'anime' | 'foto';
  look: Look;
  medium: Medium;
  /** nur Anime-Bilder, in denen eine Figur gefunden wurde */
  ebenen?: Ebenen;
  effekte: Effekt[];
  /** fallender Schnee ueber dem Bild */
  schnee: boolean;
  /** helle Stellen im Bild: dort sitzen die Sparkles */
  glanzpunkte: Punkt[];
  /** Vorher-Foto fuer das Power-up */
  paar?: Medium;
  /** Figur, die vor dem Nachher-Foto ihre Aura aufbaut */
  kraft?: Ebenen;
  ort: string;
  zahl?: string;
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
  /** nur Nachher-Fotos mit Paar: Aura laedt ab `start` fuer `laden` Frames, dann Impact und Nachher-Foto */
  powerup?: {start: number; laden: number; sweep: number};
};

export type UntertitelWort = {text: string; von: number};
export type UntertitelBlock = {von: number; bis: number; woerter: UntertitelWort[]};

export type VideoDaten = {
  gesamtFrames: number;
  introFrames: number;
  outroStart: number;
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
