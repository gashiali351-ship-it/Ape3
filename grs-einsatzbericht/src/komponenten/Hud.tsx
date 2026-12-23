import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {BREITE, FARBEN, MARKE, SAFE, ZEIT} from '../config';
import type {VideoDaten} from '../typen';

const GEKLEMMT = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
export const SEGMENTE = 5;
const RAND = 36;
const WECHSEL = 12;

/** Nachrichten-Overlay oben. Alles liegt knapp unterhalb der oberen Safe-Zone. */
export const Hud: React.FC<{video: VideoDaten}> = ({video}) => {
  const lokal = useCurrentFrame();
  const frame = lokal + video.introFrames;
  const ende = video.storyEnde - video.introFrames;

  const sichtbar =
    interpolate(lokal, [0, 10], [0, 1], GEKLEMMT) *
    interpolate(lokal, [ende, ende + ZEIT.blurUebergang], [1, 0], GEKLEMMT);
  const fortschritt = Math.min(1, frame / video.storyEnde) * SEGMENTE;

  // Ortswechsel finden
  const nr = Math.max(0, video.szenen.findLastIndex((s) => frame >= s.von));
  const ort = video.szenen[nr].ort;
  let wechselBei = 0;
  let alterOrt: string | null = null;
  for (let i = nr; i > 0; i--) {
    if (video.szenen[i - 1].ort !== ort) {
      wechselBei = video.szenen[i].von;
      alterOrt = video.szenen[i - 1].ort;
      break;
    }
  }
  const slide = alterOrt
    ? interpolate(frame - wechselBei, [0, WECHSEL], [0, 1], {...GEKLEMMT, easing: Easing.inOut(Easing.cubic)})
    : 1;

  return (
    <HudRahmen links={`${MARKE.rubrik}  ${video.datum}`} fortschritt={fortschritt} sichtbar={sichtbar}>
      {alterOrt && slide < 1 ? <Ort name={alterOrt} y={-slide * 48} deckkraft={1 - slide} /> : null}
      <Ort name={ort} y={(1 - slide) * 48} deckkraft={slide} />
    </HudRahmen>
  );
};

/** Fortschrittsleiste und Textzeile. `fortschritt` in Segmenten, rechts steht `children`. */
export const HudRahmen: React.FC<{links: string; fortschritt: number; sichtbar: number; children: React.ReactNode}> = ({links, fortschritt, sichtbar, children}) => (
    <div style={{position: 'absolute', inset: 0, opacity: sichtbar}}>
      <div style={{position: 'absolute', top: SAFE.oben, left: RAND, width: BREITE - 2 * RAND, display: 'flex', gap: 8}}>
        {Array.from({length: SEGMENTE}, (_, i) => (
          <div
            key={i}
            style={{flex: 1, height: 6, borderRadius: 3, background: 'rgba(190,200,212,0.3)', overflow: 'hidden'}}
          >
            <div
              style={{
                width: `${Math.min(1, Math.max(0, fortschritt - i)) * 100}%`,
                height: '100%',
                borderRadius: 3,
                background: FARBEN.akzent,
              }}
            />
          </div>
        ))}
      </div>

      <div
        style={{
          position: 'absolute',
          top: SAFE.oben + 22,
          left: SAFE.links,
          right: SAFE.rechts,
          height: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          textShadow: '0 2px 10px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{fontSize: 24, fontWeight: 600, letterSpacing: 2, opacity: 0.8, whiteSpace: 'pre'}}>
          {links}
        </div>
        <div style={{position: 'relative', height: 48, flex: 1, overflow: 'hidden'}}>
          {children}
        </div>
      </div>
    </div>
);

export const Ort: React.FC<{name: string; y: number; deckkraft: number}> = ({name, y, deckkraft}) => (
  <div
    style={{
      position: 'absolute',
      right: 0,
      top: 0,
      height: 48,
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      transform: `translateY(${y}px)`,
      opacity: deckkraft,
    }}
  >
    <div style={{width: 4, height: 34, background: FARBEN.akzent, boxShadow: '0 0 12px rgba(var(--akzent-rgb),0.8)'}} />
    <div style={{fontSize: name.length > 16 ? 25 : 33, fontWeight: 700, letterSpacing: 1, whiteSpace: 'nowrap'}}>{name}</div>
  </div>
);
