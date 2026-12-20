import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Inhalt } from "../../inhalt";
import { FitZeile } from "../bausteine";
import { DAUER, FARBE, SCHRIFT, ZACKIG, ZONE } from "../theme";

/** Text über dem Ladenfoto. Das Foto selbst (mit Zoom) liegt in Laden.tsx */
export const Intro: React.FC<{ intro: Inhalt["intro"] }> = ({ intro }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const raus = interpolate(frame, [DAUER.intro - 7, DAUER.intro - 1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Text steht ab Bild 1 (das erste Bild ist die Vorschau in WhatsApp & Co.)
  const setzen = (verzoegerung: number): React.CSSProperties => ({
    transform: `scale(${1 + 0.07 * (1 - spring({ frame: frame - verzoegerung, fps, config: ZACKIG }))})`,
    transformOrigin: "left center",
  });
  const strich = interpolate(frame, [8, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: 1 - raus }}>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(8,9,10,0.45) 0%, rgba(8,9,10,0) 22%, rgba(8,9,10,0) 46%, rgba(8,9,10,0.86) 64%, rgba(8,9,10,0.96) 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ZONE.seite,
          width: ZONE.textBreite,
          bottom: 400,
          transform: `translateY(${raus * 50}px)`,
        }}
      >
        {intro.hinweis ? (
          <div
            style={{
              display: "inline-block",
              background: FARBE.neon,
              color: FARBE.schwarz,
              fontFamily: SCHRIFT.titel,
              fontWeight: 800,
              fontSize: 46,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              padding: "8px 24px 10px",
              borderRadius: 12,
              marginBottom: 30,
            }}
          >
            {intro.hinweis}
          </div>
        ) : null}
        <FitZeile text={intro.zeile1} max={190} stil={setzen(0)} />
        <FitZeile
          text={intro.zeile2}
          max={190}
          farbe={FARBE.neon}
          stil={{ marginTop: 6, ...setzen(3) }}
        />
        <div
          style={{
            marginTop: 28,
            height: 10,
            borderRadius: 5,
            width: `${strich * 100}%`,
            background: FARBE.weiss,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
