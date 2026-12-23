import {useMemo} from 'react';
import {random, useCurrentFrame} from 'remotion';
import {BREITE, HOEHE, STIL} from '../config';

/** hinten = kleine, langsame Flocken (wirken fern); vorn = grosse, schnelle, leicht unscharf (wirken nah) */
const ARTEN = {
  hinten: {anzahl: 64, radius: [1.4, 3.4], tempo: [2.2, 4.4], deckung: [0.45, 0.8], unschaerfe: 0},
  vorn: {anzahl: 24, radius: [4, 9], tempo: [5.5, 9.5], deckung: [0.5, 0.9], unschaerfe: 1.4},
} as const;

const RAND = 30;

/** Fallender Schnee. Rechnet nur mit der Framenummer – gleicher Frame, gleiches Bild. */
export const Schnee: React.FC<{ebene: keyof typeof ARTEN; deckung?: number}> = ({ebene, deckung = 1}) => {
  const frame = useCurrentFrame();
  const art = ARTEN[ebene];
  const flocken = useMemo(
    () =>
      Array.from({length: art.anzahl}, (_, i) => {
        const z = (was: string) => random(`schnee-${ebene}-${was}-${i}`);
        const zwischen = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;
        const groesse = z('g');
        return {
          x: z('x') * (BREITE + 2 * RAND),
          y: z('y') * (HOEHE + 2 * RAND),
          r: zwischen(art.radius, groesse),
          // grosse Flocken fallen schneller
          tempo: zwischen(art.tempo, 0.3 * z('t') + 0.7 * groesse),
          schwung: 10 + 26 * z('s'),
          takt: 34 + 40 * z('p'),
          phase: z('ph') * Math.PI * 2,
          deckung: zwischen(art.deckung, z('d')),
          blau: z('f') < 0.3,
        };
      }),
    [ebene, art],
  );
  if (deckung <= 0.01) return null;
  const rund = (wert: number, umfang: number) => (((wert % umfang) + umfang) % umfang) - RAND;

  return (
    <svg
      viewBox={`0 0 ${BREITE} ${HOEHE}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        opacity: deckung,
        filter: art.unschaerfe ? `blur(${art.unschaerfe}px)` : undefined,
      }}
    >
      {flocken.map((f, i) => (
        <circle
          key={i}
          // leichter Wind nach links, dazu pendelt jede Flocke fuer sich
          cx={rund(f.x - frame * f.tempo * 0.22 + Math.sin(frame / f.takt + f.phase) * f.schwung, BREITE + 2 * RAND)}
          cy={rund(f.y + frame * f.tempo, HOEHE + 2 * RAND)}
          r={f.r}
          fill={f.blau ? STIL.himmelblauHell : STIL.papier}
          opacity={f.deckung}
        />
      ))}
    </svg>
  );
};
