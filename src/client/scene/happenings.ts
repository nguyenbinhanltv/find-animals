// What the day brings, for the eye: saucer, fox, water, wind, darkness, and the marks left by three o'clock.
// Everything is a function of the event and the clock, so every screen shows the same thing at the same moment.
// Solid things wear the paint of the farm and share its one shader. Whatever flies is dabbed through fx.ts and costs no extra draw.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { buried } from '../../shared/body.ts';
import { BEAT, blow, EXPOSE, foxPose, FOX_V, GUST_FROM, SPRAY, STROKES, UFO_DROP, UFO_LIFT, UFO_OVER, UFO_REACH, ufoPose, type Hap, type HapKind } from '../../shared/happenings.ts';
import { getMap, rotX, rotZ, type MapObject } from '../../shared/map.ts';
import { clamp, dist, lerp, Rng, smooth, TAU, yawTo } from '../../shared/math.ts';
import { SPEC, type Species } from '../../shared/species.ts';
import { skinnedMeshes } from '../assets.ts';
import type { Quality } from '../contracts.ts';
import { Rig } from '../rig.ts';
import type { RenderAnimal } from '../timeline.ts';
import type { FarmView } from './farm.ts';
import { Carver } from './farm-kit.ts';
import { AIR, GUESTS } from './farm-props.ts';
import { lin, S, type Fx } from './fx.ts';
import { PAINT, paintMaterial, setWind } from './paint.ts';
import { SUN_DIR } from './sky.ts';

export interface HapFrame {
  h: Hap | null;
  /** The tick being drawn, fractional. */
  tick: number; dt: number; time: number;
  camera: THREE.PerspectiveCamera;
  /** The Farmer's torch, needed only while it is dark. */
  torch: { x: number; y: number; z: number; yaw: number; pitch: number } | null;
  /** 0 = day, 1 = pitch dark. */
  dark: number;
  animals: readonly RenderAnimal[];
  /** Who was a blur at three o'clock, for a few seconds; null = nobody is shown. */
  smears: readonly number[] | null;
  /** Who wears the red ribbon; 0 = nobody. */
  bow: number;
  /** These are the Farmer's own eyes. */
  farmer: boolean;
}

type Rgb = readonly [number, number, number];
/** Places are the same in every yard, and nobody looks at those behind the hurdles. */
const places = (k: MapObject['kind']): MapObject[] => getMap(2).objects.filter((o) => o.kind === k);
const SEC = 20;
/** Four random numbers for everything that flies, the same on every screen. */
const LUCK = ((): Float32Array => { const r = new Rng(1503); return Float32Array.from({ length: 1400 * 4 }, () => r.next()); })();
const frac = (v: number): number => v - Math.floor(v);
const into = (v: number, l: number): number => v - Math.floor(v / l + 0.5) * l;

// ------------------------------------------------------------------ on the ground
/** What can lie on the grass: wet earth, the foot of the beam, a shadow, the meeting place, soot. */
const WET = 0, SPOT = 1, SHADE = 2, MEET = 3, SOOT = 4;
const STAIN_VERT = /* glsl */`
attribute vec4 iAt;    // x, z, radius, kind
attribute vec4 iLook;  // opacity, two numbers of its own, seed
varying vec2 vU; varying vec2 vW; varying vec4 vLook; varying float vR; varying float vKind;
void main() {
  vR = iAt.z; vKind = iAt.w; vLook = iLook; vU = position.xz * ( vR * 1.1 + 0.1 ); vW = iAt.xy + vU;
  vec4 mv = viewMatrix * vec4( vW.x, 0.022, vW.y, 1.0 );
  gl_Position = projectionMatrix * mv;
  // Light lies on top of the grass, water and shadow between the blades.
  float lift = vKind == 1.0 || vKind == 3.0 ? 0.32 : 0.05;
  vec4 near = projectionMatrix * vec4( mv.xyz * ( 1.0 - min( 0.4, lift / length( mv.xyz ) ) ), 1.0 );
  gl_Position.z = near.z / near.w * gl_Position.w;
}`;
const STAIN_FRAG = /* glsl */`
uniform sampler2D uBrush;
varying vec2 vU; varying vec2 vW; varying vec4 vLook; varying float vR; varying float vKind;
void main() {
  float d = length( vU ), px = fwidth( d ), a = 0.0, add = 0.0;
  vec4 b = texture2D( uBrush, vW * 0.23 + vLook.w ), g = texture2D( uBrush, vW * 0.71 );
  vec3 c = vec3( 0.0 );
  if ( vKind < 0.5 ) {
    // Comes as spots, grows together, and goes the way it came.
    float wet = vLook.x, edge = vR * ( 0.9 + ( b.b - 0.5 ) * 0.34 + ( g.r - 0.5 ) * 0.14 );
    float cover = smoothstep( 1.02 - wet * 1.1, 1.3 - wet * 1.1, b.b * 0.6 + g.b * 0.4 + 0.25 * ( 1.0 - d / vR ) + 0.2 );
    a = smoothstep( edge, edge - 0.5, d ) * cover * ( 0.4 + 0.3 * ( b.r - 0.5 ) );
    c = vec3( 0.07, 0.065, 0.03 );
    // What does not sink in looks at the sky.
    float pool = smoothstep( 0.63, 0.7, b.b + ( g.a - 0.5 ) * 0.1 ) * smoothstep( vR * 0.85, vR * 0.5, d ) * smoothstep( 0.55, 0.95, wet );
    c = mix( c, vec3( 0.42, 0.56, 0.53 ), pool ); a = max( a, pool * 0.5 );
  } else if ( vKind < 1.5 ) {
    float t = vLook.y, r = vR, rag = ( texture2D( uBrush, vec2( atan( vU.y, vU.x ) * 0.6366 + t * 0.03, d * 0.2 ) ).r - 0.5 );
    float line = 1.0 - smoothstep( 0.05 + px * 0.5, 0.15 + px, abs( d - r + rag * 0.16 ) );
    // Rings that run inwards, so that nobody can say there was no warning.
    float run = fract( d * 0.62 + t * 1.15 ), wave = smoothstep( 0.5, 0.95, run ) * smoothstep( 1.0, 0.95, run ) * smoothstep( r, r * 0.8, d ) * smoothstep( 0.1, 0.5, d );
    float fill = smoothstep( r + 0.05, r - 0.1, d ) * ( 0.3 + 0.14 * rag + 0.16 * smoothstep( r, 0.0, d ) );
    a = ( line * 0.95 + wave * 0.34 + fill ) * vLook.x; add = 0.55; c = mix( vec3( 0.86, 0.95, 0.5 ), vec3( 1.0, 0.98, 0.78 ), line );
  } else if ( vKind < 2.5 ) {
    a = smoothstep( vR, vR * mix( 0.2, 0.75, vLook.y ), d + ( g.r - 0.5 ) * 0.2 ) * vLook.x; c = vec3( 0.075, 0.06, 0.05 );
  } else if ( vKind < 3.5 ) {
    // Bunting round the meeting place, as for a market day.
    float n = 36.0, turn = ( atan( vU.y, vU.x ) / 6.2831853 + vLook.y * 0.008 ) * n, f = fract( turn ), w = 0.13 + px * 0.6, rag = ( g.r - 0.5 ) * 0.07;
    float band = 1.0 - smoothstep( w, w + 0.05 + px, abs( d - vR * 0.985 + rag ) ), gap = smoothstep( 0.0, 0.08, 0.42 - abs( f - 0.5 ) );
    c = mix( vec3( 0.72, 0.1, 0.055 ), vec3( 0.97, 0.9, 0.7 ), step( 1.0, mod( floor( turn ), 2.0 ) ) );
    a = band * gap * 0.92 * vLook.x;
    float in0 = smoothstep( vR, vR * 0.2, d ); add = ( 1.0 - band ) * 0.6; c = mix( vec3( 1.0, 0.78, 0.42 ), c, band ); a = max( a, step( d, vR ) * ( 1.0 - in0 ) * 0.17 * vLook.x );
  } else {
    a = smoothstep( vR, vR * 0.3, d + ( b.b - 0.5 ) * vR * 0.9 + ( g.r - 0.5 ) * vR * 0.3 ) * vLook.x * 0.7; c = vec3( 0.03, 0.025, 0.02 );
  }
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1.0 - add ) );
}`;
const STAINS = 10;
class Stains {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly at = new THREE.InstancedBufferAttribute(new Float32Array(STAINS * 4), 4);
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(STAINS * 4), 4);
  private n = 0;
  constructor() {
    const quad = new THREE.PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2);
    this.geo.index = quad.index; this.geo.setAttribute('position', quad.attributes.position);
    this.geo.setAttribute('iAt', this.at.setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('iLook', this.look.setUsage(THREE.DynamicDrawUsage)); this.geo.instanceCount = 1;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uBrush: PAINT.uBrush }, vertexShader: STAIN_VERT, fragmentShader: STAIN_FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.name = 'stains'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.matrixAutoUpdate = false;
  }
  put(kind: number, x: number, z: number, r: number, alpha: number, a = 0, b = 0): void {
    if (this.n >= STAINS || alpha < 0.004) return;
    this.at.setXYZW(this.n, x, z, r, kind); this.look.setXYZW(this.n++, alpha, a, b, frac(x * 0.37 + z * 0.61));
  }
  end(): void {
    this.mesh.visible = this.n > 0;
    if (this.n) { this.geo.instanceCount = this.n; this.at.needsUpdate = this.look.needsUpdate = true; }
    this.n = 0;
  }
  dispose(): void { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ------------------------------------------------------------------ light
const CONE_VERT = /* glsl */`
uniform vec4 uTop;   // xyz of the funnel, its radius
uniform float uWide;
varying vec3 vP; varying vec3 vN; varying float vK; varying float vA;
void main() {
  float k = 0.5 - position.y, r = mix( uTop.w, uWide, k );
  vK = k; vA = uv.x;
  vec3 w = vec3( uTop.x + position.x * r, mix( uTop.y, 0.02, k ), uTop.z + position.z * r );
  vP = w - cameraPosition; vN = vec3( position.x, ( uWide - uTop.w ) / max( 0.1, uTop.y ), position.z );
  gl_Position = projectionMatrix * viewMatrix * vec4( w, 1.0 );
}`;
const CONE_FRAG = /* glsl */`
uniform sampler2D uBrush; uniform float uOn; uniform float uT;
varying vec3 vP; varying vec3 vN; varying float vK; varying float vA;
void main() {
  // No edge to speak of: thin where the eye only brushes past it.
  float far = length( vP ), face = abs( dot( normalize( vN ), vP / far ) );
  // The light goes down, what is painted on it goes up.
  float s = texture2D( uBrush, vec2( vA * 3.0 + vK * 0.12, vK * 0.3 + uT * 0.16 ) ).g, s2 = texture2D( uBrush, vec2( vA * 5.0 - uT * 0.02, vK * 0.07 + uT * 0.05 ) ).g;
  float a = ( 0.2 + 0.5 * smoothstep( 0.44, 0.66, s ) * 0.6 + 0.5 * smoothstep( 0.46, 0.62, s2 ) * 0.5 ) * pow( face, 1.25 );
  a *= mix( 1.0, 0.42, vK ) * smoothstep( 0.0, 0.03, vK ) * smoothstep( 0.35, 1.6, far ) * smoothstep( vK - 0.06, vK, uOn * 1.06 ) * min( 1.0, uOn * 1.5 );
  vec3 c = mix( vec3( 1.0, 0.98, 0.76 ), vec3( 0.82, 0.95, 0.5 ), smoothstep( 0.0, 0.7, vK ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * 0.45 );
}`;
const veil = (o: THREE.ShaderMaterialParameters): THREE.ShaderMaterial => new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...o });

// ------------------------------------------------------------------ shapes
/** Any number of meshes as one, in the space of `root`. `skip`: not that one. */
function bake(root: THREE.Object3D, pick: (o: THREE.Mesh) => boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !pick(mesh)) return;
    const { position: P, normal: N, color: K } = mesh.geometry.attributes, from = pos.length / 3, ix = mesh.geometry.index;
    nm.getNormalMatrix(m.multiplyMatrices(inv, mesh.matrixWorld));
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyNormalMatrix(nm); nor.push(v.x, v.y, v.z); col.push(K?.getX(i) ?? 0.5, K?.getY(i) ?? 0.4, K?.getZ(i) ?? 0.25); }
    for (let i = 0, n = ix?.count ?? P.count; i < n; i++) idx.push(from + (ix ? ix.getX(i) : i));
  });
  return shape(pos, nor, col, idx);
}
function shape(pos: ArrayLike<number>, nor: ArrayLike<number>, col: ArrayLike<number>, idx?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (idx) g.setIndex(idx);
  return g;
}

const TIN = '#A9AFA8', TIN_DARK = '#6F7776', RED = '#A8402F', TURQ = '#43A59C', CREAM = '#F0E2C2', YELLOW = '#E8B13A', WOOD = '#B9834C', INK = '#2B211B', GLASS = '#8FC9C0';
/** In case the good one has not been delivered: two pie tins, a cheese cover and a colander. */
function tinSaucer(): THREE.BufferGeometry {
  const k = new Carver(44), lathe = (p: [number, number][], n = 20): THREE.BufferGeometry => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
  k.add(lathe([[0.55, -0.34], [1.3, -0.22], [2.02, -0.04], [2.1, 0.03], [2.02, 0.1]]), TIN_DARK, 0, 0, 0).add(lathe([[2.06, 0.06], [1.45, 0.24], [0.98, 0.42], [0.9, 0.5]]), TIN, 0, 0, 0).add(new THREE.TorusGeometry(2.05, 0.05, 6, 28), TIN_DARK, 0, 0.03, 0, Math.PI / 2)
    .add(new THREE.SphereGeometry(0.84, 16, 7, 0, TAU, 0, Math.PI / 2).scale(1, 0.9, 1), GLASS, 0, 0.48, 0).add(new THREE.TorusGeometry(0.88, 0.07, 6, 20), WOOD, 0, 0.5, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.58, 0.46, 0.24, 14), TIN, 0, -0.44, 0).add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), INK, 0, 1.45, 0).add(new THREE.SphereGeometry(0.09, 8, 6), RED, 0, 1.74, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; k.add(new THREE.BoxGeometry(0.06, 0.03, 0.78).rotateX(0.3), i % 4 ? TIN_DARK : RED, Math.sin(a) * 1.5, 0.25, Math.cos(a) * 1.5, 0, a); }
  LAMPS.forEach(([x, y, z], i) => k.add(new THREE.SphereGeometry(0.11, 8, 6), [TURQ, YELLOW, RED][i % 3], x, y, z));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; k.add(new THREE.CylinderGeometry(0.05, 0.07, 0.55, 6), WOOD, Math.sin(a) * 0.9, -0.55, Math.cos(a) * 0.9, -0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)); }
  return k.done();
}
/** Lamps under the brim. */
const LAMPS: readonly (readonly [number, number, number])[] = Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * TAU; return [Math.sin(a) * 1.68, -0.21, Math.cos(a) * 1.68]; });
function satinBow(): THREE.BufferGeometry {
  const k = new Carver(12), red = '#B8322A';
  for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.06, 9, 7).scale(1.05, 0.85, 0.4), red, s * 0.07, 0.01, 0, 0, 0, s * 0.35).add(new THREE.BoxGeometry(0.035, 0.12, 0.012), red, s * 0.035, -0.075, 0, 0, 0, s * 0.35);
  return k.add(new THREE.SphereGeometry(0.026, 8, 6), '#8E2620', 0, 0, 0.008).done();
}
/** What is left of lunch. */
function burntPot(): THREE.BufferGeometry {
  const k = new Carver(31), iron = '#3A3431', crust = '#4A3020';
  k.add(new THREE.LatheGeometry([[0, 0.03], [0.2, 0.04], [0.31, 0.14], [0.345, 0.27], [0.325, 0.38], [0.36, 0.405], [0.33, 0.415], [0.3, 0.37]].map(([x, y]) => new THREE.Vector2(x, y)), 16), iron, 0, 0, 0)
    .add(new THREE.SphereGeometry(0.305, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.34, 1), crust, 0, 0.33, 0, 0, 0, 0, 0.16).add(new THREE.TorusGeometry(0.07, 0.016, 5, 10), iron, 0.385, 0.33, 0, Math.PI / 2, 0).add(new THREE.TorusGeometry(0.07, 0.016, 5, 10), iron, -0.385, 0.33, 0, Math.PI / 2, 0);
  for (const [a, r, c] of [[0.4, 0.2, '#EADBB6'], [2.2, 0.12, '#D9BE86'], [3.9, 0.22, '#EADBB6'], [5.2, 0.08, '#1F1813'], [1.3, 0.25, '#1F1813'], [4.6, 0.17, '#D9BE86']] as const) k.add(new THREE.OctahedronGeometry(0.045), c, Math.cos(a) * r, 0.415 - r * 0.1, Math.sin(a) * r, a, a * 2, 0);
  // The lid has seen enough.
  k.add(new THREE.SphereGeometry(0.31, 14, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.3, 1), '#4B4440', 0.47, 0.16, 0.34, 0.3, 0, -0.85).add(new THREE.SphereGeometry(0.045, 7, 5), WOOD, 0.545, 0.24, 0.36).add(new THREE.CylinderGeometry(0.014, 0.018, 0.56, 6), WOOD, -0.1, 0.62, 0.05, 0.3, 0, 0.35);
  return k.done();
}
const stick = (): THREE.BufferGeometry => new Carver(6).add(new THREE.CylinderGeometry(0.032, 0.045, 4.1, 7), WOOD, 0, 3.45, 0).add(new THREE.SphereGeometry(0.085, 9, 7), YELLOW, 0, 5.54, 0).done();
/** A fox by somebody who was told about foxes. */
function orangeDog(): THREE.Object3D {
  const k = new Carver(3), o = '#C8682F'; k.add(new THREE.CapsuleGeometry(0.12, 0.42, 5, 10).rotateX(Math.PI / 2), o, 0, 0.36, 0).add(new THREE.ConeGeometry(0.12, 0.3, 8).rotateX(Math.PI / 2), o, 0, 0.5, 0.42).add(new THREE.ConeGeometry(0.11, 0.55, 8).rotateX(-Math.PI / 2), o, 0, 0.38, -0.52).add(new THREE.SphereGeometry(0.1, 8, 6), CREAM, 0, 0.32, 0.22);
  for (const x of [-0.07, 0.07]) { k.add(new THREE.ConeGeometry(0.045, 0.12, 5), INK, x, 0.64, 0.34); for (const z of [-0.2, 0.2]) k.add(new THREE.CylinderGeometry(0.03, 0.025, 0.3, 5), INK, x, 0.15, z); }
  return new THREE.Mesh(k.done(), paintMaterial());
}

/** Grain that gives way: nobody is ever up to the eyes in it, whatever a camera may say about that. */
const RINGS = 8, SECTORS = 24, PEAK = 0.5;
class Heap {
  readonly mesh: THREE.Mesh; readonly grains: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly px = new Float32Array(RINGS * SECTORS + 1); private readonly pz = new Float32Array(RINGS * SECTORS + 1); private readonly full = new Float32Array(RINGS * SECTORS + 1);
  private readonly y = new Float32Array(RINGS * SECTORS + 1);
  private readonly tri: number[] = [];
  constructor() {
    const rng = new Rng(77), col: number[] = [], c = new THREE.Color(), gold = ['#E8B440', '#ECBB4A', '#E3AC3B'];
    for (let i = 1; i < RINGS * SECTORS + 1; i++) {
      const ring = Math.ceil(i / SECTORS), s = (i - 1) % SECTORS, k = ring / RINGS, a = (s + (ring % 2) * 0.5) / SECTORS * TAU + rng.range(-0.05, 0.05), edge = 1.95 + 0.16 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5) + 0.75 * Math.exp(-((Math.abs(a > Math.PI ? a - TAU : a) / 0.55) ** 2)), r = edge * k * rng.range(0.96, 1.03);
      this.px[i] = Math.sin(a) * r; this.pz[i] = Math.cos(a) * r;
      // Highest where it left the cart.
      this.full[i] = ring === RINGS ? -0.03 : PEAK * (1 - k ** 1.7) ** 1.15 + 0.42 * Math.exp(-((this.px[i] / 0.85) ** 2) - ((this.pz[i] - 1.35) / 0.62) ** 2) * Math.min(1, (1 - k) * 4) + rng.range(-0.018, 0.018);
    }
    this.full[0] = PEAK;
    const at = (ring: number, s: number): number => (ring ? (ring - 1) * SECTORS + 1 + ((s + SECTORS) % SECTORS) : 0);
    for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SECTORS; s++) {
      const o = r % 2;
      if (r === 1) this.tri.push(0, at(1, s), at(1, s + 1));
      else if (o) this.tri.push(at(r - 1, s), at(r, s - 1), at(r, s), at(r - 1, s), at(r, s), at(r - 1, s + 1)); else this.tri.push(at(r - 1, s), at(r, s), at(r, s + 1), at(r - 1, s), at(r, s + 1), at(r - 1, s + 1));
    }
    for (let i = 0; i < this.tri.length; i += 3) { c.set(rng.pick(gold)).multiplyScalar(rng.range(0.97, 1.04)); for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b); }
    this.geo = shape(new Float32Array(this.tri.length * 3), new Float32Array(this.tri.length * 3), col);
    for (const k of ['position', 'normal']) (this.geo.attributes[k] as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(this.geo, paintMaterial({ scale: 2.4 })); this.mesh.name = 'grain'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    const k = new Carver(8);
    for (let i = 0; i < 190; i++) { const a = rng.next() * TAU, r = 1.5 + 1.75 * rng.next() ** 1.4; k.add(new THREE.OctahedronGeometry(rng.range(0.02, 0.042)), rng.pick(gold), Math.sin(a) * r, 0.018, Math.cos(a) * r, rng.next() * 3, rng.next() * 3, 0); }
    // Sacks that did not survive it either.
    for (const [x, z, a] of [[1.5, 1.75, 0.5], [-1.35, 2.15, -0.9]] as const) k.add(new THREE.SphereGeometry(0.27, 11, 8).scale(1, 0.62, 1.5), '#D8C194', x, 0.14, z, 0, a, 0.1, 0.07).add(new THREE.CylinderGeometry(0.17, 0.1, 0.14, 9).rotateX(-Math.PI / 2), '#B89B66', x - Math.sin(a) * 0.42, 0.13, z - Math.cos(a) * 0.42, 0, a).add(new THREE.BoxGeometry(0.36, 0.02, 0.1), RED, x, 0.305, z, 0, a, 0.1);
    this.grains = new THREE.Mesh(k.done(), paintMaterial({ scale: 2.4 })); this.grains.name = 'grains'; this.grains.receiveShadow = true; this.grains.castShadow = true;
  }
  place(x: number, z: number, yaw: number): void { for (const m of [this.mesh, this.grains]) { m.position.set(x, 0, z); m.rotation.y = yaw; } this.y.fill(-0.03); }
  /** `k`: how much of it there is. */
  set(k: number, dt: number, near: readonly RenderAnimal[]): void {
    const { x, z } = this.mesh.position, c = Math.cos(this.mesh.rotation.y), s = Math.sin(this.mesh.rotation.y), Y = this.y, wide = 0.35 + 0.65 * Math.sqrt(k);
    for (let i = 0; i < Y.length; i++) { const top = this.full[i] < 0 ? -0.03 : this.full[i] * k; Y[i] = top < Y[i] ? top : Math.min(top, Y[i] + dt * 0.34 + (k < 0.999 ? dt * 3 : 0)); }
    for (const a of near) {
      const dx = a.x - x, dz = a.z - z, r = SPEC[a.sp].radius * a.size;
      if (dx * dx + dz * dz > 12 || a.y > 0.4) continue;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      for (let i = 0; i < Y.length; i++) { const d = Math.hypot(this.px[i] * wide - lx, this.pz[i] * wide - lz), most = 0.03 + 0.62 * Math.max(0, d - r * 0.9); if (Y[i] > most) Y[i] = most; }
    }
    const P = this.geo.attributes.position as THREE.BufferAttribute, N = this.geo.attributes.normal as THREE.BufferAttribute, p = P.array as Float32Array, n = N.array as Float32Array, T = this.tri;
    for (let i = 0; i < T.length; i += 3) {
      const o = i * 3, a = T[i], b = T[i + 1], e = T[i + 2], ax = this.px[a] * wide, ay = Y[a], az = this.pz[a] * wide, bx = this.px[b] * wide, by = Y[b], bz = this.pz[b] * wide, ex = this.px[e] * wide, ey = Y[e], ez = this.pz[e] * wide;
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = ex - ax, vy = ey - ay, vz = ez - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      p[o] = ax; p[o + 1] = ay; p[o + 2] = az; p[o + 3] = bx; p[o + 4] = by; p[o + 5] = bz; p[o + 6] = ex; p[o + 7] = ey; p[o + 8] = ez;
      for (let j = 0; j < 9; j += 3) { n[o + j] = nx * l; n[o + j + 1] = ny * l; n[o + j + 2] = nz * l; }
    }
    P.needsUpdate = N.needsUpdate = true;
    this.grains.scale.set(0.3 + 0.7 * Math.sqrt(k), 1, 0.3 + 0.7 * Math.sqrt(k));
  }
  dispose(): void { this.geo.dispose(); this.grains.geometry.dispose(); }
}

/** A long pennant with a mind of its own. Both sides are real, so that it is paint like everything else. */
const FLAG = { nx: 12, ny: 4, l: 1.9, h: 0.84 } as const;
class Pennant {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  constructor() {
    const { nx, ny } = FLAG, n = (nx + 1) * (ny + 1), col: number[] = [], idx: number[] = [], red = new THREE.Color('#B5392B'), pale = new THREE.Color(CREAM);
    for (let side = 0; side < 2; side++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const c = j === 2 || i === 0 ? pale : red, k = i === 0 ? 0.8 : 1; col.push(c.r * k, c.g * k, c.b * k); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c, n + a, n + d, n + b, n + a, n + c, n + d); }
    this.geo = shape(new Float32Array(n * 6), new Float32Array(n * 6), col, idx);
    for (const k of ['position', 'normal']) (this.geo.attributes[k] as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(this.geo, paintMaterial({ scale: 1.2 })); this.mesh.name = 'pennant'; this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  wave(t: number): void {
    const { nx, ny, l, h } = FLAG, P = this.geo.attributes.position as THREE.BufferAttribute, N = this.geo.attributes.normal as THREE.BufferAttribute, n = (nx + 1) * (ny + 1);
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, ph = t * 7.2 - u * 7, z = Math.sin(ph) * 0.2 * u + Math.sin(t * 2.3 - u * 3) * 0.16 * u, slope = (-Math.cos(ph) * 1.4 * u) / l, w = 1 / Math.hypot(1, slope), sag = 0.1 * u * u + Math.sin(t * 3.1 - u * 4) * 0.05 * u;
      // Forked at the end.
      for (let j = 0; j <= ny; j++) { const v = j / ny - 0.5, a = j * (nx + 1) + i, x = l * u * (0.78 + 0.44 * Math.abs(v) * u) * 0.97, y = -v * h * (1 - 0.5 * u) - sag; P.setXYZ(a, x, y, z); P.setXYZ(a + n, x, y, z); N.setXYZ(a, slope * w, 0.1, -w); N.setXYZ(a + n, -slope * w, 0.1, w); }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  dispose(): void { this.geo.dispose(); }
}

// ------------------------------------------------------------------ the ribbon
/** Where it sits: how far from neck to head, half width and half depth there, off centre by, and how big the bow is. */
const NECK: readonly (readonly [k: number, rx: number, rs: number, off: number, bow: number])[] = [
  [0.72, 0.088, 0.092, 0, 1.25], [0.64, 0.058, 0.066, -0.012, 1.2], [0.5, 0.268, 0.275, 0.025, 2.3], [0.55, 0.145, 0.16, 0, 1.85], [0.52, 0.062, 0.07, 0.006, 1.45],
  [0.55, 0.222, 0.22, 0.01, 2.2], [0.5, 0.35, 0.385, -0.02, 3.4], [0.5, 0.128, 0.135, -0.025, 1.65], [0.5, 0.135, 0.135, 0, 1.35], [0.4, 0.12, 0.13, 0.01, 1.2],
];
interface Worn { id: number; sp: Species; root: THREE.Object3D; bone: THREE.Object3D | null }

// ------------------------------------------------------------------ three o'clock
const TRAILS = 128, STEPS = 20, STEP = 0.17;
interface Trail { n: number; head: number; body: Rgb; top: Rgb; known: THREE.BufferGeometry | null }

const STRAW = lin('#e6c36c'), STRAW_PALE = lin('#f2dfb6'), DUST = lin('#e2c596'), GRASS = lin('#93ab57'), LEAF: readonly Rgb[] = [lin('#a8642f'), lin('#8f9a4a'), lin('#c98d3a'), lin('#74834a')];
const DROP = lin('#f2f7f2'), DROP_BLUE = lin('#b9d8d6'), MIST = lin('#e9efe6'), BOW5: readonly Rgb[] = [lin('#e0604a'), lin('#eea23f'), lin('#efdb6a'), lin('#7fbf8a'), lin('#6c9fd0')];
const PALE = lin('#fbf3df');
const GLOW: readonly Rgb[] = [lin('#ff8a6a'), lin('#ffd76a'), lin('#8ff0e0')], BEAM = lin('#f4ffb8'), STAR = lin('#fffbe6'), NOTE: readonly Rgb[] = [lin('#2f7c78'), lin('#a8402f'), lin('#5a3a22'), lin('#b97f26')];

export class HapView {
  /** Everything in here stays out of reconstructed pictures. */
  readonly root = new THREE.Group();
  private readonly stains = new Stains();
  private readonly solid = paintMaterial();
  private readonly saucer: THREE.Mesh; private readonly cone: THREE.Mesh; private readonly coneMat: THREE.ShaderMaterial;
  private readonly flash: THREE.Mesh; private readonly flashMat: THREE.ShaderMaterial;
  private readonly fox = new THREE.Group(); private foxRig: Rig | null = null;
  private readonly heap = new Heap(); private readonly cart = new THREE.Group(); private readonly wheels: THREE.Mesh[] = []; private readonly low = new Float32Array(33);
  private readonly pot: THREE.Mesh; private readonly pole: THREE.Mesh; private readonly flag = new Pennant();
  private readonly bow: THREE.Mesh; private readonly lost: THREE.Mesh; private readonly bowShape: THREE.BufferGeometry; private readonly bowFits = new Map<Species, THREE.BufferGeometry>();
  private worn: Worn | null = null; private lostAt = -1; private lostYaw = 0;
  private readonly speakers = places('loudspeaker'); private readonly troughs = places('trough').slice(0, 2);
  /** Everything above that has a body, for hiding and for the first frame. */
  private readonly things: THREE.Object3D[];
  private warm = 2; private was: Hap | null = null; private seen = -1; private much = 1; private low$ = false;
  private readonly soak = { at: [] as number[], from: 0, until: -1 };
  private readonly trails: Trail[] = Array.from({ length: TRAILS }, () => ({ n: 0, head: 0, body: [0.5, 0.4, 0.3], top: [0.5, 0.4, 0.3], known: null }));
  private readonly way = new Float32Array(TRAILS * STEPS * 3); private readonly slots = new Map<number, number>(); private faded = 0;
  private stretch = 1;
  private readonly v = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly ax = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, private readonly farm: FarmView, private readonly fx: Fx, q: Quality) {
    this.root.name = 'happenings';
    const solid = (g: THREE.BufferGeometry, name: string, scale?: number): THREE.Mesh => { const m = new THREE.Mesh(g, scale ? paintMaterial({ scale }) : this.solid); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
    this.saucer = solid(GUESTS.ufo ?? tinSaucer(), 'saucer', 1.1); this.saucer.rotation.order = 'YXZ';
    this.coneMat = veil({ uniforms: { uBrush: PAINT.uBrush, uTop: { value: new THREE.Vector4(0, 1, 0, 1) }, uWide: { value: 1 }, uOn: { value: 0 }, uT: { value: 0 } }, vertexShader: CONE_VERT, fragmentShader: CONE_FRAG });
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 6, true), this.coneMat); this.cone.name = 'beam'; this.cone.frustumCulled = false; this.cone.renderOrder = 7; this.cone.matrixAutoUpdate = false;
    this.flashMat = veil({ uniforms: { uA: { value: 0 } }, depthTest: false, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'uniform float uA; varying vec2 vQ; void main() { float a = uA * ( 1.0 - 0.3 * dot( vQ, vQ ) * 0.5 ); gl_FragColor = vec4( vec3( 1.0, 0.975, 0.9 ) * a, a * 0.8 ); }' });
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.flashMat); this.flash.name = 'exposure'; this.flash.frustumCulled = false; this.flash.renderOrder = 60; this.flash.matrixAutoUpdate = false;

    this.fox.name = 'fox'; this.fox.rotation.order = 'YXZ'; this.fox.add(orangeDog());

    // The farm's own cart, minus the driver, who got off in time.
    const cart = scene.getObjectByName('feed cart');
    if (cart) {
      const isWheel = (o: THREE.Mesh): boolean => o.name.startsWith('wheel');
      const body = bake(cart, (o) => !isWheel(o) && o.name !== 'driver' && o.parent?.name !== 'driver'), P = body.attributes.position;
      this.cart.add(solid(body, 'fallen cart', 1.4));
      for (const w of cart.children) if (isWheel(w as THREE.Mesh)) { const m = solid(bake(w, () => true), 'wheel', 1.4); m.position.copy(w.position); this.wheels.push(m); this.cart.add(m); }
      // How high it has to be held at every angle so as not to sink in.
      for (let i = 0; i < this.low.length; i++) { const a = -(i / (this.low.length - 1)) * 2, c = Math.cos(a), s = Math.sin(a); let y = 9; for (let j = 0; j < P.count; j++) y = Math.min(y, P.getX(j) * s + P.getY(j) * c); for (const x of [-0.64, 0.64]) y = Math.min(y, x * s + 0.34 * c - 0.34 * Math.abs(c)); this.low[i] = -y; }
    }
    this.cart.name = 'overturned'; this.cart.rotation.order = 'YXZ';
    this.pot = solid(burntPot(), 'burnt pot', 2.4); this.pole = solid(stick(), 'flagpole');
    this.bowShape = GUESTS.redBow ?? satinBow();
    this.bow = solid(this.bowShape, 'ribbon', 2.4); this.bow.matrixAutoUpdate = false; this.lost = solid(this.bowShape, 'lost ribbon', 2.4); this.lost.rotation.order = 'YXZ';
    this.things = [this.saucer, this.cone, this.flash, this.fox, this.heap.mesh, this.heap.grains, this.cart, this.pot, this.pole, this.flag.mesh, this.bow, this.lost];
    this.root.add(this.stains.mesh, ...this.things);
    // Under the floor for the very first frame, behind the curtain: shaders and buffers are ready before the first visitor is.
    for (const o of this.things) o.position.y = -30;
    scene.add(this.root);
    this.setQuality(q);
  }
  /** The real one has arrived. */
  welcome(fox: GLTF): void {
    for (const m of skinnedMeshes(fox.scene)) { m.material = this.solid; m.castShadow = true; m.frustumCulled = false; }
    for (const o of [...this.fox.children]) { o.removeFromParent(); (o as THREE.Mesh).geometry?.dispose(); }
    this.fox.add(fox.scene); this.foxRig = new Rig(fox.scene, fox.animations);
  }

  setQuality(q: Quality): void { this.much = q === 'low' ? 0.45 : q === 'medium' ? 0.75 : 1; this.low$ = q === 'low'; }

  update(f: HapFrame): void {
    const { h } = f, t = h ? f.tick - h.t : 0, k: HapKind | '' = h ? h.k : '';
    this.farm.setNight(f.dark, f.torch, f.farmer); this.fx.torch(f.dark > 0 ? f.torch : null, f.farmer);
    if (this.warm) { if (--this.warm) this.fx.dab(0, -30, 0, 0, 0.1, 0.1, S.puff, PALE, 0.01); else this.hide(); return; }
    if (h && h !== this.was) this.begin(h);
    if (h !== this.was) { this.was = h; this.seen = h ? Math.max(-1, t - 2) : -1; }
    this.ufo(k === 'ufo' ? h : null, t, f); this.hunt(k === 'fox' ? h : null, t, f); this.water(k === 'sprinkler' ? h : null, t, f); this.wind(k === 'gust' ? h : null, t, f);
    this.spill(k === 'heap' ? h : null, t, f); this.lunch(k === 'burnt' ? h : null, t); this.tune(k === 'radio' ? h : null, t); this.call(k === 'roll' ? h : null, t, f);
    this.expose(k === 'three' ? h : null, t, f); this.ribbon(f);
    this.stains.end();
    this.seen = t;
  }
  private hide(): void { this.stains.mesh.visible = false; for (const o of this.things) o.visible = false; }
  /** Has that moment just gone by? */
  private due(t: number, at: number): boolean { return this.seen < at && t >= at; }

  private begin(h: Hap): void {
    if (h.k === 'heap') {
      // Beside the road, on the side with more room, mouth towards the grain.
      let yaw = 0, best = Infinity;
      for (const r of getMap(2).routes) for (let i = 0; i + 1 < r.points.length; i++) { const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1], l = dist(ax, az, bx, bz), k = clamp(((h.x - ax) * (bx - ax) + (h.z - az) * (bz - az)) / (l * l), 0, 1), d = dist(h.x, h.z, lerp(ax, bx, k), lerp(az, bz, k)); if (d < best) { best = d; yaw = yawTo(ax, az, bx, bz); } }
      const room = (s: number): number => { const x = h.x + Math.cos(yaw) * s * 3, z = h.z - Math.sin(yaw) * s * 3; return getMap(2).colliders.reduce((n, c) => (c.h > 0.1 ? Math.min(n, dist(c.x, c.z, x, z) - c.br) : n), 9); }, s = room(1) >= room(-1) ? 1 : -1;
      if (s < 0) yaw += Math.PI;
      // From here on the cart is to the left of its own heap, and falls to its right.
      this.cart.position.set(h.x + Math.cos(yaw) * 2.95, 0, h.z - Math.sin(yaw) * 2.95); this.cart.rotation.set(0, yaw + Math.PI, 0);
      this.heap.place(h.x, h.z, yaw + Math.PI / 2);
    }
    if (h.k === 'burnt' && this.troughs.length) { const o = this.troughs[(h.t | 0) % this.troughs.length]; this.pot.position.set(o.x + rotX(1.55, 0.35, o.rot), 0, o.z + rotZ(1.55, 0.35, o.rot)); this.pot.rotation.y = h.t; }
    if (h.k === 'roll') { const s = getMap(2).objects.find((o) => o.kind === 'meetSign' && dist(o.x, o.z, h.x, h.z) < 1), r = s?.rot ?? 0; this.pole.position.set(h.x + rotX(0, -0.11, r), 0, h.z + rotZ(0, -0.11, r)); this.pole.rotation.y = r; }
    if (h.k === 'sprinkler') { this.soak.at = [...h.path]; this.soak.from = h.t; this.soak.until = h.until; }
    if (h.k === 'three') { this.slots.clear(); this.faded = 0; }
  }

  /** Which way something moving like this leans on the screen; `stretch` is how much of its speed can be seen. */
  private lean(c: THREE.Camera, x: number, y: number, z: number): number {
    const e = c.matrixWorld.elements, r = x * e[0] + y * e[1] + z * e[2], u = x * e[4] + y * e[5] + z * e[6];
    this.stretch = Math.sqrt((r * r + u * u) / (x * x + y * y + z * z || 1));
    return Math.atan2(-r, u);
  }

  // ---------------------------------------------------------------- something that is none of our business
  private ufo(h: Hap | null, t: number, f: HapFrame): void {
    this.saucer.visible = this.cone.visible = !!h && t >= 0;
    if (!h || t < 0) return;
    const { fx } = this, end = h.until - h.t, time = t / SEC, a = ufoPose(h, f.tick - 2), p = ufoPose(h, f.tick), b = ufoPose(h, f.tick + 2), on = p.beam;
    // Leans into it, and sits back when it has to stop.
    const vx = (b.x - a.x) * 5, vz = (b.z - a.z) * 5, sx = (b.x + a.x - 2 * p.x) * 100, sz = (b.z + a.z - 2 * p.z) * 100, lx = clamp(vx * 0.016 + sx * 0.016, -0.6, 0.6), lz = clamp(vz * 0.016 + sz * 0.016, -0.6, 0.6), tilt = Math.hypot(lx, lz);
    const near = smooth(t / 10) * (1 - smooth((t - end + 9) / 7)), y = p.y + Math.sin(time * 2.3) * 0.07;
    this.saucer.position.set(p.x, y, p.z); this.saucer.scale.setScalar(Math.max(0.001, near));
    this.ax.set(tilt ? lz / tilt : 1, 0, tilt ? -lx / tilt : 0); this.q.setFromAxisAngle(this.ax, tilt + 0.0001);
    this.saucer.quaternion.setFromAxisAngle(this.ax.set(0, 1, 0), time * 0.75).premultiply(this.q);
    this.ax.set(Math.sin(time * 3.1), 0, Math.cos(time * 2.7)).normalize(); this.saucer.quaternion.premultiply(this.q.setFromAxisAngle(this.ax, 0.035));
    // Far away in the sky it is a star, for a moment.
    const star = Math.max(0, 1 - Math.abs(t - end + 3) / 6, 1 - Math.abs(t - 3) / 5);
    if (star > 0) { const d = dist(p.x, p.z, f.camera.position.x, f.camera.position.z); fx.dab(p.x, p.y, p.z, time * 1.5, d * 0.1 * star, d * 0.1 * star, S.spark + 32, STAR, star, 0.4); fx.dab(p.x, p.y, p.z, 0, d * 0.12 * star, d * 0.12 * star, S.glow + 32, GLOW[1], star * 0.8, 0.4); }
    // Lamps, one after the other.
    this.saucer.updateMatrix();
    for (let i = 0; i < 8; i++) { const [x, ly, z] = LAMPS[i], k = frac(time * 1.25 - i / 8), lit = near * (0.25 + 0.9 * Math.max(0, 1 - k * 2.6)); this.v.set(x, ly - 0.05, z).applyMatrix4(this.saucer.matrix); fx.dab(this.v.x, this.v.y, this.v.z, 0, 0.85, 0.85, S.glow + 32, GLOW[i % 3], lit, 0.4); }

    // Wide while it is looking for somebody, narrow once it has made up its mind.
    const wide = lerp(UFO_REACH, 1.7, smooth((t - UFO_OVER) / (UFO_LIFT - UFO_OVER))), top = y - 0.62;
    this.cone.visible = on > 0.01;
    if (on > 0.01) {
      const u = this.coneMat.uniforms; (u.uTop.value as THREE.Vector4).set(p.x, top, p.z, 0.5); u.uWide.value = wide; u.uOn.value = t > UFO_DROP ? on : smooth(on); u.uT.value = time;
      fx.dab(p.x, top, p.z, 0, 2.6, 2.6, S.glow + 32, BEAM, on * 0.9, 0.4);
      this.stains.put(SPOT, p.x, p.z, wide, on, time);
      // Whatever is not nailed down goes along.
      for (let i = 0, n = Math.round(120 * this.much); i < n; i++) {
        const o = i * 4, a0 = LUCK[o], a1 = LUCK[o + 1], a2 = LUCK[o + 2], a3 = LUCK[o + 3], c = time / (1.5 + a3 * 1.1) + a0, k = frac(c), r = lerp(wide * (0.2 + 0.8 * Math.sqrt(a1)), 0.35, smooth(k * 1.05)), g = a2 * TAU + k * (3.5 + a3 * 3) + Math.floor(c) * 2.4, yy = 0.05 + (top - 0.2) * k ** 1.7, al = on * Math.min(1, k * 7) * Math.min(1, (1 - k) * 5);
        const x = p.x + Math.cos(g) * r, z = p.z + Math.sin(g) * r;
        if (i % 6 === 0) fx.dab(x, yy, z, a2 * 6 + k * 2, 0.7 + 0.5 * k, 0.6 + 0.4 * k, S.haze, STRAW_PALE, al * 0.6); else if (i % 6 === 1) fx.dab(x, yy, z, k * 9 + a0 * 6, 0.13, 0.2, S.blade, GRASS, al); else { const s = 0.17 + a3 * 0.2; fx.dab(x, yy, z, k * (6 + a1 * 8) + a0 * 6, s, s, S.straw, i % 2 ? STRAW : STRAW_PALE, al); }
      }
    }
    // Without shadows from the sun it would hang in the air like a sticker.
    const down = y / SUN_DIR.y;
    if (this.low$) this.stains.put(SHADE, p.x - SUN_DIR.x * down, p.z - SUN_DIR.z * down, 2.1 * near, 0.42 * near, 0.8);
    this.stains.put(SHADE, p.x, p.z, 2.6, 0.3 * (1 - on) * clamp(1.6 - y / 14, 0, 1) * near, 0);
  }

  // ---------------------------------------------------------------- the fox
  private hunt(h: Hap | null, t: number, f: HapFrame): void {
    this.fox.visible = !!h && t >= 0;
    if (!h || t < 0) return;
    const p = h.path, last = p.length - 2, end = h.until - h.t;
    // Its way has corners, the fox has none: a few moments of it, averaged, and it looks where it is going to be.
    let x = 0, z = 0, n = 0, ax = 0, az = 0, bx = 0, bz = 0;
    for (let i = -3; i <= 4; i++) { const q = foxPose(h, clamp(f.tick + i * 1.4, h.t, h.until)); const qx = q?.x ?? p[last], qz = q?.z ?? p[last + 1]; x += qx; z += qz; n++; if (i < 1) { ax += qx; az += qz; } else { bx += qx; bz += qz; } }
    x /= n; z /= n; let dx = bx / 4 - ax / 4, dz = bz / 4 - az / 4;
    const first = yawTo(p[0], p[1], p[2], p[3]), final = yawTo(p[last - 2], p[last - 1], p[last], p[last + 1]);
    let yaw = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : t < 20 ? first : final, y = 0, pitch = 0;
    // In over the fence, and out over it on the other side.
    const come = clamp(t / 11, 0, 1), go = clamp((t - end + 4) / 13, 0, 1);
    if (come < 1) { const back = 2.6 * (1 - come); x -= Math.sin(first) * back; z -= Math.cos(first) * back; yaw = first; y = Math.sin(Math.min(1, come * 1.05 + 0.12) * Math.PI) * 1.15; pitch = -Math.cos(come * Math.PI) * 0.5; }
    if (go > 0) { const on = 3.1 * go; x = p[last] - Math.sin(final) * 0.5 + Math.sin(final) * on; z = p[last + 1] - Math.cos(final) * 0.5 + Math.cos(final) * on; yaw = final; y = Math.sin(go * Math.PI) * 1.25; pitch = -Math.cos(go * Math.PI) * 0.5; }
    const turn = clamp(Math.atan2(Math.sin(yaw - this.fox.rotation.y), Math.cos(yaw - this.fox.rotation.y)) / Math.max(0.004, f.dt) * 0.05, -0.35, 0.35);
    if (this.due(t, 0) || Math.abs(x - this.fox.position.x) > 3) this.fox.rotation.z = 0; else this.fox.rotation.z += (-turn - this.fox.rotation.z) * Math.min(1, f.dt * 9);
    this.fox.position.set(x, y, z); this.fox.rotation.y = yaw; this.fox.rotation.x = pitch;
    dx = Math.sin(yaw); dz = Math.cos(yaw);
    if (this.foxRig) { this.foxRig.loop('Run', FOX_V / 5.4); this.foxRig.update(f.dt, 0.05); }
    if (Math.floor(t / 2.2) !== Math.floor(this.seen / 2.2) && y < 0.1) { this.fx.puff(x - dx * 0.4, 0.04, z - dz * 0.4, 'dust', 2, yaw + Math.PI); if (Math.floor(t / 2.2) % 3 === 0) this.fx.puff(x - dx * 0.3, 0.05, z - dz * 0.3, 'grass', 2, yaw + Math.PI); }
    if (this.due(t, 10) || (this.seen > 0 && this.due(t, end + 7))) this.fx.puff(x, 0.05, z, 'dust', 8);
  }

  // ---------------------------------------------------------------- water
  private water(h: Hap | null, t: number, f: HapFrame): void {
    const { soak, fx } = this, now = f.tick;
    if (now < soak.until + 16 * SEC && now >= soak.from) {
      const wet = smooth((now - soak.from) / 60) * (1 - smooth((now - soak.until - 20) / (14 * SEC)));
      for (let i = 0; i < soak.at.length; i += 2) this.stains.put(WET, soak.at[i], soak.at[i + 1], SPRAY * (0.45 + 0.55 * smooth((now - soak.from) / 30)), wet);
    }
    if (!h || t < 0) return;
    const time = t / SEC, stop = (h.until - h.t - 14) / SEC, c = f.camera, n = Math.round(300 * this.much), mist = Math.round(24 * this.much);
    /** How hard it ran at that moment. */
    const on = (s: number): number => (s < 0 || s > stop ? 0 : smooth(s / 0.9) * smooth((stop - s) / 0.7));
    for (let i = 0; i < h.path.length; i += 2) {
      const x0 = h.path[i], z0 = h.path[i + 1], off = i * 1.3, spin = i === 2 ? -1 : 1, far = dist(x0, z0, c.position.x, c.position.z);
      if (far > 70) continue;
      const fat = 1 + clamp((far - 6) / 16, 0, 2.2), skip = far > 24 ? 2 : 1;
      for (let j = 0; j < n; j += skip) {
        const o = ((j * 7 + i * 331) % 1400) * 4, a0 = LUCK[o], a1 = LUCK[o + 1], a2 = LUCK[o + 2], fly = j % 4 ? 0.95 + 0.07 * a1 : 0.62 + 0.3 * a1, k = frac(time / (fly * 1.16) + a0) * 1.16, age = k * fly, run = on(time - age);
        if (run < 0.03) continue;
        // Three arms that turn. Most of the water goes as far as it can, the rest drips.
        const jet = j % 4 > 0, g = off + spin * 2.1 * (time - age) + (j % 3) * (TAU / 3) + (a2 - 0.5) * (jet ? 0.1 : 0.9), reach = SPRAY * (jet ? 0.84 + 0.16 * a2 : 0.25 + 0.6 * a1) * (0.25 + 0.75 * run), sx = Math.sin(g), sz = Math.cos(g);
        if (k > 1) { const s = (k - 1) / 0.16, w = (0.06 + 0.16 * s) * fat; fx.dab(x0 + sx * reach, 0.05 + 0.04 * s, z0 + sz * reach, a2 * 6, w, w * 0.7, S.puff, DROP, 0.5 * (1 - s)); continue; }
        // From the nozzle up and over, down to the grass.
        const d = reach * k, top = 0.5 + reach * 0.3, y = 0.46 * (1 - k) + 4 * (top - 0.3) * k * (1 - k), vy = -0.46 + 4 * (top - 0.3) * (1 - 2 * k), rot = this.lean(c, sx * reach, vy, sz * reach), w = (0.045 + 0.05 * LUCK[o + 3] + 0.03 * k) * fat, l = lerp(0.62, 0.3, k) * (0.3 + 0.7 * this.stretch) * (1 + (fat - 1) * 0.5);
        fx.dab(x0 + sx * d, y, z0 + sz * d, rot, w, Math.max(w, l), S.jet, j % 3 === 1 ? DROP_BLUE : DROP, 0.95 * Math.min(1, k * 12));
      }
      const now$ = on(time);
      for (let j = 0; j < mist; j++) { const o = j * 4 + i * 40, a0 = LUCK[o], a1 = LUCK[o + 1], k = frac(time / 1.3 + a0), r = SPRAY * (0.3 + 0.62 * a1), g = off + spin * 2.1 * (time - a1 * 0.9 - k * 0.25) + (j % 3) * (TAU / 3) + (LUCK[o + 2] - 0.5) * 0.5, w = 0.7 + 1 * k; fx.dab(x0 + Math.sin(g) * r, 0.3 + 4 * a1 * (1 - a1), z0 + Math.cos(g) * r, a1 * 6, w, w * 0.8, S.haze, MIST, 0.4 * now$ * Math.sin(k * Math.PI)); }
      // With the sun in your back, and only then.
      const sun = smooth((((x0 - c.position.x) * -SUN_DIR.x + (z0 - c.position.z) * -SUN_DIR.z) / (far * 0.83 + 0.01) - 0.1) / 0.7) * now$ * smooth((far - 2) / 3);
      if (sun > 0.02) for (let j = 0; j < 5; j++) { const w = 5.6 - j * 0.28; fx.dab(x0, 0.1 + w / 2, z0, 0, w, w, S.arc + 32, BOW5[j], 0.09 * sun); }
    }
    for (let i = 0; i < h.path.length; i += 2) if (this.due(t, 1)) fx.puff(h.path[i], 0.4, h.path[i + 1], 'steam', 5);
  }

  // ---------------------------------------------------------------- wind
  private wind(h: Hap | null, t: number, f: HapFrame): void {
    // The pinwheel has known all along.
    AIR.heed += ((h ? smooth(t / 24) : 0) - AIR.heed) * Math.min(1, f.dt * (h ? 9 : 0.9));
    if (!h) { if (PAINT.uWind.value.z) setWind(0, 0, 0); AIR.spun += f.dt * 6 * AIR.heed; return; }
    const k = blow(h, f.tick), dx = Math.sin(h.v), dz = Math.cos(h.v), { fx } = this, c = f.camera, e = c.matrixWorld.elements;
    AIR.from = h.v + Math.PI; AIR.spun += f.dt * (5 * smooth(t / 30) + 17 * k);
    setWind(dx, dz, k);
    if (k < 0.01 && t < GUST_FROM) return;
    // How far the air has come since it got up, metres.
    const s = (t - GUST_FROM) / SEC, rest = (h.until - f.tick) / SEC, far = 9.5 * ((s < 1 ? s * s / 2 : s - 0.5) - (rest < 1.5 ? (1.5 - Math.max(0, rest)) ** 2 / 3 : 0)), L = 23;
    // A box of air around whoever is looking, a little ahead of the nose. What leaves it on one side comes back on the other.
    const l = Math.hypot(e[8], e[10]) || 1, cx = c.position.x - e[8] / l * 7, cz = c.position.z - e[10] / l * 7, ca = cx * dx + cz * dz, cb = cx * dz - cz * dx, along = this.lean(c, dx, 0, dz), seen = this.stretch;
    for (let i = 0, n = Math.round(640 * this.much); i < n; i++) {
      const o = i * 4, a0 = LUCK[o], a1 = LUCK[o + 1], a2 = LUCK[o + 2], a3 = LUCK[o + 3], v = 0.65 + 0.6 * a3, w = s * (2 + a2 * 3) + a0 * TAU;
      const a = into(a0 * L + far * v - ca, L), b = into(a1 * L + Math.sin(w * 0.7) * 0.5 - cb, L), rim = Math.min(1, (L / 2 - Math.max(Math.abs(a), Math.abs(b))) / 3) * k, x = cx + dx * a + dz * b, z = cz + dz * a - dx * b, near = dist(x, z, c.position.x, c.position.z), al = rim * smooth((near - 0.8) / 1.2), big = 1 + near * 0.045;
      if (al < 0.01) continue;
      const kind = i % 20;
      if (kind < 9) { const y = 0.06 + a2 * a2 * 2.8 + Math.abs(Math.sin(w)) * (0.2 + a3 * 0.5), q = (0.2 + 0.24 * a3) * big; fx.dab(x, y, z, w * 1.6, q, q, S.straw, i % 3 ? STRAW : STRAW_PALE, al); }
      else if (kind < 13) { const q = (0.15 + 0.13 * a3) * big, flip = Math.abs(Math.sin(w * 1.3)); fx.dab(x, 0.2 + a2 * 2.4 + Math.sin(w) * 0.4, z, w, q * (0.3 + 0.7 * flip), q * 1.3, S.leaf, LEAF[i & 3], al); }
      else if (kind < 16) { const q = 1.6 + 2 * a3; fx.dab(x, 0.12 + a2 * 0.45, z, along + Math.PI / 2, q * (0.9 + 0.9 * seen), q * 0.5, S.haze, DUST, al * 0.4 * smooth((near - 1.5) / 2.5)); }
      else { const q = (2.2 + 3.2 * a3) * (0.12 + 0.88 * seen); fx.dab(x, 0.25 + a2 * 3.4 + Math.sin(w * 0.5) * 0.15, z, along + Math.PI / 2 + Math.sin(w * 0.5) * 0.05, q, (0.1 + 0.12 * a2) * big, S.streak, PALE, al * 0.5); }
    }
  }

  // ---------------------------------------------------------------- the overturned cart
  private spill(h: Hap | null, t: number, f: HapFrame): void {
    const on = !!h && t >= 0;
    this.cart.visible = this.heap.mesh.visible = this.heap.grains.visible = on;
    if (!h || !on) return;
    const { fx, cart } = this, end = h.until - h.t, s = t / SEC, fall = 1.78;
    // Down by the time it is heard, then it thinks about it once more.
    const tip = s < 0.17 ? fall * (0.45 + 0.55 * (s / 0.17) ** 2) : fall - 0.3 * Math.abs(Math.sin(Math.min(1, (s - 0.17) / 0.62) * TAU)) * Math.exp(-4.2 * (s - 0.17)) , i = clamp(tip / 2 * (this.low.length - 1), 0, this.low.length - 1.001), j = Math.floor(i), gone = 1 - smooth((t - end) / 7);
    cart.rotation.z = -tip; cart.position.y = lerp(this.low[j], this.low[j + 1], i - j) - 0.04; cart.scale.setScalar(Math.max(0.001, gone));
    this.wheels.forEach((w, n) => { w.rotation.x = (n ? -3 : 9) * (1 - Math.exp(-0.45 * s)) * 2.4; });
    const k = smooth((s - 0.12) / 0.75) * (1 + 0.12 * Math.sin(clamp((s - 0.12) / 0.9, 0, 1) * Math.PI)) * lerp(0.26, 1, 1 - smooth((t - end * 0.45) / (end * 0.55))) * gone;
    this.heap.set(k, f.dt, f.animals);
    const mx = (cart.position.x * 2 + h.x) / 3, mz = (cart.position.z * 2 + h.z) / 3;
    if (this.due(t, 1)) fx.puff(cart.position.x, 0.3, cart.position.z, 'dust', 8);
    if (this.due(t, 3)) { fx.puff(mx, 0.15, mz, 'dust', 26); fx.puff(h.x, 0.3, h.z, 'dust', 12); fx.puff(mx, 0.5, mz, 'corn', 46, yawTo(cart.position.x, cart.position.z, h.x, h.z)); fx.puff(mx, 0.4, mz, 'hay', 16); }
    if (this.seen > 0 && this.due(t, end + 1)) { fx.puff(cart.position.x, 0.3, cart.position.z, 'dust', 18); fx.puff(cart.position.x, 0.5, cart.position.z, 'hay', 8); }
  }

  // ---------------------------------------------------------------- burnt rice
  private lunch(h: Hap | null, t: number): void {
    const o = this.pot, on = !!h && t >= 0 && t < 11 * SEC;
    o.visible = on;
    if (!h || !on) return;
    const s = t / SEC, k = smooth(s / 0.25) * (1 - smooth((s - 10.4) / 0.5)), hop = s < 0.9 ? Math.abs(Math.sin(s * 7)) * 0.22 * Math.exp(-3 * s) : 0;
    o.scale.setScalar(Math.max(0.001, k)); o.position.y = hop;
    this.stains.put(SOOT, o.position.x, o.position.z, 0.95, k);
    const puffs = (every: number): boolean => Math.floor(t / every) !== Math.floor(this.seen / every);
    if (s < 7.5 && puffs(2.4)) this.fx.puff(o.position.x, 0.45 + hop, o.position.z, 'smoke', s < 1 ? 3 : 1);
    if (this.due(t, 2)) this.fx.puff(o.position.x, 0.5, o.position.z, 'chip', 7);
  }

  // ---------------------------------------------------------------- country radio
  private tune(h: Hap | null, t: number): void {
    if (!h || t < 0) return;
    const end = h.until - h.t;
    for (const o of this.speakers) for (let b = Math.floor(t / BEAT), i = 0; i < 4 && b >= 0; b--, i++) {
      if (b * BEAT > end - 4) continue;
      // Left, right, and on the "one" out of both.
      const s = (t - b * BEAT) / SEC, one = b % 4 === 0;
      for (const side of [-1, 1]) {
        if (!one && side !== (b % 2 ? 1 : -1)) continue;
        const x = o.x + rotX(side * 0.5, 0.52, o.rot), z = o.z + rotZ(side * 0.5, 0.52, o.rot), ox = rotX(side * 0.5, 0.9, o.rot), oz = rotZ(side * 0.5, 0.9, o.rot), a = Math.min(1, s * 12) * (1 - smooth((s - 1.5) / 0.8)), pop = (one ? 0.62 : 0.5) * (1 + 0.5 * Math.exp(-7 * s) * Math.sin(s * 22)) * smooth(s / 0.09), w = Math.sin(s * 3.4 + b) * 0.16, out = 0.25 + s * 0.42;
        this.fx.dab(x + ox * out + w * rotX(1, 0, o.rot), 2.72 + 0.1 + s * 0.66, z + oz * out + w * rotZ(1, 0, o.rot), Math.sin(s * 3.4 + b) * 0.3, pop, pop, b % 3 === 1 ? S.notes : S.note, NOTE[(b + (side > 0 ? 1 : 0)) & 3], a);
        if (s < 0.45) this.fx.dab(x, 2.72, z, 0, 0.35 + s * 2.1, 0.35 + s * 2.1, S.ring, STRAW_PALE, 0.6 * (1 - s / 0.45));
      }
    }
  }

  // ---------------------------------------------------------------- roll call
  private call(h: Hap | null, t: number, f: HapFrame): void {
    const on = !!h && t >= 0, fl = this.flag.mesh;
    this.pole.visible = fl.visible = on;
    if (!h || !on) return;
    const s = t / SEC, end = h.until - h.t, k = smooth((s - 0.1) / 0.7) * (1 - smooth((t - end + 2) / 11)), up = k + 0.07 * Math.sin(clamp((s - 0.55) / 0.5, 0, 1) * TAU) * (1 - clamp((s - 0.55) / 0.5, 0, 1)), p = this.pole.position;
    p.y = -4.1 * (1 - up); this.flag.wave(s);
    // Broadside to whoever looks, as far as the wind allows.
    fl.position.set(p.x, p.y + 5.02, p.z); fl.rotation.y = 0.5 + Math.sin(s * 0.7) * 0.45; fl.scale.setScalar(Math.max(0.001, k));
    this.stains.put(MEET, h.x, h.z, 6 * (0.5 + 0.5 * k), k, f.time);
  }

  // ---------------------------------------------------------------- three o'clock
  private expose(h: Hap | null, t: number, f: HapFrame): void {
    AIR.toll = Infinity;
    if (h) for (const s of STROKES) if (t >= s) AIR.toll = (t - s) / SEC;
    // One breath of too much light, then as long as the shutter stays open.
    const [a, b] = EXPOSE, s = (t - a) / SEC, l = h && t >= a - 1 ? (0.46 * smooth((t - a + 1) / 2) * Math.exp(-4.2 * Math.max(0, s)) + 0.12 * smooth((t - a) / 4)) * (1 - smooth((t - b) / 9)) : 0;
    this.flash.visible = l > 0.002; this.flashMat.uniforms.uA.value = l;
    if (h && t > a - 8) for (const q of f.animals) this.remember(q); else if (f.smears) for (const q of f.animals) if (this.slots.has(q.id)) this.remember(q);
    if (f.smears) { this.faded += f.dt; const k = smooth(this.faded / 0.35) * (1 - smooth((this.faded - 4.1) / 0.8)); if (k > 0) for (const id of f.smears) this.smear(id, k, f); }
  }
  /** Where it has just been, a step at a time. */
  private remember(q: RenderAnimal): void {
    let i = this.slots.get(q.id);
    if (i === undefined) { if (this.slots.size >= TRAILS) return; this.slots.set(q.id, i = this.slots.size); this.trails[i].n = 0; this.trails[i].known = null; }
    const tr = this.trails[i], o = (i * STEPS + tr.head) * 3, W = this.way;
    if (tr.n && (W[o] - q.x) ** 2 + (W[o + 2] - q.z) ** 2 < STEP * STEP) return;
    tr.head = (tr.head + 1) % STEPS; tr.n = Math.min(STEPS, tr.n + 1);
    const w = (i * STEPS + tr.head) * 3; W[w] = q.x; W[w + 1] = q.y; W[w + 2] = q.z;
  }
  private smear(id: number, k: number, f: HapFrame): void {
    const i = this.slots.get(id); let a: RenderAnimal | undefined;
    for (const q of f.animals) if (q.id === id) { a = q; break; }
    if (i === undefined || !a) return;
    const tr = this.trails[i], W = this.way, hit = SPEC[a.sp].hit, far = dist(a.x, a.z, f.camera.position.x, f.camera.position.z);
    if (far > 75) return;
    if (!tr.known) this.coat(a, tr);
    const body = (hit[0][2] + hit[1][2]) * a.size, long = body + (hit[1][0] - hit[0][0]) * a.size, mid = (hit[0][1] + hit[1][1]) / 2 * a.size, head = hit[2][2] * 2.1 * a.size;
    let px = a.x, py = a.y, pz = a.z;
    for (let j = 0; j < STEPS; j++) {
      let x: number, y: number, z: number, al: number, dx: number, dz: number;
      if (tr.n > 3) {
        if (j >= tr.n) break;
        const o = (i * STEPS + ((tr.head - j + STEPS) % STEPS)) * 3; x = W[o]; y = W[o + 1]; z = W[o + 2]; dx = px - x; dz = pz - z; al = 0.9 * (1 - j / tr.n) ** 0.9;
        if (dx * dx + dz * dz < 1e-4) { dx = Math.sin(a.yaw); dz = Math.cos(a.yaw); }
      } else {
        // Went nowhere and could not keep still: shaken, not dragged.
        if (j > 6) break;
        const u = (j - 3) / 3; dx = Math.cos(a.yaw); dz = -Math.sin(a.yaw); x = a.x + dx * u * 0.3 * (0.5 + body); z = a.z + dz * u * 0.3 * (0.5 + body); y = a.y + 0.05 * (1 - u * u); al = 0.5 * (1 - Math.abs(u) * 0.7);
      }
      const rot = this.lean(f.camera, dx, 0, dz) + Math.PI / 2, l = lerp(body, long, this.stretch) * 1.55, c = Math.sin(a.yaw), s = Math.cos(a.yaw);
      this.fx.dab(x, y + mid, z, rot, l, body * 1.2, S.smear, tr.body, al * k);
      this.fx.dab(x + c * hit[2][0] * a.size, y + hit[2][1] * a.size, z + s * hit[2][0] * a.size, rot, head * 1.5, head, S.smear, tr.top, al * k);
      // What a pencil would do with it.
      if (j & 1) { const o = ((a.id * 13 + j * 5) % 1400) * 4, up = LUCK[o], w = (0.5 + 0.7 * LUCK[o + 1]) * long * (0.15 + 0.85 * this.stretch); this.fx.dab(x, y + lerp(mid * 0.5, hit[2][1] * a.size, up), z, rot, w, 0.05 + 0.035 * body, S.streak, PALE, Math.min(1, al * 1.2) * k); }
      px = x; py = y; pz = z;
    }
    void py;
  }
  /** What colour it is, fore and aft. */
  private coat(a: RenderAnimal, tr: Trail): void {
    const mesh = this.body(a), g = mesh?.geometry ?? null, K = g?.getAttribute('color'), P = g?.getAttribute('position');
    tr.known = g ?? this.bowShape;
    if (!K || !P) return;
    const sum = [0, 0, 0, 0, 0, 0, 0, 0], split = SPEC[a.sp].hit[2][0] - SPEC[a.sp].hit[2][2] * 0.6;
    for (let i = 0; i < K.count; i += 7) { const o = P.getZ(i) > split ? 4 : 0; if (P.getY(i) < 0.12) continue; sum[o] += K.getX(i); sum[o + 1] += K.getY(i); sum[o + 2] += K.getZ(i); sum[o + 3]++; }
    const mean = (o: number): Rgb => [sum[o] / (sum[o + 3] || 1) * 1.1, sum[o + 1] / (sum[o + 3] || 1) * 1.1, sum[o + 2] / (sum[o + 3] || 1) * 1.1];
    tr.body = mean(0); tr.top = mean(4);
  }

  // ---------------------------------------------------------------- the ribbon
  /** The body on the stage that belongs to this one. Nobody hands it over, but no two stand on exactly the same spot. */
  private body(a: RenderAnimal): THREE.SkinnedMesh | null {
    for (const g of this.scene.children) for (const o of g.children) if (o.position.x === a.x && o.position.z === a.z && g !== this.root) { const m = skinnedMeshes(o)[0]; if (m) return m; }
    return null;
  }
  private ribbon(f: HapFrame): void {
    let a: RenderAnimal | undefined;
    if (f.bow) for (const q of f.animals) if (q.id === f.bow) { a = q; break; }
    this.bow.visible = false;
    if (a) {
      const w = this.worn;
      if (!w || w.id !== a.id || w.sp !== a.sp || !w.root.parent || w.root.position.x !== a.x || w.root.position.z !== a.z) this.worn = this.tie(a);
      const at = this.worn;
      if (at?.bone) { if (at.root.visible) { at.bone.updateWorldMatrix(true, false); this.bow.matrix.copy(at.bone.matrixWorld); this.bow.visible = true; } }
      else if (at && !buried(a.act, a.actF)) {
        // No bones to hang it on: somewhere behind the ears.
        const [, n, h] = SPEC[a.sp].hit, k = 0.55, up = lerp(n[1], h[1], k), fwd = lerp(n[0], h[0], k);
        this.v.set(a.x + Math.sin(a.yaw) * fwd * a.size, a.y + up * a.size, a.z + Math.cos(a.yaw) * fwd * a.size); this.bow.matrix.compose(this.v, this.q.setFromAxisAngle(this.ax.set(0, 1, 0), a.yaw), this.v.clone().setScalar(a.size)); this.bow.visible = true;
      }
      this.bow.matrixWorldNeedsUpdate = true;
    } else this.worn = null;

    this.lost.visible = this.lostAt >= 0;
    if (this.lostAt < 0) return;
    const s = (this.lostAt += f.dt), down = clamp(s / 0.42, 0, 1), rock = (1 - down) * Math.sin(s * 17) * 0.7;
    if (s > 6) { this.lostAt = -1; this.lost.visible = false; return; }
    this.lost.position.y = 0.035 + 0.55 * (1 - down * down); this.lost.rotation.set(-Math.PI / 2 + 0.16 + rock, this.lostYaw, rock * 0.6);
    this.lost.scale.setScalar(2.1 * (1 - smooth((s - 5.5) / 0.5)) + 0.001);
  }
  /** Measures the neck once, and finds the bone that carries it. */
  private tie(a: RenderAnimal): Worn {
    const mesh = this.body(a), root = mesh ? this.top(mesh) : this.root, bones = mesh?.skeleton.bones, find = (n: string): number => bones?.findIndex((b) => b.name === n) ?? -1, n = find('neck'), h = find('head'), half = find('neckTop');
    if (!mesh || n < 0 || h < 0) { this.bow.geometry = this.fit(a.sp, null, null, null); return { id: a.id, sp: a.sp, root, bone: null }; }
    const rest = (i: number): THREE.Vector3 => new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()), from = rest(n), to = rest(h), mid = half < 0 ? null : rest(half);
    // A long neck bends in the middle.
    const upper = !!mid && from.distanceTo(to) * NECK[a.sp][0] > from.distanceTo(mid);
    this.bow.geometry = this.fit(a.sp, from, to, upper ? mid : from);
    return { id: a.id, sp: a.sp, root, bone: bones![upper ? half : n] };
  }
  private top(o: THREE.Object3D): THREE.Object3D { let t = o; while (t.parent?.parent && t.parent.parent !== this.scene) t = t.parent; return t; }
  /** Once round the neck and a bow on the nape, where it can be seen from above. Cut once for every species. */
  private fit(sp: Species, from: THREE.Vector3 | null, to: THREE.Vector3 | null, origin: THREE.Vector3 | null): THREE.BufferGeometry {
    const hit = this.bowFits.get(sp);
    if (hit) return hit;
    const [k, rx, rs, off, size] = NECK[sp], at = from ?? new THREE.Vector3(0, 0, 0), d = to ? to.clone().sub(at) : new THREE.Vector3(0, 0.3, 0.1), mid = at.clone().addScaledVector(d, to ? k : 0).sub(origin ?? at); d.normalize();
    const back = new THREE.Vector3().crossVectors(d, new THREE.Vector3(1, 0, 0)).normalize(), x = new THREE.Vector3().crossVectors(d, back), frame = new THREE.Matrix4().makeBasis(x, d, back).setPosition(mid), tube = 0.012 * size + 0.006, C = this.bowShape.attributes.color, red = C ? [C.getX(0), C.getY(0), C.getZ(0)] : [0.5, 0.05, 0.04];
    const loop = new THREE.Mesh(new THREE.TorusGeometry(1, 1, 6, 22)), P = loop.geometry.attributes.position, N = loop.geometry.attributes.normal, col: number[] = [];
    // A flat band, not a tyre.
    for (let i = 0; i < P.count; i++) { const u = Math.floor(i % 23) / 22 * TAU, v = Math.floor(i / 23) / 6 * TAU, c = Math.cos(v), y = Math.sin(v); P.setXYZ(i, Math.cos(u) * (rx + tube * 0.5 * c + 0.004), y * tube * 1.5, Math.sin(u) * (rs + tube * 0.5 * c + 0.004) + off); N.setXYZ(i, Math.cos(u) * c, y * 0.6, Math.sin(u) * c); const s = 0.82 + 0.14 * Math.sin(u * 5); col.push(red[0] * s, red[1] * s, red[2] * s); }
    loop.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const bow = new THREE.Mesh(this.bowShape), all = new THREE.Group(); bow.scale.setScalar(size); bow.position.set(0, 0.01 * size, rs + off + 0.012 * size); bow.rotation.x = -0.12; all.add(loop, bow);
    const g = bake(all, () => true).applyMatrix4(frame); loop.geometry.dispose(); this.bowFits.set(sp, g);
    return g;
  }

  /** The ribbon has come off and lies here for a few seconds. */
  dropBow(x: number, z: number): void { this.lostAt = 0; this.lostYaw = frac(x * 3.7 + z * 1.9) * TAU; this.lost.position.set(x, 0.6, z); }
  clear(): void {
    if (!this.warm) this.hide();
    this.was = null; this.seen = -1; this.worn = null; this.lostAt = -1; this.soak.until = -1e9; this.slots.clear(); this.faded = 0;
    AIR.heed = 0; AIR.toll = Infinity; setWind(0, 0, 0);
  }
  dispose(): void {
    this.clear(); this.root.removeFromParent(); this.foxRig?.dispose(); this.stains.dispose(); this.heap.dispose(); this.flag.dispose(); this.coneMat.dispose(); this.flashMat.dispose();
    for (const o of this.things) o.traverse((c) => (c as THREE.Mesh).geometry?.dispose()); for (const g of this.bowFits.values()) g.dispose();
  }
}
