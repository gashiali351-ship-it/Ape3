import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { Inhalt } from "../inhalt";
import { schriftenLaden } from "./fonts";
import { blockStart } from "./kamera";
import { Intro } from "./szenen/Intro";
import { Laden } from "./szenen/Laden";
import { Outro } from "./szenen/Outro";
import { ProduktBlock } from "./szenen/ProduktBlock";
import { DAUER, FARBE } from "./theme";

export type VideoProps = {
  inhalt: Inhalt;
  /** Wird in Root.tsx geprüft: liegt die Musikdatei vor? */
  hatMusik: boolean;
};

export const gesamtDauer = (anzahl: number) =>
  DAUER.intro + anzahl * DAUER.produkt + DAUER.outro;

/** Blendet am Ende des Laden-Teils in 0,27 s auf Schwarz */
const Abblende: React.FC<{ ende: number }> = ({ ende }) => {
  const frame = useCurrentFrame();
  const deck = interpolate(frame, [ende - 8, ende], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ backgroundColor: "#000", opacity: deck }} />;
};

export const Werbevideo: React.FC<VideoProps> = ({ inhalt, hatMusik }) => {
  const [bereit, setBereit] = useState(false);
  const [sperre] = useState(() => delayRender("Schriften laden"));
  useEffect(() => {
    schriftenLaden().then(() => {
      setBereit(true);
      continueRender(sperre);
    });
  }, [sperre]);

  if (!bereit) {
    return <AbsoluteFill style={{ backgroundColor: FARBE.schwarz }} />;
  }

  const produkte = inhalt.produkte;
  const ziele = produkte.map((p) => p.ziel);
  const ladenEnde = blockStart(produkte.length);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Sequence durationInFrames={ladenEnde}>
        <Laden foto={inhalt.foto} abdunklung={inhalt.abdunklung} ziele={ziele} />
        <Abblende ende={ladenEnde} />
      </Sequence>

      <Sequence durationInFrames={DAUER.intro}>
        <Intro intro={inhalt.intro} />
      </Sequence>

      {produkte.map((produkt, i) => (
        <Sequence key={produkt.id} from={blockStart(i)} durationInFrames={DAUER.produkt}>
          <ProduktBlock produkt={produkt} index={i} ziele={ziele} />
        </Sequence>
      ))}

      <Sequence from={ladenEnde} durationInFrames={DAUER.outro}>
        <Outro outro={inhalt.outro} />
      </Sequence>

      {hatMusik ? (
        <Audio
          src={staticFile(inhalt.musik.datei)}
          volume={inhalt.musik.lautstaerke}
        />
      ) : null}
    </AbsoluteFill>
  );
};
