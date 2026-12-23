import {AUDIO, FPS} from '../../src/config';
import type {SkriptSzene} from './skript';
import {RATE, type Stereo} from './ton';
import {findePausen} from './takt';
import {info, warne} from './werkzeug';
import type {Wort} from './whisper';
import {findeStelle} from './zeitplan';

/** Ein behaltenes Stueck der Aufnahme (Sekunden), danach `stille` Sekunden Pause */
type Stueck = {von: number; bis: number; stille: number};

/**
 * Schneidet die Sprachaufnahme, ohne ein Wort anzufassen:
 * - lange Sprechpausen werden auf `pauseMax` gekuerzt
 * - Saetze aus "weglassen" fallen weg
 * - vor Szenen mit "pause" schweigt die Stimme so lange, wie dort steht
 * Die Wortzeiten wandern mit.
 */
export const schneideStimme = (spur: Stereo, woerter: Wort[], skript: SkriptSzene[], weglassen: string[], pauseMax = AUDIO.pauseMax): {spur: Stereo; woerter: Wort[]} => {
  const [l, r] = spur;
  const dauer = l.length / RATE;
  const pausen = findePausen(l, RATE, 1).filter((p) => p.von > 0 && p.bis < dauer);
  /** Die Pause, an deren Ende dieses Wort beginnt */
  const pauseVor = (t: number) =>
    pausen.filter((p) => Math.abs(p.bis - t) < 0.4).sort((a, b) => Math.abs(a.bis - t) - Math.abs(b.bis - t))[0] ?? {von: t, bis: t};

  // Weggelassene Saetze: von der Pause davor bis zur Pause danach. Die Pause danach bleibt stehen.
  const raus = weglassen.flatMap((satz) => {
    const i = findeStelle(woerter, satz, 0);
    if (i === null) {
      warne(`"weglassen": "${satz}" kommt in der Aufnahme nicht vor.`);
      return [];
    }
    const naechstes = woerter[i + satz.trim().split(/\s+/).length];
    return [{von: pauseVor(woerter[i].von).von, bis: naechstes ? pauseVor(naechstes.von).von : dauer}];
  });

  const wunsch = new Map<number, number>();
  let ab = 0;
  for (const s of skript) {
    const i = s.bei ? findeStelle(woerter, s.bei, ab) : null;
    if (i === null) continue;
    ab = woerter[i].von;
    if (s.pause) wunsch.set(pauseVor(ab).bis, s.pause);
  }

  // Alle Schnittstellen der Reihe nach: [von, bis) faellt weg, dafuer kommt `stille` hinein
  const schnitte = [
    ...raus.map((x) => ({...x, stille: 0})),
    ...pausen
      .filter((p) => !raus.some((x) => p.von >= x.von && p.bis <= x.bis))
      .map((p) => ({...p, stille: wunsch.get(p.bis) ?? Math.min(p.bis - p.von, pauseMax)})),
    ...[...wunsch].filter(([t]) => !pausen.some((p) => p.bis === t)).map(([t, stille]) => ({von: t, bis: t, stille})),
  ].sort((a, b) => a.von - b.von || a.bis - b.bis);

  const stuecke: Stueck[] = [];
  let pos = 0;
  for (const s of schnitte) {
    stuecke.push({von: pos, bis: Math.max(pos, s.von), stille: s.stille});
    pos = Math.max(pos, s.bis);
  }
  stuecke.push({von: pos, bis: dauer, stille: 0});

  // Zusammensetzen, jede Kante 4 ms weich, damit nichts knackt
  const n = (sek: number) => Math.round(sek * RATE);
  const kante = n(0.004);
  const laenge = stuecke.reduce((a, s) => a + n(s.bis) - n(s.von) + n(s.stille), 0);
  const neu = [l, r].map((quelle) => {
    const ziel = new Float32Array(laenge);
    let z = 0;
    for (const s of stuecke) {
      const [a, b] = [n(s.von), n(s.bis)];
      for (let i = a; i < b; i++) ziel[z + i - a] = quelle[i] * Math.min(1, a === 0 ? 1 : (i - a) / kante, (b - i) / kante);
      z += b - a + n(s.stille);
    }
    return ziel;
  }) as Stereo;

  /** Zeit in der Originalaufnahme -> Zeit in der geschnittenen */
  const zeit = (t: number) => {
    let z = 0;
    let davor = {bis: 0, stille: 0};
    for (const s of stuecke) {
      // mitten in einer Pause: gleicher Abstand zum naeheren Rand, damit ein Wort nie auf die falsche Seite rutscht
      if (t < s.von) return t - davor.bis < s.von - t ? z - davor.stille + Math.min(t - davor.bis, davor.stille) : z - Math.min(s.von - t, davor.stille);
      if (t <= s.bis) return z + t - s.von;
      z += s.bis - s.von + s.stille;
      davor = s;
    }
    return z;
  };
  const rund = (x: number) => Math.round(x * 1000) / 1000;
  const bleibt = woerter.filter((w) => !raus.some((x) => (w.von + w.bis) / 2 > x.von && (w.von + w.bis) / 2 < x.bis));
  const neueWoerter = bleibt.map((w, i) => {
    const von = zeit(w.von);
    // Wortende nie in die Pause dahinter ziehen
    const naechstes = bleibt[i + 1];
    const bis = Math.max(von + 1 / FPS, Math.min(zeit(w.bis), naechstes ? zeit(naechstes.von) : laenge / RATE));
    return {...w, von: rund(von), bis: rund(bis)};
  });
  info(`Aufnahme geschnitten: ${dauer.toFixed(1)} s -> ${(laenge / RATE).toFixed(1)} s`);
  return {spur: neu, woerter: neueWoerter};
};
