import {SCHRIFT_MANGA, STIL} from '../config';
import type {Medium} from '../typen';

/**
 * Manga-Panel: weisser Steg (das Papier), dicke schwarze Rahmenlinie, innen das Bild.
 * Fuellt den Elternrahmen; Lage, Groesse und Schatten bestimmt der Aufrufer.
 */
export const PanelRahmen: React.FC<{steg: number; rahmen: number; children: React.ReactNode}> = ({steg, rahmen, children}) => (
  <>
    <div style={{position: 'absolute', inset: 0, background: STIL.papier}} />
    <div style={{position: 'absolute', inset: steg, background: STIL.tinte}} />
    <div style={{position: 'absolute', inset: steg + rahmen, overflow: 'hidden', background: STIL.tinte}}>{children}</div>
  </>
);

/** Harter Comic-Schlagschatten (kein Weichzeichner) plus himmelblauer Schein */
export const panelSchatten = (versatz: number, schein = 0.35) =>
  `${versatz}px ${versatz * 1.15}px 0 rgba(3,5,12,0.9), 0 0 ${versatz * 4}px rgba(92,200,255,${schein})`;

/**
 * Label am Panel: weisser Kasten, schwarzer Rand, Manga-Schrift, leicht gekippt.
 * Ragt links oben ueber die Rahmenlinie hinaus.
 */
export const EchtLabel: React.FC<{art: Medium['art']; links: number; oben: number; groesse?: number}> = ({art, links, oben, groesse = 40}) => (
  <div
    style={{
      position: 'absolute',
      left: links,
      top: oben,
      padding: `${groesse * 0.16}px ${groesse * 0.44}px ${groesse * 0.1}px`,
      background: STIL.papier,
      color: STIL.tinte,
      border: `${Math.max(3, groesse * 0.1)}px solid ${STIL.tinte}`,
      fontFamily: SCHRIFT_MANGA,
      fontSize: groesse,
      lineHeight: 1,
      letterSpacing: groesse * 0.05,
      transform: 'rotate(-3deg)',
      transformOrigin: '0 100%',
      boxShadow: `${groesse * 0.13}px ${groesse * 0.15}px 0 ${STIL.himmelblau}`,
      whiteSpace: 'nowrap',
    }}
  >
    {art === 'clip' ? 'ECHTES VIDEO' : 'ECHTES FOTO'}
  </div>
);
