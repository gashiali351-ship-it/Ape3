import * as THREE from 'three';
import {blinzeln, Figur, gehen, GEHTEMPO, HUEFTE, stand, type Pose} from './figur';
import {anHand, Bau, type Buehne, klemme, mischePose, mix, weich} from './werkstatt';

/** Laenge jedes Clips. Die Vorlage nutzt davon 3–4 s plus Ueberblendung. */
export const SZENE_SEKUNDEN = 5;

const NACHT = 0x0a1526;
const strasse = (b: Bau) => {
  b.himmel(0x4a7cb8, 0x0b1220, 1.0);
  b.boden(b.mat(0x1a2431, 0.42, 0.25));
  b.kasten(80, 0.14, 2.6, b.mat(0x33445a, 0.8), 0, 0.07, -1.9);
  b.kasten(80, 0.17, 0.14, b.mat(0x5a6b80, 0.7), 0, 0.085, -0.58);
  for (let i = -9; i < 10; i++) b.kasten(1.5, 0.012, 0.12, b.mat(0x8fa7bf, 0.8), i * 3.3, 0.008, 3.3, undefined, 0.004);
};

/** Gehen mit weichem Anlauf und Auslauf: Weg und Schrittweite passen zusammen, die Fuesse rutschen nicht. */
const gang = (t: number, von: number, bis: number, traegt: boolean): {pose: Pose; weg: number} => {
  const kraft = (u: number) => weich(u, von, von + 0.45) * (1 - weich(u, bis - 0.5, bis));
  let weg = 0;
  const n = 80;
  for (let i = 0; i < n; i++) weg += (kraft(((i + 0.5) / n) * t) * t) / n;
  return {pose: gehen(t, {traegt, kraft: kraft(t)}), weg: weg * GEHTEMPO};
};

const haengend = (s: 1 | -1) => ({ziel: [s * 0.235, HUEFTE - 0.075, 0.04] as [number, number, number], ellbogen: [s * 0.25, 0, -1] as [number, number, number], flaeche: [-s, 0, 0.15] as [number, number, number], griff: 0.4});
const TRAGEND = {ziel: [-0.262, HUEFTE - 0.078, 0.03] as [number, number, number], ellbogen: [-0.3, 0, -1] as [number, number, number], finger: [0, -1, 0] as [number, number, number], flaeche: [1, 0, 0] as [number, number, number], griff: 0.95};
/** Ruhig stehen: Atmen, minimales Pendeln, Blinzeln */
const steht = (t: number, traegt = false): Pose => ({
  huefte: [Math.sin(t * 1.1) * 0.006, -0.012 + Math.sin(t * 1.9) * 0.003, 0],
  rumpf: [0.02 + Math.sin(t * 1.9) * 0.008, 0, 0],
  kopf: [0, Math.sin(t * 0.8) * 0.04, 0],
  fuesse: stand(),
  haende: [traegt ? TRAGEND : haengend(-1), haengend(1)],
  lid: blinzeln(t),
});

/** 1 – Firmenwagen faehrt vor und haelt */
const anfahrt = (akzent: string): Buehne => {
  const b = new Bau(4242, akzent, NACHT, [10, 42]);
  strasse(b);
  for (let i = -5; i < 6; i++) b.haus(i * 5.7, -5, 5.5, 7 + b.zufall() * 4, 0.45, 3.2);
  for (let i = -3; i < 4; i++) b.laterne(i * 6.4 + 1.5, -0.95);
  const w = b.wagen();
  const licht = b.strahler(0xfff0cc, 160, [0, 0.95, 1], [6, 0, 1], 0.5, 0.85, false);
  b.strahler(0xbfdcff, 130, [2, 7, 9], [0.4, 1, 0.8], 0.55, 0.8);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      // bremst weich bis zum Stand bei t = 3.4
      const p = klemme(t / 3.4);
      const x = mix(-9.5, 0.4, 1 - (1 - p) ** 2.4);
      const z = mix(1.9, 0.95, weich(t, 0.4, 3));
      w.gruppe.position.set(x, 0, z);
      w.gruppe.rotation.y = -Math.sin(weich(t, 0.4, 3) * Math.PI) * -0.05;
      w.gruppe.rotation.z = -0.012 * Math.sin(klemme((t - 3.1) / 0.8) * Math.PI);
      w.raeder.forEach((r) => (r.rotation.z = -x / 0.36));
      w.bremse.emissiveIntensity = mix(1, 5, weich(t, 1.1, 1.5));
      licht.position.set(x + 2.7, 0.95, z);
      licht.target.position.set(x + 9, 0, z);
      // Kamera zieht mit und faehrt gleichzeitig heran
      const k = weich(t, 0, 4.6);
      b.kamera.position.set(mix(4.4, 5.6, k), mix(1.0, 1.45, k), mix(9.6, 8.5, k));
      b.kamera.lookAt(mix(-2.6, 0.32, k), mix(1.8, 1.65, k), 0.6);
      b.kamera.fov = 50;
    },
  };
};

/** 2 – Die Figur geht mit dem Eimer den Gehweg entlang, Kamera faehrt vor ihr her */
const gehweg = (akzent: string): Buehne => {
  const b = new Bau(77, akzent, NACHT, [9, 36]);
  strasse(b);
  for (let i = -4; i < 6; i++) b.haus(i * 5.7 + 1, -5.1, 5.5, 7 + b.zufall() * 4, 0.42, 1.6);
  for (let i = -3; i < 4; i++) b.laterne(i * 4.6 - 1.4, -0.95, 16);
  const w = b.wagen();
  w.gruppe.position.set(-4.6, 0, 0.95);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const eimer = b.eimer();
  const vorn = b.strahler(0xffd7a6, 60, [3, 3, 2], [0, 1.3, -1.7], 0.5, 0.8);
  const kante = b.strahler(0x7fb8ff, 70, [-3, 4, -4], [0, 1.4, -1.7], 0.5, 0.8, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const u = t + 0.35;
      const x = -1.7 + u * GEHTEMPO;
      const pose: Pose = {...gehen(u, {traegt: true}), x, z: -1.75, blick: Math.PI / 2 - 0.12};
      pose.kopf = [0.02, -0.28 + Math.sin(t * 0.9) * 0.06, 0];
      f.setze(pose);
      f.gruppe.position.y = 0.14;
      anHand(eimer, f, pose, 0, [0, -0.095, 0]);
      vorn.position.set(x + 2.4, 3.1, 1.2);
      vorn.target.position.set(x, 1.3, -1.75);
      kante.position.set(x - 2.6, 3.6, -3.4);
      kante.target.position.set(x, 1.4, -1.75);
      b.kamera.position.set(x + mix(2.35, 1.75, t / 5), 1.5, mix(1.35, 0.75, t / 5));
      b.kamera.lookAt(x + 0.12, 1.22, -1.75);
      b.kamera.fov = 46;
    },
  };
};

/** 3 – Totale: auf das Haus zu, Kamera faehrt langsam hoch (Buehne fuer Zahlen-Tafeln) */
const haus = (akzent: string): Buehne => {
  const b = new Bau(1234, akzent, NACHT, [12, 46]);
  strasse(b);
  b.haus(-6.1, -6.4, 5.4, 9, 0.3);
  b.haus(6.1, -6.4, 5.4, 10.5, 0.3);
  b.haus(0, -5.9, 6.2, 12.5, 0.22, 3.2);
  b.kasten(1.5, 2.5, 0.1, b.mat(0xdfe7ee, 0.6), 0, 1.25, -4.38);
  b.kasten(1.24, 2.34, 0.12, b.mat(0x27486e, 0.45), 0, 1.17, -4.36);
  b.kasten(0.34, 0.9, 0.06, b.licht(0xffc987, 1.5), 0, 1.55, -4.28);
  b.kasten(1.9, 0.1, 0.9, b.mat(akzent, 0.4), 0, 2.68, -4);
  b.schein(0xffd9a0, 3, 0, 2.3, -3.9, 0.6);
  b.strahler(0xffd9a0, 90, [0, 2.55, -3.7], [0, 0, -3.1], 0.9, 0.9);
  b.kasten(1.6, 0.14, 3.6, b.mat(0x40526a, 0.8), 0, 0.07, -2.9);
  b.laterne(-3.1, -0.95);
  b.laterne(3.3, -0.95);
  const w = b.wagen();
  w.gruppe.position.set(-3.9, 0, 0.95);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const eimer = b.eimer();
  b.strahler(0x9cc8ff, 160, [4, 7, 6], [0, 1, -2], 0.5, 0.8);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const pose: Pose = {...gehen(t, {traegt: true}), x: 0.12, z: 1.6 - t * GEHTEMPO * 0.86, blick: Math.PI};
      f.setze(pose);
      f.gruppe.position.y = 0.14 * weich(1.6 - t * GEHTEMPO * 0.86, 0, -0.75);
      anHand(eimer, f, pose, 0, [0, -0.095, 0]);
      const k = t / 5;
      b.kamera.position.set(mix(1.35, 0.7, k), mix(0.7, 1.5, k), mix(6.2, 4.6, k));
      b.kamera.lookAt(0, mix(2.9, 3.5, k), -4.6);
      b.kamera.fov = 56;
    },
  };
};

/** 4 – Arm hebt sich, Finger drueckt die Klingel, drinnen geht Licht an */
const klingeln = (akzent: string): Buehne => {
  const b = new Bau(99, akzent, 0x0b1626);
  b.himmel(0x5b8cc4, 0x101824, 0.85);
  b.boden(b.mat(0x2c3a4b, 0.6), 12, 12);
  b.kasten(8, 4, 0.2, b.mat(0x34506e, 0.9), 3.9, 2, -0.1);
  b.kasten(4, 4, 0.2, b.mat(0x34506e, 0.9), -3.1, 2, -0.1);
  // Haustuer mit Milchglas
  const rahmen = b.mat(0xdfe7ee, 0.5);
  b.kasten(0.08, 2.5, 0.28, rahmen, -1.06, 1.25, -0.06);
  b.kasten(0.08, 2.5, 0.28, rahmen, -0.1, 1.25, -0.06);
  const tuer = b.mat(0x27486e, 0.45);
  b.kasten(0.9, 2.44, 0.08, tuer, -0.58, 1.22, -0.12);
  const glas = b.licht(0xffc987, 0.12);
  b.kasten(0.3, 1.5, 0.03, glas, -0.58, 1.45, -0.075);
  b.kasten(0.13, 0.02, 0.05, b.mat(0xd9dfe4, 0.25, 0.9), -0.24, 1.08, -0.04);
  // Klingeltafel
  const [kx, ky] = [0.32, 1.34];
  b.kasten(0.17, 0.36, 0.022, b.mat(0xaeb8c0, 0.3, 0.85), kx, ky + 0.05, 0.01, undefined, 0.012);
  for (let i = 0; i < 3; i++) b.kasten(0.075, 0.026, 0.008, b.licht(0xffe6b8, 0.75), kx - 0.028, ky + 0.13 - i * 0.055 + 0.03, 0.024, undefined, 0.004);
  const knopfMat = new THREE.MeshStandardMaterial({color: 0xf2f6f9, roughness: 0.25, emissive: new THREE.Color(akzent), emissiveIntensity: 0.4});
  const knopf = b.zylinder(0.021, 0.021, 0.016, knopfMat, kx + 0.02, ky, 0.028);
  knopf.rotation.x = Math.PI / 2;
  const ring = b.netz(new THREE.TorusGeometry(0.029, 0.0035, 12, 40), b.licht(akzent, 1), kx + 0.02, ky, 0.024);
  const hof = b.schein(akzent, 0.34, kx + 0.03, ky, 0.03, 0);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const eimer = b.eimer();
  b.kasten(1.1, 0.025, 0.6, b.mat(0x3a322b, 1), -0.58, 0.012, 0.35);
  b.schein(0xffd9a0, 1.5, -0.55, 2.75, 0.25, 0.4);
  b.strahler(0xffdcae, 30, [-0.4, 3, 1], [0.05, 1.2, 0.5], 0.75, 0.8);
  b.strahler(0xffe6cc, 34, [2.3, 2.1, 1.1], [0.05, 1.45, 0.5], 0.45, 0.85, false);
  b.strahler(0x6ba8ff, 60, [-1.6, 2.7, 3], [0, 1.3, 0.5], 0.5, 0.8, false);
  const innen = b.punkt(0xffb45e, 0, -0.58, 1.5, 0.12);
  const druck = 1.35;
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const blick = Math.PI - 0.72;
      const basis: Pose = {...steht(t), x: 0.02, z: 0.6, blick};
      basis.haende = [haengend(-1), {...TRAGEND, ziel: [0.262, HUEFTE - 0.078, 0.03], ellbogen: [0.3, 0, -1], flaeche: [-1, 0, 0]}];
      // Finger steht vor dem Knopf, drueckt zweimal kurz
      const tippe = Math.max(Math.sin(klemme((t - druck) / 0.24) * Math.PI), Math.sin(klemme((t - druck - 0.42) / 0.24) * Math.PI));
      const zurHand = new THREE.Vector3(kx + 0.02, ky, 0.03);
      f.setze(basis);
      f.gruppe.updateMatrixWorld();
      const lokal = f.gruppe.worldToLocal(zurHand.clone());
      const wand = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -blick);
      const abstand = 0.153 + 0.035 * (1 - tippe);
      const ziel = lokal.clone().addScaledVector(wand, -abstand);
      const oben: Pose = {
        ...basis,
        rumpf: [0.05, 0.1, 0],
        kopf: [0.06, -0.12, 0],
        haende: [{ziel: [ziel.x, ziel.y, ziel.z], ellbogen: [-0.6, -0.9, -0.2], finger: [wand.x, wand.y, wand.z], flaeche: [0, -1, 0], zeigen: true, griff: 1}, basis.haende[1]],
      };
      const p = weich(t, 0.35, 1.25) * (1 - weich(t, 2.5, 3.4));
      const pose = mischePose(basis, oben, p);
      if (p > 0.02) pose.haende[0].zeigen = true;
      // danach: Blick zur Tuer, freundliches Warten
      pose.kopf = [mix(pose.kopf![0], -0.02, weich(t, 2.6, 3.2)), mix(-0.12, 0.02, weich(t, 2.4, 3.1)), 0];
      pose.brauen = 0.004 * weich(t, 2.5, 2.9);
      f.setze(pose);
      anHand(eimer, f, pose, 1, [0, -0.095, 0]);
      knopf.position.z = 0.028 - 0.006 * tippe;
      const leucht = klemme(Math.max(tippe, weich(t, druck, druck + 0.1) * (1 - weich(t, 2.4, 3.2)) * 0.6));
      (ring.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.8 + 6 * leucht;
      knopfMat.emissiveIntensity = 0.4 + 2 * leucht;
      hof.material.opacity = 0.5 * leucht;
      const an = weich(t, 2.35, 2.6);
      glas.emissiveIntensity = 0.12 + 2 * an;
      innen.intensity = 2.4 * an;
      const k = t / 5;
      b.kamera.position.set(mix(1.95, 1.55, k), 1.5, mix(0.98, 0.86, k));
      b.kamera.lookAt(mix(0.1, 0.02, k), 1.3, 0.34);
      b.kamera.fov = 45;
    },
  };
};

type Dreier = [number, number, number];
/** Punkt im Raum -> Koordinaten der Figur, die gerade in `p` steht */
const zuFigur = (p: Pose, [x, y, z]: Dreier, skala = 1): Dreier => {
  const [dx, dz, c, s] = [x - (p.x ?? 0), z - (p.z ?? 0), Math.cos(p.blick ?? 0), Math.sin(p.blick ?? 0)];
  return [(dx * c - dz * s) / skala, y / skala, (dx * s + dz * c) / skala];
};
/** Dasselbe fuer Richtungen */
const richtung = (p: Pose, r: Dreier) => zuFigur({...p, x: 0, z: 0}, r);

const GROESSE = 0.95;
const stelleKundin = (b: Bau, akzent: string) => {
  const f = new Figur(akzent, 'kundin');
  f.gruppe.scale.setScalar(GROESSE);
  b.scene.add(f.gruppe);
  return f;
};
/** Sprechen: Mund geht unregelmaessig auf und zu */
const spricht = (t: number, staerke = 0.3) => staerke * Math.max(0, 0.55 * Math.sin(t * 17) + 0.45 * Math.sin(t * 27 + 1));

/** Hausflur mit Eingangstuer bei z = 0. `offen` laesst die linke Wand weg, dann passt die Kamera daneben. */
const hausflur = (akzent: string, offen = false) => {
  const b = new Bau(31, akzent, 0x0b1626, [7, 26]);
  b.himmel(0xffe2bd, 0x3a2c20, 0.55);
  const wand = b.mat(0xc9b79e, 0.95);
  b.boden(b.mat(0x6e4f35, 0.45), 3.4, 7, 3.4);
  const draussen = b.boden(b.mat(0x223144, 0.7), 30, 14, -7);
  draussen.position.y = -0.005;
  b.kasten(1.6, 3.1, 0.2, wand, -1.32, 1.55, -0.1);
  b.kasten(1.6, 3.1, 0.2, wand, 1.32, 1.55, -0.1);
  b.kasten(1.06, 0.72, 0.2, wand, 0, 2.74, -0.1);
  if (!offen) b.kasten(0.2, 3.1, 7, wand, -1.55, 1.55, 3.4);
  b.kasten(0.2, 3.1, 7, wand, 1.55, 1.55, 3.4);
  b.kasten(3.4, 0.1, 7, b.mat(0xded3c2, 0.95), 0, 3.12, 3.4);
  const leiste = b.mat(0xefe9df, 0.5);
  for (const s of [-1, 1]) {
    b.kasten(0.08, 2.44, 0.26, leiste, s * 0.54, 1.22, -0.08);
    if (s > 0 || !offen) b.kasten(0.03, 0.12, 7, leiste, s * 1.44, 0.06, 3.4);
  }
  b.kasten(1.16, 0.08, 0.26, leiste, 0, 2.42, -0.08);
  // Garderobe und Bild, damit der Flur bewohnt wirkt
  if (!offen) {
    b.kasten(0.05, 0.9, 0.66, b.mat(0x2a323c, 0.5), -1.43, 1.65, 1.35);
    b.kasten(0.055, 0.78, 0.54, b.mat(0x8fa9bd, 0.8), -1.425, 1.65, 1.35);
  }
  b.kasten(0.05, 0.08, 0.9, b.mat(0x5d4430, 0.6), 1.43, 1.75, 1.2);
  const jacke = b.kasten(0.14, 0.7, 0.34, b.mat(0x4a5560, 0.95), 1.35, 1.36, 1.05, undefined, 0.07);
  jacke.rotation.z = 0.04;
  b.kasten(0.12, 0.6, 0.3, b.mat(0x8b6a4c, 0.95), 1.36, 1.4, 1.42, undefined, 0.06);
  b.kasten(0.9, 0.02, 1.5, b.mat(0x4d3b35, 1), 0, 0.012, 1.1);
  // Strasse draussen
  for (let i = -2; i < 3; i++) b.haus(i * 5.7 + 1.2, -13, 5.5, 8 + b.zufall() * 3, 0.42, 1.8);
  b.laterne(1.9, -6.5, 22);
  b.punkt(0x6fa8ff, 26, 0.3, 2.6, -1.9);
  // Tuer: Angel links, schwingt nach innen zur Kamera
  const blatt = new THREE.Group();
  blatt.position.set(-0.49, 0, -0.04);
  const holz = b.mat(0x27486e, 0.45);
  b.kasten(0.98, 2.36, 0.055, holz, 0.49, 1.19, 0, blatt);
  for (const y of [0.68, 1.72]) b.kasten(0.68, y < 1 ? 0.78 : 0.94, 0.02, b.mat(0x30588a, 0.45), 0.49, y, 0.026, blatt);
  const chrom = b.mat(0xd9dfe4, 0.25, 0.9);
  for (const s of [-1, 1]) b.kasten(0.13, 0.022, 0.03, chrom, 0.86, 1.06, s * 0.065, blatt, 0.01);
  b.scene.add(blatt);
  const lampe = b.schein(0xffd9a0, 1.8, 0, 2.95, 1.7, 0.5);
  const decke = b.strahler(0xffcf96, 62, [0.25, 2.95, 2.5], [0, 1.1, -0.4], 0.8, 0.8);
  const hinten = b.punkt(0xffc890, 5, 0.6, 2.4, 3.8);
  return {b, blatt, lampe, decke, hinten};
};

/** 5 – Von innen: Die Kundin zieht die Tuer auf, draussen steht GRS und gruesst */
const tuer = (akzent: string): Buehne => {
  const {b, blatt} = hausflur(akzent);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const eimer = b.eimer();
  // Gesicht der Figur in der Tuer
  b.strahler(0xffe2c4, 9, [0.1, 1.9, 1.7], [0, 1.5, -0.7], 0.4, 0.9, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const auf = weich(t, 0.05, 0.95);
      const winkel = 0.12 + auf * 1.6;
      blatt.rotation.y = -winkel;
      // Kundin steht rechts an der Tuer, weicht einen Schritt zurueck und zieht am Griff
      const kp: Pose = {...steht(t), x: mix(0.42, 0.56, auf), z: mix(0.62, 0.9, auf), blick: Math.PI + mix(0.35, 0.5, auf)};
      const griff: Dreier = [-0.49 + Math.cos(winkel) * 0.86, 1.06, -0.04 + Math.sin(winkel) * 0.86 + 0.07];
      const halt = 1 - weich(t, 0.55, 0.85);
      const zieht: Pose = {...kp, rumpf: [0.12, 0, 0], haende: [haengend(-1), {ziel: zuFigur(kp, griff, GROESSE), ellbogen: [0.7, -0.8, -0.3], finger: richtung(kp, [-0.3, 0.1, -1]), flaeche: [0, -1, 0], griff: 0.75}]};
      const winkt: Pose = {...kp, rumpf: [0.02, 0, 0], haende: [haengend(-1), {ziel: [0.34 + Math.sin(t * 14) * 0.025, 1.42, 0.24], ellbogen: [0.8, -1, -0.1], finger: [0.1 + Math.sin(t * 14) * 0.16, 1, 0.05], flaeche: [0, 0, 1], griff: 0}]};
      k.setze(mischePose(winkt, zieht, halt));
      // GRS wartet vor der Tuer, gruesst und kommt herein
      const {pose, weg} = gang(Math.max(0, t - 1.15), 0, 3, true);
      const z = -0.78 + weg * 0.98;
      const p: Pose = {...mischePose(steht(t, true), pose, weich(t, 1.15, 1.5)), x: 0.02, z, blick: 0};
      const gruss = weich(t, 0.45, 0.85) * (1 - weich(t, 1.6, 2.2));
      const wink: Pose = {...p, haende: [p.haende[0], {ziel: [0.36 + Math.sin(t * 13) * 0.03, 1.5, 0.2], ellbogen: [0.7, -1, -0.1], finger: [0.15 + Math.sin(t * 13) * 0.18, 1, 0.05], flaeche: [0, 0, 1], griff: 0}]};
      const r = mischePose(p, wink, gruss);
      r.kopf = [0.02 + 0.09 * Math.sin(klemme((t - 0.6) / 0.5) * Math.PI), 0.1, 0];
      r.brauen = 0.006 * gruss;
      f.setze(r);
      anHand(eimer, f, r, 0, [0, -0.095, 0]);
      const q = weich(t, 0, 2.6);
      b.kamera.position.set(mix(-0.5, -0.42, q), mix(1.5, 1.52, q), mix(3.15, 2.85, q));
      b.kamera.lookAt(mix(0.2, 0.22, q), 1.34, 0);
      b.kamera.fov = 47;
    },
  };
};

/** 5a – Dunkler Flur: Es klingelt, die Kundin macht Licht und strahlt */
const kundinLicht = (akzent: string): Buehne => {
  const {b, blatt, lampe, decke, hinten} = hausflur(akzent);
  blatt.rotation.y = 0;
  const k = stelleKundin(b, akzent);
  const chrom = b.mat(0xf3f1ea, 0.4);
  b.kasten(0.02, 0.09, 0.09, chrom, 1.44, 1.14, 2.02, undefined, 0.006);
  const wippe = b.kasten(0.014, 0.062, 0.062, b.mat(0xffffff, 0.35), 1.428, 1.14, 2.02, undefined, 0.004);
  const vorn = b.strahler(0xffe6c8, 0, [0.1, 2.1, 4.2], [0.85, 1.5, 1.95], 0.5, 0.9, false);
  const mond = b.strahler(0x6fa0e8, 10, [-0.9, 2.3, 3.9], [0.85, 1.4, 1.95], 0.6, 0.9, false);
  const him = b.scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const an = klemme((t - 0.5) / 0.05) * (1 - 0.35 * Math.sin(klemme((t - 0.55) / 0.12) * Math.PI));
      him.intensity = mix(0.12, 0.6, an);
      lampe.material.opacity = 0.5 * an;
      decke.intensity = 62 * an;
      hinten.intensity = 5 * an;
      vorn.intensity = 9 * an;
      mond.intensity = mix(10, 2, an);
      wippe.rotation.z = 0.16 * an;
      const p: Pose = {...steht(t), x: 0.86, z: 1.95, blick: mix(0.05, -0.42, weich(t, 0.7, 1.15))};
      const hin = weich(t, 0.12, 0.46) * (1 - weich(t, 0.66, 0.98));
      const druck: Pose = {...p, rumpf: [0.03, 0.06, -0.05], haende: [haengend(-1), {ziel: zuFigur({...p, blick: 0.05}, [1.3, 1.12, 2.04], GROESSE), ellbogen: [0.3, -1, -0.4], finger: [1, 0.15, 0], flaeche: [0, -1, 0], griff: 1, zeigen: true}]};
      // danach Haende vor Freude zusammen
      const froh = weich(t, 0.95, 1.35);
      const freude: Pose = {...p, rumpf: [0.05, 0, 0], haende: [
        {ziel: [-0.046, 1.2, 0.27], ellbogen: [-0.9, -0.7, -0.1], finger: [0.13, 1, 0.1], flaeche: [1, 0, -0.1], griff: 0.12},
        {ziel: [0.046, 1.2, 0.27], ellbogen: [0.9, -0.7, -0.1], finger: [-0.13, 1, 0.1], flaeche: [-1, 0, -0.1], griff: 0.12},
      ]};
      const pose = mischePose(mischePose(p, druck, hin), freude, froh);
      if (hin > 0.3) pose.haende[1].zeigen = true;
      const horcht = weich(t, 0.02, 0.2);
      pose.kopf = [mix(0.1, -0.03, horcht) + 0.03 * froh, mix(0.3, 0.05, weich(t, 0.5, 0.8)), 0.07 * froh];
      pose.brauen = mix(0.01, 0.005, froh) * horcht;
      pose.augen = 1 + 0.12 * horcht * (1 - froh);
      pose.mund = 0.4 * weich(t, 0.8, 1.05);
      pose.froh = 1;
      k.setze(pose);
      const q = weich(t, 0, 2.2);
      b.kamera.position.set(mix(0.32, 0.42, q), 1.5, mix(3.55, 3.2, q));
      b.kamera.lookAt(mix(0.88, 0.84, q), mix(1.33, 1.38, q), 1.95);
      b.kamera.fov = 45;
    },
  };
};

/** 5b – Kurzer Gruss: Handschlag im Flur */
const gruss = (akzent: string): Buehne => {
  const {b, blatt} = hausflur(akzent, true);
  blatt.rotation.y = -1.72;
  blatt.visible = false; // stuende genau vor der Kamera
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const eimer = b.eimer();
  b.strahler(0xffe6cc, 26, [-2.4, 2.2, 1.0], [0, 1.4, 0.7], 0.55, 0.9, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const zu = weich(t, 0, 0.4);
      const wipp = weich(t, 0.4, 0.5) * Math.sin(klemme((t - 0.42) / 0.75) * Math.PI * 4) * 0.028;
      const hand: Dreier = [-0.05, 1.1 + wipp, 0.69];
      const fp: Pose = {...steht(t, false), x: 0, z: 0.28, blick: -0.3, rumpf: [0.1, 0, 0]};
      const kp: Pose = {...steht(t + 0.4), x: 0.02, z: 1.1, blick: Math.PI + 0.3, rumpf: [0.08, 0, 0]};
      const g = (p: Pose, s: number, dz: number): Dreier => zuFigur(p, [mix(hand[0] - 0.12, hand[0], zu), mix(0.98, hand[1], zu), hand[2] + dz * mix(2.3, 1, zu)], s);
      f.setze({
        ...fp, kopf: [0.04 + 0.05 * Math.sin(klemme((t - 0.3) / 0.6) * Math.PI), -0.32, 0], brauen: 0.006,
        haende: [
          {ziel: g(fp, 1, -0.085), ellbogen: [-0.5, -1, -0.5], finger: richtung(fp, [0, 0, 1]), flaeche: richtung(fp, [1, 0, 0]), griff: mix(0.1, 0.45, zu)},
          {...TRAGEND, ziel: [0.262, HUEFTE - 0.078, 0.03], ellbogen: [0.3, 0, -1], flaeche: [-1, 0, 0]},
        ],
      });
      anHand(eimer, f, {...fp, haende: [TRAGEND, {ziel: [0.262, HUEFTE - 0.078, 0.03]}]}, 1, [0, -0.095, 0]);
      k.setze({
        ...kp, kopf: [0.02 + 0.05 * Math.sin(klemme((t - 0.45) / 0.6) * Math.PI), 0.34, 0.04], brauen: 0.005, mund: 0.24 + spricht(t, 0.2), froh: 1,
        haende: [
          {ziel: g(kp, GROESSE, 0.085), ellbogen: [-0.5, -1, -0.5], finger: richtung(kp, [0, 0, -1]), flaeche: richtung(kp, [-1, 0, 0]), griff: mix(0.1, 0.45, zu)},
          {ziel: [0.1, 1.2, 0.2], ellbogen: [0.9, -0.8, -0.2], finger: [-0.8, 0.5, 0.1], flaeche: [0, 0, -1], griff: 0.15},
        ],
      });
      const q = weich(t, 0, 1.6);
      b.kamera.position.set(mix(-2.35, -2.1, q), 1.42, mix(0.62, 0.7, q));
      b.kamera.lookAt(0, 1.32, 0.7);
      b.kamera.fov = 46;
    },
  };
};

/** 5c – Ab in die Kueche: Die Kundin geht vor und zeigt den Weg, GRS mit Eimer hinterher */
const flur = (akzent: string): Buehne => {
  const {b, blatt} = hausflur(akzent);
  blatt.rotation.y = 0;
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const eimer = b.eimer();
  b.strahler(0xffe2c4, 20, [0.2, 2.3, 6.4], [0, 1.4, 2], 0.5, 0.9, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const weg = t * GEHTEMPO * 0.96;
      const kp: Pose = {...gehen(t + 0.2, {}), x: -0.26, z: 1.75 + weg, blick: 0.06};
      const zeig: Pose = {...kp, haende: [{ziel: [-0.12, 1.26, 0.4], ellbogen: [-0.8, -0.9, 0], finger: [-0.5, 0.25, 0.8], flaeche: [0.3, 0.9, 0.2], griff: 0.1}, kp.haende[1]]};
      const kq = mischePose(kp, zeig, weich(t, 0.1, 0.5));
      // dreht sich beim Reden zu ihm um
      kq.kopf = [0.02, 0.62 * weich(t, 0.05, 0.35) * (1 - weich(t, 1.05, 1.4)), 0.04];
      kq.mund = spricht(t, 0.22) + 0.2;
      kq.froh = 1;
      kq.brauen = 0.005;
      k.setze(kq);
      const fp: Pose = {...gehen(t + 0.62, {traegt: true}), x: 0.38, z: 1.05 + weg, blick: -0.05};
      fp.kopf = [0.02, -0.22, 0];
      f.setze(fp);
      anHand(eimer, f, fp, 0, [0, -0.095, 0]);
      b.kamera.position.set(mix(0.22, 0.1, t / 2.2), 1.5, 4.25 + weg * 0.86);
      b.kamera.lookAt(0.02, 1.2, 1.4 + weg);
      b.kamera.fov = 50;
    },
  };
};

/** Kuechenraum hinter der Figur (Kamera steht an der Fliesenwand und schaut in den Raum) */
const raum = (b: Bau, mitTuer = false) => {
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
  } else b.kasten(9, 3.4, 0.2, b.mat(0x8c98a3, 0.95), 0, 1.7, -3.4);
  b.kasten(0.2, 3.4, 8, b.mat(0x808c98, 0.95), -2.9, 1.7, 0);
  // Fenster mit blauer Stunde
  b.kasten(1.3, 1.5, 0.06, b.licht(0x3f6fae, 0.85), fx, 1.75, -3.28);
  const w = b.mat(0xeef1f3, 0.5);
  b.kasten(0.06, 1.5, 0.1, w, fx, 1.75, -3.25);
  b.kasten(1.42, 0.07, 0.12, w, fx, 2.52, -3.25);
  b.kasten(1.5, 0.07, 0.24, w, fx, 0.98, -3.2);
  for (const s of [-1, 1]) b.kasten(0.07, 1.6, 0.12, w, fx + s * 0.68, 1.75, -3.25);
  // Regal mit warmem Licht
  b.kasten(1.35, 0.045, 0.28, b.mat(0x6a4d36, 0.6), -1.15, 1.5, -3.15);
  b.kasten(1.35, 0.045, 0.28, b.mat(0x6a4d36, 0.6), -1.15, 2.0, -3.15);
  for (let i = 0; i < 7; i++) b.zylinder(0.05, 0.045, 0.14 + b.zufall() * 0.12, b.mat([0xe8e2d6, 0x7c93a6, 0xb98a5c][i % 3], 0.5), -1.65 + i * 0.17, (i % 2 ? 1.6 : 2.1), -3.13);
  b.schein(0xffc27a, 2.2, -1.15, 1.95, -3, 0.35);
  b.punkt(0xffb870, 5, -1.1, 2.3, -2.6);
  // Haengelampe
  b.zylinder(0.006, 0.006, 0.8, b.mat(0x15181c), 0.35, 2.95, -1.9);
  b.netz(new THREE.SphereGeometry(0.13, 32, 24), b.licht(0xffd9a0, 2.2), 0.35, 2.48, -1.9);
  b.schein(0xffd29a, 1.5, 0.35, 2.48, -1.8, 0.5);
};
const kuechenlicht = (b: Bau) => {
  b.strahler(0xfff1dc, 46, [0.5, 2.9, 1.1], [0, 0.95, -0.25], 0.75, 0.8);
  b.strahler(0x8fc0ff, 34, [-2.3, 2.5, -1.7], [0, 1.3, -0.5], 0.6, 0.8, false);
  // Aufheller von vorn unten: Gesicht bleibt auch beim Vorbeugen lesbar
  b.strahler(0xffe9d2, 5, [0.35, 1.1, 1.5], [-0.1, 1.4, -0.4], 0.8, 0.9, false);
};
/** Arbeitshaltung am Becken: vorgebeugt, rechte Hand frei, linke stuetzt */
const FIGUR_Z = -0.53;
const amBecken = (t: number, rechts: [number, number, number]): Pose => ({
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

/** 6 – Eimer kommt auf die Platte, Handschuh greift den Schwamm (Buehne fuer Zahlen-Tafeln) */
const material = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const eimer = b.eimer();
  // Alles spielt links neben dem Becken
  const X = -0.85;
  const tuecher = b.mat(0xf4f6f8, 0.95);
  for (let i = 0; i < 3; i++) b.kasten(0.2, 0.022, 0.15, i === 1 ? b.mat(akzent, 0.95) : tuecher, X - 0.38, 0.969 + i * 0.023, 0.02, undefined, 0.01).rotation.y = i * 0.06;
  const schwamm = b.schwamm();
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const ab = weich(t, 0.1, 1.05);
      // Griffpunkt des Eimers: von Brusthoehe auf die Platte (Eimer haengt 0.42 unter dem Griff)
      const gy = mix(1.56, 1.38, ab);
      const gz = mix(-0.2, -0.05, ab);
      const steh = steht(t);
      const halten: Pose = {
        ...steh, x: X, z: -0.52, blick: 0, rumpf: [mix(0.03, 0.16, ab), 0, 0], kopf: [0.2, 0, 0],
        haende: [
          {ziel: [-0.15, gy - 0.23, gz + 0.5], ellbogen: [-0.8, -0.7, -0.3], finger: [0.25, -0.1, 1], flaeche: [1, 0, 0], griff: 0.2},
          {ziel: [0.15, gy - 0.23, gz + 0.5], ellbogen: [0.8, -0.7, -0.3], finger: [-0.25, -0.1, 1], flaeche: [-1, 0, 0], griff: 0.2},
        ],
      };
      const greif = weich(t, 1.5, 2.2);
      const heben = weich(t, 2.35, 3.2);
      const sx = 0.36;
      const nehmen: Pose = {
        ...halten, rumpf: [0.18, -0.1, 0], kopf: [mix(0.22, 0.04, heben), mix(0.25, 0, heben), 0],
        haende: [
          {ziel: [-0.27, 1.02, 0.36], ellbogen: [-0.9, -0.2, -0.5], finger: [0.1, -0.3, 1], flaeche: [0, -1, 0], griff: 0.12},
          {ziel: [mix(sx - 0.02, 0.25, heben), mix(1.09, 1.24, heben), mix(0.36, 0.3, heben)], ellbogen: [0.9, -0.5, -0.3], finger: [mix(0, -0.5, heben), mix(-1, 0.55, heben), mix(0.45, 0.5, heben)], flaeche: [mix(0, -0.6, heben), mix(-0.4, 0.2, heben), mix(-1, 0.8, heben)], griff: 0.5},
        ],
      };
      const pose = mischePose(halten, nehmen, greif);
      pose.brauen = 0.005 * heben;
      f.setze(pose);
      eimer.position.set(X, gy, gz);
      f.gruppe.updateMatrixWorld();
      const hand = f.gruppe.localToWorld(new THREE.Vector3(...pose.haende[1].ziel));
      schwamm.position.set(mix(X + sx + 0.01, hand.x - 0.05, heben), mix(0.98, hand.y + 0.075, heben), mix(-0.1, hand.z + 0.07, heben));
      schwamm.rotation.set(mix(0, 1.1, heben), mix(0.2, -0.3, heben), 0);
      const k = t / 5;
      b.kamera.position.set(X + mix(-0.5, 0.32, k), mix(1.36, 1.46, k), mix(1.72, 1.52, k));
      b.kamera.lookAt(X + mix(-0.04, 0.07, k), 1.2, -0.3);
      b.kamera.fov = 50;
    },
  };
};

/** 7 – Schrubben: Arm kreist im Becken, Schaum, seitlicher Schwenk */
const schrubben = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const schwamm = b.schwamm();
  b.flasche(0xf2f5f7, 0.55, 0.957, 0.1);
  const eimer = b.eimer();
  eimer.position.set(-0.62, 1.38, -0.02);
  const blase = new THREE.MeshPhysicalMaterial({color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1});
  const blasen = Array.from({length: 46}, () => {
    const r = 0.006 + b.zufall() ** 2 * 0.02;
    const m = b.netz(new THREE.SphereGeometry(r, 16, 12), blase, 0, 0, 0);
    m.castShadow = false;
    const w = b.zufall() * 6.283;
    const a = 0.03 + b.zufall() * 0.1;
    return {m, x: Math.cos(w) * a, z: Math.sin(w) * a * 0.8, y: 0.775 + r * 0.6 + b.zufall() * 0.018, phase: b.zufall() * 6};
  });
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      // Kreisbewegung mit leicht wanderndem Mittelpunkt
      const w = t * 5.4;
      const mx = Math.sin(t * 0.9) * 0.05;
      const ziel: [number, number, number] = [-0.03 + mx + Math.cos(w) * 0.085, 0.93 + Math.sin(w * 2) * 0.006, 0.42 + Math.sin(w) * 0.06];
      const pose = amBecken(t, ziel);
      f.setze(pose);
      f.gruppe.updateMatrixWorld();
      const hand = f.gruppe.localToWorld(new THREE.Vector3(...ziel));
      schwamm.position.set(hand.x + 0.03, 0.795, hand.z + 0.095);
      schwamm.rotation.set(0.15, 0.3 + Math.sin(w) * 0.15, 0);
      for (const {m, x, y, z, phase} of blasen) {
        m.position.set(x * 1.5 + mx * 0.6 + Math.cos(w - 0.6) * 0.03, y, z * 1.2 + Math.sin(w - 0.6) * 0.02);
        m.scale.setScalar(0.85 + 0.2 * Math.sin(t * 3 + phase));
      }
      const k = t / 5;
      b.kamera.position.set(mix(0.74, 0.16, k), mix(1.5, 1.5, k), mix(1.12, 1.16, k));
      b.kamera.lookAt(mix(0.02, 0, k), 1.12, -0.24);
      b.kamera.fov = 56;
    },
  };
};

/** 8 – Fertig: Becken glaenzt, Daumen hoch */
const fertig = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const schwamm = b.schwamm();
  schwamm.position.set(0.42, 0.98, 0.1);
  schwamm.rotation.y = 0.4;
  const eimer = b.eimer();
  eimer.position.set(-0.62, 1.38, -0.02);
  const funken = [[0.16, 0.93, 0.19, 0.5], [-0.2, 0.965, -0.2, 1.0], [0.24, 0.965, -0.12, 1.5], [-0.12, 1.36, 0.17, 2.1]].map(([x, y, z, ab]) => ({s: b.schein(0xffffff, 0.3, x, y, z, 0), ab}));
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const auf = weich(t, 0, 0.95);
      const unten = amBecken(t * 0.35, [-0.05, 0.98, 0.42]);
      const oben: Pose = {
        ...steht(t), x: 0.02, z: FIGUR_Z, rumpf: [0.09, -0.06, 0],
        haende: [{ziel: [-0.33, 1.005, 0.31], ellbogen: [-0.9, 0.1, -0.6], finger: [0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.12}, haengend(1)],
      };
      const basis = mischePose(unten, oben, auf);
      const daumen: Pose = {
        ...basis,
        haende: [basis.haende[0], {ziel: [0.27, 1.27, 0.3], ellbogen: [0.6, -1, -0.1], finger: [-0.75, 0.1, 0.65], flaeche: [-0.55, 0, -0.8], griff: 1, daumen: true}],
      };
      const p = weich(t, 1.0, 1.65);
      const pose = mischePose(basis, daumen, p);
      if (p > 0.35) pose.haende[1].daumen = true;
      pose.kopf = [mix(0.12, 0, auf) + 0.08 * Math.sin(klemme((t - 1.5) / 0.55) * Math.PI), Math.sin(t * 0.9) * 0.04, 0.05 * p];
      pose.brauen = 0.006 * p;
      pose.lid = Math.max(mix(0.28, 0, auf), blinzeln(t));
      f.setze(pose);
      for (const {s, ab} of funken) {
        const g = Math.sin(klemme((t - ab) / 0.6) * Math.PI);
        s.material.opacity = g;
        s.scale.setScalar(0.1 + 0.32 * g);
      }
      const k = weich(t, 0, 5);
      b.kamera.position.set(mix(0.16, 0.1, k), mix(1.46, 1.5, k), mix(1.3, 1.08, k));
      b.kamera.lookAt(0, mix(1.14, 1.27, k), -0.3);
      b.kamera.fov = 56;
    },
  };
};

/** 1b – Eimer steht neben dem Wagen bereit, Griff, hoch damit */
const eimerGriff = (akzent: string): Buehne => {
  const b = new Bau(4242, akzent, NACHT, [10, 42]);
  strasse(b);
  for (let i = -5; i < 6; i++) b.haus(i * 5.7, -5, 5.5, 7 + b.zufall() * 4, 0.45, 3.2);
  b.laterne(-3.2, -0.95);
  b.laterne(3.1, -0.95);
  const w = b.wagen();
  w.gruppe.position.set(0.9, 0, 0.95);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const eimer = b.eimer();
  b.strahler(0xffe0b8, 60, [1.6, 3, 5], [-0.2, 0.8, 2.3], 0.5, 0.85);
  b.strahler(0x8fc0ff, 60, [-3, 3, 3.6], [-0.2, 1, 2.3], 0.5, 0.85, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const hoch = weich(t, 0.62, 1.4);
      const greift = weich(t, 0.05, 0.5);
      const p: Pose = {...steht(t), x: 0.1, z: 2.25, blick: -0.25};
      const gy = mix(0.425, HUEFTE - 0.17, hoch);
      const ex: Dreier = [-0.2, gy, 2.55];
      const griff = zuFigur(p, [ex[0], ex[1] + 0.095, ex[2]]);
      const tief: Pose = {
        ...p, huefte: [0, -0.4, -0.2], rumpf: [0.72, 0.1, 0], kopf: [0.28, -0.1, 0],
        fuesse: [{ziel: [-0.13, 0.085, 0.12]}, {ziel: [0.13, 0.12, -0.2], spitze: 0.5}],
        haende: [{ziel: [griff[0], mix(0.86, griff[1], greift), griff[2]], ellbogen: [-0.7, 0.2, -0.6], finger: [0, -1, 0], flaeche: [1, 0, 0], griff: mix(0.1, 0.95, weich(t, 0.4, 0.58))},
          {ziel: [0.2, 0.62, 0.3], ellbogen: [0.8, 0.3, -0.4], finger: [-0.3, -0.5, 1], flaeche: [0, -1, 0], griff: 0.2}],
      };
      const oben: Pose = {...p, fuesse: tief.fuesse.map((x, i) => ({ziel: [x.ziel[0], 0.085, i ? -0.02 : 0.1] as Dreier})) as Pose['fuesse'], rumpf: [0.06, 0, 0], kopf: [0, 0.18, 0], haende: [{...tief.haende[0], ziel: griff, ellbogen: [-0.4, 0, -1], griff: 0.95}, haengend(1)]};
      const pose = mischePose(tief, oben, hoch);
      pose.brauen = 0.005 * hoch;
      f.setze(pose);
      f.gruppe.updateMatrixWorld();
      eimer.position.copy(f.gruppe.localToWorld(new THREE.Vector3(...pose.haende[0].ziel))).y -= 0.095;
      if (t < 0.5) eimer.position.set(...ex);
      eimer.rotation.y = 0.3;
      const q = weich(t, 0, 2);
      b.kamera.position.set(mix(-0.95, -0.8, q), mix(0.62, 1.2, q), mix(4.5, 4.75, q));
      b.kamera.lookAt(mix(-0.05, 0.05, q), mix(0.72, 1.12, q), 2.2);
      b.kamera.fov = 46;
    },
  };
};

/** Kalk und Belag im Becken: Zustand vor dem Einsatz */
const dreck = (b: Bau, stahl: THREE.MeshPhysicalMaterial) => {
  stahl.color.set(0x8d8678);
  stahl.roughness = 0.75;
  stahl.metalness = 0.35;
  const kalk = b.mat(0xe4dcc6, 0.95);
  for (let i = 0; i < 26; i++) {
    const w = b.zufall() * 6.283;
    const r = 0.012 + b.zufall() * 0.026;
    const x = Math.cos(w) * (0.2 + b.zufall() * 0.12);
    const z = Math.sin(w) * (0.15 + b.zufall() * 0.1);
    const innen = Math.abs(x) < 0.25 && Math.abs(z) < 0.19;
    const m = b.netz(new THREE.SphereGeometry(r, 14, 8), kalk, x, innen ? 0.763 : 0.968, z);
    m.scale.y = 0.12;
    m.castShadow = false;
  }
};

/** 3b – Kundin schrubbt selbst, richtet sich auf, gibt auf */
const kundinAufgabe = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  const {stahl} = b.spuelzeile(null);
  dreck(b, stahl);
  kuechenlicht(b);
  b.strahler(0xffeedd, 2.2, [0.5, 1.75, 1.4], [0, 1.5, -0.5], 0.5, 0.9, false);
  const k = stelleKundin(b, akzent);
  const schwamm = b.schwamm();
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const w = t * 15;
      const unten: Pose = {
        ...amBecken(t, [-0.02 + Math.cos(w) * 0.05, 0.98 + Math.sin(w * 2) * 0.004, 0.43 + Math.sin(w) * 0.05]),
        x: 0.02, z: -0.5, rumpf: [0.44 + Math.sin(w) * 0.02, Math.cos(w) * 0.03, 0], kopf: [0.05, 0.04, 0], lid: 0.12, brauen: -0.004, mund: 0.06,
      };
      const auf = weich(t, 0.75, 1.2);
      // Arme hoch: "Ich kann nicht mehr", Kopfschuetteln
      const schuettel = Math.sin(Math.max(0, t - 1.15) * 9.5) * 0.26 * weich(t, 1.15, 1.35);
      const fertig: Pose = {
        ...steht(t), x: 0.02, z: -0.5, rumpf: [0.02, 0, 0], kopf: [0.09, schuettel, 0.05], lid: 0.22, brauen: 0.008, mund: 0.3 + spricht(t, 0.2),
        haende: [
          {ziel: [-0.37, 1.24, 0.24], ellbogen: [-0.5, -1, -0.2], finger: [-0.75, 0.35, 0.5], flaeche: [0.1, 1, 0.25], griff: 0.18},
          {ziel: [0.37, 1.24, 0.24], ellbogen: [0.5, -1, -0.2], finger: [0.75, 0.35, 0.5], flaeche: [-0.1, 1, 0.25], griff: 0.12},
        ],
      };
      const pose = mischePose(unten, fertig, auf);
      k.setze(pose);
      k.gruppe.updateMatrixWorld();
      const hand = k.gruppe.localToWorld(new THREE.Vector3(...pose.haende[0].ziel));
      const los = weich(t, 0.74, 0.8);
      schwamm.position.set(mix(hand.x + 0.03, 0.05, los), 0.81, mix(hand.z + 0.09, 0.03, los));
      schwamm.rotation.y = 0.3 + Math.sin(w) * 0.1 * (1 - los);
      const q = weich(t, 0, 3);
      b.kamera.position.set(mix(0.34, 0.16, q), mix(1.5, 1.42, q), mix(1.5, 1.32, q));
      b.kamera.lookAt(0.02, mix(1.02, 1.08, q), -0.35);
      b.kamera.fov = 56;
    },
  };
};

/** 5d – Beide kommen in die Kueche, die Kundin zeigt auf die Spuele (Kamera steht hinter dem Becken) */
const kueche = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b, true);
  const {stahl} = b.spuelzeile(null);
  dreck(b, stahl);
  kuechenlicht(b);
  b.strahler(0xffeedd, 16, [0.4, 2.2, 1.2], [0, 1.4, -1.9], 0.5, 0.9, false);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const eimer = b.eimer();
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const kg = gang(t + 0.45, 0, 2.6, false);
      const kz = -3.0 + kg.weg;
      const kp: Pose = {...kg.pose, x: mix(-0.05, -0.34, weich(t, 0.1, 1.1)), z: kz, blick: 0.08};
      const zeigt: Pose = {...kp, haende: [kp.haende[0], {ziel: [0.2, 1.25, 0.42], ellbogen: [0.9, -0.5, -0.1], finger: [0.12, -0.9, 0.45], flaeche: [-0.2, -0.4, -1], griff: 1, zeigen: true, gross: 1.3}]};
      const arm = weich(t, 0.4, 0.85);
      const kq = mischePose(kp, zeigt, arm);
      kq.haende[1].zeigen = arm > 0.25;
      kq.kopf = [0.06, 0.4 * weich(t, 0.55, 0.8) * (1 - weich(t, 1.4, 1.7)), 0.05];
      kq.brauen = 0.009;
      kq.mund = 0.1 + spricht(t, 0.34);
      k.setze(kq);
      const fp: Pose = {...gehen(t + 0.3, {traegt: true}), x: mix(0.06, 0.32, weich(t, 0.35, 1.4)), z: -3.75 + t * GEHTEMPO, blick: -0.05};
      fp.kopf = [0.08, -0.05, 0];
      f.setze(fp);
      anHand(eimer, f, fp, 0, [0, -0.095, 0]);
      const q = weich(t, 0, 2.1);
      b.kamera.position.set(mix(0.5, 0.4, q), mix(1.52, 1.5, q), mix(1.4, 1.22, q));
      b.kamera.lookAt(mix(0.03, -0.01, q), mix(1.12, 1.08, q), -1.4);
      b.kamera.fov = 52;
    },
  };
};

/** 6a – "Rausreissen?" Kundin redet mit den Haenden, GRS schaut, winkt mit dem Finger ab */
const kundinSorge = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  const {stahl} = b.spuelzeile(null);
  dreck(b, stahl);
  kuechenlicht(b);
  b.strahler(0xffeedd, 5, [0.3, 1.8, 1.7], [0, 1.5, -0.5], 0.55, 0.9, false);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  b.kasten(9, 0.1, 9, b.mat(0x8c98a3, 0.95), 0, 3.42, -1);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      // Handkanten hacken: "alles raus"
      const hack = Math.abs(Math.sin(t * 5.6)) * (1 - weich(t, 1.7, 2.0));
      const kp: Pose = {
        ...steht(t + 1), x: 0.3, z: -0.5, blick: -0.32, rumpf: [0.08, 0, 0.03],
        kopf: [0.06, -0.2 + Math.sin(t * 8) * 0.13 * (1 - weich(t, 1.7, 2)), 0.05], brauen: 0.011, augen: 1.08, mund: 0.12 + spricht(t, 0.42) * (1 - weich(t, 1.75, 1.95)),
        haende: [
          {ziel: [-0.12, 1.12 + 0.1 * hack, 0.33], ellbogen: [-0.9, -0.7, -0.2], finger: [0.15, 0.3, 1], flaeche: [1, 0, 0], griff: 0.08},
          {ziel: [0.2, 1.12 + 0.1 * hack, 0.33], ellbogen: [0.9, -0.7, -0.2], finger: [-0.15, 0.3, 1], flaeche: [-1, 0, 0], griff: 0.08},
        ],
      };
      const staunt: Pose = {...kp, rumpf: [0.02, 0, 0], haende: [
        {ziel: [-0.056, 1.21, 0.25], ellbogen: [-0.9, -0.7, -0.1], finger: [0.14, 1, 0.1], flaeche: [1, 0, -0.1], griff: 0.12},
        {ziel: [0.036, 1.21, 0.25], ellbogen: [0.9, -0.7, -0.1], finger: [-0.14, 1, 0.1], flaeche: [-1, 0, -0.1], griff: 0.12},
      ]};
      k.setze(mischePose(kp, staunt, weich(t, 1.9, 2.4)));
      const nein = weich(t, 1.85, 2.15);
      const wedel = Math.sin(Math.max(0, t - 1.95) * 12.5) * weich(t, 1.95, 2.15);
      const fp: Pose = {
        ...steht(t), x: -0.3, z: -0.53, blick: 0.14, rumpf: [0.14, 0, 0], kopf: [0.24, 0.2 + 0.1 * Math.sin(t * 1.6), 0], lid: Math.max(0.2, blinzeln(t)),
        haende: [haengend(-1), {ziel: [0.06, 1.375, 0.2], ellbogen: [0.7, -1, 0], finger: [-0.42, 0.85, -0.05], flaeche: [-0.3, 0, -1], griff: 0.75}],
      };
      const ab: Pose = {
        ...fp, rumpf: [0.03, 0, 0], kopf: [0.02, -0.12 - 0.17 * wedel, 0.03], lid: blinzeln(t), brauen: 0.005,
        haende: [haengend(-1), {ziel: [0.13 + 0.02 * wedel, 1.33, 0.36], ellbogen: [0.7, -1, -0.1], finger: [0.36 * wedel, 1, 0.1], flaeche: [0, 0, 1], griff: 1, zeigen: true, gross: 1.3}],
      };
      const p = mischePose(fp, ab, nein);
      p.haende[1].zeigen = nein > 0.2;
      f.setze(p);
      const q = weich(t, 0, 3.2);
      b.kamera.position.set(mix(0.2, -0.02, q), 1.5, mix(1.55, 1.34, q));
      b.kamera.lookAt(0, mix(1.24, 1.3, q), -0.45);
      b.kamera.fov = 56;
    },
  };
};

/** 7b – GRS schrubbt, die Kundin schaut mit der Kaffeetasse ueber die Schulter */
const zuschauen = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  b.strahler(0xffeedd, 9, [0.9, 2.1, 0.6], [0.4, 1.5, -1.25], 0.4, 0.9, false);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const schwamm = b.schwamm();
  b.flasche(0xf2f5f7, 0.55, 0.957, 0.1);
  const eimer = b.eimer();
  eimer.position.set(-0.62, 1.38, -0.02);
  const tasse = new THREE.Group();
  const weiss = b.mat(0xf4efe4, 0.35);
  b.zylinder(0.042, 0.034, 0.088, weiss, 0, 0, 0, tasse);
  b.zylinder(0.037, 0.037, 0.004, b.mat(0x3a2114, 0.3), 0, 0.044, 0, tasse);
  b.netz(new THREE.TorusGeometry(0.024, 0.006, 10, 24), weiss, 0.05, 0, 0, tasse);
  b.scene.add(tasse);
  const blase = new THREE.MeshPhysicalMaterial({color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1});
  const blasen = Array.from({length: 40}, () => {
    const r = 0.006 + b.zufall() ** 2 * 0.02;
    const m = b.netz(new THREE.SphereGeometry(r, 16, 12), blase, 0, 0, 0);
    m.castShadow = false;
    const w = b.zufall() * 6.283;
    const a = 0.03 + b.zufall() * 0.12;
    return {m, x: Math.cos(w) * a * 1.5, z: Math.sin(w) * a, y: 0.775 + r * 0.6 + b.zufall() * 0.018};
  });
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const w = t * 9;
      const ziel: Dreier = [-0.03 + Math.cos(w) * 0.085, 0.93 + Math.sin(w * 2) * 0.006, 0.42 + Math.sin(w) * 0.06];
      const p = {...amBecken(t * 1.66, ziel), x: -0.07};
      f.setze(p);
      f.gruppe.updateMatrixWorld();
      const hand = f.gruppe.localToWorld(new THREE.Vector3(...ziel));
      schwamm.position.set(hand.x + 0.03, 0.795, hand.z + 0.095);
      schwamm.rotation.set(0.15, 0.3 + Math.sin(w) * 0.15, 0);
      for (const {m, x, y, z} of blasen) m.position.set(x - 0.04 + Math.cos(w - 0.6) * 0.03, y, z + Math.sin(w - 0.6) * 0.02);
      // reckt sich zur Seite und wird immer groesser
      const reck = weich(t, 0.15, 0.95);
      const kp: Pose = {
        ...steht(t), x: 0.36, z: -1.2, blick: -0.12, huefte: [0.02 * reck, 0.035 * reck, 0], rumpf: [0.1 + 0.12 * reck, 0, -0.04 - 0.1 * reck],
        kopf: [0.14, -0.1, -0.12 * reck], brauen: 0.012 * reck, augen: 1 + 0.16 * reck, mund: 0.36 * weich(t, 0.55, 0.9), froh: 1, lid: -0.1,
        fuesse: [{ziel: [-0.095, 0.085 + 0.045 * reck, 0], spitze: 0.35 * reck}, {ziel: [0.095, 0.085 + 0.045 * reck, 0.02], spitze: 0.35 * reck}],
        haende: [
          {ziel: [-0.055, 1.2, 0.27], ellbogen: [-0.9, -0.8, -0.1], finger: [0.75, 0.4, 0.45], flaeche: [0.5, 0, -0.8], griff: 0.42},
          {ziel: [0.075, 1.2, 0.27], ellbogen: [0.9, -0.8, -0.1], finger: [-0.75, 0.4, 0.45], flaeche: [-0.5, 0, -0.8], griff: 0.42},
        ],
      };
      k.setze(kp);
      k.gruppe.updateMatrixWorld();
      tasse.position.copy(k.gruppe.localToWorld(new THREE.Vector3(0.01, 1.255, 0.33)));
      tasse.rotation.y = 0.5;
      const q = weich(t, 0, 2);
      b.kamera.position.set(mix(0.5, 0.36, q), mix(1.52, 1.55, q), mix(1.12, 1.02, q));
      b.kamera.lookAt(mix(0.03, 0.05, q), mix(1.16, 1.2, q), -0.6);
      b.kamera.fov = 56;
    },
  };
};

/** 8b – Einschlagen: Auftrag erledigt */
const highfive = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  b.strahler(0xffeedd, 6, [0.2, 1.9, 1.7], [0, 1.55, -0.5], 0.55, 0.9, false);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const k = stelleKundin(b, akzent);
  const blitz = b.schein(0xfff2cf, 0.1, 0, 1.76, -0.3, 0);
  b.kasten(9, 0.1, 9, b.mat(0x8c98a3, 0.95), 0, 3.42, -1);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const holt = weich(t, 0, 0.26);
      const schlag = weich(t, 0.26, 0.42);
      const los = weich(t, 0.72, 1.15);
      const treff = Math.max(0, holt * 0.45 + schlag * 0.55);
      const fp: Pose = {...steht(t), x: -0.33, z: -0.52, blick: 0.42, rumpf: [0.04, 0, 0]};
      const kp: Pose = {...steht(t + 1), x: 0.33, z: -0.5, blick: -0.42, rumpf: [0.04, 0, 0]};
      // Innenhaende treffen sich ueber der Mitte
      const punkt = (s: number): Dreier => [s * mix(0.3, 0.028, schlag), mix(1.3, mix(1.6, 1.7, schlag), holt), mix(-0.2, -0.28, schlag)];
      const fq: Pose = {...fp, haende: [haengend(-1), {ziel: zuFigur(fp, punkt(-1)), ellbogen: [0.7, -1, 0.1], finger: richtung(fp, [0.1, 1, -0.05]), flaeche: richtung(fp, [1, 0, 0]), griff: 0.03, spreiz: 0.5}]};
      const kq: Pose = {...kp, haende: [{ziel: zuFigur(kp, punkt(1), GROESSE), ellbogen: [-0.7, -1, 0.1], finger: richtung(kp, [-0.1, 1, -0.05]), flaeche: richtung(kp, [-1, 0, 0]), griff: 0.03, spreiz: 0.5}, haengend(1)]};
      const fd: Pose = {...fp, blick: 0.42, haende: [haengend(-1), haengend(1)]};
      // danach drueckt sie sich vor Freude die Haende
      const kd: Pose = {...kp, haende: [
        {ziel: [-0.046, 1.2, 0.27], ellbogen: [-0.9, -0.7, -0.1], finger: [0.13, 1, 0.1], flaeche: [1, 0, -0.1], griff: 0.12},
        {ziel: [0.046, 1.2, 0.27], ellbogen: [0.9, -0.7, -0.1], finger: [-0.13, 1, 0.1], flaeche: [-1, 0, -0.1], griff: 0.12},
      ]};
      const huepf = 0.02 * Math.abs(Math.sin(klemme((t - 0.42) / 1.0) * Math.PI * 2));
      const fe = mischePose(fq, fd, los);
      const ke = mischePose(kq, kd, los);
      fe.kopf = [mix(-0.08, 0.02, los) , mix(0.1, -0.3, los), 0];
      fe.brauen = 0.007 * treff;
      ke.kopf = [mix(-0.08, 0.02, los), mix(-0.05, 0.28, los), 0.06];
      ke.huefte = [0, huepf - 0.01, 0];
      Object.assign(ke, {brauen: 0.006, mund: mix(0.25, 0.5, schlag), froh: 1});
      f.setze(fe);
      k.setze(ke);
      const g = Math.sin(klemme((t - 0.4) / 0.3) * Math.PI);
      blitz.material.opacity = 0.8 * g;
      blitz.scale.setScalar(0.12 + 0.55 * g);
      const q = weich(t, 0, 2);
      b.kamera.position.set(mix(-0.06, 0.06, q), 1.5, mix(1.52, 1.36, q));
      b.kamera.lookAt(0, mix(1.36, 1.32, q), -0.45);
      b.kamera.fov = 56;
    },
  };
};

// ---------- Trailer und Aufruf ----------

/** Kueche mit Kundin: Buehne fuer die beiden Reaktionen im Trailer */
const kundenkueche = (akzent: string) => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  // Gesicht ist hier die Hauptsache: weiches Licht von vorn
  b.strahler(0xffeedd, 2.5, [0.5, 1.75, 1.4], [0, 1.5, -0.5], 0.5, 0.9, false);
  const f = new Figur(akzent, 'kundin');
  f.gruppe.scale.setScalar(0.95);
  b.scene.add(f.gruppe);
  return {b, f};
};

/** Trailer – Kundin sieht die Spuele und schlaegt die Haende vors Gesicht */
const kundinSchreck = (akzent: string): Buehne => {
  const {b, f} = kundenkueche(akzent);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const steh: Pose = {...steht(t), x: 0.02, z: -0.5, rumpf: [0.06, 0, 0], kopf: [0.1, 0, 0], brauen: 0.009, augen: 1.16, mund: 0.42, lid: -0.2};
      const vorn: Pose = {...steh, haende: [-1, 1].map((s) => ({ziel: [s * 0.17, 1.33, 0.27], ellbogen: [s * 0.8, -1, -0.2], finger: [-s * 0.15, 1, 0], flaeche: [0, 0, -1], griff: 0.12, spreiz: 1})) as Pose['haende']};
      // Finger gespreizt: sie linst zwischen ihnen durch
      const gesicht: Pose = {
        ...vorn, rumpf: [0.12, 0, 0], kopf: [0.16, Math.sin(t * 17) * 0.05, 0.03], mund: 0.55,
        haende: [-1, 1].map((s) => ({ziel: [s * 0.078, 1.5, 0.225], ellbogen: [s * 0.9, -0.9, 0.1], finger: [-s * 0.1, 1, -0.12], flaeche: [s * 0.1, 0, -1], griff: 0.06, spreiz: 1})) as Pose['haende'],
      };
      f.setze(mischePose(vorn, gesicht, weich(t, 0.06, 0.3)));
      const k = t / 1;
      b.kamera.position.set(mix(0.2, 0.12, k), mix(1.5, 1.52, k), mix(0.86, 0.62, k));
      b.kamera.lookAt(0.02, 1.46, -0.45);
      b.kamera.fov = 42;
    },
  };
};

/** Trailer – Kundin sieht das Ergebnis, Kinnlade faellt runter */
const kundinStaunt = (akzent: string): Buehne => {
  const {b, f} = kundenkueche(akzent);
  // Das saubere Becken strahlt von unten hoch
  const glanz = b.strahler(0xdff2ff, 0, [0, 0.9, 0.1], [0, 1.6, -0.45], 0.8, 0.9, false);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const fall = weich(t, 0.02, 0.2);
      const nach = Math.sin(klemme((t - 0.2) / 0.22) * Math.PI) * 0.16;
      glanz.intensity = 1.6 * fall;
      const weg: Pose = {
        ...steht(t), x: 0.02, z: -0.5,
        rumpf: [mix(0.1, -0.02, fall), 0, 0],
        kopf: [mix(0.12, -0.06, fall), 0.02, mix(0, -0.05, fall)],
        haende: [-1, 1].map((s) => ({ziel: [s * mix(0.2, 0.25, fall), mix(1.3, 1.37, fall), 0.29], ellbogen: [s * 0.9, -1, -0.1], finger: [s * 0.25, 1, 0.1], flaeche: [-s * 0.35, 0, 1], griff: 0.08, spreiz: 1})) as Pose['haende'],
        mund: mix(0.1, 1, fall) - nach, augen: mix(1, 1.24, fall), brauen: 0.013 * fall, lid: -0.24 * fall,
      };
      // im langen Clip: Haende an die Wangen, sie kann es nicht fassen
      const wangen: Pose = {
        ...weg, rumpf: [0.05, 0, 0], kopf: [0.04, Math.sin(t * 9) * 0.07, 0.05], mund: 0.6, lid: -0.2,
        haende: [-1, 1].map((s) => ({ziel: [s * 0.105, 1.475, 0.17], ellbogen: [s * 0.9, -0.9, 0.1], finger: [s * 0.12, 1, -0.2], flaeche: [-s, 0, -0.35], griff: 0.12, spreiz: 0.4})) as Pose['haende'],
      };
      f.setze(mischePose(weg, wangen, weich(t, 0.72, 1.1)));
      const k = weich(t, 0, 0.6);
      b.kamera.position.set(mix(0.1, 0.05, k), 1.5, mix(0.8, 0.52, k));
      b.kamera.lookAt(0.02, mix(1.45, 1.47, k), -0.45);
      b.kamera.fov = 42;
    },
  };
};

/** Trailer – Handschuh hochziehen, loslassen, Blick in die Kamera */
const handschuhe = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      const ziehen = weich(t, 0, 0.2);
      const los = weich(t, 0.22, 0.3);
      const zug = Math.max(0.02, ziehen * (1 - los));
      const faust = weich(t, 0.3, 0.42);
      f.setze({
        ...steht(t), x: 0.02, z: -0.5,
        rumpf: [0.08, -0.08, 0], kopf: [0.05 + 0.09 * Math.sin(klemme((t - 0.62) / 0.4) * Math.PI), 0.02, 0.03], lid: 0.12, brauen: -0.0035,
        haende: [
          {ziel: [-0.13, 1.36 + 0.015 * los, 0.33], ellbogen: [-0.9, -1, 0], finger: [0.06, 1, 0.08], flaeche: [0.5, 0, -0.85], griff: mix(0.04, 1, faust), spreiz: 1 - faust, zug},
          {ziel: [mix(-0.03, 0.07, los), mix(1.345, 1.22, Math.max(ziehen * 0.45, los)), 0.36], ellbogen: [0.9, -0.7, -0.1], finger: [-1, 0.05, -0.25], flaeche: [-0.25, 0, -1], griff: mix(0.7, 0.3, los)},
        ],
      });
      const k = Math.min(1.25, t);
      b.kamera.position.set(mix(0.1, 0.06, k), mix(1.42, 1.46, k), mix(0.8, 0.6, k));
      b.kamera.lookAt(-0.01, 1.45, -0.4);
      b.kamera.fov = 44;
    },
  };
};

/** Aufruf – aus dem Daumen-hoch von Szene 8 heraus: Arm schwingt vor, Finger zeigt genau in die Kamera */
const zeigt = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b);
  b.spuelzeile(null);
  kuechenlicht(b);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  const schwamm = b.schwamm();
  schwamm.position.set(0.42, 0.98, 0.1);
  schwamm.rotation.y = 0.4;
  const eimer = b.eimer();
  eimer.position.set(-0.62, 1.38, -0.02);
  b.kasten(9, 0.1, 9, b.mat(0x8c98a3, 0.95), 0, 3.42, -1);
  return {
    scene: b.scene,
    kamera: b.kamera,
    bewege: (t) => {
      // springt mit dem Fingerzeig heran (am Hahn vorbei), danach nur noch langsames Heranfahren
      const k = weich(t, 0.05, 0.75);
      const ruhig = klemme(t / 5);
      b.kamera.position.set(mix(0.1, 0.07, k), mix(1.5, 1.46, k), mix(1.08, 0.6, k) - 0.05 * ruhig);
      b.kamera.lookAt(0, mix(1.27, 1.46, k), -0.45);
      b.kamera.fov = mix(56, 64, k);
      const daumen: Pose = {
        ...steht(t), x: 0.02, z: FIGUR_Z, rumpf: [0.09, -0.06, 0], kopf: [0, 0, 0.05], brauen: 0.006,
        haende: [
          {ziel: [-0.33, 1.005, 0.31], ellbogen: [-0.9, 0.1, -0.6], finger: [0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.12},
          {ziel: [0.27, 1.27, 0.3], ellbogen: [0.6, -1, -0.1], finger: [-0.75, 0.1, 0.65], flaeche: [-0.55, 0, -0.8], griff: 1, daumen: true},
        ],
      };
      // Richtung Schulter -> Linse, zweimal mit Nachdruck
      const stoss = Math.sin(klemme((t - 0.72) / 0.3) * Math.PI) + Math.sin(klemme((t - 2.2) / 0.32) * Math.PI);
      const linse = b.kamera.position.clone().sub(new THREE.Vector3(0.02, 0, FIGUR_Z));
      const hand = new THREE.Vector3(-0.07, 1.36 + 0.006 * stoss, 0.5 + 0.04 * stoss);
      const innen = new THREE.Vector3(1, -0.3, 0).normalize();
      // knapp an der Linse vorbei gezielt, damit der Finger als Finger erkennbar bleibt.
      // Der gestreckte Finger ist leicht zur Handflaeche gebeugt, das wird hier ausgeglichen.
      const finger = linse.clone().add(new THREE.Vector3(0.12, 0.04, 0)).sub(hand).normalize().addScaledVector(innen, -0.25).normalize();
      const zeig: Pose = {
        ...daumen, rumpf: [0.13, 0.16, 0], kopf: [0.03 + 0.05 * stoss, 0.02, -0.05], brauen: 0.008,
        haende: [
          {ziel: hand.toArray() as [number, number, number], ellbogen: [-0.9, -0.5, -0.1], finger: finger.toArray() as [number, number, number], flaeche: innen.toArray() as [number, number, number], griff: 1, zeigen: true, gross: 1.5},
          {ziel: [0.34, 1.005, 0.31], ellbogen: [0.9, 0.1, -0.6], finger: [-0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.12},
        ],
      };
      const p = weich(t, 0.12, 0.72);
      const pose = mischePose(daumen, zeig, p);
      pose.haende[0].zeigen = p > 0.25;
      pose.haende[1].daumen = p < 0.3;
      f.setze(pose);
    },
  };
};

export const SZENEN: Record<string, (akzent: string) => Buehne> = {
  anfahrt, eimer: eimerGriff, gehweg, haus, 'kundin-aufgabe': kundinAufgabe, klingeln, 'kundin-licht': kundinLicht, tuer, gruss, flur, kueche,
  'kundin-sorge': kundinSorge, material, schrubben, zuschauen, highfive, fertig,
  'kundin-schreck': kundinSchreck, 'kundin-staunt': kundinStaunt, handschuhe, zeigt,
};
/** Szenen, die kuerzer sind als SZENE_SEKUNDEN: so lang, wie die Vorlage sie braucht */
export const KURZ: Record<string, number> = {
  eimer: 2, 'kundin-aufgabe': 2.8, 'kundin-licht': 2.2, tuer: 2, gruss: 1.5, flur: 2, kueche: 2, 'kundin-sorge': 3.3, zuschauen: 2, highfive: 2,
  'kundin-schreck': 1, 'kundin-staunt': 1.8, handschuhe: 1.4, zeigt: 4.4,
};
