import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {AUFRUF_FRAMES, BREITE, FARBEN, HOEHE, SAFE, ZEIT} from '../config';
import type {AufrufDaten} from '../typen';
import {Grading, MediumBild} from './Medium';
import {Schlagzeile} from './Schlagzeile';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
/** Einsatz der beiden Textzeilen und des Pfeils (auch fuer die Sounds) */
export const ZEILEN_AB = [32, 52];
export const PFEIL_AB = 62;
/** Folgen-Knopf in der TikTok-App: rechter Rand, unter dem Profilbild */
const KNOPF = {x: 992, y: 962};
/** Rechts neben den Zeilen bleibt Platz fuer den Pfeil */
const ZEILEN_BREITE = 782;

export const AufrufBild: React.FC<{daten: AufrufDaten}> = ({daten}) => {
  const frame = useCurrentFrame();
  // harter Schnitt mit kurzem Stoss nach vorn
  const stoss = interpolate(frame, [0, 6], [1.09, 1], {...GEKLEMMT, easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{transform: `scale(${stoss})`, transformOrigin: '50% 40%'}}>
      <Grading look="ki">
        <MediumBild medium={daten.figur} frames={AUFRUF_FRAMES + ZEIT.blurUebergang} />
      </Grading>
    </AbsoluteFill>
  );
};

export const AufrufText: React.FC<{daten: AufrufDaten}> = ({daten}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const raus = interpolate(frame, [AUFRUF_FRAMES, AUFRUF_FRAMES + ZEIT.blurUebergang], [1, 0], GEKLEMMT);
  return (
    <AbsoluteFill style={{opacity: raus}}>
      <Schlagzeile text={daten.frage} y={186} zeilen={3} takt={3} ab={6} groesse={88} betont={2} />
      {daten.zeilen.map((zeile, i) => {
        const p = spring({frame: frame - ZEILEN_AB[i], fps, config: {damping: 13, stiffness: 190, mass: 0.7}});
        if (frame < ZEILEN_AB[i]) return null;
        const haupt = i === 0;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: SAFE.links,
              width: ZEILEN_BREITE,
              top: haupt ? 1322 : 1430,
              display: 'flex',
              justifyContent: 'center',
              opacity: Math.min(1, p * 1.5),
              transform: `translateY(${(1 - p) * 46}px) scale(${0.85 + 0.15 * p})`,
            }}
          >
            <div
              style={{
                padding: haupt ? '0 38px' : '0 30px',
                height: haupt ? 92 : 74,
                lineHeight: haupt ? '90px' : '72px',
                borderRadius: haupt ? '30px 30px 30px 8px' : 37,
                fontSize: Math.min(haupt ? 46 : 38, (ZEILEN_BREITE - (haupt ? 76 : 64)) / (zeile.length * 0.535)),
                fontWeight: 700,
                letterSpacing: -0.4,
                whiteSpace: 'nowrap',
                background: haupt ? FARBEN.akzent : 'rgba(4,10,20,0.82)',
                color: haupt ? 'var(--auf-akzent)' : FARBEN.weiss,
                border: haupt ? undefined : '2px solid rgba(255,255,255,0.75)',
                boxShadow: '0 14px 40px rgba(0,0,0,0.5)',
              }}
            >
              {zeile}
            </div>
          </div>
        );
      })}
      <Pfeil frame={frame - PFEIL_AB} />
    </AbsoluteFill>
  );
};

/** Pfeil zeichnet sich von der Folgen-Zeile hoch zum Folgen-Knopf und stupst ihn dann an. `zart` = duenn, ohne weissen Rand. */
export const Pfeil: React.FC<{frame: number; zart?: boolean}> = ({frame, zart = false}) => {
  if (frame < 0) return null;
  const zug = interpolate(frame, [0, 11], [1, 0], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  const spitze = interpolate(frame, [8, 13], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.back(2))});
  const stups = frame > 13 ? Math.abs(Math.sin(((frame - 13) / 13) * Math.PI)) : 0;
  // Der duenne Strich laeuft bis in die Spitze, beim dicken wuerde er oben herausschauen
  const bahn = zart ? 'M 846 1467 C 946 1462, 868 1210, 929 1050' : 'M 846 1467 C 946 1462, 884 1210, 916 1082';
  const linie = (farbe: string, breite: number) => (
    <path d={bahn} fill="none" stroke={farbe} strokeWidth={breite} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={zug} />
  );
  const kopf = (farbe: string, breite: number) => (
    <path d="M -46 46 L 0 0 L 40 52" fill="none" stroke={farbe} strokeWidth={breite} strokeLinecap="round" strokeLinejoin="round" transform={`translate(930 1046) rotate(20) scale(${spitze})`} />
  );
  return (
    <svg width={BREITE} height={HOEHE} style={{position: 'absolute', filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.5))'}}>
      <g transform={`translate(${stups * 8} ${stups * -26})`}>
        {zart ? null : linie(FARBEN.weiss, 34)}
        {spitze > 0 && !zart ? kopf(FARBEN.weiss, 34) : null}
        {linie('var(--akzent)', zart ? 11 : 20)}
        {spitze > 0 ? kopf('var(--akzent)', zart ? 11 : 20) : null}
      </g>
      {/* Ring dort, wo in der App der Folgen-Knopf sitzt */}
      {frame > 13 ? <circle cx={KNOPF.x} cy={KNOPF.y} r={44 + ((frame - 13) % 26) * 1.5} fill="none" stroke="#fff" strokeWidth={5} opacity={Math.max(0, 0.75 - ((frame - 13) % 26) / 30)} /> : null}
    </svg>
  );
};
