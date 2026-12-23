import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {BREITE, FARBEN, HOEHE, SAFE, ZEIT} from '../config';
import type {Look, Medium, Szene} from '../typen';
import {ausschnitt, Grading, MediumBild} from './Medium';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Kachel in der Ruheposition (px, Mittelpunkt). Endet oberhalb der Untertitel. */
const KACHEL = {b: 660, h: 880, x: 500, y: 800};

/** Lage der Kachel: fliegt rein, haelt, waechst auf Vollbild. Von Foto UND Label benutzt. */
const useKachel = ({kachel}: Szene, index: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const seite = index % 2 === 0 ? 1 : -1;
  const flug = kachel
    ? spring({frame, fps, config: {damping: 15, stiffness: 150, mass: 0.7}, durationInFrames: kachel.rein + 6})
    : 1;
  const zoom = kachel
    ? interpolate(frame - kachel.rein - kachel.halt, [0, kachel.zoom], [0, 1], {
        ...GEKLEMMT,
        easing: Easing.bezier(0.65, 0, 0.2, 1),
      })
    : 1;
  const b = mix(KACHEL.b, BREITE, zoom);
  const h = mix(KACHEL.h, HOEHE, zoom);
  const x = mix(KACHEL.x, BREITE / 2, zoom) + (1 - flug) * 950 * seite;
  const y = mix(KACHEL.y, HOEHE / 2, zoom) + (1 - flug) * 420;
  const stil: React.CSSProperties = {
    position: 'absolute',
    left: x - b / 2,
    top: y - h / 2,
    width: b,
    height: h,
    transform: `rotate(${mix(2.5 * seite, 0, zoom) + (1 - flug) * 16 * seite}deg)`,
  };
  return {zoom, stil};
};

export const FotoSzene: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const frame = useCurrentFrame();
  const {kachel, wischer} = szene;
  const {zoom, stil} = useKachel(szene, index);
  const ende = szene.dauer + szene.nachlauf;
  const rahmen = mix(7, 0, zoom);
  const schein = 1 - zoom;

  const a = ausschnitt(frame, szene.schnitte, ende);
  // Clips bringen ihre eigene Kamerabewegung mit
  const schub = szene.medium.art === 'bild' ? interpolate(frame, [a.von, a.bis], [1, 1.08], GEKLEMMT) : 1;
  const [x, y, zoom0] = szene.nah ?? [a.x, a.y, a.zoom];
  const bildStil: React.CSSProperties = {
    transform: `scale(${zoom0 * schub})`,
    transformOrigin: `${x}% ${y}%`,
  };

  const foto = (medium: Medium, look: Look) => (
    <Grading look={look}>
      <AbsoluteFill style={bildStil}>
        <MediumBild medium={medium} frames={ende} />
      </AbsoluteFill>
    </Grading>
  );

  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      {/* laufende Szene darunter tritt zurueck */}
      {kachel ? (
        <AbsoluteFill style={{background: FARBEN.tief, opacity: 0.5 * Math.min(1, frame / kachel.rein)}} />
      ) : null}

      <div
        style={{
          ...stil,
          boxShadow: schein
            ? `0 0 ${70 * schein}px rgba(var(--akzent-rgb),${0.42 * schein}), 0 ${44 * schein}px ${90 * schein}px rgba(0,0,0,${0.7 * schein})`
            : undefined,
        }}
      >
        <div style={{position: 'absolute', inset: 0, background: FARBEN.weiss}} />
        <div style={{position: 'absolute', inset: rahmen, overflow: 'hidden'}}>
          {szene.paar && wischer ? (
            <>
              {foto(szene.paar, 'vorher')}
              <Wischer frame={frame - wischer.start} dauer={wischer.dauer} sweep={wischer.sweep}>
                {foto(szene.medium, 'nachher')}
              </Wischer>
            </>
          ) : (
            foto(szene.medium, szene.look)
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Liegt ueber Vignette und Korn, damit das Label immer klar lesbar bleibt. */
export const FotoLabel: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const {zoom, stil} = useKachel(szene, index);
  const frame = useCurrentFrame();
  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <div style={{...stil, opacity: rein}}>
      <EchtLabel art={szene.medium.art} links={mix(20, SAFE.links, zoom)} oben={mix(20, 274, zoom)} />
    </div>
  );
};

/** Nachher-Bild kommt von links, Glanzlinie an der Kante, danach ein Glanz-Sweep. */
const Wischer: React.FC<{frame: number; dauer: number; sweep: number; children: React.ReactNode}> = ({
  frame,
  dauer,
  sweep,
  children,
}) => {
  if (frame < 0) return null;
  const p = interpolate(frame, [0, dauer], [0, 100], {...GEKLEMMT, easing: Easing.bezier(0.6, 0, 0.25, 1)});
  const linie = interpolate(frame, [0, 3, dauer - 2, dauer + 4], [0, 1, 1, 0], GEKLEMMT);
  const glanz = interpolate(frame, [dauer - 2, dauer + sweep], [-60, 160], {
    ...GEKLEMMT,
    easing: Easing.inOut(Easing.quad),
  });

  return (
    <>
      <AbsoluteFill style={{clipPath: `inset(0 ${100 - p}% 0 0)`}}>{children}</AbsoluteFill>

      {glanz > -60 && glanz < 160 ? (
        <AbsoluteFill style={{mixBlendMode: 'screen', overflow: 'hidden'}}>
          <div
            style={{
              position: 'absolute',
              top: '-15%',
              height: '130%',
              width: '42%',
              left: `${glanz}%`,
              transform: 'skewX(-18deg)',
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 35%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0.22) 65%, rgba(255,255,255,0) 100%)',
            }}
          />
        </AbsoluteFill>
      ) : null}

      <div style={{position: 'absolute', top: 0, bottom: 0, left: `${p}%`, opacity: linie}}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: -130,
            width: 260,
            mixBlendMode: 'screen',
            background:
              'linear-gradient(90deg, rgba(var(--akzent-rgb),0) 0%, rgba(var(--akzent-rgb),0.4) 42%, rgba(255,255,255,0.85) 50%, rgba(var(--akzent-rgb),0.4) 58%, rgba(var(--akzent-rgb),0) 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: -3,
            width: 6,
            background: 'color-mix(in srgb, var(--akzent) 8%, white)',
            boxShadow: `0 0 18px 4px ${FARBEN.akzent}, 0 0 60px 10px rgba(var(--akzent-rgb),0.7)`,
          }}
        />
      </div>
    </>
  );
};

export const EchtLabel: React.FC<{art: Medium['art']; links: number; oben: number; groesse?: number}> = ({
  art,
  links,
  oben,
  groesse = 24,
}) => (
  <div
    style={{
      position: 'absolute',
      left: links,
      top: oben,
      padding: `${groesse * 0.32}px ${groesse * 0.55}px`,
      background: FARBEN.akzent,
      color: 'var(--auf-akzent)',
      fontSize: groesse,
      lineHeight: 1,
      fontWeight: 700,
      letterSpacing: groesse * 0.06,
      borderRadius: 4,
      boxShadow: '0 4px 18px rgba(0,0,0,0.45)',
      whiteSpace: 'nowrap',
    }}
  >
    {art === 'clip' ? 'ECHTES VIDEO' : 'ECHTES FOTO'}
  </div>
);
