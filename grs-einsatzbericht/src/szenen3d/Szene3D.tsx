import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {AKZENT_RESERVE, SCHRIFT} from '../config';
import '../schrift';
import {ladeLogo} from './schriftzug';
import {VERSCHLUSS} from './werkstatt';
import {SZENEN} from './szenen';
import type {Buehne} from './werkstatt';


const halton = (i: number, basis: number) => {
  let [f, r] = [1, 0];
  for (let n = i; n > 0; n = Math.floor(n / basis)) r += (f /= basis) * (n % basis);
  return r;
};

const VERTEX = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Jede Probe: Belichtung und Filmkurve. Vor dem Mitteln, damit helle Kanten sauber geglaettet werden. */
const PROBE = `
  uniform sampler2D bild; uniform float belichtung; uniform float gewicht; varying vec2 u;
  vec3 aces(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
  void main() {
    vec3 c = texture2D(bild, u).rgb * belichtung / 0.6;
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = aces(c);
    c = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0) * gewicht, 1.0);
  }`;
const AUSGABE = `
  uniform sampler2D bild; varying vec2 u;
  void main() {
    vec3 c = texture2D(bild, u).rgb;
    gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
  }`;

class Filmkamera {
  private renderer: THREE.WebGLRenderer;
  private roh: THREE.WebGLRenderTarget;
  private summe: THREE.WebGLRenderTarget;
  private flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private leinwand = new THREE.Scene();
  private frontal = new THREE.OrthographicCamera();
  private probe: THREE.ShaderMaterial;
  private ausgabe: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement, private b: number, private h: number) {
    this.renderer = new THREE.WebGLRenderer({canvas, preserveDrawingBuffer: true});
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(b, h, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.autoClear = false;
    const art = {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter};
    this.roh = new THREE.WebGLRenderTarget(b, h, art);
    this.summe = new THREE.WebGLRenderTarget(b, h, {...art, depthBuffer: false});
    const shader = (fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader,
        uniforms: {bild: {value: null}, belichtung: {value: 1}, gewicht: {value: 1}},
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        ...extra,
      });
    this.probe = shader(PROBE, {blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true});
    this.ausgabe = shader(AUSGABE);
    this.flaeche.frustumCulled = false;
    this.leinwand.add(this.flaeche);
  }

  /** Weiche Umgebungsspiegelung, damit Edelstahl und Lack nicht tot wirken */
  richteEin({scene, umgebung = 0.22, umwelt}: Buehne) {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmrem.fromScene(umwelt ?? new RoomEnvironment(), umwelt ? 0.012 : 0.04).texture;
    scene.environmentIntensity = umgebung;
    pmrem.dispose();
  }

  /** Mehrere Proben waehrend der Verschlusszeit, jede um einen Bruchteil eines Pixels versetzt. */
  belichte({scene, kamera, bewege, belichtung = 0.78}: Buehne, t: number, fps: number, proben: number) {
    const {renderer: r} = this;
    r.setRenderTarget(this.summe);
    r.setClearColor(0x000000, 0);
    r.clear();
    for (let i = 0; i < proben; i++) {
      bewege(Math.max(0, t + ((i + 0.5) / proben - 0.5) * (VERSCHLUSS / fps)));
      kamera.aspect = this.b / this.h;
      kamera.setViewOffset(this.b, this.h, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, this.b, this.h);
      kamera.updateProjectionMatrix();
      r.setRenderTarget(this.roh);
      r.clear();
      r.render(scene, kamera);
      this.probe.uniforms.bild.value = this.roh.texture;
      this.probe.uniforms.belichtung.value = belichtung;
      this.probe.uniforms.gewicht.value = 1 / proben;
      this.flaeche.material = this.probe;
      r.setRenderTarget(this.summe);
      r.render(this.leinwand, this.frontal);
    }
    this.ausgabe.uniforms.bild.value = this.summe.texture;
    this.flaeche.material = this.ausgabe;
    r.setRenderTarget(null);
    r.render(this.leinwand, this.frontal);
  }
}

/** `logo` = Aufdruck auf Muetze, Shirt und Wagen, relativ zum public-Ordner */
export type Szene3DProps = {name: string; akzent?: string; proben: number; logo?: string};

/** Eine animierte 3D-Szene. `npm run szenen` rendert daraus die Clips in input/ki. */
export const Szene3D: React.FC<Szene3DProps> = ({name, akzent = AKZENT_RESERVE, proben, logo = 'medien/logo.png'}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bereit, setBereit] = useState<{film: Filmkamera; buehne: Buehne} | null>(null);
  const [warten] = useState(() => delayRender('3D-Szene aufbauen'));

  useEffect(() => {
    // Der Schriftzug wird auf Texturen gemalt, also muss die Schrift vorher da sein
    Promise.all([ladeLogo(staticFile(logo)), document.fonts.load(`600 40px ${SCHRIFT}`)]).then(() => {
      const film = new Filmkamera(canvas.current!, width, height);
      const buehne = SZENEN[name](akzent);
      film.richteEin(buehne);
      setBereit({film, buehne});
    }).catch(cancelRender);
  }, [name, akzent, logo, width, height]);

  const male = useCallback(() => bereit?.film.belichte(bereit.buehne, frame / fps, fps, proben), [bereit, frame, fps, proben]);
  useLayoutEffect(() => {
    if (!bereit) return;
    male();
    continueRender(warten);
  }, [bereit, male, warten]);

  return <canvas ref={canvas} width={width} height={height} style={{width: '100%', height: '100%', display: 'block'}} />;
};
