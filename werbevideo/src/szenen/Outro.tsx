import { IconClock, IconMapPin, IconPhone } from "@tabler/icons-react";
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
import { BREITE, FARBE, SCHRIFT, ZACKIG, ZONE } from "../theme";

const Zeile: React.FC<{
  icon: React.ReactNode;
  zeilen: string[];
  gross: boolean;
  stil: React.CSSProperties;
}> = ({ icon, zeilen, gross, stil }) => {
  const kachel = gross ? 112 : 92;
  const schrift = gross ? 74 : 56;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 30, ...stil }}>
      <div
        style={{
          width: kachel,
          height: kachel,
          borderRadius: 22,
          border: `5px solid ${FARBE.neon}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div
        style={{
          fontFamily: SCHRIFT.text,
          fontWeight: 600,
          fontSize: schrift,
          lineHeight: 1.16,
          color: FARBE.weiss,
          // einzeilig: mittig zur Kachel, mehrzeilig: bündig mit der Oberkante
          paddingTop: zeilen.length > 1 ? 0 : (kachel - schrift * 1.16) / 2,
          marginTop: zeilen.length > 1 ? -6 : 0,
        }}
      >
        {zeilen.map((z, i) => (
          <div key={i}>{z}</div>
        ))}
      </div>
    </div>
  );
};

export const Outro: React.FC<{ outro: Inhalt["outro"] }> = ({ outro }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rein = (verzoegerung: number) =>
    spring({ frame: frame - verzoegerung, fps, config: ZACKIG });
  const schieb = (wert: number): React.CSSProperties => ({
    opacity: wert,
    transform: `translateY(${(1 - wert) * 60}px)`,
  });

  const zeiten = outro.oeffnungszeiten.filter((z) => z.trim());
  const telefon = outro.telefon.trim();
  const wenigInfo = zeiten.length === 0 && !telefon;
  const icon = { size: wenigInfo ? 66 : 54, stroke: 2.2, color: FARBE.neon };
  const strich = interpolate(frame, [8, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const infos: { icon: React.ReactNode; zeilen: string[] }[] = [
    { icon: <IconMapPin {...icon} />, zeilen: outro.adresse },
    ...(zeiten.length ? [{ icon: <IconClock {...icon} />, zeilen: zeiten }] : []),
    ...(telefon ? [{ icon: <IconPhone {...icon} />, zeilen: [telefon] }] : []),
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <div
        style={{
          position: "absolute",
          left: BREITE / 2 - 800,
          top: 60,
          width: 1600,
          height: 1100,
          borderRadius: "50%",
          opacity: 0.14 * rein(0),
          background: `radial-gradient(closest-side, ${FARBE.neon} 0%, rgba(182,255,59,0) 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ZONE.seite,
          width: ZONE.textBreite,
          top: ZONE.oben + 40,
          height: 1250,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <FitZeile
          text={outro.firma}
          max={220}
          farbe={FARBE.neon}
          stil={{
            ...schieb(rein(1)),
            textShadow: `0 0 46px ${FARBE.neonSchein}`,
          }}
        />
        {outro.unterzeile ? (
          <FitZeile
            text={outro.unterzeile}
            max={120}
            gewicht="800"
            stil={{ marginTop: 14, ...schieb(rein(5)) }}
          />
        ) : null}

        <div
          style={{
            height: 8,
            borderRadius: 4,
            background: FARBE.neon,
            width: `${strich * 100}%`,
            margin: wenigInfo ? "60px 0 66px" : "46px 0 50px",
          }}
        />

        <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
          {infos.map((info, i) => (
            <Zeile
              key={i}
              icon={info.icon}
              zeilen={info.zeilen}
              gross={wenigInfo}
              stil={schieb(rein(10 + i * 4))}
            />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
