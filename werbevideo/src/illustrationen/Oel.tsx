import React from "react";
import { SCHRIFT } from "../theme";
import { Leuchten, P, TROPFEN_FORM, Zeichnung, klemme } from "./stil";

/** Gekippter Ölkanister, ein Tropfen löst sich, fällt und schlägt im Ölspiegel ein */

const PERIODE = 30; // Frames pro Tropfen
const START = { x: 530, y: 182 };
const SPIEGEL_Y = 484;

export const Oel: React.FC<{ t: number }> = ({ t }) => {
  const phase = (Math.max(0, t) % PERIODE) / PERIODE;
  const waechst = klemme(phase / 0.3);
  const faellt = klemme((phase - 0.3) / 0.4);
  const spritzt = klemme((phase - 0.7) / 0.3);
  const groesse = 0.25 + 0.75 * waechst;
  const y = START.y + (SPIEGEL_Y - 26 - START.y) * faellt * faellt;

  return (
    <Zeichnung>
      {/* Ölspiegel */}
      <Leuchten>
        <ellipse
          cx={START.x}
          cy={SPIEGEL_Y}
          rx={138}
          ry={17}
          fill={P.neon}
          fillOpacity={0.16}
          stroke={P.neon}
          strokeWidth={4}
        />
      </Leuchten>
      {spritzt > 0 ? (
        <>
          <ellipse
            cx={START.x}
            cy={SPIEGEL_Y}
            rx={26 + spritzt * 96}
            ry={5 + spritzt * 10}
            stroke={P.neon}
            strokeOpacity={1 - spritzt}
            strokeWidth={4}
          />
          {[-1, 1].map((seite) => (
            <circle
              key={seite}
              cx={START.x + seite * (18 + 46 * spritzt)}
              cy={SPIEGEL_Y - 12 - 58 * Math.sin(Math.PI * spritzt)}
              r={7 * (1 - spritzt)}
              fill={P.neon}
            />
          ))}
        </>
      ) : null}

      {/* Kanister */}
      <g transform="translate(345 255) rotate(36) translate(-140 -200)">
        <rect x={196} y={22} width={58} height={34} fill={P.dunkel} stroke={P.weiss} strokeWidth={P.strich} />
        <path
          d="M 26 80 H 150 L 186 52 H 256 Q 280 52 280 78 V 364 Q 280 390 254 390 H 26 Q 0 390 0 364 V 106 Q 0 80 26 80 Z"
          fill={P.dunkel}
          stroke={P.weiss}
          strokeWidth={P.strich}
        />
        <rect x={30} y={108} width={118} height={44} rx={22} fill={P.grund} stroke={P.weiss} strokeWidth={P.strich} />
        <line x1={22} y1={178} x2={258} y2={178} stroke={P.mittel} strokeWidth={4} />
        <rect
          x={40}
          y={200}
          width={200}
          height={152}
          rx={16}
          fill={P.neon}
          fillOpacity={0.12}
          stroke={P.neon}
          strokeWidth={4}
        />
        <path d={TROPFEN_FORM} transform="translate(140 248) scale(0.85)" fill={P.neon} />
        <text
          x={140}
          y={334}
          textAnchor="middle"
          fontFamily={SCHRIFT.titel}
          fontWeight={800}
          fontSize={48}
          fill={P.neon}
        >
          5W-30
        </text>
        <Leuchten>
          <rect x={188} y={6} width={74} height={18} rx={7} fill={P.neon} />
        </Leuchten>
      </g>

      {/* Tropfen */}
      {phase < 0.7 ? (
        <Leuchten>
          <path
            d={TROPFEN_FORM}
            transform={`translate(${START.x} ${y}) scale(${groesse} ${groesse * (1 + 0.22 * faellt)})`}
            fill={P.neon}
          />
        </Leuchten>
      ) : null}
    </Zeichnung>
  );
};
