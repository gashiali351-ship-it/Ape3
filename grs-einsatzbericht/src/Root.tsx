import {Composition} from 'remotion';
import {AKZENT_RESERVE, BREITE, FPS, HOEHE} from './config';
import {Einsatzbericht} from './Einsatzbericht';
import {Spende} from './Spende';
import {Szene3D} from './szenen3d/Szene3D';
import {KURZ, SZENE_SEKUNDEN} from './szenen3d/szenen';
import {Teaser} from './Teaser';
import type {SpendeDaten, TeaserDaten, VideoDaten} from './typen';

/** Platzhalter – die echten Daten kommen aus build/video.json (npm run vorbereiten). */
const LEER: VideoDaten = {
  gesamtFrames: 180,
  introFrames: 90,
  storyAb: 0,
  storyEnde: 90,
  outroStart: 90,
  trailer: null,
  hinweis: null,
  aufruf: null,
  datum: '01.01.',
  titel: 'MÜNCHEN',
  akzent: AKZENT_RESERVE,
  kartenZiel: [],
  kollage: [],
  szenen: [],
  untertitel: [],
  audio: {stimme: null, musik: null},
};

const LEERER_TEASER: TeaserDaten = {
  gesamtFrames: 750, endeAb: 600, links: 'MÜNCHEN', countdown: 'BALD', hook: 'Es ändert sich was.', zieldatum: '01.01.2027', spruch: '', folgen: '',
  kleidung: AKZENT_RESERVE, szenen: [{name: 'teaser-hook', von: 0, dauer: 60, nachlauf: 0, blende: 0, medium: null}], untertitel: [], toene: [], audio: {stimme: null, ambient: null},
};

const LEERE_SPENDE: SpendeDaten = {
  gesamtFrames: 600, endeAb: 540, marke: {kurz: 'GRS', zeile: '', fusszeile: '', logo: 'medien/logo.png'}, ort: 'MÜNCHEN', fern: 'WELTWEIT', hook: {text: 'Bald.', zeiten: [9]}, landung: {text: 'Bald.', zeiten: [340]},
  kleidung: AKZENT_RESERVE, szenen: [{name: 'spende-hook', von: 0, dauer: 60, nachlauf: 0, blende: 0, medium: null}], untertitel: [], toene: [], audio: {stimme: null, musik: null},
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
    <Composition
      id="Teaser"
      component={Teaser}
      width={BREITE}
      height={HOEHE}
      fps={FPS}
      durationInFrames={LEERER_TEASER.gesamtFrames}
      defaultProps={LEERER_TEASER}
      calculateMetadata={({props}) => ({durationInFrames: props.gesamtFrames})}
    />
    <Composition
      id="Spende"
      component={Spende}
      width={BREITE}
      height={HOEHE}
      fps={FPS}
      durationInFrames={LEERE_SPENDE.gesamtFrames}
      defaultProps={LEERE_SPENDE}
      calculateMetadata={({props}) => ({durationInFrames: props.gesamtFrames})}
    />
    <Composition
      id="Szene3D"
      component={Szene3D}
      width={BREITE}
      height={HOEHE}
      fps={FPS}
      durationInFrames={SZENE_SEKUNDEN * FPS}
      defaultProps={{name: 'klingeln', proben: 4}}
      calculateMetadata={({props}) => ({durationInFrames: (KURZ[props.name] ?? SZENE_SEKUNDEN) * FPS})}
    />
  </>
);
