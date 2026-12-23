import {AbsoluteFill, Freeze, Img, OffthreadVideo, staticFile} from 'remotion';
import {clipTempo} from '../tempo';
import type {Look, Medium} from '../typen';

const FUELLEN: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', display: 'block'};

/** Bild oder Clip, fuellt immer den Elternrahmen. `frames` = wie lange das Medium gebraucht wird. */
export const MediumBild: React.FC<{medium: Medium; frames: number}> = ({medium, frames}) => {
  if (medium.art === 'bild') {
    return <Img src={staticFile(medium.src)} style={FUELLEN} />;
  }

  // Clip zu kurz? Erst sanft verlangsamen (max. halbes Tempo), dann auf dem letzten Bild stehen bleiben.
  const vorhanden = medium.frames ?? frames;
  const tempo = clipTempo(vorhanden, frames);
  const letztes = Math.max(0, Math.floor(vorhanden / tempo) - 2);
  return (
    <Freeze frame={letztes} active={(f) => f >= letztes}>
      <OffthreadVideo src={staticFile(medium.src)} muted playbackRate={tempo} style={FUELLEN} />
    </Freeze>
  );
};

const FILTER: Record<Look, string> = {
  // Anime-Clips bleiben kraeftig: nur einen Hauch mehr Kontrast und Saettigung
  clip: 'contrast(1.04) saturate(1.06)',
  // bewusst nur leicht: der Dreck soll zu sehen sein und die Aufnahme echt bleiben
  vorher: 'saturate(0.78) brightness(0.9) contrast(1.06)',
  nachher: 'brightness(1.02) saturate(1.14) contrast(1.03)',
};

const TOENUNG: Record<Look, React.CSSProperties> = {
  clip: {display: 'none'},
  vorher: {background: '#1d4a78', mixBlendMode: 'soft-light', opacity: 0.3},
  // Soft-Light hebt die Mitten an, ohne dass weisse Fliesen ausbrennen
  nachher: {background: '#ffd9a6', mixBlendMode: 'soft-light', opacity: 0.4},
};

/** Gemeinsames Grading: Clips kraeftig, Vorher etwas matter und kuehler, Nachher hell/warm/klar. */
export const Grading: React.FC<{look: Look; children: React.ReactNode}> = ({look, children}) => (
  <AbsoluteFill style={{isolation: 'isolate', overflow: 'hidden'}}>
    <AbsoluteFill style={{filter: FILTER[look]}}>{children}</AbsoluteFill>
    <AbsoluteFill style={TOENUNG[look]} />
  </AbsoluteFill>
);

/** Bildausschnitte fuer Zwischenschnitte bei langen Szenen: [Zoom, Fokus x %, Fokus y %] */
const AUSSCHNITTE = [
  [1, 50, 50],
  [1.32, 32, 42],
  [1.12, 58, 60],
  [1.4, 68, 46],
] as const;

export const ausschnitt = (frame: number, schnitte: number[], ende: number) => {
  const nr = schnitte.filter((s) => frame >= s).length;
  const von = nr === 0 ? 0 : schnitte[nr - 1];
  const bis = schnitte[nr] ?? ende;
  const [zoom, x, y] = AUSSCHNITTE[nr % AUSSCHNITTE.length];
  return {von, bis, zoom, x, y};
};
