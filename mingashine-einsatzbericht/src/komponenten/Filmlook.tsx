import {AbsoluteFill, random, staticFile, useCurrentFrame} from 'remotion';

const KORN_BILDER = 8;

/** Vignette + Filmkorn. Liegt ueber KI-Szenen UND echten Fotos – das haelt den Look zusammen. */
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
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile(`korn/${takt % KORN_BILDER}.png`)})`,
          backgroundPosition: `${versatz('x')}px ${versatz('y')}px`,
          mixBlendMode: 'overlay',
          opacity: 0.2,
        }}
      />
    </AbsoluteFill>
  );
};
