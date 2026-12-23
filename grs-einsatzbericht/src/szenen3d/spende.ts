import * as THREE from 'three';
import {Figur, haengend, richtung, stand, steht, zuFigur, type Pose, type V3} from './figur';
import {FIGUR_Z, kuechenlicht, raum, type Oeffnung} from './kueche';
import {HIMMELBLAU, nebel, sternTextur, stoff, wuerfel} from './olympia';
import {altstadt, Lichtlein} from './stadt';
import {Bau, type Buehne, klemme, mischePose, mix, weich} from './werkstatt';

/**
 * Szenen fuer "Spende": dieselbe Kueche und dieselbe Figur wie im Spuelen-Video.
 * Aus der sauberen Spuele steigt ein Licht auf, fliegt ueber Muenchen und teilt sich.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Zeitpunkte, an denen auch Ton und Schrift haengen (Sekunden im Clip) */
export const SPENDE_MOMENT = {teilung: 1.35, fensterAn: 1.05, handschuh: 0.4, ablegen: 1.15};

const FENSTER: Oeffnung = {breit: 1.7, unten: 0.98, oben: 2.62};

/** Weiche Kurve durch Stuetzpunkte, Zeit in Sekunden je Punkt. Davor und danach geht es geradlinig weiter. */
const bahn = (punkte: [t: number, ort: V3][]) => {
  const zeiten = punkte.map(([t]) => t);
  const orte = punkte.map(([, o]) => V(...o));
  const tang = orte.map((_, i) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(orte.length - 1, i + 1)];
    return orte[b].clone().sub(orte[a]).divideScalar(zeiten[b] - zeiten[a]);
  });
  return (t: number) => {
    const n = zeiten.length - 1;
    if (t <= zeiten[0]) return orte[0].clone().addScaledVector(tang[0], t - zeiten[0]);
    if (t >= zeiten[n]) return orte[n].clone().addScaledVector(tang[n], t - zeiten[n]);
    const i = zeiten.findLastIndex((z) => t >= z);
    const d = zeiten[i + 1] - zeiten[i];
    const u = (t - zeiten[i]) / d;
    const [u2, u3] = [u * u, u * u * u];
    return V(0, 0, 0)
      .addScaledVector(orte[i], 2 * u3 - 3 * u2 + 1)
      .addScaledVector(tang[i], (u3 - 2 * u2 + u) * d)
      .addScaledVector(orte[i + 1], -2 * u3 + 3 * u2)
      .addScaledVector(tang[i + 1], (u3 - u2) * d);
  };
};

/** Vierzackiger Glanzstern im Raum */
const glanz = (b: Bau, x: number, y: number, z: number) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: sternTextur(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false}));
  s.position.set(x, y, z);
  b.scene.add(s);
  const hof = b.schein(HIMMELBLAU, 1, x, y, z, 0);
  hof.material.depthTest = false;
  return (groesse: number, hell: number) => {
    s.scale.setScalar(Math.max(1e-4, groesse * hell));
    s.material.opacity = Math.min(1, hell * 1.5);
    hof.scale.setScalar(Math.max(1e-4, groesse * 0.9 * hell));
    hof.material.opacity = 0.55 * hell;
  };
};

/** Was sich im Edelstahl spiegelt: dunkler Raum mit hellen Lichtflaechen, wie beim Produktfoto */
const studio = () => {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x0b1420);
  const flaeche = (farbe: number, kraft: number, b: number, h: number, ort: V3) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({color: new THREE.Color(farbe).multiplyScalar(kraft), side: THREE.DoubleSide}));
    m.position.set(...ort);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  // Fenster mit vier Scheiben, Deckenlicht, blaue und warme Kante, grosse weiche Flaeche hinter der Kamera
  for (const x of [-0.75, 0.75]) for (const y of [-0.8, 0.8]) flaeche(0xf4f9ff, 3.4, 1.3, 1.4, [x - 1.2, 3.8 + y, 4.2]);
  flaeche(0xffffff, 3.6, 4.2, 0.5, [0.6, 5, 0.2]);
  flaeche(0x3fb0ff, 3.4, 0.9, 5, [-5, 1.6, 0.6]);
  flaeche(0xffd2a0, 1.7, 1.6, 2.6, [4.8, 2.2, -1.6]);
  flaeche(0xa8c6e6, 0.62, 9, 3.6, [0, 1.6, -5.5]);
  flaeche(0xffffff, 1.9, 1.1, 2.6, [1.9, 2.0, -5.2]);
  flaeche(0xb9c9da, 0.42, 14, 14, [0, -4, 0]);
  return s;
};

/** 1 – Hook: die frisch geputzte Spuele ganz nah, ein Lichtstreif zieht ueber den Stahl */
const hook = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x0a121d);
  b.kamera.near = 0.03;
  const {stahl} = b.spuelzeile(0.34, true);
  stahl.color.set(0xd5dde2);
  stahl.roughness = 0.19;
  stahl.metalness = 1;
  b.himmel(0xcfe3f7, 0x1c2430, 0.5);
  b.strahler(0xfff1dc, 6, [0.55, 2.3, -0.7], [0, 0.85, 0.05], 0.6, 0.8);
  b.strahler(HIMMELBLAU, 12, [-1.5, 1.7, -0.1], [0, 0.85, 0.05], 0.45, 0.9, false);
  const lauf = b.strahler(0xffffff, 8, [0, 1.5, 0.1], [0, 0.8, 0.05], 0.22, 1, false);
  // Wassertropfen: hier wurde gerade eben noch gewischt
  const tropfen = new THREE.MeshPhysicalMaterial({color: 0xeaf6ff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.02});
  for (let i = 0; i < 46; i++) {
    const r = 0.0016 + b.zufall() ** 2.4 * 0.0052;
    const [seite, u] = [b.zufall(), b.zufall()];
    const ort: V3 = seite < 0.55 ? [mix(-0.42, 0.42, u), 0.957, -0.262 - b.zufall() * 0.05] : [(b.zufall() < 0.5 ? -1 : 1) * (0.33 + b.zufall() * 0.12), 0.957, mix(-0.24, 0.2, u)];
    const t = b.netz(new THREE.SphereGeometry(r, 18, 12), tropfen, ...ort);
    t.scale.y = 0.55;
    t.castShadow = false;
  }
  const sterne = [
    {s: glanz(b, 0.235, 0.968, 0.205), ab: 0.3, g: 0.34}, {s: glanz(b, -0.155, 1.075, 0.24), ab: 0.44, g: 0.24}, {s: glanz(b, -0.2, 0.968, -0.212), ab: 0.8, g: 0.2},
    {s: glanz(b, 0.045, 0.765, 0.04), ab: 0.58, g: 0.19}, {s: glanz(b, -0.205, 0.775, 0.17), ab: 1.0, g: 0.2},
  ];
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 1.05, belichtung: 0.86, umwelt: studio(),
    bewege: (t) => {
      const k = weich(t, -0.8, 2.6);
      lauf.target.position.set(mix(-0.35, 0.42, weich(t, 0.05, 1.5)), 0.82, 0.02);
      lauf.position.x = lauf.target.position.x * 0.5;
      for (const {s, ab, g} of sterne) {
        const alter = t - ab;
        s(g, alter < 0 ? 0 : weich(alter, 0, 0.1) * mix(1, 0.42, weich(alter, 0.12, 0.8)) * (1 + 0.12 * Math.sin(t * 13 + ab * 20)));
      }
      b.kamera.position.set(mix(0.2, 0.09, k), mix(1.74, 1.67, k), mix(-0.86, -0.77, k));
      b.kamera.lookAt(mix(0.0, -0.005, k), mix(0.83, 0.81, k), mix(0.02, 0.03, k));
      b.kamera.fov = 46;
    },
  };
};

/** Leerer Handschuh, gleiche Masse wie an der Hand. Ursprung = Fingerspitzen, Stulpe zeigt nach +y. */
const leererHandschuh = (b: Bau) => {
  const g = new THREE.Group();
  const latex = new THREE.MeshStandardMaterial({color: 0x1b2027, roughness: 0.42, side: THREE.DoubleSide});
  b.kasten(0.078, 0.1, 0.022, latex, 0, 0.125, 0, g, 0.01);
  [0.058, 0.066, 0.061, 0.048].forEach((l, i) => {
    const m = b.netz(new THREE.CapsuleGeometry(0.0088, l * 0.95, 6, 12), latex, 0.0275 - i * 0.0183, 0.08 - l * 0.55, 0.003 * Math.sin(i * 2.1), g);
    m.rotation.set(0.12 * Math.sin(i * 1.7), 0, (1.5 - i) * 0.05);
  });
  const daumen = b.netz(new THREE.CapsuleGeometry(0.0105, 0.045, 6, 12), latex, 0.05, 0.125, 0.004, g);
  daumen.rotation.z = 0.55;
  const stulpe = b.netz(new THREE.CylinderGeometry(0.043, 0.036, 0.1, 30, 1, true), latex, 0, 0.215, 0, g);
  stulpe.scale.z = 0.62;
  const rand = b.netz(new THREE.TorusGeometry(0.043, 0.003, 8, 30), latex, 0, 0.265, 0, g);
  rand.rotation.x = Math.PI / 2;
  rand.scale.y = 0.62;
  b.scene.add(g);
  return g;
};

/** 2 – Handschuhe aus, zufriedener Blick ueber die saubere Kueche */
const feierabend = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b, false, FENSTER);
  b.spuelzeile(null, true);
  kuechenlicht(b);
  const stadt = altstadt((c, g, x, y, z, s, e) => b.schein(c, g, x, y, z, s, e), [3, -4.6, -62]);
  b.kamera.far = 800;
  b.scene.add(stadt.gruppe);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  f.handschuh(1, false);
  // der linke liegt schon auf der Platte, der rechte kommt jetzt herunter
  const [rechts, links] = [leererHandschuh(b), leererHandschuh(b)];
  links.scale.x = -1;
  links.position.set(0.56, 0.971, -0.19);
  links.rotation.set(-Math.PI / 2, 0, Math.PI + 0.55);
  const {handschuh: H, ablegen: AB} = SPENDE_MOMENT;
  return {
    scene: b.scene, kamera: b.kamera,
    bewege: (t) => {
      const p = weich(t, H, H + 0.6);
      const ablage = weich(t, AB, AB + 0.75);
      const ruhe = weich(t, AB + 0.7, AB + 1.4);
      const umschau = weich(t, AB + 0.85, AB + 1.4);
      const lid = steht(t).lid ?? 0;
      const basis: Pose = {
        ...steht(t), x: 0.02, z: FIGUR_Z, rumpf: [mix(0.1, 0.03, ruhe), 0.05 * Math.sin(t * 1.3) - 0.12 * ablage * (1 - ruhe), 0],
        kopf: [mix(mix(0.2, 0.26, ablage), -0.03, umschau), mix(0.3 * ablage, 0.4 * Math.sin((t - AB - 0.85) * 1.9), umschau), 0.03 * umschau], brauen: 0.005 * umschau, lid: Math.max(lid, mix(0.2, 0.04, umschau)),
      };
      const zieht: Pose = {
        ...basis,
        haende: [
          {ziel: [mix(-0.075, -0.115, p), 1.3, 0.34], ellbogen: [-0.9, -0.8, -0.1], finger: [0.86, 0.36, 0.1], flaeche: [0.1, -0.5, -0.85], griff: 0.06},
          {ziel: [mix(0.085, 0.27, p), mix(1.36, 1.34, p), mix(0.36, 0.34, p)], ellbogen: [0.9, -0.6, -0.1], finger: [-0.85, 0.1, 0.25], flaeche: [-0.1, -0.7, -0.6], griff: 0.62},
        ],
      };
      const legt: Pose = {
        ...basis,
        haende: [
          {ziel: [-0.31, 1.03, 0.31], ellbogen: [-0.9, 0.1, -0.6], finger: [0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.12},
          {ziel: [0.36, 1.08, 0.33], ellbogen: [0.9, 0, -0.5], finger: [0.1, -0.75, 0.75], flaeche: [-0.1, -0.7, -0.7], griff: 0.55},
        ],
      };
      const ruht: Pose = {
        ...basis,
        haende: [
          {ziel: [-0.31, 1.005, 0.31], ellbogen: [-0.9, 0.1, -0.6], finger: [0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.1},
          {ziel: [0.32, 1.005, 0.31], ellbogen: [0.9, 0.1, -0.6], finger: [-0.1, -0.35, 1], flaeche: [0, -1, 0], griff: 0.1},
        ],
      };
      const pose = mischePose(mischePose(zieht, legt, ablage), ruht, ruhe);
      f.handschuh(0, t < H + 0.03);
      f.setze(pose);
      f.gruppe.updateMatrixWorld();
      rechts.visible = t >= H + 0.03;
      // haengt an den Fingerspitzen der linken Hand, die Stulpe faellt nach unten
      const faellt = weich(t, H + 0.42, H + 0.85);
      const halt = f.gruppe.localToWorld(V(...pose.haende[1].ziel).add(V(mix(-0.085, -0.075, faellt), mix(0.005, -0.02, faellt), mix(0.03, 0.06, faellt))));
      const d = weich(t, AB + 0.3, AB + 0.78);
      rechts.position.copy(halt).lerp(V(0.43, 0.972, -0.1), d);
      rechts.rotation.set(mix(0.12, Math.PI / 2, d), 0, mix(mix(Math.PI / 2 + 0.36, Math.PI, faellt), Math.PI - 0.3, d));
      const k = weich(t, -0.5, 4.6);
      b.kamera.position.set(mix(0.36, 0.3, k), mix(1.5, 1.54, k), mix(1.02, 1.3, k));
      b.kamera.lookAt(mix(0.05, 0.13, k), mix(1.33, 1.36, k), -0.4);
      b.kamera.fov = 54;
    },
  };
};

/** 3a – Das Licht steigt aus der Spuele und zieht zum Fenster */
const aufstieg = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b, false, FENSTER);
  b.spuelzeile(null, true);
  b.strahler(0xfff1dc, 24, [0.5, 2.9, 1.1], [0, 0.95, -0.25], 0.75, 0.8);
  b.strahler(0x8fc0ff, 24, [-2.3, 2.5, -1.7], [0, 1.3, -0.5], 0.6, 0.8, false);
  b.strahler(0xffe9d2, 3, [0.35, 1.1, 1.5], [-0.1, 1.4, -0.4], 0.8, 0.9, false);
  const stadt = altstadt((c, g, x, y, z, s, e) => b.schein(c, g, x, y, z, s, e), [3.5, -4.6, -62]);
  b.kamera.far = 800;
  b.scene.add(stadt.gruppe);
  const f = new Figur(akzent);
  f.handschuh(0, false);
  f.handschuh(1, false);
  b.scene.add(f.gruppe);
  const weg = bahn([[-0.3, [0, 0.72, 0.02]], [0.25, [0.0, 0.93, 0.01]], [0.75, [0.05, 1.3, -0.04]], [1.2, [0.22, 1.56, -0.65]], [1.65, [0.62, 1.74, -1.9]], [2.05, [0.98, 1.84, -3.35]], [2.5, [1.6, 2.4, -6.5]]]);
  const licht = new Lichtlein((c, g, x, y, z, s, e) => b.schein(c, g, x, y, z, s, e), 0.055, weg, 0.7);
  b.scene.add(licht.gruppe);
  const lampe = b.punkt(HIMMELBLAU, 0, 0, 1, 0);
  return {
    scene: b.scene, kamera: b.kamera,
    bewege: (t) => {
      const an = weich(t, 0, 0.35);
      const ort = weg(t);
      licht.setze(t, an, 0);
      lampe.position.copy(ort).add(V(0, 0.02, 0.03));
      lampe.intensity = 1.6 * an;
      // die Figur steht daneben und schaut dem Licht nach
      const x = -0.52;
      const z = -0.86;
      const zu = Math.atan2(ort.x - x, ort.z - z);
      const blick = mix(0.55, 1.5, weich(t, 0.8, 1.9));
      const kopfhoehe = 1.63;
      const nick = Math.atan2(kopfhoehe - ort.y, Math.hypot(ort.x - x, ort.z - z));
      f.setze({
        ...steht(t), x, z, blick, kopf: [klemme(nick, -0.35, 0.55), klemme(zu - blick, -0.75, 0.75), 0.03], brauen: 0.007, augen: 1.06,
        haende: [haengend(-1), {...haengend(1), griff: 0.2}], fuesse: stand(),
      });
      const k = weich(t, 0.1, 2.1);
      const nah = weich(t, 1.35, 2.35);
      b.kamera.position.set(mix(0.3, 0.42, k) + 0.4 * nah, mix(1.4, 1.62, k) + 0.12 * nah, mix(1.05, 0.72, k) - 2.2 * nah);
      const blickpunkt = V(mix(0.0, ort.x, 0.55) - 0.06, mix(1.2, ort.y, 0.7), mix(-0.3, ort.z, 0.8));
      b.kamera.lookAt(blickpunkt);
      b.kamera.fov = 50;
    },
  };
};

/** 3b – Ueber Muenchen: an der Frauenkirche teilt sich das Licht */
const ueberMuenchen = (akzent: string): Buehne => {
  const b = new Bau(11, akzent, 0x03070e);
  b.kamera.far = 900;
  const zeit = {value: 0};
  const hof = (c: THREE.ColorRepresentation, g: number, x: number, y: number, z: number, s: number, e: THREE.Object3D) => b.schein(c, g, x, y, z, s, e);
  const stadt = altstadt(hof);
  b.scene.add(stadt.gruppe);
  const baenke = [[4, 3.4, -13, 80, 8, 0.2], [-8, 4.4, -46, 130, 11, 0.2]].map(([x, y, z, w, h, s]) => {
    const n = nebel(w, h, s, 0x3f86b8, zeit, 2.4);
    n.position.set(x, y, z);
    b.scene.add(n);
    return n;
  });
  const T = SPENDE_MOMENT.teilung;
  // steigt vor der Kirche auf, teilt sich ueber den Hauben und umarmt sie von beiden Seiten
  const S: V3 = [0.35, 12.7, 2];
  const bleibt = bahn([[-0.5, [2.6, 3.2, 24]], [0.3, [1.5, 6.6, 13]], [T, S], [T + 0.45, [-1.5, 12.2, 5]], [T + 0.95, [-2.55, 8.6, 7.6]], [T + 1.45, [-2.45, 4.7, 9]], [T + 2, [-2.2, 2.9, 9.2]], [T + 2.8, [-2.15, 2.7, 9.2]]]);
  const zieht = bahn([[0.3, [1.5, 6.6, 13]], [T, S], [T + 0.4, [3.3, 13.6, -8]], [T + 0.9, [8.6, 14.6, -42]], [T + 1.45, [19.5, 15.6, -115]], [T + 2.3, [37, 17.2, -245]]]);
  const nah = new Lichtlein(hof, 0.27, bleibt, 1.75);
  const fern = new Lichtlein(hof, 0.27, zieht, 1.6);
  b.scene.add(nah.gruppe, fern.gruppe);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0,
    bewege: (t) => {
      zeit.value = t + 5;
      baenke.forEach((n, i) => (n.position.x = [4, -8][i] + t * [0.7, -0.6][i]));
      const puls = 1 + 0.75 * Math.sin(klemme((t - T + 0.12) / 0.5) * Math.PI);
      const sanft = weich(t, T + 1.1, T + 2);
      nah.setze(t, 1, -0.35, 1, (u) => (u > t - 0.02 ? puls : 1) * mix(1, 0.8, sanft));
      const weite = (u: number) => 1 + Math.max(0, 3 - zieht(u).z) * 0.021;
      fern.setze(t, weich(t, T - 0.02, T + 0.12), T, 1, weite);
      stadt.lichter[0].value.copy(bleibt(t));
      stadt.lichter[1].value.copy(t > T ? zieht(t) : V(0, 1e4, 0));
      const k = weich(t, -0.9, 3.9);
      b.kamera.position.set(mix(0.9, -0.5, k), mix(6.1, 8.3, k), mix(30, 24.5, k));
      b.kamera.lookAt(mix(1.1, 0.75, k), mix(7.0, 7.3, k), -6);
      b.kamera.fov = 43;
    },
  };
};

/** 4a – Altbaufenster in Muenchen: das Licht landet auf dem Fensterbrett, drinnen wird es warm */
const fenster = (akzent: string): Buehne => {
  const b = new Bau(23, akzent, 0x050b15);
  b.kamera.far = 800;
  const hof = (c: THREE.ColorRepresentation, g: number, x: number, y: number, z: number, s: number, e: THREE.Object3D) => b.schein(c, g, x, y, z, s, e);
  const stadt = altstadt(hof, [2.95, -5.4, -47], 19);
  b.scene.add(stadt.gruppe);
  const putz = b.mat(0x5b6d84, 0.95);
  const stuck = b.mat(0x8799ae, 0.85);
  const holz = b.mat(0xdfe6ec, 0.55);
  const [B, H, U] = [0.92, 1.5, 0.95];
  const KANTE = 0.79;
  b.wandMitLoch([-3.4, KANTE, -1.5, 5], [-B / 2, B / 2, U, U + H], 0.4, putz, 0);
  // Hausecke mit Quadern
  for (let y = -1.4; y < 4.6; y += 0.42) b.kasten(0.17, 0.38, 0.05, stuck, KANTE - 0.08, y, 0.01, undefined, 0.012);
  // Fensterumrahmung mit Verdachung, Sims
  for (const s of [-1, 1]) b.kasten(0.13, H + 0.12, 0.07, stuck, s * (B / 2 + 0.075), U + H / 2, 0.025, undefined, 0.012);
  b.kasten(B + 0.34, 0.14, 0.09, stuck, 0, U + H + 0.08, 0.03, undefined, 0.012);
  b.kasten(B + 0.38, 0.06, 0.2, stuck, 0, U + H + 0.18, 0.07, undefined, 0.012);
  b.kasten(B + 0.32, 0.07, 0.24, stuck, 0, U - 0.045, 0.09, undefined, 0.014);
  // Fluegel mit Sprossen
  for (const s of [-1, 1]) {
    b.kasten(0.055, H, 0.06, holz, s * (B / 2 - 0.028), U + H / 2, -0.09, undefined, 0.008);
    b.kasten(B / 2, 0.055, 0.06, holz, (s * B) / 4, U + 0.028, -0.09, undefined, 0.008);
    b.kasten(B / 2, 0.055, 0.06, holz, (s * B) / 4, U + H - 0.028, -0.09, undefined, 0.008);
  }
  b.kasten(0.075, H, 0.07, holz, 0, U + H / 2, -0.085, undefined, 0.01);
  b.kasten(B, 0.05, 0.065, holz, 0, U + H * 0.7, -0.087, undefined, 0.008);
  // Zimmer dahinter: warme Wand, Vorhaenge, Lampe
  const warm = {value: 0};
  const zimmer = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2),
    stoff('float d = length((vP.xy - vec2(0.1, 0.1)) * vec2(1.0, 0.8)); c = mix(vec3(0.010, 0.020, 0.036), vec3(1.0, 0.47, 0.15) * (0.30 + 1.1 * exp(-d * d * 4.5)), uWarm);', {uWarm: warm}, 0),
  );
  zimmer.position.set(0, U + H / 2, -0.75);
  b.scene.add(zimmer);
  const falten = new THREE.PlaneGeometry(0.34, H + 0.1, 60, 1);
  const p = falten.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * Math.sin(p.getX(i) * 78));
  falten.computeVertexNormals();
  const tuell = stoff('float falte = 0.55 + 0.45 * sin(vP.x * 78.0 + 1.0); c = mix(vec3(0.030, 0.050, 0.078) * (0.5 + falte), vec3(1.0, 0.55, 0.23) * (0.26 + 0.42 * falte), uWarm);', {uWarm: warm}, 0, {side: THREE.DoubleSide});
  for (const s of [-1, 1]) {
    const v = new THREE.Mesh(falten, tuell);
    v.position.set(s * 0.33, U + H / 2, -0.26);
    b.scene.add(v);
  }
  // Pflanze auf der Fensterbank innen, Blumenkasten aussen
  const blatt = b.mat(0x2c5a45, 0.7);
  b.zylinder(0.06, 0.045, 0.1, b.mat(0xb7684a, 0.8), 0.17, U + 0.06, -0.17);
  for (let i = 0; i < 9; i++) {
    const w = (i / 9) * 6.283;
    const m = b.netz(new THREE.SphereGeometry(1, 14, 10), blatt, 0.17 + Math.cos(w) * 0.045, U + 0.17 + 0.03 * (i % 3), -0.17 + Math.sin(w) * 0.03);
    m.scale.set(0.02, 0.07, 0.01);
    m.rotation.set(0.5 * Math.sin(w), 0, -0.7 * Math.cos(w));
  }
  b.kasten(0.78, 0.13, 0.15, b.mat(0x35506e, 0.7), 0, U + 0.055, 0.12, undefined, 0.02);
  const bluete = [b.mat(0xf2f6fa, 0.6), b.mat(akzent, 0.6), b.mat(0xdbe9f5, 0.6)];
  for (let i = 0; i < 70; i++) {
    const [x, h] = [(b.zufall() - 0.5) * 0.74, b.zufall()];
    const m = b.netz(new THREE.SphereGeometry(1, 10, 8), i % 3 ? blatt : bluete[Math.floor(b.zufall() * 3)], x, U + 0.12 + 0.1 * h * (1 - Math.abs(x)), 0.12 + (b.zufall() - 0.5) * 0.14);
    m.scale.setScalar(i % 3 ? 0.022 + 0.014 * b.zufall() : 0.015 + 0.01 * b.zufall());
  }
  b.himmel(0x6f9ed0, 0x1a2433, 0.62);
  b.strahler(0xa9d4ff, 60, [4.5, 6, 5], [0, 1.6, 0], 0.5, 0.8);
  const schimmer = b.punkt(0xffa95c, 0, 0, U + 0.8, 0.35);
  const {fensterAn: AN} = SPENDE_MOMENT;
  const weg = bahn([[-0.5, [3.6, 5.2, -7]], [0.15, [1.7, 3.35, -0.6]], [0.65, [0.62, 2.2, 0.62]], [1.05, [0.1, 1.55, 0.5]], [1.5, [-0.02, 1.4, 0.36]], [2.6, [-0.03, 1.38, 0.34]]]);
  const licht = new Lichtlein(hof, 0.05, weg, 0.85);
  b.scene.add(licht.gruppe);
  const lampe = b.punkt(HIMMELBLAU, 0, 0, 2, 0.5);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.1,
    bewege: (t) => {
      const an = weich(t, AN, AN + 0.6);
      warm.value = an;
      schimmer.intensity = 1.5 * an;
      licht.setze(t, 1 - 0.25 * an, -0.5, 1 - 0.7 * weich(t, 1.4, 2.2));
      lampe.position.copy(weg(t)).add(V(0, 0, 0.08));
      lampe.intensity = 1.3;
      const k = weich(t, -0.6, 2.8);
      b.kamera.position.set(mix(0.95, 0.76, k), mix(1.95, 1.8, k), mix(5.1, 4.5, k));
      b.kamera.lookAt(mix(0.44, 0.38, k), mix(1.62, 1.5, k), 0);
      b.kamera.fov = 39;
    },
  };
};

/** Kind als reine Silhouette: kein Gesicht, nur eine Lichtkante. Fuesse im Nullpunkt, 1,14 m gross, schaut nach +x. */
const kind = (licht: THREE.IUniform<THREE.Vector3>) => {
  const g = new THREE.Group();
  const schwarz = stoff(
    `vec3 zu = uL - vWelt; float nah = 1.0 / (1.0 + dot(zu, zu) * 0.9);
    vec3 n = normalize(vN); vec3 l = normalize((viewMatrix * vec4(normalize(zu), 0.0)).xyz);
    float rand = pow(1.0 - abs(n.z), 3.4) * smoothstep(0.05, 0.8, dot(n, l));
    c = vec3(0.004, 0.010, 0.020) + uBlau * rand * nah * uRand;`,
    {uL: licht, uRand: {value: 2.6}, uBlau: {value: new THREE.Color(HIMMELBLAU)}}, 0,
  );
  // Im Gesicht keine Lichtkante: es bleibt reine Silhouette
  const gesicht = schwarz.clone();
  gesicht.uniforms = {...schwarz.uniforms, uRand: {value: 0.0}};
  const teil = (geo: THREE.BufferGeometry, x: number, y: number, z: number, eltern: THREE.Object3D = g) => {
    const m = new THREE.Mesh(geo, schwarz);
    m.position.set(x, y, z);
    eltern.add(m);
    return m;
  };
  const rohr = (punkte: V3[], r: [number, number], eltern: THREE.Object3D = g) => {
    const kurve = new THREE.CatmullRomCurve3(punkte.map((p) => V(...p)));
    const geo = new THREE.TubeGeometry(kurve, 24, 1, 14);
    const p = geo.attributes.position as THREE.BufferAttribute;
    // Rohr laeuft von r[0] auf r[1] zu
    for (let i = 0; i <= 24; i++) {
      const m = kurve.getPointAt(i / 24);
      const rad = mix(r[0], r[1], i / 24);
      for (let k = 0; k <= 14; k++) {
        const n = i * 15 + k;
        p.setXYZ(n, m.x + (p.getX(n) - m.x) * rad, m.y + (p.getY(n) - m.y) * rad, m.z + (p.getZ(n) - m.z) * rad);
      }
    }
    geo.computeVertexNormals();
    teil(geo, 0, 0, 0, eltern);
    teil(new THREE.SphereGeometry(r[1], 14, 10), ...punkte.at(-1)!, eltern);
    teil(new THREE.SphereGeometry(r[0], 14, 10), ...punkte[0], eltern);
  };
  // Beine, Schuhe
  for (const [z, vor] of [[0.055, 0.05], [-0.055, -0.045]]) {
    rohr([[0, 0.5, z], [0.012 + vor * 0.6, 0.29, z], [vor, 0.07, z * 1.1]], [0.062, 0.036]);
    const schuh = teil(new THREE.SphereGeometry(1, 20, 14), vor + 0.035, 0.032, z * 1.15);
    schuh.scale.set(0.082, 0.036, 0.04);
  }
  // kurze Hose und Pulli, leicht ausgestellt
  const lathe = (profil: [number, number][]) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(profil.map(([y, r]) => V(r, y, 0)), false, 'centripetal').getPoints(40).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 30);
  for (const [z, vor] of [[0.055, 0.02], [-0.055, -0.018]]) rohr([[0, 0.52, z], [vor, 0.36, z]], [0.078, 0.076]);
  const rumpf = teil(lathe([[0.44, 0], [0.445, 0.115], [0.5, 0.122], [0.62, 0.112], [0.74, 0.103], [0.815, 0.088], [0.86, 0.05], [0.87, 0]]), 0, 0, 0);
  rumpf.scale.z = 1.12;
  rumpf.scale.x = 0.94;
  // Kopf mit Haaren, in den Nacken gelegt
  const kopf = new THREE.Group();
  kopf.position.set(0.008, 0.875, 0);
  kopf.rotation.z = 0.36;
  g.add(kopf);
  rohr([[0, -0.03, 0], [0.004, 0.05, 0]], [0.04, 0.04], kopf);
  const schaedel = teil(new THREE.SphereGeometry(1, 32, 24), 0, 0.145, 0, kopf);
  schaedel.scale.set(0.107, 0.113, 0.098);
  schaedel.material = gesicht;
  // Profil: Stirn, Stupsnase, Lippen, Kinn
  const profil = (x: number, y: number, r: V3) => {
    const m = teil(new THREE.SphereGeometry(1, 16, 12), x, y, 0, kopf);
    m.scale.set(...r);
    m.material = gesicht;
  };
  profil(0.05, 0.095, [0.052, 0.054, 0.066]);
  profil(0.105, 0.128, [0.0125, 0.0105, 0.011]);
  profil(0.092, 0.094, [0.012, 0.0085, 0.02]);
  profil(0.09, 0.081, [0.0115, 0.0075, 0.018]);
  profil(0.076, 0.06, [0.021, 0.0165, 0.026]);
  const haare = teil(new THREE.SphereGeometry(1, 30, 20), -0.018, 0.168, 0, kopf);
  haare.scale.set(0.112, 0.107, 0.109);
  const z = wuerfel(77);
  for (let i = 0; i < 26; i++) {
    const w = mix(0.75, 3.7, i / 25) + (z() - 0.5) * 0.1;
    const s = teil(new THREE.SphereGeometry(1, 12, 9), -0.018 + Math.cos(w) * 0.098, 0.168 + Math.sin(w) * 0.095, (z() - 0.5) * 0.08, kopf);
    s.scale.set(0.016 + 0.006 * z(), 0.034 + 0.012 * z(), 0.02);
    s.rotation.z = w - Math.PI / 2 + 0.95 + (z() - 0.5) * 0.5;
  }
  // Arme: einer streckt sich dem Licht entgegen, der andere haengt locker
  const arm = new THREE.Group();
  arm.position.set(0.01, 0.8, 0.095);
  g.add(arm);
  rohr([[0, 0, 0], [0.105, -0.03, 0.02], [0.2, 0.055, 0.02]], [0.043, 0.03], arm);
  rohr([[0.195, 0.05, 0.02], [0.262, 0.125, 0.018]], [0.026, 0.02], arm);
  const hand = new THREE.Group();
  hand.position.set(0.272, 0.138, 0.018);
  hand.rotation.z = 0.82;
  arm.add(hand);
  teil(new THREE.SphereGeometry(1, 16, 12), 0.018, 0, 0, hand).scale.set(0.029, 0.013, 0.026);
  for (let i = 0; i < 4; i++) {
    const f = teil(new THREE.CapsuleGeometry(0.0062, 0.034 - 0.004 * Math.abs(i - 1.4), 5, 10), 0.056, 0.001 + 0.005 * i, 0.017 - i * 0.0115, hand);
    f.rotation.z = -Math.PI / 2 + 0.12 + 0.13 * i;
  }
  const daumen = teil(new THREE.CapsuleGeometry(0.0068, 0.024, 5, 10), 0.022, 0.022, 0.014, hand);
  daumen.rotation.z = -0.65;
  rohr([[-0.005, 0.8, -0.1], [-0.05, 0.66, -0.13], [-0.03, 0.53, -0.125]], [0.042, 0.028]);
  teil(new THREE.SphereGeometry(1, 14, 10), -0.02, 0.495, -0.125).scale.set(0.022, 0.036, 0.018);
  return {gruppe: g, kopf, arm};
};

/** 4b – Weit weg, dort daemmert es schon: ein Kind auf einem Huegel schaut in das Licht */
const weitWeg = (akzent: string): Buehne => {
  const b = new Bau(31, akzent, 0x03070e);
  b.kamera.far = 700;
  const zeit = {value: 0};
  const hof = (c: THREE.ColorRepresentation, g: number, x: number, y: number, z: number, s: number, e: THREE.Object3D) => b.schein(c, g, x, y, z, s, e);
  const himmel = new THREE.Mesh(
    new THREE.SphereGeometry(330, 48, 32),
    stoff(
      `vec3 r = normalize(vP); float h = max(r.y, -0.05);
      c = mix(vec3(0.115, 0.300, 0.470), vec3(0.018, 0.062, 0.135), smoothstep(-0.03, 0.20, h));
      c = mix(c, vec3(0.0025, 0.008, 0.022), smoothstep(0.16, 0.52, h));
      c += vec3(0.42, 0.60, 0.70) * exp(-max(h, 0.0) * 17.0) * exp(-pow((r.x + 0.10) * 2.6, 2.0)) * 0.62;
      float band = wolke(vec2(r.x * 2.4 + 1.0, h * 15.0)); c += vec3(0.10, 0.20, 0.28) * smoothstep(0.46, 0.72, band) * exp(-max(h, 0.0) * 9.0) * 0.55;
      vec2 z = vec2(atan(r.x, -r.z), asin(clamp(h, 0.0, 1.0))) * 70.0; vec2 f = fract(z) - 0.5; float s = zufall(floor(z));
      c += vec3(0.6, 0.75, 0.95) * step(0.972, s) * exp(-dot(f, f) * 230.0) * (s - 0.966) * 34.0 * smoothstep(0.13, 0.34, h);`,
      {}, 0, {side: THREE.BackSide, depthWrite: false},
    ),
  );
  b.scene.add(himmel);
  // Huegelketten im Morgendunst: je weiter, desto heller
  const kette = (z: number, tief: number, hoch: number, farbe: string, v: number, takt: number) => {
    const n = 260;
    const geo = new THREE.PlaneGeometry(Math.abs(z) * 2.2, 1, n, 1);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i <= n; i++) {
      const x = p.getX(i) * takt;
      p.setY(i, tief + hoch * (0.5 * Math.sin(x + v) + 0.28 * Math.sin(x * 2.3 + v * 2.1) + 0.1 * Math.sin(x * 5.7 + v * 3.7) + 0.035 * Math.sin(x * 23 + v)));
      p.setY(i + n + 1, -60);
    }
    const m = new THREE.Mesh(geo, stoff(`c = ${farbe} * (1.0 + 0.9 * exp((vP.y - ${tief.toFixed(1)}) * -0.12) * 0.25);`, {}, 0));
    m.position.z = z;
    b.scene.add(m);
  };
  kette(-240, 4, 12, 'vec3(0.085, 0.205, 0.320)', 0.4, 0.03);
  kette(-150, -3, 9, 'vec3(0.045, 0.120, 0.200)', 2.2, 0.042);
  kette(-80, -6, 6, 'vec3(0.020, 0.060, 0.108)', 4.4, 0.07);
  kette(-38, -5.2, 2.6, 'vec3(0.009, 0.028, 0.054)', 1.1, 0.13);
  // runder Baum auf dem naechsten Ruecken
  const laub = stoff('c = vec3(0.006, 0.019, 0.037) * (0.7 + 0.8 * seite);', {}, 0);
  const baum = new THREE.Group();
  baum.position.set(-6.1, -3.6, -30);
  b.scene.add(baum);
  const stamm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2, 10), laub);
  stamm.position.y = 0.8;
  baum.add(stamm);
  for (let i = 0; i < 46; i++) {
    const [w, h, r] = [b.zufall() * 6.283, b.zufall(), b.zufall() ** 0.5];
    const k = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 + 0.3 * b.zufall(), 2), laub);
    k.position.set(Math.cos(w) * r * 1.35 * Math.sin(0.5 + h * 2.3), 1.9 + h * 2.1, Math.sin(w) * r * 1.35);
    baum.add(k);
  }
  const dunst = [[0, -2.6, -58, 90, 9, 0.16], [6, -2.2, -24, 40, 5, 0.1]].map(([x, y, z, w, h, s]) => {
    const n = nebel(w, h, s, 0x7fb9de, zeit, 2.2);
    n.position.set(x, y, z);
    b.scene.add(n);
    return n;
  });

  // Kuppe, auf der das Kind steht
  const ort = {value: V(0, 3, 0)};
  const RADIUS = 7.5;
  const wiese = stoff(
    `vec3 zu = uL - vWelt; c = vec3(0.004, 0.012, 0.022) * (0.7 + 0.7 * wolke(vWelt.xz * 5.0)) + uBlau * 0.16 * max(0.0, dot(normalize(vec3(0.0, 1.0, 0.1)), normalize(zu))) / (1.0 + dot(zu, zu) * 1.5);`,
    {uL: ort, uBlau: {value: new THREE.Color(HIMMELBLAU)}}, 0,
  );
  const kuppe = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 90, 60), wiese);
  kuppe.scale.set(2.4, 1, 1);
  kuppe.position.y = -RADIUS;
  b.scene.add(kuppe);
  const halme = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.0042, 1, 4),
    stoff(
      `vec3 zu = uL - vWelt; float rand = pow(1.0 - abs(normalize(vN).z), 1.2);
      c = vec3(0.004, 0.013, 0.024) + uBlau * (0.10 + 0.55 * rand) * 0.75 / (1.0 + dot(zu, zu) * 1.7);`,
      {uL: ort, uBlau: {value: new THREE.Color(HIMMELBLAU)}}, 0,
    ),
    5200,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < 5200; i++) {
    const x = (b.zufall() - 0.5) * 6.4;
    const z = 1.9 - b.zufall() ** 0.7 * 3.6;
    const h = 0.05 + b.zufall() ** 2 * 0.13;
    const y = RADIUS * Math.sqrt(Math.max(0, 1 - (x / (RADIUS * 2.4)) ** 2 - (z / RADIUS) ** 2)) - RADIUS;
    halme.setMatrixAt(i, m.compose(V(x, y + h * 0.45, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((b.zufall() - 0.5) * 0.6, b.zufall() * 6, -0.15 + (b.zufall() - 0.5) * 0.6)), V(1, h, 1)));
  }
  b.scene.add(halme);

  const k0 = kind(ort);
  k0.gruppe.position.set(-0.3, 0, 0);
  k0.gruppe.rotation.y = -0.18;
  b.scene.add(k0.gruppe);
  const weg = bahn([[-0.6, [2.2, 6.6, -7]], [0.1, [1.35, 3.7, -2]], [0.7, [0.72, 2.12, -0.25]], [1.2, [0.42, 1.55, 0.05]], [1.8, [0.36, 1.43, 0.06]], [3.2, [0.35, 1.41, 0.06]]]);
  const licht = new Lichtlein(hof, 0.062, weg, 0.95);
  b.scene.add(licht.gruppe);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0,
    bewege: (t) => {
      zeit.value = t + 9;
      dunst.forEach((n, i) => (n.position.x = [0, 6][i] + t * [0.5, -0.3][i]));
      const l = weg(t);
      l.y += 0.012 * Math.sin(t * 2.4) * weich(t, 1.2, 2);
      ort.value.copy(l);
      licht.setze(t, 1, -0.6, 1 - 0.55 * weich(t, 1.5, 2.5));
      // der Kopf folgt dem Licht, der Arm hebt sich ihm entgegen
      k0.kopf.rotation.z = mix(0.62, 0.3, weich(t, 0.2, 1.4));
      k0.arm.rotation.z = mix(-0.95, 0.02, weich(t, 0.55, 1.7));
      const k = weich(t, -0.6, 3.2);
      b.kamera.position.set(mix(0.2, 0.08, k), mix(0.62, 0.66, k), mix(5.5, 4.7, k));
      b.kamera.lookAt(mix(0.06, 0.03, k), mix(0.76, 0.68, k), 0);
      b.kamera.fov = 40;
    },
  };
};

const STADT: V3 = [6.3, -5.2, -43];

/** 5 – Abschluss: die Figur steht am Kuechenfenster und schaut auf die Stadt */
const amKuechenfenster = (akzent: string): Buehne => {
  const b = new Bau(7, akzent, 0x141b24);
  raum(b, false, {...FENSTER, ohneLampe: true});
  b.strahler(0xfff1dc, 9, [0.2, 2.9, 0.9], [0.4, 1.2, -2.7], 0.62, 0.9);
  b.strahler(0xffd9ae, 10, [-1.2, 2.6, -1.2], [0.7, 1.3, -2.7], 0.6, 0.9, false);
  b.strahler(HIMMELBLAU, 26, [1.9, 2.3, -4.6], [0.75, 1.35, -2.7], 0.5, 0.9, false);
  const hof = (c: THREE.ColorRepresentation, g: number, x: number, y: number, z: number, s: number, e: THREE.Object3D) => b.schein(c, g, x, y, z, s, e);
  const stadt = altstadt(hof, STADT);
  b.kamera.far = 800;
  b.scene.add(stadt.gruppe);
  const f = new Figur(akzent);
  f.handschuh(0, false);
  f.handschuh(1, false);
  b.scene.add(f.gruppe);
  const heim: V3 = [STADT[0] + 2.9, STADT[1] + 2.9, STADT[2] + 6];
  const bleibt = new Lichtlein(hof, 0.3, () => V(...heim), 1, 0.5);
  b.scene.add(bleibt.gruppe);
  stadt.lichter[0].value.set(...heim).sub(V(...STADT));
  // Fensterbank: Topf mit Kraeutern und eine Tasse, Feierabend
  const blatt = b.mat(0x3f7d5c, 0.7);
  b.zylinder(0.062, 0.047, 0.11, b.mat(0xe8edf2, 0.5), 1.62, 1.05, -3.2);
  for (let i = 0; i < 26; i++) {
    const [w, h] = [i * 2.4, i / 26];
    const m = b.netz(new THREE.SphereGeometry(1, 12, 8), blatt, 1.62 + Math.cos(w) * 0.075 * (1 - h * 0.5), 1.12 + h * 0.15, -3.2 + Math.sin(w) * 0.06);
    m.scale.set(0.034, 0.014, 0.024);
    m.rotation.set(Math.sin(w) * 0.6, -w, Math.cos(w) * 0.6);
  }
  b.zylinder(0.038, 0.032, 0.085, b.mat(akzent, 0.4), 1.37, 1.037, -3.17);
  const henkel = b.netz(new THREE.TorusGeometry(0.023, 0.006, 10, 24), b.mat(akzent, 0.4), 1.41, 1.04, -3.17);
  henkel.rotation.y = 0.3;
  b.punkt(0xffb56b, 3.2, 0.35, 2.4, -2.5);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.12, belichtung: 0.74,
    bewege: (t) => {
      const puls = 0.85 + 0.15 * Math.sin(t * 2.2);
      bleibt.setze(t, puls, 0, 0);
      const basis = steht(t);
      f.setze({
        ...basis, x: 0.52, z: -2.72, blick: Math.PI - 0.1,
        rumpf: [0.01 + Math.sin(t * 1.9) * 0.01, 0.02, 0.01], kopf: [-0.02, 0.1 + 0.1 * weich(t, 0.4, 2.4), -0.03],
        haende: [
          {ziel: zuFigur({...basis, x: 0.52, z: -2.72, blick: Math.PI - 0.1}, [0.86, 1.02, -3.1]), ellbogen: richtung({...basis, blick: Math.PI - 0.1}, [1, -0.2, 0.5]), finger: richtung({...basis, blick: Math.PI - 0.1}, [0, -0.35, -1]), flaeche: [0, -1, 0], griff: 0.12},
          haengend(1),
        ],
      });
      const k = weich(t, -1, 4.2);
      b.kamera.position.set(mix(0.5, 0.56, k), mix(1.6, 1.62, k), mix(0.62, 0.3, k));
      b.kamera.lookAt(mix(0.78, 0.83, k), mix(1.44, 1.5, k), -3.2);
      b.kamera.fov = 45;
    },
  };
};

export const SPENDE_SZENEN: Record<string, (akzent: string) => Buehne> = {
  'spende-hook': hook, 'spende-feierabend': feierabend, 'spende-aufstieg': aufstieg, 'spende-stadt': ueberMuenchen,
  'spende-fenster': fenster, 'spende-kind': weitWeg, 'spende-abschluss': amKuechenfenster,
};
/** Laenge der Clips in Sekunden: Szene plus Reserve, falls die Stimme laenger braucht */
export const SPENDE_KURZ: Record<string, number> = {
  'spende-hook': 2.6, 'spende-feierabend': 4.8, 'spende-aufstieg': 2.6, 'spende-stadt': 4, 'spende-fenster': 2.8, 'spende-kind': 3.2, 'spende-abschluss': 4.2,
};
