import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import { SCHRIFT } from "./theme";

const datei = (name: string) => staticFile(`fonts/${name}.woff2`);

let geladen: Promise<unknown> | null = null;

/** Lädt alle Schriften genau einmal. Texte werden erst danach vermessen. */
export const schriftenLaden = () => {
  if (!geladen) {
    geladen = Promise.all([
      ...["700", "800", "900"].map((weight) =>
        loadFont({
          family: SCHRIFT.titel,
          url: datei(`barlow-condensed-latin-${weight}-normal`),
          weight,
        }),
      ),
      ...["500", "600", "700"].map((weight) =>
        loadFont({
          family: SCHRIFT.text,
          url: datei(`barlow-latin-${weight}-normal`),
          weight,
        }),
      ),
    ]);
  }
  return geladen;
};
