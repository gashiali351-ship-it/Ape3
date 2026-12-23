import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {HOEHE} from '../config';
import type {SpendeUntertitel, UntertitelBlock} from '../typen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const EINBLENDEN = 6;
const AUSBLENDEN = 4;

/** Immer ein ganzer Satzteil, mittig auf 70 % Bildhoehe, Wort fuer Wort weich eingeblendet. */
export const Untertitel: React.FC<{bloecke: (UntertitelBlock | SpendeUntertitel)[]}> = ({bloecke}) => {
  const frame = useCurrentFrame();
  const block = bloecke.find((b) => frame >= b.von && frame < b.bis);
  if (!block) return null;
  const raus = interpolate(frame, [block.bis - AUSBLENDEN, block.bis], [1, 0], GEKLEMMT);

  return (
    <div
      style={{
        position: 'absolute',
        top: HOEHE * 0.7,
        left: 140,
        right: 140,
        transform: 'translateY(-50%)',
        textAlign: 'center',
        textWrap: 'balance',
        fontSize: 54,
        lineHeight: 1.22,
        fontWeight: 600,
        letterSpacing: -0.5,
        opacity: raus,
        textShadow: '0 2px 5px rgba(0,0,0,0.6), 0 3px 20px rgba(0,0,0,0.8), 0 0 56px rgba(0,0,0,0.65), 0 0 90px rgba(0,0,0,0.45)',
      }}
    >
      {block.woerter.map((wort, i) => {
        const p = interpolate(frame, [wort.von, wort.von + EINBLENDEN], [0, 1], {
          ...GEKLEMMT,
          easing: Easing.out(Easing.quad),
        });
        return (
          <span key={i}>
            {'umbruch' in wort && wort.umbruch ? <br /> : i > 0 ? ' ' : ''}
            <span style={{display: 'inline-block', opacity: p, transform: `translateY(${(1 - p) * 6}px)`}}>{wort.text}</span>
          </span>
        );
      })}
    </div>
  );
};
