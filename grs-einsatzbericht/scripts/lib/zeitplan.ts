import {FPS, SZENENLAENGE, ZEIT} from '../../src/config';
import type {Szene} from '../../src/typen';
import {istClip, type SkriptSzene} from './skript';
import {info, warne} from './werkzeug';
import {nackt, type Wort} from './whisper';

type Plan = Pick<Szene, 'von' | 'dauer' | 'nachlauf' | 'uebergang' | 'schnitte' | 'kachel' | 'wischer'>;

const EINER = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
const ZEHNER = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
const ZAHLWORT = new Map<string, string>([['eins', '1'], ['eine', '1'], ['einen', '1'], ['hundert', '100'], ['einhundert', '100']]);
for (let i = 0; i < 100; i++) {
  ZAHLWORT.set(i < 20 ? EINER[i] : `${i % 10 ? `${EINER[i % 10]}und` : ''}${ZEHNER[Math.floor(i / 10)]}`, String(i));
}
/** "Sechs" und "6" sollen gleich sein */
const vergleich = (s: string) => ZAHLWORT.get(nackt(s)) ?? nackt(s);

const abstand = (a: string, b: string) => {
  let zeile = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const neu = [i];
    for (let j = 1; j <= b.length; j++) {
      neu[j] = Math.min(zeile[j] + 1, neu[j - 1] + 1, zeile[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    zeile = neu;
  }
  return zeile[b.length];
};
/** Verzeiht kleine Verhoerer bei laengeren Woertern ("Köche" statt "Küche") */
const klingtWie = (a: string, b: string) =>
  a === b || abstand(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : Math.min(a.length, b.length) >= 5 ? 1 : 0);

/** Nummer des Wortes, an dem `phrase` beginnt */
export const findeStelle = (woerter: Wort[], phrase: string, ab: number): number | null => {
  const gesucht = phrase.split(/\s+/).map(vergleich).filter(Boolean);
  if (gesucht.length === 0) return null;
  for (const gleich of [(a: string, b: string) => a === b, klingtWie]) {
    for (let i = 0; i + gesucht.length <= woerter.length; i++) {
      if (woerter[i].von < ab) continue;
      if (gesucht.every((g, k) => gleich(vergleich(woerter[i + k].text), g))) return i;
    }
  }
  return null;
};

export const planeSzenen = (skript: SkriptSzene[], woerter: Wort[], storyEnde: number): Plan[] => {
  const n = skript.length;
  const frame = (sek: number) => Math.round(sek * FPS) + ZEIT.stimmeStart;

  // Steht das Vorher-Foto direkt davor schon im Vollbild, wird sofort gewischt (ohne neue Kachel)
  const direkt = skript.map((s, i) => Boolean(s.paar && i > 0 && skript[i - 1].typ === 'foto' && skript[i - 1].datei === s.paar));
  const laenge = skript.map((s, i) => {
    if (s.dauer) return {min: s.dauer * FPS, wunsch: s.dauer * FPS};
    if (s.paar) return direkt[i] ? SZENENLAENGE.wischerDirekt : SZENENLAENGE.wischer;
    if (s.zahl) return s.typ === 'foto' ? {min: 105, wunsch: 115} : SZENENLAENGE.zahl;
    return s.typ === 'foto' && (s.uebergang ?? 'kachel') === 'kachel' ? SZENENLAENGE.kachel : SZENENLAENGE[s.typ];
  });
  const summe = (von: number, bis: number, art: 'min' | 'wunsch') =>
    laenge.slice(von, bis).reduce((a, l) => a + l[art], 0);

  // 1. Feste Punkte: "bei" (Stichwort) und Zahlen, die im Text vorkommen
  const anker: {szene: number; frame: number}[] = [{szene: 0, frame: ZEIT.intro}];
  skript.forEach((s, i) => {
    if (i === 0) return;
    const phrase = s.bei ?? s.zahl;
    if (!phrase) return;
    const letzter = anker.at(-1)!;
    const stelle = findeStelle(woerter, phrase, (letzter.frame - ZEIT.stimmeStart) / FPS);
    if (stelle === null) {
      if (s.bei) warne(`Szene ${s.nr}: "${s.bei}" kommt im Text (nach der vorigen Szene) nicht vor – wird automatisch platziert.`);
      return;
    }
    const f = frame(woerter[stelle].von) - (s.zahl && !s.bei ? 8 : 3);
    // Fuer ein gewuenschtes Stichwort duerfen die Szenen davor/danach bis 10 % enger werden
    const eng = s.bei ? 0.9 : 1;
    const passt =
      f - letzter.frame >= summe(letzter.szene, i, 'min') * eng && storyEnde - f >= summe(i, n, 'min') * eng;
    // Automatische Zahlen-Anker duerfen den Rhythmus nicht zerreissen
    const rhythmus = s.bei || f - letzter.frame <= summe(letzter.szene, i, 'wunsch') * 2;
    if (passt && rhythmus) anker.push({szene: i, frame: f});
    else if (s.bei) warne(`Szene ${s.nr}: "${s.bei}" lässt sich zeitlich nicht treffen (zu viele Szenen davor oder danach).`);
  });
  anker.push({szene: n, frame: storyEnde});

  // 2. Dazwischen nach Wunschlaenge verteilen und auf Wortanfaenge einrasten
  const start: number[] = Array(n + 1).fill(storyEnde);
  for (let a = 0; a < anker.length - 1; a++) {
    const {szene: s0, frame: f0} = anker[a];
    const {szene: s1, frame: f1} = anker[a + 1];
    const platz = f1 - f0;
    const [min, wunsch] = [summe(s0, s1, 'min'), summe(s0, s1, 'wunsch')];
    // zwischen Minimum und Wunsch mischen, darueber/darunter gleichmaessig strecken/stauchen
    const m = wunsch > min ? Math.min(1, Math.max(0, (platz - min) / (wunsch - min))) : 1;
    const roh = laenge.slice(s0, s1).map((l) => l.min + (l.wunsch - l.min) * m);
    const faktor = platz / roh.reduce((x, y) => x + y, 0);
    let pos = f0;
    let f = f0;
    for (let i = s0; i < s1; i++) {
      start[i] = Math.round(f);
      pos += roh[i - s0] * faktor;
      f = pos;
      if (i + 1 < s1) {
        const spielraum = 10;
        const kandidaten = woerter
          .map((w, k) => ({f: frame(w.von) - 2, pause: k === 0 ? 1 : w.von - woerter[k - 1].bis}))
          .filter((w) => Math.abs(w.f - pos) <= spielraum && w.f - start[i] >= laenge[i].min * Math.min(1, faktor) - 4);
        const bester = kandidaten.sort(
          (x, y) => Math.abs(x.f - pos) - Math.min(0.4, x.pause) * 20 - (Math.abs(y.f - pos) - Math.min(0.4, y.pause) * 20),
        )[0];
        if (bester) f = bester.f;
      }
    }
  }

  const dauer = skript.map((_, i) => start[i + 1] - start[i]);
  const storySek = (storyEnde - ZEIT.intro) / FPS;
  const empfohlen = Math.round((storyEnde - ZEIT.intro) / (summe(0, n, 'wunsch') / n));
  info(`${n} Szenen auf ${storySek.toFixed(1)} s verteilt (Ø ${(storySek / n).toFixed(1)} s)`);
  if (storyEnde - ZEIT.intro < summe(0, n, 'min')) {
    warne(`Zu viele Szenen für die Länge der Aufnahme – alles wird gehetzt. Empfehlung: ca. ${empfohlen} Szenen.`);
  } else if (storyEnde - ZEIT.intro > summe(0, n, 'wunsch') * 1.45) {
    warne(`Wenig Material: Die Szenen stehen lange. Besser wären ca. ${empfohlen} Szenen.`);
  }

  // 3. Uebergaenge und Innenleben der Szenen
  // Harte Schnitte gibt es nur bei Zahlen (dort schlaegt die Tafel ein), sonst fliessen die Bilder ineinander
  const uebergang = skript.map((s, i): Szene['uebergang'] => {
    if (direkt[i]) return 'hart';
    if (i === 0 && s.typ === 'ki') return 'blur'; // aus dem Intro heraus
    if (s.uebergang) return s.uebergang === 'schnitt' ? 'hart' : s.uebergang;
    if (s.typ === 'foto') return 'kachel';
    return s.zahl ? 'hart' : 'blende';
  });

  return skript.map((s, i) => {
    const d = dauer[i];
    const enge = Math.min(1, d / laenge[i].min);
    const kachel =
      uebergang[i] === 'kachel'
        ? {
            rein: Math.round(ZEIT.kachelRein * enge),
            halt: Math.round(ZEIT.kachelHalt * enge),
            zoom: Math.round(ZEIT.kachelZoom * enge),
          }
        : undefined;
    const voll = kachel ? kachel.rein + kachel.halt + kachel.zoom : 0;

    let ruhig = voll; // ab hier passiert im Bild nichts Eigenes mehr
    let wischer: Szene['wischer'];
    if (s.paar) {
      const luft = Math.max(0, d - laenge[i].min);
      wischer = {
        start: voll + Math.round(ZEIT.wischerVorlauf * enge + Math.min(15, luft * 0.3)),
        dauer: Math.round(ZEIT.wischer * enge),
        sweep: Math.round(ZEIT.sweep * enge),
      };
      ruhig = wischer.start + wischer.dauer;
    }
    if (s.zahl) ruhig = Math.max(ruhig, ZEIT.zahlVerzoegerung + ZEIT.zahlRein + ZEIT.zahlHalt + ZEIT.zahlRaus);

    // Lange Standfotos bekommen Detail-Ausschnitte; Clips und 3D-Szenen bewegen sich selbst
    const schnitte: number[] = [];
    const rest = d - ruhig;
    if (s.typ === 'foto' && !istClip(s.datei) && rest > SZENENLAENGE.zwischenschnitt) {
      const teile = Math.max(2, Math.round(rest / SZENENLAENGE.zwischenschnitt));
      for (let k = 1; k < teile; k++) schnitte.push(Math.round(ruhig + (rest / teile) * k));
    }

    const naechster = uebergang[i + 1];
    const naechstesFoto = naechster === 'kachel' ? ZEIT.kachelRein + ZEIT.kachelHalt + ZEIT.kachelZoom + 2 : 0;
    return {
      von: start[i],
      dauer: d,
      nachlauf:
        naechster === 'blende' ? ZEIT.blende + 1 : naechster === undefined || naechster === 'blur' ? ZEIT.blurUebergang + 1 : naechstesFoto,
      uebergang: uebergang[i],
      schnitte,
      kachel,
      wischer,
    };
  });
};
