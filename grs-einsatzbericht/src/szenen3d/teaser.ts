import * as THREE from 'three';
import {Figur, haengend, richtung, steht, zuFigur, type Pose, type V3} from './figur';
import {Funken, HIMMELBLAU, nebel, olympia, spiegelboden, strahlen, TURM_HOEHE} from './olympia';
import {schriftpunkte} from './schriftzug';
import {Bau, type Buehne, klemme, mischePose, mix, weich} from './werkstatt';

/**
 * Szenen fuer den Teaser: eine Wohnung am Olympiapark bei Nacht.
 * Zimmer: Fensterebene z = 0, das Zimmer liegt bei z > 0, draussen z < 0.
 */
const MOND = 0xa9d4ff;
const DUNKEL = 0x03070e;
/** Zeitpunkte, an denen auch der Ton haengt (Sekunden im Clip) */
export const TEASER_MOMENT = {griff: 0.5, muetzeAb: 1.55, zerfall: 2.35, turmVon: 0.95, turmBis: 2.05, stern: 2.15};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Zimmer mit grossem Fenster, dahinter der Park, dazu die Figur */
const wohnung = (akzent: string, {strahl = 1, glanz = 0.55, streuung = 0.02, turmX = 7, mondlicht = 170, fern = 0}: {strahl?: number; glanz?: number; streuung?: number; turmX?: number; mondlicht?: number; fern?: number} = {}) => {
  const b = new Bau(99, akzent, DUNKEL);
  b.kamera.far = 800;
  b.kamera.near = 0.05;
  const zeit = {value: 0};
  const o = olympia((c, g, x, y, z, s, e) => b.schein(c, g, x, y, z, s, e));
  o.gruppe.position.set(turmX, -3.2 - fern * 0.1, -92 - fern);
  b.scene.add(o.gruppe);

  const rahmen = b.mat(0x141d29, 0.45, 0.3);
  const wand = b.mat(0x3a4a60, 0.95);
  const fenster = new THREE.Group();
  b.scene.add(fenster);
  for (const s of [-1, 1]) b.kasten(1.6, 3.2, 0.26, wand, s * 2.4, 1.6, 0, fenster);
  b.kasten(3.4, 0.5, 0.26, wand, 0, 2.97, 0, fenster);
  for (const x of [-1.6, -0.98, 0.98, 1.6]) b.kasten(0.055, 2.7, 0.09, rahmen, x, 1.37, 0, fenster, 0.008);
  for (const y of [0.035, 2.7]) b.kasten(3.2, 0.07, 0.1, rahmen, 0, y, 0, fenster, 0.008);
  // Vorhang links: Falten als Wellblech aus Stoff
  const falten = new THREE.PlaneGeometry(0.62, 2.72, 90, 1);
  const p = falten.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.045 * Math.sin(p.getX(i) * 62) + 0.012 * Math.sin(p.getX(i) * 131));
  falten.computeVertexNormals();
  const stoffe = new THREE.MeshStandardMaterial({color: 0x54687f, roughness: 0.95, side: THREE.DoubleSide});
  const vorhang = b.netz(falten, stoffe, -1.36, 1.37, 0.17, fenster);

  for (const s of [-1, 1]) b.kasten(0.1, 3.2, 7, wand, s * 2.45, 1.6, 3.5);
  b.kasten(5, 0.1, 7, b.mat(0x27323f, 0.95), 0, 3.1, 3.5);

  const flaeche = spiegelboden(4.9, 7, 0x1c2836, glanz, streuung);
  flaeche.position.z = 3.5;
  b.scene.add(flaeche);

  // Licht von draussen: zeichnet das Fensterkreuz auf den Boden und die Kante der Figur
  b.himmel(0x35567e, 0x0a1220, 0.5);
  const mond = b.strahler(MOND, mondlicht, [2.6, 6.4, -8.5], [-0.15, 0.4, 1.5], 0.42, 0.5);
  mond.shadow.mapSize.set(2048, 2048);
  mond.shadow.camera.near = 4;
  const schaft = strahlen(3.1, 2.62, [-0.3, -0.62, 1], 4.4, 0.2 * strahl, [0.2, 0.805], zeit);
  schaft.position.set(0, 1.37, 0.06);
  b.scene.add(schaft);
  const dunst = nebel(6, 1.5, 0.03 * strahl, 0x6fb4e4, zeit, 2.2);
  dunst.position.set(0, 0.55, 0.75);
  b.scene.add(dunst);

  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  return {b, o, zeit, f, fenster, vorhang};
};

/** Weiches Licht von vorn, damit Gesicht und Muetze nachts lesbar bleiben */
const aufheller = (b: Bau, staerke: number, von: V3, nach: V3) => b.strahler(0xd9e6f5, staerke, von, nach, 0.7, 1, false);

/** 1 – Hook: Nahaufnahme der Muetze, die Hand greift zu */
const hook = (akzent: string): Buehne => {
  const b = new Bau(5, akzent, 0x02050b);
  b.kamera.near = 0.05;
  const zeit = {value: 0};
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  b.himmel(0x35567e, 0x05080f, 0.35);
  // harte Kante von hinten, wanderndes Licht ueber dem Logo
  b.strahler(HIMMELBLAU, 26, [-1.3, 2.7, -1.3], [0, 1.68, 0], 0.5, 0.8, false);
  b.strahler(MOND, 22, [1.5, 2.3, -1.1], [0, 1.68, 0], 0.5, 0.8, false);
  const lauf = b.strahler(0xd6ebff, 9, [0.8, 2.3, 1.5], [0, 1.7, 0.1], 0.3, 1);
  const schaft = strahlen(1.6, 1.6, [0.45, -0.75, 0.62], 2.6, 0.3, [0.33, 0.66], zeit);
  schaft.position.set(-0.75, 2.6, -1.5);
  b.scene.add(schaft);
  const dunst = nebel(4, 2.4, 0.035, 0x3f86c8, zeit, 2.4);
  dunst.position.set(0, 1.5, -0.9);
  b.scene.add(dunst);
  for (let i = 0; i < 16; i++) b.schein(i % 4 ? 0x5d9fd0 : HIMMELBLAU, 0.16 + b.zufall() * 0.3, (b.zufall() - 0.5) * 2.4, 1 + b.zufall() * 1.6, -2.4 - b.zufall(), 0.12 + b.zufall() * 0.2);
  const G = TEASER_MOMENT.griff;
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.07, belichtung: 0.95,
    bewege: (t) => {
      zeit.value = t;
      const zu = weich(t, 0.02, G);
      const fest = weich(t, G - 0.06, G + 0.03);
      const ruck = weich(t, G - 0.02, G + 0.08) * Math.exp(-Math.max(0, t - G) * 7);
      const pose: Pose = {
        ...steht(t), rumpf: [0.03, 0, 0], kopf: [mix(0.4, 0.33, weich(t, G + 0.02, G + 0.7)) + 0.05 * ruck, 0.1 - 0.06 * zu, 0.02],
        lid: 0.1, brauen: mix(-0.004, -0.006, fest),
      };
      const greift: Pose = {
        ...pose,
        haende: [
          {ziel: [mix(-0.42, -0.15, zu), mix(1.38, 1.632, zu) - 0.008 * ruck, mix(0.42, 0.238, zu)], ellbogen: [-0.8, -0.8, 0.2], finger: [1, mix(0.7, 0.26, zu), mix(-0.5, -0.3, zu)], flaeche: [0.2, -0.45, -1], griff: mix(0.12, 0.42, fest), spreiz: 0.6 * (1 - fest)},
          haengend(1),
        ],
      };
      f.setze(greift);
      lauf.position.x = mix(-1.1, 0.9, weich(t, 0, 1.6));
      const k = weich(t, -0.6, 2.6);
      b.kamera.position.set(mix(0.2, 0.09, k), mix(1.66, 1.665, k), mix(0.86, 0.74, k));
      b.kamera.lookAt(mix(-0.004, -0.012, k), 1.618, 0.06);
      b.kamera.fov = 32;
    },
  };
};

/** 2 – Anflug auf den Olympiaturm */
const nacht = (akzent: string): Buehne => {
  const b = new Bau(3, akzent, DUNKEL);
  b.kamera.far = 900;
  const zeit = {value: 0};
  const o = olympia((c, g, x, y, z, s, e) => b.schein(c, g, x, y, z, s, e));
  b.scene.add(o.gruppe);
  const baenke = [[-14, 4.6, 24, 70, 9, 0.16], [12, 4.1, 6, 60, 8, 0.12], [-6, 6.1, -30, 120, 12, 0.14]].map(([x, y, z, w, h, s]) => {
    const n = nebel(w, h, s, 0x3f86b8, zeit, 2.4);
    n.position.set(x, y, z);
    b.scene.add(n);
    return n;
  });
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 3;
      baenke.forEach((n, i) => (n.position.x = [-14, 12, -6][i] + t * [1.1, -0.8, 0.6][i]));
      // langsamer Flug, zieht zum Turm hin an
      const k = weich(t, -1.6, 4.9);
      b.kamera.position.set(mix(-15, 3.5, k), mix(17, 12.5, k), mix(82, 41, k));
      b.kamera.lookAt(mix(-3.2, 0, k), mix(8.5, 15.6, k), 0);
      b.kamera.fov = mix(50, 45, k);
    },
  };
};

/** Wischmopp. Ursprung = Kopf am Boden, Stiel zeigt nach oben. */
const mopp = (b: Bau, laenge = 1.32) => {
  const g = new THREE.Group();
  const stiel = new THREE.Group();
  g.add(stiel);
  b.zylinder(0.0135, 0.0135, laenge, b.mat(0xc9d6e2, 0.35, 0.6), 0, 0.12 + laenge / 2, 0, stiel);
  b.zylinder(0.017, 0.017, 0.2, b.mat(b.akzent, 0.45), 0, laenge, 0, stiel);
  b.zylinder(0.03, 0.05, 0.1, b.mat(b.akzent, 0.45), 0, 0.15, 0, stiel);
  const fransen = new THREE.Group();
  g.add(fransen);
  b.kasten(0.19, 0.045, 0.075, b.mat(b.akzent, 0.45), 0, 0.105, 0, fransen, 0.018);
  const garn = [0xeef4fa, 0xd5e2ee, 0xf7fbff].map((c) => b.mat(c, 0.95));
  for (let i = 0; i < 72; i++) {
    const w = (i / 72) * Math.PI * 2 * 7.13;
    const r = 0.45 + 0.55 * Math.sqrt(((i * 37) % 72) / 72);
    const [x0, z0] = [Math.cos(w) * 0.082 * r, Math.sin(w) * 0.028 * r];
    const [x1, z1] = [Math.cos(w) * (0.17 + 0.07 * b.zufall()) * r * 1.15, Math.sin(w) * (0.12 + 0.05 * b.zufall()) * r * 1.15];
    b.rohr([[x0, 0.1, z0], [mix(x0, x1, 0.45), 0.075, mix(z0, z1, 0.45)], [mix(x0, x1, 0.85), 0.024, mix(z0, z1, 0.85)], [x1, 0.008, z1], [x1 * 1.16, 0.008, z1 * 1.2]], 0.0085, garn[i % 3], fransen);
  }
  b.scene.add(g);
  return {gruppe: g, stiel, fransen};
};

/** Figur mit Mopp in der Hand: Stiel und Haende passen immer zusammen */
const mitMopp = (pose: Pose, m: ReturnType<typeof mopp>, kopf: V3, oben: V3): Pose => {
  const [a, z] = [V(...kopf), V(...oben)];
  m.gruppe.position.copy(a);
  m.stiel.quaternion.setFromUnitVectors(V(0, 1, 0), z.clone().sub(a).normalize());
  const an = (d: number) => a.clone().addScaledVector(z.clone().sub(a).normalize(), d);
  const hand = (d: number, s: number) => {
    const o = zuFigur(pose, an(d).toArray() as V3);
    return {ziel: [o[0] + s * 0.05, o[1] - 0.035, o[2] - 0.05] as V3, ellbogen: [s * 0.9, -0.7, -0.4] as V3, finger: [-s * 0.35, 0.25, 1] as V3, flaeche: [-s, 0, 0.2] as V3, griff: 0.95};
  };
  return {...pose, haende: [hand(1.02, -1), hand(1.3, 1)]};
};

/** 3 – Von hinten am Fenster, draussen der Turm */
const amFenster = (akzent: string): Buehne => {
  const {b, o, zeit, f, fenster, vorhang} = wohnung(akzent, {strahl: 1.7});
  // Fensterkreuz, Vorhang und Sofalehne im Bild: man schaut aus einer Wohnung, nicht ins Freie
  const rahmen = b.mat(0x0d141e, 0.4, 0.3);
  b.kasten(0.075, 2.66, 0.1, rahmen, 0.17, 1.37, 0, fenster, 0.01);
  b.kasten(3.2, 0.06, 0.1, rahmen, 0, 0.5, 0, fenster, 0.01);
  b.kasten(0.02, 0.15, 0.03, b.mat(0x9fb4c8, 0.3, 0.8), 0.17, 1.02, 0.075, fenster, 0.008);
  const rechts = vorhang.clone();
  rechts.position.set(1.02, 1.37, 0.17);
  fenster.add(rechts);
  const stoff = b.mat(0x22344c, 0.95);
  b.kasten(1.5, 0.5, 0.2, stoff, 0.98, 0.5, 0.95, undefined, 0.09);
  b.kasten(0.2, 0.42, 0.7, stoff, 0.3, 0.4, 0.66, undefined, 0.08);
  b.kasten(1.3, 0.3, 0.7, stoff, 1.0, 0.27, 0.62, undefined, 0.08);
  aufheller(b, 4, [0.9, 2.4, 3.6], [-0.3, 1.2, 0.9]);
  b.strahler(MOND, 80, [-1.4, 2.2, -1.6], [-0.3, 1.4, 0.9], 0.48, 0.9, false);
  b.strahler(HIMMELBLAU, 60, [1.5, 2.2, -1.2], [-0.3, 1.3, 0.9], 0.5, 0.9, false);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.05,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 8;
      const basis = steht(t);
      f.setze({
        ...basis, x: -0.3, z: 0.95, blick: Math.PI,
        rumpf: [0.01 + Math.sin(t * 1.9) * 0.01, 0.02, 0.012], kopf: [-0.05, -0.16 - 0.05 * weich(t, 0.8, 2.6), 0.02],
        // Haende in die Hueften: Feierabend, Blick aufs Werk
        haende: [
          {ziel: [-0.2, 1.045, 0.05], ellbogen: [-1, 0.05, -0.45], finger: [0.75, -0.35, 0.5], flaeche: [0.75, 0, -0.35], griff: 0.35},
          {ziel: [0.2, 1.045, 0.05], ellbogen: [1, 0.05, -0.45], finger: [-0.75, -0.35, 0.5], flaeche: [-0.75, 0, -0.35], griff: 0.35},
        ],
      });
      const k = weich(t, -1, 5.4);
      b.kamera.position.set(mix(0.34, 0.16, k), mix(1.28, 1.4, k), mix(4.7, 3.3, k));
      b.kamera.lookAt(mix(0.06, 0.05, k), mix(1.36, 1.5, k), 0);
      b.kamera.fov = 43;
    },
  };
};

/** 4a – Mopp im Gegenlicht */
const moppGegenlicht = (akzent: string): Buehne => {
  const {b, o, zeit, f} = wohnung(akzent, {strahl: 1.6, glanz: 0.8, mondlicht: 13, turmX: 4.2});
  const m = mopp(b);
  b.strahler(MOND, 4, [-0.5, 1.4, -1.8], [-0.1, 0.1, 1.4], 0.35, 1, false);
  aufheller(b, 1.2, [0.6, 0.9, 3.4], [0, 0.4, 1]);
  const tropfen = new Funken(70, 0xbfe6ff);
  b.scene.add(tropfen.punkte);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.05,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 12;
      const p = weich(t, -0.35, 1.05);
      const x = mix(-0.62, 0.46, p);
      const tempo = Math.sin(klemme((t + 0.35) / 1.4) * Math.PI);
      const pose: Pose = {...steht(t), x: mix(-0.3, 0.02, p), z: 0.86, blick: 0.1, rumpf: [0.22, 0.25 * (p - 0.5), 0], fuesse: [{ziel: [-0.13, 0.085, -0.08]}, {ziel: [0.14, 0.085, 0.1]}]};
      const kopf: V3 = [x, 0, 1.52 + 0.06 * Math.sin(p * Math.PI)];
      const mit = mitMopp(pose, m, kopf, [mix(-0.3, 0.06, p), 1.42, 1.1]);
      m.fransen.matrixAutoUpdate = false;
      // Garn schleift dem Kopf hinterher
      m.fransen.matrix.set(1, 1.5 * tempo, 0, -0.16 * tempo, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      f.setze(mit);
      tropfen.setze((i, ort) => {
        const r = (n: number) => (Math.sin(i * 91.7 + n * 47.3) * 43758.5) % 1;
        const start = Math.abs(r(1)) * 0.7;
        const a = t - start;
        const px = mix(-0.62, 0.46, weich(start, -0.35, 1.05)) + 0.17;
        ort.set(px + (0.55 + 0.5 * r(2)) * a, 0.02 + (0.75 + 0.5 * r(3)) * a - 3.2 * a * a, 1.52 + 0.14 * r(4) + 0.5 * r(5) * a);
        return [0.007 + 0.005 * Math.abs(r(6)), a > 0 && ort.y > 0 ? 0.9 : 0];
      });
      b.kamera.position.set(mix(0.3, 0.16, t), 0.2, mix(2.75, 2.6, t));
      b.kamera.lookAt(mix(-0.04, 0.05, t), 0.42, 0.9);
      b.kamera.fov = 42;
    },
  };
};

/** 4b – Glaenzender Boden, der Turm spiegelt sich */
const glanzboden = (akzent: string): Buehne => {
  const {b, o, zeit, f} = wohnung(akzent, {strahl: 0.6, glanz: 1.5, streuung: 0.01, turmX: 1.2, mondlicht: 26});
  f.gruppe.visible = false;
  const glanz = b.schein(HIMMELBLAU, 0.8, 0, 0.02, 1.2, 0);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.03,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 15;
      // ein Lichtreflex wandert ueber die frisch gewischte Flaeche
      glanz.position.set(mix(-0.5, 0.5, t), 0.012, 1.1);
      glanz.scale.set(1.5, 0.12, 1);
      glanz.material.opacity = 0.55 * Math.sin(klemme(t / 0.85) * Math.PI);
      b.kamera.position.set(mix(-0.1, 0.06, t), 0.24, mix(3.3, 2.7, t));
      b.kamera.lookAt(0.02, 0.2, 0);
      b.kamera.fov = 44;
    },
  };
};

/** 4c – Die Hand wischt ueber die beschlagene Scheibe, dahinter wird der Turm klar */
const scheibe = (akzent: string): Buehne => {
  const {b, o, zeit, f} = wohnung(akzent, {strahl: 0.3, turmX: -15});
  const bahn = [V(-0.3, 1.36, 0), V(-0.1, 1.68, 0), V(0.18, 1.74, 0), V(0.36, 1.56, 0)];
  const kurve = new THREE.CatmullRomCurve3(bahn);
  const N = 14;
  const beschlag = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {uWeg: {value: Array.from({length: N}, () => new THREE.Vector2(-9, -9))}},
    vertexShader: 'varying vec2 w; void main() { vec4 p = modelMatrix * vec4(position, 1.0); w = p.xy; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec2 uWeg[${N}]; varying vec2 w;
      float zufall(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(zufall(i), zufall(i + vec2(1, 0)), f.x), mix(zufall(i + vec2(0, 1)), zufall(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float d = 9.0;
        for (int i = 0; i < ${N - 1}; i++) { vec2 a = uWeg[i], b = uWeg[i + 1], pa = w - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); d = min(d, length(pa - ba * h)); }
        d += (rausch(w * 26.0) - 0.5) * 0.02;
        float frei = smoothstep(0.088, 0.112, d);
        float rand = exp(-pow((d - 0.112) / 0.012, 2.0));
        float tropfen = 0.55 * rausch(w * 5.0) + 0.3 * rausch(w * 17.0) + 0.25 * smoothstep(0.6, 0.9, rausch(w * 210.0));
        gl_FragColor = vec4(vec3(0.018, 0.045, 0.078) + tropfen * vec3(0.022, 0.05, 0.08) + rand * vec3(0.05, 0.11, 0.16), clamp(frei * 0.9 + rand * 0.22, 0.0, 0.94)); }`,
  });
  const dampf = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.6), beschlag);
  dampf.position.set(0, 1.37, 0.012);
  b.scene.add(dampf);
  const tuch = new THREE.Group();
  b.kasten(0.17, 0.13, 0.02, b.mat(0xeaf3fb, 0.95), 0, 0, 0, tuch, 0.009);
  b.kasten(0.15, 0.1, 0.018, b.mat(0xd2e2f0, 0.95), 0.03, -0.045, 0.012, tuch, 0.008).rotation.z = 0.25;
  b.scene.add(tuch);
  aufheller(b, 3.4, [0.9, 2.2, 1.9], [0.1, 1.55, 0.1]);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.06,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 18;
      const s = klemme(mix(0.12, 1, weich(t, -0.25, 0.95)));
      beschlag.uniforms.uWeg.value.forEach((v: THREE.Vector2, i: number) => {
        const q = kurve.getPoint((s * i) / (N - 1));
        v.set(q.x, q.y);
      });
      const q = kurve.getPoint(s);
      tuch.position.set(q.x, q.y, 0.035);
      tuch.rotation.z = -0.25 + 0.5 * s;
      const basis: Pose = {...steht(t), x: -0.16, z: 0.5, blick: Math.PI - 0.12, rumpf: [0.08, 0, 0], kopf: [-0.02, -0.1, 0]};
      f.setze({
        ...basis,
        haende: [
          {ziel: zuFigur(basis, [q.x - 0.03, q.y - 0.075, 0.09]), ellbogen: richtung(basis, [0.6, -1, 0.5]), finger: richtung(basis, [0.3, 1, -0.25]), flaeche: richtung(basis, [0, -0.2, -1]), griff: 0.08, spreiz: 0.4},
          haengend(1),
        ],
      });
      b.kamera.position.set(mix(0.36, 0.3, t), 1.6, mix(1.42, 1.3, t));
      b.kamera.lookAt(0.14, 1.59, 0);
      b.kamera.fov = 42;
    },
  };
};

/** 4d – Der Schluessel dreht sich */
const schluessel = (akzent: string): Buehne => {
  const b = new Bau(21, akzent, 0x03070e);
  b.kamera.near = 0.02;
  const holz = b.mat(0x111d2e, 0.6, 0.05);
  b.kasten(1.2, 2.2, 0.05, holz, -0.42, 1.1, -0.025, undefined, 0.006);
  b.kasten(0.09, 2.3, 0.09, b.mat(0x2a3d57, 0.6), 0.245, 1.1, -0.03, undefined, 0.01);
  const spalt = b.licht(HIMMELBLAU, 0);
  b.kasten(0.007, 2.2, 0.02, spalt, 0.188, 1.1, -0.014, undefined, 0.002);
  const hof = b.schein(HIMMELBLAU, 0.5, 0.188, 1.16, 0.01, 0);
  const metall = new THREE.MeshPhysicalMaterial({color: 0xb9c6d2, roughness: 0.24, metalness: 0.95, clearcoat: 0.4});
  // Rosette, Zylinder, Klinke
  b.zylinder(0.03, 0.03, 0.008, metall, 0, 1.12, 0.004).rotation.x = Math.PI / 2;
  const kern = new THREE.Group();
  kern.position.set(0, 1.12, 0);
  b.scene.add(kern);
  b.zylinder(0.0145, 0.0145, 0.014, metall, 0, 0, 0.007, kern).rotation.x = Math.PI / 2;
  b.zylinder(0.03, 0.03, 0.008, metall, 0, 1.235, 0.004).rotation.x = Math.PI / 2;
  b.rohr([[0, 1.235, 0], [0, 1.235, 0.045], [-0.012, 1.235, 0.056], [-0.12, 1.235, 0.056]], 0.0095, metall);
  // Schluessel: Bart steckt, Reide schaut heraus
  b.kasten(0.0032, 0.0085, 0.05, metall, 0, 0, 0.026, kern, 0.001);
  const reide = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0048, 14, 36), metall);
  reide.position.set(0, 0, 0.066);
  reide.rotation.y = Math.PI / 2;
  reide.scale.set(1.05, 1.2, 1);
  kern.add(reide);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0013, 10, 36), metall);
  const anhaenger = new THREE.Group();
  anhaenger.add(ring);
  b.kasten(0.022, 0.044, 0.004, b.mat(akzent, 0.35), 0, -0.037, 0, anhaenger, 0.002);
  b.scene.add(anhaenger);
  const f = new Figur(akzent);
  b.scene.add(f.gruppe);
  b.himmel(0x35567e, 0x05080f, 0.3);
  b.strahler(MOND, 7, [-0.7, 1.7, 0.7], [0, 1.14, 0.03], 0.5, 0.8);
  b.strahler(HIMMELBLAU, 4, [0.7, 0.85, 0.35], [0, 1.12, 0.05], 0.5, 0.9, false);
  const lauf = b.strahler(0xe4f2ff, 3, [0.2, 1.5, 0.9], [0, 1.12, 0.05], 0.22, 1, false);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.16,
    bewege: (t) => {
      const d = weich(t, 0.1, 0.62);
      const w = -d * Math.PI * 0.5;
      kern.rotation.z = w;
      const auf = weich(t, 0.52, 0.68);
      spalt.emissiveIntensity = 1.5 * auf;
      hof.material.opacity = 0.7 * auf;
      const loch = V(0, 0.017, 0.066).applyAxisAngle(V(0, 0, 1), w).add(kern.position);
      anhaenger.position.copy(loch).add(V(0, -0.012, 0));
      anhaenger.rotation.set(0.1 + 0.25 * Math.sin(t * 13) * (1 - d * 0.5), 0.7, 0.3 * Math.sin(t * 11 + 1));
      const basis: Pose = {...steht(t), x: 0.1, z: 0.5, blick: Math.PI + 0.1};
      const dreh = (v: V3): V3 => V(...v).applyAxisAngle(V(0, 0, 1), w * 0.8).toArray() as V3;
      const gelenk = V(...dreh([0.012, -0.012, 0])).add(V(0.04, 1.105, 0.2));
      f.setze({
        ...basis,
        haende: [{ziel: zuFigur(basis, gelenk.toArray() as V3), ellbogen: richtung(basis, [0.7, -1, 0.5]), finger: richtung(basis, [-0.3, 0.06, -1]), flaeche: richtung(basis, dreh([-1, 0.1, 0.25])), griff: 0.62}, haengend(1)],
      });
      lauf.position.x = mix(-0.5, 0.5, t);
      b.kamera.position.set(mix(-0.27, -0.23, t), mix(1.23, 1.2, t), mix(0.36, 0.32, t));
      b.kamera.lookAt(0.03, 1.115, 0.06);
      b.kamera.fov = 40;
    },
  };
};

type Lage = {ort: THREE.Vector3; dreh: THREE.Quaternion; gross: number};
const lage = (ort: V3, dreh: V3, gross = 1): Lage => ({ort: V(...ort), dreh: new THREE.Quaternion().setFromEuler(new THREE.Euler(...dreh, 'YXZ')), gross});
const zwischen = (a: Lage, b: Lage, p: number): Lage => ({ort: a.ort.clone().lerp(b.ort, p), dreh: a.dreh.clone().slerp(b.dreh, p), gross: mix(a.gross, b.gross, p)});

/** 5 – Umdrehen, Muetze ab, das Logo zerfaellt */
const muetzeAb = (akzent: string): Buehne => {
  const {b, o, zeit, f} = wohnung(akzent, {fern: 13});
  aufheller(b, 7, [0.75, 2.1, 3.2], [-0.05, 1.5, 1]);
  b.strahler(HIMMELBLAU, 30, [-1.5, 2.6, -0.4], [-0.1, 1.5, 1], 0.5, 0.9, false);
  const glimmen = b.punkt(HIMMELBLAU, 0, 0, 1.4, 1.6);

  // Logo auf der Muetze loest sich von links nach rechts auf, gluehende Kante
  const logo = f.muetze.children.find((x) => ((x as THREE.Mesh).material as THREE.MeshStandardMaterial).map) as THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  const weg = {value: 0};
  logo.material = logo.material.clone();
  logo.material.onBeforeCompile = (s) => {
    s.uniforms.uWeg = weg;
    s.fragmentShader = `uniform float uWeg;
      float zufallT(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      ${s.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float reihe = vMapUv.x * 0.62 + zufallT(floor(vMapUv * vec2(90.0, 38.0))) * 0.38;
      if (reihe < uWeg * 1.02) discard;
      totalEmissiveRadiance += vec3(0.11, 0.58, 0.89) * (3.2 * smoothstep(0.14, 0.0, reihe - uWeg * 1.02) * step(0.001, uWeg) + 0.5 * smoothstep(0.0, 0.05, uWeg));`,
    );
  };
  const punkte = schriftpunkte(7);
  const zufall = punkte.map((_, i) => [0, 1, 2, 3, 4, 5].map((n) => Math.abs((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1)));
  const reihe = punkte.map(([u], i) => u * 0.62 + zufall[i][0] * 0.38);
  const funken = new Funken(punkte.length);
  b.scene.add(funken.punkte);

  const {muetzeAb: AB, zerfall: Z} = TEASER_MOMENT;
  const DAUER = 1.15;
  const griffpunkt = V(-0.074, 0.062, 0.1);
  const griffLinks = V(0.092, 0.052, 0.03);
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.06,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 22;
      const dreh = weich(t, 0.05, 1.05);
      const blick = mix(Math.PI, 0.1, dreh);
      const schritt = Math.sin(klemme((t - 0.1) / 0.9) * Math.PI * 2);
      const basis: Pose = {
        ...steht(t), x: mix(-0.3, -0.07, dreh), z: 1.0, blick,
        rumpf: [0.02, 0.22 * Math.sin(dreh * Math.PI), 0],
        // der Kopf dreht vor dem Koerper, danach Blick zur Muetze, am Ende in die Kamera
        kopf: [mix(-0.02, 0.3, weich(t, 1.75, 2.25)) - 0.24 * weich(t, 3.0, 3.5), 0.5 * Math.sin(dreh * Math.PI) * -1 + 0.04 * (1 - dreh), 0.02],
        fuesse: [{ziel: [-0.1, 0.085 + 0.05 * Math.max(0, schritt), 0]}, {ziel: [0.1, 0.085 + 0.05 * Math.max(0, -schritt), 0.02]}],
        lid: mix(0.1, 0.32, weich(t, 1.75, 2.2)) - 0.24 * weich(t, 3.0, 3.3), brauen: 0.004 * weich(t, 3.0, 3.4),
      };
      // Erster Durchgang: wo sitzt der Kopf gerade?
      f.setze(basis);
      f.gruppe.updateMatrixWorld(true);
      const kopf = f.muetze.parent!;
      const relativ = f.gruppe.matrixWorld.clone().invert().multiply(kopf.matrixWorld);
      const auf: Lage = {ort: V(0, 0, 0), dreh: new THREE.Quaternion(), gross: 1};
      relativ.decompose(auf.ort, auf.dreh, V(0, 0, 0));
      const hoch: Lage = {ort: auf.ort.clone().add(V(-0.03, 0.12, 0.09)), dreh: auf.dreh.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.32, 0.06, 0.14))), gross: 1.05};
      const vorn = lage([-0.01, 1.345, 0.4], [-0.02 + 0.02 * Math.sin(t * 1.7), 0.03, 0.03], 1.2);
      const p1 = weich(t, AB, AB + 0.42);
      const p2 = weich(t, AB + 0.2, AB + 0.82);
      const jetzt = zwischen(zwischen(auf, hoch, p1), vorn, p2);

      const an = (p: THREE.Vector3) => p.clone().multiplyScalar(jetzt.gross).applyQuaternion(jetzt.dreh).add(jetzt.ort);
      const r = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(jetzt.dreh).toArray() as V3;
      const greift = weich(t, 0.85, AB - 0.03);
      const stuetzt = weich(t, AB + 0.3, AB + 0.85);
      const gross = mix(1, 1.15, p2);
      const rechts = an(griffpunkt).add(V(...r(mix(-0.075, -0.05, p2), mix(-0.03, -0.085, p2), mix(0.035, 0, p2))).multiplyScalar(gross));
      const links = an(griffLinks).add(V(...r(0.05, -0.095, 0.0)).multiplyScalar(gross));
      const haelt: Pose = {
        ...basis,
        haende: [
          {ziel: rechts.toArray() as V3, ellbogen: [-0.9, -0.75, 0.05], finger: r(mix(1, 0.3, p2), mix(0.32, 1, p2), mix(-0.3, 0.12, p2)), flaeche: r(mix(0.25, 1, p2), mix(-0.5, -0.2, p2), mix(-1, -0.15, p2)), griff: mix(0.42, 0.3, p2), gross},
          haengend(1),
        ],
      };
      const beide: Pose = {...haelt, haende: [haelt.haende[0], {ziel: links.toArray() as V3, ellbogen: [0.9, -0.75, 0.05], finger: r(-0.3, 1, 0.12), flaeche: r(-1, -0.2, -0.15), griff: 0.3, gross}]};
      const pose = mischePose({...basis, haende: [haengend(-1), haengend(1)]}, haelt, greift);
      const ganz = mischePose(pose, beide, stuetzt);
      if (stuetzt > 0 && greift >= 1) ganz.haende[0] = haelt.haende[0];
      f.setze(ganz);

      // Muetze frei im Raum, haengt aber weiter am Kopf-Knoten
      f.schopf.visible = t > AB;
      f.muetze.matrixAutoUpdate = false;
      f.gruppe.updateMatrixWorld(true);
      const frei = f.gruppe.matrixWorld.clone().multiply(new THREE.Matrix4().compose(jetzt.ort, jetzt.dreh, V(1, 1, 1).multiplyScalar(jetzt.gross)));
      f.muetze.matrix.copy(t > AB ? kopf.matrixWorld.clone().invert().multiply(frei) : new THREE.Matrix4());
      f.muetze.updateMatrixWorld(true);

      weg.value = klemme((t - Z) / DAUER);
      logo.visible = weg.value < 1;
      glimmen.intensity = 0.55 * weich(t, Z, Z + 0.4) * (1 - 0.6 * weich(t, 3.3, 4.2));
      glimmen.position.copy(an(V(0, 0.09, 0.24)).applyMatrix4(f.gruppe.matrixWorld));
      const welt = logo.matrixWorld;
      funken.setze((i, ort) => {
        const [z0, z1, z2, z3, z4, z5] = zufall[i];
        const alter = t - Z - (reihe[i] / 1.02) * DAUER;
        if (alter <= 0) return [0, 0];
        const [u, v] = punkte[i];
        const w = -0.34 + u * 0.68;
        const rad = mix(0.1025, 0.0985, v) + 0.002;
        ort.set(Math.sin(w) * rad, (v - 0.5) * 0.026, Math.cos(w) * rad).applyMatrix4(welt);
        // erst langsam loesen, dann in den Sog zum Fenster
        const q = alter / (1.35 + 0.7 * z1);
        const e = q * q * (0.55 + 0.45 * Math.min(1, q));
        const mitte = V(0.34 + 0.34 * (z2 - 0.5), 1.78 + 0.4 * (z3 - 0.5), 1.25 + 0.5 * (z4 - 0.5));
        const ziel = V(0.72 + 0.5 * (z5 - 0.5), 1.72 + 0.6 * (z2 - 0.5), -1.6);
        const a = ort.clone();
        ort.set(0, 0, 0).addScaledVector(a, (1 - e) ** 2).addScaledVector(mitte, 2 * e * (1 - e)).addScaledVector(ziel, e * e);
        const wirbel = 0.05 * Math.min(1, alter * 1.6);
        ort.x += wirbel * Math.sin(alter * 4.2 + z0 * 9 + ort.y * 7);
        ort.y += wirbel * (0.4 + Math.cos(alter * 3.4 + z3 * 8 + ort.x * 9));
        ort.z += wirbel * 0.7 * Math.sin(alter * 3.1 + z4 * 9);
        const stark = 1 - weich(q, 1, 1.25);
        return [(0.0055 + 0.008 * z5 ** 3) * mix(1, 1.3, z1), stark * (0.6 + 0.2 * Math.sin(alter * 20 + z2 * 30))];
      });
      const k = weich(t, 0, 1.3);
      const n = weich(t, 1.5, 3.1);
      b.kamera.position.set(mix(0.24, 0.1, k) - 0.02 * n, mix(1.5, 1.52, k) - 0.02 * n, mix(3.25, 2.9, k) - 0.5 * n);
      b.kamera.lookAt(mix(0.02, 0.02, k), mix(1.52, 1.5, k) - 0.05 * n, 1.0);
      b.kamera.fov = 41;
    },
  };
};

/** 6 – Die Funken fliegen zum Turm, er leuchtet von unten nach oben auf, an der Spitze blitzt der Stern */
const turmLeuchtet = (akzent: string): Buehne => {
  const {b, o, zeit, f} = wohnung(akzent, {turmX: 3});
  f.gruppe.visible = false;
  const {turmVon, turmBis, stern} = TEASER_MOMENT;
  const baenke = [[2, 0.9, -58, 60, 8, 0.12], [8, 2.9, -100, 110, 12, 0.13]].map(([x, y, z, w, h, s]) => {
    const n = nebel(w, h, s, 0x3f86b8, zeit, 2.4);
    n.position.set(x, y, z);
    b.scene.add(n);
    return n;
  });
  const fuss = V(3, -3.2, -92);
  const ANZAHL = 3200;
  const z = Array.from({length: ANZAHL}, (_, i) => [0, 1, 2, 3, 4, 5].map((n) => Math.abs((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1)));
  const funken = new Funken(ANZAHL, undefined, 5);
  b.scene.add(funken.punkte);
  const glut = (u: number) => {
    const p = klemme((u - turmVon) / (turmBis - turmVon));
    return p * p * (1.9 - 0.9 * p);
  };
  const stelle = (t: number) => {
    const k = weich(t, -0.45, 2.75);
    const zK = mix(3.0, -29, k * k * (1.6 - 0.6 * k));
    b.kamera.position.set(mix(0.12, 0.6, k), mix(1.45, 4.2, k), zK);
    b.kamera.lookAt(mix(1.5, 3, k), mix(5.5, 11.2, k), -92);
    b.kamera.fov = mix(44, 46, k);
  };
  return {
    scene: b.scene, kamera: b.kamera, umgebung: 0.05,
    bewege: (t) => {
      zeit.value = o.zeit.value = t + 26;
      baenke.forEach((n, i) => (n.position.x = [2, 8][i] + t * [0.9, -0.7][i]));
      o.glut.value = t < turmVon ? 0 : Math.max(0.001, glut(t));
      const s = t - stern;
      o.stern(s < 0 ? 0 : s < 0.13 ? weich(s, 0, 0.13) * 1.15 : mix(1.15, 0.62, weich(s, 0.13, 0.75)) + 0.05 * Math.sin(s * 17));
      funken.ziehe(t, b.kamera, stelle, (t, i, ort) => {
        const [a, c, d, e, g, h] = z[i];
        const ab = mix(-0.75, 1.0, a);
        const q = (t - ab) / mix(0.95, 1.25, c);
        if (q <= 0) return [0, 0];
        if (q < 1) {
          const p0 = V(0.1 + (d - 0.5) * 1.1, 1.35 + (e - 0.5) * 1.1, 2.6);
          const p1 = V(0.35 + (g - 0.5) * 0.9, 1.65 + (h - 0.5) * 0.9, 0.1);
          const p2 = V(1.2 + (d - 0.5) * 7, 1.5 + (e - 0.5) * 6, -34);
          const p3 = fuss.clone().add(V((g - 0.5) * 2.2, 0.6 + h * 2, 1.2));
          const u = q * q * (1.6 - 0.6 * q);
          const k = u * 3;
          const [von, bis, l] = k < 0.55 ? [p0, p1, k / 0.55] : k < 1.6 ? [p1, p2, (k - 0.55) / 1.05] : [p2, p3, (k - 1.6) / 1.4];
          ort.lerpVectors(von, bis, l);
          const w = Math.min(1.2, 0.03 + Math.abs(ort.z) * 0.02);
          ort.x += w * Math.sin(q * 9 + d * 20);
          ort.y += w * Math.cos(q * 8 + e * 20);
          return [mix(0.008, 0.16, klemme(-ort.z / 60)) * (0.6 + 0.8 * h), 0.95];
        }
        // am Turm: Spirale nach oben, immer knapp vor der Lichtkante
        const alter = (q - 1) * 1.1;
        const y = Math.min(TURM_HOEHE, Math.max(0.6, glut(t - c * 0.1) * 30.5 - d * d * 6));
        const rad = mix(1.6, 0.9, y / TURM_HOEHE) + 0.9 * e + (y > 14 && y < 20 ? 0.8 : 0);
        // oben laufen die Funken in die Spitze zusammen, dort zuendet der Stern
        const eng = 1 - 0.94 * weich(y, TURM_HOEHE - 7, TURM_HOEHE - 0.5);
        const w = g * 6.28 + alter * 5;
        ort.set(fuss.x + Math.cos(w) * rad * eng, fuss.y + y + (h - 0.5) * 0.8, fuss.z + Math.sin(w) * rad * eng);
        return [0.13 + 0.12 * h, 0.9 * (1 - weich(t, turmBis - 0.1 + 0.3 * d, turmBis + 0.5 + 0.4 * d))];
      });
    },
  };
};

export const TEASER: Record<string, (akzent: string) => Buehne> = {
  'teaser-hook': hook, 'teaser-nacht': nacht, 'teaser-fenster': amFenster, 'teaser-mopp': moppGegenlicht, 'teaser-boden': glanzboden,
  'teaser-scheibe': scheibe, 'teaser-schluessel': schluessel, 'teaser-muetze': muetzeAb, 'teaser-turm': turmLeuchtet,
};
/** Laenge der Clips in Sekunden: Szene plus Reserve, falls die Stimme laenger braucht */
export const TEASER_KURZ: Record<string, number> = {
  'teaser-hook': 2.6, 'teaser-nacht': 4.8, 'teaser-fenster': 5.2, 'teaser-mopp': 1.1, 'teaser-boden': 1.1, 'teaser-scheibe': 1.1, 'teaser-schluessel': 1.1, 'teaser-muetze': 4.8, 'teaser-turm': 3.8,
};
