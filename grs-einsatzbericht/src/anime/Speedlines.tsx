import {random, useCurrentFrame} from 'remotion';
import {BREITE, HOEHE, STIL} from '../config';

type Props = {
  /** radial = laufen auf einen Punkt zu (Impact, Power-up), horizontal = Fahrt */
  art: 'radial' | 'horizontal';
  /** 0..1 */
  staerke: number;
  /** Fluchtpunkt in px, nur radial. Ohne Angabe: Bildmitte */
  fokus?: {x: number; y: number};
  /** eine Farbe fuer alle Linien. Ohne Angabe: weiss mit etwas Himmelblau */
  farbe?: string;
  keim?: string;
};

const RADIAL = 86;
const HORIZONTAL = 46;
/** weiter als jede Bildecke vom Fluchtpunkt entfernt */
const AUSSEN = 2300;

/** Keile vom Bildrand Richtung Fluchtpunkt. Die Mitte bleibt frei. Neu gewuerfelt alle paar Frames. */
const radial = (takt: number, staerke: number, fokus: {x: number; y: number}, keim: string) => {
  const linien = ['', ''];
  for (let i = 0; i < RADIAL; i++) {
    const z = (was: string) => random(`${keim}-${was}-${takt}-${i}`);
    const winkel = ((i + z('w')) / RADIAL) * Math.PI * 2;
    const halb = 0.003 + 0.017 * z('b') ** 2;
    // je staerker, desto tiefer stechen die Linien ins Bild
    const innen = (0.42 + 0.36 * z('i')) * 1050 * (1.3 - 0.5 * staerke);
    const ecke = (a: number, r: number) => `${(fokus.x + Math.cos(a) * r).toFixed(1)},${(fokus.y + Math.sin(a) * r).toFixed(1)}`;
    linien[z('f') < 0.24 ? 1 : 0] += `M${ecke(winkel - halb, AUSSEN)}L${ecke(winkel + halb, AUSSEN)}L${ecke(winkel, innen)}Z`;
  }
  return linien;
};

/** Waagrechte Striche, die durchs Bild jagen. Oben und unten dichter, die Bildmitte bleibt ruhiger. */
const horizontal = (frame: number, keim: string) => {
  const linien = ['', ''];
  for (let i = 0; i < HORIZONTAL; i++) {
    const z = (was: string) => random(`${keim}-${was}-${i}`);
    const y = z('y') * HOEHE;
    const mitte = 1 - Math.abs(y / HOEHE - 0.5) * 2;
    const laenge = 240 + 900 * z('l');
    const dicke = (2 + 13 * z('d') ** 2) * (1 - 0.6 * mitte);
    const tempo = 70 + 120 * z('t');
    const x = ((z('x') * (BREITE + laenge) + tempo * frame) % (BREITE + laenge)) - laenge;
    linien[z('f') < 0.24 ? 1 : 0] +=
      `M${x.toFixed(1)},${y.toFixed(1)}L${(x + laenge * 0.72).toFixed(1)},${(y - dicke / 2).toFixed(1)}` +
      `L${(x + laenge).toFixed(1)},${y.toFixed(1)}L${(x + laenge * 0.72).toFixed(1)},${(y + dicke / 2).toFixed(1)}Z`;
  }
  return linien;
};

export const Speedlines: React.FC<Props> = ({art, staerke, fokus, farbe, keim = 'speed'}) => {
  const frame = useCurrentFrame();
  if (staerke <= 0.01) return null;
  const [weiss, blau] =
    art === 'radial'
      ? radial(Math.floor(frame / STIL.flackern.speedlines), staerke, fokus ?? {x: BREITE / 2, y: HOEHE / 2}, keim)
      : horizontal(frame, keim);
  return (
    <svg
      viewBox={`0 0 ${BREITE} ${HOEHE}`}
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: Math.min(1, staerke) * (farbe ? 1 : 0.85)}}
    >
      <path d={weiss} fill={farbe ?? STIL.papier} />
      <path d={blau} fill={farbe ?? STIL.himmelblau} />
    </svg>
  );
};
