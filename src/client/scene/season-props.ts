// What people put out for the season: hay on the path, lemonade, pumpkins with faces, a fire in a barrel, tulips. For show only: nobody can bump into it.
// So it stands where nobody gets to: behind a fence, higher than anybody reaches, or flatter than a thumb. tests/unit/season-props.test.ts measures every corner of it.
// The one exception is the small fires of the winter, because the herd lies down round them: lower than a hen, and see-through above that.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { EMBERS } from '../../shared/habits.ts';
import { BARN_DOOR, GATE, getMap, HOUSE, rotX, rotZ, type FarmMap, type Kind, type Yard } from '../../shared/map.ts';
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
/** Things that are only ever seen together, in a space of their own. The front is +z. */
const SETS: Record<string, readonly Put[]> = {
  harvest: [['shock', -1.45, -0.35, 0.4], ['strawBale', 0.12, 0.05, -0.06], ['jackBig', -0.12, 0.06, 0.14, 0.6], ['jackTall', 0.52, 0.02, -0.25, 0.6, 0.86], ['jackTall', -0.72, 0.62, N + 0.1, 0, 0.94, 0.05], ['sheaf', 1.3, -0.2, 0.5], ['sheaf', 1.86, 0.2, -0.4, 0, 0.92]],
  flowers: [
    ['flowerCart', 0, 0],
    ['tulipsPink', -0.72, -0.2, 0.05, 1.04], ['daffodils', 0, -0.2, -0.04, 1.04], ['tulipsRed', 0.72, -0.2, 0.06, 1.04],
    ['tulipsRed', -0.76, 0.22, N + 0.04, 0.735], ['tulipsPink', -0.06, 0.22, N, 0.735], ['daffodils', 0.64, 0.22, 0.03, 0.735],
    ['pail', 0.3, 0.7, 0.6], ['pail', 1.32, 0.56, 2.4, 0, 1.08], ['pail', -1.22, 0.74, 4, 0, 0.92],
  ],
};
/** On the ground, and therefore outside the fence, or flat. One list for each yard; the side it turns to us comes first. */
const GROUND: Record<Season, readonly (readonly Put[])[]> = {
  summer: [
    [['hayRows', 0.9, 7.5, 1.42], ['hayRows', -2.3, -3.3, 0.12, 0, 0.72], ['rainBarrel', -14.5, 4.6, E - 0.3], ['lemonade', -14.9, 7.6, E]],
    [['hayRows', 0.9, 7.5, 1.42], ['hayRows', -2.3, -3.3, 0.12, 0, 0.72], ['hayRows', -32, 9.1, 0.5, 0, 0.72], ['lemonade', -38.9, 4, E - 0.05], ['rainBarrel', -38.8, 11.9, E - 0.3], ['rainBarrel', -13.4, 31.45, N], ['lemonade', 40.1, -15.4, W]],
    [['hayRows', 0.9, 7.5, 1.42], ['hayRows', -2.3, -3.3, 0.12, 0, 0.72], ['hayRows', -32, 9.1, 0.5, 0, 0.72], ['hayRows', -39, 4.6, 1.5, 0, 0.72], ['lemonade', -50.6, 3.6, E], ['rainBarrel', -50.55, 8.4, E - 0.3], ['lemonade', -22.4, 36.6, N], ['rainBarrel', 48.55, 6, W - 0.3]],
  ],
  autumn: [
    [['harvest', -14.6, 6.5, E], ['sheaf', -15.9, 9.3, 2], ['sheaf', -14.9, 9.6, 1]],
    [['harvest', -38.9, 4.7, E], ['shock', -39.1, 12.3, 1], ['harvest', -14, 31.5, N], ['harvest', 40.2, -15.6, W], ['shock', 40.1, 4.4, 2]],
    [['harvest', -50.5, 3.8, E], ['shock', -50.5, 8.2, 1], ['harvest', -22, 36.6, N], ['harvest', 48.6, -12.6, W], ['shock', 48.5, 6.4, 2], ['shock', -24.2, -42.7, 0]],
  ],
  winter: [
    [['hayRack', -15.5, 8.3, E + 0.06], ['fireBarrel', -14.9, 4.8, E]],
    [['hayRack', -39.3, 12.6, E - 0.1], ['fireBarrel', -39, 4.2, E], ['hayRack', -14.8, 31.7, N + 0.1], ['fireBarrel', 40.2, -15.4, W]],
    [['hayRack', -51, 8.2, E - 0.08], ['fireBarrel', -50.6, 3.6, E], ['hayRack', -22.2, 37.2, N + 0.12], ['fireBarrel', 48.6, -13, W]],
  ],
  spring: [
    [['kettle', -14.9, 5.35, E], ['flowers', -14.5, 9.1, E - 0.06]],
    [['kettle', -39.3, 4, E], ['flowers', -39, 12.3, E - 0.06], ['kettle', 40.5, -15.2, W], ['flowers', -14.4, 31.6, N]],
    [['kettle', -50.9, 3.4, E], ['flowers', -50.6, 8.2, E - 0.06], ['kettle', -22.4, 36.9, N], ['flowers', 48.6, -12.8, W]],
  ],
};
/** Tied to the gate and the barn, out of everybody's reach: this is what one sees from the yard. */
const HIGH: Record<Season, readonly Put[]> = {
  summer: [],
  autumn: [
    // On the beam beside the clock. They look both ways, like everybody who wants to leave.
    ['jackBig', GATE.x - 1.62, GATE.z, 0.1, 4.25, 1.22], ['jackBig', GATE.x + 1.62, GATE.z, N - 0.1, 4.25, 1.22],
    ...[-1, 1].flatMap((s): Put[] => [['cobs', GATE.x + s * 3.44, GATE.z + 0.2, s, 3.99, 1.35], ['cobs', GATE.x + s * 3.44, GATE.z - 0.2, s + 2, 3.99, 1.35]]),
    // And one in the hatch of the barn, where the hay should be.
    ['jackBig', BARN_DOOR.x + 0.02, BARN_DOOR.z, E, 4.27, 1.42],
    ...[-3.1, -2.2, -1.3, -0.4, 0.5, 1.4, 2.3, 3.1].map((z, i): Put => [i % 2 ? 'cobs' : 'bunch', BARN_DOOR.x + 0.24, BARN_DOOR.z + z, i * 2.1, 3.5 + (i % 3) * 0.015, i % 2 ? 1.1 : 1]),
  ],
  winter: [
    ['hayBundle', BARN_DOOR.x + 0.84, BARN_DOOR.z, 0.5, 5.42],
    ...[-1, 1].flatMap((s): Put[] => [['stormLamp', GATE.x + s * 3.44, GATE.z + 0.18, s * 0.2, 3.99, 1.15], ['stormLamp', BARN_DOOR.x + 0.26, BARN_DOOR.z + s * 1.95, E + s * 0.15, 3.36, 1.15]]),
  ],
  spring: [
    ...[-1, 1].flatMap((s): Put[] => [['tulipsRed', GATE.x + s * 0.98, GATE.z, 0, 4.25, 1.05], ['daffodils', GATE.x + s * 1.68, GATE.z, 0, 4.25, 1.05], ['tulipsPink', GATE.x + s * 2.38, GATE.z, 0, 4.25, 1.05],
      ['pail', GATE.x + s * 3.44, GATE.z + 0.16, 0.3, 3.03], ['hanger', GATE.x + s * 3.44, GATE.z + 0.16, 0.3, 3.03],
      [s < 0 ? 'tulipsRed' : 'tulipsPink', BARN_DOOR.x + 0.1, BARN_DOOR.z + s * 0.36, E, 4.28, 1.08]]),
    ...[-2.12, 0, 2.12].map((z): Put => ['swag', BARN_DOOR.x + 0.22, BARN_DOOR.z + z, E, 3.66, 1.33]),
  ],
};
/** At the house, in sight of every yard but the smallest: along the front of the porch, which looks east, and on the beam of the ranch gate. */
const PORCH = { x: HOUSE.x + 2.85, z: HOUSE.z, y: 2.72 } as const, RANCH = { x: HOUSE.x + 6.7, z: HOUSE.z, y: 3.36 } as const;
const HOME: Record<Season, readonly Put[]> = {
  summer: [],
  autumn: [...[-2.85, 0, 2.85].map((x, i): Put => ['jackLamp', PORCH.x, PORCH.z - x, E + i * 0.5 - 0.5, PORCH.y, 0.76]), ...[-1, 1].flatMap((s): Put[] => [['jackLamp', RANCH.x, RANCH.z + s * 1.25, E + s * 0.2, RANCH.y, 0.95], ['cobs', RANCH.x + 0.16, RANCH.z + s * 1.62, s, RANCH.y, 1.1]])],
  winter: [...[-2.85, 2.85].map((x): Put => ['stormLamp', PORCH.x, PORCH.z - x, E + x, PORCH.y, 0.7]), ...[-1, 1].map((s): Put => ['stormLamp', RANCH.x, RANCH.z + s * 1.25, E + s * 0.3, RANCH.y, 1])],
  spring: [...[-2.85, 0, 2.85].map((x): Put => ['swag', PORCH.x + 0.14, PORCH.z - x, E, 2.9, 1.6]), ...[-1, 1].map((s): Put => ['swag', RANCH.x + 0.24, RANCH.z + s * 1.2, E, RANCH.y + 0.1, 0.9])],
};
/** Where pumpkins sit on posts of the fence: as near to this as there is a post. */
const PERCHES: readonly (readonly (readonly [x: number, z: number])[])[] = [
  [[-13, 3.6], [-13, 11], [-4, -20], [3, -20], [35, 4], [35, 8]],
  [[-37.4, 8], [-37.4, 9.2], [-37.4, 0], [-6, 30], [1, 30], [-3, -30], [5, -30], [38.6, 1], [38.6, 9]],
  [[-49, 3], [-49, 4.2], [-49, 9.4], [-49, -2], [-6, 35], [2, 35], [-4, -41], [5, -41], [47, 2], [47, 10]],
];
/** The hook of a pole: how far out, how high. */
const HOOK = { out: 0.42, y: 3.45 } as const;

const put = ([node, x, z, rot = 0, y = 0, s = 1, lean = 0]: Put): Stand => ({ node, at: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, lean, lean ? 'ZYX' : 'YXZ')), new THREE.Vector3(s, s, s)) });
/** A thing, or all the things of a set. */
const unfold = (p: Put): Stand[] => { const s = put(p), set = SETS[p[0]]; if (!set) return [s]; return set.map((w) => { const q = put(w); q.at.premultiply(s.at); return q; }); };

/** A post of the fence around the yard, and which way the yard is. */
function perch(map: FarmMap, x: number, z: number): { x: number; z: number; rot: number } {
  const b = map.bounds; let best = { x, z, rot: 0 }, far = Infinity;
  for (const o of map.objects) if (o.kind === 'fence') for (const s of [-0.62, 0.62]) {
    const px = o.x + rotX(s, 0, o.rot), pz = o.z + rotZ(s, 0, o.rot), out = Math.max(b.x0 - px, px - b.x1, b.z0 - pz, pz - b.z1), d = Math.hypot(px - x, pz - z);
    if (out < 0.2 || out > 0.6 || d >= far) continue;
    // Hurdles stand close to the yard, so there it sits a little further back than is comfortable.
    const back = Math.max(0, 0.48 - out), w = px < b.x0 ? 1 : px > b.x1 ? -1 : 0, n = w ? 0 : pz < b.z0 ? 1 : -1;
    far = d; best = { x: px - w * back, z: pz - n * back, rot: Math.atan2(w, n) };
  }
  return best;
}

/** Everything that is out in a season, as plain data. The same for everybody, whoever they are. */
export function layout(season: Season, yard: Yard): Stand[] {
  const map = getMap(yard), t = map.tower, out = [...GROUND[season][yard], ...HIGH[season], ...(yard ? HOME[season] : [])].flatMap(unfold), add = (...p: Put): void => { out.push(put(p)); };
  /** Something on a hook beside a stall, a barrel or a fence that holds the pole. */
  const pole = (x: number, z: number, rot: number): { x: number; y: number; z: number } => { add('pole', x, z, rot); return { x: x + rotX(HOOK.out, 0, rot), y: HOOK.y, z: z + rotZ(HOOK.out, 0, rot) }; };
  const corners = (node: string, y: number, s: number): void => { for (const a of [1, 3, 5, 7]) add(node, t.x + Math.sin(a * Math.PI / 4) * 1.8, t.z + Math.cos(a * Math.PI / 4) * 1.8, a * Math.PI / 4, y, s); };
  const stall = (kind: Kind, i: number, lx: number): { x: number; z: number } => { const o = map.objects.filter((q) => q.kind === kind)[i]; return { x: o.x + rotX(lx, 0.45, o.rot), z: o.z + rotZ(lx, 0.45, o.rot) }; };
  if (season === 'winter') {
    const b = map.bounds; add('hayLoft', t.x, t.z, t.yaw);
    // The herd knows these places too, and lies down round them.
    for (const [i, [x, z]] of EMBERS.entries()) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) add('fireRing', x, z, i * 2.4);
  }
  if (season === 'spring') { corners('pail', 2.25, 0.72); corners('hanger', 2.25, 0.72); }
  if (season === 'spring' || season === 'summer') return out;
  const lamp = season === 'winter' ? 'stormLamp' : 'jackLamp';
  // On the rails beside the gate, where there is no hole for anybody to slip through. Only on the left: on the right they would hang before the eyes of whoever is up in the tower.
  for (const [x, rot] of [[-5.36, 0.3], [-7.22, N + 0.2]] as const) { const h = pole(GATE.x + x, GATE.z, rot); add(lamp, h.x, h.z, x < -6 ? N + 0.2 : -0.16, h.y); }
  if (season === 'winter') {
    if (yard) for (const [p, rot] of [[{ x: -41, z: 7.4 }, 2.2], [stall('stallBlue', 0, 1.38), 0.4], [stall('stallRed', 1, 1.38), 1.2]] as const) { const h = pole(p.x, p.z, rot); add(lamp, h.x, h.z, E, h.y, 1.1); }
    return out;
  }
  corners(lamp, 2.96, 0.95);
  for (const [i, [x, z]] of PERCHES[yard].entries()) { const p = perch(map, x, z); add('jackTall', p.x, p.z, p.rot + (i % 2 ? N : 0) + Math.sin(i * 4) * 0.2, 0.97, 0.85, Math.cos(i * 5) * 0.06); }
  if (!yard) return out;
  // Across the market, from stall to stall.
  for (const [p, q, k] of [[stall('stallRed', 0, -1.38), stall('stallBlue', 0, 1.38), 3], [{ x: -41, z: 7.4 }, stall('stallBlue', 0, -1.38), 4], [stall('stallRed', 0, 1.38), stall('stallRed', 1, -1.38), 4]] as const) {
    const yaw = Math.atan2(-(q.z - p.z), q.x - p.x), a = pole(p.x, p.z, yaw), b = pole(q.x, q.z, yaw + Math.PI), len = Math.hypot(b.x - a.x, b.z - a.z);
    const on = (u: number): THREE.Vector3 => new THREE.Vector3(lerp(a.x, b.x, u), a.y - 0.2 * 4 * u * (1 - u), lerp(a.z, b.z, u));
    for (let i = 0; i < k * 2; i++) {
      const c = on(i / (k * 2)), d = on((i + 1) / (k * 2)), l = c.distanceTo(d);
      out.push({ node: 'garland', at: new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().sub(c).divideScalar(l)), new THREE.Vector3(l, 1, 1)) });
      // Every other one looks the other way, so there is always somebody who looks at you.
      if (i % 2) add(lamp, c.x, c.z, yaw + (i % 4 === 1 ? 0 : N) + (i - k) * 0.12 * (4 / len), c.y, 1.15);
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
  fireBarrel: [...ring(Fx.Flame, 7, 0.2, 0.9, 0.5), ...ring(Fx.Flame, 4, 0.08, 0.92, 0.72), ...Array.from({ length: 13 }, (): Spark => [Fx.Smoke, 0.02, 1.42, 0, 0.8]), [Fx.Halo, 0, 1.12, 0, 1.05], [Fx.Halo, 0, 0.5, 0, 0.85]],
  kettle: [...ring(Fx.Flame, 9, 0.3, 0.06, 0.38), ...ring(Fx.Flame, 5, 0.12, 0.06, 0.32), ...Array.from({ length: 8 }, (): Spark => [Fx.Steam, 0, 1.02, 0, 1.1]), ...Array.from({ length: 5 }, (): Spark => [Fx.Smoke, -0.3, 0.5, -0.4, 0.5]), [Fx.Halo, 0, 0.22, 0, 1]],
  // Hardly more than warm: three small tongues, and a thread of smoke that hides nobody.
  fireRing: [...ring(Fx.Flame, 3, 0.07, 0.1, 0.2), ...Array.from({ length: 5 }, (): Spark => [Fx.Smoke, 0, 0.16, 0, 0.2]), [Fx.Halo, 0, 0.13, 0, 0.55]],
  // A candle inside shines out of both faces.
  jackBig: [[Fx.Halo, 0, 0.3, 0.52, 0.72], [Fx.Halo, 0, 0.3, -0.52, 0.72]], jackTall: [[Fx.Halo, 0, 0.3, 0.4, 0.52], [Fx.Halo, 0, 0.3, -0.4, 0.52]], jackLamp: [[Fx.Halo, 0, -0.43, 0.34, 0.46], [Fx.Halo, 0, -0.43, -0.34, 0.46]],
  stormLamp: [[Fx.Halo, 0, -0.44, 0, 0.72]],
};
const GLOW: Record<string, string> = { jackBig: '#ff8a22', jackTall: '#ff8a22', jackLamp: '#ff8a22', stormLamp: '#ffab45', fireBarrel: '#ff6a1e', fireRing: '#ff6a1e', kettle: '#ff8a2a' };
/** How much of its light one sees by day. Embers do not care what time it is; a cut in a pumpkin is a dark hole until somebody turns off the sun. */
const BY_DAY: Record<string, number> = { jackBig: 0.03, jackTall: 0.03, jackLamp: 0.03, stormLamp: 0.3, fireRing: 0.55 };
/** What throws a shadow on the ground. What hangs high throws it somewhere else, and nobody has ever asked. */
const SHADY = new Set(['rainBarrel', 'lemonade', 'shock', 'sheaf', 'strawBale', 'hayRack', 'fireBarrel', 'fireRing', 'kettle', 'flowerCart']);
/** How much wind it catches for each metre away from where it is tied, down from a nail or up from the ground, and from what height on. */
const LOOSE: Record<string, readonly [per: number, from: number]> = { jackLamp: [-0.25, 0], stormLamp: [-0.2, 0], cobs: [-0.25, 0], bunch: [-0.3, 0], swag: [-0.4, 0], hayBundle: [-0.1, 0], hayLoft: [-0.05, 0], tulipsRed: [0.4, 0.25], tulipsPink: [0.4, 0.25], daffodils: [0.45, 0.25], pail: [0.35, 0.3], sheaf: [0.2, 0.6], shock: [0.1, 1.2] };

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
    mv = viewMatrix * vec4( p, 1.0 ); mv.xy += u * ( steam ? mix( 0.13, 0.42, life ) : mix( 0.13, 0.78, pow( life, 0.9 ) ) * min( 0.6 + 0.4 * size, 2.0 * size ) );
    vC.a = smoothstep( 0.0, 0.12, life ) * ( steam ? 0.3 * ( 1.0 - life ) : 0.36 * min( 1.0, 2.5 * size ) * pow( 1.0 - life, 1.2 ) ); vK.z = life;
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
    if (b.real) parts.push({ geo: b.geo, s, lit: BY_DAY[s.node] ?? 0.9 });
  }
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), lit = new Uint8Array(nv * 2), idx = new Uint32Array(ni), rng = new Rng(31), v = new THREE.Vector3(), m3 = new THREE.Matrix3();
  const P: number[] = [], A: number[] = [], H: number[] = [], I: number[] = [], tint = new THREE.Color();
  const quad = (q: THREE.Vector3, kind: Fx, seed: number, size: number, c: THREE.Color): void => { const k = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(q.x, q.y, q.z); A.push(x, y, kind, seed); H.push(size, c.r, c.g, c.b); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  let v0 = 0, i0 = 0;
  for (const { geo, s, lit: glow } of parts) {
    const Q = geo.attributes.position, M = geo.attributes.normal, K = geo.attributes.color, X = geo.index!.array, y0 = s.at.elements[13], [per, from] = LOOSE[s.node] ?? [0, 0], tone = 0.95 + rng.next() * 0.09, warm = rng.range(-0.03, 0.03), cast: [number, number][] = [];
    m3.getNormalMatrix(s.at);
    for (let i = 0; i < Q.count; i++) {
      const a = (v0 + i) * 3, b = (v0 + i) * 4;
      v.fromBufferAttribute(Q, i).applyMatrix4(s.at).toArray(pos, a);
      if (!glow && SHADY.has(s.node)) cast.push([v.x - v.y * SUN_DIR.x / SUN_DIR.y, v.z - v.y * SUN_DIR.z / SUN_DIR.y]);
      const give = per ? clamp((v.y - y0 - from) * per, 0, 0.5) : 0;
      v.fromBufferAttribute(M, i).applyMatrix3(m3).normalize(); nor[b] = v.x * 126; nor[b + 1] = v.y * 126; nor[b + 2] = v.z * 126;
      col[b] = clamp(K.getX(i) * tone * (1 + warm), 0, 1) * 65535; col[b + 1] = clamp(K.getY(i) * tone, 0, 1) * 65535; col[b + 2] = clamp(K.getZ(i) * tone * (1 - warm), 0, 1) * 65535; col[b + 3] = give * 65535;
      lit[(v0 + i) * 2] = glow * 255; lit[(v0 + i) * 2 + 1] = glow ? 255 : 0;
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
    const sc = Math.hypot(s.at.elements[0], s.at.elements[2]), n = SPARKS[s.node].filter((q) => q[0] === kind).length;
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
      // It shines from behind its own paint, and in the dark one sees it from afar. It lights up nobody else. What does not shine is a hole.
      .replace('#include <envmap_fragment>', `if ( vLit.y > 0.0 ) {
  float own = mix( vLit.x, vLit.y, uNight );
  outgoingLight = outgoingLight * mix( vec3( 0.1, 0.05, 0.05 ), vec3( 0.6 ), own ) + ( vColor.rgb * 1.3 + vec3( 0.1, 0.035, 0.0 ) ) * own; gTorch = max( gTorch, vLit.y * uNight * 0.45 );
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
    // A file that did not come is asked for again with the next part of the round. Until then the farm is a little emptier.
    void this.load(s).catch(() => null).then((g) => { this.asked.delete(s); if (!g) return; this.kits.set(s, new Kit([g.scene])); if (this.now?.s === s) this.show(); });
  }
}
