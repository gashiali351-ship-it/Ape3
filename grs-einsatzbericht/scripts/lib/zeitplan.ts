import {FPS, SZENENLAENGE, ZEIT} from '../../src/config';
import type {Szene, UntertitelBlock} from '../../src/typen';
import {istClip, type SkriptSzene} from './skript';
import {Bedienfehler, info, warne} from './werkzeug';
import {nackt, type Wort} from './whisper';

type Plan = Pick<Szene, 'von' | 'dauer' | 'nachlauf' | 'uebergang' | 'schnitte' | 'kachel' | 'wischer' | 'zahlAb'>;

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

const findeStelle = (woerter: Wort[], phrase: string, ab: number): number | null => {
  const gesucht = phrase.split(/\s+/).map(vergleich).filter(Boolean);
  if (gesucht.length === 0) return null;
  for (const gleich of [(a: string, b: string) => a === b, klingtWie]) {
    for (let i = 0; i + gesucht.length <= woerter.length; i++) {
      if (woerter[i].von < ab) continue;
      if (gesucht.every((g, k) => gleich(vergleich(woerter[i + k].text), g))) return woerter[i].von;
    }
  }
  return null;
};

/** Satzende: danach beginnt im Untertitel ein neuer Satz */
const SATZENDE = /[.!?…]["“”»«]?$/;

/** Eine Stelle, an der der Untertitel springt. satz = dort beginnt ein neuer Satz. */
export type Schnittstelle = {f: number; satz: boolean; text: string};

export const schnittstellen = (bloecke: UntertitelBlock[]): Schnittstelle[] =>
  bloecke.map((b, i) => ({
    f: b.von,
    satz: i === 0 || SATZENDE.test(bloecke[i - 1].woerter.at(-1)?.text ?? ''),
    text: b.woerter.map((w) => w.text).join(' '),
  }));

/** Das Intro endet mit einem Satzanfang, wenn einer in der Naehe liegt: Auch der erste Clip kommt mit einem neuen Satz. */
export const rasteIntro = (stellen: Schnittstelle[]): number => {
  const nah = stellen
    .filter((s) => s.satz && s.f >= ZEIT.intro - 15 && s.f <= ZEIT.intro + 45)
    .sort((x, y) => Math.abs(x.f - ZEIT.intro) - Math.abs(y.f - ZEIT.intro))[0];
  return nah ? nah.f : ZEIT.intro;
};

/** Schnitt mitten im Satz: nur wenn es mehr Szenen als Saetze gibt */
const MITTEN_IM_SATZ = 40;

/**
 * Verteilt die Szenen auf die Sprachaufnahme.
 * Regel: Der Clip wechselt genau dann, wenn der Untertitel zum naechsten Satz springt.
 * "bei" legt fest, mit welchem Satz eine Szene beginnt; alle anderen Szenen bekommen den Satzanfang,
 * der ihre Laenge am naechsten an die Wunschlaenge bringt.
 */
export const planeSzenen = (
  skript: SkriptSzene[],
  woerter: Wort[],
  stellen: Schnittstelle[],
  storyStart: number,
  storyEnde: number,
): Plan[] => {
  const n = skript.length;
  const frame = (sek: number) => Math.round(sek * FPS) + ZEIT.stimmeStart;

  // Steht das Vorher-Foto direkt davor schon im Panel, wird sofort gewischt (ohne neue Kachel)
  const direkt = skript.map((s, i) => Boolean(s.paar && i > 0 && skript[i - 1].typ === 'foto' && skript[i - 1].datei === s.paar));
  const laenge = skript.map((s, i) => {
    if (s.dauer) return {min: s.dauer * FPS, wunsch: s.dauer * FPS};
    if (s.paar) return direkt[i] ? SZENENLAENGE.wischerDirekt : SZENENLAENGE.wischer;
    if (s.typ === 'foto') return s.zahl ? {min: 105, wunsch: 115} : SZENENLAENGE.foto;
    return s.zahl ? SZENENLAENGE.zahl : SZENENLAENGE.clip;
  });
  const summe = (von: number, bis: number, art: 'min' | 'wunsch') =>
    laenge.slice(von, bis).reduce((a, l) => a + l[art], 0);

  // Moegliche Schnitte: jeder Sprung des Untertitels, mit etwas Abstand zu Intro und Outro
  const kand = stellen.filter((c) => c.f >= storyStart + 20 && c.f <= storyEnde - 20);
  const K = kand.length;
  if (n - 1 > K) {
    throw new Bedienfehler(
      `Zu viele Szenen: ${n} Szenen, aber der Untertitel springt nur ${K}-mal (${kand.filter((c) => c.satz).length} Satzanfänge).\n` +
        `  Höchstens ${kand.filter((c) => c.satz).length + 1} Szenen, wenn jeder Schnitt auf einen Satzanfang fallen soll.`,
    );
  }

  // 1. Feste Punkte: "bei" (Stichwort) und Zahlen, die im Text vorkommen -> der Satz, in dem sie fallen
  const fest: (number | undefined)[] = Array(n).fill(undefined);
  let letzter = {szene: 0, k: -1};
  skript.forEach((s, i) => {
    if (i === 0) return;
    const phrase = s.bei ?? s.zahl;
    if (!phrase) return;
    const ab = letzter.k >= 0 ? kand[letzter.k].f : storyStart;
    const stelle = findeStelle(woerter, phrase, (ab - ZEIT.stimmeStart) / FPS);
    if (stelle === null) {
      if (s.bei) warne(`Szene ${s.nr}: "${s.bei}" kommt im Text (nach der vorigen Szene) nicht vor – wird automatisch platziert.`);
      return;
    }
    const f = frame(stelle);
    // genug Spruenge davor und danach fuer die uebrigen Szenen?
    const passt = (k: number) => k >= 0 && k - letzter.k >= i - letzter.szene && K - 1 - k >= n - 1 - i;
    const imSatz = kand.findLastIndex((c) => c.satz && c.f <= f + 1);
    const imBlock = kand.findLastIndex((c) => c.f <= f + 1);
    const k = [imSatz, imBlock].find(passt);
    if (k === undefined) {
      if (s.bei) warne(`Szene ${s.nr}: "${s.bei}" lässt sich zeitlich nicht treffen (zu viele Szenen davor oder danach).`);
      return;
    }
    if (!s.bei) {
      // Zahlen ohne Stichwort duerfen den Rhythmus nicht zerreissen und nie mitten in den Satz schneiden
      const abstand = kand[k].f - ab;
      if (!kand[k].satz || abstand > summe(letzter.szene, i, 'wunsch') * 2 || abstand < summe(letzter.szene, i, 'min') * 0.6) return;
    }
    fest[i] = k;
    letzter = {szene: i, k};
  });

  // 2. Alle anderen: die Aufteilung, bei der jede Szene ihrer Wunschlaenge am naechsten kommt
  const kosten = (i: number, d: number) => {
    const {min, wunsch} = laenge[i];
    return ((d - wunsch) / wunsch) ** 2 + (d < min ? ((min - d) / min) ** 2 * 6 : 0);
  };
  const gesamt: number[][] = Array.from({length: n}, () => Array(K).fill(Infinity));
  const vorher: number[][] = Array.from({length: n}, () => Array(K).fill(-1));
  for (let i = 1; i < n; i++) {
    for (let k = i - 1; k <= K - n + i; k++) {
      if (fest[i] !== undefined && fest[i] !== k) continue;
      const strafe = kand[k].satz ? 0 : MITTEN_IM_SATZ;
      if (i === 1) {
        gesamt[1][k] = kosten(0, kand[k].f - storyStart) + strafe;
        continue;
      }
      for (let j = i - 2; j < k; j++) {
        if (gesamt[i - 1][j] === Infinity) continue;
        const c = gesamt[i - 1][j] + kosten(i - 1, kand[k].f - kand[j].f) + strafe;
        if (c < gesamt[i][k]) {
          gesamt[i][k] = c;
          vorher[i][k] = j;
        }
      }
    }
  }
  const wahl: number[] = Array(n).fill(-1);
  if (n > 1) {
    let bestes = Infinity;
    for (let k = 0; k < K; k++) {
      const c = gesamt[n - 1][k] + kosten(n - 1, storyEnde - kand[k].f);
      if (c < bestes) [bestes, wahl[n - 1]] = [c, k];
    }
    for (let i = n - 1; i > 1; i--) wahl[i - 1] = vorher[i][wahl[i]];
  }
  const start = [storyStart, ...wahl.slice(1).map((k) => kand[k].f), storyEnde];

  const dauer = skript.map((_, i) => start[i + 1] - start[i]);
  const storySek = (storyEnde - storyStart) / FPS;
  const saetze = kand.filter((c) => c.satz).length + 1;
  info(`${n} Szenen auf ${storySek.toFixed(1)} s und ${saetze} Sätze verteilt (Ø ${(storySek / n).toFixed(1)} s) – jeder Schnitt sitzt auf einem Untertitel-Sprung`);
  skript.forEach((s, i) => {
    if (i > 0 && !kand[wahl[i]].satz) {
      warne(`Szene ${s.nr} beginnt mitten im Satz (bei „${kand[wahl[i]].text}“): Hier gibt es mehr Szenen als Sätze. Eine Szene weniger, und der Schnitt sitzt auf dem Satzanfang.`);
    } else if (dauer[i] < FPS * 1.3) {
      warne(`Szene ${s.nr} ist nur ${(dauer[i] / FPS).toFixed(1)} s lang – der Satz ist sehr kurz. Mit der nächsten Szene zusammenlegen oder "bei" versetzen.`);
    }
  });
  if (n > saetze) {
    warne(`${n} Szenen, aber nur ${saetze} Sätze: Nicht jeder Schnitt kann auf einen Satzanfang fallen.`);
  } else if (storyEnde - storyStart > summe(0, n, 'wunsch') * 1.45) {
    const empfohlen = Math.min(saetze, Math.round((storyEnde - storyStart) / (summe(0, n, 'wunsch') / n)));
    if (empfohlen > n) warne(`Wenig Material: Die Szenen stehen lange. Besser wären ca. ${empfohlen} Szenen.`);
  }

  // 3. Uebergaenge und Innenleben der Szenen
  // Clips wechseln mit einem Schnitt, genau auf dem Sprung des Untertitels. Fotos fliegen als Kachel rein.
  const uebergang = skript.map((s, i): Szene['uebergang'] => {
    if (direkt[i]) return 'hart';
    if (i === 0 && s.typ === 'clip') return 'blur'; // aus dem Intro heraus
    if (s.uebergang) return s.uebergang === 'schnitt' ? 'hart' : s.uebergang;
    return s.typ === 'foto' ? 'kachel' : 'hart';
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
    // fehlt eines der beiden Fotos, steht dort ein Platzhalter: dann gibt es nichts zu wischen
    if (s.paar && !s.fehlt && !s.paarFehlt) {
      const luft = Math.max(0, d - laenge[i].min);
      wischer = {
        start: voll + Math.round(ZEIT.wischerVorlauf * enge + Math.min(15, luft * 0.3)),
        dauer: Math.round(ZEIT.wischer * enge),
        sweep: Math.round(ZEIT.sweep * enge),
      };
      ruhig = wischer.start + wischer.dauer;
    }
    // Die Zahl schlaegt ein, wenn der Untertitel zu dem Satzteil springt, in dem sie faellt ("Der Auftrag heute: | eine Spuele.")
    let zahlAb = 0;
    if (s.zahl) {
      const ab = (start[i] - ZEIT.stimmeStart) / FPS - 0.05;
      const gesprochen = findeStelle(woerter, s.zahl, ab) ?? findeStelle(woerter, s.zahl.trim().split(/\s+/).at(-1)!, ab);
      const f = gesprochen === null ? -1 : frame(gesprochen);
      const sprung = stellen.findLast((c) => c.f <= f + 1 && c.f >= start[i]);
      const spaet = sprung ? sprung.f - start[i] : 0;
      // nur wenn die Zahl danach noch stehen kann
      if (f < start[i] + d && spaet >= 6 && d - spaet >= ZEIT.zahlVerzoegerung + ZEIT.zahlRein + 24) zahlAb = spaet;
      ruhig = Math.max(ruhig, zahlAb + ZEIT.zahlVerzoegerung + ZEIT.zahlRein + ZEIT.zahlHalt + ZEIT.zahlRaus);
    }

    // Lange Standfotos bekommen Detail-Ausschnitte; Clips bewegen sich selbst
    const schnitte: number[] = [];
    const rest = d - ruhig;
    if (s.typ === 'foto' && !s.fehlt && !istClip(s.datei) && rest > SZENENLAENGE.zwischenschnitt) {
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
      zahlAb,
    };
  });
};
