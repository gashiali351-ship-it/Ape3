import React from "react";
import { Easing, random } from "remotion";
import { Leuchten, P, TROPFEN_FORM, Zeichnung, klemme } from "./stil";

/** Sprühdose sprüht auf eine vereiste Scheibe, das Eis schmilzt vom Treffpunkt aus weg */

const GLAS = "M 430 70 Q 600 48 742 76 L 772 452 Q 590 478 404 452 Z";
const DUESE = { x: 325, y: 158 };
const TREFFER = { x: 516, y: 222 };
const ACHSE = 18; // Sprührichtung in Grad (nach rechts unten)

const richtung = (grad: number, laenge: number) => {
  const a = (grad * Math.PI) / 180;
  return { x: DUESE.x + Math.cos(a) * laenge, y: DUESE.y + Math.sin(a) * laenge };
};

const NEBEL = Array.from({ length: 20 }, (_, i) => ({
  grad: ACHSE + (random(`nebel-w-${i}`) - 0.5) * 30,
  versatz: random(`nebel-v-${i}`),
  weiss: i % 3 === 0,
}));

const KRISTALLE = Array.from({ length: 13 }, (_, i) => ({
  x: 440 + random(`eis-x-${i}`) * 300,
  y: 95 + random(`eis-y-${i}`) * 330,
  groesse: 16 + random(`eis-g-${i}`) * 22,
  dreh: random(`eis-d-${i}`) * 60,
}));

const RINNSALE = [
  { x: 486, start: 16, von: 250 },
  { x: 566, start: 24, von: 190 },
  { x: 648, start: 32, von: 230 },
  { x: 716, start: 40, von: 170 },
];

const Stern: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => (
  <path
    transform={`translate(${x} ${y})`}
    d={`M 0 ${-r} L ${r * 0.22} ${-r * 0.22} L ${r} 0 L ${r * 0.22} ${r * 0.22} L 0 ${r} L ${-r * 0.22} ${r * 0.22} L ${-r} 0 L ${-r * 0.22} ${-r * 0.22} Z`}
    fill={P.neon}
  />
);

const Schneekristall: React.FC<{
  x: number;
  y: number;
  r: number;
  dreh?: number;
  farbe?: string;
  dicke?: number;
}> = ({ x, y, r, dreh = 0, farbe = P.weiss, dicke = 4 }) => (
  <g transform={`translate(${x} ${y}) rotate(${dreh})`} stroke={farbe} strokeWidth={dicke}>
    {[0, 60, 120].map((w) => (
      <g key={w} transform={`rotate(${w})`}>
        <line x1={0} y1={-r} x2={0} y2={r} />
        <path d={`M ${-r * 0.3} ${-r * 0.92} L 0 ${-r * 0.62} L ${r * 0.3} ${-r * 0.92}`} />
        <path d={`M ${-r * 0.3} ${r * 0.92} L 0 ${r * 0.62} L ${r * 0.3} ${r * 0.92}`} />
      </g>
    ))}
  </g>
);

export const Enteiser: React.FC<{ t: number }> = ({ t }) => {
  const sprueht = klemme((t - 2) / 4) * (1 - klemme((t - 56) / 6));
  const loch = 600 * Easing.inOut(Easing.quad)(klemme((t - 8) / 46));
  const fertig = klemme((t - 52) / 7);
  const p1 = richtung(ACHSE - 17, 236);
  const p2 = richtung(ACHSE + 17, 236);

  return (
    <Zeichnung>
      <defs>
        <linearGradient id="enteiser-glas" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#343B44" />
          <stop offset="1" stopColor="#1B1E23" />
        </linearGradient>
        <clipPath id="enteiser-clip">
          <path d={GLAS} />
        </clipPath>
        <radialGradient id="enteiser-loch">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.9" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask id="enteiser-maske" maskUnits="userSpaceOnUse" x={0} y={0} width={800} height={560}>
          <rect width={800} height={560} fill="#fff" />
          {loch > 0 ? (
            <circle cx={TREFFER.x} cy={TREFFER.y} r={loch} fill="url(#enteiser-loch)" />
          ) : null}
        </mask>
      </defs>

      {/* Scheibe */}
      <path d={GLAS} fill="url(#enteiser-glas)" />
      <g clipPath="url(#enteiser-clip)">
        <path
          d="M 560 30 L 470 490 M 630 30 L 540 490"
          stroke={P.weiss}
          strokeOpacity={0.07}
          strokeWidth={26}
          strokeLinecap="butt"
        />
        {/* Eis */}
        <g mask="url(#enteiser-maske)">
          <rect x={380} y={30} width={420} height={480} fill="#D4E4F2" fillOpacity={0.92} />
          <path
            d="M 420 190 L 505 150 L 560 215 L 650 170 L 760 230 M 430 340 L 520 300 L 600 360 L 690 310 L 770 350 M 560 215 L 600 360 M 505 150 L 480 80 M 650 170 L 690 310"
            stroke={P.weiss}
            strokeWidth={4}
          />
          {KRISTALLE.map((k, i) => (
            <Schneekristall key={i} x={k.x} y={k.y} r={k.groesse} dreh={k.dreh} farbe="#8FA6BC" dicke={3.5} />
          ))}
        </g>
        {/* Schmelzkante */}
        {loch > 0 && fertig < 1 ? (
          <circle
            cx={TREFFER.x}
            cy={TREFFER.y}
            r={loch * 0.95}
            stroke={P.neon}
            strokeOpacity={0.85 * (1 - fertig)}
            strokeWidth={6}
          />
        ) : null}
        {/* Schmelzwasser läuft ab */}
        {RINNSALE.map((r, i) => {
          const lauf = klemme((t - r.start) / 30);
          if (lauf <= 0 || lauf >= 1) {
            return null;
          }
          return (
            <path
              key={i}
              d={TROPFEN_FORM}
              transform={`translate(${r.x} ${r.von + (440 - r.von) * lauf * lauf}) scale(0.42 0.55)`}
              fill={P.weiss}
              fillOpacity={0.85 * (1 - lauf * lauf)}
            />
          );
        })}
        {fertig > 0 ? (
          <Leuchten>
            <Stern x={628} y={176} r={34 * Math.min(1, fertig * 1.15)} />
            <Stern x={694} y={318} r={22 * fertig} />
          </Leuchten>
        ) : null}
      </g>
      <path d={GLAS} stroke={P.weiss} strokeWidth={P.strich} />

      {/* Sprühnebel */}
      {sprueht > 0 ? (
        <g>
          <path
            d={`M ${DUESE.x} ${DUESE.y} L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} Z`}
            fill={P.neon}
            fillOpacity={0.1 * sprueht}
          />
          <Leuchten staerke={6}>
            {NEBEL.map((n, i) => {
              const lauf = (t * 0.05 + n.versatz) % 1;
              const p = richtung(n.grad, 18 + 214 * lauf);
              return (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={3 + 6 * lauf}
                  fill={n.weiss ? P.weiss : P.neon}
                  fillOpacity={sprueht * (1 - lauf) * 0.95}
                />
              );
            })}
          </Leuchten>
        </g>
      ) : null}

      {/* Sprühdose */}
      <g transform="translate(225 305) rotate(18)">
        <rect x={-28} y={-184} width={56} height={42} rx={9} fill={P.hell} stroke={P.weiss} strokeWidth={P.strich} />
        <Leuchten>
          <rect x={24} y={-178} width={26} height={14} rx={5} fill={P.neon} />
        </Leuchten>
        <path
          d="M -62 -94 Q -62 -138 -30 -146 H 30 Q 62 -138 62 -94 Z"
          fill={P.mittel}
          stroke={P.weiss}
          strokeWidth={P.strich}
        />
        <rect x={-62} y={-100} width={124} height={250} rx={16} fill={P.dunkel} stroke={P.weiss} strokeWidth={P.strich} />
        <rect x={-59.5} y={-36} width={119} height={128} fill={P.neon} fillOpacity={0.14} />
        <path d="M -60 -36 H 60 M -60 92 H 60" stroke={P.neon} strokeWidth={4} />
        <Schneekristall x={0} y={28} r={38} farbe={P.neon} dicke={5} />
        <line x1={-58} y1={126} x2={58} y2={126} stroke={P.mittel} strokeWidth={4} />
      </g>
    </Zeichnung>
  );
};
