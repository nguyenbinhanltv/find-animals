// Everything on the farm that moves or changes, drawn from the shared book (shared/props.ts): what has been laid,
// gnawed, tipped over or dug up, and what turns in the wind without being asked.
// All poses are functions of the tick, so every screen and every photograph agrees. Two batches keep it to a handful of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TICK_RATE, TRAP_EVERY, TRAP_FIRST, WAGON_TICKS } from '../../shared/constants.ts';
import { GATE, rotX, rotZ, type FarmMap, type Kind, type MapObject, type Spot } from '../../shared/map.ts';
import { clamp, lerpAngle, Rng, smooth, TAU } from '../../shared/math.ts';
import type { Props, Trace, TraceKind } from '../../shared/props.ts';
import { Carver } from './farm-kit.ts';
import { PAINT, paintMaterial } from './paint.ts';
import { WATER_Y } from './water.ts';

/** Objects of the map that are drawn here, whole. Whoever builds the static yard leaves them out. */
export const LIVE: ReadonlySet<Kind> = new Set<Kind>(['loosePost', 'trapcam']);
/** The Farmer is a short man. His bicycle has been told. */
export const BIKE_SIZE = 0.86;
/** The bottom bracket, in the bicycle's own metres: what the cranks turn about. */
export const BIKE_HUB = { y: 0.31, z: -0.06 } as const;
export const BIKE_AXLE = { y: 0.33, z: 0.56, r: 0.33 } as const;

/** What the weather and the clock do to the things that turn. Written once a frame by scene/happenings.ts. */
export const AIR = {
  /** Where the wind comes from, and how far the pinwheels have turned to face it, 0..1. */
  from: 0, heed: 0,
  /** How far it has pushed them round so far, on top of the usual. */
  spun: 0,
  /** Seconds since the bells last struck the hour. */
  toll: Infinity,
};
/** Visitors that come in the same box as the small things. Unpacked here, sent for by scene/happenings.ts. */
export const GUESTS: { ufo: THREE.BufferGeometry | null; redBow: THREE.BufferGeometry | null } = { ufo: null, redBow: null };

// ------------------------------------------------------------------ shapes
interface Lump { idx: number[]; box: THREE.Box3 }
type Pick = (b: THREE.Box3, all: readonly Lump[]) => boolean;

/** The triangles of a model, sorted into pieces that hang together. */
function lumps(g: THREE.BufferGeometry): Lump[] {
  const P = g.attributes.position, n = g.index ? g.index.count : P.count, up = new Int32Array(P.count), seen = new Map<string, number>(), out = new Map<number, Lump>(), v = new THREE.Vector3();
  const at = (i: number): number => (g.index ? g.index.getX(i) : i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < P.count; i++) {
    const k = `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`, twin = seen.get(k);
    if (twin === undefined) { seen.set(k, i); up[i] = i; } else up[i] = twin;
  }
  for (let t = 0; t < n; t += 3) { up[find(at(t))] = find(at(t + 1)); up[find(at(t + 1))] = find(at(t + 2)); }
  for (let t = 0; t < n; t++) {
    const i = at(t), r = find(i);
    let l = out.get(r);
    if (!l) out.set(r, l = { idx: [], box: new THREE.Box3() });
    l.idx.push(i); l.box.expandByPoint(v.fromBufferAttribute(P, i));
  }
  return [...out.values()];
}

/** One model as plain floats, or only the pieces that `pick` wants. null: there is no such model. */
function piece(root: THREE.Object3D | null, name: string, pick?: Pick): THREE.BufferGeometry | null {
  let mesh: THREE.Mesh | null = null;
  root?.getObjectByName(name)?.traverse((o) => { if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh; });
  if (!mesh) return null;
  const g = (mesh as THREE.Mesh).geometry, P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color as THREE.BufferAttribute | undefined;
  const all = lumps(g), idx = (pick ? all.filter((l) => pick(l.box, all)) : all).flatMap((l) => l.idx), to = new Map<number, number>(), pos: number[] = [], nor: number[] = [], col: number[] = [];
  const index = idx.map((i) => {
    let j = to.get(i);
    if (j === undefined) { to.set(i, j = to.size); pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); if (K) col.push(K.getX(i), K.getY(i), K.getZ(i)); else col.push(0.5, 0.35, 0.2); }
    return j;
  });
  if (!index.length) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(index);
  return out;
}

const WHEEL = { y: 0.62, z: -0.12 } as const;
/** Three turns, a bow and two tails; the turns are the pieces that reach round behind the post. */
const turn = (b: THREE.Box3, all: readonly Lump[]): number => (b.min.z > -0.2 ? -1 : all.filter((l) => l.box.min.z < -0.2 && l.box.min.y < b.min.y).length);
const isWheel: Pick = (b) => b.max.y < 1.26 && b.min.y > -0.02 && ((b.min.x > 0.68 && b.max.x < 0.89) || (b.max.x < -0.68 && b.min.x > -0.89)) && b.max.y - b.min.y > 0.2 && b.min.z > -0.76 && b.max.z < 0.52 && Math.abs(b.max.x + b.min.x) > 1.54 && Math.abs(b.max.x + b.min.x) < 1.58;
const isCrank: Pick = (b) => Math.max(b.max.x, -b.min.x) > 0.1 && b.max.x * b.min.x > 0 && b.max.y < 0.42 && b.min.z > -0.25 && b.max.z < 0.13 && b.max.y - b.min.y < 0.12;

type Shape = 'wagon' | 'wagonWheels' | 'post' | 'crumbs' | 'camPost' | 'camHead' | 'bike' | 'bikeWheel' | 'cranks' | 'bell' | 'sails' | 'vanes' | 'burrow' | 'heap'
  | 'rope0' | 'rope1' | 'rope2' | 'rope3' | 'strand' | 'egg' | 'hole' | 'stick' | 'key' | 'hasp' | 'lock' | 'shackle' | 'stand';

const IRON = '#565C5C', BRASS = '#CF9B32', ROPE = '#E0BC68';
const ring = (r: number, t: number, arc = TAU, seg = 10): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, 5, seg, arc);

/** Small ironware that nobody modelled, and wooden stand-ins for models that did not arrive. */
function carve(name: Shape): THREE.BufferGeometry {
  const k = new Carver(name.length * 17 + name.charCodeAt(1)), cyl = (r0: number, r1: number, h: number, n = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(r0, r1, h, n);
  const wheel = (r: number, x: number, y: number, z: number, w: number): void => { k.add(new THREE.TorusGeometry(r - w, w, 5, 16), '#565C5C', x, y, z, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(w * 0.6, (r - w) * 2, w), '#8D9492', x, y, z, i * TAU / 8); };
  switch (name) {
    // Hangs from the knot: two yarns that still hold together, and a broom where they no longer do.
    case 'strand': {
      const yarn = (turn: number): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) => { const a = i * 1.15 + turn; return new THREE.Vector3(Math.cos(a) * 0.012 + Math.sin(i * 0.55) * 0.014, -i * 0.039, Math.sin(a) * 0.012 + Math.sin(i * 0.3) * 0.02); })), 22, 0.0155, 5);
      k.add(yarn(0), ROPE, 0, 0, 0).add(yarn(Math.PI), '#BF9A4C', 0, 0, 0);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.18 + (i % 3) * 0.16; k.add(new THREE.ConeGeometry(0.009, 0.13 + (i % 4) * 0.025, 3).rotateX(Math.PI), i % 2 ? '#F3DDA0' : '#E9CB82', -0.01 + Math.sin(a) * 0.022, -0.43, 0.004 + Math.cos(a) * 0.022, -Math.cos(a) * t, 0, Math.sin(a) * t); }
      break;
    }
    case 'hasp': k.box(0.1, 0.24, 0.016, 'metal', 0, 0.03, 0.006).add(ring(0.034, 0.011), IRON, 0, 0, 0.034, 0, Math.PI / 2); for (const y of [-0.06, 0.12]) k.add(new THREE.SphereGeometry(0.014, 6, 4), IRON, 0, y, 0.016); break;
    // Hangs from the hasp: origin at the top of the shackle.
    case 'lock': k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.062, 14, 1, false, 0, TAU).rotateX(Math.PI / 2).scale(1, 0.92, 1), BRASS, 0, -0.165, 0).add(new THREE.BoxGeometry(0.15, 0.07, 0.07), '#E8B13A', 0, -0.112, 0)
      .add(cyl(0.02, 0.02, 0.07, 8).rotateX(Math.PI / 2), '#2B211B', 0, -0.16, 0).box(0.014, 0.045, 0.07, 'ink', 0, -0.19, 0); break;
    case 'shackle': k.add(ring(0.048, 0.013, Math.PI, 9), '#8D9492', 0, -0.048, 0).add(cyl(0.013, 0.013, 0.05, 5), '#8D9492', 0.048, -0.07, 0).add(cyl(0.013, 0.013, 0.05, 5), '#8D9492', -0.048, -0.07, 0); break;
    // Kickstand: from the bottom bracket to the ground on the left.
    case 'stand': k.add(cyl(0.011, 0.011, 0.34, 5), IRON, 0.1, 0.155, -0.16, 0, 0, 0.42).add(new THREE.BoxGeometry(0.03, 0.014, 0.07), IRON, 0.165, 0.008, -0.16); break;
    // --- stand-ins ---
    case 'wagon': k.box(1.3, 0.1, 2.9, 'wood', 0, 0.75, 0).ball(0.85, 'hay', 0, 1.1, 0.5, 0.8).ball(0.85, 'hayLight', 0, 1.1, -0.5, 0.8).box(0.1, 0.1, 1.6, 'woodDark', 0.4, 0.6, 2, 0.1).box(0.1, 0.1, 1.6, 'woodDark', -0.4, 0.6, 2, 0.1); break;
    case 'wagonWheels': for (const s of [-1, 1]) wheel(0.62, s * 0.78, WHEEL.y, WHEEL.z, 0.05); break;
    case 'post': k.box(0.13, 1.2, 0.13, 'wood', 0, 0.45, 0).ball(0.2, 'woodDark', 0, -0.04, 0, 0.5); break;
    case 'crumbs': k.ball(0.05, 'woodDark', 0.2, 0.01, 0.1).ball(0.05, 'woodDark', -0.19, 0.01, 0.12).ball(0.04, 'woodDark', -0.1, 0.01, -0.2); break;
    case 'camPost': k.box(0.115, 1.03, 0.115, 'wood', 0, 0.515, 0); break;
    case 'camHead': k.box(0.34, 0.035, 0.25, 'woodLight', 0, 1.03, 0).box(0.285, 0.2, 0.2, 'wood', 0, 1.15, 0).add(cyl(0.06, 0.08, 0.09, 10), BRASS, 0, 1.15, 0.15, Math.PI / 2); break;
    case 'bike': k.add(cyl(0.022, 0.022, 0.55), '#43A59C', 0, 0.57, -0.15, -0.3).add(cyl(0.022, 0.022, 0.6), '#43A59C', 0, 0.82, 0.05, 1.5).add(cyl(0.025, 0.025, 0.75), '#43A59C', 0, 0.68, 0.43, -0.32).box(0.58, 0.03, 0.03, 'metal', 0, 1.05, 0.3).ball(0.1, 'woodDark', 0, 0.93, -0.27, 0.4); break;
    case 'bikeWheel': wheel(0.33, 0, 0, 0, 0.022); break;
    case 'cranks': for (const s of [-1, 1]) k.box(0.02, 0.15, 0.025, 'metal', s * 0.09, 0.31 + s * 0.07, -0.06).box(0.1, 0.025, 0.07, 'ink', s * 0.15, 0.31 + s * 0.14, -0.06); break;
    case 'bell': k.add(cyl(0.05, 0.15, 0.22, 11), BRASS, 0, -0.16, 0).ball(0.035, 'ink', 0, -0.29, 0); break;
    case 'sails': for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.14, 4.1, 0.14).translate(0, 2.05, 0), '#7C5634', 0, 0, 0, 0, 0, i * TAU / 4).add(new THREE.BoxGeometry(0.85, 3.1, 0.04).translate(0.45, 2.45, 0), '#F0E2C2', 0, 0, 0, 0, 0, i * TAU / 4); break;
    case 'vanes': for (let i = 0; i < 8; i++) k.add(new THREE.ConeGeometry(0.12, 0.42, 3).translate(0, 0.21, 0).scale(1, 1, 0.15), i % 2 ? '#B5493A' : '#43A59C', 0, 0, 0.05, 0, 0, i * TAU / 8); break;
    case 'burrow': k.ball(0.66, 'woodDark', 0, 0, -0.05, 0.5, 0.06, 12).add(cyl(0.17, 0.17, 0.1, 12), '#2B211B', 0, 0.14, 0.52, 1.2); break;
    case 'heap': k.ball(0.32, 'woodDark', 0, 0, 0, 0.65, 0.12); break;
    case 'rope0': for (const y of [-0.05, 0, 0.05]) k.add(ring(0.12, 0.023), ROPE, 0.03, y, -0.1, Math.PI / 2); k.ball(0.05, 'straw', 0, 0, 0.03); break;
    case 'rope1': for (const y of [-0.05, 0.05]) k.add(ring(0.12, 0.023), ROPE, 0.03, y, -0.1, Math.PI / 2); break;
    case 'rope2': case 'rope3': k.add(ring(0.12, 0.023), ROPE, 0.03, -0.05, -0.1, Math.PI / 2); break;
    case 'egg': k.add(new THREE.SphereGeometry(0.022, 9, 7).scale(1, 1.36, 1), '#F0DCB4', 0, 0.03, 0); break;
    case 'hole': k.add(ring(0.1, 0.03), '#6E4B34', 0, 0.01, 0, Math.PI / 2).add(cyl(0.09, 0.09, 0.01), '#2B211B', 0, 0.006, 0); break;
    case 'stick': k.add(cyl(0.014, 0.02, 0.5, 5), '#7C5634', 0, 0, 0, 0, 0, Math.PI / 2); break;
    case 'key': k.add(ring(0.04, 0.012), BRASS, -0.06, 0, 0).box(0.13, 0.02, 0.02, 'yellowDark', 0.03, 0, 0).box(0.02, 0.05, 0.015, 'yellowDark', 0.08, -0.025, 0); break;
  }
  return k.done();
}

/** What the two-wheeler is made of. The one that leans somewhere and the one under the Farmer are the same. */
export function bikeShapes(kit3: THREE.Object3D | null): { frame: THREE.BufferGeometry; wheel: THREE.BufferGeometry; cranks: THREE.BufferGeometry } {
  const cranks = piece(kit3, 'bike', isCrank);
  return { frame: piece(kit3, 'bike', cranks ? (b, a) => !isCrank(b, a) : undefined) ?? carve('bike'), wheel: piece(kit3, 'bikeWheel') ?? carve('bikeWheel'), cranks: cranks?.translate(0, -BIKE_HUB.y, -BIKE_HUB.z) ?? carve('cranks').translate(0, -BIKE_HUB.y, -BIKE_HUB.z) };
}

/** Things that throw a shadow, and things too small to. */
function shapes(kit2: THREE.Object3D | null, kit3: THREE.Object3D | null): { big: Partial<Record<Shape, THREE.BufferGeometry>>; small: Partial<Record<Shape, THREE.BufferGeometry>> } {
  const bike = bikeShapes(kit3), low: Pick = (b) => b.max.y < 0.06 && b.max.x - b.min.x < 0.12, head: Pick = (b) => b.min.y > 1;
  const big: Partial<Record<Shape, THREE.BufferGeometry | null>> = {
    wagon: piece(kit2, 'hayWagon', (b, a) => !isWheel(b, a)), wagonWheels: piece(kit2, 'hayWagon', isWheel), post: piece(kit3, 'loosePost', (b, a) => !low(b, a)), camPost: piece(kit3, 'trapcam', (b, a) => !head(b, a)), camHead: piece(kit3, 'trapcam', head),
    bike: bike.frame, bikeWheel: bike.wheel, cranks: bike.cranks, bell: piece(kit3, 'bellSwing'), sails: piece(kit2, 'windmillSails'), vanes: piece(kit3, 'pinwheelVanes'), burrow: piece(kit3, 'burrow'), heap: piece(kit3, 'dirtHeap'),
  };
  const rope = (...keep: number[]): THREE.BufferGeometry | null => piece(kit2, 'gateRope', (b, a) => keep.includes(turn(b, a)));
  const small: Partial<Record<Shape, THREE.BufferGeometry | null>> = {
    rope0: piece(kit2, 'gateRope'), rope1: rope(0, 2), rope2: rope(0), rope3: rope(1), egg: piece(kit3, 'egg'), hole: piece(kit3, 'carrotHole'), stick: piece(kit3, 'stick'), key: piece(kit3, 'key'), crumbs: piece(kit3, 'loosePost', low),
    strand: null, hasp: null, lock: null, shackle: null, stand: null,
  };
  for (const set of [big, small]) for (const n of Object.keys(set) as Shape[]) set[n] ??= carve(n);
  // Turned about their own middle from here on. The lamp is the Farmer's own improvement.
  const head0 = big.camHead!.translate(0, -NECK, 0), lamp = new Carver(3).add(new THREE.SphereGeometry(0.02, 8, 6), '#8E2018', LAMP.x, LAMP.y, LAMP.z - 0.028).done();
  big.camHead = mergeGeometries([head0, lamp]); head0.dispose(); lamp.dispose(); big.wagonWheels!.translate(0, -WHEEL.y, -WHEEL.z);
  return { big: big as Partial<Record<Shape, THREE.BufferGeometry>>, small: small as Partial<Record<Shape, THREE.BufferGeometry>> };
}
/** Where the head of a trap camera sits on its post, and where its lamp sits on the head. */
const NECK = 1.03, LAMP = new THREE.Vector3(-0.117, 0.185, 0.14);

// ------------------------------------------------------------------ batches
/** Many different things, one draw call. */
class Batch {
  readonly mesh: THREE.BatchedMesh;
  private readonly ids = new Map<Shape, number>();
  constructor(set: Partial<Record<Shape, THREE.BufferGeometry>>, most: number, shadow: boolean) {
    const list = Object.entries(set) as [Shape, THREE.BufferGeometry][];
    this.mesh = new THREE.BatchedMesh(most, list.reduce((n, [, g]) => n + g.attributes.position.count, 0), list.reduce((n, [, g]) => n + g.index!.count, 0), paintMaterial({ scale: shadow ? 1.45 : 2.2, brush: 0.9 }));
    for (const [n, g] of list) this.ids.set(n, this.mesh.addGeometry(g));
    this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.mesh.name = shadow ? 'things' : 'small things';
  }
  add(s: Shape): Thing { return new Thing(this.mesh, this.ids, this.mesh.addInstance(this.ids.get(s)!)); }
}
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
class Thing {
  constructor(private readonly mesh: THREE.BatchedMesh, private readonly ids: ReadonlyMap<Shape, number>, private readonly id: number) {}
  at(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1, sy = s): this { this.mesh.setMatrixAt(this.id, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, sy, s))); return this; }
  /** Same, in the space of something else. */
  on(o: THREE.Matrix4, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): this { this.mesh.setMatrixAt(this.id, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, s, s)).premultiply(o)); return this; }
  turned(x: number, y: number, z: number, q: THREE.Quaternion): this { this.mesh.setMatrixAt(this.id, M.compose(V.set(x, y, z), q, ONE)); return this; }
  show(on: boolean): this { this.mesh.setVisibleAt(this.id, on); return this; }
  is(s: Shape): this { this.mesh.setGeometryIdAt(this.id, this.ids.get(s)!); return this; }
}
const place = (m: THREE.Matrix4, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): THREE.Matrix4 => m.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, s, s));

// ------------------------------------------------------------------ light on the water, and the small red lamp
const MARK_VERT = /* glsl */`
attribute vec4 iAt;    // xyz, half size
attribute vec3 iLook;  // kind: 0 ring, 1 bubble, 2 lamp; opacity; seed
varying vec2 vQ; varying vec3 vLook;
void main() {
  vQ = position.xy * 2.0; vLook = iLook;
  vec4 mv = iLook.x < 0.5 ? viewMatrix * vec4( iAt.xyz + vec3( vQ.x, 0.0, vQ.y ) * iAt.w, 1.0 ) : viewMatrix * vec4( iAt.xyz, 1.0 ) + vec4( vQ * iAt.w, 0.0, 0.0 );
  gl_Position = projectionMatrix * mv;
}`;
const MARK_FRAG = /* glsl */`
varying vec2 vQ; varying vec3 vLook;
uniform float uNight;
void main() {
  float r = length( vQ ), a; vec3 c = vec3( 0.93, 0.88, 0.72 ); float add = 0.0;
  if ( r > 1.0 ) discard;
  if ( vLook.x < 0.5 ) {
    // A ring drawn with a brush that is running dry.
    float t = atan( vQ.y, vQ.x ) + vLook.z, dry = sin( t * 3.0 ) * 0.5 + sin( t * 7.0 + vLook.z ) * 0.3 + sin( t * 17.0 ) * 0.2;
    a = smoothstep( 0.8, 0.87, r ) * smoothstep( 1.0, 0.94, r ) * smoothstep( -0.75, 0.1, dry );
  } else if ( vLook.x < 1.5 ) {
    a = 0.26 + 0.56 * smoothstep( 0.6, 0.85, r ); c = mix( vec3( 0.5, 0.68, 0.6 ), c, smoothstep( 0.55, 0.85, r ) );
    float glint = smoothstep( 0.36, 0.24, length( vQ - vec2( -0.34, 0.36 ) ) ); c = mix( c, vec3( 1.0 ), glint ); a = max( a, glint ) * smoothstep( 1.0, 0.92, r );
  } else {
    float core = smoothstep( 0.19, 0.1, r ), halo = pow( 1.0 - r, 2.2 ); add = 0.35 * ( 1.0 - core );
    c = mix( vec3( 0.95, 0.03, 0.015 ), vec3( 1.0, 0.42, 0.28 ), core ); a = max( core, halo * 0.9 );
  }
  a *= vLook.y;
  // Only the little red lamp shines by itself.
  if ( vLook.x < 1.5 ) c *= 1.0 - 0.9 * uNight;
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1.0 - add ) );
}`;
const MARKS = 72;
class Marks {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly a = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
  private readonly b = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 3), 3);
  private n = 0;
  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo.index = quad.index; this.geo.setAttribute('position', quad.attributes.position);
    this.geo.setAttribute('iAt', this.a.setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('iLook', this.b.setUsage(THREE.DynamicDrawUsage)); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { uNight: PAINT.uNight }, vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.name = 'marks'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  begin(): void { this.n = 0; }
  put(kind: 0 | 1 | 2, x: number, y: number, z: number, size: number, alpha: number, seed = 0): void {
    if (this.n >= MARKS || alpha < 0.01) return;
    this.a.setXYZW(this.n, x, y, z, size); this.b.setXYZ(this.n++, kind, alpha, seed);
  }
  end(): void {
    this.mesh.visible = this.n > 0;
    if (!this.n && !this.geo.instanceCount) return;
    this.geo.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = true;
  }
  dispose(): void { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ------------------------------------------------------------------ the view
/** Seconds each kind of trace keeps moving after it was left. */
const STIR: Record<TraceKind, number> = { egg: 0.3, hole: 0.3, rope: 1, post: 2.2, key: 0, latch: 3, bubbles: 9, heap: 0.6, wagon: WAGON_TICKS / TICK_RATE + 0.6, bell: 3, trap: 1.2, bike: 0 };
/** The spare key is back on its hook after this long. */
const KEY_GONE = 400;
/** A bell that has been pushed, so many seconds later. */
const swing = (t: number): number => (t > 0 && t < 3 ? 0.95 * Math.exp(-0.9 * t) * Math.sin(7.4 * t) * (1 - smooth((t - 2.3) / 0.7)) : 0);
const LEAN = [0, 0.61, 1.16] as const;
/** Gives, falls, and then cannot decide where exactly to stay. */
const topple = (t: number): number => (t <= 0 ? 0 : t < 0.5 ? (t / 0.5) ** 2 : 1 + 0.16 * Math.exp(-3 * (t - 0.5)) * Math.sin(13 * (t - 0.5)));
/** Arrives with a small bounce. */
const plop = (t: number): number => (t <= 0 ? 0 : t > 0.5 ? 1 : smooth(t / 0.3) * (1 + 0.2 * Math.sin(clamp(t / 0.5, 0, 1) * Math.PI)));

interface PostV { spot: number; x: number; z: number; post: Thing; crater: Thing; rest: THREE.Quaternion; from: THREE.Quaternion; now: THREE.Quaternion; n: number }
interface RopeV { spot: number; m: THREE.Matrix4; rope: Thing; ends: Thing[]; n: number; seed: number }
interface NestV { spot: number; x: number; z: number; eggs: Thing[] }
interface BedV { spot: number; m: THREE.Matrix4; holes: Thing[] }
interface DigV { spot: number; x: number; z: number; heap: Thing; hole: Thing }
interface CamV { x: number; z: number; yaw: number; head: Thing; lamp: THREE.Vector3; m: THREE.Matrix4 }

const EGGS: readonly (readonly [number, number, number])[] = [[0.01, 0.055, 0.5], [0.06, -0.05, 2.6], [-0.066, -0.035, 4.4]];
const HOLES: readonly (readonly [number, number])[] = [[-0.48, 0.04], [0.49, -0.03], [-0.97, -0.02], [0.96, 0.05]];

export class PropsView {
  readonly group = new THREE.Group();
  private readonly set2: ReturnType<typeof shapes>;
  private big: Batch | null = null; private small: Batch | null = null;
  private readonly marks = new Marks();
  private map: FarmMap | null = null; private props: Props | null = null;
  private posts: PostV[] = []; private ropes: RopeV[] = []; private nests: NestV[] = []; private beds: BedV[] = []; private digs: DigV[] = []; private cams: CamV[] = [];
  private bells: { spot: number; m: THREE.Matrix4; t: Thing; a: number }[] = []; private mills: { m: THREE.Matrix4; t: Thing }[] = []; private vanes: { x: number; z: number; rot: number; t: Thing }[] = []; private tolled = false;
  private wagon: { bed: Thing; wheels: Thing } | null = null;
  private bike: { frame: Thing; cranks: Thing; stand: Thing; front: Thing; rear: Thing } | null = null;
  private key: { spot: number; t: Thing; x: number; y: number; z: number } | null = null;
  private latch: { spot: number; lock: Thing; shackle: Thing; key: Thing } | null = null;
  private wet: { x: number; z: number; t: number; seed: number }[] = [];
  /** What the book looked like last time, until when something moves, and when the key comes back. */
  private sum = NaN; private busy = -Infinity; private keyAt = Infinity; private last = -Infinity; private riding = false;

  constructor(kit2: THREE.Object3D | null, kit3: THREE.Object3D | null) { this.group.name = 'props'; this.set2 = shapes(kit2, kit3); GUESTS.ufo = piece(kit3, 'ufo'); GUESTS.redBow = piece(kit3, 'redBow'); this.group.add(this.marks.mesh); }

  setMap(map: FarmMap): void {
    if (map === this.map) return;
    this.map = map; this.props = null; this.sum = NaN;
    this.clear();
    const of = (k: Kind): MapObject[] => map.objects.filter((o) => o.kind === k), spots = (k: Spot['kind']): Spot[] => map.spots.filter((s) => s.kind === k), idAt = (k: Spot['kind'], x: number, z: number): number => map.spots.find((s) => s.kind === k && Math.hypot(s.x - x, s.z - z) < 0.01)?.id ?? 0;
    const big = this.big = new Batch(this.set2.big, 96, true), small = this.small = new Batch(this.set2.small, 220, false);
    for (const b of [big, small]) this.group.add(b.mesh);

    for (const o of of('loosePost')) {
      // Every one of them stands a little differently. None of them stands well.
      const rng = new Rng(o.v + 3), rest = new THREE.Quaternion().setFromEuler(E.set(rng.range(-0.03, 0.03), rng.range(-0.5, 0.5), rng.range(-0.03, 0.03)));
      small.add('crumbs').at(o.x, 0, o.z, rng.range(0, 6));
      this.posts.push({ spot: idAt('post', o.x, o.z), x: o.x, z: o.z, post: big.add('post'), crater: small.add('hole').at(o.x, 0.004, o.z, 1, 0, 0, 1.9, 1.2), rest, from: rest.clone(), now: rest.clone(), n: 0 });
    }
    for (const o of of('sideGate')) {
      const x = o.x + rotX(1.205, 0.115, o.rot), z = o.z + rotZ(1.205, 0.115, o.rot);
      this.ropes.push({ spot: idAt('rope', o.x + rotX(1.3, 0, o.rot), o.z + rotZ(1.3, 0, o.rot)), m: place(new THREE.Matrix4(), x, 0.75, z, o.rot), rope: small.add('rope0'), ends: [small.add('strand'), small.add('strand'), small.add('strand')], n: 0, seed: o.v % 7 });
    }
    for (const s of spots('nest')) this.nests.push({ spot: s.id, x: s.x, z: s.z, eggs: EGGS.map(([x, z, a]) => small.add('egg').at(s.x + x, 0.1, s.z + z, a, Math.PI / 2 - 0.25, 0, 1.95)) });
    for (const s of spots('bed')) { const m = place(new THREE.Matrix4(), s.x, 0, s.z, s.rot); this.beds.push({ spot: s.id, m, holes: HOLES.map(() => small.add('hole')) }); }
    for (const s of spots('dig')) this.digs.push({ spot: s.id, x: s.x, z: s.z, heap: big.add('heap'), hole: big.add('burrow') });
    for (const s of spots('stick')) { const r = new Rng(s.id * 31), a = r.range(0, TAU); small.add('stick').at(s.x, 0.03, s.z, a, 0, 0, 1.15); small.add('stick').at(s.x + r.range(0.2, 0.32), 0.028, s.z + r.range(-0.3, 0.3), a + r.range(0.6, 2), 0.3, 0, 0.85); }
    map.traps.forEach((t) => { big.add('camPost').at(t.x, 0, t.z, t.yaw); this.cams.push({ x: t.x, z: t.z, yaw: t.yaw, head: big.add('camHead'), lamp: new THREE.Vector3(), m: new THREE.Matrix4() }); });
    for (const o of of('bellPost')) this.bells.push({ spot: idAt('bell', o.x, o.z), m: place(new THREE.Matrix4(), o.x + rotX(0, 0.3, o.rot), 1.72, o.z + rotZ(0, 0.3, o.rot), o.rot), t: big.add('bell'), a: 0 });
    for (const o of of('windmill')) this.mills.push({ m: place(new THREE.Matrix4(), o.x + rotX(0, 2.05, o.rot), 7.3, o.z + rotZ(0, 2.05, o.rot), o.rot), t: big.add('sails') });
    for (const o of of('pinwheel')) this.vanes.push({ x: o.x, z: o.z, rot: o.rot, t: big.add('vanes') });
    if (map.wagon) this.wagon = { bed: big.add('wagon'), wheels: big.add('wagonWheels') };
    this.bike = { frame: big.add('bike'), cranks: big.add('cranks'), stand: small.add('stand'), front: big.add('bikeWheel'), rear: big.add('bikeWheel') };
    const shed = of('shed')[0], porch = spots('porch')[0];
    if (shed && porch) this.key = { spot: porch.id, t: small.add('key'), x: shed.x + rotX(1, 0.52, shed.rot), y: 1.54, z: shed.z + rotZ(1, 0.52, shed.rot) };
    const gate = spots('latch')[0];
    if (gate) { small.add('hasp').at(gate.x, LOCK_Y, GATE.z - 0.18, Math.PI); this.latch = { spot: gate.id, lock: small.add('lock'), shackle: small.add('shackle'), key: small.add('key') }; }
  }

  /** `epoch`: when the bell clock started; without it the trap cameras do not announce themselves. */
  set(props: Props, tick: number, riding: boolean, epoch = -1): void {
    if (!this.map || !this.big) return;
    if (props !== this.props || tick < this.last - 40) { this.props = props; this.sum = NaN; for (const p of this.posts) { p.n = 0; p.from.copy(p.rest); p.now.copy(p.rest); } }
    let sum = 0;
    for (const e of props.all()) sum = (sum * 31 + e.t * 7 + e.n + 1) | 0;
    const news = sum !== this.sum || riding !== this.riding;
    if (news) {
      this.sum = sum; this.riding = riding; this.busy = this.keyAt = -Infinity; this.wet.length = 0;
      for (const e of props.all()) {
        this.busy = Math.max(this.busy, e.t + STIR[e.k] * TICK_RATE);
        if (e.k === 'key') this.keyAt = e.t + KEY_GONE; else if (e.k === 'bubbles') this.wet.push({ x: e.x, z: e.z, t: e.t, seed: e.id * 1.7 + e.n });
      }
    }
    if (news || this.last <= this.busy || (this.last < this.keyAt && tick >= this.keyAt)) this.lay(props, tick);
    this.last = tick;
    this.glow(tick, epoch);
  }

  /** Puts everything where it belongs at this moment. */
  private lay(p: Props, tick: number): void {
    const age = (e: Trace | undefined): number => (e ? Math.max(0, (tick - e.t) / TICK_RATE) : 0);
    for (const v of this.posts) {
      const e = p.at('post', v.spot);
      if (e && e.n !== v.n) { v.from.copy(v.now); v.n = e.n; }
      if (e) {
        // Tips over the way it was pushed.
        Q.setFromEuler(E.set(LEAN[Math.min(2, e.n)], 0, 0)).premultiply(QY.setFromAxisAngle(UP, e.yaw)).multiply(QY.setFromAxisAngle(UP, -e.yaw)).multiply(v.rest);
        v.now.slerpQuaternions(v.from, Q, topple(age(e)));
      }
      v.post.turned(v.x, 0, v.z, v.now); v.crater.show(!!e);
    }
    for (const v of this.ropes) {
      v.n = Math.min(3, p.count('rope', v.spot));
      v.rope.is(`rope${v.n}` as Shape).on(v.m, 0, v.n === 3 ? -0.1 : 0, v.n === 3 ? 0.012 : 0, 0, 0, v.n === 3 ? -0.16 : v.n * 0.04);
      v.ends.forEach((t, i) => t.show(i < v.n));
    }
    for (const v of this.nests) { const n = p.count('egg', v.spot); v.eggs.forEach((t, i) => t.show(i < n)); }
    for (const v of this.beds) { const n = p.count('hole', v.spot); v.holes.forEach((t, i) => t.show(i < n).on(v.m, HOLES[i][0], 0.112, HOLES[i][1], i * 2, 0, 0, 1.5 - (i % 2) * 0.15)); }
    for (const v of this.digs) {
      const e = p.at('heap', v.spot), hole = e && e.n >= 2 ? p.holes.find((h) => h.x === e.x && h.z === e.z) : undefined, k = plop(age(e));
      v.heap.show(!!e); v.hole.show(!!hole);
      if (!e) continue;
      // Under the new roof is no room for the old heap: it moves next door.
      const s = [0, 0.95, 1.5, 1.8][Math.min(3, e.n)] * (e.n > 1 ? 0.62 + 0.38 * k : 0.25 + 0.75 * k), d = hole ? 0.78 : 0;
      v.heap.at(v.x - Math.cos(e.yaw) * d + Math.sin(e.yaw) * d * 0.25, -0.01, v.z + Math.sin(e.yaw) * d + Math.cos(e.yaw) * d * 0.25, e.yaw + 1, 0, 0, s);
      if (hole) v.hole.at(v.x, 0, v.z, hole.yaw, 0, 0, e.n === 2 ? 0.35 + 0.65 * k : 1);
    }
    for (const v of this.bells) { const e = p.at('bell', v.spot); v.a = e ? swing(age(e)) : 0; v.t.on(v.m, 0, 0, 0, 0, v.a); }
    this.cams.forEach((v, i) => {
      // Somebody has shown it something more interesting: the ground behind it.
      const e = p.at('trap', i), t = age(e), k = e ? (e.n > 0 ? topple(t * 1.2) : 1 - smooth(t / 0.4)) : 0, s = i % 2 ? -1 : 1;
      v.head.at(v.x, NECK, v.z, v.yaw + s * 1.9 * k, 0.62 * k, s * 0.16 * k);
      v.lamp.copy(LAMP).applyMatrix4(place(v.m, v.x, NECK, v.z, v.yaw + s * 1.9 * k, 0.62 * k, s * 0.16 * k));
    });
    const w = p.wagon(tick), track = this.map!.wagon;
    if (w && track && this.wagon) {
      const gone = (w.x - track[0].x) * Math.sin(w.yaw) + (w.z - track[0].z) * Math.cos(w.yaw), go = w.moving ? Math.sin(Math.min(1, w.k) * Math.PI) : 0, after = w.moving ? 0 : Math.exp(-4 * Math.max(0, (tick - p.wagonT - WAGON_TICKS) / TICK_RATE)) * Math.sin(Math.max(0, tick - p.wagonT - WAGON_TICKS) * 0.5) * 0.02;
      // The prop under the shafts has to clear the ground while it rolls.
      place(L, w.x, WHEEL.y, w.z, w.yaw, -0.035 * smooth(go * 3) + Math.sin(gone * 5.2) * 0.009 * go + after, Math.sin(gone * 3.4) * 0.012 * go);
      this.wagon.bed.on(L, 0, -WHEEL.y, 0);
      this.wagon.wheels.on(place(L, w.x, WHEEL.y, w.z, w.yaw), 0, 0, WHEEL.z, 0, gone / WHEEL.y);
    }
    if (this.bike) {
      const b = p.bike, { frame, cranks, stand, front, rear } = this.bike, on = !this.riding;
      place(L, b.x, 0, b.z, b.yaw, 0, -0.2, BIKE_SIZE);
      frame.show(on).on(L, 0, 0, 0); cranks.show(on).on(L, 0, BIKE_HUB.y, BIKE_HUB.z, 0, 0.5); stand.show(on).on(place(M2, b.x, 0, b.z, b.yaw, 0, 0, BIKE_SIZE), 0, 0, 0);
      front.show(on).on(L, 0, BIKE_AXLE.y, BIKE_AXLE.z, 0, 0.7); rear.show(on).on(L, 0, BIKE_AXLE.y, -BIKE_AXLE.z, 0, 0.2);
    }
    if (this.key) this.key.t.show(tick >= this.keyAt || this.keyAt === -Infinity).at(this.key.x, this.key.y, this.key.z, 0.1, 0, -Math.PI / 2, 1.35);
    if (this.latch) {
      const e = p.at('latch', this.latch.spot), t = age(e), a = e ? 0.34 + 0.75 * Math.exp(-1.5 * t) * Math.cos(8 * t) * (1 - smooth((t - 2.2) / 0.8)) : 0, { lock, shackle, key } = this.latch;
      place(L, this.map!.spots.find((s) => s.id === this.latch!.spot)!.x, LOCK_Y - (e ? 0.02 : -0.014), GATE.z - 0.216, Math.PI, 0, a);
      // Undone: the bow is out on one side and has turned about the other, and the key was left in. Nobody is surprised.
      const open = e ? 1.05 : 0, drop = e ? 0.036 : 0;
      shackle.on(L, 0.048 * (1 - Math.cos(open)), 0, 0.048 * Math.sin(open), open); lock.on(L, 0, -drop, 0); key.show(!!e).on(L, 0, -0.165 - drop, 0.095, Math.PI / 2, 0.25, 0, 0.9);
    }
  }

  /** Rings where somebody went down, and the lamp that says "smile". */
  private glow(tick: number, epoch: number): void {
    const m = this.marks;
    m.begin();
    for (const w of this.wet) {
      const t = (tick - w.t) / TICK_RATE;
      if (t < 0 || t > STIR.bubbles) continue;
      const tired = 1 - smooth((t - 5.5) / 3.5);
      for (let i = 0; i < 4; i++) { const k = (t * 0.42 + i / 4) % 1; if (t * 0.42 > k) m.put(0, w.x, WATER_Y + 0.014, w.z, 0.12 + 1.5 * k, 0.85 * (1 - k) * tired, w.seed + i * 2); }
      for (let i = 0; i < 11; i++) {
        const c = t * (0.9 + (i % 3) * 0.14) + i * 0.37, k = c % 1, h = Math.sin(Math.floor(c) * 12.99 + i * 78.2 + w.seed) * 43758.5, u = h - Math.floor(h), v = (h * 7.3) % 1, a = u * TAU, d = 0.32 * Math.sqrt(Math.abs(v));
        // Comes up, sits there, is gone.
        const r = (0.028 + 0.034 * u) * smooth(k / 0.35);
        m.put(1, w.x + Math.cos(a) * d, WATER_Y + r * 0.7, w.z + Math.sin(a) * d, r, k < 0.9 ? tired : 0);
      }
    }
    if (Number.isFinite(epoch) && epoch >= 0) this.cams.forEach((v, i) => {
      const c = tick - epoch - TRAP_FIRST - i * (TRAP_EVERY >> 1), rem = c < 0 ? -c : TRAP_EVERY - (c % TRAP_EVERY);
      // Two seconds of blinking, half a second of meaning it.
      if (rem <= 50 && rem > 0 && (rem < 9 || rem % 10 < 5)) m.put(2, v.lamp.x, v.lamp.y, v.lamp.z, 0.24, 1);
    });
    m.end();
  }

  /** The wind. */
  update(_dt: number, time: number): void {
    const gust = Math.sin(time * 0.31) * 1.6 + Math.sin(time * 0.83) * 0.4;
    for (const v of this.mills) v.t.on(v.m, 0, 0, 0, 0, 0, -time * 0.55 - gust * 0.12 - AIR.spun * 0.09);
    for (const v of this.vanes) v.t.on(place(L, v.x, 1.62, v.z, lerpAngle(v.rot, AIR.from, AIR.heed)), 0, 0, 0.1, 0, 0, -time * 3.4 - gust * 2.4 - AIR.spun);
    // Three o'clock is struck by nobody in particular.
    const toll = AIR.toll < 3;
    if (toll || this.tolled) for (const v of this.bells) v.t.on(v.m, 0, 0, 0, 0, v.a + swing(AIR.toll));
    this.tolled = toll;
    for (const v of this.ropes) for (let i = 0; i < v.n; i++) v.ends[i].on(v.m, [0, 0.16, -0.1][i], [-0.01, 0.03, -0.06][i], [0.03, -0.01, 0.035][i], i * 2.2, 0.1 + Math.sin(time * (2.1 + i * 0.3) + v.seed + i) * 0.13, Math.sin(time * 1.7 + v.seed * 2 + i) * 0.16, 1 + i * 0.12);
  }

  private clear(): void {
    for (const b of [this.big, this.small]) if (b) { b.mesh.removeFromParent(); b.mesh.dispose(); }
    this.big = this.small = null;
    this.posts = []; this.ropes = []; this.nests = []; this.beds = []; this.digs = []; this.cams = []; this.bells = []; this.mills = []; this.vanes = []; this.wagon = this.bike = this.key = this.latch = null; this.wet.length = 0;
  }
  dispose(): void {
    this.clear(); this.group.removeFromParent(); this.marks.dispose();
    for (const s of [this.set2.big, this.set2.small]) for (const g of Object.values(s)) g.dispose();
    this.map = null; this.props = null;
  }
}
const UP = new THREE.Vector3(0, 1, 0), QY = new THREE.Quaternion(), M2 = new THREE.Matrix4(), LOCK_Y = 0.92;
