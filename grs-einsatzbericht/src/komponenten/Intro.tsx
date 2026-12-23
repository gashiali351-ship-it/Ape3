import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {EchtLabel, PanelRahmen, panelSchatten} from '../anime/Panel';
import {FARBEN, SAFE, ZEIT} from '../config';
import type {Look, Medium} from '../typen';
import {Grading, MediumBild} from './Medium';
import {Nachtkarte} from './Nachtkarte';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Startframes der drei Kacheln (auch fuer den Klick-Sound benutzt). */
export const KACHEL_START = [22, 32, 43];

const PLAETZE = [
  {x: 268, y: 520, b: 372, h: 486, dreh: -4, vonX: -700, vonY: -200},
  {x: 748, y: 590, b: 344, h: 448, dreh: 3, vonX: 800, vonY: -260},
  {x: 716, y: 1162, b: 330, h: 236, dreh: -2.5, vonX: 760, vonY: 420},
];

export const Intro: React.FC<{
  titel: string;
  ziel: number[];
  kollage: {medium?: Medium; look: Look; titel?: string}[];
  dauer: number;
}> = ({titel, ziel, kollage, dauer}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  // Ausstieg: Kamera stuerzt in die Karte, kurzer Blur
  const raus = interpolate(frame, [dauer - 5, dauer + ZEIT.blurUebergang], [0, 1], {
    ...GEKLEMMT,
    easing: Easing.in(Easing.quad),
  });

  const titelRein = interpolate(frame, [3, 16], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  // Titel inkl. Strich bleibt in der Safe-Zone (800 px breit)
  const schrift = Math.min(124, 740 / (titel.length * 0.72));

  return (
    <AbsoluteFill
      style={{transform: `scale(${1 + raus * 0.35})`, filter: raus > 0.01 ? `blur(${raus * 22}px)` : undefined}}
    >
      <Nachtkarte ziel={ziel} dauer={dauer} />

      {kollage.map(({medium, look, titel: fehlt}, i) => {
        const platz = PLAETZE[i];
        const lokal = frame - KACHEL_START[i];
        if (lokal < 0) return null;
        const flug = spring({frame: lokal, fps, config: {damping: 15, stiffness: 130, mass: 0.7}});
        const schweben = 1 + lokal * 0.0006;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: platz.x - platz.b / 2 + (1 - flug) * platz.vonX,
              top: platz.y - platz.h / 2 + (1 - flug) * platz.vonY,
              width: platz.b,
              height: platz.h,
              transform: `rotate(${platz.dreh + (1 - flug) * platz.dreh * 4}deg) scale(${schweben})`,
              boxShadow: panelSchatten(9, 0.4),
            }}
          >
            {/* Kacheln sind kleine Manga-Panels: gleicher Rahmen wie die grossen */}
            <PanelRahmen steg={4} rahmen={7}>
              {medium ? (
                <Grading look={look}>
                  <MediumBild medium={medium} frames={dauer} />
                </Grading>
              ) : (
                // Datei fehlt: kein Ersatzbild, nur der Hinweis
                <AbsoluteFill
                  style={{
                    background: `repeating-linear-gradient(135deg, ${FARBEN.tief} 0 16px, #0d1f38 16px 32px)`,
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    fontWeight: 800,
                    fontSize: 34,
                    lineHeight: 1.15,
                    padding: 12,
                  }}
                >
                  <div style={{fontSize: 17, letterSpacing: 3, color: '#FFD166', marginBottom: 8}}>PLATZHALTER</div>
                  {fehlt}
                </AbsoluteFill>
              )}
            </PanelRahmen>
            {medium && look !== 'clip' ? <EchtLabel art={medium.art} links={-6} oben={-10} groesse={22} /> : null}
          </div>
        );
      })}

      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: SAFE.rechts,
          right: SAFE.rechts,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: schrift * 0.24,
        }}
      >
        <div
          style={{
            width: 11,
            height: schrift * 0.98 * titelRein,
            background: FARBEN.akzent,
            boxShadow: '0 0 30px rgba(var(--akzent-rgb),0.9)',
          }}
        />
        <div style={{overflow: 'hidden', padding: '30px 20px 30px 0', margin: '-30px -20px -30px 0'}}>
          <div
            style={{
              fontSize: schrift,
              lineHeight: 1,
              fontWeight: 800,
              letterSpacing: 1,
              whiteSpace: 'nowrap',
              opacity: titelRein,
              transform: `translateX(${(1 - titelRein) * -70}px)`,
              textShadow: '0 4px 14px rgba(0,0,0,0.7), 0 10px 50px rgba(0,0,0,0.85)',
            }}
          >
            {titel}
          </div>
        </div>
      </div>

      {/* Pflichtangabe der Kartendaten (Lizenz ODbL) */}
      <div style={{position: 'absolute', left: SAFE.links, top: 1478, fontSize: 18, opacity: 0.75}}>
        Karte: © OpenStreetMap-Mitwirkende
      </div>
    </AbsoluteFill>
  );
};
