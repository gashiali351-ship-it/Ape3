import {interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Halbton} from '../anime/Halbton';
import {BREITE, HOEHE, SCHRIFT_MANGA, STIL, ZEIT} from '../config';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
/** Mitte des Schriftzugs */
const MITTE = {x: 540, y: 800};
/** Mittlere Zeichenbreite der Manga-Schrift (Anteil der Schriftgroesse) */
const ZEICHEN = 0.54;

/** Eine Zeile Manga-Schrift: Schlagschatten, weisse Aussenkontur, dicke schwarze Kontur, Fuellung. */
const Zeile: React.FC<{text: string; px: number; y: number; fuellung: string; children?: React.ReactNode}> = ({text, px, y, fuellung, children}) => {
  const schrift = {fontFamily: SCHRIFT_MANGA, fontSize: px, textAnchor: 'middle' as const, letterSpacing: px * 0.02, strokeLinejoin: 'round' as const};
  return (
    <g>
      <text {...schrift} x={px * 0.03} y={y + px * 0.035} fill={STIL.tinte} stroke={STIL.tinte} strokeWidth={px * 0.13}>
        {text}
      </text>
      <text {...schrift} y={y} fill={STIL.papier} stroke={STIL.papier} strokeWidth={px * 0.13}>
        {text}
      </text>
      <text {...schrift} y={y} fill={STIL.tinte} stroke={STIL.tinte} strokeWidth={px * 0.075}>
        {text}
      </text>
      <text {...schrift} y={y} fill={fuellung}>
        {text}
      </text>
      {children}
    </g>
  );
};

/**
 * Zahlen-Moment im Manga-Stil: "6 STUNDEN" -> riesige, schraege 6 mit dicker Kontur und Halbton-Raster,
 * STUNDEN darunter. Schlaegt direkt nach dem Impact-Blitz ein. Text ohne Ziffer: alles in einer Zeile.
 */
export const Zahl: React.FC<{text: string}> = ({text}) => {
  const frame = useCurrentFrame() - ZEIT.zahlVerzoegerung;
  const {fps} = useVideoConfig();
  if (frame < 0) return null;

  const rausAb = ZEIT.zahlRein + ZEIT.zahlHalt;
  if (frame > rausAb + ZEIT.zahlRaus) return null;

  // Einschlag: kommt gross von vorn, federt kurz nach
  const feder = spring({frame, fps, config: {damping: 11, stiffness: 260, mass: 0.6}});
  const raus = interpolate(frame, [rausAb, rausAb + ZEIT.zahlRaus], [0, 1], GEKLEMMT);
  const mass = (2.5 - 1.5 * feder) * (1 + raus * 0.22);
  // Nachzittern auf Zweiern
  const zittern = Math.max(0, 1 - frame / 12) * 7;
  const versatz = (achse: string) => (random(`zahl-${achse}-${Math.floor(frame / 2)}`) * 2 - 1) * zittern;

  // Versalien, aber "m²" bleibt "m²"
  const versal = text.trim().toLocaleUpperCase('de-DE').replace(/M([²³])/g, 'm$1');
  const treffer = versal.match(/^([\d.,:%€+\-–]+)\s*(.*)$/);
  const gross = treffer?.[1] ?? null;
  const klein = treffer ? treffer[2] : versal;
  const grossPx = gross ? Math.min(700, 820 / (gross.length * ZEICHEN)) : 0;
  const kleinPx = Math.min(gross ? 280 : 320, 900 / Math.max(1, klein.length * ZEICHEN));
  // Bangers: Versalhoehe = 0,7 der Schriftgroesse. Beide Zeilen zusammen sitzen mittig.
  const hoehe = grossPx * 0.7 + (gross && klein ? kleinPx * 0.2 : 0) + (klein ? kleinPx * 0.7 : 0);
  const grossY = -hoehe / 2 + grossPx * 0.7;
  const kleinY = hoehe / 2;
  const maske = `zahl-${versal.replace(/[^A-Z0-9]/gi, '')}`;

  return (
    <svg
      viewBox={`0 0 ${BREITE} ${HOEHE}`}
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: Math.min(1, (frame + 1) / 2) * (1 - raus)}}
    >
      <defs>
        <linearGradient id={`${maske}-verlauf`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.1" stopColor={STIL.papier} />
          <stop offset="0.62" stopColor={STIL.himmelblauHell} />
          <stop offset="1" stopColor={STIL.himmelblau} />
        </linearGradient>
        <radialGradient id={`${maske}-grund`}>
          <stop offset="0" stopColor="#040A14" stopOpacity="0.62" />
          <stop offset="0.6" stopColor="#040A14" stopOpacity="0.4" />
          <stop offset="1" stopColor="#040A14" stopOpacity="0" />
        </radialGradient>
        {gross ? (
          <clipPath id={maske}>
            <text fontFamily={SCHRIFT_MANGA} fontSize={grossPx} textAnchor="middle" letterSpacing={grossPx * 0.02} y={grossY}>
              {gross}
            </text>
          </clipPath>
        ) : null}
      </defs>

      <g transform={`translate(${MITTE.x + versatz('x')} ${MITTE.y + versatz('y')}) rotate(-7) scale(${mass}) skewX(-6)`}>
        {/* dunkler Grund + Punktraster: haelt die Schrift auf jedem Bild lesbar */}
        <ellipse rx={560} ry={Math.max(330, hoehe * 0.95)} fill={`url(#${maske}-grund)`} />
        <Halbton x={-520} y={-Math.max(300, hoehe * 0.85)} b={1040} h={Math.max(600, hoehe * 1.7)} raster={26} von={1} bis={0.1} rund farbe={STIL.himmelblau} deckung={0.55} />

        {gross ? (
          <Zeile text={gross} px={grossPx} y={grossY} fuellung={`url(#${maske}-verlauf)`}>
            {/* Halbton in der Ziffer: Punkte wachsen nach unten */}
            <g clipPath={`url(#${maske})`}>
              <Halbton x={-420} y={grossY - grossPx * 0.72} b={840} h={grossPx * 0.76} raster={grossPx * 0.045} von={0} bis={1.15} winkel={90} farbe={STIL.himmelblauTief} deckung={0.8} />
            </g>
          </Zeile>
        ) : null}
        {klein ? <Zeile text={klein} px={kleinPx} y={kleinY} fuellung={STIL.papier} /> : null}
      </g>
    </svg>
  );
};
