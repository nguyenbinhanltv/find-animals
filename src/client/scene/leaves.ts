// Heaps of leaves. From afar they hide whoever is in them, from close by they give way to the eye, just like the rules say.
// The rules know a heap as a drum (LEAF) of which one can look through so many metres. So every leaf is drawn with the depth of the
// point that far into the drum: what is nearer shows, what is deeper does not. Picture and camera cannot disagree about a tail.
import * as THREE from 'three';
import { LEAF, LEAVES as PLACES, type Collider } from '../../shared/map.ts';
import { Rng, smooth, TAU } from '../../shared/math.ts';
import { CLEAR } from './farm-static.ts';
import { lin } from './fx.ts';
import { patchPaint } from './paint.ts';

/** The heap as it is drawn: a loaf, a little wider than the rule at the foot, because nothing that is raked stands up straight. */
const FOOT = 1.3, TOP = LEAF.h + 0.015, ROUND = 3.4;
/** Height of the heap so far from its middle. */
export const heapY = (r: number): number => TOP * Math.sqrt(Math.max(0, 1 - (Math.max(0, r) / FOOT) ** ROUND));
/** A single leaf hides what lies at least this share of LEAF.see behind the edge of the heap; all of them together hide what lies deeper than all of it. */
export const THIN = 0.3;
/** Nobody has to do anything for a heap to breathe: so much (m), so fast (rad/s). Every heap does, every day. */
const BREATH = 0.016, PACE = 1.9;
/** As many heaps as the farm can have. A heap that hides somebody and is not drawn would be a hole in the world. */
const HEAPS = PLACES.length, LEAVES = 620, STRAY = 80;
const LEAFY = ['#c9772a', '#b4531f', '#dba63c', '#9a5a2b', '#cc8a34', '#a8471d', '#8c6a35', '#e0b652'].map(lin);

/** Somebody on the move: where, and how fast. Nothing else is known here, and nothing else is asked. */
export interface Stirrer { x: number; z: number; speed: number }
/** How hard somebody of this speed shakes a heap. Whoever lies still does not, whoever that is. */
export const stirs = (speed: number): number => (speed > 0.12 ? Math.min(1, 0.42 + speed * 0.22) : 0);

/** One heap, once: a brown loaf, leaves all over it, and a few that got away. */
function rake(): THREE.BufferGeometry {
  const rng = new Rng(1411), pos: number[] = [], nor: number[] = [], col: number[] = [], own: number[] = [], mid: number[] = [], idx: number[] = [];
  const put = (x: number, y: number, z: number, n: readonly number[], c: readonly number[], k: number, hop: number, seed: number, m: readonly number[] = [0, -1, 0]): number => { mid.push(...m); pos.push(x, y, z); nor.push(...n); col.push(c[0] * k, c[1] * k, c[2] * k, 1); own.push(hop, seed); return pos.length / 3 - 1; };
  // Lumps, or it would be a cake.
  const lump = (a: number, r: number): number => 1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7 + r * 4), slope = (r: number): number => (heapY(r + 0.02) - heapY(r - 0.02)) / 0.04;
  const upAt = (a: number, r: number): [number, number, number] => { const s = Math.max(-2.2, slope(Math.min(r, FOOT - 0.03))), l = Math.hypot(1, s); return [-Math.cos(a) * s / l, 1 / l, -Math.sin(a) * s / l]; };
  /** Evenly down the side: so far from the middle is the heap, when it is that much of the way down. */
  const flank = (k: number): number => { const y = heapY(0.95) * (1 - k * 0.97) / TOP; return FOOT * (1 - y * y) ** (1 / ROUND); };
  const RINGS = [0, 0.35, 0.65, 0.88, 1.04, 1.15, 1.23, FOOT], SIDES = 26;
  for (const [i, r] of RINGS.entries()) for (let j = 0; j < SIDES; j++) { const a = j / SIDES * TAU, q = r * lump(a, r), y = heapY(r) * 0.97 - 0.03; put(Math.cos(a) * q, y, Math.sin(a) * q, upAt(a, r), rng.pick(LEAFY), 0.5 + 0.2 * smooth(y / 0.5), 0, 1); if (i && j < SIDES) { const o = (i - 1) * SIDES, k = (j + 1) % SIDES; idx.push(o + j, o + k, o + SIDES + j, o + k, o + SIDES + k, o + SIDES + j); } }
  for (let i = 0; i < LEAVES + STRAY; i++) {
    const stray = i >= LEAVES, a = rng.next() * TAU, seed = rng.next();
    // Evenly over the slopes, too, which are most of what one sees from a distance.
    const t = rng.next(), r = stray ? rng.range(1.2, 1.2 + 0.75 * rng.next()) : t < 0.42 ? Math.sqrt(t / 0.42) * 0.95 : flank((t - 0.42) / 0.58);
    const up = stray ? [0, 1, 0] as const : upAt(a, r), q = r * (stray ? 1 : lump(a, r)), cx = Math.cos(a) * q, cz = Math.sin(a) * q, cy = stray ? rng.range(0.012, 0.03) : heapY(r) + rng.range(-0.01, 0.025);
    const c = rng.pick(LEAFY), shade = (stray ? 0.92 : 0.62 + 0.38 * smooth(cy / 0.42)) * rng.range(0.88, 1.12), len = rng.range(0.075, 0.125), wide = len * rng.range(0.5, 0.66), spin = rng.next() * TAU;
    // Lying on the heap, more or less: an axis along the leaf and one across, both a little out of the plane.
    const e1 = new THREE.Vector3(Math.cos(spin), 0, Math.sin(spin)), n = new THREE.Vector3(...up), lean = stray ? 0.12 : 0.55;
    n.x += rng.range(-lean, lean); n.y += rng.range(-lean * 0.4, lean); n.z += rng.range(-lean, lean); n.normalize();
    e1.addScaledVector(n, -e1.dot(n)).normalize(); const e2 = new THREE.Vector3().crossVectors(n, e1), hop = stray ? 0.25 * rng.next() : rng.next(), m = n.clone().lerp(new THREE.Vector3(...up), 0.6).normalize().toArray();
    const at = (l: number, w: number, h: number, k: number): number => put(cx + e1.x * l * len + e2.x * w * wide + n.x * h, cy + e1.y * l * len + e2.y * w * wide + n.y * h, cz + e1.z * l * len + e2.z * w * wide + n.z * h, m, c, shade * k, hop, seed, [cx, cy, cz]);
    // Two halves that meet in a fold; one of them is in the light.
    const fold = len * 0.16;
    for (const s of [1, -1]) { const k = s > 0 ? 1.06 : 0.84, p = [at(-1, 0, 0, k), at(-0.3, s, fold, k), at(0.45, s * 0.78, fold, k), at(1, 0, 0, k)]; idx.push(p[0], p[1], p[2], p[0], p[2], p[3]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 2)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 3));
  g.setIndex(idx);
  return g;
}

const f = (n: number): string => n.toFixed(4);
/** How open it is so far beside the tail. A buffalo needs a bigger hole than a hen, and a longer boom. */
const HOLE_GLSL = 'float hole( float off, float boom ) { float r = 0.12 + 0.15 * boom; return 1.0 - smoothstep( r * 0.7, r * 1.25, off ); }\n';
const VERT_PARS = /* glsl */`
attribute vec2 aOwn;    // how readily it jumps (0: it is the heap itself), a number of its own
attribute vec3 aMid;    // where this leaf is; below ground: no leaf
attribute vec3 aStir;   // who is in there: x, z, and how wildly
varying vec3 vHeap;     // middle of the heap, and the number
varying float vMine;    // whether the tail this lens hangs behind is in this heap
varying vec3 vTail;     // and where
uniform float uClear;
${HOLE_GLSL}`;
const VERT_MOVE = /* glsl */`
{
  vec2 mid = instanceMatrix[ 3 ].xz, here = ( instanceMatrix * vec4( position, 1.0 ) ).xz;
  float high = smoothstep( 0.02, 0.5, position.y );
  // Every heap breathes. It means nothing, and that is the point of it.
  transformed.y += ${f(BREATH)} * high * sin( uPaintTime * ${f(PACE)} + mid.x * 1.3 + mid.y * 0.7 );
  float stir = aStir.z * smoothstep( 1.05, 0.2, distance( here, aStir.xy ) );
  if ( stir > 0.01 ) {
    float beat = uPaintTime * ( 1.7 + aOwn.y ) + aOwn.y * 7.0, leap = fract( beat ), jump = aOwn.x * aOwn.x;
    transformed.y += stir * ( 0.03 * high * sin( uPaintTime * 21.0 + position.x * 9.0 + position.z * 7.0 ) + jump * 2.9 * leap * ( 1.0 - leap ) * ( 0.5 + 0.5 * aOwn.y ) );
    vec2 off = vec2( sin( aOwn.y * 40.0 + floor( beat ) ), cos( aOwn.y * 40.0 + floor( beat ) * 1.7 ) );
    transformed.xz += stir * off * ( 0.02 * sin( uPaintTime * 17.0 + aOwn.y * 30.0 ) + jump * 0.34 * leap );
  }
  vHeap = vec3( mid, aOwn.y );
  vTail = cameraPosition - uClear * vec3( viewMatrix[ 0 ].z, viewMatrix[ 1 ].z, viewMatrix[ 2 ].z ); vTail.y = 0.24;
  vMine = uClear > 0.0 ? smoothstep( ${f(LEAF.r + 0.45)}, ${f(LEAF.r)}, distance( vTail.xz, mid ) ) : 0.0;
  if ( vMine > 0.0 && aMid.y > 0.0 ) {
    // Whoever hides looks over a tail. Most of the leaves between the two step aside, each of them whole, and a few stay, so that one knows one is covered.
    vec3 off = ( instanceMatrix * vec4( aMid, 1.0 ) ).xyz - cameraPosition; float far = length( off );
    if ( far < uClear && vMine * hole( length( cross( vTail - cameraPosition, off / far ) ), uClear ) * 0.88 > fract( aOwn.y * 17.0 ) ) transformed = vec3( 0.0, -50.0, 0.0 );
  }
}
`;
const FRAG_PARS = /* glsl */`
uniform float uClear;
uniform mat4 projectionMatrix;
varying vec3 vHeap;
varying float vMine;
varying vec3 vTail;
${HOLE_GLSL}`;
/** The loaf under the leaves has no pieces to step aside. It gets thin, like the corn does. */
const FRAG_CLEAR = /* glsl */`
  if ( vMine > 0.0 ) {
    float far = length( vViewPosition ), open = vMine * hole( length( cross( vTail - cameraPosition, normalize( vPaintW - cameraPosition ) ) ), uClear ) * smoothstep( uClear * 1.1, uClear * 0.95, far );
    if ( vHeap.z > 0.999 && open > fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) ) discard;
  }
`;
/**
 * How far away a leaf counts as being, for whatever is behind it. Plain numbers again, so that a test can hold the lines the card runs
 * against the rule (raycast in shared/collide.ts). In: the lens (ex ey ez), the unit ray (rx ry rz), the middle of the heap (hx hz),
 * metres to the leaf, and its own number. Out: deep.
 */
export const DEEP = /* glsl */`
  float a = max( 1e-6, rx * rx + rz * rz ), b = ( ex - hx ) * rx + ( ez - hz ) * rz, disc = b * b - a * ( ( ex - hx ) * ( ex - hx ) + ( ez - hz ) * ( ez - hz ) - ${f(LEAF.r * LEAF.r)} );
  // What sticks out of the drum hides nobody the rules can see: whoever is right behind it shows, and only the yard behind that does not.
  float deep = leaf + 0.45 * own;
  if ( disc > 0.0 ) {
    // Into the drum through the side, or else through the lid.
    float root = sqrt( disc ), side = max( 0.0, ( - b - root ) / a ), lid = ry < - 1e-4 ? ( ${f(LEAF.h)} - ey ) / ry : 1e5;
    float into = ey + ry * side > ${f(LEAF.h)} ? lid : side;
    float through = ( - b + root ) / a - into;
    if ( through > 0.0 ) deep = max( leaf, into + ${f(LEAF.see)} * mix( ${f(THIN)}, 1.0, own ) + 0.01 * ( leaf - into ) + ( through < ${f(LEAF.see)} ? 0.45 * own : 0.0 ) );
  }
  // Not into the ground, though.
  if ( ry < - 1e-4 ) deep = min( deep, max( leaf, ( 0.03 - 0.024 * own - ey ) / ry ) );
`;
const FRAG_DEPTH = /* glsl */`
{
  vec3 ray = vPaintW - cameraPosition; float leaf = length( ray ); ray /= leaf;
  float ex = cameraPosition.x, ey = cameraPosition.y, ez = cameraPosition.z, rx = ray.x, ry = ray.y, rz = ray.z, hx = vHeap.x, hz = vHeap.y, own = vHeap.z;
${DEEP}
  float back = - deep * dot( ray, vec3( viewMatrix[ 0 ].z, viewMatrix[ 1 ].z, viewMatrix[ 2 ].z ) );
  gl_FragDepth = 0.5 + 0.5 * ( projectionMatrix[ 2 ].z * - back + projectionMatrix[ 3 ].z ) / back;
}
`;

export class LeafPiles {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly stir = new THREE.InstancedBufferAttribute(new Float32Array(HEAPS * 3), 3);
  private heaps: readonly Collider[] = [];

  constructor(private readonly scene: THREE.Scene) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.name = 'leaf heaps';
    mat.onBeforeCompile = (s) => {
      patchPaint(s, 2.2, 0.6);
      s.uniforms.uClear = CLEAR;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <project_vertex>', `${VERT_MOVE}\n#include <project_vertex>`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_CLEAR}`)
        // A leaf is lit like the heap it lies on, whichever side is up.
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${FRAG_DEPTH}`);
    };
    const geo = rake(); this.stir.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aStir', this.stir);
    this.mesh = new THREE.InstancedMesh(geo, mat, HEAPS);
    this.mesh.name = 'leaf heaps'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.mesh.count = 0; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Nothing in the list: another season. */
  set(heaps: readonly Collider[]): void {
    const { mesh } = this, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    this.heaps = heaps; this.stir.array.fill(0); this.stir.needsUpdate = true;
    // The same heap everywhere, each facing its own way.
    this.heaps.forEach((h, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(h.x, 0, h.z), q.setFromAxisAngle(up, i * 2.4), one)));
    mesh.instanceMatrix.needsUpdate = true; mesh.count = this.heaps.length; mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.computeBoundingSphere();
  }

  /** `list`: everybody who moves about. They shake the heap they are in; whoever lies in one has a heap that breathes, and so has nobody. */
  update(dt: number, _time: number, _camera: THREE.Camera, list: readonly Stirrer[]): void {
    if (!this.mesh.visible) return;
    const s = this.stir.array as Float32Array, ebb = Math.exp(-dt * 3.2);
    let on = false;
    this.heaps.forEach((h, i) => {
      const o = i * 3; let wild = s[o + 2] * ebb;
      for (const a of list) {
        const k = stirs(a.speed);
        if (k < wild || !k || (a.x - h.x) ** 2 + (a.z - h.z) ** 2 > (LEAF.r + 0.2) ** 2) continue;
        wild = k; s[o] = a.x; s[o + 1] = a.z; on = true;
      }
      if (wild < 0.01) wild = 0;
      if (wild !== s[o + 2]) { s[o + 2] = wild; on = true; }
    });
    if (on) this.stir.needsUpdate = true;
  }

  dispose(): void { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
