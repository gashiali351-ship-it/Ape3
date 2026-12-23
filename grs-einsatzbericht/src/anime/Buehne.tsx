import {AbsoluteFill} from 'remotion';
import {Filmlook} from '../komponenten/Filmlook';
import {Impact, useShake} from './Impact';
import {Schnee} from './Schnee';

/**
 * Die Buehne des ANIME-MODUS: legt fuer JEDES Format (Einsatzbericht, Teaser, alles Kuenftige)
 * dieselben Ebenen in derselben Reihenfolge uebereinander (STYLE.md, Abschnitt 6):
 *
 *   bild -> Schnee -> Filmlook -> drueber (Panel-Label, Zahlen) -> Impact-Blitz -> children (HUD, Untertitel, Outro)
 *
 * Beim Impact wackeln `bild` und `drueber`. Was in `children` liegt, bleibt clean und steht still.
 */
export const Buehne: React.FC<{
  /** Frames, an denen ein Impact sitzt (weisser Blitz + Screen-Shake) */
  impacts: number[];
  /** Schnee ueber dem Bild, 0..1 */
  schnee: number;
  /** Intro, Clips, Foto-Panels */
  bild: React.ReactNode;
  /** Panel-Label und Zahlen: liegen ueber dem Filmlook, damit sie klar bleiben */
  drueber?: React.ReactNode;
  /** HUD, Untertitel, Outro */
  children?: React.ReactNode;
}> = ({impacts, schnee, bild, drueber, children}) => {
  const shake = useShake(impacts);
  return (
    <>
      <AbsoluteFill style={{transform: shake}}>
        {bild}
        {/* Clips haben keine getrennten Ebenen: beide Schneelagen liegen davor, die kleinen Flocken wirken trotzdem fern */}
        <Schnee ebene="hinten" deckung={schnee} />
        <Schnee ebene="vorn" deckung={schnee} />
      </AbsoluteFill>
      <Filmlook />
      <AbsoluteFill style={{transform: shake}}>{drueber}</AbsoluteFill>
      <Impact impacts={impacts} />
      {children}
    </>
  );
};
