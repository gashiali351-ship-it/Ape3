import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Halbton} from '../anime/Halbton';
import {EchtLabel, PanelRahmen, panelSchatten} from '../anime/Panel';
import {PlatzhalterKarte} from '../anime/Platzhalter';
import {Sparkles} from '../anime/Sparkles';
import {BREITE, FARBEN, HOEHE, STIL, ZEIT} from '../config';
import type {Look, Medium, Punkt, Szene} from '../typen';
import {ausschnitt, Grading, MediumBild} from './Medium';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

const P = STIL.panel;
/** Kachel beim Reinfliegen (px, Mittelpunkt). Waechst danach zum Panel. */
const KACHEL = {b: 660, h: 880, x: 500, y: 800};
/** Lage des Panels: fliegt als Kachel rein, haelt, waechst zum Panel. Von Foto UND Label benutzt. */
const usePanel = ({kachel}: Szene, index: number) => {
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

  const b = mix(KACHEL.b, P.b, zoom);
  const h = mix(KACHEL.h, P.h, zoom);
  const x = mix(KACHEL.x, P.x, zoom) + (1 - flug) * 950 * seite;
  const y = mix(KACHEL.y, P.y, zoom) + (1 - flug) * 420;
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
 * Mit Paar: Vorher steht im Panel, dann wischt das Nachher-Foto von links darueber (Lichtkante, danach ein Glanz).
 * Fehlt die Datei, steht im Panel ein Platzhalter – ohne Label.
 */
export const FotoSzene: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const frame = useCurrentFrame();
  const {kachel, wischer, medium} = szene;
  const {zoom, stil, steg, rahmen, innen} = usePanel(szene, index);
  const ende = szene.dauer + szene.nachlauf;

  const a = ausschnitt(frame, szene.schnitte, ende);
  // Clips bringen ihre eigene Kamerabewegung mit; Standfotos bekommen einen leichten Push-in
  const schub = medium?.art === 'bild' ? interpolate(frame, [a.von, a.bis], [1, 1.08], GEKLEMMT) : 1;
  const bildStil: React.CSSProperties = {
    transform: `scale(${a.zoom * schub})`,
    transformOrigin: `${a.x}% ${a.y}%`,
  };

  /** Foto samt allem, was am Bildinhalt kleben soll (Sparkles) */
  const foto = (m: Medium, look: Look, drauf?: React.ReactNode) => (
    <AbsoluteFill style={bildStil}>
      <Grading look={look}>
        <MediumBild medium={m} frames={ende} />
      </Grading>
      {drauf}
    </AbsoluteFill>
  );
  const steht = kachel ? kachel.rein + kachel.halt + kachel.zoom : 4;
  // Sparkles nur mit "effekt": "glanz" – nach dem Wischer als Ausbruch, sonst sobald das Panel steht
  const sparkles =
    medium && szene.effekte.includes('glanz') ? (
      <Sparkles
        punkte={aufPanel(szene.glanzpunkte, medium.seite, innen.b / innen.h)}
        b={innen.b}
        h={innen.h}
        ab={wischer ? wischer.start + wischer.dauer - 2 : steht}
        ausbruch={Boolean(wischer)}
        groesse={wischer ? 64 : 50}
        keim={`foto-${index}`}
      />
    ) : null;

  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      {/* Manga-Seite: die Szene darunter tritt zurueck, sobald das Panel steht, ist nur noch die Seite da */}
      <Seite deckung={kachel ? 0.5 * Math.min(1, frame / kachel.rein) + 0.5 * zoom : 1} />

      <div style={{...stil, boxShadow: panelSchatten(mix(10, P.schatten, zoom), 0.3)}}>
        <PanelRahmen steg={steg} rahmen={rahmen}>
          {szene.platzhalter || !medium ? (
            <PlatzhalterKarte daten={szene.platzhalter!} frames={ende} klein />
          ) : szene.paar && wischer ? (
            <>
              {foto(szene.paar, 'vorher')}
              <Wischer frame={frame - wischer.start} dauer={wischer.dauer} sweep={wischer.sweep}>
                {foto(medium, 'nachher', sparkles)}
              </Wischer>
            </>
          ) : (
            foto(medium, szene.look, sparkles)
          )}
        </PanelRahmen>
      </div>
    </AbsoluteFill>
  );
};

/** Nachher wischt von links ueber Vorher. Vorn laeuft eine Lichtkante, am Ende zieht ein Glanz ueber das saubere Bild. */
const Wischer: React.FC<{frame: number; dauer: number; sweep: number; children: React.ReactNode}> = ({frame, dauer, sweep, children}) => {
  if (frame < 0) return null;
  const p = interpolate(frame, [0, dauer], [0, 100], {...GEKLEMMT, easing: Easing.bezier(0.6, 0, 0.25, 1)});
  const kante = interpolate(frame, [0, 3, dauer - 2, dauer + 4], [0, 1, 1, 0], GEKLEMMT);
  const glanz = interpolate(frame, [dauer - 2, dauer + sweep], [-60, 160], {...GEKLEMMT, easing: Easing.inOut(Easing.quad)});
  return (
    <>
      <AbsoluteFill style={{clipPath: `inset(0 ${100 - p}% 0 0)`}}>{children}</AbsoluteFill>
      {kante > 0 ? (
        <AbsoluteFill style={{opacity: kante}}>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `calc(${p}% - 260px)`,
              width: 260,
              mixBlendMode: 'screen',
              background: 'linear-gradient(90deg, rgba(var(--akzent-rgb),0) 0%, rgba(var(--akzent-rgb),0.5) 100%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `calc(${p}% - 3px)`,
              width: 6,
              background: '#fff',
              boxShadow: '0 0 18px 4px rgba(var(--akzent-rgb),0.95), 0 0 60px 12px rgba(var(--akzent-rgb),0.6)',
            }}
          />
        </AbsoluteFill>
      ) : null}
      {glanz > -60 && glanz < 160 ? (
        <AbsoluteFill style={{mixBlendMode: 'screen', overflow: 'hidden'}}>
          <div
            style={{
              position: 'absolute',
              top: '-15%',
              height: '130%',
              width: '42%',
              left: `${glanz}%`,
              transform: 'skewX(-18deg)',
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(201,238,255,0.25) 35%, rgba(255,255,255,0.8) 50%, rgba(201,238,255,0.25) 65%, rgba(255,255,255,0) 100%)',
            }}
          />
        </AbsoluteFill>
      ) : null}
    </>
  );
};

/** Liegt ueber Vignette und Korn, damit das Label immer klar lesbar bleibt. */
export const FotoLabel: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const {zoom, stil} = usePanel(szene, index);
  const frame = useCurrentFrame();
  const rein = szene.uebergang === 'blende' ? interpolate(frame, [0, ZEIT.blende], [0, 1], GEKLEMMT) : 1;
  return (
    <div style={{...stil, opacity: rein}}>
      <EchtLabel art={szene.medium?.art ?? 'bild'} links={mix(-8, -10, zoom)} oben={mix(-14, -16, zoom)} groesse={mix(28, 42, zoom)} />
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
