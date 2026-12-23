import {AbsoluteFill, Html5Audio, interpolate, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Szene3D} from '../szenen3d/Szene3D';
import type {TeaserDaten, TeaserSzene} from '../typen';
import {MediumBild} from './Medium';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Geraeusch. Mit `bis` blendet es in vier Frames aus, damit der Schnitt in die Stille nicht knackt. */
export const Klang: React.FC<TeaserDaten['toene'][number]> = ({datei, ab, laut, bis}) => {
  const dauer = bis === undefined ? undefined : bis - ab;
  return (
    <Sequence from={ab} durationInFrames={dauer} layout="none" name={`Ton ${datei}`}>
      <Html5Audio src={staticFile(`sfx/${datei}.wav`)} volume={(f) => laut * (dauer === undefined ? 1 : interpolate(f, [dauer - 4, dauer], [1, 0], GEKLEMMT))} />
    </Sequence>
  );
};

/** Eine Szene: fertiger Clip oder, fuer Standbilder, direkt gerechnet. `fest` = nie verlangsamen, lieber auf dem letzten Bild stehen bleiben */
export const Bild: React.FC<{szene: TeaserSzene; kleidung: string; fest?: boolean; logo?: string}> = ({szene, kleidung, fest = false, logo}) => {
  const frame = useCurrentFrame();
  const rein = szene.blende ? interpolate(frame, [0, szene.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <AbsoluteFill style={{opacity: rein}}>
      {szene.medium ? <MediumBild medium={szene.medium} frames={Math.min(szene.dauer + szene.nachlauf, fest ? (szene.medium.frames ?? Infinity) : Infinity)} /> : <Szene3D name={szene.name} akzent={kleidung} proben={8} logo={logo} />}
    </AbsoluteFill>
  );
};

/** Screen-Shake: springt am staerksten im ersten Bild und klingt in einer halben Sekunde aus */
export const Wackeln: React.FC<{stoesse: [ab: number, staerke: number][]; children: React.ReactNode}> = ({stoesse, children}) => {
  const frame = useCurrentFrame();
  let [x, y, w, zoom] = [0, 0, 0, 1];
  for (const [ab, staerke] of stoesse) {
    const f = frame - ab;
    if (f < 0 || f > 16) continue;
    const kraft = staerke * Math.exp(-f / 4.2);
    const z = (achse: string) => (random(`${achse}${ab}-${f}`) * 2 - 1) * kraft;
    x += z('x') * 46;
    y += z('y') * 58;
    w += z('w') * 1.5;
    // so weit hinein, dass beim Wackeln nie ein Rand zu sehen ist
    zoom += 0.12 * kraft;
  }
  return <AbsoluteFill style={{transform: `translate(${x}px, ${y}px) rotate(${w}deg) scale(${zoom})`}}>{children}</AbsoluteFill>;
};

/** Impact-Frame: ein weisses Bild, das in wenigen Frames verglimmt */
export const Blitz: React.FC<{ab: number}> = ({ab}) => {
  const f = useCurrentFrame() - ab;
  if (f < 0 || f > 9) return null;
  return <AbsoluteFill style={{background: '#fff', opacity: f === 0 ? 0.96 : 0.62 * Math.exp(-(f - 1) / 2.4)}} />;
};
