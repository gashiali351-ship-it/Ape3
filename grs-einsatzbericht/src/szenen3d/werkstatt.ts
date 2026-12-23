import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {MARKE} from '../config';
import type {Figur, Pose} from './figur';
import {schriftzug} from './schriftzug';

export type Farbe = THREE.ColorRepresentation;
export type Buehne = {
  scene: THREE.Scene;
  kamera: THREE.PerspectiveCamera;
  /** Setzt alles auf den Zeitpunkt t (Sekunden). Muss fuer jedes t unabhaengig funktionieren. */
  bewege: (t: number) => void;
  belichtung?: number;
  /** Staerke der neutralen Raumspiegelung, nachts fast aus */
  umgebung?: number;
  /** Eigene Umgebung, die sich im Metall spiegelt (sonst ein neutraler Raum) */
  umwelt?: THREE.Scene;
};

/** Verschluss: 0.5 = 180 Grad, der klassische Kino-Wert fuer leichte Bewegungsunschaerfe */
export const VERSCHLUSS = 0.5;

export const klemme = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** weicher Verlauf 0..1 zwischen den Zeitpunkten a und b */
export const weich = (t: number, a: number, b: number) => {
  const p = klemme((t - a) / (b - a));
  return p * p * p * (p * (6 * p - 15) + 10);
};
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** Baukasten fuer eine Szene: jede Szene bekommt ihren eigenen, damit nichts nachwirkt. */
export class Bau {
  readonly scene = new THREE.Scene();
  readonly kamera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 90);
  private saat: number;

  constructor(saat: number, public akzent: string, hintergrund: Farbe, nebel?: [number, number]) {
    this.saat = saat;
    this.scene.background = new THREE.Color(hintergrund);
    if (nebel) this.scene.fog = new THREE.Fog(hintergrund, ...nebel);
  }
  zufall = () => (this.saat = (this.saat * 16807) % 2147483647) / 2147483647;
  mat = (c: Farbe, rau = 0.75, metall = 0) => new THREE.MeshStandardMaterial({color: c, roughness: rau, metalness: metall});
  licht = (c: Farbe, staerke = 1) => new THREE.MeshStandardMaterial({color: 0x000000, emissive: c, emissiveIntensity: staerke});

  netz(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, eltern: THREE.Object3D = this.scene) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    eltern.add(m);
    return m;
  }
  kasten(b: number, h: number, t: number, mat: THREE.Material, x: number, y: number, z: number, eltern?: THREE.Object3D, r = 0.02) {
    return this.netz(new RoundedBoxGeometry(b, h, t, 3, Math.min(r, b / 2.1, h / 2.1, t / 2.1)), mat, x, y, z, eltern);
  }
  zylinder(r1: number, r2: number, h: number, mat: THREE.Material, x: number, y: number, z: number, eltern?: THREE.Object3D) {
    return this.netz(new THREE.CylinderGeometry(r1, r2, h, 40), mat, x, y, z, eltern);
  }
  boden(mat: THREE.Material, b = 80, t = 60, z = 0) {
    const m = this.netz(new THREE.PlaneGeometry(b, t), mat, 0, 0, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  /** Wand aus einem Stueck mit Fensterloch. Vorderkante bei z, Rechtecke als [links, rechts, unten, oben] */
  wandMitLoch(aussen: [number, number, number, number], loch: [number, number, number, number], tiefe: number, mat: THREE.Material, z: number) {
    const eck = ([l, r, u, o]: number[]) => [[l, u], [r, u], [r, o], [l, o]].map(([x, y]) => new THREE.Vector2(x, y));
    const form = new THREE.Shape(eck(aussen));
    form.holes.push(new THREE.Path(eck(loch).reverse()));
    return this.netz(new THREE.ExtrudeGeometry(form, {depth: tiefe, bevelEnabled: false}), mat, 0, 0, z - tiefe);
  }
  rohr(punkte: [number, number, number][], r: number, mat: THREE.Material, eltern?: THREE.Object3D) {
    const kurve = new THREE.CatmullRomCurve3(punkte.map((p) => new THREE.Vector3(...p)));
    return this.netz(new THREE.TubeGeometry(kurve, 60, r, 18), mat, 0, 0, 0, eltern);
  }

  himmel = (oben: Farbe, unten: Farbe, staerke: number) => this.scene.add(new THREE.HemisphereLight(oben, unten, staerke));
  strahler(c: Farbe, staerke: number, von: [number, number, number], nach: [number, number, number], winkel = 0.6, weichheit = 0.7, schatten = true) {
    const l = new THREE.SpotLight(c, staerke, 0, winkel, weichheit, 1.6);
    l.position.set(...von);
    l.target.position.set(...nach);
    l.castShadow = schatten;
    l.shadow.mapSize.set(1536, 1536);
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = 0.012;
    l.shadow.radius = 5;
    l.shadow.camera.near = 0.4;
    this.scene.add(l, l.target);
    return l;
  }
  punkt(c: Farbe, staerke: number, x: number, y: number, z: number) {
    const l = new THREE.PointLight(c, staerke, 0, 1.7);
    l.position.set(x, y, z);
    this.scene.add(l);
    return l;
  }
  /** Weicher Lichthof um Lampen */
  schein(c: Farbe, groesse: number, x: number, y: number, z: number, staerke = 0.6, eltern: THREE.Object3D = this.scene) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({map: hof(), color: c, transparent: true, opacity: staerke, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}),
    );
    s.scale.setScalar(groesse);
    s.position.set(x, y, z);
    eltern.add(s);
    return s;
  }

  // ---------- wiederkehrende Requisiten ----------

  /** Eimer mit Buegel. Ursprung = Griff, haengt nach unten. */
  eimer(fuellung = true) {
    const g = new THREE.Group();
    const blau = this.mat(this.akzent, 0.4);
    const tiefe = -0.17;
    this.zylinder(0.135, 0.105, 0.25, blau, 0, tiefe - 0.125, 0, g);
    const rand = this.netz(new THREE.TorusGeometry(0.136, 0.009, 12, 40), blau, 0, tiefe, 0, g);
    rand.rotation.x = Math.PI / 2;
    this.rohr([[0, tiefe, -0.135], [0, tiefe + 0.11, -0.1], [0, -0.005, 0], [0, tiefe + 0.11, 0.1], [0, tiefe, 0.135]], 0.0055, this.mat(0xb9c4cc, 0.3, 0.8), g);
    if (fuellung) {
      this.flasche(0xf2f5f7, -0.045, tiefe - 0.06, 0.03, g);
      this.flasche(0xe9a13b, 0.055, tiefe - 0.08, -0.03, g);
      const tuch = this.kasten(0.12, 0.05, 0.1, this.mat(0xffffff, 0.95), 0.02, tiefe + 0.01, 0.075, g, 0.02);
      tuch.rotation.set(0.5, 0.3, 0.2);
    }
    this.scene.add(g);
    return g;
  }
  flasche(c: Farbe, x: number, y: number, z: number, eltern?: THREE.Object3D) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    this.zylinder(0.032, 0.035, 0.17, this.mat(c, 0.35), 0, 0.085, 0, g);
    this.zylinder(0.013, 0.03, 0.03, this.mat(c, 0.35), 0, 0.185, 0, g);
    this.kasten(0.03, 0.038, 0.062, this.mat(0x1d2630, 0.5), 0, 0.218, 0.008, g, 0.008);
    this.kasten(0.012, 0.04, 0.012, this.mat(0x1d2630, 0.5), 0, 0.193, 0.03, g, 0.004).rotation.x = -0.35;
    this.kasten(0.05, 0.06, 0.004, this.mat(this.akzent, 0.6), 0, 0.08, 0.034, g, 0.002);
    (eltern ?? this.scene).add(g);
    return g;
  }
  /** gelb-schwarzer Schwamm wie auf den echten Aufnahmen */
  schwamm() {
    const g = new THREE.Group();
    this.kasten(0.1, 0.03, 0.068, this.mat(0xf2b52e, 0.95), 0, 0.004, 0, g, 0.009);
    this.kasten(0.1, 0.012, 0.068, this.mat(0x11181a, 1), 0, -0.016, 0, g, 0.005);
    this.scene.add(g);
    return g;
  }

  /** Strassenzug bei Nacht */
  haus(x: number, z: number, b: number, h: number, an: number, ab = 1.7) {
    const wand = this.mat([0x24364f, 0x2d3f57, 0x1f2f47][Math.floor(this.zufall() * 3)], 0.9);
    this.kasten(b, h, 3, wand, x, h / 2, z, undefined, 0.02);
    this.kasten(b + 0.16, 0.22, 3.2, this.mat(0x111d2e), x, h, z);
    for (let y = ab; y < h - 0.8; y += 1.5) {
      for (let i = -b / 2 + 0.75; i < b / 2 - 0.35; i += 1.15) {
        const hell = this.zufall() < an;
        const c = [0xffc071, 0xffd9a0, 0xffb45e][Math.floor(this.zufall() * 3)];
        const s = 0.7 + this.zufall() * 0.9;
        this.kasten(0.7, 1.02, 0.08, this.mat(0x3d5069), x + i, y + 0.45, z + 1.5);
        this.kasten(0.58, 0.9, 0.06, hell ? this.licht(c, s) : this.mat(0x0a1422, 0.15), x + i, y + 0.45, z + 1.53, undefined, 0.01);
        this.kasten(0.03, 0.9, 0.08, this.mat(0x4b607a), x + i, y + 0.45, z + 1.54, undefined, 0.005);
        if (hell) this.schein(c, 2.1, x + i, y + 0.45, z + 1.75, 0.13);
      }
    }
  }
  laterne(x: number, z: number, hell = 18) {
    this.zylinder(0.04, 0.06, 4.2, this.mat(0x0d1826, 0.5, 0.4), x, 2.1, z);
    this.rohr([[x, 4.15, z], [x, 4.4, z + 0.15], [x, 4.42, z + 0.6]], 0.03, this.mat(0x0d1826, 0.5, 0.4));
    this.kasten(0.16, 0.06, 0.4, this.licht(0xffd08a, 6), x, 4.37, z + 0.72, undefined, 0.02);
    this.schein(0xffc27a, 3.6, x, 4.3, z + 0.75, 0.55);
    if (hell) this.strahler(0xffc27a, hell * 7, [x, 4.3, z + 0.72], [x, 0, z + 0.9], 0.95, 0.9, false);
  }

  /** Firmenwagen mit GRS-Schriftzug. Faehrt nach +x, Ursprung Mitte Boden. */
  wagen() {
    const v = new THREE.Group();
    const lack = this.mat(0xf3f7fb, 0.22, 0.05);
    const blau = this.mat(this.akzent, 0.3);
    const glas = this.mat(0x0a1726, 0.06, 0.4);
    const form = new THREE.Shape();
    const p: [number, number][] = [[-2.45, 0.42], [-2.45, 2.05], [-2.3, 2.2], [0.85, 2.2], [1.15, 2.08], [1.78, 1.28], [2.4, 1.06], [2.55, 0.9], [2.55, 0.42]];
    form.moveTo(...p[0]);
    p.slice(1).forEach((q) => form.lineTo(...q));
    form.closePath();
    const koerper = new THREE.ExtrudeGeometry(form, {depth: 1.72, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.09, bevelSegments: 5});
    this.netz(koerper, lack, 0, 0, -0.86, v);
    // Seitenscheibe und Frontscheibe
    const fenster = new THREE.Shape();
    const f: [number, number][] = [[0.42, 1.3], [0.42, 1.93], [1.02, 1.93], [1.5, 1.3]];
    fenster.moveTo(...f[0]);
    f.slice(1).forEach((q) => fenster.lineTo(...q));
    fenster.closePath();
    this.netz(new THREE.ExtrudeGeometry(fenster, {depth: 0.02, bevelEnabled: false}), glas, 0, 0, 0.945, v);
    const scheibe = this.kasten(0.93, 0.03, 1.5, glas, 1.53, 1.72, 0, v, 0.01);
    scheibe.rotation.z = -0.905;
    this.kasten(4.98, 0.15, 1.92, blau, 0.05, 0.72, 0, v, 0.04);
    this.kasten(5.02, 0.2, 1.88, this.mat(0x141a22, 0.7), 0.05, 0.45, 0, v, 0.06);
    const raeder: THREE.Group[] = [];
    for (const x of [-1.55, 1.62]) {
      for (const z of [-0.86, 0.86]) {
        const r = new THREE.Group();
        r.position.set(x, 0.36, z);
        this.zylinder(0.36, 0.36, 0.24, this.mat(0x0a0d12, 0.9), 0, 0, 0, r).rotation.x = Math.PI / 2;
        this.zylinder(0.21, 0.21, 0.26, this.mat(0xaab8c6, 0.3, 0.8), 0, 0, 0, r).rotation.x = Math.PI / 2;
        for (let i = 0; i < 5; i++) {
          const s = this.kasten(0.06, 0.17, 0.27, this.mat(0x39434e, 0.5), Math.sin(i * 1.2566) * 0.11, Math.cos(i * 1.2566) * 0.11, 0, r, 0.01);
          s.rotation.z = -i * 1.2566;
        }
        this.netz(new THREE.TorusGeometry(0.43, 0.04, 12, 36, Math.PI), this.mat(0x141a22, 0.7), x, 0.38, z > 0 ? 0.94 : -0.94, v);
        v.add(r);
        raeder.push(r);
      }
    }
    for (const z of [-0.62, 0.62]) {
      this.kasten(0.06, 0.17, 0.32, this.licht(0xfff2d0, 6), 2.62, 0.95, z, v, 0.03);
      this.schein(0xfff0cc, 1.5, 2.75, 0.95, z, 0.6, v);
    }
    const bremse = this.licht(0xff2a18, 1);
    for (const z of [-0.8, 0.8]) this.kasten(0.05, 0.42, 0.14, bremse, -2.53, 1.15, z, v, 0.02);
    const aufdruck = new THREE.Mesh(
      new THREE.PlaneGeometry(1.95, 1.056),
      new THREE.MeshStandardMaterial({map: schriftzug({hell: false, unterzeile: MARKE.fusszeile.split(' · ')[1]}), transparent: true, roughness: 0.4}),
    );
    aufdruck.position.set(-1.12, 1.46, 0.955);
    v.add(aufdruck);
    this.kasten(0.02, 1.5, 0.01, this.mat(0xb8c4ce), 0.2, 1.3, 0.95, v, 0.002);
    this.kasten(0.16, 0.035, 0.03, this.mat(0x2a333d), 0.42, 1.14, 0.965, v, 0.01);
    this.kasten(0.09, 0.24, 0.2, this.mat(0x141a22, 0.5), 1.42, 1.45, 1.08, v, 0.03);
    this.scene.add(v);
    return {gruppe: v, raeder, bremse};
  }

  /** Kueche im Stil der echten: dunkle Fliesen, helle Platte, Edelstahlbecken, hoher Bogenhahn. Becken um den Nullpunkt. */
  spuelzeile(wandZ: number | null, fein = false) {
    const platte = this.mat(0xcfc8bb, 0.5);
    const [bx, bz] = [0.27, 0.21];
    // Platte mit Ausschnitt fuer das Becken
    const form = new THREE.Shape();
    form.moveTo(-2.2, -0.32).lineTo(2.2, -0.32).lineTo(2.2, 0.32).lineTo(-2.2, 0.32).closePath();
    const loch = new THREE.Path();
    if (fein) loch.setFromPoints(rundeck(bx + 0.02, bz + 0.02, 0.07, 10).reverse());
    else loch.moveTo(-bx, -bz).lineTo(-bx, bz).lineTo(bx, bz).lineTo(bx, -bz).closePath();
    form.holes.push(loch);
    const flaeche = this.netz(new THREE.ExtrudeGeometry(form, {depth: 0.045, bevelEnabled: false}), platte, 0, 0.955, 0);
    flaeche.rotation.x = Math.PI / 2;
    // Verkleidung zur Kamera hin
    this.kasten(4.4, 0.92, 0.02, this.mat(0x23272c, 0.5), 0, 0.45, 0.31);
    const front = this.mat(0x3a3f45, 0.6);
    for (let i = -3; i < 3; i++) this.kasten(0.72, 0.8, 0.02, front, i * 0.735 + 0.37, 0.5, -0.29, undefined, 0.01);
    const stahl = new THREE.MeshPhysicalMaterial({color: 0xb7bcc0, roughness: 0.3, metalness: 0.92, clearcoat: 0.2});
    const rand = this.mat(0x1b1d20, 0.35, 0.5);
    if (fein) this.wanne(stahl, rand, bx, bz);
    else {
    // Beckenwanne aus fuenf Flaechen
    this.kasten(bx * 2, 0.012, bz * 2, stahl, 0, 0.755, 0, undefined, 0.005);
    for (const s of [-1, 1]) {
      this.kasten(0.014, 0.21, bz * 2, stahl, s * bx, 0.857, 0, undefined, 0.006);
      this.kasten(bx * 2, 0.21, 0.014, stahl, 0, 0.857, s * bz, undefined, 0.006);
      this.kasten(0.045, 0.014, bz * 2 + 0.16, rand, s * (bx + 0.022), 0.961, 0.035, undefined, 0.006);
    }
    this.kasten(bx * 2 + 0.09, 0.014, 0.045, rand, 0, 0.961, -bz - 0.022, undefined, 0.006);
    this.kasten(bx * 2 + 0.09, 0.014, 0.1, rand, 0, 0.961, bz + 0.05, undefined, 0.006);
    this.zylinder(0.045, 0.045, 0.006, this.mat(0x50565b, 0.35, 0.9), 0, 0.764, 0.02);
    }
    // Hahn
    const hx = -0.17;
    const hz = bz + 0.055;
    this.zylinder(0.024, 0.026, 0.11, stahl, hx, 1.02, hz);
    this.rohr([[hx, 1.05, hz], [hx, 1.24, hz], [hx + 0.015, 1.33, hz - 0.03], [hx + 0.045, 1.37, hz - 0.085], [hx + 0.075, 1.33, hz - 0.14], [hx + 0.085, 1.25, hz - 0.155]], 0.0135, stahl);
    this.rohr([[hx, 1.03, hz], [hx - 0.05, 1.035, hz], [hx - 0.075, 1.09, hz + 0.004]], 0.0085, stahl);
    if (wandZ !== null) {
      for (let i = -5; i < 6; i++) {
        for (let j = 0; j < 7; j++) this.kasten(0.394, 0.294, 0.02, this.mat([0x2a2c2b, 0x323432, 0x252727][Math.floor(this.zufall() * 3)], 0.4), i * 0.4, 1.12 + j * 0.3, wandZ, undefined, 0.004);
      }
    }
    return {stahl};
  }

  /** Beckenwanne aus einem Guss fuer Nahaufnahmen: runde Ecken, Gefaelle zum Ablauf, Siebkorb */
  private wanne(stahl: THREE.Material, rand: THREE.Material, bx: number, bz: number) {
    const N = 14;
    // [Hoehe, Einzug, Eckradius] von aussen oben bis zum Ablauf
    const ringe: [number, number, number][] = [
      [0.9635, -0.034, 0.075], [0.9665, -0.028, 0.072], [0.9665, -0.006, 0.062], [0.963, 0, 0.06], [0.95, 0.003, 0.058], [0.9, 0.007, 0.057], [0.84, 0.012, 0.056],
      [0.795, 0.017, 0.056], [0.776, 0.024, 0.058], [0.765, 0.037, 0.06], [0.7595, 0.056, 0.062], [0.758, 0.08, 0.064],
    ];
    const punkte: number[] = [];
    const ablauf = new THREE.Vector2(0, 0.02);
    const umriss = (einzug: number, r: number) => rundeck(bx - einzug, bz - einzug, r, N);
    for (const [y, einzug, r] of ringe) for (const p of umriss(einzug, r)) punkte.push(p.x, y, p.y);
    const innen = umriss(0.08, 0.064);
    // Boden: laeuft in Kreise um den Ablauf zusammen
    for (const [q, y] of [[0.35, 0.7565], [0.7, 0.7545], [0.93, 0.753], [1, 0.7505]] as const) {
      for (const p of innen) {
        const w = Math.atan2(p.y - ablauf.y, p.x - ablauf.x);
        const k = new THREE.Vector2(ablauf.x + Math.cos(w) * 0.052, ablauf.y + Math.sin(w) * 0.052).sub(p).multiplyScalar(q).add(p);
        punkte.push(k.x, y, k.y);
      }
    }
    const je = innen.length;
    const reihen = punkte.length / 3 / je;
    const flaechen: number[] = [];
    for (let j = 0; j < reihen - 1; j++) for (let i = 0; i < je; i++) {
      const [a, c, d, e] = [j * je + i, j * je + ((i + 1) % je), (j + 1) * je + i, (j + 1) * je + ((i + 1) % je)];
      flaechen.push(a, d, c, c, d, e);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(punkte, 3));
    geo.setIndex(flaechen);
    geo.computeVertexNormals();
    const blech = stahl.clone();
    blech.side = THREE.DoubleSide;
    // feiner Schliff: Rauheit schwankt in Schleifrichtung
    blech.onBeforeCompile = (s) => {
      s.vertexShader = `varying vec3 vOrt;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = position;');
      s.fragmentShader = `varying vec3 vOrt; float schliff(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        #define Z(q) fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453)
        return mix(mix(Z(i), Z(i + vec2(1, 0)), f.x), mix(Z(i + vec2(0, 1)), Z(i + vec2(1, 1)), f.x), f.y); }\n${s.fragmentShader}`.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= 0.78 + 0.44 * schliff(vec2(vOrt.x * 9.0, (vOrt.z + vOrt.y) * 420.0));',
      );
    };
    this.netz(geo, blech, 0, 0, 0);
    // dunkle Fuge zur Platte
    const fuge = new THREE.Shape(rundeck(bx + 0.042, bz + 0.042, 0.082, N));
    fuge.holes.push(new THREE.Path(rundeck(bx + 0.028, bz + 0.028, 0.072, N).reverse()));
    this.netz(new THREE.ExtrudeGeometry(fuge, {depth: 0.0095, bevelEnabled: false}), rand, 0, 0.965, 0).rotation.x = Math.PI / 2;
    // Ablauf mit Sieb
    const sieb = this.mat(0x9aa2a8, 0.22, 0.95);
    const ring = this.netz(new THREE.TorusGeometry(0.049, 0.0042, 14, 56), sieb, ablauf.x, 0.7525, ablauf.y);
    ring.rotation.x = Math.PI / 2;
    this.zylinder(0.047, 0.047, 0.004, this.mat(0x181b1e, 0.5, 0.6), ablauf.x, 0.744, ablauf.y);
    for (let i = 0; i < 6; i++) {
      const steg = this.kasten(0.088, 0.004, 0.0052, sieb, ablauf.x, 0.7495, ablauf.y, undefined, 0.0018);
      steg.rotation.y = (i / 6) * Math.PI;
    }
    this.zylinder(0.013, 0.016, 0.012, sieb, ablauf.x, 0.754, ablauf.y);
  }
}

/** Umriss eines Rechtecks mit runden Ecken, halbe Kantenlaengen a und b */
const rundeck = (a: number, b: number, r: number, teile: number) =>
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], e) =>
    Array.from({length: teile + 1}, (_, i) => {
      const w = ((e + i / teile) * Math.PI) / 2;
      return new THREE.Vector2(sx * (a - r) + Math.cos(w) * r, sy * (b - r) + Math.sin(w) * r);
    }),
  );

let hofTextur: THREE.Texture | null = null;
const hof = () => {
  if (hofTextur) return hofTextur;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const k = c.getContext('2d')!;
  const v = k.createRadialGradient(128, 128, 0, 128, 128, 128);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.12, 'rgba(255,255,255,0.5)');
  v.addColorStop(0.35, 'rgba(255,255,255,0.14)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  k.fillStyle = v;
  k.fillRect(0, 0, 256, 256);
  return (hofTextur = new THREE.CanvasTexture(c));
};

/** Haengt eine Requisite an eine Hand (0 = rechts, 1 = links). */
export const anHand = (ding: THREE.Object3D, figur: Figur, pose: Pose, nr: 0 | 1, versatz: [number, number, number]) => {
  const p = new THREE.Vector3(...pose.haende[nr].ziel).add(new THREE.Vector3(...versatz));
  figur.gruppe.updateMatrixWorld();
  ding.position.copy(figur.gruppe.localToWorld(p));
  ding.rotation.y = figur.gruppe.rotation.y;
};

/** Mischt zwei Posen (fuer weiches Loslaufen, Stehenbleiben, Arm heben). */
export const mischePose = (a: Pose, b: Pose, p: number): Pose => {
  const m3 = (x: number[] = [0, 0, 0], y: number[] = [0, 0, 0]) => x.map((n, i) => mix(n, y[i], p)) as [number, number, number];
  const hand = (i: 0 | 1) => {
    const [x, y] = [a.haende[i], b.haende[i]];
    const s = i === 0 ? -1 : 1;
    const nah = p < 0.5 ? x : y;
    return {
      ziel: m3(x.ziel, y.ziel),
      ellbogen: m3(x.ellbogen ?? [s * 0.4, -0.5, -1], y.ellbogen ?? [s * 0.4, -0.5, -1]),
      finger: x.finger || y.finger ? m3(x.finger ?? [0, -1, 0.2], y.finger ?? [0, -1, 0.2]) : undefined,
      flaeche: m3(x.flaeche ?? [-s, 0, 0.35], y.flaeche ?? [-s, 0, 0.35]),
      griff: mix(x.griff ?? 0.25, y.griff ?? 0.25, p),
      spreiz: mix(x.spreiz ?? 0, y.spreiz ?? 0, p),
      zug: mix(x.zug ?? 0, y.zug ?? 0, p),
      gross: mix(x.gross ?? 1, y.gross ?? 1, p),
      zeigen: nah.zeigen,
      daumen: nah.daumen,
    };
  };
  const fuss = (i: 0 | 1) => ({ziel: m3(a.fuesse[i].ziel, b.fuesse[i].ziel), spitze: mix(a.fuesse[i].spitze ?? 0, b.fuesse[i].spitze ?? 0, p)});
  return {
    x: mix(a.x ?? 0, b.x ?? 0, p),
    z: mix(a.z ?? 0, b.z ?? 0, p),
    blick: mix(a.blick ?? 0, b.blick ?? 0, p),
    huefte: m3(a.huefte, b.huefte),
    rumpf: m3(a.rumpf, b.rumpf),
    kopf: m3(a.kopf, b.kopf),
    haende: [hand(0), hand(1)],
    fuesse: [fuss(0), fuss(1)],
    lid: Math.max(a.lid ?? 0, b.lid ?? 0),
    brauen: mix(a.brauen ?? 0, b.brauen ?? 0, p),
    mund: mix(a.mund ?? 0, b.mund ?? 0, p),
    froh: mix(a.froh ?? 0, b.froh ?? 0, p),
    augen: mix(a.augen ?? 1, b.augen ?? 1, p),
  };
};
