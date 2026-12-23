import {AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {FARBEN, MARKE, ZEIT} from '../config';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Ohne Angaben das Outro von GRS */
export const Outro: React.FC<{logo?: string; zeile?: string; fusszeile?: string}> = ({logo: bild = 'medien/logo.png', zeile = MARKE.name, fusszeile = MARKE.fusszeile}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const deckung = interpolate(frame, [0, ZEIT.blurUebergang], [0, 1], GEKLEMMT);
  const logo = spring({frame: frame - 2, fps, config: {damping: 14, stiffness: 140, mass: 0.8}});
  const name = interpolate(frame, [14, 28], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  const fuss = interpolate(frame, [24, 38], [0, 1], GEKLEMMT);
  const glanz = interpolate(frame, [26, 56], [130, -40], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  const welle = interpolate(frame, [0, 34], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});

  return (
    <AbsoluteFill
      style={{
        opacity: deckung,
        background: `radial-gradient(ellipse 90% 60% at 50% 44%, #15365c 0%, ${FARBEN.grund} 46%, #060E1B 100%)`,
      }}
    >
      {/* Lichtwelle zum Sound-Hit */}
      <div
        style={{
          position: 'absolute',
          left: 540 - 700 * welle,
          top: 820 - 700 * welle,
          width: 1400 * welle,
          height: 1400 * welle,
          borderRadius: '50%',
          border: `3px solid ${FARBEN.akzent}`,
          boxShadow: '0 0 60px rgba(var(--akzent-rgb),0.6), inset 0 0 60px rgba(var(--akzent-rgb),0.4)',
          opacity: (1 - welle) * 0.6,
        }}
      />
      <Img
        src={staticFile(bild)}
        style={{
          position: 'absolute',
          left: 540 - 320,
          top: 820 - 210,
          width: 640,
          height: 420,
          objectFit: 'contain',
          transform: `scale(${0.8 + 0.2 * logo})`,
          opacity: Math.min(1, logo * 1.4),
          filter: 'drop-shadow(0 12px 40px rgba(0,0,0,0.5))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 1080,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: 62,
          fontWeight: 600,
          letterSpacing: -0.5,
          opacity: name,
          transform: `translateY(${(1 - name) * 18}px)`,
        }}
      >
        <span
          style={{
            // Glanz laeuft einmal durch den Namen
            backgroundImage: `linear-gradient(100deg, #FFFFFF 0%, #FFFFFF 40%, ${FARBEN.akzent} 50%, #FFFFFF 60%, #FFFFFF 100%)`,
            backgroundSize: '300% 100%',
            backgroundPosition: `${glanz}% 0`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            padding: '0 10px',
          }}
        >
          {zeile}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          top: 1420,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: 34,
          fontWeight: 500,
          letterSpacing: 0.5,
          color: FARBEN.grau,
          opacity: fuss,
        }}
      >
        {fusszeile}
      </div>
    </AbsoluteFill>
  );
};
