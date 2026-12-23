import {AbsoluteFill, Easing, Html5Audio, interpolate, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {FARBEN, SCHRIFT, SPENDE, ZEIT} from './config';
import {rgb} from './Einsatzbericht';
import {Bild, Blitz, Klang, Wackeln} from './komponenten/Film';
import {Filmlook} from './komponenten/Filmlook';
import {HudRahmen, Ort, SEGMENTE} from './komponenten/Hud';
import {Outro} from './komponenten/Outro';
import {Schlagzeile} from './komponenten/Schlagzeile';
import {Untertitel} from './komponenten/Untertitel';
import './schrift';
import type {SpendeDaten} from './typen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** In diesen Szenen haengt Ton am Bild: nie verlangsamen */
const FEST = ['spende-hook', 'spende-stadt', 'spende-fenster'];

/** "Jeder Auftrag hilft doppelt": aus der sauberen Spuele steigt ein Licht, eines bleibt in Muenchen, eines fliegt weit weg. */
export const Spende: React.FC<SpendeDaten> = (daten) => {
  const {szenen, endeAb, audio, marke} = daten;
  const ab = (name: string) => szenen.find((s) => s.name === name)?.von ?? 0;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#000',
        fontFamily: SCHRIFT,
        color: FARBEN.weiss,
        ...({'--akzent': SPENDE.akzent, '--akzent-rgb': rgb(SPENDE.akzent), '--auf-akzent': FARBEN.tief} as React.CSSProperties),
      }}
    >
      <Sequence name="Film" durationInFrames={endeAb + ZEIT.blurUebergang}>
        <Wackeln stoesse={[[SPENDE.blitz, 0.7]]}>
          {szenen.map((s) => (
            <Sequence key={s.name} name={s.name} from={s.von} durationInFrames={s.dauer + s.nachlauf}>
              <Bild szene={s} kleidung={daten.kleidung} fest={FEST.includes(s.name)} logo={marke.logo} />
            </Sequence>
          ))}
        </Wackeln>
        <Filmlook />
        <GrosserText {...daten.hook} von={0} bis={szenen[0].dauer} />
        <GrosserText {...daten.landung} von={ab('spende-fenster')} bis={ab('spende-abschluss')} />
        <Untergrund bloecke={daten.untertitel} />
        <Untertitel bloecke={daten.untertitel} />
        <Hud daten={daten} wechsel={[ab('spende-kind'), ab('spende-abschluss')]} />
        <Blitz ab={SPENDE.blitz} />
      </Sequence>

      <Sequence name="Outro" from={endeAb}>
        <Outro logo={marke.logo} zeile={marke.zeile} fusszeile={marke.fusszeile} />
      </Sequence>

      {audio.musik ? <Html5Audio src={staticFile(audio.musik)} /> : null}
      {audio.stimme ? <Html5Audio src={staticFile(audio.stimme)} /> : null}
      {daten.toene.map((t) => (
        <Klang key={`${t.datei}${t.ab}`} {...t} />
      ))}
    </AbsoluteFill>
  );
};

/** Grosser Text unten, dahinter wird das Bild weich dunkler. `von`/`bis` = Szenen, ueber denen er steht. */
const GrosserText: React.FC<{text: string; zeiten: number[]; von: number; bis: number}> = ({text, zeiten, von, bis}) => {
  const frame = useCurrentFrame();
  if (frame < von || frame >= bis) return null;
  const da = interpolate(frame, [zeiten[0], zeiten[0] + 8], [0, 1], GEKLEMMT);
  return (
    <AbsoluteFill style={{opacity: interpolate(frame, [bis - 6, bis], [1, 0], GEKLEMMT)}}>
      <AbsoluteFill style={{opacity: da, background: 'linear-gradient(180deg, rgba(4,10,20,0) 52%, rgba(4,10,20,0.62) 68%, rgba(4,10,20,0.84) 100%)'}} />
      <Schlagzeile text={text} y={1256} zeilen={2} takt={2} groesse={120} zeiten={zeiten} />
    </AbsoluteFill>
  );
};

/** Weicher Schatten hinter den Untertiteln, damit sie auch auf heller Fensterbank lesbar sind */
const Untergrund: React.FC<{bloecke: SpendeDaten['untertitel']}> = ({bloecke}) => {
  const frame = useCurrentFrame();
  const deckung = Math.max(0, ...bloecke.map((b) => interpolate(frame, [b.von, b.von + 10, b.bis - 4, b.bis], [0, 1, 1, 0], GEKLEMMT)));
  return <AbsoluteFill style={{opacity: deckung, background: 'radial-gradient(ellipse 520px 170px at 50% 70%, rgba(4,10,20,0.62) 0%, rgba(4,10,20,0.4) 45%, rgba(4,10,20,0) 100%)'}} />;
};

const WECHSEL = 14;
/** Rechts steht der Ort. Nur beim Kind in der Ferne wechselt er, danach kommt er zurueck. */
const Hud: React.FC<{daten: SpendeDaten; wechsel: [number, number]}> = ({daten, wechsel: [hin, zurueck]}) => {
  const frame = useCurrentFrame();
  const dreh = {...GEKLEMMT, easing: Easing.inOut(Easing.cubic)};
  const p = interpolate(frame, [hin, hin + WECHSEL], [0, 1], dreh) - interpolate(frame, [zurueck, zurueck + WECHSEL], [0, 1], dreh);
  const sichtbar = interpolate(frame, [0, 8], [0, 1], GEKLEMMT) * interpolate(frame, [daten.endeAb, daten.endeAb + ZEIT.blurUebergang], [1, 0], GEKLEMMT);
  return (
    <HudRahmen links={daten.marke.kurz} fortschritt={(frame / daten.endeAb) * SEGMENTE} sichtbar={sichtbar}>
      {p < 1 ? <Ort name={daten.ort} y={-p * 48} deckkraft={1 - p} /> : null}
      {p > 0 ? <Ort name={daten.fern} y={(1 - p) * 48} deckkraft={p} /> : null}
    </HudRahmen>
  );
};
