import * as THREE from 'three';
import {alpen, Funken, HIMMELBLAU, nachthimmel, sternTextur, stoff, wuerfel} from './olympia';

/**
 * Muenchner Altstadt bei Nacht, Blick nach Sueden: Frauenkirche als Silhouette, Daecher, warme Fenster, Alpen.
 * Massstab 1:10, die Kirche steht im Nullpunkt. Leuchtet selbst, Lampen im Zimmer wirken hier nicht.
 */
type Hof = (farbe: THREE.ColorRepresentation, groesse: number, x: number, y: number, z: number, staerke: number, eltern: THREE.Object3D) => THREE.Sprite;

/** Haus mit Satteldach in Einheitsgroesse: Grundflaeche 1x1, Traufe bei y = 1, First entlang x */
const satteldach = () => {
  const [a, f, u] = [0.5, 1, 0.56];
  const o = [[-u, 0, a + 0.05], [u, 0, a + 0.05], [u, f, 0], [-u, f, 0], [-u, 0, -a - 0.05], [u, 0, -a - 0.05]];
  const dreiecke = [[0, 1, 2], [0, 2, 3], [5, 4, 3], [5, 3, 2], [4, 0, 3], [1, 5, 2]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(dreiecke.flat().flatMap((i) => o[i]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(dreiecke.flat().flatMap((i) => [o[i][0], o[i][1]]), 2));
  g.computeVertexNormals();
  return g;
};

export type Altstadt = {
  gruppe: THREE.Group;
  /** Orte der beiden Lichter (Stadt-Koordinaten): sie scheinen auf Daecher und Kirche. Weit weg = aus. */
  lichter: [THREE.IUniform<THREE.Vector3>, THREE.IUniform<THREE.Vector3>];
  /** Helligkeit dieses Scheins */
  kraft: THREE.IUniform<number>;
};

/** `ort` = Platz der Kirche in der Szene, `vorn` = so viele Haeuserreihen stehen vor ihr */
export const altstadt = (hof: Hof, ort: [number, number, number] = [0, 0, 0], vorn = 13): Altstadt => {
  const gruppe = new THREE.Group();
  gruppe.position.set(...ort);
  const zufall = wuerfel(8112);
  const lichter: Altstadt['lichter'] = [{value: new THREE.Vector3(0, 1e4, 0)}, {value: new THREE.Vector3(0, 1e4, 0)}];
  const kraft = {value: 1};
  const scheint = {uL1: lichter[0], uL2: lichter[1], uKraft: kraft, uOrt: {value: new THREE.Vector3(...ort)}, uBlau: {value: new THREE.Color(HIMMELBLAU)}};
  // vP liegt schon in Stadt-Koordinaten, die Kirche besteht aus verschobenen Teilen und rechnet ueber die Welt
  const schein = (punkt: string, reich: string) => `
    { vec3 a = uL1 - (${punkt}), b = uL2 - (${punkt});
      c += uBlau * uKraft * ${reich} * (1.0 / (1.0 + dot(a, a) * 0.32) + 1.0 / (1.0 + dot(b, b) * 0.32)); }`;

  gruppe.add(nachthimmel(2.1));
  for (const b of alpen()) gruppe.add(b);

  const boden = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 420),
    stoff('c = vec3(0.010, 0.017, 0.028) * (0.6 + 0.8 * wolke(vP.xy * 0.4)) + vec3(0.20, 0.13, 0.065) * exp(-length(vP.xy - vec2(0.0, -120.0)) * 0.045) * 0.3;', {}, 0.006),
  );
  boden.rotation.x = -Math.PI / 2;
  boden.position.z = -120;
  gruppe.add(boden);

  // Haeuserblocks auf einem leicht gedrehten Raster, jede dritte Reihe ist Strasse
  const waende: THREE.Matrix4[] = [];
  const daecher: THREE.Matrix4[] = [];
  const gauben: THREE.Matrix4[] = [];
  const strasse: number[] = [];
  const DREH = 0.21;
  const [cs, sn] = [Math.cos(DREH), Math.sin(DREH)];
  const RASTER = 2.05;
  for (let i = -46; i <= 46; i++) {
    for (let k = -62; k <= vorn; k++) {
      const [u, v] = [i * RASTER + (zufall() - 0.5) * 0.2, k * RASTER + (zufall() - 0.5) * 0.2];
      const [x, z] = [u * cs - v * sn, u * sn + v * cs];
      if (Math.abs(x) > 34 - z * 0.5) continue;
      const gasse = i % 4 === 0;
      const quer = k % 5 === 0;
      const platz = Math.hypot(x * 1.05, (z + 3) * 0.62) < 5.4;
      if (gasse || quer || platz) {
        if (zufall() < (platz ? 0.3 : 0.75)) strasse.push(x, 0.42 + zufall() * 0.2, z);
        if (!platz && zufall() < 0.6) strasse.push(x + RASTER * 0.5 * (quer ? cs : -sn), 0.42, z + RASTER * 0.5 * (quer ? sn : cs));
        continue;
      }
      const h = 1.35 + zufall() * 0.75;
      const [b, t] = [RASTER * (0.94 + zufall() * 0.1), RASTER * (0.86 + zufall() * 0.1)];
      const first = zufall() < 0.62 ? 0 : Math.PI / 2;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -DREH + first);
      waende.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(first ? t : b, h, first ? b : t)));
      const dach = 0.62 + zufall() * 0.4;
      daecher.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h, z), q, new THREE.Vector3(first ? t : b, dach, first ? b : t)));
      if (z > -70) {
        // Gauben und Kamine geben den Daechern Kleinteiligkeit
        for (let n = 0; n < 3; n++) {
          const lang = (n - 1) * 0.3 + (zufall() - 0.5) * 0.08;
          const seite = n === 1 && zufall() < 0.5 ? 0.04 : 0.27;
          const lokal = new THREE.Vector3(lang * (first ? t : b), dach * (seite < 0.1 ? 1.02 : 0.42), seite * (first ? b : t)).applyQuaternion(q);
          gauben.push(new THREE.Matrix4().compose(new THREE.Vector3(x + lokal.x, h + lokal.y, z + lokal.z), q, seite < 0.1 ? new THREE.Vector3(0.12, 0.3, 0.12) : new THREE.Vector3(0.2, 0.26, 0.3)));
        }
      }
    }
  }
  const viele = (geo: THREE.BufferGeometry, mat: THREE.Material, orte: THREE.Matrix4[]) => {
    const m = new THREE.InstancedMesh(geo, mat, orte.length);
    orte.forEach((o, n) => m.setMatrixAt(n, o));
    m.frustumCulled = false;
    gruppe.add(m);
  };
  const fenster = (dichte: string, breit: string) => `
      vec2 w = abs(vN.y) > 0.9 ? vec2(0.0) : vec2(vP.x * ${cs.toFixed(4)} + vP.z * ${sn.toFixed(4)} + (vP.z * ${cs.toFixed(4)} - vP.x * ${sn.toFixed(4)}), vP.y) / vec2(${breit}, 0.33);
      vec2 f = fract(w); float zelle = zufall(floor(w) + floor(vP.zz * 0.31));
      float rahmen = smoothstep(0.24, 0.3, f.x) * smoothstep(0.76, 0.7, f.x) * smoothstep(0.2, 0.26, f.y) * smoothstep(0.82, 0.76, f.y);
      vec3 warm = mix(vec3(1.0, 0.60, 0.26), vec3(1.0, 0.80, 0.52), zufall(floor(w) + 9.0));
      c += vec3(0.010, 0.022, 0.040) * rahmen;
      c += warm * step(${dichte}, zelle) * rahmen * (0.28 + 0.75 * zufall(floor(w) + 3.0));`;
  viele(
    new THREE.BoxGeometry(1, 1, 1),
    stoff(
      `c = vec3(0.068, 0.094, 0.138) * (0.25 + 0.85 * seite);
      // Strassenlaternen hellen die Fassaden von unten auf
      c += vec3(0.42, 0.25, 0.11) * exp(-vP.y * 2.1) * 0.95;
      ${fenster('0.70', '0.30')} ${schein('vP', '0.55')}`,
      scheint, 0.0075,
    ),
    waende,
  );
  const ziegeldach = stoff(
    `float reihe = 0.86 + 0.14 * sin(vP.y * 95.0);
    c = mix(vec3(0.075, 0.070, 0.092), vec3(0.048, 0.076, 0.120), zufall(floor(vP.xz * 0.5))) * (0.35 + 1.75 * seite) * reihe * (0.75 + 0.5 * wolke(vP.xz * 3.0));
    ${schein('vP', '0.42')}`,
    scheint, 0.0075, {side: THREE.DoubleSide},
  );
  viele(satteldach(), ziegeldach, daecher);
  viele(
    new THREE.BoxGeometry(1, 1, 1),
    stoff(
      `c = vec3(0.055, 0.070, 0.095) * (0.3 + 0.9 * seite);
      float an = step(0.80, zufall(floor(vP.xz * 4.0)));
      float glas = smoothstep(0.30, 0.24, abs(vU.x - 0.5)) * smoothstep(0.30, 0.24, abs(vU.y - 0.5));
      c += vec3(1.0, 0.70, 0.38) * an * glas * step(abs(vN.y), 0.5) * 0.7; ${schein('vP', '0.4')}`,
      scheint, 0.0075,
    ),
    gauben,
  );

  // Strassenlaternen als Lichtpunkte
  const punkte = new THREE.BufferGeometry();
  punkte.setAttribute('position', new THREE.Float32BufferAttribute(strasse, 3));
  gruppe.add(
    new THREE.Points(
      punkte,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float h; varying float d; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; h = fract(position.x * 12.9 + position.z * 3.7); d = exp(p.z * 0.006); gl_PointSize = clamp(620.0 / -p.z, 2.6, 30.0); }',
        fragmentShader: 'varying float h; varying float d; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float k = max(0.0, 1.0 - r); gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.34), vec3(0.85, 0.9, 1.0), step(0.78, h)) * (0.35 + 0.65 * h), (k * k * 0.75 + smoothstep(0.35, 0.0, r) * 0.6) * d); }',
      }),
    ),
  );

  gruppe.add(frauenkirche(scheint, (punkt) => schein(punkt, '0.5')));

  // Weitere Tuerme der Altstadt, klein und dunkel
  const dunkel = stoff('c = vec3(0.030, 0.050, 0.080) * (0.4 + 0.9 * seite);', {}, 0.0065);
  const steh = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, dunkel);
    m.position.set(x, y, z);
    gruppe.add(m);
  };
  // Alter Peter: Turm mit Laterne und Spitze
  steh(new THREE.BoxGeometry(1.15, 6.4, 1.15), 10.5, 3.2, -27);
  steh(new THREE.CylinderGeometry(0.42, 0.52, 1.3, 8), 10.5, 7, -27);
  steh(new THREE.ConeGeometry(0.42, 1.6, 8), 10.5, 8.4, -27);
  // Neues Rathaus: schlanker gotischer Turm
  steh(new THREE.BoxGeometry(1.0, 5.8, 1.0), 6.1, 2.9, -15);
  steh(new THREE.CylinderGeometry(0.36, 0.5, 1.4, 8), 6.1, 6.4, -15);
  steh(new THREE.ConeGeometry(0.34, 1.7, 8), 6.1, 7.9, -15);
  for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) steh(new THREE.ConeGeometry(0.1, 0.8, 6), 6.1 + dx, 6.2, -15 + dz);
  // Kuppelkirche weiter links
  steh(new THREE.CylinderGeometry(1.1, 1.15, 4.4, 20), -13, 2.2, -31);
  steh(new THREE.SphereGeometry(1.1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), -13, 4.4, -31);
  for (const s of [-1.9, 1.9]) {
    steh(new THREE.BoxGeometry(0.8, 5.6, 0.8), -13 + s, 2.8, -30);
    steh(new THREE.SphereGeometry(0.46, 16, 12), -13 + s, 5.85, -30);
  }
  hof(0x4f8fd0, 30, 0, 6.5, -14, 0.3, gruppe);
  hof(0xffb066, 20, 1, 1.5, -10, 0.14, gruppe);
  return {gruppe, lichter, kraft};
};

/** Zwei Tuerme mit welschen Hauben, dahinter das hohe Satteldach des Langhauses. Hoehe 98,5 m. */
const frauenkirche = (uniforms: Record<string, THREE.IUniform>, schein: (punkt: string) => string) => {
  const kirche = new THREE.Group();
  // dunkler Backstein: nur eine kuehle Kante trennt die Silhouette vom Himmel
  const kante = 'float rand = pow(1.0 - abs(normalize(vN).z), 3.0);';
  const stein = stoff(
    `${kante} c = vec3(0.015, 0.024, 0.041) * (0.35 + 1.1 * seite) * (0.85 + 0.3 * wolke(vP.xy * 4.0)) + vec3(0.07, 0.14, 0.22) * rand * 0.6;
    c += vec3(0.16, 0.11, 0.06) * exp(-(vWelt.y - uOrt.y) * 0.9) * 0.5; ${schein('vWelt - uOrt')}`,
    uniforms, 0.0032,
  );
  const kupfer = stoff(`${kante} c = vec3(0.013, 0.029, 0.046) * (0.35 + 1.5 * seite) + vec3(0.08, 0.17, 0.24) * rand * 0.7; ${schein('vWelt - uOrt')}`, uniforms, 0.0032);
  const nische = stoff('c = vec3(0.010, 0.015, 0.026);', {}, 0.0032);
  const dazu = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, eltern: THREE.Object3D = kirche) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    eltern.add(m);
    return m;
  };
  const bogenfenster = (b: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-b, 0).lineTo(b, 0).lineTo(b, h - b * 1.4).quadraticCurveTo(b * 0.9, h - b * 0.4, 0, h).quadraticCurveTo(-b * 0.9, h - b * 0.4, -b, h - b * 1.4).closePath();
    return new THREE.ShapeGeometry(s, 8);
  };
  for (const s of [-1, 1]) {
    const turm = new THREE.Group();
    turm.position.x = s * 1.42;
    kirche.add(turm);
    dazu(new THREE.BoxGeometry(1.3, 6.1, 1.3), stein, 0, 3.05, 0, turm);
    for (const y of [1.55, 2.75, 3.9, 5.0, 6.08]) dazu(new THREE.BoxGeometry(1.38, 0.09, 1.38), stein, 0, y, 0, turm);
    for (const e of [-1, 1]) for (const f of [-1, 1]) dazu(new THREE.BoxGeometry(0.16, 6.1, 0.16), stein, e * 0.62, 3.05, f * 0.62, turm);
    // achteckiges Glockengeschoss
    const okta = (r1: number, r2: number, h: number, y: number) => {
      const m = dazu(new THREE.CylinderGeometry(r1, r2, h, 8), stein, 0, y, 0, turm);
      m.rotation.y = Math.PI / 8;
      return m;
    };
    okta(0.64, 0.67, 1.85, 7.0);
    okta(0.71, 0.71, 0.09, 7.0);
    okta(0.72, 0.68, 0.14, 7.95);
    for (const [y, h] of [[1.75, 0.8], [2.95, 0.8], [4.1, 0.75], [5.15, 0.8]]) for (const x of [-0.24, 0.24]) dazu(bogenfenster(0.09, h), nische, x, y, 0.655, turm);
    for (const y of [6.25, 7.12]) dazu(bogenfenster(0.13, 0.68), nische, 0, y, 0.63, turm);
    // Haube: breit ausladend, oben eingezogen, mit Kugel
    const profil = [[0, 0.6], [0.06, 0.7], [0.2, 0.745], [0.42, 0.75], [0.66, 0.69], [0.88, 0.56], [1.06, 0.4], [1.2, 0.26], [1.32, 0.17], [1.42, 0.13], [1.5, 0.15], [1.56, 0.165], [1.62, 0.14], [1.67, 0.05], [1.88, 0.02], [1.9, 0]];
    const kurve = new THREE.CatmullRomCurve3(profil.map(([y, r]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
    dazu(new THREE.LatheGeometry(kurve.getPoints(70).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 40), kupfer, 0, 8.0, 0, turm);
  }
  // Westfassade zwischen den Tuermen, Langhaus und Chor nach hinten
  dazu(new THREE.BoxGeometry(1.7, 4.4, 1.0), stein, 0, 2.2, -0.05);
  dazu(bogenfenster(0.34, 2.0), nische, 0, 1.6, 0.46);
  dazu(new THREE.BoxGeometry(3.7, 3.5, 9), stein, 0, 1.75, -5);
  const dach = dazu(satteldach(), stein, 0, 3.5, -4.9);
  dach.rotation.y = Math.PI / 2;
  dach.scale.set(9, 2.6, 3.7);
  dazu(new THREE.CylinderGeometry(1.85, 1.85, 3.5, 10), stein, 0, 1.75, -9.4);
  dazu(new THREE.ConeGeometry(1.95, 2.5, 10), stein, 0, 4.7, -9.4);
  return kirche;
};

const RAUSCH = (i: number, n: number) => Math.abs((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1);

/**
 * Das kleine himmelblaue Licht aus der Spuele: heller Kern, vier Zacken, Lichthof und ein Schweif entlang der Bahn.
 * `bahn` muss fuer jede Zeit einen Ort liefern, `mass` ist die Groesse in Metern der jeweiligen Szene.
 */
/** Lichthof ohne sichtbaren Rand: faellt wie eine Glocke bis auf null ab */
let glut: THREE.DataTexture | null = null;
const glutTextur = () => {
  if (glut) return glut;
  const n = 128;
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2));
      const v = Math.exp(-r * r * 7) * (1 - r * r) ** 2;
      d.set([255, 255, 255, Math.round(255 * v)], (y * n + x) * 4);
    }
  }
  glut = new THREE.DataTexture(d, n, n);
  glut.magFilter = THREE.LinearFilter;
  glut.minFilter = THREE.LinearFilter;
  glut.needsUpdate = true;
  return glut;
};

export class Lichtlein {
  readonly gruppe = new THREE.Group();
  private spur: Funken;
  private staub: Funken;
  private kern: THREE.Sprite;
  private halo: THREE.Sprite;
  private weit: THREE.Sprite;
  private stern: THREE.Sprite;

  constructor(hof: Hof, private mass: number, private bahn: (t: number) => THREE.Vector3, private dauer = 1.1, private streu = 1) {
    this.spur = new Funken(420, 0x37a8ff);
    this.staub = new Funken(150, 0x8fd6ff);
    this.weit = hof(0x2b8fe8, 1, 0, 0, 0, 0, this.gruppe);
    this.halo = hof(HIMMELBLAU, 1, 0, 0, 0, 0, this.gruppe);
    this.kern = hof(0xffffff, 1, 0, 0, 0, 0, this.gruppe);
    for (const s of [this.weit, this.halo, this.kern]) s.material.map = glutTextur();
    this.stern = new THREE.Sprite(new THREE.SpriteMaterial({map: sternTextur(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false}));
    this.gruppe.add(this.stern, this.spur.punkte, this.staub.punkte);
  }

  /** `staerke` 0..1, `ab` = Beginn der Bahn (davor kein Schweif), `schweif` 0..1, `gross` = Groesse zur Zeit t */
  setze(t: number, staerke: number, ab = 0, schweif = 1, gross: (t: number) => number = () => 1) {
    const ort = this.bahn(t);
    const m = this.mass * gross(t);
    const flimmer = 1 + 0.05 * Math.sin(t * 11) + 0.03 * Math.sin(t * 23 + 1);
    const teile: [THREE.Sprite, number, number][] = [[this.weit, 19, 0.5], [this.halo, 7.5, 0.8], [this.kern, 2.1, 1], [this.stern, 5.2, 0.95]];
    for (const [s, g, o] of teile) {
      s.position.copy(ort);
      s.scale.setScalar(Math.max(1e-4, m * g * flimmer));
      s.material.opacity = o * staerke;
    }
    this.spur.setze((i, v) => {
      const alter = ((i + 0.5) / this.spur.anzahl) * this.dauer;
      const u = t - alter;
      if (u < ab) return [0, 0];
      v.copy(this.bahn(u));
      const p = alter / this.dauer;
      return [this.mass * gross(u) * (0.72 * (1 - p) ** 1.4 + 0.15), staerke * schweif * (0.4 * (1 - p) ** 1.7 + 0.13 * (1 - p) ** 0.6)];
    });
    this.staub.setze((i, v) => {
      // jeder Funke loest sich an einer festen Stelle der Bahn und sinkt langsam
      const takt = (this.dauer * 1.5) / this.staub.anzahl;
      const nr = Math.floor(t / takt) - i;
      const u = (nr + RAUSCH(nr, 0)) * takt;
      const alter = (t - u) / (this.dauer * (0.7 + 0.8 * RAUSCH(nr, 1)));
      if (u < ab || alter < 0 || alter > 1) return [0, 0];
      const g = this.mass * gross(u);
      v.copy(this.bahn(u));
      const w = RAUSCH(nr, 2) * 6.283;
      const h = RAUSCH(nr, 3) * 2 - 1;
      const weit = g * this.streu * (0.12 + 1.15 * alter * RAUSCH(nr, 4));
      v.x += Math.cos(w) * Math.sqrt(1 - h * h) * weit;
      v.y += h * weit - g * this.streu * 0.8 * alter * alter;
      v.z += Math.sin(w) * Math.sqrt(1 - h * h) * weit;
      return [g * (0.05 + 0.11 * RAUSCH(nr, 5) ** 2), staerke * schweif * (1 - alter) ** 1.2 * (0.6 + 0.4 * Math.sin(t * 19 + nr * 2.1))];
    });
  }
}
