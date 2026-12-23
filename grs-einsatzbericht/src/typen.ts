export type Medium = {
  art: 'bild' | 'clip';
  /** Pfad relativ zum public-Ordner */
  src: string;
  /** nur Clips: Laenge in Frames */
  frames?: number;
  /** Breite / Hoehe */
  seite: number;
};

/**
 * Fehlt die Datei einer Szene, zeigt das Video an ihrer Stelle diese Karte.
 * Alles darauf kommt aus script.json und der Sprachaufnahme – nichts ist erfunden.
 */
export type Platzhalter = {
  /** clip = Anime-Clip aus input/clips, aufnahme = echtes Foto oder Handyvideo aus input/fotos */
  art: 'clip' | 'aufnahme';
  /** z. B. "SZENE 05" */
  titel: string;
  /** erwartete Datei, z. B. "input/clips/szene05.mp4" */
  datei: string;
  /** "beschreibung" aus script.json */
  beschreibung?: string;
  /** was in dieser Szene gesprochen wird */
  gesprochen: string;
  /** Effekte laut script.json – nur als Text, auf dem Platzhalter laeuft keiner */
  effekte: string[];
};

/**
 * Aura auf einem Clip: Die Figur ist Bild fuer Bild freigestellt, damit die Aura HINTER ihr liegt.
 * In `ordner` liegen bild/0000.jpg (ganzes Bild) und figur/0000.webp (nur die Figur), deckungsgleich.
 */
export type Figurspur = {
  ordner: string;
  frames: number;
  /** Rahmen der Figur je Bild: x, y, Breite, Hoehe in Anteilen des Bildes (0..1) */
  kasten: [number, number, number, number][];
};

export type Look = 'clip' | 'vorher' | 'nachher';

/** speed = radiale Speedlines, fahrt = waagrechte, aura = Figur laedt auf, glanz = Sparkles */
export type Effekt = 'speed' | 'fahrt' | 'aura' | 'glanz';
/** Stelle im Bild in Anteilen (0..1), g = Staerke 0..1 */
export type Punkt = {x: number; y: number; g: number};

export type Szene = {
  typ: 'clip' | 'foto';
  look: Look;
  /** fehlt die Datei, steht hier nichts – dann gibt es `platzhalter` */
  medium?: Medium;
  platzhalter?: Platzhalter;
  /** Effekte laufen nur, wo script.json sie verlangt */
  effekte: Effekt[];
  /** fallender Schnee ueber dem Clip */
  schnee: boolean;
  /** helle Stellen im Bild: dort sitzen die Sparkles ("effekt": "glanz") */
  glanzpunkte: Punkt[];
  /** nur mit "effekt": "aura" und wenn die Freistellung geklappt hat */
  figur?: Figurspur;
  /** Vorher-Foto fuer den Wischer */
  paar?: Medium;
  ort: string;
  zahl?: string;
  /** Frame (relativ zur Szene), an dem die Zahl einschlaegt: wenn der Untertitel zu dem Satzteil springt, in dem sie faellt */
  zahlAb: number;
  /** Startframe im Video – immer dort, wo der Untertitel zum naechsten Satz springt */
  von: number;
  dauer: number;
  /** So lange laeuft die Szene unter der naechsten weiter */
  nachlauf: number;
  /** hart = Schnitt, blende = weich ins naechste Bild, blur = aus dem Intro, kachel = Foto fliegt rein */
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
  /** Kacheln im Intro. Ohne `medium`: kleiner Platzhalter mit `titel` */
  kollage: {medium?: Medium; look: Look; titel?: string}[];
  szenen: Szene[];
  untertitel: UntertitelBlock[];
  audio: {stimme: string | null; musik: string | null};
};
