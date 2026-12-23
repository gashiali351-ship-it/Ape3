import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {schriftzug} from './schriftzug';

/**
 * Die GRS-Figur. Wird genau einmal definiert und in jeder Szene wiederverwendet:
 * gleiches Gesicht, gleicher Hautton, gleiche Muetze, gleiche Arbeitskleidung.
 * Die Kundin ist dieselbe Figur mit eigener Frisur und eigener Kleidung.
 * Koerpermasse in Metern, Blickrichtung +z.
 */
const OBERSCHENKEL = 0.44;
const UNTERSCHENKEL = 0.42;
const OBERARM = 0.285;
const UNTERARM = 0.255;
export const HUEFTE = 1.0;
export const KNOECHEL = 0.085;
const SCHULTER = {x: 0.178, y: 0.435};

const HAUT = 0xd39a74;
const HAAR = 0x2e1f16;
const HOSE = 0x232a35;
const HANDSCHUH = 0x1b2027;

export type V3 = [number, number, number];
export type Hand = {
  /** Handgelenk, Figur-Koordinaten */
  ziel: V3;
  /** Richtung, in die der Ellbogen zeigt */
  ellbogen?: V3;
  /** Richtung der Finger (sonst Verlaengerung des Unterarms) */
  finger?: V3;
  /** Richtung, in die die Handflaeche zeigt */
  flaeche?: V3;
  /** 0 = gestreckt, 1 = Faust */
  griff?: number;
  /** nur Zeigefinger gestreckt */
  zeigen?: boolean;
  /** Daumen hoch */
  daumen?: boolean;
  /** Finger auffaechern, 0..1 */
  spreiz?: number;
  /** Handschuh-Stulpe Richtung Ellbogen gezogen, 0..1 */
  zug?: number;
  /** Hand vergroessern (uebertriebene Perspektive), 1 = normal */
  gross?: number;
};
export type Fuss = {ziel: V3; spitze?: number};
export type Pose = {
  x?: number;
  z?: number;
  blick?: number;
  huefte?: V3;
  /** Rumpf: vorbeugen, drehen, seitlich neigen (rad) */
  rumpf?: V3;
  /** Kopf relativ zur Figur: nicken, drehen, neigen (rad) */
  kopf?: V3;
  /** [rechts, links] aus Sicht der Figur: rechts = -x */
  haende: [Hand, Hand];
  fuesse: [Fuss, Fuss];
  /** 0 = offen, 1 = zu */
  lid?: number;
  brauen?: number;
  /** 0 = Laecheln, 1 = Kinnlade unten */
  mund?: number;
  /** Form des offenen Munds: 0 = rund (Staunen, Reden), 1 = breites Lachen */
  froh?: number;
  /** Augengroesse, 1 = normal */
  augen?: number;
};
export type Rolle = 'team' | 'kundin';

const v = (a: V3) => new THREE.Vector3(...a);

/** Drehkoerper aus [y, radius]-Profil, weich interpoliert. */
const glied = (profil: [number, number][], mat: THREE.Material, tiefe = 1) => {
  // immer von unten nach oben drehen, sonst zeigen die Flaechen nach innen
  const sortiert = profil[0][0] > profil[profil.length - 1][0] ? [...profil].reverse() : profil;
  const kurve = new THREE.CatmullRomCurve3(sortiert.map(([y, r]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const punkte = kurve.getPoints(profil.length * 7).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const geo = new THREE.LatheGeometry(punkte, 36);
  geo.scale(1, 1, tiefe);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
};

const kugel = (r: V3, pos: V3, mat: THREE.Material, teile = 28) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, teile, Math.round(teile * 0.75)), mat);
  m.scale.set(...r);
  m.position.set(...pos);
  return m;
};

const bogen = (punkte: V3[], r: number, mat: THREE.Material) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punkte.map(v)), 20, r, 10), mat);

/** Kopfform: Kugel, unten zum Kinn verjuengt, Gesicht leicht abgeflacht. */
const forme = (x: number, y: number, z: number): V3 => {
  const unten = Math.max(0, -y);
  const x2 = x * (1 - 0.34 * unten ** 1.8);
  let z2 = z * (1 - 0.2 * unten ** 2) + 0.14 * unten ** 1.5;
  if (z2 > 0) z2 *= 1 - 0.05 * (1 - x2 * x2);
  return [x2 * 0.084, y * 0.122, z2 * 0.1];
};
/** Punkt auf der Gesichtsoberflaeche: Brauen und Mund liegen so immer genau auf der Haut. */
const auf = (x: number, y: number, hoch = 0): V3 => {
  const uy = y / 0.122;
  const ux = x / 0.084 / (1 - 0.34 * Math.max(0, -uy) ** 1.8);
  return [x, y, forme(ux, uy, Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy)))[2] + hoch];
};
/** Kiefer: alles unterhalb der Oberlippe klappt nach unten */
const KIEFER = 0.046;
const kiefer = (y: number) => {
  const p = Math.min(1, Math.max(0, (-y / 0.122 - 0.42) / 0.3));
  return p * p * (3 - 2 * p);
};
const kopfform = () => {
  const g = new THREE.SphereGeometry(1, 64, 48);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...forme(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  const offen = p.clone();
  for (let i = 0; i < p.count; i++) offen.setY(i, p.getY(i) - KIEFER * kiefer(p.getY(i)));
  g.morphAttributes.position = [offen];
  return g;
};
/** Wie `auf`, aber bei geoeffnetem Kiefer */
const aufOffen = (x: number, y: number, mund: number, hoch: number): V3 => {
  // Welcher Punkt der geschlossenen Haut liegt jetzt auf Hoehe y? (Halbierungsverfahren)
  let [a, b] = [y, y + KIEFER];
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (m - KIEFER * mund * kiefer(m) < y) a = m;
    else b = m;
  }
  return [x, y, auf(x, a, hoch)[2]];
};
/** Punkt im Einheitskreis -> Punkt im Mund. Rund oder als Lachen: oben flach, Winkel hochgezogen. */
type Mundform = (u: number, v: number) => [number, number];
const mundform = (mund: number, froh: number): Mundform => {
  const ry = 0.003 + 0.0265 * mund;
  const rx = (0.024 - 0.0035 * mund) * (1 + 0.32 * froh);
  const cy = -0.0555 - ry;
  return (u, v) => [u * rx, cy + v * ry * (v > 0 ? 1 - 0.7 * froh : 1 - 0.1 * froh) + froh * (0.0125 * u * u + 0.45 * ry * u * u - 0.001)];
};
/** Ausschnitt der Mundform (Mitte v0, Breite b, Hoehe h), der sich auf die Gesichtsoberflaeche legt */
const mundflaeche = (form: Mundform, v0: number, b: number, h: number, mund: number, hoch: number) => {
  const g = new THREE.RingGeometry(0, 1, 36, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...aufOffen(...form(p.getX(i) * b, v0 + p.getY(i) * h), mund, hoch));
  g.computeVertexNormals();
  return g;
};

export class Figur {
  readonly gruppe = new THREE.Group();
  /** Muetze samt Logo, sitzt auf dem Kopf. Zum Abnehmen: `schopf` einblenden und die Muetze frei bewegen. */
  readonly muetze = new THREE.Group();
  /** Kurzhaarschnitt unter der Muetze, sonst unsichtbar */
  readonly schopf = new THREE.Group();
  private rumpf = new THREE.Group();
  private kopf = new THREE.Group();
  private arme: {ober: THREE.Group; unter: THREE.Group; hand: THREE.Group; finger: THREE.Group[][]; daumen: THREE.Group}[] = [];
  private beine: {ober: THREE.Group; unter: THREE.Group; fuss: THREE.Group}[] = [];
  private lider: THREE.Object3D[] = [];
  private brauen: THREE.Object3D[] = [];
  private augen: THREE.Object3D[] = [];
  private stulpen: THREE.Mesh[] = [];
  private handteile: {haut: THREE.Material; latex: THREE.Material; hand: THREE.Mesh[]; bund: THREE.Mesh | null}[] = [];
  private gesicht: THREE.Mesh;
  private lachen = new THREE.Group();
  private offen: Record<'hoehle' | 'zunge' | 'zaehne' | 'lippen', THREE.Mesh>;

  constructor(akzent: THREE.ColorRepresentation, rolle: Rolle = 'team') {
    const kundin = rolle === 'kundin';
    const stoff = (c: THREE.ColorRepresentation) => new THREE.MeshStandardMaterial({color: c, roughness: 0.82});
    const haut = new THREE.MeshPhysicalMaterial({color: HAUT, roughness: 0.52, sheen: 0.5, sheenColor: new THREE.Color(0xff9a78), sheenRoughness: 0.5});
    const haar = new THREE.MeshStandardMaterial({color: kundin ? 0x6b3a22 : HAAR, roughness: kundin ? 0.55 : 0.75});
    const blau = new THREE.Color(akzent);
    const hemd = stoff(kundin ? 0x9c3527 : blau.clone().lerp(new THREE.Color(0x0a2348), 0.74));
    const kappe = stoff(kundin ? 0x7e291d : blau.clone().lerp(new THREE.Color(0x0a2348), 0.3));
    const hose = stoff(kundin ? 0x3a4a63 : HOSE);
    const latex = kundin ? haut : new THREE.MeshStandardMaterial({color: HANDSCHUH, roughness: 0.42});
    const {gruppe, rumpf, kopf} = this;
    gruppe.add(rumpf);

    // --- Rumpf mit Poloshirt
    rumpf.add(glied([[-0.09, 0], [-0.09, 0.13], [-0.04, 0.158], [0.08, 0.15], [0.22, 0.165], [0.34, 0.178], [0.42, 0.165], [0.465, 0.115], [0.485, 0.062], [0.487, 0]], hemd, 0.66));
    // Schulterpartie: verbindet Hals und Aermel ohne Absatz
    const schultern = new THREE.Mesh(new THREE.CapsuleGeometry(0.061, SCHULTER.x * 2 - 0.03, 12, 28), hemd);
    schultern.rotation.z = Math.PI / 2;
    schultern.position.set(0, SCHULTER.y - 0.004, 0);
    schultern.scale.z = 0.98;
    rumpf.add(schultern, kugel([0.15, 0.046, 0.058], [0, SCHULTER.y + 0.013, 0], hemd));
    rumpf.add(glied([[-0.17, 0], [-0.17, 0.1], [-0.12, 0.155], [-0.03, 0.157], [-0.028, 0]], hose, 0.68));
    const guertel = new THREE.Mesh(new THREE.CylinderGeometry(0.1605, 0.1605, 0.032, 40, 1, true), stoff(0x0e1218));
    guertel.scale.z = 0.68;
    guertel.position.y = -0.045;
    rumpf.add(guertel);
    const kragen = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.013, 14, 32), kappe);
    kragen.rotation.x = Math.PI / 2 - 0.12;
    kragen.position.set(0, kundin ? 0.474 : 0.493, 0.004);
    if (kundin) kragen.scale.set(1.16, 1.16, 1);
    rumpf.add(kragen);
    // GRS gross auf dem Ruecken, klein auf der Brust
    const aufdruck = (breite: number, hoehe: number, mitte: number, winkel: number, r: number) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r * 0.985, hoehe, 32, 1, true, winkel - breite / r / 2, breite / r),
        new THREE.MeshStandardMaterial({map: schriftzug({hell: true}), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2}),
      );
      m.scale.z = 0.68;
      m.position.y = mitte;
      m.castShadow = false;
      return m;
    };
    if (!kundin) rumpf.add(aufdruck(0.24, 0.1, 0.3, Math.PI, 0.1815), aufdruck(0.1, 0.0417, 0.325, 0.42, 0.183));
    rumpf.add(glied([[0.43, 0], [0.43, 0.052], [0.5, 0.047], [0.575, 0.05], [0.578, 0]], haut));

    // --- Kopf mit Gesicht
    kopf.position.set(0, 0.635, 0.014);
    rumpf.add(kopf);
    this.gesicht = new THREE.Mesh(kopfform(), haut);
    kopf.add(this.gesicht);
    kopf.add(kugel([0.0875, 0.1, 0.092], [0, 0.012, -0.018], haar));
    for (const s of [-1, 1]) {
      kopf.add(kugel([0.011, 0.026, 0.016], [s * 0.086, -0.004, -0.004], haut));
      const auge = new THREE.Group();
      auge.position.set(s * 0.0325, 0.005, 0.0805);
      auge.rotation.y = s * 0.2;
      auge.add(kugel([0.0165, 0.0135, 0.0115], [0, 0, 0], new THREE.MeshStandardMaterial({color: 0xf7f7f4, roughness: 0.25})));
      auge.add(kugel([0.0082, 0.0082, 0.0038], [-s * 0.0015, 0, 0.0095], new THREE.MeshStandardMaterial({color: 0x4b2f1c, roughness: 0.15})));
      auge.add(kugel([0.0042, 0.0042, 0.0022], [-s * 0.0015, 0, 0.0124], new THREE.MeshStandardMaterial({color: 0x070504, roughness: 0.1})));
      auge.add(kugel([0.0018, 0.0018, 0.0012], [-s * 0.0015 + 0.003, 0.0035, 0.0139], new THREE.MeshBasicMaterial({color: 0xffffff})));
      const lid = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), haut);
      lid.scale.set(0.0178, 0.0152, 0.0145);
      auge.add(lid);
      if (kundin) {
        // Wimpernkranz an der Lidkante
        const wimpern = new THREE.Mesh(new THREE.TorusGeometry(1, 0.085, 8, 30, Math.PI), haar);
        wimpern.rotation.x = Math.PI / 2;
        lid.add(wimpern);
      }
      this.lider.push(lid);
      this.augen.push(auge);
      kopf.add(auge);
      const braue = bogen([auf(s * 0.0165, 0.0275, 0.0015), auf(s * 0.034, 0.0335, 0.0015), auf(s * 0.053, 0.0275, 0.0015)], 0.0036, haar);
      this.brauen.push(braue);
      kopf.add(braue);
    }
    kopf.add(kugel([0.0095, 0.022, 0.012], [0, -0.013, 0.0935], haut), kugel([0.0125, 0.0105, 0.0125], [0, -0.028, 0.098], haut));
    const mund = new THREE.MeshStandardMaterial({color: kundin ? 0xb23b3c : 0x8a3b30, roughness: 0.5});
    kopf.add(this.lachen);
    this.lachen.add(bogen([auf(-0.028, -0.052), auf(-0.015, -0.0605), auf(0, -0.0635), auf(0.015, -0.0605), auf(0.028, -0.052)], kundin ? 0.0038 : 0.003, mund));
    this.lachen.add(bogen([auf(-0.011, -0.0725, -0.0004), auf(0, -0.074, -0.0004), auf(0.011, -0.0725, -0.0004)], 0.002, new THREE.MeshStandardMaterial({color: 0xb87d5e, roughness: 0.6})));

    const leer = () => new THREE.BufferGeometry();
    const matt = (color: number, roughness: number) => new THREE.MeshStandardMaterial({color, roughness, side: THREE.DoubleSide});
    this.offen = {
      hoehle: new THREE.Mesh(leer(), matt(0x2c0a0d, 0.8)),
      zunge: new THREE.Mesh(leer(), matt(0xc05a55, 0.45)),
      zaehne: new THREE.Mesh(leer(), matt(0xf6f3ec, 0.3)),
      lippen: new THREE.Mesh(leer(), mund),
    };
    kopf.add(...Object.values(this.offen));

    if (kundin) {
      // Hochgesteckte Haare: Haube, Dutt, Pony, zwei lose Straehnen
      const haube = new THREE.Mesh(new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.53), haar);
      haube.scale.set(0.0985, 0.106, 0.114);
      haube.position.set(0, 0.032, -0.016);
      haube.rotation.x = -0.42;
      const pony = kugel([0.062, 0.021, 0.026], [-0.022, 0.089, 0.066], haar);
      pony.rotation.set(0.5, -0.25, 0.42);
      kopf.add(haube, pony, kugel([0.047, 0.043, 0.046], [0.004, 0.148, -0.052], haar));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 10, 24), stoff(0xe9c46a));
      ring.position.set(0.003, 0.121, -0.042);
      ring.rotation.x = Math.PI / 2 - 0.42;
      kopf.add(ring);
      for (const s of [-1, 1]) {
        kopf.add(bogen([[s * 0.079, 0.05, 0.042], [s * 0.0885, 0.01, 0.036], [s * 0.087, -0.035, 0.03], [s * 0.079, -0.066, 0.034]], 0.0055, haar));
        kopf.add(kugel([0.0065, 0.0065, 0.0065], [s * 0.0925, -0.036, 0.002], new THREE.MeshStandardMaterial({color: 0xf0d48a, roughness: 0.2, metalness: 0.8})));
      }
    }

    // Muetze
    const krone = new THREE.Mesh(new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI / 2), kappe);
    krone.scale.set(0.0935, 0.098, 0.112);
    krone.position.set(0, 0.05, -0.008);
    krone.rotation.x = -0.07;
    if (!kundin) kopf.add(this.muetze, this.schopf);
    this.muetze.add(krone);
    const schirm = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 16, 0, Math.PI), stoff(blau.clone().multiplyScalar(0.72)));
    schirm.scale.set(0.078, 0.0065, 0.085);
    schirm.position.set(0, 0.0585, 0.083);
    schirm.rotation.x = 0.1;
    this.muetze.add(schirm);
    const logo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0985, 0.1025, 0.026, 24, 1, true, -0.34, 0.68),
      new THREE.MeshStandardMaterial({map: schriftzug({hell: true}), transparent: true, roughness: 0.8}),
    );
    logo.scale.z = 1.05;
    logo.position.set(0, 0.084, -0.004);
    logo.rotation.x = -0.2;
    this.muetze.add(logo);
    // Kurze Haare: Haube bis knapp ueber die Ohren, vorn ein paar Straehnen zur Seite
    const haube = new THREE.Mesh(new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), haar);
    haube.scale.set(0.0915, 0.1, 0.106);
    haube.position.set(0, 0.036, -0.014);
    haube.rotation.x = -0.36;
    this.schopf.add(haube);
    for (const [x, y, z, r, w] of [[-0.05, 0.1, 0.05, 0.03, 0.5], [-0.024, 0.113, 0.058, 0.034, 0.32], [0.008, 0.118, 0.058, 0.035, 0.12], [0.038, 0.111, 0.052, 0.032, -0.18], [0.06, 0.096, 0.04, 0.026, -0.42]]) {
      const straehne = kugel([r, 0.0165, 0.034], [x, y, z], haar);
      straehne.rotation.set(-0.28, 0.35, w);
      this.schopf.add(straehne);
    }
    this.schopf.visible = false;

    // --- Arme mit Haenden
    for (const s of [-1, 1]) {
      const ober = new THREE.Group();
      ober.add(kugel([0.064, 0.064, 0.06], [0, -0.004, 0], hemd));
      ober.add(glied([[0.03, 0], [0.02, 0.05], [-0.04, 0.062], [-0.12, 0.059], [-0.165, 0.061], [-0.167, 0.05], [-0.13, 0]], hemd));
      const bund = new THREE.Mesh(new THREE.CylinderGeometry(0.0615, 0.0618, 0.014, 32, 1, true), kappe);
      bund.position.y = -0.157;
      ober.add(bund);
      ober.add(glied([[-0.08, 0], [-0.1, 0.044], [-0.2, 0.042], [-OBERARM, 0.0385], [-OBERARM - 0.03, 0.02], [-OBERARM - 0.036, 0]], haut));
      const unter = new THREE.Group();
      let manschette: THREE.Mesh | null = null;
      unter.add(glied([[0.036, 0], [0.025, 0.026], [0, 0.0385], [-0.07, 0.042], [-0.16, 0.034], [-UNTERARM, 0.0265], [-UNTERARM - 0.01, 0]], haut));
      if (kundin) {
        // langer Pulloveraermel bis zum Handgelenk
        ober.add(glied([[-0.1, 0], [-0.12, 0.057], [-0.2, 0.053], [-OBERARM, 0.05], [-OBERARM - 0.034, 0.034], [-OBERARM - 0.044, 0]], hemd));
        unter.add(glied([[0.046, 0], [0.032, 0.036], [0, 0.05], [-0.08, 0.051], [-0.17, 0.044], [-0.212, 0.043], [-0.23, 0.046], [-0.238, 0.04], [-0.236, 0]], hemd));
      } else {
        manschette = glied([[-0.168, 0], [-0.168, 0.039], [-0.2, 0.0385], [-0.235, 0.0345], [-UNTERARM, 0.0315], [-UNTERARM - 0.014, 0.022], [-UNTERARM - 0.016, 0]], latex);
        unter.add(manschette);
        // Stulpe zum Hochziehen, liegt im Ruhezustand unsichtbar auf dem Handschuh
        const stulpe = new THREE.Mesh(new THREE.CylinderGeometry(0.0425, 0.0365, 0.07, 32, 1, true), new THREE.MeshStandardMaterial({color: HANDSCHUH, roughness: 0.42, side: THREE.DoubleSide}));
        stulpe.visible = false;
        unter.add(stulpe);
        this.stulpen.push(stulpe);
      }
      const hand = new THREE.Group();
      const flaeche = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.092, 0.032, 4, 0.0145), latex);
      flaeche.position.y = -0.052;
      hand.add(flaeche);
      const finger: THREE.Group[][] = [];
      [0.058, 0.066, 0.061, 0.048].forEach((l, i) => {
        const grund = new THREE.Group();
        // Zeigefinger liegt immer auf der Daumenseite
        grund.position.set(s * (0.0275 - i * 0.0183), -0.094, 0.001);
        const r = 0.0091 - (i === 3 ? 0.0012 : 0);
        const a = new THREE.Mesh(new THREE.CapsuleGeometry(r, l * 0.5, 6, 14), latex);
        a.position.y = -l * 0.25;
        const spitze = new THREE.Group();
        spitze.position.y = -l * 0.54;
        const c = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.92, l * 0.42, 6, 14), latex);
        c.position.y = -l * 0.24;
        spitze.add(c);
        grund.add(a, spitze);
        hand.add(grund);
        finger.push([grund, spitze]);
      });
      const daumen = new THREE.Group();
      daumen.position.set(s * 0.034, -0.032, 0.006);
      const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.0108, 0.05, 6, 14), latex);
      d.position.y = -0.03;
      daumen.add(d);
      hand.add(daumen);
      this.arme.push({ober, unter, hand, finger, daumen});
      const teile: THREE.Mesh[] = [];
      hand.traverse((o) => o instanceof THREE.Mesh && teile.push(o));
      this.handteile.push({haut, latex, hand: teile, bund: manschette});
      gruppe.add(ober, unter, hand);

      // --- Beine
      const schenkel = new THREE.Group();
      schenkel.add(glied([[0.07, 0], [0.06, 0.06], [0, 0.084], [-0.1, 0.084], [-0.3, 0.067], [-OBERSCHENKEL, 0.059], [-OBERSCHENKEL - 0.05, 0.03], [-OBERSCHENKEL - 0.055, 0]], hose));
      const wade = new THREE.Group();
      wade.add(glied([[0.05, 0], [0.035, 0.04], [0, 0.0585], [-0.12, 0.061], [-0.28, 0.054], [-0.4, 0.057], [-0.425, 0.056], [-0.42, 0]], hose));
      const fuss = new THREE.Group();
      const schuh = new THREE.MeshStandardMaterial({color: 0x11151b, roughness: 0.5});
      const spann = new THREE.Mesh(new RoundedBoxGeometry(0.088, 0.075, 0.2, 5, 0.034), schuh);
      spann.position.set(0, -0.032, 0.035);
      const kappeV = kugel([0.046, 0.031, 0.07], [0, -0.041, 0.125], schuh);
      const sohle = new THREE.Mesh(new RoundedBoxGeometry(0.092, 0.018, 0.262, 4, 0.0085), stoff(0x3d4650));
      sohle.position.set(0, -0.075, 0.058);
      fuss.add(spann, kappeV, sohle);
      this.beine.push({ober: schenkel, unter: wade, fuss});
      gruppe.add(schenkel, wade, fuss);
    }
    gruppe.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = o.castShadow || !(o.material as THREE.Material).transparent;
        o.receiveShadow = true;
      }
    });
    // Die Muetze wirft keinen Schatten: das Gesicht soll in jeder Szene gleich gut zu sehen sein
    krone.castShadow = schirm.castShadow = logo.castShadow = false;
  }

  /** Handschuh an- oder ausziehen (0 = rechts, 1 = links) */
  handschuh(nr: 0 | 1, an: boolean) {
    const {haut, latex, hand, bund} = this.handteile[nr];
    for (const m of hand) m.material = an ? latex : haut;
    if (bund) bund.visible = an;
  }

  /** Zwei-Gelenk-IK: richtet Ober- und Unterglied so aus, dass das Ende auf `ziel` landet. */
  private ik(ober: THREE.Group, unter: THREE.Group, start: THREE.Vector3, ziel: THREE.Vector3, pol: THREE.Vector3, l1: number, l2: number) {
    const weg = ziel.clone().sub(start);
    const d = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.02, weg.length()));
    const richtung = weg.normalize();
    const quer = pol.clone().sub(richtung.clone().multiplyScalar(pol.dot(richtung))).normalize();
    const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const gelenk = start.clone().addScaledVector(richtung, l1 * cos).addScaledVector(quer, l1 * Math.sqrt(Math.max(0, 1 - cos * cos)));
    const ende = start.clone().addScaledVector(richtung, d);
    ober.position.copy(start);
    unter.position.copy(gelenk);
    richte(ober, gelenk.clone().sub(start), quer);
    richte(unter, ende.clone().sub(gelenk), quer);
    return {ende, richtung: ende.clone().sub(gelenk).normalize()};
  }

  setze(p: Pose) {
    const {gruppe, rumpf, kopf} = this;
    gruppe.position.set(p.x ?? 0, 0, p.z ?? 0);
    gruppe.rotation.y = p.blick ?? 0;
    const [hx, hy, hz] = p.huefte ?? [0, 0, 0];
    const [beuge, dreh, neig] = p.rumpf ?? [0, 0, 0];
    rumpf.position.set(hx, HUEFTE + hy, hz);
    rumpf.rotation.set(beuge, dreh, neig, 'YXZ');
    rumpf.updateMatrix();
    const [nick, kdreh, kneig] = p.kopf ?? [0, 0, 0];
    // Kopf gleicht die Rumpfbewegung aus, damit der Blick ruhig bleibt
    kopf.rotation.set(nick - beuge * 0.75, kdreh - dreh * 0.85, kneig - neig * 0.9, 'YXZ');

    this.arme.forEach(({ober, unter, hand, finger, daumen}, i) => {
      const s = i === 0 ? -1 : 1;
      const h = p.haende[i];
      const schulter = new THREE.Vector3(s * SCHULTER.x, SCHULTER.y, 0).applyMatrix4(rumpf.matrix);
      const {ende, richtung} = this.ik(ober, unter, schulter, v(h.ziel), v(h.ellbogen ?? [s * 0.4, -0.5, -1]), OBERARM, UNTERARM);
      hand.position.copy(ende);
      hand.scale.setScalar(h.gross ?? 1);
      richte(hand, h.finger ? v(h.finger) : richtung, v(h.flaeche ?? [-s, 0, 0.35]));
      const griff = h.griff ?? 0.25;
      finger.forEach(([grund, spitze], k) => {
        const g = h.zeigen && k === 0 ? 0.04 : h.zeigen || h.daumen ? 1 : griff;
        grund.rotation.x = -g * 1.45 - 0.08;
        spitze.rotation.x = -g * 1.75 - 0.1;
        grund.rotation.z = s * (1.5 - k) * 0.17 * (h.spreiz ?? 0);
      });
      const stulpe = this.stulpen[i];
      if (stulpe) {
        const zug = h.zug ?? 0;
        stulpe.visible = zug > 0.01;
        stulpe.position.y = -0.18 + 0.055 * zug;
        stulpe.scale.set(1 + 0.22 * zug, 1 + 0.5 * zug, 1 + 0.22 * zug);
      }
      // beim Zeigen liegt der Daumen quer ueber den eingerollten Fingern
      if (h.zeigen) daumen.rotation.set(-0.8, 0, -s * 1.05);
      else daumen.rotation.set(h.daumen ? 0.25 : -0.35 - griff * 0.75, 0, h.daumen ? s * 2.0 : s * (0.62 - griff * 0.35));
    });

    this.beine.forEach(({ober, unter, fuss}, i) => {
      const s = i === 0 ? -1 : 1;
      const f = p.fuesse[i];
      const huefte = new THREE.Vector3(s * 0.082, -0.075, 0).applyMatrix4(rumpf.matrix);
      const {ende} = this.ik(ober, unter, huefte, v(f.ziel), new THREE.Vector3(s * 0.06, 0, 1), OBERSCHENKEL, UNTERSCHENKEL);
      fuss.position.copy(ende);
      fuss.rotation.set(f.spitze ?? 0, s * 0.1, 0, 'YXZ');
    });

    const lid = p.lid ?? 0;
    this.lider.forEach((l) => (l.rotation.x = -0.48 + lid * 1.4));
    this.brauen.forEach((b) => b.position.set(0, p.brauen ?? 0, -Math.max(0, p.brauen ?? 0) * 0.3));
    this.augen.forEach((a) => a.scale.setScalar(p.augen ?? 1));
    this.setzeMund(p.mund ?? 0, p.froh ?? 0);
  }

  /** Offener Mund: Hoehle, Zaehne, Zunge und Lippen liegen passend auf dem heruntergeklappten Kiefer */
  private setzeMund(mund: number, froh: number) {
    const auf = mund > 0.03;
    this.gesicht.morphTargetInfluences![0] = mund;
    this.lachen.visible = !auf;
    for (const m of Object.values(this.offen)) m.visible = auf;
    if (!auf) return;
    const form = mundform(mund, froh);
    const {hoehle, zunge, zaehne, lippen} = this.offen;
    for (const m of Object.values(this.offen)) m.geometry.dispose();
    hoehle.geometry = mundflaeche(form, 0, 1, 1, mund, 0.001);
    zunge.geometry = mundflaeche(form, -0.52 - 0.16 * froh, 0.66 - 0.18 * froh, 0.42 - 0.16 * froh, mund, 0.0018);
    zaehne.geometry = mundflaeche(form, 0.72 - 0.42 * froh, 0.66 + 0.16 * froh, 0.2 + 0.42 * froh, mund, 0.0022);
    const rand = Array.from({length: 24}, (_, i) => {
      const w = (i / 24) * Math.PI * 2;
      return new THREE.Vector3(...aufOffen(...form(Math.cos(w), Math.sin(w)), mund, 0.001));
    });
    lippen.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rand, true), 60, 0.0036, 10, true);
  }
}

/** Dreht eine Gruppe so, dass -y in `richtung` und +z moeglichst nach `vorn` zeigt. */
const richte = (o: THREE.Object3D, richtung: THREE.Vector3, vorn: THREE.Vector3) => {
  const y = richtung.clone().normalize().negate();
  const z = vorn.clone().sub(y.clone().multiplyScalar(vorn.dot(y))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};

// ---------- Bewegungen ----------

const TAU = Math.PI * 2;
export const stand = (breite = 0.095): [Fuss, Fuss] => [
  {ziel: [-breite, KNOECHEL, 0]},
  {ziel: [breite, KNOECHEL, 0.02]},
];

/** natuerliches Blinzeln, alle paar Sekunden */
export const blinzeln = (t: number) => {
  const phase = (t + 0.7) % 2.9;
  return phase < 0.16 ? Math.sin((phase / 0.16) * Math.PI) : 0;
};

export const SCHRITT = 0.265;
/** Ein Doppelschritt dauert 1 s, so schnell bewegt sich die Figur (m/s) ohne zu rutschen. */
export const GEHTEMPO = SCHRITT * 4;

/** Geh-Zyklus: Fuesse rollen ab, Huefte federt, Arme und Schultern schwingen gegen. */
export const gehen = (t: number, optionen: {traegt?: boolean; kraft?: number} = {}): Pose => {
  const k = optionen.kraft ?? 1;
  const fuss = (phase: number, s: number): Fuss => {
    const p = ((phase % 1) + 1) % 1;
    if (p < 0.5) {
      // Standphase: Fuss klebt am Boden, wandert relativ zum Koerper nach hinten
      const q = p / 0.5;
      const abrollen = q > 0.72 ? (q - 0.72) / 0.28 : 0;
      const aufsetzen = q < 0.14 ? 1 - q / 0.14 : 0;
      return {
        ziel: [s * 0.075, KNOECHEL + abrollen ** 2 * 0.055 * k, (SCHRITT - 2 * SCHRITT * q) * k + abrollen ** 2 * 0.03 * k],
        spitze: (abrollen * 0.6 - aufsetzen * 0.32) * k,
      };
    }
    const q = (p - 0.5) / 0.5;
    const e = q * q * (3 - 2 * q);
    return {
      ziel: [s * 0.075, KNOECHEL + (Math.sin(Math.PI * q) * 0.1 + (1 - q) ** 3 * 0.055) * k, (-SCHRITT + 2 * SCHRITT * e) * k + (1 - q) ** 3 * 0.03 * k],
      spitze: ((1 - q) ** 2 * 0.6 - q ** 3 * 0.32) * k,
    };
  };
  const schwung = Math.cos(TAU * t);
  const arm = (s: number, w: number): Hand => ({
    ziel: [s * 0.235, HUEFTE + 0.435 - 0.505 * Math.cos(w) + Math.max(0, w) * 0.06, 0.03 + 0.5 * Math.sin(w)],
    ellbogen: [s * 0.25, 0, -1],
    flaeche: [-s, 0, 0.15],
    griff: 0.45,
  });
  return {
    huefte: [Math.sin(TAU * t) * 0.013 * k, -0.028 * k + Math.cos(TAU * 2 * t + Math.PI) * 0.014 * k, 0],
    rumpf: [0.045, -schwung * 0.11 * k, Math.sin(TAU * t) * 0.02 * k],
    kopf: [0.02, 0, 0],
    fuesse: [fuss(t, -1), fuss(t + 0.5, 1)],
    haende: [
      optionen.traegt
        ? {ziel: [-0.262, HUEFTE - 0.078, 0.03 - schwung * 0.045 * k], ellbogen: [-0.3, 0, -1], finger: [0, -1, 0], flaeche: [1, 0, 0], griff: 0.95}
        : arm(-1, -schwung * 0.42 * k),
      arm(1, schwung * 0.42 * k),
    ],
    lid: blinzeln(t),
  };
};

export const haengend = (s: 1 | -1) => ({ziel: [s * 0.235, HUEFTE - 0.075, 0.04] as [number, number, number], ellbogen: [s * 0.25, 0, -1] as [number, number, number], flaeche: [-s, 0, 0.15] as [number, number, number], griff: 0.4});
export const TRAGEND = {ziel: [-0.262, HUEFTE - 0.078, 0.03] as [number, number, number], ellbogen: [-0.3, 0, -1] as [number, number, number], finger: [0, -1, 0] as [number, number, number], flaeche: [1, 0, 0] as [number, number, number], griff: 0.95};
/** Ruhig stehen: Atmen, minimales Pendeln, Blinzeln */
export const steht = (t: number, traegt = false): Pose => ({
  huefte: [Math.sin(t * 1.1) * 0.006, -0.012 + Math.sin(t * 1.9) * 0.003, 0],
  rumpf: [0.02 + Math.sin(t * 1.9) * 0.008, 0, 0],
  kopf: [0, Math.sin(t * 0.8) * 0.04, 0],
  fuesse: stand(),
  haende: [traegt ? TRAGEND : haengend(-1), haengend(1)],
  lid: blinzeln(t),
});

/** Punkt im Raum -> Koordinaten der Figur, die gerade in `p` steht */
export const zuFigur = (p: Pose, [x, y, z]: V3, skala = 1): V3 => {
  const [dx, dz, c, s] = [x - (p.x ?? 0), z - (p.z ?? 0), Math.cos(p.blick ?? 0), Math.sin(p.blick ?? 0)];
  return [(dx * c - dz * s) / skala, y / skala, (dx * s + dz * c) / skala];
};
/** Dasselbe fuer Richtungen */
export const richtung = (p: Pose, r: V3) => zuFigur({...p, x: 0, z: 0}, r);
