import { Easing } from "remotion";
import type { Produkt } from "../inhalt";
import { BREITE, DAUER, HOEHE, ZEIT } from "./theme";

/** Seitenverhältnis von public/fotos/laden.jpg (Breite / Höhe) */
const FOTO_FORMAT = 2880 / 3843;

/** Größe des Fotos bei Zoom 1: füllt die Höhe, links/rechts steht es über */
export const BILD = { breite: HOEHE * FOTO_FORMAT, hoehe: HOEHE };

type Ziel = Produkt["ziel"];
/** u/v = Position im erlaubten Schwenkbereich (0…1), z = Zoom */
type Stand = { u: number; v: number; z: number };
/** Fertige CSS-Werte: translate(x, y) scale(z) */
export type Kamera = { x: number; y: number; z: number };

/** Wo am Bildschirm das Regal während des Stopps liegen soll (unter dem Problem-Satz) */
const ANKER = { x: BREITE / 2, y: 1040 };
/** Langsames Weiterzoomen während des Stopps */
const DRIFT = 1.05;
/** Wie stark die Kamera zwischen zwei Regalen rauszoomt */
const BOGEN = 0.3;

const grenzen = (z: number) => {
  const hx = BREITE / 2 / (BILD.breite * z);
  const hy = HOEHE / 2 / (BILD.hoehe * z);
  return { loX: hx, hiX: 1 - hx, loY: hy, hiY: 1 - hy };
};

const anteil = (wert: number, lo: number, hi: number) =>
  hi - lo < 1e-6 ? 0.5 : Math.min(1, Math.max(0, (wert - lo) / (hi - lo)));

/** Kamerastand, bei dem `ziel` möglichst auf dem Anker liegt – ohne dass der Bildrand sichtbar wird */
const standFuer = (ziel: Ziel, anker = ANKER): Stand => {
  const g = grenzen(ziel.zoom);
  const cx = ziel.x - (anker.x - BREITE / 2) / (BILD.breite * ziel.zoom);
  const cy = ziel.y - (anker.y - HOEHE / 2) / (BILD.hoehe * ziel.zoom);
  return {
    u: anteil(cx, g.loX, g.hiX),
    v: anteil(cy, g.loY, g.hiY),
    z: ziel.zoom,
  };
};

const zuKamera = (s: Stand): Kamera => {
  const z = Math.max(1, s.z);
  const g = grenzen(z);
  const cx = g.loX + s.u * (g.hiX - g.loX);
  const cy = g.loY + s.v * (g.hiY - g.loY);
  return {
    x: BREITE / 2 - cx * BILD.breite * z,
    y: HOEHE / 2 - cy * BILD.hoehe * z,
    z,
  };
};

const weich = Easing.inOut(Easing.cubic);

/** Fahrt von a nach b. bogen > 0: dazwischen rauszoomen */
const fahrt = (a: Stand, b: Stand, t: number, bogen = 0): Stand => {
  const e = weich(Math.min(1, Math.max(0, t)));
  return {
    u: a.u + (b.u - a.u) * e,
    v: a.v + (b.v - a.v) * e,
    z:
      Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * e) *
      (1 - bogen * Math.sin(Math.PI * e)),
  };
};

const START: Stand = { u: 0.5, v: 0.5, z: 1 };
const INTRO_ENDE = standFuer(
  { x: 0.42, y: 0.49, zoom: 1.16 },
  { x: BREITE / 2, y: HOEHE / 2 },
);
const SCHLUSS: Stand = { u: 0.5, v: 0.5, z: 1.35 };

export const blockStart = (k: number) => DAUER.intro + k * DAUER.produkt;

/** Kamerastand für jeden Frame des Laden-Teils (Intro + alle Produktblöcke) */
export const kameraBei = (frame: number, ziele: Ziel[]): Kamera => {
  const n = ziele.length;
  const ersteAbfahrt = blockStart(0) - ZEIT.kameraAb;

  // Intro: langsamer, gleichmäßiger Zoom nach vorn
  if (n === 0 || frame <= ersteAbfahrt) {
    const t = Math.min(1, Math.max(0, frame / ersteAbfahrt));
    return zuKamera({
      u: START.u + (INTRO_ENDE.u - START.u) * t,
      v: START.v + (INTRO_ENDE.v - START.v) * t,
      z: START.z + (INTRO_ENDE.z - START.z) * t,
    });
  }

  const stopp = (k: number) => standFuer(ziele[k]);
  const stoppEnde = (k: number): Stand => ({ ...stopp(k), z: stopp(k).z * DRIFT });

  for (let k = 0; k < n; k++) {
    const abfahrtVorher = blockStart(k) - ZEIT.kameraAb;
    const ankunft = blockStart(k) + ZEIT.kameraAn;
    const abfahrt = blockStart(k + 1) - ZEIT.kameraAb;

    if (frame < ankunft) {
      const von = k === 0 ? INTRO_ENDE : stoppEnde(k - 1);
      const t = (frame - abfahrtVorher) / (ankunft - abfahrtVorher);
      return zuKamera(fahrt(von, stopp(k), t, k === 0 ? 0 : BOGEN));
    }
    if (frame <= abfahrt) {
      const t = (frame - ankunft) / (abfahrt - ankunft);
      return zuKamera({ ...stopp(k), z: stopp(k).z * (1 + (DRIFT - 1) * t) });
    }
  }

  // Nach dem letzten Produkt: rauszoomen
  const t = (frame - (blockStart(n) - ZEIT.kameraAb)) / (ZEIT.kameraAb + 8);
  return zuKamera(fahrt(stoppEnde(n - 1), SCHLUSS, t));
};

/** Wo liegt eine Stelle des Fotos gerade am Bildschirm? */
export const aufSchirm = (kamera: Kamera, ziel: Ziel) => ({
  x: kamera.x + ziel.x * BILD.breite * kamera.z,
  y: kamera.y + ziel.y * BILD.hoehe * kamera.z,
});
