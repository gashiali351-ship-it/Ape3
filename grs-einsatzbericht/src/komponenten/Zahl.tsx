import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FARBEN, ZEIT} from '../config';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Extrudierte Tiefe ueber gestapelte Schatten. */
const tiefe = (ebenen: number, schritt: number) =>
  Array.from({length: ebenen}, (_, i) => `${-(i + 1) * schritt * 0.6}px ${(i + 1) * schritt}px 0 color-mix(in srgb, var(--akzent) ${62 - i * 4}%, #020812)`).join(', ');

/** "6 STUNDEN" -> grosse 6 auf Leuchttafel, STUNDEN darunter. Text ohne Ziffer: alles in einer Zeile. */
export const Zahl: React.FC<{text: string}> = ({text}) => {
  const frame = useCurrentFrame() - ZEIT.zahlVerzoegerung;
  const {fps} = useVideoConfig();
  if (frame < 0) return null;

  const rausAb = ZEIT.zahlRein + ZEIT.zahlHalt;
  if (frame > rausAb + ZEIT.zahlRaus) return null;

  // Unterdaempfte Feder = leichter Overshoot
  const pop = spring({frame, fps, config: {damping: 11, stiffness: 190, mass: 0.75}});
  const raus = interpolate(frame, [rausAb, rausAb + ZEIT.zahlRaus], [0, 1], GEKLEMMT);
  // Tafel "springt an": kurzes Flackern wie eine Anzeigetafel
  const licht = interpolate(frame, [3, 5, 7, 9, 11], [0.25, 1, 0.45, 1, 1], GEKLEMMT);

  // Versalien, aber "m²" bleibt "m²"
  const versal = text.trim().toLocaleUpperCase('de-DE').replace(/M([²³])/g, 'm$1');
  const treffer = versal.match(/^([\d.,:%€+\-–]+)\s*(.*)$/);
  const gross = treffer?.[1] ?? null;
  const klein = treffer ? treffer[2] : versal;
  const grossPx = gross ? Math.min(400, 620 / (gross.length * 0.62)) : 0;
  const kleinPx = Math.min(gross ? 104 : 150, 640 / Math.max(1, klein.length * 0.74));

  return (
    <div style={{position: 'absolute', inset: 0, perspective: 1300}}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          // unterhalb der Gesichter, oberhalb der Untertitel
          top: 1010,
          minWidth: 560,
          padding: gross ? '38px 70px 50px' : '64px 60px',
          boxSizing: 'border-box',
          textAlign: 'center',
          borderRadius: 26,
          opacity: Math.min(1, frame / 3) * (1 - raus),
          transform: `translate(-50%, -50%) scale(${0.8 * pop * (1 + raus * 0.12)}) rotateX(7deg) rotateY(${interpolate(frame, [0, rausAb], [-13, -5])}deg)`,
          background: 'linear-gradient(165deg, #16304f 0%, #0a1830 48%, #050d1b 100%)',
          border: '2px solid rgba(var(--akzent-rgb),0.6)',
          boxShadow: [
            'inset 0 2px 0 rgba(255,255,255,0.18)',
            'inset 0 0 90px rgba(var(--akzent-rgb),0.16)',
            '8px 8px 0 #0d2039',
            '14px 15px 0 #081528',
            '40px 60px 110px rgba(0,0,0,0.85)',
            `0 0 ${100 * licht}px rgba(var(--akzent-rgb),0.38)`,
          ].join(', '),
        }}
      >
        {/* Leuchtpunkt-Raster */}
        <div
          style={{
            position: 'absolute',
            inset: 14,
            borderRadius: 16,
            backgroundImage: 'radial-gradient(circle, rgba(var(--akzent-rgb),0.24) 1.7px, transparent 2.2px)',
            backgroundSize: '14px 14px',
            opacity: 0.75 * licht,
          }}
        />
        {gross ? (
          <div
            style={{
              position: 'relative',
              fontSize: grossPx,
              lineHeight: 0.96,
              fontWeight: 800,
              letterSpacing: -grossPx * 0.03,
              opacity: licht,
              textShadow: `${tiefe(9, 1.7)}, -14px 30px 40px rgba(0,0,0,0.75), 0 0 70px rgba(var(--akzent-rgb),0.75)`,
            }}
          >
            {gross}
          </div>
        ) : null}
        {klein ? (
          <div
            style={{
              position: 'relative',
              marginTop: gross ? 16 : 0,
              fontSize: kleinPx,
              lineHeight: 1,
              fontWeight: 800,
              letterSpacing: kleinPx * 0.04,
              whiteSpace: 'nowrap',
              color: gross ? 'color-mix(in srgb, var(--akzent) 82%, white)' : FARBEN.weiss,
              opacity: licht,
              textShadow: '0 5px 0 rgba(6,40,64,0.95), 0 14px 26px rgba(0,0,0,0.7), 0 0 46px rgba(var(--akzent-rgb),0.65)',
            }}
          >
            {klein}
          </div>
        ) : null}
      </div>
    </div>
  );
};
