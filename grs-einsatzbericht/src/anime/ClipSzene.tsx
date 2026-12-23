import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {BREITE, HOEHE, STIL, ZEIT} from '../config';
import {Grading, MediumBild} from '../komponenten/Medium';
import {clipTempo} from '../tempo';
import type {Szene} from '../typen';
import {Aura, auraSaum} from './Aura';
import {PlatzhalterKarte} from './Platzhalter';
import {Sparkles} from './Sparkles';
import {Speedlines} from './Speedlines';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const VOLL: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block'};
/** Ohne freigestellte Figur sitzt die Aura in der Bildmitte (Anteile des Bildes) */
const MITTE: [number, number, number, number] = [0.24, 0.2, 0.52, 0.68];
const nr = (i: number) => String(i).padStart(4, '0');

/**
 * Eine Szene = ein eigener Clip. Die Bewegung bringt der Clip mit; die Vorlage legt nur einen leichten
 * Push-in darueber (STIL.pushIn) – kein Schwenk, kein starker Zoom.
 * Effekte laufen nur, wenn script.json sie fuer genau diese Szene verlangt.
 */
export const ClipSzene: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const frame = useCurrentFrame();
  const ende = szene.dauer + szene.nachlauf;
  const {medium, effekte, figur} = szene;

  // --- Einstieg: Schnitt, weiche Blende oder Blur aus dem Intro ---
  const laenge = {blur: ZEIT.blurUebergang, blende: ZEIT.blende, hart: 0, kachel: 0}[szene.uebergang];
  const rein = laenge ? interpolate(frame, [0, laenge], [0, 1], GEKLEMMT) : 1;
  const unschaerfe = szene.uebergang === 'blur' ? (1 - rein) * 26 : 0;

  if (!medium) {
    return (
      <AbsoluteFill style={{opacity: rein}}>
        <PlatzhalterKarte daten={szene.platzhalter!} frames={ende} />
      </AbsoluteFill>
    );
  }

  const pushIn = 1 + STIL.pushIn * Math.min(1, frame / ende);

  // --- Aura: setzt kurz nach dem Schnitt ein und bleibt ---
  const aura = effekte.includes('aura') ? interpolate(frame, [ZEIT.auraStart, ZEIT.auraStart + ZEIT.auraRein], [0, 1], GEKLEMMT) : 0;
  const bildNr = figur ? Math.min(figur.frames - 1, Math.floor(frame * clipTempo(medium.frames ?? ende, ende))) : 0;
  const [kx, ky, kb, kh] = figur ? figur.kasten[bildNr] : MITTE;
  const kasten = {x: kx * BREITE, y: ky * HOEHE, b: kb * BREITE, h: kh * HOEHE};

  // --- Speedlines: kraeftig zum Einstieg, danach ruhiger ---
  const radial = effekte.includes('speed') ? interpolate(frame, [0, 4, ZEIT.speedlines, ZEIT.speedlines + 12], [0, 1, 1, 0.45], GEKLEMMT) : 0;
  const fokus = figur ? {x: kasten.x + kasten.b / 2, y: kasten.y + kasten.h * 0.42} : undefined;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      <Grading look="clip">
        <AbsoluteFill
          style={{
            transform: `scale(${pushIn + unschaerfe * 0.003})`,
            filter: unschaerfe > 0.2 ? `blur(${unschaerfe}px)` : undefined,
          }}
        >
          {figur ? (
            <>
              {/* Bild fuer Bild: ganzes Bild, Aura, darueber dieselbe Figur freigestellt -> die Aura liegt HINTER ihr */}
              <Img src={staticFile(`${figur.ordner}/bild/${nr(bildNr)}.jpg`)} style={VOLL} />
              <Aura kasten={kasten} staerke={aura} b={BREITE} h={HOEHE} keim={`aura-${index}`} />
              <Img src={staticFile(`${figur.ordner}/figur/${nr(bildNr)}.webp`)} style={{...VOLL, filter: auraSaum(aura)}} />
            </>
          ) : (
            <>
              <MediumBild medium={medium} frames={ende} />
              {/* Rueckfall ohne Freistellung: nur der Rand der Huelle, die Bildmitte bleibt frei */}
              <Aura kasten={kasten} staerke={aura} b={BREITE} h={HOEHE} keim={`aura-${index}`} hohl />
            </>
          )}
          {/* Sparkles kleben am Bild und fahren mit dem Push-in mit */}
          {effekte.includes('glanz') ? (
            <Sparkles punkte={szene.glanzpunkte} b={BREITE} h={HOEHE} ab={6} ausbruch groesse={70} keim={`glanz-${index}`} />
          ) : null}
        </AbsoluteFill>
      </Grading>

      {effekte.includes('fahrt') ? (
        <Speedlines art="horizontal" staerke={interpolate(frame, [0, 6], [0, 0.9], GEKLEMMT)} keim={`fahrt-${index}`} />
      ) : null}
      <Speedlines art="radial" staerke={radial} fokus={fokus} keim={`speed-${index}`} />
    </AbsoluteFill>
  );
};
