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
  blende: 8,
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

/** Teaser (npm run teaser): Zeiten in Frames, Texte stehen in input/teaser.json */
export const TEASER = {
  akzent: '#5EC8F2',
  /** Szenen in Reihenfolge mit Laenge. Braucht die Stimme laenger, waechst die Szene mit. */
  szenen: [
    {name: 'teaser-hook', dauer: s(2), blende: 0},
    {name: 'teaser-nacht', dauer: s(4), blende: 8, zeile: 'nacht', ab: s(0.9)},
    {name: 'teaser-fenster', dauer: s(4), blende: 14, zeile: 'fenster', ab: s(0.35)},
    {name: 'teaser-mopp', dauer: 23, blende: 0, zeile: 'schnitte', ab: s(0.1)},
    {name: 'teaser-boden', dauer: 22, blende: 0},
    {name: 'teaser-scheibe', dauer: 23, blende: 0},
    {name: 'teaser-schluessel', dauer: 22, blende: 0},
    {name: 'teaser-muetze', dauer: s(4), blende: 0, zeile: 'muetze', ab: s(0.45)},
    {name: 'teaser-turm', dauer: s(3), blende: 10, zeile: 'turm', ab: s(0.3)},
  ],
  ende: s(5),
  endeMin: s(4),
  maxFrames: s(25),
  /** Impact-Frame im Hook: die Hand fasst die Muetze */
  blitz: s(0.5),
  /** Frames ab Beginn der Muetzen-Szene */
  muetzeAb: s(1.6),
  /** Frames ab Beginn der Turm-Szene */
  stern: s(2.15),
  /** Ort der Turmspitze im Bild, sobald die Kamera steht (px). Dort uebernimmt der gezeichnete Stern. */
  spitze: {x: 540, y: 451},
  /** So lange blendet der Turm unter dem Datum aus, waehrend sich der Stern loest */
  uebergang: s(0.8),
  /** ab `endeAb`: der Stern ist unten angekommen und schreibt das Datum */
  tippenAb: s(0.87),
  tippTakt: 4,
  /** Endlautstaerke, wie beim Einsatzbericht */
  lufs: -15,
  whisper: 'München schläft. Seit Jahren sorgen wir dafür, dass hier alles glänzt. Leise. Zuverlässig. Jeden Tag. Gleiches Team, neuer Name.',
};

/** Spende (npm run spende): Zeiten in Frames, Texte stehen in input/spende.json. `figur` = hier ist das Logo auf der Kleidung zu sehen */
export const SPENDE = {
  akzent: '#5EC8F2',
  szenen: [
    {name: 'spende-hook', dauer: s(2), blende: 0, zeile: 'hook', ab: 9},
    {name: 'spende-feierabend', dauer: s(4), blende: 6, zeile: 'feierabend', ab: 8, figur: true},
    // kurz geblendet, sonst steht die Figur doppelt im Bild
    {name: 'spende-aufstieg', dauer: 62, blende: 3, zeile: 'licht', ab: 14, figur: true},
    // kurz geblendet, sonst sieht man zwei Lichter, bevor es sich teilt
    {name: 'spende-stadt', dauer: 88, blende: 4},
    {name: 'spende-fenster', dauer: 54, blende: 14, zeile: 'hier', ab: 14},
    {name: 'spende-kind', dauer: 66, blende: 16, zeile: 'fern', ab: 14},
    {name: 'spende-abschluss', dauer: s(3), blende: 14, zeile: 'abschluss', ab: 10, figur: true},
  ],
  outro: s(2),
  maxFrames: s(20),
  /** Impact-Frame im Hook */
  blitz: 8,
  /** Frames ab Beginn der Stadt-Szene: das Licht teilt sich */
  teilung: s(1.35),
  /** Frames ab Beginn der Fenster-Szene: drinnen wird es warm */
  fensterAn: s(1.05),
  lufs: -15,
  whisper: 'Jeder Auftrag hilft doppelt. Wenn wir fertig sind, ist nicht nur deine Wohnung sauber. Ein Teil von jedem Auftrag geht an Kinder in Not. In München. Und weltweit. Sauber für dich. Gut für andere.',
};

/** Mindest- und Wunschlaengen je Szenenart (Frames). */
export const SZENENLAENGE = {
  ki: {min: s(0.8), wunsch: s(2)},
  zahl: {min: s(2.3), wunsch: s(2.8)},
  foto: {min: s(0.8), wunsch: s(2)},
  /** Foto, das als Kachel hereinfliegt */
  kachel: {min: s(1.7), wunsch: s(2.6)},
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
  /** Laengere Sprechpausen in der Aufnahme werden auf so viele Sekunden gekuerzt */
  pauseMax: 0.2,
  /** Zusaetzliche Absenkung, solange gesprochen wird */
  duckingDb: -5,
  /** Schlag beim ersten echten Vorher-Bild */
  enthuellung: 0.35,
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
  /** Musik in einer gewollten Pause ("pause" im script.json): fuellt die Stille (dB) */
  musikPauseDb: 8,
  /** Musik beim Aufruf (dB) */
  musikAufrufDb: 9,
};

/** Geraeusche zu den 3D-Szenen: Clipname -> Sekunde im Clip, Lautstaerke, Ende */
const schritte = (von: number, bis: number, laut: number) =>
  Array.from({length: Math.floor((bis - von) * 2) + 1}, (_, i) => ({datei: `schritt${1 + (i % 2)}`, bei: von + i / 2, laut}));
export const GERAEUSCHE: Record<string, {datei: string; bei: number; laut: number; bis?: number}[]> = {
  eimer: [{datei: 'henkel', bei: 0.52, laut: 0.5}],
  gehweg: schritte(0.15, 4.7, 0.5),
  haus: schritte(0, 4.5, 0.3),
  'kundin-aufgabe': [{datei: 'schrubb', bei: 0, laut: 0.35, bis: 0.75}],
  klingeln: [{datei: 'klingel', bei: 1.37, laut: 0.3}],
  'kundin-licht': [{datei: 'schalter', bei: 0.48, laut: 0.7}],
  tuer: [{datei: 'schalter', bei: 0.2, laut: 0.4}],
  flur: [...schritte(0.3, 2, 0.8), ...schritte(0.38, 2, 0.55)],
  kueche: [...schritte(0.05, 1.6, 0.8), ...schritte(0.2, 2, 0.55)],
  material: [{datei: 'henkel', bei: 1, laut: 0.45}],
  handschuhe: [{datei: 'klatsch', bei: 0.27, laut: 0.45}],
  schrubben: [{datei: 'schrubb', bei: 0, laut: 0.35}],
  zuschauen: [{datei: 'schrubb', bei: 0, laut: 0.4}],
  highfive: [{datei: 'klatsch', bei: 0.42, laut: 0.4}],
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
