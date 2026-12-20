import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Produkt } from "../../inhalt";
import { FitZeile, zeilenUmbruch } from "../bausteine";
import { ILLUSTRATION } from "../illustrationen";
import { FLAECHE } from "../illustrationen/stil";
import { aufSchirm, blockStart, kameraBei } from "../kamera";
import { BOUNCE, BREITE, FARBE, SCHRIFT, ZACKIG, ZEIT, ZONE } from "../theme";

const KARTE = {
  breite: 780,
  oben: 650,
  radius: 48,
  rand: 6,
  fussOhnePreis: 170,
  fussMitPreis: 318,
};
const KUNST_HOEHE = (KARTE.breite - 2 * KARTE.rand) * (FLAECHE.hoehe / FLAECHE.breite);

const begrenzt = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Preisschild: React.FC<{ preis: string }> = ({ preis }) => {
  const ab = /^ab\s+/i.test(preis);
  const betrag = ab ? preis.replace(/^ab\s+/i, "") : preis;
  return (
    <div
      style={{
        background: FARBE.neon,
        transform: "skewX(-9deg)",
        borderRadius: 14,
        padding: "0 44px 8px",
      }}
    >
      <div
        style={{
          transform: "skewX(9deg)",
          fontFamily: SCHRIFT.titel,
          fontWeight: 900,
          color: FARBE.schwarz,
          whiteSpace: "nowrap",
          display: "flex",
          alignItems: "baseline",
          gap: 16,
          fontSize: 112,
          lineHeight: 1.08,
        }}
      >
        {ab ? <span style={{ fontSize: 54 }}>AB</span> : null}
        {betrag}
      </div>
    </div>
  );
};

export const ProduktBlock: React.FC<{
  produkt: Produkt;
  index: number;
  ziele: Produkt["ziel"][];
}> = ({ produkt, index, ziele }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const preis = produkt.preis.trim();
  const hoehe =
    KUNST_HOEHE + 2 * KARTE.rand + (preis ? KARTE.fussMitPreis : KARTE.fussOhnePreis);
  const zeilen = zeilenUmbruch(produkt.problem);
  const Illustration = ILLUSTRATION[produkt.id];

  // Wo liegt das Regal gerade am Bildschirm? Von dort ploppt die Karte heraus.
  const kamera = kameraBei(blockStart(index) + frame, ziele);
  const roh = aufSchirm(kamera, produkt.ziel);
  const quelle = {
    x: Math.min(BREITE - 90, Math.max(90, roh.x)),
    y: Math.min(1500, Math.max(700, roh.y)),
  };
  const endlage = { x: BREITE / 2, y: KARTE.oben + hoehe / 2 };

  const raus = interpolate(frame, [ZEIT.raus, ZEIT.raus + 6], [0, 1], {
    ...begrenzt,
    easing: Easing.in(Easing.cubic),
  });
  const pop = spring({ frame: frame - ZEIT.pop, fps, config: BOUNCE });
  const weg = spring({ frame: frame - ZEIT.pop, fps, config: ZACKIG }) * (1 - raus);
  const groesse = pop * (1 - raus);
  const name = spring({ frame: frame - ZEIT.name, fps, config: ZACKIG });
  const schild = spring({ frame: frame - ZEIT.preis, fps, config: BOUNCE });

  const textRaus = interpolate(frame, [ZEIT.raus + 2, ZEIT.raus + 8], [0, 1], begrenzt);
  const schleier =
    interpolate(frame, [0, 8], [0, 1], begrenzt) * (1 - textRaus);

  const ping = interpolate(frame, [ZEIT.ping, ZEIT.pop + 2], [0, 1], begrenzt);
  const punkt =
    interpolate(frame, [ZEIT.ping, ZEIT.ping + 4], [0, 1], begrenzt) *
    interpolate(frame, [ZEIT.pop, ZEIT.pop + 5], [1, 0], begrenzt);

  return (
    <AbsoluteFill>
      {/* Schleier oben, damit der Problem-Satz auf jedem Bildausschnitt lesbar ist */}
      <div
        style={{
          position: "absolute",
          inset: "0 0 auto 0",
          height: 860,
          opacity: schleier,
          background:
            "linear-gradient(180deg, rgba(8,9,10,0.92) 0%, rgba(8,9,10,0.82) 40%, rgba(8,9,10,0.45) 72%, rgba(8,9,10,0) 100%)",
        }}
      />

      {/* Problem-Satz */}
      <div
        style={{
          position: "absolute",
          top: ZONE.oben + 36,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: 1 - textRaus,
          transform: `translateY(${-textRaus * 40}px)`,
        }}
      >
        {zeilen.map((zeile, i) => {
          const rein = spring({
            frame: frame - ZEIT.problemRein - i * 2,
            fps,
            config: ZACKIG,
          });
          return (
            <FitZeile
              key={i}
              text={zeile}
              breite={900}
              max={156}
              farbe={i === zeilen.length - 1 ? FARBE.neon : FARBE.weiss}
              stil={{
                opacity: interpolate(rein, [0, 0.5], [0, 1], begrenzt),
                transform: `translateY(${(1 - rein) * -50}px)`,
                textShadow: "0 6px 30px rgba(0,0,0,0.6)",
              }}
            />
          );
        })}
      </div>

      {/* Markierung am Regal */}
      {ping > 0 && ping < 1 ? (
        <div
          style={{
            position: "absolute",
            left: quelle.x,
            top: quelle.y,
            width: 0,
            height: 0,
          }}
        >
          {[0, 0.35].map((versatz) => {
            const p = Math.min(1, Math.max(0, (ping - versatz) / (1 - versatz)));
            const r = 22 + p * 130;
            return (
              <div
                key={versatz}
                style={{
                  position: "absolute",
                  left: -r,
                  top: -r,
                  width: 2 * r,
                  height: 2 * r,
                  borderRadius: "50%",
                  border: `${3 + 7 * (1 - p)}px solid ${FARBE.neon}`,
                  opacity: p > 0 ? 1 - p : 0,
                }}
              />
            );
          })}
          <div
            style={{
              position: "absolute",
              left: -16,
              top: -16,
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: FARBE.neon,
              boxShadow: `0 0 26px ${FARBE.neonSchein}`,
              opacity: punkt,
            }}
          />
        </div>
      ) : null}

      {/* Karte: ploppt aus dem Regal */}
      {frame >= ZEIT.pop && groesse > 0.001 ? (
        <div
          style={{
            position: "absolute",
            left: quelle.x + (endlage.x - quelle.x) * weg - KARTE.breite / 2,
            top: quelle.y + (endlage.y - quelle.y) * weg - hoehe / 2,
            width: KARTE.breite,
            height: hoehe,
            transform: `scale(${groesse}) rotate(${(1 - Math.min(1, pop)) * -7}deg)`,
            borderRadius: KARTE.radius,
            border: `${KARTE.rand}px solid ${FARBE.neon}`,
            background: `linear-gradient(180deg, #1A1D21 0%, ${FARBE.anthrazit} 100%)`,
            boxShadow: `0 0 70px rgba(182,255,59,0.32), 0 50px 100px rgba(0,0,0,0.7)`,
            overflow: "hidden",
          }}
        >
          <div style={{ height: KUNST_HOEHE }}>
            <Illustration t={frame - ZEIT.pop} />
          </div>
          <div
            style={{
              height: preis ? KARTE.fussMitPreis : KARTE.fussOhnePreis,
              borderTop: `2px solid ${FARBE.anthrazitHell}`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
            }}
          >
            <FitZeile
              text={produkt.name}
              breite={680}
              max={112}
              stil={{
                opacity: name,
                transform: `translateY(${(1 - name) * 30}px)`,
              }}
            />
            {preis ? (
              <div style={{ transform: `scale(${schild}) rotate(-2deg)` }}>
                <Preisschild preis={preis} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
