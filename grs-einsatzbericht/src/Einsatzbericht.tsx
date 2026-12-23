import {AbsoluteFill, Html5Audio, Sequence, staticFile} from 'remotion';
import {AUDIO, AUFRUF_FRAMES, FARBEN, MONTAGE_FRAMES, SCHRIFT, ZEIT} from './config';
import {AufrufBild, AufrufText, PFEIL_AB, ZEILEN_AB} from './komponenten/Aufruf';
import {Filmlook} from './komponenten/Filmlook';
import {FotoLabel, FotoSzene} from './komponenten/FotoSzene';
import {Hinweis} from './komponenten/Hinweis';
import {Hud} from './komponenten/Hud';
import {Intro, KACHEL_START} from './komponenten/Intro';
import {KiSzene} from './komponenten/KiSzene';
import {Outro} from './komponenten/Outro';
import {SCHNITTE, SPULEN_AB, TAFEL_AB, Trailer, TRAILER_LAENGE} from './komponenten/Trailer';
import {Untertitel} from './komponenten/Untertitel';
import {Zahl} from './komponenten/Zahl';
import './schrift';
import type {VideoDaten} from './typen';

const kanaele = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgb = (hex: string) => kanaele(hex).join(', ');
/** Schrift auf Akzentflaechen: weiss auf dunklem Blau, dunkel auf hellem */
const aufAkzent = (hex: string) => {
  const [r, g, b] = kanaele(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? FARBEN.tief : FARBEN.weiss;
};

export const Einsatzbericht: React.FC<VideoDaten> = (video) => {
  const {storyAb, trailer, audio} = video;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: FARBEN.tief,
        fontFamily: SCHRIFT,
        color: FARBEN.weiss,
        ...({'--akzent': video.akzent, '--akzent-rgb': rgb(video.akzent), '--auf-akzent': aufAkzent(video.akzent)} as React.CSSProperties),
      }}
    >
      <Sequence name="Story" from={storyAb}>
        <Story video={video} />
      </Sequence>
      {trailer ? (
        <Sequence name="Trailer" durationInFrames={TRAILER_LAENGE}>
          <Trailer daten={trailer} />
          {/* auch bei Frame 0: das Video beginnt mit einem Schlag, nicht mit Stille */}
          {SCHNITTE.map((ab) => (
            <Ton key={ab} datei="schlag" ab={ab} laut={AUDIO.schlag} />
          ))}
          <Ton datei="zischen" ab={SCHNITTE[1] - 4} laut={AUDIO.zischen} />
          <Ton datei="hit" ab={MONTAGE_FRAMES} laut={AUDIO.hit * 0.8} bis={SPULEN_AB} />
          <Ton datei="spulen" ab={SPULEN_AB} laut={AUDIO.spulen} />
          <Ton datei="schlag" ab={TAFEL_AB} laut={AUDIO.schlag * 0.7} />
        </Sequence>
      ) : null}
      {audio.musik ? <Html5Audio src={staticFile(audio.musik)} /> : null}
    </AbsoluteFill>
  );
};

/** Alles ab der Karte. Zeiten zaehlen ab hier, der Trailer verschiebt nur den Anfang. */
const Story: React.FC<{video: VideoDaten}> = ({video}) => {
  const {szenen, introFrames, storyEnde, outroStart, audio, aufruf, hinweis} = video;
  const storyFrames = storyEnde - introFrames;
  const outroFrames = video.gesamtFrames - video.storyAb - outroStart;

  return (
    <AbsoluteFill>
      {/* --- Bild --- */}
      <Sequence name="Intro" durationInFrames={introFrames + ZEIT.blurUebergang}>
        <Intro titel={video.titel} ziel={video.kartenZiel} kollage={video.kollage} dauer={introFrames} />
      </Sequence>

      {szenen.map((szene, i) => (
        <Sequence
          key={i}
          name={`${i + 1} ${szene.typ} ${szene.medium.src.split('/').pop()}`}
          from={szene.von}
          durationInFrames={szene.dauer + szene.nachlauf}
        >
          {szene.typ === 'ki' ? <KiSzene szene={szene} /> : <FotoSzene szene={szene} index={i} />}
        </Sequence>
      ))}

      {aufruf ? (
        <Sequence name="Aufruf" from={storyEnde} durationInFrames={AUFRUF_FRAMES + ZEIT.blurUebergang}>
          <AufrufBild daten={aufruf} />
        </Sequence>
      ) : null}

      <Filmlook />

      {/* --- Overlay --- */}
      {szenen.map((szene, i) =>
        szene.typ === 'foto' ? (
          <Sequence key={i} name="Label ECHTES FOTO" from={szene.von} durationInFrames={szene.dauer}>
            <FotoLabel szene={szene} index={i} />
          </Sequence>
        ) : null,
      )}
      {szenen.map((szene, i) =>
        szene.zahl ? (
          <Sequence key={i} name={`Zahl ${szene.zahl}`} from={szene.von} durationInFrames={szene.dauer}>
            <Zahl text={szene.zahl} />
          </Sequence>
        ) : null,
      )}
      {storyFrames > 0 ? (
        <Sequence name="HUD" from={introFrames} durationInFrames={storyFrames + ZEIT.blurUebergang}>
          <Hud video={video} />
        </Sequence>
      ) : null}
      {hinweis ? (
        <Sequence name="Hinweis" from={hinweis.von} durationInFrames={hinweis.dauer}>
          <Hinweis text={hinweis.text} dauer={hinweis.dauer} />
        </Sequence>
      ) : null}
      <Untertitel bloecke={video.untertitel} />
      {aufruf ? (
        <Sequence name="Aufruf Text" from={storyEnde} durationInFrames={AUFRUF_FRAMES + ZEIT.blurUebergang}>
          <AufrufText daten={aufruf} />
          <Ton datei="schlag" ab={18} laut={AUDIO.schlag * 0.8} />
          {aufruf.zeilen.map((_, i) => (
            <Ton key={i} datei="plopp" ab={ZEILEN_AB[i]} laut={AUDIO.plopp} />
          ))}
          <Ton datei="zischen" ab={PFEIL_AB} laut={AUDIO.zischen * 0.6} />
        </Sequence>
      ) : null}

      <Sequence name="Outro" from={outroStart} durationInFrames={outroFrames}>
        <Outro />
      </Sequence>

      {/* --- Ton --- */}
      {audio.stimme ? (
        <Sequence name="Stimme" from={ZEIT.stimmeStart}>
          <Html5Audio src={staticFile(audio.stimme)} />
        </Sequence>
      ) : null}

      {video.kollage.map((_, i) => (
        <Ton key={i} datei="klick" ab={KACHEL_START[i]} laut={AUDIO.klickIntro} />
      ))}
      {szenen.map((szene, i) => (
        <Sequence key={i} from={szene.von} layout="none" name="Sounds">
          {szene.kachel ? <Ton datei="klick" ab={2} laut={AUDIO.klick} /> : null}
          {szene.toene.map((t) => (
            <Ton key={`${t.datei}${t.ab}`} {...t} />
          ))}
          {szene.wischer ? <Ton datei="shine" ab={szene.wischer.start} laut={AUDIO.shine} /> : null}
        </Sequence>
      ))}
      <Ton datei="hit" ab={outroStart} laut={AUDIO.hit} />
    </AbsoluteFill>
  );
};

const Ton: React.FC<{datei: string; ab: number; laut: number; bis?: number}> = ({datei, ab, laut, bis}) => (
  <Sequence from={ab} durationInFrames={bis ? bis - ab : undefined} layout="none" name={`Ton ${datei}`}>
    <Html5Audio src={staticFile(`sfx/${datei}.wav`)} volume={laut} />
  </Sequence>
);
