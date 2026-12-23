import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {BREITE, HOEHE, STIL, ZEIT} from '../config';
import {Grading} from '../komponenten/Medium';
import type {Szene} from '../typen';
import {Aura, auraSaum} from './Aura';
import {Schnee} from './Schnee';
import {Sparkles} from './Sparkles';
import {Speedlines} from './Speedlines';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const VOLL: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block'};

const K = STIL.kamera;
const MITTE = (K.zoomVon + K.zoomBis) / 2;
/** Kamerafahrten, reihum: Zoom von/bis, Schwenk von/bis (in Einheiten von K.schwenk Prozent) */
const FAHRTEN = [
  {zoom: [K.zoomVon, K.zoomBis], x: [0, 0], y: [0.5, -0.5]}, // ran
  {zoom: [MITTE, MITTE], x: [1, -1], y: [0, 0]}, // Schwenk nach rechts
  {zoom: [K.zoomBis, K.zoomVon], x: [0, 0], y: [-0.5, 0.5]}, // weg
  {zoom: [MITTE, MITTE + 0.02], x: [-1, 1], y: [0.4, -0.4]}, // Schwenk nach links
] as const;

/**
 * Eine Anime-Szene aus einem fertigen Bild: Hintergrund und freigestellte Figur liegen als zwei Ebenen
 * uebereinander. Die Kamera faehrt, die Figur laeuft dem Hintergrund etwas voraus (Parallax), atmet und schwebt.
 * Darueber die Effekt-Ebenen: Schnee, Aura, Speedlines, Sparkles.
 */
export const AnimeSzene: React.FC<{szene: Szene; index: number}> = ({szene, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ende = szene.dauer + szene.nachlauf;
  const p = Math.min(1, frame / ende);
  const {ebenen, effekte} = szene;

  // --- Kamera ---
  const fahrt = FAHRTEN[index % FAHRTEN.length];
  const zoom = mix(fahrt.zoom[0], fahrt.zoom[1], p);
  const kamera = `translate(${mix(fahrt.x[0], fahrt.x[1], p) * K.schwenk}%, ${mix(fahrt.y[0], fahrt.y[1], p) * K.schwenk}%) scale(${zoom})`;

  // --- Einstieg ---
  const laenge = {blur: ZEIT.blurUebergang, blende: ZEIT.blende, hart: 0, kachel: 0}[szene.uebergang];
  const rein = laenge ? interpolate(frame, [0, laenge], [0, 1], GEKLEMMT) : 1;
  const unschaerfe = szene.uebergang === 'blur' ? (1 - rein) * 26 : 0;

  // --- Figur: Parallax, Atmen, Schweben. Deckungsgleich mit dem Hintergrund in der Mitte der Szene. ---
  const vor = (p - 0.5) * 2;
  const sekunde = frame / fps;
  const atem = Math.sin((sekunde / STIL.atmen.sekunden) * Math.PI * 2);
  const schweben = Math.sin((sekunde / STIL.schweben.sekunden) * Math.PI * 2 + index) * STIL.schweben.px;
  const figurZoom = 1 + K.figurVorlauf * 0.5 * vor * Math.sign(fahrt.zoom[1] - fahrt.zoom[0]);
  const figurX = ((fahrt.x[1] - fahrt.x[0]) / 2) * K.figurSchwenk * vor;
  const figurY = ((fahrt.y[1] - fahrt.y[0]) / 2) * K.figurSchwenk * vor + schweben;

  // --- Effekte ---
  const aura = ebenen && effekte.includes('aura') ? interpolate(frame, [ZEIT.auraStart, ZEIT.auraStart + ZEIT.auraRein], [0, 1], GEKLEMMT) : 0;
  const kasten = ebenen && {
    x: ebenen.kasten.x * BREITE,
    y: ebenen.kasten.y * HOEHE,
    b: ebenen.kasten.b * BREITE,
    h: ebenen.kasten.h * HOEHE,
  };
  // Speedlines: bei Zahlen und beim Aura-Start ein kurzer Stoss, bei "speed" ueber die ganze Szene
  const stoss = (ab: number) => interpolate(frame, [ab, ab + 3, ab + ZEIT.speedlines, ab + ZEIT.speedlines + 10], [0, 1, 1, 0], GEKLEMMT);
  const radial = Math.max(
    effekte.includes('speed') ? interpolate(frame, [0, 5, ZEIT.speedlines, ZEIT.speedlines + 12], [0, 1, 1, 0.6], GEKLEMMT) : 0,
    szene.zahl ? stoss(0) : 0,
    aura > 0 ? stoss(ZEIT.auraStart) : 0,
  );
  const fluchtpunkt = kasten ? {x: kasten.x + kasten.b / 2, y: kasten.y + kasten.h * 0.42} : undefined;

  return (
    <AbsoluteFill style={{opacity: rein}}>
      <Grading look="anime">
        <AbsoluteFill
          style={{
            transform: `${kamera} scale(${1 + unschaerfe * 0.003})`,
            filter: unschaerfe > 0.2 ? `blur(${unschaerfe}px)` : undefined,
          }}
        >
          {ebenen && kasten ? (
            <>
              <Img src={staticFile(ebenen.hintergrund)} style={VOLL} />
              {szene.schnee ? <Schnee ebene="hinten" /> : null}
              <AbsoluteFill
                style={{
                  transformOrigin: `${(ebenen.kasten.x + ebenen.kasten.b / 2) * 100}% ${(ebenen.kasten.y + ebenen.kasten.h) * 100}%`,
                  // Atmen: die Figur streckt sich von den Fuessen aus, kaum in die Breite
                  transform: `translate(${figurX}px, ${figurY}px) scale(${figurZoom * (1 + STIL.atmen.hub * 0.3 * atem)}, ${figurZoom * (1 + STIL.atmen.hub * atem)})`,
                }}
              >
                <Aura kasten={kasten} staerke={aura} b={BREITE} h={HOEHE} keim={`aura-${index}`} />
                <Img src={staticFile(ebenen.figur)} style={{...VOLL, filter: auraSaum(aura)}} />
              </AbsoluteFill>
            </>
          ) : (
            <>
              <Img src={staticFile(szene.medium.src)} style={VOLL} />
              {szene.schnee ? <Schnee ebene="hinten" /> : null}
            </>
          )}
        </AbsoluteFill>
      </Grading>

      {effekte.includes('fahrt') ? (
        <Speedlines art="horizontal" staerke={interpolate(frame, [0, 6], [0, 0.9], GEKLEMMT)} keim={`fahrt-${index}`} />
      ) : null}
      <Speedlines art="radial" staerke={radial} fokus={fluchtpunkt} keim={`speed-${index}`} />
      {effekte.includes('glanz') ? (
        <Sparkles punkte={szene.glanzpunkte} b={BREITE} h={HOEHE} ab={6} ausbruch groesse={70} keim={`glanz-${index}`} />
      ) : null}
    </AbsoluteFill>
  );
};
