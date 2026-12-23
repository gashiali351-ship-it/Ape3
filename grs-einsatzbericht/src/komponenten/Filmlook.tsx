import {AbsoluteFill, random, staticFile, useCurrentFrame} from 'remotion';
import {STIL} from '../config';

const KORN_BILDER = 8;

/** Vignette, Light Leaks, Filmkorn. Liegt ueber Anime-Szenen UND echten Fotos – das haelt den Look zusammen. */
export const Filmlook: React.FC = () => {
  const frame = useCurrentFrame();
  // Korn wechselt alle 2 Frames (wirkt wie 15 fps Korn, laesst sich besser komprimieren)
  const takt = Math.floor(frame / 2);
  const versatz = (achse: string) => Math.floor(random(`${achse}-${takt}`) * 480);

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse 85% 74% at 50% 48%, rgba(4,10,20,0) 48%, rgba(4,10,20,0.58) 100%)',
        }}
      />
      {/* dunkler Verlauf fuer HUD und Untertitel */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(4,10,20,0.6) 0%, rgba(4,10,20,0.34) 12%, rgba(4,10,20,0) 22%, rgba(4,10,20,0) 56%, rgba(4,10,20,0.32) 70%, rgba(4,10,20,0.6) 100%)',
        }}
      />
      {/* Light Leaks: himmelblau von links oben, warmweiss von rechts. Wandern und atmen langsam. */}
      <AbsoluteFill
        style={{
          mixBlendMode: 'screen',
          opacity: 0.2 + 0.1 * Math.sin(frame / 43),
          background: `radial-gradient(ellipse 62% 40% at ${-6 + 12 * Math.sin(frame / 97)}% ${10 + 7 * Math.sin(frame / 61 + 1)}%, ${STIL.himmelblau} 0%, rgba(92,200,255,0.35) 38%, rgba(92,200,255,0) 72%)`,
        }}
      />
      <AbsoluteFill
        style={{
          mixBlendMode: 'screen',
          opacity: 0.11 + 0.08 * Math.sin(frame / 57 + 2),
          background: `radial-gradient(ellipse 46% 34% at ${108 + 8 * Math.sin(frame / 71)}% ${60 + 18 * Math.sin(frame / 83)}%, #FFE2BD 0%, rgba(255,226,189,0.3) 40%, rgba(255,226,189,0) 74%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile(`korn/${takt % KORN_BILDER}.png`)})`,
          backgroundPosition: `${versatz('x')}px ${versatz('y')}px`,
          mixBlendMode: 'overlay',
          opacity: STIL.korn,
        }}
      />
    </AbsoluteFill>
  );
};
