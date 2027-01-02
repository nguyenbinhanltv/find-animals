// What people put out for the season: a pot on the fire, straw on the path, lanterns, racks of hay. For show only: nobody can bump into it.
// So it stands where nobody gets to: behind a fence, higher than anybody reaches, or flatter than a thumb. tests/unit/season-props.test.ts measures every corner of it.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BARN_DOOR, GATE, getMap, rotX, rotZ, type Kind, type Yard } from '../../shared/map.ts';
import { clamp, lerp, Rng, TAU } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { Kit, type PartName } from './farm-kit.ts';
import { PAINT, patchPaint } from './paint.ts';
import { SUN_DIR } from './sky.ts';

// ------------------------------------------------------------------ where things stand
/** Node in `<season>.glb`, x, z, turn, height, size, and how far it leans to its left. */
type Put = readonly [node: string, x: number, z: number, rot?: number, y?: number, s?: number, lean?: number];
export interface Stand { node: string; at: THREE.Matrix4 }

const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;
/** On the ground, and therefore outside the fence, or flat. One list for each yard; the side it turns to us comes first. */
const GROUND: Record<Season, readonly (readonly Put[])[]> = {
  summer: [
    [['straw', 0.9, 7.5, 1.42], ['straw', -2.3, -3.3, 0.12, 0, 0.72], ['jar', -14.6, 6.6, E]],
    [['straw', 0.9, 7.5, 1.42], ['straw', -2.3, -3.3, 0.12, 0, 0.72], ['straw', -32, 9.1, 0.5, 0, 0.72], ['jar', -39.3, 5, E], ['jar', -13.4, 31.1, N]],
    [['straw', 0.9, 7.5, 1.42], ['straw', -2.3, -3.3, 0.12, 0, 0.72], ['straw', -32, 9.1, 0.5, 0, 0.72], ['straw', -39, 4.6, 1.5, 0, 0.72], ['jar', -49.5, 10.3, E], ['jar', 49.5, 6, W]],
  ],
  autumn: [
    [['sheaf', -14.6, 5.2, 0.4], ['sheaf', -15.8, 6.3, 1.9], ['sheaf', -14.7, 7.6, 3]],
    [['sheaf', -39.4, -9.6, 0.4], ['sheaf', -40.6, -10.8, 1.9], ['sheaf', -39.6, -12.1, 3], ['sheaf', -39.5, 11.7, 2], ['sheaf', -13.2, 31.4, 1], ['sheaf', -14.6, 32.1, 2.2], ['sheaf', 39.5, -16.6, 0.2], ['sheaf', 40.6, -17.7, 1.2]],
    [['sheaf', -49.6, 1.9, 0.4], ['sheaf', -50.9, 0.9, 1.9], ['sheaf', -49.7, -0.4, 3], ['sheaf', -49.8, 9.9, 2], ['sheaf', -21, 39.5, 1], ['sheaf', -22.4, 40.3, 2.2], ['sheaf', 49.6, -12.4, 0.2], ['sheaf', 50.7, -13.6, 1.2], ['sheaf', -29, -39.6, 0.9], ['sheaf', -30.4, -40.4, 2.9]],
  ],
  winter: [
    [['hayRack', -15.5, 8.3, E + 0.06], ['husks', -15.2, 4.9, E]],
    [['hayRack', -39.9, 12.6, E - 0.1], ['husks', -40.1, 4.4, E], ['hayRack', -14.8, 31.7, N + 0.1], ['husks', 40.1, -15.4, W]],
    [['hayRack', -50, 7.3, E - 0.08], ['husks', -50.1, 1.4, E], ['hayRack', -22.2, 40.2, N + 0.12], ['husks', 50.1, -13, W]],
  ],
  spring: [
    [['cakePot', -15.3, 5.5, E], ['stand', -15.3, 9, E - 0.08]],
    [['cakePot', -40.2, 4, E], ['stand', -39.9, 12.4, E - 0.1], ['cakePot', 40, -15.2, W]],
    [['cakePot', -50.2, 1.4, E], ['stand', -49.9, 7.3, E - 0.08], ['cakePot', -22.4, 40, N]],
  ],
};
/** What the flower seller sells, in the space of her table. */
const WARES: readonly Put[] = [['peach', -0.78, 0.02, 0.3, 1.2], ['peach', 0.78, 0.02, 2.2, 1.2], ['kumquat', -0.28, -0.05, 0.4, 0.8, 0.82], ['kumquat', 0.3, -0.08, 2, 0.8, 0.74], ['kumquat', -1.72, 0.12, 0.2], ['kumquat', 1.74, 0.06, 1.4, 0, 1.06]];
/** Tied to the gate and the barn, out of everybody's reach: this is what one sees from the yard. */
const HIGH: Record<Season, readonly Put[]> = {
  summer: [],
  autumn: [
    ['starRed', GATE.x - 3.42, GATE.z + 0.3, 0.15, 3.97], ['starGold', GATE.x + 3.42, GATE.z + 0.3, -0.12, 3.97],
    // The hoist of the barn has a hook, and one evening a year nobody needs it for hay.
    ['starRed', BARN_DOOR.x + 0.84, BARN_DOOR.z, E - 0.2, 5.42, 1.75],
    ...[-3.1, -2.2, -1.3, -0.4, 0.5, 1.4, 2.3, 3.1].map((z, i): Put => ['bunch', BARN_DOOR.x + 0.24, BARN_DOOR.z + z, i * 2.1, 3.5 + (i % 3) * 0.015]),
  ],
  winter: [['hayBundle', BARN_DOOR.x + 0.84, BARN_DOOR.z, 0.5, 5.42]],
  spring: [
    ['peach', GATE.x - 3.14, GATE.z + 0.1, 0.4, 2.42, 1.25, 0.5], ['peach', GATE.x + 3.14, GATE.z + 0.1, 2.5, 2.42, 1.25, -0.5],
    ['kumquat', GATE.x - 1.5, GATE.z, 0.1, 4.25], ['kumquat', GATE.x + 1.5, GATE.z, -0.2, 4.25],
    ['peach', BARN_DOOR.x + 0.12, BARN_DOOR.z - 0.72, 1.1, 4.3, 1.1, -0.62], ['peach', BARN_DOOR.x + 0.12, BARN_DOOR.z + 0.72, 1.9, 4.3, 1.1, -0.62],
  ],
};
/** The hook of a bamboo pole: how far out, how high. */
const HOOK = { out: 0.43, y: 3.43 } as const;
const STARS = ['starRed', 'starGold', 'starGreen'] as const;

const put = ([node, x, z, rot = 0, y = 0, s = 1, lean = 0]: Put): Stand => ({ node, at: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, lean, lean ? 'ZYX' : 'YXZ')), new THREE.Vector3(s, s, s)) });

/** Everything that is out in a season, as plain data. The same for everybody, whoever they are. */
export function layout(season: Season, yard: Yard): Stand[] {
  const map = getMap(yard), t = map.tower, out = [...GROUND[season][yard], ...HIGH[season]].map(put);
  for (const s of out.filter((q) => q.node === 'stand')) out.push(...WARES.map((w) => { const q = put(w); q.at.premultiply(s.at); return q; }));
  if (season === 'winter') out.push(put(['hayLoft', t.x, t.z, t.yaw]));
  if (season !== 'autumn') return out;
  let n = 0;
  const star = (x: number, y: number, z: number, rot: number, s = 1): void => { out.push(put([STARS[n++ % STARS.length], x, z, rot, y, s])); };
  const pole = (x: number, z: number, rot: number): { x: number; y: number; z: number } => { out.push(put(['pole', x, z, rot])); return { x: x + rotX(HOOK.out, 0, rot), y: HOOK.y, z: z + rotZ(HOOK.out, 0, rot) }; };
  // On the rails beside the gate, where there is no hole for anybody to slip through. Only on the left: on the right they would hang before the eyes of whoever is up in the tower.
  for (const [x, rot] of [[-5.36, 0.3], [-7.22, N + 0.2]] as const) { const h = pole(GATE.x + x, GATE.z, rot); star(h.x, h.y, h.z, x * 0.03); }
  for (const a of [1, 3, 5, 7]) star(t.x + Math.sin(a * Math.PI / 4) * 1.8, 2.94, t.z + Math.cos(a * Math.PI / 4) * 1.8, a * Math.PI / 4, 0.75);
  if (!yard) return out;
  // Across the market, from stall to stall.
  const at = (kind: Kind, i: number, lx: number): { x: number; z: number } => { const o = map.objects.filter((q) => q.kind === kind)[i]; return { x: o.x + rotX(lx, 0.45, o.rot), z: o.z + rotZ(lx, 0.45, o.rot) }; };
  for (const [p, q, k] of [[at('stallRed', 0, -1.38), at('stallBlue', 0, 1.38), 3], [{ x: -41, z: 7.4 }, at('stallBlue', 0, -1.38), 4], [at('stallRed', 0, 1.38), at('stallRed', 1, -1.38), 4]] as const) {
    const yaw = Math.atan2(-(q.z - p.z), q.x - p.x), a = pole(p.x, p.z, yaw), b = pole(q.x, q.z, yaw + Math.PI), len = Math.hypot(b.x - a.x, b.z - a.z);
    const on = (u: number): THREE.Vector3 => new THREE.Vector3(lerp(a.x, b.x, u), a.y - 0.2 * 4 * u * (1 - u), lerp(a.z, b.z, u));
    for (let i = 0; i < k * 2; i++) {
      const c = on(i / (k * 2)), d = on((i + 1) / (k * 2)), l = c.distanceTo(d);
      out.push({ node: 'cord', at: new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().sub(c).divideScalar(l)), new THREE.Vector3(l, 1, 1)) });
      if (i % 2) star(c.x, c.y, c.z, yaw + (i - k) * 0.12 * (4 / len), 0.96);
    }
  }
  return out;
}

// ------------------------------------------------------------------ fire, smoke and shade
const enum Fx { Smoke, Steam, Flame, Halo, Shade }
/** kind, x, y, z in the space of its node, size. */
type Spark = readonly [kind: Fx, x: number, y: number, z: number, size: number];
const ring = (kind: Fx, n: number, r: number, y: number, size: number): Spark[] => Array.from({ length: n }, (_, i) => [kind, Math.sin(i / n * TAU + 0.2) * r, y, Math.cos(i / n * TAU + 0.2) * r, size * (0.8 + 0.4 * (i * 0.618 % 1))]);
const SPARKS: Record<string, readonly Spark[]> = {
  husks: [...Array.from({ length: 13 }, (): Spark => [Fx.Smoke, 0.05, 1.42, 0.05, 1]), ...ring(Fx.Smoke, 4, 0.4, 0.45, 0.4), [Fx.Halo, 0, 0.5, 0, 0.95]],
  cakePot: [...ring(Fx.Flame, 9, 0.34, 0.06, 0.42), ...ring(Fx.Flame, 5, 0.14, 0.06, 0.34), ...Array.from({ length: 8 }, (): Spark => [Fx.Steam, 0.28, 1.2, 0.2, 1]), ...Array.from({ length: 5 }, (): Spark => [Fx.Smoke, -0.3, 0.55, -0.35, 0.6]), [Fx.Halo, 0, 0.22, 0, 1]],
  starRed: [[Fx.Halo, 0, -0.41, 0, 0.62]], starGold: [[Fx.Halo, 0, -0.41, 0, 0.62]], starGreen: [[Fx.Halo, 0, -0.41, 0, 0.62]],
};
const GLOW: Record<string, string> = { starRed: '#ff6a3a', starGold: '#ffb53c', starGreen: '#8fd05a', husks: '#ff6a1e', cakePot: '#ff8a2a' };
/** What throws a shadow on the ground. What hangs high throws it somewhere else, and nobody has ever asked. */
const SHADY = new Set(['jar', 'sheaf', 'hayRack', 'husks', 'cakePot', 'stand']);
/** How much wind it catches for each metre away from where it is tied: down from a nail, or up from a pot. */
const LOOSE: Record<string, number> = { starRed: -0.32, starGold: -0.32, starGreen: -0.32, bunch: -0.3, hayBundle: -0.1, peach: 0.16, kumquat: 0.05, hayLoft: -0.05 };

const FX_VERT = /* glsl */`
attribute vec4 aWhat; // corner, kind, seed
attribute vec4 aHow;  // size, colour
uniform float uPaintTime; uniform float uNight; uniform vec3 uWind;
varying vec2 vU; varying vec4 vC; varying vec3 vK;
#include <fog_pars_vertex>
void main() {
  float kind = aWhat.z, seed = aWhat.w, size = aHow.x; vec3 p = position; vec2 u = aWhat.xy; vec4 mv;
  vU = u; vC = vec4( aHow.yzw, 1.0 ); vK = vec3( kind, seed, 0.0 );
  if ( kind > 3.5 ) {
    vC.a = u.x * 0.42 * ( 1.0 - uNight ); mv = viewMatrix * vec4( p, 1.0 );
  } else if ( kind > 2.5 ) {
    // By day a candle is a promise.
    vC.a = ( mix( 0.1, 0.62, uNight ) * ( 0.9 + 0.1 * sin( uPaintTime * 7.3 + seed * 50.0 ) * sin( uPaintTime * 4.1 + seed * 90.0 ) ) );
    mv = viewMatrix * vec4( p, 1.0 ); mv.xy += u * size;
  } else if ( kind > 1.5 ) {
    // A tongue of fire stands up straight and only turns to whoever looks.
    float beat = 0.8 + 0.2 * sin( uPaintTime * ( 6.0 + seed * 3.0 ) + seed * 60.0 );
    vec2 side = normalize( vec2( viewMatrix[ 0 ].x, viewMatrix[ 2 ].x ) );
    p.xz += side * u.x * size * 0.42; p.y += ( u.y * 0.5 + 0.5 ) * size * beat; mv = viewMatrix * vec4( p, 1.0 );
  } else {
    bool steam = kind > 0.5;
    float life = fract( uPaintTime * ( steam ? 0.3 : 0.105 ) * ( 0.85 + 0.3 * fract( seed * 7.0 ) ) + seed ), up = pow( life, 1.45 ) * ( steam ? 1.5 : 4.6 ) * size;
    p.y += up;
    p.xz += ( vec2( 0.22, - 0.1 ) + uWind.xy * uWind.z * 1.2 ) * pow( up, 1.25 ) * 0.5 + vec2( sin( up * 2.1 + seed * 40.0 + uPaintTime * 0.4 ), cos( up * 1.7 + seed * 70.0 ) ) * 0.05 * up;
    mv = viewMatrix * vec4( p, 1.0 ); mv.xy += u * ( steam ? mix( 0.13, 0.42, life ) : mix( 0.13, 0.78, pow( life, 0.9 ) ) * ( 0.6 + 0.4 * size ) );
    vC.a = smoothstep( 0.0, 0.12, life ) * ( steam ? 0.3 * ( 1.0 - life ) : 0.36 * pow( 1.0 - life, 1.2 ) ); vK.z = life;
  }
  gl_Position = projectionMatrix * mv;
  #ifdef USE_FOG
    vFogDepth = - mv.z;
  #endif
}`;
/** One blend for everything: what it gives off goes on top, what it takes away is alpha. So smoke, fire and shade are one draw. */
const FX_FRAG = /* glsl */`
uniform sampler2D uBrush; uniform float uPaintTime; uniform float uNight;
varying vec2 vU; varying vec4 vC; varying vec3 vK;
#include <common>
#include <fog_pars_fragment>
void main() {
  float a = vC.a, hide = 1.0; vec3 c = vC.rgb; float mist = 0.0;
  #ifdef USE_FOG
    mist = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  if ( vK.x > 3.5 ) { c = vec3( 0.035, 0.02, 0.045 ); a *= 1.0 - mist; }
  else if ( vK.x > 2.5 ) { float r = length( vU ), e = max( 0.0, 1.0 - r ); a *= e * e * ( 0.55 + 0.45 * e ); hide = 0.0; a *= 1.0 - 0.6 * mist; }
  else if ( vK.x > 1.5 ) {
    float y = vU.y * 0.5 + 0.5, lick = texture2D( uBrush, vec2( vU.x * 0.16 + vK.y * 3.0, y * 0.22 - uPaintTime * ( 0.5 + vK.y * 0.25 ) ) ).b - 0.5;
    float body = ( 1.0 - y ) * ( 0.35 + 1.1 * sqrt( max( 0.0, y ) ) ), d = abs( vU.x + lick * 1.1 * y ) - body * 0.82;
    a = smoothstep( 0.08, - 0.12, d ) * smoothstep( 0.0, 0.1, y );
    c = mix( vec3( 0.95, 0.16, 0.02 ), vec3( 1.0, 0.62, 0.12 ), smoothstep( 0.0, - 0.34, d ) * ( 1.15 - y ) ); hide = 0.72;
  } else {
    // Dabbed on with the same brush as the clouds.
    float r = length( vU ), rag = texture2D( uBrush, vU * 0.17 + vK.y * 5.0 + vec2( 0.0, - vK.z * 0.25 ) ).b - 0.5;
    a *= smoothstep( 1.0, 0.25, r + rag * 0.9 );
    #ifdef USE_FOG
      c = mix( c, fogColor, 0.3 + 0.6 * mist );
    #endif
    c *= 1.0 - 0.86 * uNight; a *= 1.0 - mist * uNight;
    if ( vK.x < 0.5 ) c += vec3( 0.5, 0.14, 0.02 ) * uNight * smoothstep( 0.14, 0.0, vK.z );
  }
  if ( a < 0.003 ) discard;
  gl_FragColor = vec4( linearToOutputTexel( vec4( c, 1.0 ) ).rgb * a, a * hide );
}`;

const KINDS_OF_SMOKE: readonly string[] = ['#d8cfc2', '#f4f0e8'];

/** Corners of the outline of what its shadow covers, sun and all. */
function outline(pts: readonly (readonly [number, number])[]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list: readonly (readonly [number, number])[]): [number, number][] => {
    const h: [number, number][] = [];
    for (const [x, z] of list) { while (h.length > 1) { const [a, b] = [h[h.length - 2], h[h.length - 1]]; if ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) > 1e-4) break; h.pop(); } h.push([x, z]); }
    h.pop(); return h;
  };
  return [...half(p), ...half([...p].reverse())];
}

interface Built { solid: THREE.BufferGeometry; fx: THREE.BufferGeometry | null; tris: number }

/** Copies every thing to its place. One geometry for what is solid, one for what is only light and smoke. */
function build(season: Season, yard: Yard, kit: Kit): Built {
  const stands = layout(season, yard), parts: { geo: THREE.BufferGeometry; s: Stand; lit: number }[] = [];
  for (const s of stands) {
    const a = kit.get(s.node as PartName), b = kit.get(`${s.node}Lit` as PartName);
    // Whatever the file does not have is simply not put out.
    if (a.real) parts.push({ geo: a.geo, s, lit: 0 });
    if (b.real) parts.push({ geo: b.geo, s, lit: s.node.startsWith('star') ? 1 : 2 });
  }
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), lit = new Uint8Array(nv * 2), idx = new Uint32Array(ni), rng = new Rng(31), v = new THREE.Vector3(), m3 = new THREE.Matrix3();
  const P: number[] = [], A: number[] = [], H: number[] = [], I: number[] = [], tint = new THREE.Color();
  const quad = (q: THREE.Vector3, kind: Fx, seed: number, size: number, c: THREE.Color): void => { const k = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(q.x, q.y, q.z); A.push(x, y, kind, seed); H.push(size, c.r, c.g, c.b); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  let v0 = 0, i0 = 0;
  for (const { geo, s, lit: glow } of parts) {
    const Q = geo.attributes.position, M = geo.attributes.normal, K = geo.attributes.color, X = geo.index!.array, y0 = s.at.elements[13], loose = LOOSE[s.node] ?? 0, tone = 0.95 + rng.next() * 0.09, warm = rng.range(-0.03, 0.03), cast: [number, number][] = [];
    m3.getNormalMatrix(s.at);
    for (let i = 0; i < Q.count; i++) {
      const a = (v0 + i) * 3, b = (v0 + i) * 4;
      v.fromBufferAttribute(Q, i).applyMatrix4(s.at).toArray(pos, a);
      if (!glow && SHADY.has(s.node)) cast.push([v.x - v.y * SUN_DIR.x / SUN_DIR.y, v.z - v.y * SUN_DIR.z / SUN_DIR.y]);
      const give = loose ? clamp((v.y - y0) * loose, 0, 0.5) : 0;
      v.fromBufferAttribute(M, i).applyMatrix3(m3).normalize(); nor[b] = v.x * 126; nor[b + 1] = v.y * 126; nor[b + 2] = v.z * 126;
      col[b] = clamp(K.getX(i) * tone * (1 + warm), 0, 1) * 65535; col[b + 1] = clamp(K.getY(i) * tone, 0, 1) * 65535; col[b + 2] = clamp(K.getZ(i) * tone * (1 - warm), 0, 1) * 65535; col[b + 3] = give * 65535;
      lit[(v0 + i) * 2] = glow === 1 ? 60 : glow === 2 ? 230 : 0; lit[(v0 + i) * 2 + 1] = glow ? 255 : 0;
    }
    for (let i = 0; i < X.length; i++) idx[i0 + i] = X[i] + v0;
    v0 += Q.count; i0 += X.length;
    if (cast.length) {
      // Soft at the edge: a rim of nothing round a middle of shade.
      const o = outline(cast), cx = o.reduce((t, q) => t + q[0], 0) / o.length, cz = o.reduce((t, q) => t + q[1], 0) / o.length, k = P.length / 3, n = o.length;
      const corner = (x: number, z: number, on: number): void => { P.push(x, 0.014, z); A.push(on, 0, Fx.Shade, 0); H.push(1, 0, 0, 0); };
      corner(cx, cz, 1);
      for (const r of [-0.16, 0.14]) for (const [x, z] of o) { const d = Math.hypot(x - cx, z - cz) || 1, f = Math.max(0.2, 1 + r / d); corner(cx + (x - cx) * f, cz + (z - cz) * f, r < 0 ? 1 : 0); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b, c, d] = [k + 1 + i, k + 1 + j, k + 1 + n + i, k + 1 + n + j]; I.push(k, b, a, a, b, c, b, d, c); }
    }
  }
  for (const s of stands) for (const [i, [kind, x, y, z, size]] of (SPARKS[s.node] ?? []).entries()) {
    const sc = Math.hypot(s.at.elements[0], s.at.elements[2]), n = kind === Fx.Steam ? 8 : kind === Fx.Smoke ? 13 : 1;
    tint.set(kind < Fx.Flame ? KINDS_OF_SMOKE[kind] : GLOW[s.node]);
    // Puffs come one after another, in step with nobody.
    quad(v.set(x, y, z).applyMatrix4(s.at), kind, kind < Fx.Flame ? (i / n + rng.next() * 0.04) % 1 : rng.next(), size * sc, tint);
  }
  const solid = new THREE.BufferGeometry();
  solid.setAttribute('position', new THREE.BufferAttribute(pos, 3)); solid.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); solid.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); solid.setAttribute('aLit', new THREE.BufferAttribute(lit, 2, true)); solid.setIndex(new THREE.BufferAttribute(idx, 1));
  solid.computeBoundingSphere();
  if (!I.length) return { solid, fx: null, tris: ni / 3 };
  const fx = new THREE.BufferGeometry();
  fx.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fx.setAttribute('aWhat', new THREE.Float32BufferAttribute(A, 4)); fx.setAttribute('aHow', new THREE.Float32BufferAttribute(H, 4)); fx.setIndex(I);
  // Smoke goes up and a little to the side.
  fx.computeBoundingSphere(); fx.boundingSphere!.radius += 5;
  return { solid, fx, tris: ni / 3 + I.length / 3 };
}

/** One corner three times: nothing to see, but the renderer has to write both programs for it. */
function nothing(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  // The same kinds of numbers as the real thing, or it would be another program.
  for (const [n, a] of [['position', new THREE.Float32BufferAttribute(9, 3)], ['normal', new THREE.BufferAttribute(new Int8Array(12), 4, true)], ['color', new THREE.BufferAttribute(new Uint16Array(12), 4, true)], ['aLit', new THREE.BufferAttribute(new Uint8Array(6), 2, true)], ['aWhat', new THREE.Float32BufferAttribute(12, 4)], ['aHow', new THREE.Float32BufferAttribute(12, 4)]] as const) g.setAttribute(n, a);
  g.setIndex([0, 1, 2]);
  return g;
}

/** The brush of the farm, plus a candle. */
function litPaint(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.name = 'season props'; mat.defines = { ...mat.defines, SWAY_ATTR: '' };
  mat.customProgramCacheKey = () => 'season props';
  mat.onBeforeCompile = (s) => {
    patchPaint(s, 0.8, 0.6);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLit;\nvarying vec2 vLit;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vLit = aLit * ( 0.93 + 0.07 * sin( uPaintTime * 8.0 + floor( position.x ) * 2.3 ) * sin( uPaintTime * 5.1 + floor( position.z ) * 1.7 ) );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLit;')
      // It shines from behind its own paint, by day a little, and in the dark one sees it from afar. It lights up nobody else.
      .replace('#include <envmap_fragment>', `if ( vLit.y > 0.0 ) {
  outgoingLight += ( vColor.rgb * 1.15 + vec3( 0.09, 0.035, 0.0 ) ) * mix( vLit.x, vLit.y, uNight ); gTorch = max( gTorch, vLit.y * uNight * 0.45 );
}
#include <envmap_fragment>`);
  };
  return mat;
}

// ------------------------------------------------------------------ on stage
/** Frames until the title page is up. Nothing is fetched before that. */
const CURTAIN = 3;

export class SeasonProps {
  /** Always the same two draws, whatever the season. Both are seen once behind the loading curtain, so nobody waits for a shader later. */
  private readonly solid = new THREE.Mesh(nothing(), litPaint());
  private readonly fx = new THREE.Mesh(this.solid.geometry, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uBrush: PAINT.uBrush, uPaintTime: PAINT.uPaintTime, uNight: PAINT.uNight, uWind: PAINT.uWind }, vertexShader: FX_VERT, fragmentShader: FX_FRAG,
    transparent: true, depthWrite: false, toneMapped: false, fog: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  private readonly kits = new Map<Season, Kit>();
  private readonly asked = new Set<Season>();
  private readonly built = new Map<string, Built>();
  private curtain = CURTAIN;
  private now: { s: Season; yard: Yard } | null = null;

  constructor(private readonly scene: THREE.Scene, private readonly load: (s: Season) => Promise<GLTF | null>) {
    for (const m of [this.solid, this.fx]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); }
    // Their shade is painted on the ground with the rest of the fx: the sun would need a third draw for it.
    this.solid.name = 'season props'; this.solid.receiveShadow = true; this.fx.name = 'season fx'; this.fx.renderOrder = 3;
  }
  /** Nobody waits for it: what has not arrived yet turns up when it does. */
  set(s: Season, yard: Yard): void { this.now = { s, yard }; if (!this.curtain) this.show(); }
  update(_dt: number, _time: number, _dark: number): void { if (this.curtain && !--this.curtain) this.show(); }
  /** For whoever counts: triangles that are out. */
  get tris(): number { return this.now && this.solid.visible ? this.built.get(this.now.s + this.now.yard)?.tris ?? 0 : 0; }

  private show(): void {
    if (!this.now) return;
    const { s, yard } = this.now, kit = this.kits.get(s), key = s + yard;
    let b = this.built.get(key);
    if (!b && kit) this.built.set(key, b = build(s, yard, kit));
    this.solid.visible = !!b; this.fx.visible = !!b?.fx;
    if (b) { this.solid.geometry = b.solid; this.solid.frustumCulled = true; if (b.fx) { this.fx.geometry = b.fx; this.fx.frustumCulled = true; } return; }
    if (this.asked.has(s)) return;
    this.asked.add(s);
    // A file that did not come is asked for again the next time its season does. Until then the farm is a little emptier.
    void this.load(s).catch(() => null).then((g) => { this.asked.delete(s); if (!g) return; this.kits.set(s, new Kit([g.scene])); if (this.now?.s === s) this.show(); });
  }
}
