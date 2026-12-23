import {AbsoluteFill, Easing, Html5Audio, interpolate, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {BREITE, FARBEN, HOEHE, SAFE, SCHRIFT, TEASER} from './config';
import {rgb} from './Einsatzbericht';
import {Pfeil} from './komponenten/Aufruf';
import {Filmlook} from './komponenten/Filmlook';
import {HudRahmen, Ort, SEGMENTE} from './komponenten/Hud';
import {MediumBild} from './komponenten/Medium';
import {Schlagzeile} from './komponenten/Schlagzeile';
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
      <Sequence name="Film" durationInFrames={endeAb + TEASER.uebergang}>
       <Ausklang ab={endeAb}>
        <Wackeln stoesse={[[TEASER.blitz, 1], ...(muetze ? [[muetze.von + TEASER.muetzeAb, 0.45] as [number, number]] : [])]}>
          {szenen.map((s) => (
            <Sequence key={s.name} name={s.name} from={s.von} durationInFrames={s.dauer + s.nachlauf}>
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
       </Ausklang>
      </Sequence>

      <Sequence name="Datum" from={endeAb - VORLAUF}>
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

/** Kein Schnitt auf Schwarz: Der Stern loest sich und nimmt das Licht mit, von der Turmspitze aus wird es nach unten dunkel */
const Ausklang: React.FC<{ab: number; children: React.ReactNode}> = ({ab, children}) => {
  const p = interpolate(useCurrentFrame() - ab, [-1, TEASER.uebergang - 1], [0, 1], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  if (p === 0) return children;
  const {x, y} = TEASER.spitze;
  const r = 90 + 3300 * p;
  const maske = `radial-gradient(circle ${r}px at ${x}px ${y}px, transparent 0%, transparent ${30 * Math.min(1, p * 12)}%, rgba(0,0,0,0.35) 62%, #000 100%)`;
  return (
    <AbsoluteFill style={{opacity: 1 - 0.75 * p ** 2, transform: `scale(${1 + 0.07 * p})`, transformOrigin: `${x}px ${y}px`, maskImage: maske, WebkitMaskImage: maske}}>
      {children}
    </AbsoluteFill>
  );
};

/** In diesen Szenen haengt Ton am Bild: nie verlangsamen, lieber auf dem letzten Bild stehen bleiben */
const FEST = ['teaser-muetze', 'teaser-turm'];

const Bild: React.FC<{szene: TeaserSzene; kleidung: string}> = ({szene, kleidung}) => {
  const frame = useCurrentFrame();
  const rein = szene.blende ? interpolate(frame, [0, szene.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <AbsoluteFill style={{opacity: rein}}>
      {szene.medium ? <MediumBild medium={szene.medium} frames={Math.min(szene.dauer + szene.nachlauf, FEST.includes(szene.name) ? (szene.medium.frames ?? Infinity) : Infinity)} /> : <Szene3D name={szene.name} akzent={kleidung} proben={8} />}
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
/** So viele Frames vor dem Ausblenden uebernimmt der gezeichnete Stern den Stern im Turmbild */
const VORLAUF = 10;
/** Schriftgroesse des Datums und die Zeichenbreiten dazu (Ziffern gleich breit, Punkt schmal) */
const PX = 142;
const breite = (z: string) => (z === '.' ? 35 : 90);

type Punkt = {x: number; y: number; r: number};
/** Weg des Sterns: Turmspitze -> Anfang der Zeile -> schreibt das Datum -> setzt sich neben den Spruch */
const sternweg = (zeichen: string[]) => {
  const {tippenAb, tippTakt, spitze} = TEASER;
  const ganz = zeichen.reduce((a, z) => a + breite(z), 0);
  const links = (BREITE - ganz) / 2;
  const kante = zeichen.map((_, i) => links + zeichen.slice(0, i).reduce((a, z) => a + breite(z), 0));
  const fertig = tippenAb + zeichen.length * tippTakt;
  const an = (f: number): Punkt => {
    if (f <= tippenAb) {
      // erst kurz aufblitzen, dann im Bogen hinunter
      const p = interpolate(f, [3, tippenAb], [0, 1], {...GEKLEMMT, easing: Easing.inOut(Easing.cubic)});
      const puls = Math.sin(interpolate(f, [-5, 9], [0, Math.PI], GEKLEMMT));
      const q = 1 - p;
      const [bx, by] = [links - 70, spitze.y + 150];
      return {x: q * q * spitze.x + 2 * q * p * bx + p * p * (links - 4), y: q * q * spitze.y + 2 * q * p * by + p * p * MITTE, r: 145 + 45 * puls - 87 * p};
    }
    if (f <= fertig) {
      const i = Math.min(zeichen.length - 1, Math.floor((f - tippenAb) / tippTakt));
      return {x: kante[i] + breite(zeichen[i]) * ((f - tippenAb) / tippTakt - i) - 4, y: MITTE, r: 58};
    }
    const p = interpolate(f, [fertig, fertig + 15], [0, 1], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
    const q = 1 - p;
    const blitz = Math.sin(interpolate(f, [fertig + 11, fertig + 27], [0, Math.PI], GEKLEMMT));
    const weg = interpolate(f, [fertig + 24, fertig + 44], [1, 0], GEKLEMMT);
    return {x: q * q * (links + ganz - 4) + 2 * q * p * (links + ganz + 75) + p * p * 742, y: q * q * MITTE + 2 * q * p * (MITTE + 50) + p * p * (MITTE + 104), r: (58 - 28 * p + 24 * blitz) * weg};
  };
  return {an, fertig};
};

/** Der Turm verlischt, sein Stern gleitet herunter und schreibt das Datum. Darunter der Spruch, ganz unten die Bitte zu folgen. */
const Datum: React.FC<{daten: TeaserDaten}> = ({daten}) => {
  const frame = useCurrentFrame() - VORLAUF;
  const {tippenAb, tippTakt} = TEASER;
  const zeichen = [...daten.zieldatum];
  const {an, fertig} = sternweg(zeichen);
  const spruch = interpolate(frame, [fertig + 12, fertig + 26], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.quad)});
  const folgen = interpolate(frame, [fertig + 26, fertig + 38], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  const glut = interpolate(frame, [tippenAb, fertig + 20], [0, 1], GEKLEMMT);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{opacity: glut, background: 'radial-gradient(ellipse 80% 26% at 50% 41%, rgba(var(--akzent-rgb),0.13) 0%, rgba(11,26,46,0.10) 55%, rgba(0,0,0,0) 100%)'}} />
      <div style={{position: 'absolute', top: MITTE - PX * 0.62, left: 0, width: BREITE, display: 'flex', justifyContent: 'center', fontSize: PX, lineHeight: 1.2, fontWeight: 800, fontVariantNumeric: 'tabular-nums'}}>
        {zeichen.map((z, i) => {
          // jedes Zeichen glueht auf, sobald der Stern darueber ist, und kuehlt zu Weiss ab
          const alter = frame - tippenAb - (i + 0.55) * tippTakt;
          const heiss = interpolate(alter, [0, 14], [1, 0], GEKLEMMT);
          return (
            <span
              key={i}
              style={{
                width: breite(z), textAlign: 'center', opacity: interpolate(alter, [-1, 1.5], [0, 1], GEKLEMMT),
                color: `color-mix(in srgb, var(--akzent) ${heiss * 75}%, #fff)`,
                textShadow: `0 0 ${60 - 24 * heiss}px rgba(var(--akzent-rgb),${0.35 + 0.6 * heiss})`,
              }}
            >
              {z}
            </span>
          );
        })}
      </div>
      <div style={{position: 'absolute', top: MITTE + 96, left: 0, width: BREITE, textAlign: 'center', fontSize: 50, fontWeight: 500, letterSpacing: 3, color: FARBEN.akzent, opacity: spruch, transform: `translateY(${(1 - spruch) * 14}px)`}}>
        {daten.spruch}
      </div>
      <Schweif frame={frame} an={an} bis={fertig + 15} />
      <Stern {...an(frame)} deckkraft={interpolate(frame, [-VORLAUF, -2], [0, 1], GEKLEMMT)} klein={interpolate(frame, [0, tippenAb], [1, 0.6], GEKLEMMT)} />
      <div style={{position: 'absolute', top: 1428, left: SAFE.links, width: 790, textAlign: 'center', fontSize: 47, fontWeight: 700, letterSpacing: -0.4, whiteSpace: 'nowrap', opacity: folgen, transform: `translateY(${(1 - folgen) * 26}px)`}}>
        {daten.folgen}
      </div>
      <Pfeil frame={frame - (fertig + 34)} zart />
    </AbsoluteFill>
  );
};

/** Vierzackiger Stern, gleiche Form wie der Stern an der Turmspitze (siehe `sternTextur` in olympia.ts) */
const ZACKEN = Array.from({length: 160}, (_, i) => {
  const w = (i / 160) * Math.PI * 2;
  return [Math.cos(w), Math.sin(w)].map((v) => (Math.sign(v) * Math.abs(v) ** 6.5).toFixed(4)).join(',');
}).join(' ');
const Stern: React.FC<Punkt & {deckkraft: number; klein: number}> = ({x, y, r, deckkraft, klein}) =>
  r < 1 || deckkraft === 0 ? null : (
    <AbsoluteFill style={{mixBlendMode: 'screen', opacity: deckkraft}}>
      <AbsoluteFill style={{background: `radial-gradient(circle ${r * 2.1}px at ${x}px ${y}px, rgba(70,170,245,0.5) 0%, rgba(46,140,235,0.16) 40%, rgba(30,120,230,0) 100%)`}} />
      <svg width={BREITE} height={HOEHE} style={{filter: `drop-shadow(0 0 ${r * 0.07}px rgba(255,255,255,0.8))`}}>
        <polygon points={ZACKEN} fill="#fff" transform={`translate(${x} ${y}) scale(${r})`} />
        <polygon points={ZACKEN} fill="#fff" transform={`translate(${x} ${y}) rotate(45) scale(${r * 0.31 * klein})`} />
        <circle cx={x} cy={y} r={r * 0.1} fill="#fff" />
      </svg>
    </AbsoluteFill>
  );

/** Funkenschweif: loest sich vom Stern, sinkt ein wenig und verglimmt */
const Schweif: React.FC<{frame: number; an: (f: number) => Punkt; bis: number}> = ({frame, an, bis}) => {
  const JE = 5;
  const LEBEN = 24;
  const funken = [];
  for (let n = Math.max(3, Math.ceil(frame - LEBEN)) * JE; n < Math.min(frame, bis) * JE; n++) {
    const z = (was: string) => random(`schweif-${n}-${was}`);
    const alter = (frame - n / JE) / (LEBEN * (0.45 + 0.55 * z('l')));
    if (alter >= 1) continue;
    const p = an(n / JE);
    const w = z('w') * Math.PI * 2;
    const weit = p.r * 0.22 * z('s') + 26 * alter * z('t');
    funken.push(<circle key={n} cx={p.x + Math.cos(w) * weit} cy={p.y + Math.sin(w) * weit + 34 * alter * alter} r={(1.2 + 2.6 * z('g') ** 2) * (1 - 0.6 * alter)} opacity={(1 - alter) ** 1.5} />);
  }
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen'}}>
      <svg width={BREITE} height={HOEHE} fill="#bfe9ff" style={{filter: 'drop-shadow(0 0 5px var(--akzent))'}}>
        {funken}
      </svg>
    </AbsoluteFill>
  );
};
