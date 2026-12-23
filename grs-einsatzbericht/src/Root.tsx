import {Composition} from 'remotion';
import {AKZENT_RESERVE, BREITE, FPS, HOEHE} from './config';
import {Einsatzbericht} from './Einsatzbericht';
import type {VideoDaten} from './typen';

/** Platzhalter – die echten Daten kommen aus build/video.json (npm run vorbereiten). */
const LEER: VideoDaten = {
  gesamtFrames: 180,
  introFrames: 90,
  outroStart: 90,
  datum: '01.01.',
  titel: 'MÜNCHEN',
  akzent: AKZENT_RESERVE,
  kartenZiel: [],
  kollage: [],
  szenen: [],
  untertitel: [],
  audio: {stimme: null, musik: null},
};

export const Root: React.FC = () => (
  <>
    <Composition
      id="Einsatzbericht"
      component={Einsatzbericht}
      width={BREITE}
      height={HOEHE}
      fps={FPS}
      durationInFrames={LEER.gesamtFrames}
      defaultProps={LEER}
      calculateMetadata={({props}) => ({durationInFrames: props.gesamtFrames})}
    />
  </>
);
