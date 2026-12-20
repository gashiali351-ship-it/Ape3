import React from "react";
import { random } from "remotion";
import { Leuchten, P, Zeichnung } from "./stil";

/** Rollender Reifen mit Schneekette vor Bergen, Schneeflocken fallen */

const MITTE = { x: 400, y: 292 };
const RADIUS = 172;
const BODEN = 466;
const KETTE_INNEN = 106;
const KETTE_AUSSEN = 160;
const ZACKEN = 12;

const polar = (r: number, grad: number) => {
  const a = (grad * Math.PI) / 180;
  return { x: MITTE.x + r * Math.cos(a), y: MITTE.y + r * Math.sin(a) };
};

const KETTE = Array.from({ length: ZACKEN * 2 }, (_, i) =>
  polar(i % 2 === 0 ? KETTE_AUSSEN : KETTE_INNEN, (i * 360) / (ZACKEN * 2)),
);
const KETTE_PFAD =
  KETTE.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z";

const FLOCKEN = Array.from({ length: 20 }, (_, i) => ({
  x: 30 + random(`flocke-x-${i}`) * 740,
  y: random(`flocke-y-${i}`) * 620,
  tempo: 2.6 + random(`flocke-t-${i}`) * 3.2,
  groesse: 7 + random(`flocke-g-${i}`) * 9,
  vorne: i % 3 !== 0,
}));

const Flocke: React.FC<{ f: (typeof FLOCKEN)[number]; t: number; i: number }> = ({ f, t, i }) => {
  const y = ((f.y + f.tempo * t) % 620) - 30;
  const x = f.x + 14 * Math.sin(t / 13 + i * 1.7);
  return (
    <g
      transform={`translate(${x} ${y}) rotate(${t * 1.5 + i * 40})`}
      stroke={P.weiss}
      strokeWidth={3}
      strokeOpacity={f.vorne ? 0.95 : 0.45}
    >
      {[0, 60, 120].map((w) => (
        <line key={w} x1={0} y1={-f.groesse} x2={0} y2={f.groesse} transform={`rotate(${w})`} />
      ))}
    </g>
  );
};

export const Schneeketten: React.FC<{ t: number }> = ({ t }) => {
  const dreh = Math.max(0, t) * 2.4;
  return (
    <Zeichnung>
      {/* Berge */}
      <path
        d={`M 24 ${BODEN} L 172 226 L 262 344 L 330 256 L 400 330 L 472 244 L 540 306 L 630 148 L 776 ${BODEN} Z`}
        fill={P.tief}
        stroke={P.mittel}
        strokeWidth={P.strich}
      />
      <path d="M 143 273 L 172 226 L 200 263 L 184 258 L 172 278 L 159 262 Z" fill={P.hell} />
      <path d="M 594 211 L 630 148 L 664 222 L 642 208 L 628 230 L 611 206 Z" fill={P.hell} />

      {FLOCKEN.filter((f) => !f.vorne).map((f, i) => (
        <Flocke key={i} f={f} t={t} i={i} />
      ))}

      {/* Boden */}
      <path d={`M 30 ${BODEN} H 770`} stroke={P.weiss} strokeWidth={P.strich} />
      <path
        d={`M 120 ${BODEN} Q 170 ${BODEN - 26} 226 ${BODEN} M 560 ${BODEN} Q 628 ${BODEN - 34} 700 ${BODEN}`}
        stroke={P.weiss}
        strokeWidth={P.strich}
      />

      {/* Reifen */}
      <g transform={`rotate(${dreh} ${MITTE.x} ${MITTE.y})`}>
        <circle cx={MITTE.x} cy={MITTE.y} r={RADIUS} fill="#16181B" stroke={P.weiss} strokeWidth={P.strich} />
        {Array.from({ length: 30 }, (_, i) => {
          const a = polar(RADIUS - 15, i * 12);
          const b = polar(RADIUS - 4, i * 12);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={P.mittel} strokeWidth={5} />;
        })}
        <circle cx={MITTE.x} cy={MITTE.y} r={88} fill={P.dunkel} stroke={P.hell} strokeWidth={P.strich} />
        {[0, 72, 144, 216, 288].map((w) => {
          const a = polar(30, w);
          const b = polar(78, w);
          return <line key={w} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={P.hell} strokeWidth={13} />;
        })}
        <circle cx={MITTE.x} cy={MITTE.y} r={26} fill={P.grund} stroke={P.weiss} strokeWidth={P.strich} />

        {/* Schneekette */}
        <Leuchten staerke={8}>
          <circle cx={MITTE.x} cy={MITTE.y} r={KETTE_INNEN} stroke={P.neon} strokeWidth={5} strokeDasharray="15 9" />
          <circle cx={MITTE.x} cy={MITTE.y} r={KETTE_AUSSEN} stroke={P.neon} strokeWidth={5} strokeDasharray="15 9" />
          <path d={KETTE_PFAD} stroke={P.neon} strokeWidth={7} />
          {KETTE.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={7.5} fill={P.grund} stroke={P.neon} strokeWidth={4} />
          ))}
        </Leuchten>
        <circle cx={MITTE.x} cy={MITTE.y} r={9} fill={P.neon} />
      </g>

      {FLOCKEN.filter((f) => f.vorne).map((f, i) => (
        <Flocke key={i} f={f} t={t} i={i + 7} />
      ))}
    </Zeichnung>
  );
};
