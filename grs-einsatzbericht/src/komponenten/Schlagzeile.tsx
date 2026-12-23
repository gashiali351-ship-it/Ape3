import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {BREITE, FARBEN, SAFE} from '../config';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const PLATZ = BREITE - SAFE.links - SAFE.rechts;
/** mittlere Breite einer Versalie in Inter 800, bezogen auf die Schriftgroesse */
const VERSALBREITE = 0.7;

/** Verteilt die Woerter auf hoechstens `max` moeglichst gleich lange Zeilen. */
const umbrich = (woerter: string[], max: number) => {
  for (let breite = Math.max(...woerter.map((w) => w.length)); ; breite++) {
    const zeilen: string[][] = [[]];
    for (const w of woerter) {
      const letzte = zeilen[zeilen.length - 1];
      if (letzte.length && [...letzte, w].join(' ').length > breite) zeilen.push([w]);
      else letzte.push(w);
    }
    if (zeilen.length <= max) return zeilen;
  }
};

/**
 * Grosser Text, Wort fuer Wort ins Bild geschlagen. Bleibt in der Safe-Zone und waehlt die Groesse selbst.
 * `zeiten` = Startframe je Wort (statt `takt`), wenn eine Stimme den Text spricht.
 * `y` = Oberkante, `takt` = Frames zwischen zwei Woertern, `betont` = so viele letzte Woerter in Akzentfarbe.
 */
export const Schlagzeile: React.FC<{text: string; y: number; zeilen: number; takt: number; groesse: number; ab?: number; betont?: number; zeiten?: number[] | null}> = ({
  text,
  y,
  zeilen: maxZeilen,
  takt,
  groesse,
  ab = 0,
  betont = 1,
  zeiten,
}) => {
  const frame = useCurrentFrame() - ab;
  const woerter = text.toLocaleUpperCase('de-DE').split(/\s+/);
  const zeilen = umbrich(woerter, maxZeilen);
  const px = Math.min(groesse, PLATZ / (Math.max(...zeilen.map((z) => z.join(' ').length)) * VERSALBREITE));
  let nr = 0;

  return (
    <div style={{position: 'absolute', top: y, left: SAFE.links, width: PLATZ, textAlign: 'center', fontSize: px, lineHeight: 1.06, fontWeight: 800, letterSpacing: -px * 0.012}}>
      {zeilen.map((zeile, z) => (
        <div key={z} style={{whiteSpace: 'nowrap'}}>
          {zeile.map((wort, w) => {
            const i = nr++;
            const start = zeiten?.[i] ?? i * takt;
            const p = interpolate(frame - start, [0, 4], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
            const farbe = i >= woerter.length - betont ? 'color-mix(in srgb, var(--akzent) 88%, white)' : FARBEN.weiss;
            return (
              <span
                key={w}
                style={{
                  display: 'inline-block',
                  marginLeft: w ? px * 0.24 : 0,
                  opacity: frame >= start ? 0.35 + 0.65 * p : 0,
                  transform: `scale(${1.28 - 0.28 * p})`,
                  color: farbe,
                  WebkitTextStroke: `${px * 0.13}px ${FARBEN.tief}`,
                  paintOrder: 'stroke fill',
                  filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.55))',
                }}
              >
                {wort}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};
