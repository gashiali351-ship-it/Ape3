import {useLayoutEffect, useMemo, useRef} from 'react';
import {AbsoluteFill, Easing, interpolate, random, useCurrentFrame} from 'remotion';
import {FARBEN} from '../config';
import {FLAECHEN, ISAR, LICHTER, STADTGRENZE} from '../daten/muenchen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
/** Groesser als das Video, damit durch die Neigung keine Ecken leer bleiben. */
const B = 1700;
const H = 2700;

/** Weicher Leuchtpunkt, einmal vorgezeichnet und dann tausendfach gestempelt. */
const stempel = (farbe: string) => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const k = c.getContext('2d')!;
  const g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${farbe},1)`);
  g.addColorStop(0.13, `rgba(${farbe},0.85)`);
  g.addColorStop(0.24, `rgba(${farbe},0.26)`);
  g.addColorStop(0.55, `rgba(${farbe},0.06)`);
  g.addColorStop(1, `rgba(${farbe},0)`);
  k.fillStyle = g;
  k.fillRect(0, 0, 64, 64);
  return c;
};

/** Stilisierte Nachtkarte von Muenchen, zoomt langsam auf das Zielgebiet. */
export const Nachtkarte: React.FC<{ziel: number[]; dauer: number}> = ({ziel, dauer}) => {
  const frame = useCurrentFrame();
  const canvas = useRef<HTMLCanvasElement>(null);

  const lichter = useMemo(() => [stempel('255,206,140'), stempel('150,218,255')], []);

  const zielgebiet = useMemo(() => {
    const flaechen = ziel.map((i) => FLAECHEN[i]);
    if (flaechen.length === 0) return {cx: 0, cy: 0, r: 13};
    const x0 = Math.min(...flaechen.map((f) => f.cx - f.r));
    const x1 = Math.max(...flaechen.map((f) => f.cx + f.r));
    const y0 = Math.min(...flaechen.map((f) => f.cy - f.r));
    const y1 = Math.max(...flaechen.map((f) => f.cy + f.r));
    return {cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: Math.max(x1 - x0, y1 - y0) / 2};
  }, [ziel]);

  // Kamera: Massstab in px pro km, exponentiell interpoliert = gleichmaessig wirkender Zoom
  const p = interpolate(frame, [0, dauer + 10], [0, 1], {...GEKLEMMT, easing: Easing.bezier(0.3, 0, 0.35, 1)});
  const m0 = 40;
  const m1 = Math.min(190, 400 / zielgebiet.r);
  const m = m0 * Math.pow(m1 / m0, p);
  // Mittelpunkt so mitfuehren, dass der Zoom geradlinig auf das Ziel zulaeuft
  const q = m1 === m0 ? p : (1 - m0 / m) / (1 - m0 / m1);
  const kx = zielgebiet.cx * q;
  const ky = zielgebiet.cy * q;

  useLayoutEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, B, H);
    c.globalCompositeOperation = 'lighter';
    const groesse = Math.pow(m / m0, 0.55);

    for (let i = 0; i < LICHTER.length; i += 4) {
      const x = B / 2 + (LICHTER[i] - kx) * m;
      const y = H / 2 + (LICHTER[i + 1] - ky) * m;
      if (x < -20 || x > B + 20 || y < -20 || y > H + 20) continue;
      const r = LICHTER[i + 2] * 1.25 * groesse;
      const zufall = random(i);
      const flackern = 0.72 + 0.28 * Math.sin(frame * (0.08 + zufall * 0.16) + zufall * 40);
      c.globalAlpha = (0.35 + 0.65 * zufall) * flackern;
      const d = r * 11;
      c.drawImage(lichter[LICHTER[i + 3]], x - d / 2, y - d / 2, d, d);
    }
    c.globalAlpha = 1;
  }, [frame, m, kx, ky, lichter]);

  const zeichnen = interpolate(frame, [4, 40], [0, 1], {...GEKLEMMT, easing: Easing.inOut(Easing.cubic)});
  const fuellung = interpolate(frame, [26, 48], [0, 1], GEKLEMMT) * (0.85 + 0.15 * Math.sin(frame * 0.18));
  const kamera = `translate(${B / 2} ${H / 2}) scale(${m}) translate(${-kx} ${-ky})`;
  const px = (n: number) => n / m;

  return (
    <AbsoluteFill style={{background: FARBEN.tief, overflow: 'hidden', perspective: 1900}}>
      <div
        style={{
          position: 'absolute',
          left: (1080 - B) / 2,
          top: (1920 - H) / 2,
          width: B,
          height: H,
          transform: `rotateX(${interpolate(p, [0, 1], [30, 20])}deg) rotateZ(${interpolate(p, [0, 1], [-5, 1])}deg)`,
          background: `radial-gradient(circle at ${B / 2 - kx * m}px ${H / 2 - ky * m}px, #17375c 0%, #0f2440 ${8 * m}px, #081325 ${17 * m}px, #050b16 ${26 * m}px)`,
        }}
      >
        <svg width={B} height={H} style={{position: 'absolute', inset: 0}}>
          <g transform={kamera} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {FLAECHEN.map((f, i) =>
              f.kind === 'extra' ? null : (
                <path
                  key={i}
                  d={f.d}
                  fill={f.kind === 'wald' ? 'rgba(10,34,30,0.55)' : f.kind === 'bezirk' ? 'rgba(var(--akzent-rgb),0.035)' : 'none'}
                  stroke={f.kind === 'bezirk' ? 'rgba(130,190,230,0.3)' : 'rgba(120,160,200,0.13)'}
                  strokeWidth={px(f.kind === 'bezirk' ? 1.6 : 1.2)}
                />
              ),
            )}
            <path d={ISAR} stroke="rgba(52,120,176,0.35)" strokeWidth={px(6) + 0.09} />
            <path d={ISAR} stroke="rgba(96,170,220,0.55)" strokeWidth={px(1.5) + 0.03} />
            <path d={STADTGRENZE} stroke="rgba(150,205,240,0.5)" strokeWidth={px(2.2)} />
          </g>
        </svg>
        <canvas ref={canvas} width={B} height={H} style={{position: 'absolute', inset: 0}} />
        <svg width={B} height={H} style={{position: 'absolute', inset: 0}}>
          <defs>
            <filter id="leuchten" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={px(13)} />
            </filter>
          </defs>
          <g transform={kamera} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {ziel.map((i) => {
              const linie = {
                d: FLAECHEN[i].d,
                pathLength: 1,
                strokeDasharray: `${zeichnen} 1`,
                stroke: FARBEN.akzent,
              };
              return (
                <g key={i}>
                  <path d={FLAECHEN[i].d} fill={FARBEN.akzent} opacity={fuellung * 0.17} />
                  <path {...linie} strokeWidth={px(20)} opacity={0.75} filter="url(#leuchten)" />
                  <path {...linie} strokeWidth={px(5)} />
                  <path {...linie} style={{stroke: 'color-mix(in srgb, var(--akzent) 8%, white)'}} strokeWidth={px(1.8)} />
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {/* Dunst am Horizont */}
      <AbsoluteFill
        style={{background: 'linear-gradient(180deg, rgba(5,11,22,0.85) 0%, rgba(5,11,22,0) 34%, rgba(5,11,22,0) 72%, rgba(5,11,22,0.8) 100%)'}}
      />
    </AbsoluteFill>
  );
};
