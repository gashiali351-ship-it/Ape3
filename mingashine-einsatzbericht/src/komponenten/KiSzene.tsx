import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {ZEIT} from '../config';
import type {Szene} from '../typen';
import {ausschnitt, Grading, MediumBild} from './Medium';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const KiSzene: React.FC<{szene: Szene}> = ({szene}) => {
  const frame = useCurrentFrame();
  const ende = szene.dauer + szene.nachlauf;
  const a = ausschnitt(frame, szene.schnitte, ende);

  // Push-in 100 -> 108 % nur bei Standbildern, Clips laufen normal
  const schub = szene.medium.art === 'bild' ? interpolate(frame, [a.von, a.bis], [1, 1.08], GEKLEMMT) : 1;

  const rein = szene.uebergang === 'blur' ? interpolate(frame, [0, ZEIT.blurUebergang], [0, 1], GEKLEMMT) : 1;
  const unschaerfe = (1 - rein) * 26;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      <Grading look="ki">
        <AbsoluteFill
          style={{
            transform: `scale(${a.zoom * schub * (1 + (1 - rein) * 0.08)})`,
            transformOrigin: `${a.x}% ${a.y}%`,
            filter: unschaerfe > 0.2 ? `blur(${unschaerfe}px)` : undefined,
          }}
        >
          <MediumBild medium={szene.medium} frames={ende} />
        </AbsoluteFill>
      </Grading>
    </AbsoluteFill>
  );
};
