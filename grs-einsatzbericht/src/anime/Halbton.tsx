import {useMemo} from 'react';

type Props = {
  /** Flaeche in px, linke obere Ecke bei x/y */
  b: number;
  h: number;
  x?: number;
  y?: number;
  /** Abstand der Punkte */
  raster?: number;
  /** Punktgroesse (Anteil des Rasters) am Anfang und am Ende des Verlaufs */
  von?: number;
  bis?: number;
  /** Richtung des Verlaufs in Grad: 0 = nach rechts, 90 = nach unten */
  winkel?: number;
  /** rund = Punkte nur innerhalb der Ellipse, Verlauf von der Mitte nach aussen */
  rund?: boolean;
  farbe: string;
  deckung?: number;
};

/**
 * Halbton-Punktraster wie im Manga-Druck: versetztes Gitter, die Punkte werden in eine Richtung kleiner.
 * Ein einziger SVG-Pfad – wird pro Groesse nur einmal berechnet.
 */
export const Halbton: React.FC<Props> = ({b, h, x = 0, y = 0, raster = 18, von = 0.9, bis = 0, winkel = 90, rund = false, farbe, deckung = 1}) => {
  const d = useMemo(() => {
    const [dx, dy] = [Math.cos((winkel * Math.PI) / 180), Math.sin((winkel * Math.PI) / 180)];
    const zeile = raster * 0.5;
    let pfad = '';
    for (let j = 0; j * zeile <= h; j++) {
      for (let i = 0; i * raster <= b; i++) {
        const px = i * raster + (j % 2 ? raster / 2 : 0);
        const py = j * zeile;
        const [u, v] = [px / b - 0.5, py / h - 0.5];
        const t = rund ? Math.hypot(u, v) * 2 : u * dx + v * dy + 0.5;
        if (t > 1 || t < 0) continue;
        const r = (raster / 2) * (von + (bis - von) * t) * 0.7;
        if (r < 0.6) continue;
        pfad += `M${(x + px - r).toFixed(1)},${(y + py).toFixed(1)}a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(2 * r).toFixed(1)},0a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(-2 * r).toFixed(1)},0`;
      }
    }
    return pfad;
  }, [b, h, x, y, raster, von, bis, winkel, rund]);
  return <path d={d} fill={farbe} opacity={deckung} />;
};
