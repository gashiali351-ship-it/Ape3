import * as THREE from 'three';
import {klemme, VERSCHLUSS} from './werkstatt';

/**
 * Muenchen bei Nacht, Blick von Norden: vorn der Olympiapark mit Turm, Zeltdach und See,
 * links dahinter die Frauenkirche, am Horizont die Alpen. Massstab 1:10.
 * Alles hier leuchtet selbst und reagiert nicht auf die Lampen im Zimmer.
 */
/** Ergibt nach der Filmkurve das Himmelblau #5EC8F2 */
export const HIMMELBLAU = 0x48b8ff;
const DUNST = 0x0c1d33;
export const TURM_HOEHE = 29.128;

const RAUSCHEN = `
  float zufall(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(zufall(i), zufall(i + vec2(1, 0)), f.x), mix(zufall(i + vec2(0, 1)), zufall(i + vec2(1, 1)), f.x), f.y); }
  float wolke(vec2 p) { return 0.5 * rausch(p) + 0.25 * rausch(p * 2.03 + 7.1) + 0.125 * rausch(p * 4.1 + 3.7) + 0.0625 * rausch(p * 8.3); }`;

const VERTEX = `
  varying vec3 vN; varying vec3 vP; varying vec3 vWelt; varying float vTiefe; varying vec2 vU;
  void main() {
    vec4 p = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
    #endif
    vN = normalize(normalMatrix * n); vP = p.xyz; vWelt = (modelMatrix * p).xyz; vU = uv;
    vec4 a = viewMatrix * vec4(vWelt, 1.0); vTiefe = -a.z;
    gl_Position = projectionMatrix * a;
  }`;

/** Selbstleuchtendes Material mit Luftperspektive. `farbe` berechnet die Grundfarbe aus vP, vU, vN. */
export const stoff = (farbe: string, uniforms: Record<string, THREE.IUniform> = {}, dunst = 0.0052, extra: THREE.ShaderMaterialParameters = {}) =>
  new THREE.ShaderMaterial({
    uniforms: {uDunst: {value: new THREE.Color(DUNST)}, ...uniforms},
    vertexShader: VERTEX,
    fragmentShader: `
      uniform vec3 uDunst; varying vec3 vN; varying vec3 vP; varying vec3 vWelt; varying float vTiefe; varying vec2 vU;
      ${Object.entries(uniforms).map(([n, u]) => `uniform ${u.value instanceof THREE.Color || u.value instanceof THREE.Vector3 ? 'vec3' : 'float'} ${n};`).join('\n')}
      ${RAUSCHEN}
      void main() {
        float seite = 0.3 + 0.7 * clamp(dot(normalize(vN), normalize(vec3(-0.55, 0.25, 0.75))), 0.0, 1.0);
        vec3 c = vec3(0.0); float deckt = 1.0;
        ${farbe}
        gl_FragColor = vec4(mix(c, uDunst, (1.0 - exp(-vTiefe * ${dunst.toFixed(5)})) * deckt), deckt);
      }`,
    ...extra,
  });

/** Himmel: Lichtglocke am Horizont, oben fast schwarz, wenige Sterne */
export const nachthimmel = (glocke = 1) =>
  new THREE.Mesh(
    new THREE.SphereGeometry(330, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; ${RAUSCHEN}
        void main() { vec3 r = normalize(p); float h = max(r.y, 0.0);
          vec3 c = mix(vec3(0.010, 0.030, 0.066), vec3(0.0012, 0.003, 0.008), smoothstep(0.0, 0.42, h));
          c += vec3(0.012, 0.034, 0.062) * ${glocke.toFixed(2)} * exp(-h * 13.0) * (1.0 + 0.7 * exp(-pow((r.x + 0.18) * 3.0, 2.0)));
          c += vec3(0.010, 0.020, 0.034) * smoothstep(0.42, 0.75, wolke(vec2(r.x * 3.0, h * 13.0) + 3.0)) * exp(-h * 5.0);
          vec2 z = vec2(atan(r.x, -r.z), asin(h)) * 95.0; vec2 f = fract(z) - 0.5;
          float s = zufall(floor(z)); c += vec3(0.5, 0.65, 0.85) * step(0.976, s) * exp(-dot(f, f) * 260.0) * (s - 0.97) * 40.0 * smoothstep(0.1, 0.3, h);
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );

/** Alpenkette am Horizont, hinten hell, vorn dunkel */
export const alpen = () =>
  ([[-300, 9.5, 'vec3(0.035, 0.075, 0.135)', 1.3], [-262, 5.2, 'vec3(0.012, 0.030, 0.058)', 4.1]] as const).map(([z, hoch, grund, versatz]) => {
    const n = 220;
    const geo = new THREE.PlaneGeometry(520, 1, n, 1);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const hoehe = (x: number) => {
      let [h, a, f] = [0, 1, 0.021];
      for (let o = 0; o < 6; o++) (h += a * Math.abs(Math.sin(x * f + versatz * (o + 1) * 1.7)) ** 1.2), (a *= 0.52), (f *= 2.07);
      return h * hoch;
    };
    for (let i = 0; i <= n; i++) {
      p.setY(i, 1 + hoehe(p.getX(i)));
      p.setY(i + n + 1, -4);
    }
    const m = new THREE.Mesh(geo, stoff(`c = ${grund} * (0.7 + 0.5 * wolke(vP.xy * 0.55)) * smoothstep(-3.0, 9.0, vP.y);`, {}, 0.0016));
    m.position.z = z;
    return m;
  });

export type Olympia = {
  gruppe: THREE.Group;
  /** Wie weit der Turm himmelblau leuchtet: 0 = gar nicht, 1 = bis zur Spitze */
  glut: THREE.IUniform<number>;
  zeit: THREE.IUniform<number>;
  /** Glanzstern an der Spitze, 0..1 */
  stern: (s: number) => void;
};

/** Drehkoerper aus [Hoehe, Radius] in echten Metern */
const drehe = (profil: [number, number][], teile = 48) => new THREE.LatheGeometry(profil.map(([y, r]) => new THREE.Vector2(r / 10, y / 10)), teile);

const turm = (glut: THREE.IUniform<number>) => {
  const g = new THREE.Group();
  const an = `
    float front = uGlut * 30.5;
    float blau = uGlut > 0.0 ? smoothstep(front + 0.05, front - 1.3, vP.y) : 0.0;
    float kante = uGlut > 0.0 && uGlut < 1.0 ? exp(-abs(vP.y - front + 0.4) * 2.2) : 0.0;`;
  const uniforms = {uGlut: glut, uBlau: {value: new THREE.Color(HIMMELBLAU)}};
  // Beton: vorher kuehl angestrahlt, unten heller. Danach leuchtet er selbst.
  const beton = stoff(
    `${an}
    float fluter = 0.10 + 0.30 * exp(-vP.y / 5.0) + 0.16 * smoothstep(13.0, 17.0, vP.y);
    c = vec3(0.50, 0.62, 0.76) * fluter * seite;
    c = mix(c, uBlau * (0.6 + 0.8 * seite), blau) + uBlau * kante * 1.6;`,
    uniforms, 0.0022,
  );
  const glas = stoff(
    `${an}
    float fach = smoothstep(0.08, 0.2, abs(fract(vU.x * 44.0) - 0.5) * 2.0);
    float hell = 0.55 + 0.45 * zufall(vec2(floor(vU.x * 44.0), floor(vP.y * 2.0)));
    c = vec3(0.62, 0.80, 1.0) * mix(0.18, 0.95 * hell, fach);
    c = mix(c, mix(uBlau, vec3(1.0), 0.45) * (0.7 + 1.0 * fach), blau) + uBlau * kante * 2.0;`,
    uniforms, 0.0022,
  );
  const teil = (profil: [number, number][], m: THREE.Material) => g.add(new THREE.Mesh(drehe(profil), m));

  // Schaft: 16,5 m am Fuss, 8,6 m auf 145 m Hoehe
  const schaft: [number, number][] = [];
  for (let y = 0; y <= 145; y += 5) schaft.push([y, 4.3 + 3.95 * (1 - y / 145) ** 1.7]);
  teil([...schaft, [171, 4.2], [196, 3.7], [222, 3.1], [240, 2.5], [248, 2.3], [248.1, 0]], beton);
  // Unterer Korb ("Postkorb"): 21,1 m breit, vier Geschosse zwischen 147,25 und 167,7 m
  teil([[142.5, 4.3], [147.2, 9.2], [147.25, 10.55], [148.6, 10.55]], beton);
  for (let i = 0; i < 4; i++) {
    const y = 147.25 + i * 5.11;
    teil([[y + 1.35, 9.7], [y + 3.9, 9.7]], glas);
    teil([[y + 3.9, 9.7], [y + 3.9, 10.55], [y + 6.4, 10.55], [y + 6.4, 9.7]], beton);
  }
  teil([[169.1, 10.4], [169.2, 5], [170.5, 4.2]], beton);
  // Aussichtskorb: 28,3 m breit, Restaurant auf 181 m, darueber die Plattformen
  teil([[171.5, 4.2], [173.5, 7.2], [178.2, 13.1], [178.4, 14.15], [180.4, 14.15], [180.5, 13.4]], beton);
  teil([[180.5, 13.3], [183.6, 13.75]], glas);
  teil([[183.6, 13.75], [183.7, 14.15], [185.2, 14.15], [185.3, 12.2]], beton);
  teil([[185.3, 12.1], [187.9, 12.1]], glas);
  teil([[187.9, 12.1], [188, 12.9], [189.4, 12.9], [189.5, 10.2], [192.2, 10.2], [192.6, 9.4], [192.8, 4]], beton);
  // drei offene Antennenplattformen, 3,6 m Ausladung, 7,9 m Abstand
  for (let i = 0; i < 3; i++) {
    const y = 199 + i * 7.9;
    teil([[y, 3.5], [y + 0.5, 7.2], [y + 2.1, 7.2], [y + 2.2, 3.5]], beton);
  }
  // Antennentraeger
  const mast = stoff(
    `${an}
    float band = step(0.5, fract(vP.y / 1.15));
    c = mix(vec3(0.10, 0.14, 0.20), vec3(0.42, 0.52, 0.63), band) * (0.35 + 0.65 * seite);
    c = mix(c, uBlau * (0.6 + 0.8 * seite), blau) + uBlau * kante * 1.6;`,
    uniforms, 0.0022,
  );
  teil([[248, 1.5], [262, 1.4], [262.1, 1], [277, 0.9], [277.1, 0.55], [291.28, 0.35], [291.3, 0]], mast);
  return g;
};

/** Vierzackiger Glanzstern als Textur, gleiche Form wie `Funkeln` im Spuelen-Video */
let sternBild: THREE.Texture | null = null;
export const sternTextur = () => {
  if (sternBild) return sternBild;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const k = c.getContext('2d')!;
  k.shadowColor = 'rgba(255,255,255,0.8)';
  k.shadowBlur = 10;
  k.fillStyle = '#fff';
  // |x|^p + |y|^p = r^p mit kleinem p ergibt vier schlanke Zacken
  for (let i = 0; i < 240; i++) {
    const w = (i / 240) * Math.PI * 2;
    const [x, y] = [Math.cos(w), Math.sin(w)].map((v) => 256 + Math.sign(v) * Math.abs(v) ** 6.5 * 246);
    if (i) k.lineTo(x, y);
    else k.moveTo(x, y);
  }
  k.fill();
  return (sternBild = new THREE.CanvasTexture(c));
};

/** Deterministischer Zufall je Aufbau */
export const wuerfel = (saat: number) => () => (saat = (saat * 16807) % 2147483647) / 2147483647;

export const olympia = (hof: (farbe: THREE.ColorRepresentation, groesse: number, x: number, y: number, z: number, staerke: number, eltern: THREE.Object3D) => THREE.Sprite): Olympia => {
  const gruppe = new THREE.Group();
  const glut = {value: 0};
  const zeit = {value: 0};
  const zufall = wuerfel(4711);
  const dazu = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    gruppe.add(m);
    return m;
  };

  gruppe.add(nachthimmel());
  for (const b of alpen()) gruppe.add(b);

  // Boden mit Strassenlichtern
  dazu(new THREE.PlaneGeometry(700, 420), stoff('c = vec3(0.004, 0.009, 0.017) * (0.6 + 0.8 * wolke(vP.xy * 0.4));'), 0, 0, -120).rotation.x = -Math.PI / 2;

  // Haeuser: ein Netz, Fenster rechnet der Shader
  const anzahl = 1500;
  const haeuser = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    stoff(
      `vec2 w = abs(vN.y) > 0.9 ? vec2(0.0) : vec2(vWelt.x + vWelt.z, vWelt.y) / vec2(0.34, 0.31);
      vec2 f = fract(w); float an = step(0.80, zufall(floor(w) + floor(vWelt.zz * 0.2)));
      float rahmen = step(0.22, f.x) * step(f.x, 0.78) * step(0.25, f.y) * step(f.y, 0.8);
      c = vec3(0.012, 0.024, 0.044) * (0.5 + seite);
      c += mix(vec3(0.42, 0.62, 0.85), vec3(0.75, 0.88, 1.0), zufall(floor(w) + 9.0)) * an * rahmen * (0.14 + 0.5 * zufall(floor(w) + 3.0));`,
    ),
    anzahl,
  );
  const matrix = new THREE.Matrix4();
  let i = 0;
  while (i < anzahl) {
    const z = -58 - zufall() ** 0.8 * 175 + 58 * (zufall() < 0.12 ? 1 : 0);
    const x = (zufall() - 0.5) * (150 + Math.abs(z) * 0.9);
    // der Park bleibt frei: rund um den Turm und in der Sichtachse davor
    if (Math.hypot(x * 0.8, (z + 8) * 0.75) < 27 || (z > -30 && Math.abs(x) < 30)) continue;
    const [b, h, t] = [1.6 + zufall() * 3.4, 1.3 + zufall() ** 2 * 2.2, 1.2 + zufall() * 1.6];
    matrix.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), zufall() < 0.5 ? 0.18 : 0.18 + Math.PI / 2), new THREE.Vector3(b, h, t));
    haeuser.setMatrixAt(i++, matrix);
  }
  gruppe.add(haeuser);

  // Lichtpunkte: Strassen, Wege im Park
  const lichter: number[] = [];
  for (let n = 0; n < 1500; n++) {
    const z = -20 - zufall() * 215;
    const x = (zufall() - 0.5) * (130 + Math.abs(z));
    if (Math.hypot(x, z + 4) < 30 && n % 4) continue;
    lichter.push(x, 0.25 + zufall() * 0.5, z);
  }
  // zwei Ausfallstrassen, die auf die Stadt zulaufen
  for (const [x0, x1] of [[-16, -52], [22, 14]]) for (let n = 0; n < 90; n++) lichter.push(x0 + ((x1 - x0) * n) / 90 + (n % 2) * 0.7, 0.4, -14 - n * 2.2);
  const punkte = new THREE.BufferGeometry();
  punkte.setAttribute('position', new THREE.Float32BufferAttribute(lichter, 3));
  gruppe.add(
    new THREE.Points(
      punkte,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float h; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; h = fract(position.x * 12.9 + position.z * 3.7); gl_PointSize = clamp(420.0 / -p.z, 2.2, 10.0); }',
        fragmentShader: 'varying float h; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.55, 0.76, 1.0) * (0.25 + 0.75 * h), max(0.0, 1.0 - d) * 0.75); }',
      }),
    ),
  );

  // Frauenkirche: zwei Tuerme mit Hauben, schwach angestrahlt
  const ziegel = stoff('c = vec3(0.26, 0.34, 0.44) * seite * (0.35 + 0.5 * exp(-vP.y * 0.22));', {}, 0.0028);
  const haube = stoff('c = vec3(0.16, 0.30, 0.36) * seite;', {}, 0.0028);
  for (const s of [-1, 1]) {
    dazu(new THREE.CylinderGeometry(0.62, 0.68, 7.4, 8), ziegel, -39 + s * 1.35, 3.7, -150);
    const h = dazu(new THREE.SphereGeometry(0.78, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), haube, -39 + s * 1.35, 7.75, -150);
    h.scale.y = 1.15;
    dazu(new THREE.ConeGeometry(0.1, 0.9, 8), haube, -39 + s * 1.35, 8.95, -150);
  }
  dazu(new THREE.CylinderGeometry(1.9, 1.9, 8, 3), ziegel, -39, 2.9, -154.5).rotation.set(Math.PI / 2, 0, 0);

  // Olympiasee: der Turm spiegelt sich als langer Lichtstreifen
  const see = dazu(
    new THREE.CircleGeometry(1, 60),
    stoff(
      `float d = length(vU - 0.5) * 2.0; deckt = smoothstep(1.0, 0.93, d);
      float w = wolke(vec2(vWelt.x * 1.1, vWelt.z * 5.0 + uZeit * 0.5));
      float streif = exp(-pow((vP.x * 17.0 - 1.2 + (w - 0.45) * 2.6) / 1.0, 2.0));
      c = vec3(0.006, 0.016, 0.032) + mix(vec3(0.20, 0.28, 0.38), uBlau * 1.5, smoothstep(0.05, 0.9, uGlut)) * streif * (0.25 + w);
      c += vec3(0.10, 0.16, 0.24) * smoothstep(0.62, 0.8, w) * 0.4;`,
      {uZeit: zeit, uGlut: glut, uBlau: {value: new THREE.Color(HIMMELBLAU)}}, 0.004, {transparent: true},
    ),
    -1.2, 0.04, 10.5,
  );
  see.rotation.x = -Math.PI / 2;
  see.scale.set(17, 6.2, 1);

  // Zeltdach des Olympiastadions und der Hallen: Spitzen an schraegen Masten
  const zelt = stoff(
    `vec2 netz = abs(fract(vec2(vU.x * 26.0, vU.y * 11.0)) - 0.5) * 2.0;
    float linie = max(smoothstep(0.86, 1.0, netz.x), smoothstep(0.84, 1.0, netz.y));
    c = vec3(0.16, 0.27, 0.40) * (0.35 + 0.9 * seite) * (0.4 + 0.8 * vU.y) + vec3(0.20, 0.32, 0.45) * linie * 0.5; deckt = 0.9;`,
    {}, 0.004, {side: THREE.DoubleSide, transparent: true},
  );
  const stahl = stoff('c = vec3(0.30, 0.42, 0.55) * seite;', {}, 0.004);
  for (const [x, z, r, h] of [[8.5, 0, 4.6, 3.9], [13.8, -3.5, 5.6, 5], [20, -5.5, 6.2, 5.8], [26.5, -5, 6, 5.4], [-7.5, -2.5, 4, 3], [-12.5, -4, 4.6, 3.6], [32.5, -3, 5, 4.4]] as const) {
    const profil: THREE.Vector2[] = [];
    for (let n = 0; n <= 16; n++) {
      const p = n / 16;
      profil.push(new THREE.Vector2(r * (1 - p) ** 1.9 + 0.05, 0.5 + h * (0.18 * Math.sin(p * Math.PI) + p ** 1.5)));
    }
    const geo = new THREE.LatheGeometry(profil, 40);
    // Zeltbahnen: der Rand schwingt zwischen den Abspannungen nach oben
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let n = 0; n < p.count; n++) {
      const [px, py, pz] = [p.getX(n), p.getY(n), p.getZ(n)];
      const aussen = Math.hypot(px, pz) / r;
      p.setY(n, py + 0.75 * aussen ** 2 * Math.abs(Math.sin(Math.atan2(pz, px) * 2.5 + x)));
    }
    geo.computeVertexNormals();
    dazu(geo, zelt, x, 0, z);
    const m = dazu(new THREE.CylinderGeometry(0.05, 0.13, h * 1.5, 10), stahl, x + 0.35, h * 0.72, z);
    m.rotation.z = -0.1;
    hof(0x7fb2e0, r * 1.5, x, 0.9, z + 0.5, 0.1, gruppe);
  }

  // Baeume als dunkle Kuppen
  const baeume = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), stoff('c = vec3(0.004, 0.009, 0.015) * (0.3 + 1.3 * seite) * (0.5 + wolke(vP.xy * 3.0 + vP.z));'), 760);
  for (let n = 0; n < 760; n++) {
    const w = zufall() * Math.PI * 2;
    const r = 9 + zufall() ** 0.7 * 30;
    let [x, z] = [Math.cos(w) * r * 1.35, Math.sin(w) * r * 0.8 + 2];
    if (((x + 1.2) / 18.5) ** 2 + ((z - 10.5) / 7.4) ** 2 < 1) z += 16;
    // Sicht auf Turmfuss und See bleibt frei
    if (Math.abs(x) < 7 && z > 3) x += Math.sign(x || 1) * 9;
    const s = 0.28 + zufall() * 0.42;
    baeume.setMatrixAt(n, matrix.compose(new THREE.Vector3(x, s * 0.6, z), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.9 + zufall() * 0.5), s)));
  }
  gruppe.add(baeume);

  const t = turm(glut);
  gruppe.add(t);

  // Lichthoefe am Turm: vorher zart, beim Aufleuchten wandern sie mit nach oben
  const hoefe = [2, 5.5, 9, 12.5, 15.8, 18.3, 21.5, 25, 28.4].map((y, n) => ({y, blau: hof(HIMMELBLAU, n === 5 ? 17 : n === 4 ? 13 : 9, 0, y, 0.3, 0, gruppe)}));
  const korb = hof(0x9cc4ec, 8, 0, 18.2, 1.6, 0.2, gruppe);
  hof(0x8fb6de, 7, 0, 1.4, 1.2, 0.2, gruppe);

  const sprite = (groesse: number, drehung = 0) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map: sternTextur(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, rotation: drehung}));
    s.position.set(0, TURM_HOEHE, 0);
    s.userData.groesse = groesse;
    gruppe.add(s);
    return s;
  };
  const [gross, klein] = [sprite(13.5), sprite(4.2, Math.PI / 4)];
  const kern = hof(0xffffff, 2.6, 0, TURM_HOEHE, 0, 0, gruppe);
  const schimmer = hof(HIMMELBLAU, 15, 0, TURM_HOEHE, 0, 0, gruppe);
  const stern = (s: number) => {
    for (const x of [gross, klein]) {
      x.material.opacity = Math.min(1, s * 1.6);
      x.scale.setScalar(Math.max(0.001, x.userData.groesse * s));
    }
    kern.material.opacity = s;
    schimmer.material.opacity = 0.5 * s;
  };
  stern(0);

  // Lichthoefe und Sockelhelligkeit folgen der Glut automatisch vor jedem Bild
  t.children[0].onBeforeRender = () => {
    for (const h of hoefe) h.blau.material.opacity = 0.34 * klemme((glut.value * 30.5 - h.y) / 2.5);
    korb.material.opacity = 0.2 * (1 - klemme((glut.value * 30.5 - 16) / 3));
  };
  return {gruppe, glut, zeit, stern};
};

/** Nebelbank: grosse Flaeche mit ziehendem Rauschen */
export const nebel = (b: number, h: number, staerke: number, farbe: THREE.ColorRepresentation, zeit: THREE.IUniform<number>, dichte = 3) =>
  new THREE.Mesh(
    new THREE.PlaneGeometry(b, h),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {uZeit: zeit, uFarbe: {value: new THREE.Color(farbe)}, uStark: {value: staerke}, uForm: {value: new THREE.Vector2((dichte * b) / h, dichte)}},
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uZeit; uniform float uStark; uniform vec3 uFarbe; uniform vec2 uForm; varying vec2 u; ${RAUSCHEN}
        void main() { float w = wolke(u * uForm + vec2(uZeit * 0.12, uZeit * 0.02)); w = smoothstep(0.3, 0.75, w);
          float rand = smoothstep(0.0, 0.3, u.x) * smoothstep(1.0, 0.7, u.x) * smoothstep(0.0, 0.35, u.y) * smoothstep(1.0, 0.45, u.y);
          gl_FragColor = vec4(uFarbe, w * rand * uStark); }`,
    }),
  );

/**
 * Lichtstrahlen durchs Fenster: viele duenne Schichten hintereinander, jede ein Stueck weiter in Lichtrichtung.
 * `sprossen` = senkrechte Schattenlinien in Prozent der Breite.
 */
export const strahlen = (b: number, h: number, richtung: [number, number, number], laenge: number, staerke: number, sprossen: number[], zeit: THREE.IUniform<number>, farbe: THREE.ColorRepresentation = 0x5a9be6) => {
  const g = new THREE.Group();
  const lagen = 34;
  const weg = new THREE.Vector3(...richtung).normalize();
  const geo = new THREE.PlaneGeometry(b, h);
  const dunkel = sprossen.map((s) => `m *= smoothstep(0.0, 0.022 + 0.05 * uTief, abs(u.x - ${s.toFixed(4)}) - 0.008);`).join(' ');
  for (let i = 0; i < lagen; i++) {
    const tief = (i + 0.5) / lagen;
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: {uZeit: zeit, uTief: {value: tief}, uFarbe: {value: new THREE.Color(farbe)}, uStark: {value: (staerke / lagen) * (1 - tief) ** 1.4}},
        vertexShader: 'varying vec2 u; varying vec3 w; void main() { u = uv; vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `uniform float uZeit; uniform float uTief; uniform float uStark; uniform vec3 uFarbe; varying vec2 u; varying vec3 w; ${RAUSCHEN}
          void main() { float e = 0.02 + 0.09 * uTief;
            float m = smoothstep(0.0, e, u.x) * smoothstep(1.0, 1.0 - e, u.x) * smoothstep(0.0, e, u.y) * smoothstep(1.0, 1.0 - e, u.y);
            ${dunkel}
            // u bleibt entlang des Lichts gleich: daraus werden einzelne Strahlen
            float bahn = 0.25 + 1.9 * smoothstep(0.38, 0.78, rausch(vec2(u.x * 13.0, u.y * 1.3 + 4.0)));
            float staub = 0.45 + 1.1 * wolke(w.xy * 1.7 + vec2(uZeit * 0.09 + w.z * 1.3, -uZeit * 0.05));
            gl_FragColor = vec4(uFarbe, m * bahn * staub * uStark); }`,
      }),
    );
    m.position.copy(weg).multiplyScalar(tief * laenge);
    g.add(m);
  }
  return g;
};

/** Abstand zweier Belichtungen bei 30 Bildern und 5 Proben, siehe Szene3D */
const SPUR = VERSCHLUSS / 30 / 5;

/** Leuchtende Partikel. `setze` bekommt je Bild Ort, Groesse (Meter) und Helligkeit jedes Punkts. */
export class Funken {
  readonly punkte: THREE.Points;
  private ort: THREE.BufferAttribute;
  private art: THREE.BufferAttribute;
  /** `spuren` > 1: jede Bahn wird zwischen zwei Belichtungen durchgezogen, siehe `ziehe` */
  constructor(readonly anzahl: number, farbe: THREE.ColorRepresentation = 0x2ea6ff, readonly spuren = 1) {
    const geo = new THREE.BufferGeometry();
    this.ort = new THREE.BufferAttribute(new Float32Array(anzahl * spuren * 3), 3);
    this.art = new THREE.BufferAttribute(new Float32Array(anzahl * spuren * 2), 2);
    geo.setAttribute('position', this.ort);
    geo.setAttribute('art', this.art);
    this.punkte = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {uFarbe: {value: new THREE.Color(farbe)}},
        // Groesse in Metern -> Pixel bei 1920 Bildhoehe, nie kleiner als sichtbar
        vertexShader: `attribute vec2 art; varying float h; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
          float px = art.x * projectionMatrix[1][1] * 960.0 / max(0.05, -p.z); gl_PointSize = clamp(px, 3.0, 90.0); h = art.y * min(1.0, px / 3.0) * smoothstep(0.05, 0.3, -p.z); }`,
        fragmentShader: `uniform vec3 uFarbe; varying float h; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
          float kern = smoothstep(0.45, 0.0, d); gl_FragColor = vec4(mix(uFarbe, vec3(1.0), kern * 0.06), (0.7 * kern + 0.22 * (1.0 - d) * (1.0 - d)) * h); }`,
      }),
    );
    this.punkte.frustumCulled = false;
  }
  setze(f: (i: number, ort: THREE.Vector3) => [groesse: number, hell: number]) {
    const v = new THREE.Vector3();
    for (let i = 0; i < this.anzahl; i++) {
      const [g, h] = f(i, v);
      this.ort.setXYZ(i, v.x, v.y, v.z);
      this.art.setXY(i, h > 0 ? g : 0, h);
    }
    this.ort.needsUpdate = this.art.needsUpdate = true;
  }
  /**
   * Schnelle Funken bei bewegter Kamera: Einzelne Belichtungen ergaeben Perlenketten statt Lichtspuren.
   * Jeder Funke steht deshalb `spuren` mal im Bild, an Zwischenzeiten und so, wie die Kamera ihn dann gesehen haette.
   */
  ziehe(t: number, kamera: THREE.Camera, stelle: (t: number) => void, f: (t: number, i: number, ort: THREE.Vector3) => [groesse: number, hell: number]) {
    const lage = (u: number) => {
      stelle(u);
      kamera.updateMatrixWorld(true);
      return kamera.matrixWorld.clone();
    };
    const jetzt = lage(t);
    const v = new THREE.Vector3();
    for (let k = 0; k < this.spuren; k++) {
      const u = t + ((k + 0.5) / this.spuren - 0.5) * SPUR;
      const um = jetzt.clone().multiply(lage(u).invert());
      for (let i = 0; i < this.anzahl; i++) {
        const [g, h] = f(u, i, v);
        v.applyMatrix4(um);
        this.ort.setXYZ(k * this.anzahl + i, v.x, v.y, v.z);
        this.art.setXY(k * this.anzahl + i, h > 0 ? g : 0, h / this.spuren);
      }
    }
    stelle(t);
    this.ort.needsUpdate = this.art.needsUpdate = true;
  }
}

/**
 * Glaenzender Boden: rendert vor jedem Bild die gespiegelte Sicht und legt sie auf das normale Material.
 * `glanz` = Staerke der Spiegelung bei flachem Blick, `streuung` = wie verwischt sie ist.
 */
export const spiegelboden = (b: number, t: number, farbe: THREE.ColorRepresentation, glanz: number, streuung: number) => {
  const ziel = new THREE.WebGLRenderTarget(720, 1280, {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const lage = new THREE.Matrix4();
  const material = new THREE.MeshStandardMaterial({color: farbe, roughness: 0.42, metalness: 0.05});
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {uSpiegel: {value: ziel.texture}, uLage: {value: lage}});
    s.vertexShader = `uniform mat4 uLage; varying vec4 vSpiegel; varying vec3 vOrt;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvSpiegel = uLage * vec4(position, 1.0); vOrt = (modelMatrix * vec4(position, 1.0)).xyz;',
    );
    s.fragmentShader = `uniform sampler2D uSpiegel; varying vec4 vSpiegel; varying vec3 vOrt;\n${RAUSCHEN}\n${s.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      vec2 sp = vSpiegel.xy / vSpiegel.w;
      float flach = 1.0 - abs(dot(normalize(cameraPosition - vOrt), vec3(0.0, 1.0, 0.0)));
      float weit = ${streuung.toFixed(4)} * (0.5 + 0.9 * wolke(vOrt.xz * 3.0));
      vec3 bild = vec3(0.0);
      // senkrecht staerker verwischt als quer, wie auf feuchtem Boden
      for (int i = -3; i <= 3; i++) { float k = float(i) / 3.0; bild += texture2D(uSpiegel, sp + vec2(0.18 * weit * sin(k * 9.0), weit * k)).rgb * (1.0 - 0.6 * abs(k)); }
      float diele = smoothstep(0.0, 0.006, abs(fract(vOrt.x / 0.22) - 0.5) * 0.22 - 0.0015);
      totalEmissiveRadiance += min(bild / 5.0, vec3(3.0)) * ${glanz.toFixed(3)} * mix(0.18, 1.0, pow(flach, 2.2)) * mix(0.55, 1.0, diele);
      diffuseColor.rgb *= mix(0.35, 1.0, diele) * (0.82 + 0.3 * wolke(vec2(vOrt.x * 5.0, vOrt.z * 0.7)));`,
    );
  };
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(b, t), material);
  flaeche.rotation.x = -Math.PI / 2;
  flaeche.receiveShadow = true;

  const kamera = new THREE.PerspectiveCamera();
  const [ort, auge, normal, blick, zielpunkt, drehung] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
  flaeche.onBeforeRender = (r, scene, von) => {
    ort.setFromMatrixPosition(flaeche.matrixWorld);
    auge.setFromMatrixPosition(von.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(drehung.extractRotation(flaeche.matrixWorld));
    blick.subVectors(ort, auge);
    if (blick.dot(normal) > 0) return;
    blick.reflect(normal).negate().add(ort);
    drehung.extractRotation(von.matrixWorld);
    zielpunkt.set(0, 0, -1).applyMatrix4(drehung).add(auge);
    zielpunkt.subVectors(ort, zielpunkt).reflect(normal).negate().add(ort);
    kamera.position.copy(blick);
    kamera.up.set(0, 1, 0).applyMatrix4(drehung).reflect(normal);
    kamera.lookAt(zielpunkt);
    kamera.updateMatrixWorld();
    kamera.projectionMatrix.copy((von as THREE.PerspectiveCamera).projectionMatrix);
    lage.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(kamera.projectionMatrix).multiply(kamera.matrixWorldInverse).multiply(flaeche.matrixWorld);
    // Alles unter dem Boden abschneiden (schraege Nahebene)
    const e = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, ort).applyMatrix4(kamera.matrixWorldInverse);
    const schnitt = new THREE.Vector4(e.normal.x, e.normal.y, e.normal.z, e.constant);
    const p = kamera.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(schnitt.x) + p[8]) / p[0], (Math.sign(schnitt.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    schnitt.multiplyScalar(2 / schnitt.dot(q));
    [p[2], p[6], p[10], p[14]] = [schnitt.x, schnitt.y, schnitt.z + 1, schnitt.w];
    const [altesZiel, schatten] = [r.getRenderTarget(), r.shadowMap.autoUpdate];
    flaeche.visible = false;
    r.shadowMap.autoUpdate = false;
    r.setRenderTarget(ziel);
    r.clear();
    r.render(scene, kamera);
    r.shadowMap.autoUpdate = schatten;
    r.setRenderTarget(altesZiel);
    flaeche.visible = true;
  };
  return flaeche;
};
