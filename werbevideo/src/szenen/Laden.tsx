import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import type { Produkt } from "../../inhalt";
import { BILD, kameraBei } from "../kamera";
import { FARBE } from "../theme";

/** Das Ladenfoto als Bühne: eine durchgehende Kamerafahrt über Intro und alle Produkte */
export const Laden: React.FC<{
  foto: string;
  abdunklung: number;
  ziele: Produkt["ziel"][];
}> = ({ foto, abdunklung, ziele }) => {
  const frame = useCurrentFrame();
  const k = kameraBei(frame, ziele);
  return (
    <AbsoluteFill style={{ backgroundColor: FARBE.schwarz, overflow: "hidden" }}>
      <Img
        src={staticFile(foto)}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: BILD.breite,
          height: BILD.hoehe,
          maxWidth: "none",
          transformOrigin: "0 0",
          transform: `translate(${k.x}px, ${k.y}px) scale(${k.z})`,
        }}
      />
      <AbsoluteFill style={{ backgroundColor: `rgba(0,0,0,${abdunklung})` }} />
    </AbsoluteFill>
  );
};
