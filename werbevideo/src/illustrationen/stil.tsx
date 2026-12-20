import React from "react";
import { FARBE } from "../theme";

/** Palette aller Zeichnungen: Neongrün + Weiß + Grau, dünne Outlines */
export const P = {
  neon: FARBE.neon,
  weiss: "#FFFFFF",
  hell: "#A9AFB8",
  mittel: "#565C65",
  dunkel: "#2A2E34",
  tief: "#191C20",
  grund: "#121416",
  strich: 5,
};

/** Format aller Zeichnungen */
export const FLAECHE = { breite: 800, hoehe: 560 };

export const klemme = (wert: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, wert));

/** Leichter Glow für neongrüne Teile */
export const Leuchten: React.FC<{
  children: React.ReactNode;
  staerke?: number;
}> = ({ children, staerke = 10 }) => (
  <g style={{ filter: `drop-shadow(0 0 ${staerke}px ${FARBE.neonSchein})` }}>
    {children}
  </g>
);

export const Zeichnung: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <svg
    viewBox={`0 0 ${FLAECHE.breite} ${FLAECHE.hoehe}`}
    width="100%"
    height="100%"
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: "block" }}
  >
    {children}
  </svg>
);

/** Tropfenform, Spitze oben, Mittelpunkt (0,0), ca. 44 × 66 */
export const TROPFEN_FORM =
  "M 0 -32 C 9 -13 22 0 22 14 A 22 22 0 1 1 -22 14 C -22 0 -9 -13 0 -32 Z";
