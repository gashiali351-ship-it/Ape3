import {random, useCurrentFrame} from 'remotion';
import {STIL} from '../config';
import type {Punkt} from '../typen';

/** Vierzackiger Stern: lange Strahlen senkrecht/waagrecht, kurze diagonal */
const STERN = (() => {
  const ecken: string[] = [];
  for (let i = 0; i < 8; i++) {
    const w = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : 0.13;
    ecken.push(`${(Math.cos(w) * r).toFixed(3)},${(Math.sin(w) * r).toFixed(3)}`);
  }
  return `M${ecken.join('L')}Z`;
})();

/** Wenn das Bild keine Glanzpunkte mitbringt (Clips): feste, gut verteilte Plaetze */
const RESERVE: Punkt[] = [
  {x: 0.24, y: 0.2, g: 1},
  {x: 0.7, y: 0.3, g: 0.8},
  {x: 0.42, y: 0.46, g: 0.9},
  {x: 0.8, y: 0.58, g: 0.7},
  {x: 0.2, y: 0.66, g: 0.8},
  {x: 0.58, y: 0.78, g: 1},
];

const AUFBLITZEN = 16;

/**
 * Glanz-Sparkles. Sitzen auf den hellsten Stellen des Bildes (aus der Aufbereitung) und funkeln versetzt.
 * `ab`: erster Frame. `ausbruch`: alle blitzen zu Beginn kurz nacheinander gross auf (Nachher-Moment).
 */
export const Sparkles: React.FC<{
  punkte: Punkt[];
  /** Groesse der Flaeche in px */
  b: number;
  h: number;
  ab?: number;
  ausbruch?: boolean;
  /** Laenge eines Strahls in px bei g = 1 */
  groesse?: number;
  keim?: string;
}> = ({punkte, b, h, ab = 0, ausbruch = false, groesse = 58, keim = 'sparkle'}) => {
  const frame = useCurrentFrame() - ab;
  if (frame < 0) return null;
  const plaetze = punkte.length ? punkte : RESERVE;

  return (
    <svg
      viewBox={`0 0 ${b} ${h}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'visible',
        filter: `drop-shadow(0 0 5px ${STIL.himmelblau}) drop-shadow(0 0 16px ${STIL.himmelblau})`,
      }}
    >
      {plaetze.map((p, i) => {
        const z = (was: string) => random(`${keim}-${was}-${i}`);
        const zyklus = 34 + Math.floor(z('z') * 26);
        let leben: number;
        let mass = 0.55 + 0.45 * p.g;
        if (ausbruch) {
          const lokal = frame - i * 1.4;
          if (lokal < 0) return null;
          if (lokal < AUFBLITZEN + 4) {
            leben = lokal / (AUFBLITZEN + 4);
            mass *= 1.55;
          } else {
            leben = ((lokal - AUFBLITZEN - 4 + z('v') * zyklus) % zyklus) / AUFBLITZEN;
          }
        } else {
          leben = ((frame + z('v') * zyklus) % zyklus) / AUFBLITZEN;
        }
        if (leben >= 1) return null;
        const puls = Math.sin(Math.PI * leben) ** 0.7;
        const r = groesse * mass * puls;
        return (
          <g key={i} transform={`translate(${p.x * b} ${p.y * h}) rotate(${leben * 40 - 10})`}>
            <path d={STERN} transform={`scale(${r})`} fill={STIL.papier} />
            <path d={STERN} transform={`rotate(45) scale(${r * 0.42})`} fill={STIL.himmelblauHell} />
            <circle r={r * 0.16} fill={STIL.papier} />
          </g>
        );
      })}
    </svg>
  );
};
