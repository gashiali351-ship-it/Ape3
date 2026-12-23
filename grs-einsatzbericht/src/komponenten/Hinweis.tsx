import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {SAFE} from '../config';

/** Kleiner Hinweis oben rechts, direkt unter der Kopfzeile */
export const Hinweis: React.FC<{text: string; dauer: number}> = ({text, dauer}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rein = spring({frame, fps, config: {damping: 16, stiffness: 150, mass: 0.7}});
  const raus = interpolate(frame, [dauer - 8, dauer], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        top: 270,
        right: SAFE.rechts,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '11px 20px 11px 16px',
        borderRadius: 30,
        background: 'rgba(4,10,20,0.72)',
        border: '1.5px solid rgba(var(--akzent-rgb),0.7)',
        fontSize: 27,
        lineHeight: 1.15,
        fontWeight: 600,
        opacity: Math.min(1, rein * 1.3) * (1 - raus),
        transform: `translateX(${(1 - rein) * 70 + raus * 40}px)`,
      }}
    >
      <svg width={24} height={24} style={{transform: `translateX(${Math.sin((frame / 9) * Math.PI) * 2.5}px)`}}>
        <path d="M2,3 L12,12 L2,21Z M12,3 L22,12 L12,21Z" fill="var(--akzent)" />
      </svg>
      {text}
    </div>
  );
};
