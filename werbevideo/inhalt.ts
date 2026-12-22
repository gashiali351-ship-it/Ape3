/**
 * ALLES, WAS IM VIDEO STEHT, WIRD HIER GEÄNDERT.
 * Danach:  npm run render
 */

export type ProduktId = "scheibenwischer" | "motoroel" | "enteiser" | "schneeketten";

export type Produkt = {
  /** Bestimmt die gezeichnete Illustration */
  id: ProduktId;
  name: string;
  /** Problem-Satz oben. Zeilenumbruch erzwingen mit \n */
  problem: string;
  /** z. B. "9,99 €" oder "ab 9,99 €". Leer = kein Preisschild */
  preis: string;
  /**
   * Wohin die Kamera im Ladenfoto fährt.
   * x / y = Stelle im Foto (0 = links/oben, 1 = rechts/unten), zoom = Vergrößerung.
   */
  ziel: { x: number; y: number; zoom: number };
};

export const inhalt = {
  /** Einziges Foto: Blick vom Tresen in den Laden */
  foto: "fotos/laden.jpg",
  /** Abdunklung des Fotos (0.3 = 30 %) */
  abdunklung: 0.3,

  intro: {
    hinweis: "Autoteile · Waldkraiburg",
    zeile1: "Winter-Check?",
    zeile2: "Wir haben alles.",
  },

  produkte: [
    {
      id: "scheibenwischer",
      name: "Scheibenwischer",
      problem: "Schlieren bei Regen?",
      preis: "", // TODO Preis
      ziel: { x: 0.93, y: 0.52, zoom: 2.1 }, // gelbe Packungen rechts vorne
    },
    {
      id: "motoroel",
      name: "Motoröl",
      problem: "Motor durstig?",
      preis: "", // TODO Preis
      ziel: { x: 0.74, y: 0.5, zoom: 2.3 }, // Kanister im Regal rechts
    },
    {
      id: "enteiser",
      name: "Enteiser",
      problem: "Scheibe zugefroren?",
      preis: "", // TODO Preis
      ziel: { x: 0.1, y: 0.45, zoom: 2.2 }, // Pflegeregal links
    },
    {
      id: "schneeketten",
      name: "Schneeketten",
      problem: "Ab in die Berge?",
      preis: "", // TODO Preis
      ziel: { x: 0.36, y: 0.47, zoom: 2.0 }, // Mitte, Richtung Tür
    },
  ] as Produkt[],

  outro: {
    firma: "AutoPartsExpress",
    /** Zeile unter dem Firmennamen */
    unterzeile: "Alles, was dein Auto braucht.",
    adresse: ["Geretsrieder Str. 2", "84478 Waldkraiburg"],
    /** z. B. ["Mo–Fr 8–18 Uhr", "Sa 9–13 Uhr"]. Leer = Zeile entfällt */
    oeffnungszeiten: [] as string[], // TODO
    /** Leer = Zeile entfällt */
    telefon: "", // TODO
  },

  ton: {
    /**
     * Fertige Tonspur: Sprecher + Musik (npm run ton).
     * Nur Musik ohne Sprecher: "audio/musik.mp3"
     */
    datei: "audio/ton.mp3",
    lautstaerke: 1,
  },
};

export type Inhalt = typeof inhalt;
