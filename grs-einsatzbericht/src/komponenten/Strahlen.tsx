import {AbsoluteFill, random} from 'remotion';
import {BREITE, HOEHE} from '../config';

/** Comic-Strahlen vom Rand zur Mitte. Neuer `seed` = neues Muster. */
export const Strahlen: React.FC<{seed: string | number; anzahl?: number; innen?: number; x?: number; y?: number; farbe: string; deckkraft: number}> = ({
  seed,
  anzahl = 64,
  innen = 470,
  x = BREITE / 2,
  y = HOEHE * 0.42,
  farbe,
  deckkraft,
}) => (
  <AbsoluteFill style={{opacity: deckkraft}}>
    <svg width={BREITE} height={HOEHE}>
      {Array.from({length: anzahl}, (_, i) => {
        const z = (was: string) => random(`${seed}-${i}-${was}`);
        const w = ((i + z('w') * 0.9) / anzahl) * Math.PI * 2;
        const breit = 0.004 + z('b') * 0.018;
        const r = innen * (0.9 + z('r') * 0.8);
        const p = (winkel: number, radius: number) => `${x + Math.cos(winkel) * radius},${y + Math.sin(winkel) * radius * 1.25}`;
        return <polygon key={i} points={`${p(w, r)} ${p(w - breit, 2000)} ${p(w + breit, 2000)}`} fill={farbe} />;
      })}
    </svg>
  </AbsoluteFill>
);

/** Vierzackige Glanzsterne */
export const Funkeln: React.FC<{sterne: [x: number, y: number, r: number][]}> = ({sterne}) => (
  <AbsoluteFill style={{mixBlendMode: 'screen'}}>
    <svg width={BREITE} height={HOEHE} style={{filter: 'drop-shadow(0 0 16px rgba(255,255,255,0.9)) drop-shadow(0 0 40px rgba(var(--akzent-rgb),0.9))'}}>
      {sterne.map(([x, y, r], i) => (
        <path key={i} fill="#fff" d={`M${x},${y - r} Q${x + r * 0.09},${y - r * 0.09} ${x + r},${y} Q${x + r * 0.09},${y + r * 0.09} ${x},${y + r} Q${x - r * 0.09},${y + r * 0.09} ${x - r},${y} Q${x - r * 0.09},${y - r * 0.09} ${x},${y - r}Z`} />
      ))}
    </svg>
  </AbsoluteFill>
);
