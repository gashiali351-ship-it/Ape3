import * as THREE from 'three';
import {blinzeln, type Pose} from './figur';
import type {Bau} from './werkstatt';

/** Fenster als echtes Loch in der Wand: Breite, Unter- und Oberkante */
export type Oeffnung = {breit: number; unten: number; oben: number; ohneLampe?: boolean};

/** Kuechenraum hinter der Figur (Kamera steht an der Fliesenwand und schaut in den Raum) */
export const raum = (b: Bau, mitTuer = false, offen?: Oeffnung) => {
  b.himmel(0xffeedd, 0x4a4a4a, 0.6);
  b.boden(b.mat(0x7b6048, 0.5), 9, 9, -2);
  const fx = mitTuer ? 1.42 : 1.05;
  if (mitTuer) {
    const wand = b.mat(0x8c98a3, 0.95);
    const [l, r] = [-0.44, 0.46];
    b.kasten(4.5 + l, 3.4, 0.2, wand, (l - 4.5) / 2, 1.7, -3.4);
    b.kasten(4.5 - r, 3.4, 0.2, wand, (r + 4.5) / 2, 1.7, -3.4);
    b.kasten(r - l, 1.3, 0.2, wand, (l + r) / 2, 2.75, -3.4);
    const zarge = b.mat(0xeef1f3, 0.5);
    for (const x of [l, r]) b.kasten(0.07, 2.13, 0.26, zarge, x, 1.06, -3.4);
    b.kasten(r - l + 0.07, 0.07, 0.26, zarge, (l + r) / 2, 2.12, -3.4);
    // dahinter der helle Flur
    b.kasten(3, 3, 0.1, b.mat(0xc9b79e, 0.95), 0, 1.5, -6.4);
    b.boden(b.mat(0x6e4f35, 0.45), 3, 3, -5);
    b.punkt(0xffc890, 9, 0, 2.3, -4.6);
    b.schein(0xffd9a0, 1.6, 0, 2.3, -4.6, 0.35);
  } else if (offen) {
    // echtes Loch in der Wand: dahinter liegt die Stadt
    const wand = b.mat(0x8c98a3, 0.95);
    b.wandMitLoch([-4.5, 4.5, 0, 3.4], [fx - offen.breit / 2, fx + offen.breit / 2, offen.unten, offen.oben], 0.2, wand, -3.3);
  } else b.kasten(9, 3.4, 0.2, b.mat(0x8c98a3, 0.95), 0, 1.7, -3.4);
  b.kasten(0.2, 3.4, 8, b.mat(0x808c98, 0.95), -2.9, 1.7, 0);
  // Fenster mit blauer Stunde
  if (!offen) b.kasten(1.3, 1.5, 0.06, b.licht(0x3f6fae, 0.85), fx, 1.75, -3.28);
  const w = b.mat(0xeef1f3, 0.5);
  const {breit, unten, oben} = offen ?? {breit: 1.3, unten: 1, oben: 2.5};
  const mitte = (unten + oben) / 2;
  if (!offen) b.kasten(0.06, oben - unten, 0.1, w, fx, mitte, -3.25);
  b.kasten(breit + 0.12, 0.07, 0.12, w, fx, oben + 0.02, -3.25);
  b.kasten(breit + 0.2, 0.07, 0.24, w, fx, unten - 0.02, -3.2);
  for (const s of [-1, 1]) b.kasten(0.07, oben - unten + 0.1, 0.12, w, fx + s * (breit / 2 + 0.03), mitte, -3.25);
  // Regal mit warmem Licht
  b.kasten(1.35, 0.045, 0.28, b.mat(0x6a4d36, 0.6), -1.15, 1.5, -3.15);
  b.kasten(1.35, 0.045, 0.28, b.mat(0x6a4d36, 0.6), -1.15, 2.0, -3.15);
  for (let i = 0; i < 7; i++) b.zylinder(0.05, 0.045, 0.14 + b.zufall() * 0.12, b.mat([0xe8e2d6, 0x7c93a6, 0xb98a5c][i % 3], 0.5), -1.65 + i * 0.17, (i % 2 ? 1.6 : 2.1), -3.13);
  b.schein(0xffc27a, 2.2, -1.15, 1.95, -3, 0.35);
  b.punkt(0xffb870, 5, -1.1, 2.3, -2.6);
  if (offen?.ohneLampe) return;
  // Haengelampe
  b.zylinder(0.006, 0.006, 0.8, b.mat(0x15181c), 0.35, 2.95, -1.9);
  b.netz(new THREE.SphereGeometry(0.13, 32, 24), b.licht(0xffd9a0, 2.2), 0.35, 2.48, -1.9);
  b.schein(0xffd29a, 1.5, 0.35, 2.48, -1.8, 0.5);
};
export const kuechenlicht = (b: Bau) => {
  b.strahler(0xfff1dc, 46, [0.5, 2.9, 1.1], [0, 0.95, -0.25], 0.75, 0.8);
  b.strahler(0x8fc0ff, 34, [-2.3, 2.5, -1.7], [0, 1.3, -0.5], 0.6, 0.8, false);
  // Aufheller von vorn unten: Gesicht bleibt auch beim Vorbeugen lesbar
  b.strahler(0xffe9d2, 5, [0.35, 1.1, 1.5], [-0.1, 1.4, -0.4], 0.8, 0.9, false);
};
/** Arbeitshaltung am Becken: vorgebeugt, rechte Hand frei, linke stuetzt */
export const FIGUR_Z = -0.53;
export const amBecken = (t: number, rechts: [number, number, number]): Pose => ({
  x: 0.02,
  z: FIGUR_Z,
  blick: 0,
  huefte: [Math.sin(t * 5.4) * 0.008, -0.105, -0.09],
  rumpf: [0.46 + Math.sin(t * 5.4) * 0.018, 0.1 + Math.cos(t * 5.4) * 0.05, 0],
  kopf: [0.12, 0.12 + Math.cos(t * 5.4) * 0.025, 0],
  fuesse: [{ziel: [-0.12, 0.085, -0.1]}, {ziel: [0.12, 0.085, 0.02]}],
  haende: [
    {ziel: rechts, ellbogen: [-0.9, 0.15, -0.5], finger: [0.25, -0.75, 0.65], flaeche: [0.1, -0.7, -0.5], griff: 0.42},
    {ziel: [0.36, 1.005, 0.31], ellbogen: [0.9, 0.1, -0.6], finger: [-0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.12},
  ],
  lid: Math.max(0.3, blinzeln(t)),
});
