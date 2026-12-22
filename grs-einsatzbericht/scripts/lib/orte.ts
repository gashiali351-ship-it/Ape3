import {FLAECHEN} from '../../src/daten/muenchen';

/** Umgangssprachliche Viertel -> Gebiet auf der Karte. Bezirksnamen selbst werden automatisch erkannt. */
const VIERTEL: Record<string, string[]> = {
  altstadt: ['Altstadt-Lehel'],
  innenstadt: ['Altstadt-Lehel'],
  zentrum: ['Altstadt-Lehel'],
  westend: ['Schwanthalerhöhe'],
  theresienhöhe: ['Schwanthalerhöhe'],
  glockenbach: ['Ludwigsvorstadt-Isarvorstadt'],
  glockenbachviertel: ['Ludwigsvorstadt-Isarvorstadt'],
  gärtnerplatz: ['Ludwigsvorstadt-Isarvorstadt'],
  gärtnerplatzviertel: ['Ludwigsvorstadt-Isarvorstadt'],
  schlachthofviertel: ['Ludwigsvorstadt-Isarvorstadt'],
  giesing: ['Obergiesing-Fasangarten', 'Untergiesing-Harlaching'],
  neuperlach: ['Ramersdorf-Perlach'],
  waldperlach: ['Ramersdorf-Perlach'],
  waldtrudering: ['Trudering-Riem'],
  messestadt: ['Trudering-Riem'],
  oberföhring: ['Bogenhausen'],
  arabellapark: ['Bogenhausen'],
  herzogpark: ['Bogenhausen'],
  denning: ['Bogenhausen'],
  englschalking: ['Bogenhausen'],
  daglfing: ['Bogenhausen'],
  johanneskirchen: ['Bogenhausen'],
  gern: ['Neuhausen-Nymphenburg'],
  olympiapark: ['Milbertshofen-Am Hart'],
  olympiadorf: ['Milbertshofen-Am Hart'],
  oberwiesenfeld: ['Milbertshofen-Am Hart'],
  freiham: ['Aubing-Lochhausen-Langwied'],
  neuaubing: ['Aubing-Lochhausen-Langwied'],
  großhadern: ['Hadern'],
  blumenau: ['Hadern'],
  werksviertel: ['Berg am Laim'],
  mittersendling: ['Sendling-Westpark'],
};

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase('de-DE').replace(/[\s\-–.]+/g, ' ').trim();

/** Liefert Indizes in FLAECHEN oder null, wenn der Ort unbekannt ist. */
export const findeOrt = (ort: string): number[] | null => {
  const o = norm(ort).replace(/^münchen (?=.)/, '');
  const waehle = (test: (name: string) => boolean) =>
    FLAECHEN.flatMap((f, i) => (f.kind !== 'wald' && test(norm(f.name)) ? [i] : []));

  const genau = waehle((n) => n === o);
  if (genau.length) return genau.slice(0, 1);

  if (VIERTEL[o]) return waehle((n) => VIERTEL[o].some((z) => norm(z) === n));

  // Teil eines Doppelbezirks ("Haidhausen" -> Au-Haidhausen) oder Kurzform ("Garching" -> Garching bei München)
  const teil = FLAECHEN.flatMap((f, i) => {
    if (f.kind === 'wald' || f.kind === 'extra') return [];
    const teile = f.name.split('-').map(norm);
    return teile.includes(o) || norm(f.name).startsWith(`${o} `) ? [i] : [];
  });
  return teil.length ? teil.slice(0, 1) : null;
};
