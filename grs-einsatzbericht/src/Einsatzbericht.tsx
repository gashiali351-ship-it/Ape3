import {AbsoluteFill, Html5Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Buehne} from './anime/Buehne';
import {ClipSzene} from './anime/ClipSzene';
import {impactFrames} from './anime/Impact';
import {AUDIO, FARBEN, SCHRIFT, ZEIT} from './config';
import {FotoLabel, FotoSzene} from './komponenten/FotoSzene';
import {Hud} from './komponenten/Hud';
import {Intro, KACHEL_START} from './komponenten/Intro';
import {Outro} from './komponenten/Outro';
import {Untertitel} from './komponenten/Untertitel';
import {Zahl} from './komponenten/Zahl';
import './schrift';
import type {VideoDaten} from './typen';

const kanaele = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgb = (hex: string) => kanaele(hex).join(', ');
/** Schrift auf Akzentflaechen: weiss auf dunklem Blau, dunkel auf hellem */
const aufAkzent = (hex: string) => {
  const [r, g, b] = kanaele(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? FARBEN.tief : FARBEN.weiss;
};

/** Schnee: im Intro und ueber Clips mit Schnee. Ueber echten Fotos, Platzhaltern und dem Outro ist er weg. */
const schneeDeckung = ({szenen, introFrames, outroStart}: VideoDaten, frame: number) => {
  const schneit = (f: number) => {
    if (f < introFrames) return 1;
    if (f >= outroStart) return 0;
    const szene = szenen.findLast((s) => f >= s.von);
    return szene?.typ === 'clip' && szene.schnee && szene.medium ? 1 : 0;
  };
  // weich ein- und ausblenden: Mittel ueber 17 Frames
  let summe = 0;
  for (let d = -8; d <= 8; d++) summe += schneit(frame + d);
  return summe / 17;
};

/**
 * Der Einsatzbericht im ANIME-MODUS (Regeln: STYLE.md): jede Szene ein eigener Clip, Schnitt auf dem Satzanfang.
 * Die Reihenfolge der Ebenen gibt die Buehne vor – wie bei jedem anderen Format.
 */
export const Einsatzbericht: React.FC<VideoDaten> = (video) => {
  const {szenen, introFrames, outroStart, gesamtFrames, audio} = video;
  const storyFrames = outroStart - introFrames;
  const frame = useCurrentFrame();
  const impacts = impactFrames(video);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: FARBEN.tief,
        fontFamily: SCHRIFT,
        color: FARBEN.weiss,
        ...({'--akzent': video.akzent, '--akzent-rgb': rgb(video.akzent), '--auf-akzent': aufAkzent(video.akzent)} as React.CSSProperties),
      }}
    >
      <Buehne
        impacts={impacts}
        schnee={schneeDeckung(video, frame)}
        bild={
          <>
            <Sequence name="Intro" durationInFrames={introFrames + ZEIT.blurUebergang}>
              <Intro titel={video.titel} ziel={video.kartenZiel} kollage={video.kollage} dauer={introFrames} />
            </Sequence>
            {szenen.map((szene, i) => (
              <Sequence
                key={i}
                name={`${i + 1} ${szene.typ} ${szene.medium?.src.split('/').pop() ?? szene.platzhalter?.titel}`}
                from={szene.von}
                durationInFrames={szene.dauer + szene.nachlauf}
              >
                {szene.typ === 'clip' ? <ClipSzene szene={szene} index={i} /> : <FotoSzene szene={szene} index={i} />}
              </Sequence>
            ))}
          </>
        }
        drueber={
          <>
            {szenen.map((szene, i) =>
              // das Label ist ein Versprechen: es steht nur auf einer echten Aufnahme, nie auf einem Platzhalter
              szene.typ === 'foto' && szene.medium && !szene.platzhalter ? (
                <Sequence key={i} name="Label ECHTES FOTO" from={szene.von} durationInFrames={szene.dauer}>
                  <FotoLabel szene={szene} index={i} />
                </Sequence>
              ) : null,
            )}
            {szenen.map((szene, i) =>
              szene.zahl ? (
                <Sequence key={i} name={`Zahl ${szene.zahl}`} from={szene.von + szene.zahlAb} durationInFrames={szene.dauer - szene.zahlAb}>
                  <Zahl text={szene.zahl} />
                </Sequence>
              ) : null,
            )}
          </>
        }
      >
        {/* clean: HUD und Untertitel wackeln nie mit */}
        {storyFrames > 0 ? (
          <Sequence name="HUD" from={introFrames} durationInFrames={storyFrames + ZEIT.blurUebergang}>
            <Hud video={video} />
          </Sequence>
        ) : null}
        <Untertitel bloecke={video.untertitel} />
        <Sequence name="Outro" from={outroStart} durationInFrames={gesamtFrames - outroStart}>
          <Outro />
        </Sequence>
      </Buehne>

      {/* --- Ton --- */}
      {audio.stimme ? (
        <Sequence name="Stimme" from={ZEIT.stimmeStart}>
          <Html5Audio src={staticFile(audio.stimme)} />
        </Sequence>
      ) : null}
      {audio.musik ? <Html5Audio src={staticFile(audio.musik)} /> : null}

      {video.kollage.map((_, i) => (
        <Ton key={i} datei="klick" ab={KACHEL_START[i]} laut={AUDIO.klickIntro} />
      ))}
      {szenen.map((szene, i) => (
        <Sequence key={i} from={szene.von} layout="none" name="Sounds">
          {szene.kachel ? <Ton datei="klick" ab={2} laut={AUDIO.klick} /> : null}
          {szene.wischer ? <Ton datei="shine" ab={szene.wischer.start} laut={AUDIO.shine} /> : null}
        </Sequence>
      ))}
      {impacts.map((ab) => (
        <Ton key={ab} datei="hit" ab={ab} laut={AUDIO.impact} />
      ))}
      <Ton datei="hit" ab={outroStart} laut={AUDIO.hit} />
    </AbsoluteFill>
  );
};

const Ton: React.FC<{datei: string; ab: number; laut: number}> = ({datei, ab, laut}) => (
  <Sequence from={ab} layout="none" name={`Ton ${datei}`}>
    <Html5Audio src={staticFile(`sfx/${datei}.wav`)} volume={laut} />
  </Sequence>
);
