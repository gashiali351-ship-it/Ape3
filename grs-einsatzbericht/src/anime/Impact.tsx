import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {STIL, ZEIT} from '../config';
import type {VideoDaten} from '../typen';
import {Speedlines} from './Speedlines';

/**
 * Frames, an denen ein Impact sitzt: NUR bei Zahlen – in dem Moment, in dem die Zahl einschlaegt.
 * Kommt die Zahl gleich mit der Szene und die Szene blendet weich ein oder fliegt als Kachel rein, gibt es keinen Blitz.
 */
export const impactFrames = (video: VideoDaten): number[] =>
  video.szenen
    .filter((s) => s.zahl && (s.zahlAb > 0 || s.uebergang === 'hart'))
    .map((s) => s.von + s.zahlAb)
    .sort((a, b) => a - b);

const letzter = (frame: number, impacts: number[]) => {
  const start = impacts.findLast((f) => frame >= f);
  return start === undefined ? null : {start, t: frame - start};
};

/** Screen-Shake nach dem Blitz: zufaelliger Versatz, klingt quadratisch ab. Gilt fuer das Bild, nie fuer HUD und Untertitel. */
export const useShake = (impacts: number[]): string | undefined => {
  const treffer = letzter(useCurrentFrame(), impacts);
  if (!treffer || treffer.t >= ZEIT.blitz + ZEIT.shake) return undefined;
  const {start, t} = treffer;
  const kraft = ZEIT.shakePx * (1 - t / (ZEIT.blitz + ZEIT.shake)) ** 2;
  const zufall = (achse: string) => random(`shake-${achse}-${start}-${t}`) * 2 - 1;
  // leicht vergroessert, damit beim Wackeln kein Rand aufblitzt
  return `translate(${zufall('x') * kraft}px, ${zufall('y') * kraft * 0.8}px) rotate(${zufall('r') * kraft * 0.03}deg) scale(${1 + kraft / 380})`;
};

/**
 * Impact-Frame: 1. Frame reinweiss mit schwarzen Speedlines (wie ein Manga-Panel),
 * 2. Frame weiss, danach klingt der Blitz in zwei Frames aus.
 */
export const Impact: React.FC<{impacts: number[]}> = ({impacts}) => {
  const treffer = letzter(useCurrentFrame(), impacts);
  if (!treffer || treffer.t >= ZEIT.blitz + 2) return null;
  const {start, t} = treffer;
  const deckung = t < ZEIT.blitz ? (t === 0 ? 1 : 0.82) : t === ZEIT.blitz ? 0.34 : 0.12;
  return (
    <AbsoluteFill style={{background: STIL.papier, opacity: deckung}}>
      {t === 0 ? <Speedlines art="radial" staerke={1} farbe={STIL.tinte} keim={`impact-${start}`} /> : null}
    </AbsoluteFill>
  );
};
