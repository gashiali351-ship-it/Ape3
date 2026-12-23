import {AbsoluteFill, Easing, Img, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Aura, auraSaum} from '../anime/Aura';
import {Halbton} from '../anime/Halbton';
import {EchtLabel, PanelRahmen, panelSchatten} from '../anime/Panel';
import {Sparkles} from '../anime/Sparkles';
import {Speedlines} from '../anime/Speedlines';
import {BREITE, FARBEN, HOEHE, STIL, ZEIT} from '../config';
import type {Ebenen, Look, Medium, Punkt, Szene} from '../typen';
import {ausschnitt, Grading, MediumBild} from './Medium';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

const P = STIL.panel;
/** Kachel beim Reinfliegen (px, Mittelpunkt). Waechst danach zum Panel. */
const KACHEL = {b: 660, h: 880, x: 500, y: 800};
/** Power-up: so gross steht die Figur vor dem Panel, hier stehen ihre Fuesse */
const KRAFT = {hoehe: 900, breite: 880, x: 540, fuss: 1680};

/** Lage des Panels: fliegt als Kachel rein, haelt, waechst zum Panel. Von Foto UND Label benutzt. */
const usePanel = ({kachel, powerup}: Szene, index: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const seite = index % 2 === 0 ? 1 : -1;
  const flug = kachel
    ? spring({frame, fps, config: {damping: 15, stiffness: 150, mass: 0.7}, durationInFrames: kachel.rein + 6})
    : 1;
  const zoom = kachel
    ? interpolate(frame - kachel.rein - kachel.halt, [0, kachel.zoom], [0, 1], {
        ...GEKLEMMT,
        easing: Easing.bezier(0.65, 0, 0.2, 1),
      })
    : 1;

  // Waehrend die Aura laedt, zittert das Panel immer staerker
  let zittern = 0;
  if (powerup && frame >= powerup.start && frame < powerup.start + powerup.laden) {
    zittern = 1.5 + 5.5 * ((frame - powerup.start) / powerup.laden);
  }
  const ruck = (achse: string) => (random(`ruck-${achse}-${index}-${Math.floor(frame / 2)}`) * 2 - 1) * zittern;

  const b = mix(KACHEL.b, P.b, zoom);
  const h = mix(KACHEL.h, P.h, zoom);
  const x = mix(KACHEL.x, P.x, zoom) + (1 - flug) * 950 * seite + ruck('x');
  const y = mix(KACHEL.y, P.y, zoom) + (1 - flug) * 420 + ruck('y');
  const stil: React.CSSProperties = {
    position: 'absolute',
    left: x - b / 2,
    top: y - h / 2,
    width: b,
    height: h,
    transform: `rotate(${mix(2.5 * seite, 0, zoom) + (1 - flug) * 16 * seite}deg)`,
  };
  const steg = mix(4, P.steg, zoom);
  const rahmen = mix(11, P.rahmen, zoom);
  return {zoom, stil, steg, rahmen, innen: {b: b - 2 * (steg + rahmen), h: h - 2 * (steg + rahmen)}};
};

/** Glanzpunkte des Fotos auf das Panel umrechnen (das Foto fuellt das Panel und ist an zwei Seiten beschnitten). */
const aufPanel = (punkte: Punkt[], bild: number, panel: number): Punkt[] =>
  punkte
    .map((p) => (bild > panel ? {...p, x: (p.x - 0.5) * (bild / panel) + 0.5} : {...p, y: (p.y - 0.5) * (panel / bild) + 0.5}))
    .filter((p) => p.x > 0.07 && p.x < 0.93 && p.y > 0.07 && p.y < 0.93);

/**
 * Echtes Foto als Manga-Panel: dicke schwarze Rahmenlinie, Label "ECHTES FOTO".
 * Mit Paar: Vorher steht im Panel, die Figur laedt davor ihre Aura auf, Impact-Blitz, Nachher erscheint mit Sparkles.
 */
export const FotoSzene: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const frame = useCurrentFrame();
  const {kachel, powerup} = szene;
  const {zoom, stil, steg, rahmen, innen} = usePanel(szene, index);
  const ende = szene.dauer + szene.nachlauf;

  const a = ausschnitt(frame, szene.schnitte, ende);
  // Clips bringen ihre eigene Kamerabewegung mit
  const schub = szene.medium.art === 'bild' ? interpolate(frame, [a.von, a.bis], [1, 1.08], GEKLEMMT) : 1;
  const bildStil: React.CSSProperties = {
    transform: `scale(${a.zoom * schub})`,
    transformOrigin: `${a.x}% ${a.y}%`,
  };

  /** Foto samt allem, was am Bildinhalt kleben soll (Sparkles) */
  const foto = (medium: Medium, look: Look, drauf?: React.ReactNode) => (
    <AbsoluteFill style={bildStil}>
      <Grading look={look}>
        <MediumBild medium={medium} frames={ende} />
      </Grading>
      {drauf}
    </AbsoluteFill>
  );
  const sparkles = (ab: number, ausbruch: boolean) => (
    <Sparkles
      punkte={aufPanel(szene.glanzpunkte, szene.medium.seite, innen.b / innen.h)}
      b={innen.b}
      h={innen.h}
      ab={ab}
      ausbruch={ausbruch}
      groesse={ausbruch ? 64 : 50}
      keim={`foto-${index}`}
    />
  );

  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;
  const steht = kachel ? kachel.rein + kachel.halt + kachel.zoom : 4;
  // Power-up: t zaehlt ab dem Start der Aura, bei t = laden sitzt der Impact
  const t = powerup ? frame - powerup.start : -1;
  const geladen = powerup ? t - powerup.laden : -1;
  const nachgluehen = geladen >= 0 ? interpolate(geladen, [0, 26], [1, 0], GEKLEMMT) : 0;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      {/* Manga-Seite: die Szene darunter tritt zurueck, sobald das Panel steht, ist nur noch die Seite da */}
      <Seite deckung={kachel ? 0.5 * Math.min(1, frame / kachel.rein) + 0.5 * zoom : 1} />

      <div
        style={{
          ...stil,
          boxShadow: `${panelSchatten(mix(10, P.schatten, zoom), 0.3 + 0.6 * nachgluehen)}${
            nachgluehen ? `, 0 0 ${140 * nachgluehen}px rgba(92,200,255,${0.85 * nachgluehen})` : ''
          }`,
        }}
      >
        <PanelRahmen steg={steg} rahmen={rahmen}>
          {szene.paar && powerup ? (
            geladen < 0 ? (
              <>
                {foto(szene.paar, 'vorher')}
                {/* das Vorher-Bild dunkelt ab, damit die Aura davor leuchtet */}
                {t >= 0 ? <AbsoluteFill style={{background: FARBEN.tief, opacity: 0.42 * (t / powerup.laden)}} /> : null}
              </>
            ) : (
              <>
                {foto(szene.medium, 'nachher', sparkles(powerup.start + powerup.laden + 1, true))}
                <Glanz frame={geladen} dauer={powerup.sweep + 8} />
              </>
            )
          ) : (
            foto(szene.medium, szene.look, szene.look === 'nachher' ? sparkles(steht, false) : null)
          )}
        </PanelRahmen>
      </div>

      {powerup && t >= 0 && geladen < 0 ? <Kraft ebenen={szene.kraft} t={t} laden={powerup.laden} index={index} /> : null}
    </AbsoluteFill>
  );
};

/** Liegt ueber Vignette und Korn, damit das Label immer klar lesbar bleibt. */
export const FotoLabel: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const {zoom, stil} = usePanel(szene, index);
  const frame = useCurrentFrame();
  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <div style={{...stil, opacity: rein}}>
      <EchtLabel art={szene.medium.art} links={mix(-8, -10, zoom)} oben={mix(-14, -16, zoom)} groesse={mix(28, 42, zoom)} />
    </div>
  );
};

/** Die Seite hinter dem Panel: Nachtblau mit Halbton-Raster in zwei Ecken. Steht still. */
const Seite: React.FC<{deckung: number}> = ({deckung}) => (
  <AbsoluteFill
    style={{
      opacity: deckung,
      background: `radial-gradient(ellipse 95% 70% at 50% 46%, #143563 0%, ${FARBEN.grund} 56%, ${FARBEN.tief} 100%)`,
    }}
  >
    <svg viewBox={`0 0 ${BREITE} ${HOEHE}`} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
      <Halbton b={BREITE} h={620} raster={22} von={0.95} bis={0} winkel={62} farbe={STIL.himmelblau} deckung={0.3} />
      <Halbton b={BREITE} h={620} y={HOEHE - 620} raster={22} von={0} bis={0.95} winkel={62} farbe={STIL.himmelblau} deckung={0.3} />
    </svg>
  </AbsoluteFill>
);

/** Power-up vor dem Panel: Figur kommt von unten, Aura waechst, Speedlines laufen auf sie zu. Endet im Impact-Blitz. */
const Kraft: React.FC<{ebenen?: Ebenen; t: number; laden: number; index: number}> = ({ebenen, t, laden, index}) => {
  const q = t / laden;
  const staerke = 0.25 + 0.75 * q ** 1.4;
  const rein = interpolate(t, [0, 6], [0, 1], {...GEKLEMMT, easing: Easing.out(Easing.back(1.6))});
  const zittern = (achse: string) => (random(`kraft-${achse}-${index}-${Math.floor(t / 2)}`) * 2 - 1) * (1 + 3 * q);

  // Figur so skalieren, dass ihr Rahmen in KRAFT passt und die Fuesse auf KRAFT.fuss stehen
  const mass = ebenen ? Math.min(KRAFT.hoehe / (ebenen.kasten.h * HOEHE), KRAFT.breite / (ebenen.kasten.b * BREITE)) : 1;
  const kasten = ebenen
    ? {
        b: ebenen.kasten.b * BREITE * mass,
        h: ebenen.kasten.h * HOEHE * mass,
        x: KRAFT.x - (ebenen.kasten.b * BREITE * mass) / 2,
        y: KRAFT.fuss - ebenen.kasten.h * HOEHE * mass,
      }
    : null;

  return (
    <>
      <Speedlines
        art="radial"
        staerke={0.3 + 0.7 * q}
        fokus={{x: KRAFT.x, y: kasten ? kasten.y + kasten.h * 0.45 : P.y}}
        keim={`kraft-${index}`}
      />
      {ebenen && kasten ? (
        <AbsoluteFill
          style={{
            opacity: Math.min(1, (t + 1) / 3),
            transform: `translate(${zittern('x')}px, ${(1 - rein) * 280 + zittern('y')}px)`,
          }}
        >
          <Aura kasten={kasten} staerke={staerke} b={BREITE} h={HOEHE} keim={`kraft-${index}`} />
          <Img
            src={staticFile(ebenen.figur)}
            style={{
              position: 'absolute',
              left: kasten.x - ebenen.kasten.x * BREITE * mass,
              top: kasten.y - ebenen.kasten.y * HOEHE * mass,
              width: BREITE * mass,
              height: HOEHE * mass,
              filter: auraSaum(staerke),
            }}
          />
        </AbsoluteFill>
      ) : null}
    </>
  );
};

/** Glanz laeuft einmal schraeg ueber das frisch erschienene Nachher-Foto. */
const Glanz: React.FC<{frame: number; dauer: number}> = ({frame, dauer}) => {
  const lage = interpolate(frame, [2, dauer], [-60, 160], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  if (lage <= -60 || lage >= 160) return null;
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen', overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          top: '-15%',
          height: '130%',
          width: '42%',
          left: `${lage}%`,
          transform: 'skewX(-18deg)',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(201,238,255,0.25) 35%, rgba(255,255,255,0.8) 50%, rgba(201,238,255,0.25) 65%, rgba(255,255,255,0) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
