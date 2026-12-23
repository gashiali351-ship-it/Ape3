import {AbsoluteFill, Easing, Freeze, interpolate, OffthreadVideo, random, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {BREITE, FARBEN, HOEHE, MONTAGE_FRAMES, SAFE, TRAILER, TRAILER_FRAMES, ZEIT} from '../config';
import type {Look, Medium, TrailerDaten} from '../typen';
import {Filmlook} from './Filmlook';
import {EchtLabel} from './FotoSzene';
import {Grading, MediumBild} from './Medium';
import {Schlagzeile} from './Schlagzeile';
import {Funkeln, Strahlen} from './Strahlen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const {schuss, ergebnis} = TRAILER;
/** Startframes der Einstellungen: Schreck, Vorher, Handschuhe, Schrubben, (1 Bild Nachher), Staunen */
export const SCHNITTE = [0, schuss, 2 * schuss, 3 * schuss, 4 * schuss + ergebnis];
const ERGEBNIS_BEI = 4 * schuss;
export const SPULEN_AB = MONTAGE_FRAMES + TRAILER.frage;
export const TAFEL_AB = SPULEN_AB + TRAILER.spulen;

/** Holt den Punkt (fx, fy in %) bei diesem Zoom so weit wie moeglich auf Hoehe `ziel`, ohne dass ein Rand frei wird. */
const naeher = (zoom: number, fx: number, fy: number, ziel = 44) => {
  const lage = (f: number, soll: number) => Math.min(0, Math.max(100 - 100 * zoom, soll - f * zoom));
  return `translate(${lage(fx, 50)}%, ${lage(fy, ziel)}%) scale(${zoom})`;
};

/** Eine Einstellung: harter Schnitt, erstes Bild als Comic-Impact, danach kurzes Nachwackeln. */
const Einstellung: React.FC<{look: Look; hart: boolean; nr: number; zoom: string; children: React.ReactNode}> = ({look, hart, nr, zoom, children}) => {
  const frame = useCurrentFrame();
  const kraft = hart ? Math.max(0, 1 - frame / 6) : 0;
  const wackel = (achse: string) => (random(`${nr}-${frame}-${achse}`) - 0.5) * 46 * kraft * kraft;
  const impact = hart && frame === 0;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: FARBEN.tief}}>
      <AbsoluteFill style={{transform: `translate(${wackel('x')}px, ${wackel('y')}px) scale(${1.045 + 0.05 * kraft})`, filter: impact ? 'grayscale(1) contrast(2.6)' : undefined}}>
        <Grading look={look}>
          <AbsoluteFill style={{transform: zoom, transformOrigin: '0 0'}}>{children}</AbsoluteFill>
        </Grading>
      </AbsoluteFill>
      {impact ? <AbsoluteFill style={{background: FARBEN.akzent, mixBlendMode: 'multiply', opacity: 0.55}} /> : null}
      {hart && frame < 3 ? <Strahlen seed={`impact${nr}`} farbe={FARBEN.tief} deckkraft={[1, 0.7, 0.35][frame]} innen={430} /> : null}
    </AbsoluteFill>
  );
};

/** `spule` = Bilder fuers Rueckspulen: ohne Impact-Frames und ohne das Ergebnis, das soll niemand vorher sehen. */
const Montage: React.FC<{daten: TrailerDaten; spule?: boolean}> = ({daten, spule = false}) => {
  const frame = useCurrentFrame();
  const {medien, fokus} = daten;
  const lokal = (nr: number) => frame - SCHNITTE[nr];
  // Crash-Zoom: rasender Anlauf, kleiner Ueberschwinger
  const crash = interpolate(lokal(1), [1, 7, 9, schuss], [1, 2.75, 2.55, 2.62], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  const tempo = interpolate(lokal(1), [1, 4, 7], [0, 9, 0], GEKLEMMT);
  const fahrt = (nr: number, a: number, b: number) => interpolate(lokal(nr), [0, schuss], [a, b], GEKLEMMT);
  const clip = (m: Medium, schnell = 1, ab = 0) => (
    <OffthreadVideo src={staticFile(m.src)} muted playbackRate={schnell} trimBefore={ab} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} />
  );
  const teil = (nr: number, look: Look, zoom: string, kind: React.ReactNode) => (
    <Sequence from={SCHNITTE[nr]} durationInFrames={schuss + (nr === 4 ? 1 : 0)} name={`Trailer ${nr + 1}`}>
      <Einstellung look={look} nr={nr} hart={!spule && nr > 0} zoom={zoom}>
        {kind}
      </Einstellung>
    </Sequence>
  );

  return (
    <AbsoluteFill>
      {teil(0, 'ki', naeher(fahrt(0, 1.12, 1.26), 50, 46), clip(medien.schreck))}
      {teil(
        1,
        'vorher',
        naeher(crash, fokus[0], fokus[1]),
        <AbsoluteFill style={{filter: tempo > 0.5 && !spule ? `blur(${tempo}px)` : undefined}}>
          <MediumBild medium={medien.vorher} frames={schuss} />
        </AbsoluteFill>,
      )}
      {teil(2, 'ki', naeher(fahrt(2, 1.1, 1.2), 46, 46), clip(medien.handschuhe))}
      {teil(3, 'ki', naeher(fahrt(3, 1.35, 1.5), 52, 56, 46), clip(medien.schrubben, 2, 6))}
      {spule ? null : (
        <Sequence from={ERGEBNIS_BEI} durationInFrames={ergebnis} name="Trailer: 1 Bild Nachher">
          <Grading look="nachher">
            <AbsoluteFill style={{transform: naeher(1.35, 56, 66), transformOrigin: '0 0', filter: 'brightness(1.12)'}}>
              <MediumBild medium={medien.nachher} frames={2} />
            </AbsoluteFill>
          </Grading>
          <Funkeln sterne={[[330, 760, 210], [760, 560, 150], [690, 1010, 260], [220, 1130, 120], [880, 830, 90]]} />
        </Sequence>
      )}
      {teil(4, 'ki', naeher(fahrt(4, 1.05, 1.22), 50, 46), clip(medien.staunt))}

      {!spule && frame >= SCHNITTE[3] && frame < ERGEBNIS_BEI ? <Strahlen seed={`tempo${Math.floor(frame / 2)}`} farbe={FARBEN.weiss} deckkraft={0.5} innen={560} anzahl={80} /> : null}
    </AbsoluteFill>
  );
};

/** Schnelle Montage -> Standbild mit Frage -> Rueckspulen -> "3 STUNDEN VORHER" */
export const Trailer: React.FC<{daten: TrailerDaten}> = ({daten}) => {
  const frame = useCurrentFrame();
  const woerter = daten.satz.split(/\s+/).length;
  const takt = Math.floor((MONTAGE_FRAMES - 20) / Math.max(1, woerter - 1));
  const frageTakt = Math.max(2, Math.floor(12 / daten.frage.split(/\s+/).length));

  if (frame >= TAFEL_AB) return <Tafel text={daten.rueckblende} frame={frame - TAFEL_AB} />;

  if (frame >= SPULEN_AB) {
    const p = (frame - SPULEN_AB) / (TRAILER.spulen - 1);
    return (
      <Band frame={frame}>
        <Freeze frame={Math.round((MONTAGE_FRAMES - 1) * (1 - p))}>
          <Montage daten={daten} spule />
        </Freeze>
      </Band>
    );
  }

  const steht = frame - MONTAGE_FRAMES;
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={
          steht >= 0
            ? {
                filter: `grayscale(${interpolate(steht, [0, 4], [0, 0.85], GEKLEMMT)}) brightness(${interpolate(steht, [0, 4], [1, 0.6], GEKLEMMT)})`,
                transform: `scale(${interpolate(steht, [0, TRAILER.frage], [1, 1.07], GEKLEMMT)})`,
                transformOrigin: '50% 42%',
              }
            : undefined
        }
      >
        <Freeze frame={MONTAGE_FRAMES - 1} active={steht >= 0}>
          <Montage daten={daten} />
        </Freeze>
      </AbsoluteFill>
      <Filmlook />
      {steht < 0 ? (
        <>
          <Sequence from={SCHNITTE[1]} durationInFrames={schuss} name="Label ECHTES FOTO">
            <EchtLabel art={daten.medien.vorher.art} links={SAFE.links} oben={274} />
          </Sequence>
          <Schlagzeile text={daten.satz} y={1130} zeilen={3} takt={takt} ab={1} groesse={124} />
        </>
      ) : (
        <Schlagzeile text={daten.frage} y={1180} zeilen={2} takt={frageTakt} ab={MONTAGE_FRAMES + 2} groesse={124} />
      )}
    </AbsoluteFill>
  );
};

/** Look eines zurueckspulenden Videobands */
const Band: React.FC<{frame: number; children: React.ReactNode}> = ({frame, children}) => {
  const z = (was: string) => random(`band-${frame}-${was}`);
  return (
    <AbsoluteFill style={{background: FARBEN.tief}}>
      <AbsoluteFill style={{filter: 'saturate(0.35) contrast(0.8) brightness(0.62) blur(1.5px)', transform: `translate(${(z('x') - 0.5) * 34}px, ${(z('y') - 0.5) * 60}px) scale(1.06)`}}>{children}</AbsoluteFill>
      <AbsoluteFill style={{background: FARBEN.akzent, mixBlendMode: 'soft-light', opacity: 0.4}} />
      {/* Stoerstreifen laufen durchs Bild */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: (((frame * 137 + i * 640) % (HOEHE + 200)) - 100),
            height: 26 + z(`h${i}`) * 70,
            background: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.32) 0 3px, rgba(255,255,255,0.05) 3px 9px)',
            transform: `translateX(${(z(`s${i}`) - 0.5) * 120}px) scaleX(1.15)`,
          }}
        />
      ))}
      <Zeilen />
      <div style={{position: 'absolute', left: SAFE.links, top: SAFE.oben + 40, display: 'flex', alignItems: 'center', gap: 22, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.6))'}}>
        <svg width={104} height={64}>
          <path d="M50,2 L50,62 L2,32Z M100,2 L100,62 L52,32Z" fill="#fff" />
        </svg>
        <div style={{fontSize: 46, fontWeight: 700, letterSpacing: 3}}>ZURÜCK</div>
      </div>
    </AbsoluteFill>
  );
};

const Zeilen = () => <AbsoluteFill style={{background: 'repeating-linear-gradient(180deg, rgba(0,0,0,0.28) 0 2px, rgba(0,0,0,0) 2px 6px)'}} />;

/** Texttafel mit Uhr, die um genau die genannten Stunden zurueckdreht */
const Tafel: React.FC<{text: string; frame: number}> = ({text, frame}) => {
  const stunden = Number(text.match(/(\d+)\s*(?:std|stunde)/i)?.[1] ?? 3);
  const dreh = interpolate(frame, [0, 19], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  const raus = interpolate(frame, [TRAILER.tafel, TRAILER.tafel + ZEIT.blurUebergang], [1, 0], GEKLEMMT);
  const [cx, cy, r] = [(SAFE.links + BREITE - SAFE.rechts) / 2, 690, 150];
  const zeiger = (grad: number, laenge: number, breite: number, farbe: string) => (
    <line x1={cx} y1={cy} x2={cx + Math.sin((grad * Math.PI) / 180) * laenge} y2={cy - Math.cos((grad * Math.PI) / 180) * laenge} stroke={farbe} strokeWidth={breite} strokeLinecap="round" />
  );
  return (
    <AbsoluteFill style={{opacity: raus, background: `radial-gradient(ellipse 90% 60% at 47% 44%, #15365c 0%, ${FARBEN.grund} 46%, #060E1B 100%)`}}>
      <Zeilen />
      <svg width={BREITE} height={HOEHE} style={{position: 'absolute', filter: 'drop-shadow(0 0 34px rgba(var(--akzent-rgb),0.45))'}}>
        <circle cx={cx} cy={cy} r={r} fill="rgba(4,10,20,0.55)" stroke="#fff" strokeWidth={12} />
        {Array.from({length: 12}, (_, i) => {
          const w = (i * Math.PI) / 6;
          return <line key={i} x1={cx + Math.sin(w) * (r - 20)} y1={cy - Math.cos(w) * (r - 20)} x2={cx + Math.sin(w) * (r - (i % 3 ? 28 : 38))} y2={cy - Math.cos(w) * (r - (i % 3 ? 28 : 38))} stroke="rgba(255,255,255,0.75)" strokeWidth={6} strokeLinecap="round" />;
        })}
        {zeiger((19 - stunden * dreh) * 30, 76, 14, '#fff')}
        {zeiger(-360 * stunden * dreh, 112, 9, 'var(--akzent)')}
        <circle cx={cx} cy={cy} r={12} fill="var(--akzent)" />
      </svg>
      <Schlagzeile text={text} y={910} zeilen={2} takt={3} ab={TAFEL_AB} groesse={150} />
      <Filmlook />
    </AbsoluteFill>
  );
};

/** Trailer laeuft noch kurz ueber dem Anfang der Story aus */
export const TRAILER_LAENGE = TRAILER_FRAMES + ZEIT.blurUebergang;
