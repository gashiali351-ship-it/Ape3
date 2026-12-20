import React from "react";
import { random } from "remotion";
import { Leuchten, P, Zeichnung, klemme } from "./stil";

/** Wischerblatt wischt über eine verregnete Scheibe; hinter dem Blatt ist sie kurz sauber */

const DREHPUNKT = { x: 400, y: 506 };
const R_INNEN = 118;
const R_AUSSEN = 392;
const MAX_WINKEL = 52;
const PERIODE = 40; // Frames für hin und zurück
const GLAS = "M 120 92 Q 400 52 680 92 L 752 440 Q 400 482 48 440 Z";

const punkt = (r: number, grad: number) => {
  const a = (grad * Math.PI) / 180;
  return { x: DREHPUNKT.x + r * Math.sin(a), y: DREHPUNKT.y - r * Math.cos(a) };
};

const winkel = (t: number) =>
  -MAX_WINKEL * Math.cos((2 * Math.PI * Math.max(0, t)) / PERIODE);

const sektor = (a0: number, a1: number) => {
  const [p1, p2, p3, p4] = [
    punkt(R_INNEN, a0),
    punkt(R_AUSSEN, a0),
    punkt(R_AUSSEN, a1),
    punkt(R_INNEN, a1),
  ];
  const s = a1 > a0 ? 1 : 0;
  return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} A ${R_AUSSEN} ${R_AUSSEN} 0 0 ${s} ${p3.x} ${p3.y} L ${p4.x} ${p4.y} A ${R_INNEN} ${R_INNEN} 0 0 ${1 - s} ${p1.x} ${p1.y} Z`;
};

const TROPFEN = Array.from({ length: 64 }, (_, i) => {
  const x = 70 + random(`wischer-x-${i}`) * 660;
  const y = 90 + random(`wischer-y-${i}`) * 350;
  const dx = x - DREHPUNKT.x;
  const dy = DREHPUNKT.y - y;
  const r = Math.hypot(dx, dy);
  const grad = (Math.atan2(dx, dy) * 180) / Math.PI;
  return {
    x,
    y,
    grad,
    laenge: 16 + random(`wischer-l-${i}`) * 30,
    rund: random(`wischer-r-${i}`) < 0.35,
    wischbar: r >= R_INNEN && r <= R_AUSSEN && Math.abs(grad) <= MAX_WINKEL,
  };
});

/** 0 = frisch weggewischt, 1 = Tropfen wieder da */
const deckkraft = (tropfen: (typeof TROPFEN)[number], t: number) => {
  if (!tropfen.wischbar) {
    return 1;
  }
  for (let zurueck = 0; zurueck < 60; zurueck++) {
    const jetzt = t - zurueck;
    if (jetzt - 1 < 0) {
      break;
    }
    if ((winkel(jetzt - 1) - tropfen.grad) * (winkel(jetzt) - tropfen.grad) <= 0) {
      return klemme((zurueck - 8) / 26);
    }
  }
  return 1;
};

export const Wischer: React.FC<{ t: number }> = ({ t }) => {
  const a = winkel(t);
  const tempo = t > 0 ? winkel(t) - winkel(t - 1) : 0;
  const richtung = Math.sign(tempo) || 1;
  const kraft = Math.min(1, Math.abs(tempo) / 8);
  const innen = punkt(R_INNEN, a);
  const aussen = punkt(R_AUSSEN, a);
  const arm = punkt(250, a);

  return (
    <Zeichnung>
      <defs>
        <linearGradient id="wischer-glas" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#343B44" />
          <stop offset="1" stopColor="#1B1E23" />
        </linearGradient>
        <clipPath id="wischer-clip">
          <path d={GLAS} />
        </clipPath>
      </defs>

      <path d={GLAS} fill="url(#wischer-glas)" />
      <g clipPath="url(#wischer-clip)">
        <path
          d="M 262 30 L 140 490 M 340 30 L 218 490"
          stroke={P.weiss}
          strokeOpacity={0.06}
          strokeWidth={28}
          strokeLinecap="butt"
        />
        {TROPFEN.map((d, i) => {
          const o = deckkraft(d, t) * 0.72;
          if (o < 0.02) {
            return null;
          }
          return d.rund ? (
            <circle key={i} cx={d.x} cy={d.y} r={d.laenge / 5} fill={P.weiss} fillOpacity={o} />
          ) : (
            <line
              key={i}
              x1={d.x}
              y1={d.y}
              x2={d.x - d.laenge * 0.3}
              y2={d.y + d.laenge}
              stroke={P.weiss}
              strokeOpacity={o}
              strokeWidth={5}
            />
          );
        })}
        {[1, 2, 3].map((j) => (
          <path
            key={j}
            d={sektor(a, a - richtung * j * 7)}
            fill={P.neon}
            fillOpacity={0.12 * kraft}
          />
        ))}
      </g>
      <path d={GLAS} stroke={P.weiss} strokeWidth={P.strich} />

      {/* Motorhaube */}
      <path
        d="M -20 458 Q 400 508 820 458 L 820 580 L -20 580 Z"
        fill={P.tief}
        stroke={P.hell}
        strokeWidth={P.strich}
      />

      {/* Wischerarm + Blatt */}
      <line x1={DREHPUNKT.x} y1={DREHPUNKT.y} x2={arm.x} y2={arm.y} stroke={P.hell} strokeWidth={10} />
      <line x1={innen.x} y1={innen.y} x2={aussen.x} y2={aussen.y} stroke="#0B0C0E" strokeWidth={20} />
      <Leuchten>
        <line x1={innen.x} y1={innen.y} x2={aussen.x} y2={aussen.y} stroke={P.neon} strokeWidth={9} />
      </Leuchten>
      <circle cx={DREHPUNKT.x} cy={DREHPUNKT.y} r={17} fill={P.dunkel} stroke={P.weiss} strokeWidth={P.strich} />
    </Zeichnung>
  );
};
