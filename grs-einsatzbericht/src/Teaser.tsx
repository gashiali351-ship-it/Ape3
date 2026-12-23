import {AbsoluteFill, Easing, Html5Audio, interpolate, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {BREITE, FARBEN, SAFE, SCHRIFT, TEASER} from './config';
import {rgb} from './Einsatzbericht';
import {Pfeil} from './komponenten/Aufruf';
import {Filmlook} from './komponenten/Filmlook';
import {HudRahmen, Ort, SEGMENTE} from './komponenten/Hud';
import {MediumBild} from './komponenten/Medium';
import {Schlagzeile} from './komponenten/Schlagzeile';
import {Funkeln} from './komponenten/Strahlen';
import {Untertitel} from './komponenten/Untertitel';
import './schrift';
import {Szene3D} from './szenen3d/Szene3D';
import type {TeaserDaten, TeaserSzene} from './typen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Ankuendigung: aus GRS wird etwas Neues. Der neue Name kommt hier bewusst nirgends vor. */
export const Teaser: React.FC<TeaserDaten> = (daten) => {
  const {szenen, endeAb, audio} = daten;
  const muetze = szenen.find((s) => s.name === 'teaser-muetze');
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#000',
        fontFamily: SCHRIFT,
        color: FARBEN.weiss,
        ...({'--akzent': TEASER.akzent, '--akzent-rgb': rgb(TEASER.akzent), '--auf-akzent': FARBEN.tief} as React.CSSProperties),
      }}
    >
      <Sequence name="Film" durationInFrames={endeAb}>
        <Wackeln stoesse={[[TEASER.blitz, 1], ...(muetze ? [[muetze.von + TEASER.muetzeAb, 0.45] as [number, number]] : [])]}>
          {szenen.map((s) => (
            <Sequence key={s.name} name={s.name} from={s.von} durationInFrames={Math.min(s.dauer + s.nachlauf, endeAb - s.von)}>
              <Bild szene={s} kleidung={daten.kleidung} />
            </Sequence>
          ))}
        </Wackeln>
        <Filmlook />
        <Sequence name="Hook" durationInFrames={szenen[0].dauer}>
          <Hook text={daten.hook} dauer={szenen[0].dauer} />
        </Sequence>
        <Untertitel bloecke={daten.untertitel} />
        <Hud daten={daten} />
        <Blitz />
      </Sequence>

      <Sequence name="Datum" from={endeAb}>
        <Datum daten={daten} />
      </Sequence>

      {audio.ambient ? <Html5Audio src={staticFile(audio.ambient)} /> : null}
      {audio.stimme ? <Html5Audio src={staticFile(audio.stimme)} /> : null}
      {daten.toene.map((t) => (
        <Klang key={`${t.datei}${t.ab}`} {...t} />
      ))}
    </AbsoluteFill>
  );
};

/** Geraeusch. Mit `bis` blendet es in vier Frames aus, damit der Schnitt in die Stille nicht knackt. */
const Klang: React.FC<TeaserDaten['toene'][number]> = ({datei, ab, laut, bis}) => {
  const dauer = bis === undefined ? undefined : bis - ab;
  return (
    <Sequence from={ab} durationInFrames={dauer} layout="none" name={`Ton ${datei}`}>
      <Html5Audio src={staticFile(`sfx/${datei}.wav`)} volume={(f) => laut * (dauer === undefined ? 1 : interpolate(f, [dauer - 4, dauer], [1, 0], GEKLEMMT))} />
    </Sequence>
  );
};

const Bild: React.FC<{szene: TeaserSzene; kleidung: string}> = ({szene, kleidung}) => {
  const frame = useCurrentFrame();
  const rein = szene.blende ? interpolate(frame, [0, szene.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <AbsoluteFill style={{opacity: rein}}>
      {szene.medium ? <MediumBild medium={szene.medium} frames={szene.dauer + szene.nachlauf} /> : <Szene3D name={szene.name} akzent={kleidung} proben={8} />}
    </AbsoluteFill>
  );
};

/** Screen-Shake: springt am staerksten im ersten Bild und klingt in einer halben Sekunde aus */
const Wackeln: React.FC<{stoesse: [ab: number, staerke: number][]; children: React.ReactNode}> = ({stoesse, children}) => {
  const frame = useCurrentFrame();
  let [x, y, w, zoom] = [0, 0, 0, 1];
  for (const [ab, staerke] of stoesse) {
    const f = frame - ab;
    if (f < 0 || f > 16) continue;
    const kraft = staerke * Math.exp(-f / 4.2);
    const z = (achse: string) => (random(`${achse}${ab}-${f}`) * 2 - 1) * kraft;
    x += z('x') * 46;
    y += z('y') * 58;
    w += z('w') * 1.5;
    // so weit hinein, dass beim Wackeln nie ein Rand zu sehen ist
    zoom += 0.12 * kraft;
  }
  return <AbsoluteFill style={{transform: `translate(${x}px, ${y}px) rotate(${w}deg) scale(${zoom})`}}>{children}</AbsoluteFill>;
};

const Blitz: React.FC = () => {
  const f = useCurrentFrame() - TEASER.blitz;
  if (f < 0 || f > 9) return null;
  return <AbsoluteFill style={{background: '#fff', opacity: f === 0 ? 0.96 : 0.62 * Math.exp(-(f - 1) / 2.4)}} />;
};

const Hook: React.FC<{text: string; dauer: number}> = ({text, dauer}) => {
  const raus = interpolate(useCurrentFrame(), [dauer - 5, dauer], [1, 0], GEKLEMMT);
  return (
    <AbsoluteFill style={{opacity: raus}}>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(4,10,20,0) 48%, rgba(4,10,20,0.72) 66%, rgba(4,10,20,0.86) 100%)', opacity: interpolate(useCurrentFrame(), [TEASER.blitz, TEASER.blitz + 6], [0, 1], GEKLEMMT)}} />
      <Schlagzeile text={text} y={1196} zeilen={2} takt={2} groesse={142} ab={TEASER.blitz} />
    </AbsoluteFill>
  );
};

const Hud: React.FC<{daten: TeaserDaten}> = ({daten}) => {
  const frame = useCurrentFrame();
  return (
    <HudRahmen links={daten.links} fortschritt={(frame / daten.endeAb) * SEGMENTE} sichtbar={interpolate(frame, [0, 8], [0, 1], GEKLEMMT)}>
      <Ort name={daten.countdown} y={0} deckkraft={1} />
    </HudRahmen>
  );
};

/** Hoehe des Datums: Mitte der sichtbaren Flaeche, der Pfeil zum Folgen-Knopf bleibt frei */
const MITTE = 790;

/** Schwarz, Stille, dann tippt sich das Datum. Darunter der Spruch, ganz unten die Bitte zu folgen. */
const Datum: React.FC<{daten: TeaserDaten}> = ({daten}) => {
  const frame = useCurrentFrame();
  const {tippenAb, tippTakt} = TEASER;
  const zeichen = [...daten.zieldatum];
  const getippt = Math.max(0, Math.min(zeichen.length, Math.floor((frame - tippenAb) / tippTakt) + 1));
  const fertig = tippenAb + zeichen.length * tippTakt;
  const cursor = frame >= tippenAb - 8 && (frame < fertig + 4 || Math.floor((frame - fertig) / 11) % 2 === 1) && frame < fertig + 46;
  const spruch = interpolate(frame, [fertig + 10, fertig + 24], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.quad)});
  const folgen = interpolate(frame, [fertig + 26, fertig + 38], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  const glut = interpolate(frame, [fertig, fertig + 30], [0, 1], GEKLEMMT);
  const funkel = Math.sin(interpolate(frame, [fertig + 14, fertig + 34], [0, Math.PI], GEKLEMMT));
  // gleiche Ziffernbreite, damit beim Tippen nichts springt
  const px = 142;

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{opacity: glut, background: 'radial-gradient(ellipse 80% 26% at 50% 41%, rgba(var(--akzent-rgb),0.13) 0%, rgba(11,26,46,0.10) 55%, rgba(0,0,0,0) 100%)'}} />
      <div style={{position: 'absolute', top: MITTE - px * 0.62, left: 0, width: BREITE, textAlign: 'center', fontSize: px, lineHeight: 1.2, fontWeight: 800, letterSpacing: -2, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', textShadow: '0 0 60px rgba(var(--akzent-rgb),0.35)'}}>
        {zeichen.map((z, i) => (
          <span key={i} style={{position: 'relative', opacity: i < getippt ? 1 : 0}}>
            {z}
          </span>
        ))}
        {cursor ? <Cursor px={px} zeichen={zeichen} getippt={getippt} /> : null}
      </div>
      <div style={{position: 'absolute', top: MITTE + 96, left: 0, width: BREITE, textAlign: 'center', fontSize: 50, fontWeight: 500, letterSpacing: 3, color: FARBEN.akzent, opacity: spruch, transform: `translateY(${(1 - spruch) * 14}px)`}}>
        {daten.spruch}
      </div>
      {funkel > 0.01 ? <Funkeln sterne={[[742, MITTE + 104, 46 * funkel]]} /> : null}
      <div style={{position: 'absolute', top: 1428, left: SAFE.links, width: 790, textAlign: 'center', fontSize: 47, fontWeight: 700, letterSpacing: -0.4, whiteSpace: 'nowrap', opacity: folgen, transform: `translateY(${(1 - folgen) * 26}px)`}}>
        {daten.folgen}
      </div>
      <Pfeil frame={frame - (fertig + 34)} zart />
    </AbsoluteFill>
  );
};

/** Schreibmarke direkt hinter dem letzten getippten Zeichen: unsichtbarer Text davor haelt sie an der Stelle */
const Cursor: React.FC<{px: number; zeichen: string[]; getippt: number}> = ({px, zeichen, getippt}) => (
  <span aria-hidden style={{position: 'absolute', left: 0, width: BREITE, top: 0}}>
    {zeichen.map((z, i) => (
      <span key={i} style={{position: 'relative', color: 'transparent', textShadow: 'none'}}>
        {i === Math.min(getippt, zeichen.length - 1) ? <span style={{position: 'absolute', [getippt === zeichen.length ? 'right' : 'left']: getippt === zeichen.length ? -18 : 2, top: px * 0.14, width: 9, height: px * 0.78, background: FARBEN.akzent, boxShadow: '0 0 24px rgba(var(--akzent-rgb),0.8)'}} /> : null}
        {z}
      </span>
    ))}
  </span>
);
