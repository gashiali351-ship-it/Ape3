import * as THREE from 'three';
import {SCHRIFT} from '../config';

let logo: HTMLImageElement | null = null;
/** Muss einmal vor dem Aufbau der Szenen laufen. */
export const ladeLogo = async (src: string) => {
  const bild = new Image();
  bild.src = src;
  await bild.decode();
  logo = bild;
};

/**
 * Das echte Logo als Textur. `hell` = einfarbig weiss (Shirt, Muetze), sonst dunkel mit blauem R (Wagen).
 */
export const schriftzug = ({hell, unterzeile}: {hell: boolean; unterzeile?: string}) => {
  if (!logo) throw new Error('ladeLogo() fehlt');
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = unterzeile ? 555 : 427;
  const k = c.getContext('2d', {willReadFrequently: true})!;
  const f = Math.min(1000 / logo.width, 400 / logo.height);
  const [b, h] = [logo.width * f, logo.height * f];
  k.drawImage(logo, (1024 - b) / 2, 213 - h / 2, b, h);
  const d = k.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const [r, g, bl] = [d.data[i], d.data[i + 1], d.data[i + 2]];
    const farbig = Math.min(1, (Math.max(r, g, bl) - Math.min(r, g, bl)) / 90);
    [255, 255, 255].forEach((weiss, n) => {
      const ziel = hell ? weiss : [22, 32, 43][n];
      d.data[i + n] = hell ? ziel : ziel + (d.data[i + n] - ziel) * farbig;
    });
  }
  k.putImageData(d, 0, 0);
  if (unterzeile) {
    k.font = `600 66px ${SCHRIFT}, sans-serif`;
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    k.fillStyle = '#16202b';
    k.fillText(unterzeile, 512, 488);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** Deckende Bildpunkte des hellen Schriftzugs als [u, v] mit v = 0 unten, gleichmaessig ausgeduennt */
export const schriftpunkte = (abstand: number): [number, number][] => {
  const c = schriftzug({hell: true}).image as HTMLCanvasElement;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const aus: [number, number][] = [];
  for (let y = abstand / 2; y < c.height; y += abstand) {
    for (let x = abstand / 2; x < c.width; x += abstand) {
      if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 140) aus.push([x / c.width, 1 - y / c.height]);
    }
  }
  return aus;
};
