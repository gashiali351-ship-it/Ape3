import {random, useCurrentFrame} from 'remotion';
import {STIL} from '../config';

/** Rahmen der Figur in px */
export type Kasten = {x: number; y: number; b: number; h: number};

const ZUNGEN = 18;
const FUNKEN = 14;

/**
 * Flammenhuelle um die Figur: spitze Zungen, die nach oben schlagen, dazwischen weiche Buchten.
 * `lage` 0 = aussen, 2 = innen (kleiner, heller).
 */
const flamme = (k: Kasten, takt: number, lage: number, keim: string) => {
  const mitteX = k.x + k.b / 2;
  const mitteY = k.y + k.h / 2;
  // Die Huelle sitzt am Koerper, nicht am Rahmen: ausgestreckte Arme ragen heraus, sonst wird sie zum Ballon
  const rx = Math.min(k.b / 2, k.h * 0.25) * (1.1 - lage * 0.16) + 46 - lage * 14;
  const ry = (k.h / 2) * (1.06 - lage * 0.07) + 44 - lage * 12;
  const punkte: [number, number][] = [];
  for (let i = 0; i < ZUNGEN * 2; i++) {
    // Start unten in der Mitte, einmal rundherum
    const w = Math.PI / 2 + (i / (ZUNGEN * 2)) * Math.PI * 2;
    const oben = Math.max(0, -Math.sin(w));
    const unten = Math.max(0, Math.sin(w));
    const spitze = i % 2 === 1;
    const z = random(`${keim}-${lage}-${takt}-${i}`);
    const hub = (spitze ? 0.38 + 0.62 * z : 0.1 * z) * (1 - 0.75 * unten);
    const aus = hub * (50 + 50 * Math.abs(Math.cos(w)));
    punkte.push([mitteX + (rx + aus) * Math.cos(w), mitteY + (ry + aus) * Math.sin(w) - hub * (110 + 230 * oben)]);
  }
  // Spitze -> Bucht -> Spitze: die Bucht ist der Kontrollpunkt, so bleiben die Spitzen scharf
  let d = `M${punkte[1][0].toFixed(1)},${punkte[1][1].toFixed(1)}`;
  for (let i = 2; i <= ZUNGEN * 2; i += 2) {
    const bucht = punkte[i % (ZUNGEN * 2)];
    const naechste = punkte[(i + 1) % (ZUNGEN * 2)];
    d += `Q${bucht[0].toFixed(1)},${bucht[1].toFixed(1)} ${naechste[0].toFixed(1)},${naechste[1].toFixed(1)}`;
  }
  return `${d}Z`;
};

/** Leuchtsaum direkt an der Kontur der freigestellten Figur (CSS-Filter fuer das Figurenbild). */
export const auraSaum = (staerke: number) =>
  staerke <= 0.01
    ? undefined
    : `drop-shadow(0 0 ${4 + 6 * staerke}px rgba(201,238,255,${0.95 * staerke})) drop-shadow(0 0 ${10 + 26 * staerke}px rgba(92,200,255,${0.9 * staerke}))`;

/**
 * Himmelblaue Aura. Liegt HINTER der Figur und wird mit ihr bewegt.
 * staerke 0..1: beim Aufladen waechst die Huelle von den Fuessen aus.
 * hohl: fuer Clips ohne freigestellte Figur – die Mitte der Huelle bleibt frei, damit nichts ueber der Figur liegt.
 */
export const Aura: React.FC<{kasten: Kasten; staerke: number; b: number; h: number; keim?: string; hohl?: boolean}> = ({
  kasten: k,
  staerke,
  b,
  h,
  keim = 'aura',
  hohl,
}) => {
  const frame = useCurrentFrame();
  if (staerke <= 0.01) return null;
  const takt = Math.floor(frame / STIL.flackern.aura);
  const mitteX = k.x + k.b / 2;
  const fuss = k.y + k.h;
  const mass = 0.5 + 0.5 * staerke;
  const puls = 1 + 0.035 * Math.sin(frame * 0.9);
  const loch = hohl
    ? `radial-gradient(ellipse ${(Math.min(k.b / 2, k.h * 0.25) + 30).toFixed(0)}px ${(k.h / 2 + 20).toFixed(0)}px at ${mitteX.toFixed(0)}px ${(k.y + k.h / 2).toFixed(0)}px, transparent 62%, #000 100%)`
    : undefined;

  return (
    <svg
      viewBox={`0 0 ${b} ${h}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        overflow: 'visible',
        mixBlendMode: 'screen',
        maskImage: loch,
        WebkitMaskImage: loch,
      }}
    >
      <g
        transform={`translate(${mitteX} ${fuss}) scale(${mass} ${mass * puls}) translate(${-mitteX} ${-fuss})`}
        opacity={Math.min(1, staerke * 1.5)}
      >
        {/* durchscheinend: das Bild dahinter bleibt zu sehen, hell ist nur der Rand jeder Lage */}
        <ellipse cx={mitteX} cy={fuss} rx={Math.min(k.b / 2, k.h * 0.25) + 90} ry={26} fill={STIL.himmelblau} opacity={0.45} style={{filter: 'blur(14px)'}} />
        <path d={flamme(k, takt, 0, keim)} fill={STIL.himmelblauTief} opacity={0.3} style={{filter: 'blur(16px)'}} />
        <path d={flamme(k, takt, 0, keim)} fill={STIL.himmelblau} fillOpacity={0.2} stroke={STIL.himmelblauHell} strokeOpacity={0.95} strokeWidth={6} strokeLinejoin="round" />
        <path d={flamme(k, takt, 1, keim)} fill={STIL.himmelblauHell} fillOpacity={0.16} stroke={STIL.himmelblau} strokeOpacity={0.7} strokeWidth={4} strokeLinejoin="round" />
        <path d={flamme(k, takt, 2, keim)} fill={STIL.papier} opacity={0.16} style={{filter: 'blur(6px)'}} />
        {/* Funken steigen in der Huelle auf */}
        {Array.from({length: FUNKEN}, (_, i) => {
          const z = (was: string) => random(`${keim}-funke-${was}-${i}`);
          const dauer = 18 + Math.floor(z('d') * 18);
          const leben = ((frame + z('v') * dauer) % dauer) / dauer;
          const x = mitteX + (z('x') - 0.5) * (Math.min(k.b, k.h * 0.5) * 1.5 + 80);
          const y = fuss - leben * (k.h * 1.1 + 80);
          const g = (5 + 10 * z('g')) * Math.sin(Math.PI * leben);
          return <path key={i} d={`M${x},${y - g * 1.6}L${x + g * 0.6},${y}L${x},${y + g * 1.6}L${x - g * 0.6},${y}Z`} fill={i % 3 ? STIL.papier : STIL.himmelblauHell} />;
        })}
      </g>
    </svg>
  );
};
