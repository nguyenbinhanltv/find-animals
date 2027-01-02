// What is in the air: petals and drizzle, leaves, frost. Driven by the clock and by nothing else.
// One mesh, one draw call, and no loop: where a leaf is follows from the time and from the four numbers it was born with, and the
// graphics card works that out by itself. It is scenery. It knows nobody, and it is not allowed to get in anybody's way.
import * as THREE from 'three';
import { getMap, rotX, rotZ, type Kind } from '../../shared/map.ts';
import { clamp, Rng } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { PAINTED, shore } from '../../shared/soil.ts';
import type { Quality } from '../contracts.ts';
import { lin } from './fx.ts';
import { SUN_DIR } from './sky.ts';
import { WATER_Y } from './water.ts';

export interface AirFrame {
  season: Season; time: number; dt: number; camera: THREE.Camera;
  /** What the picture is about: as much is in the air there as anywhere. */
  focus: { x: number; z: number };
  /** 0..1: how hard it pours, how thick the snow comes down, how dark it is. */
  rain: number; snow: number; dark: number;
}

// ------------------------------------------------------------------ what there is
/** Shapes of the brush. A splash on water becomes a ring by itself. */
const K = { leaf: 0, petal: 1, flake: 2, glint: 3, streak: 4, splash: 5 } as const;
export interface Stuff {
  kind: number;
  /** Metres: where it comes from, for how many more it lies about afterwards, how many it takes to appear; and metres a second. */
  top: number; rest: number; born: number; fall: number;
  /** Swings so far (m) and so fast (rad/s), and drifts so far with every metre it falls. */
  sway: number; swing: number; wx: number; wz: number;
  /** Side of the box of air it lives in, half its length, width by length, and how solid it is. */
  box: number; size: number; slim: number; alpha: number;
  cols: readonly (readonly [number, number, number])[];
}
const four = (...c: string[]): Stuff['cols'] => c.map(lin);
export const STUFF = {
  leaf: { kind: K.leaf, top: 7.5, rest: 2.4, born: 0.8, fall: 0.8, sway: 0.7, swing: 1.5, wx: 0.3, wz: 0.14, box: 40, size: 0.074, slim: 1, alpha: 1, cols: four('#d98a2e', '#bf5a25', '#e6b545', '#a5632f') },
  petal: { kind: K.petal, top: 6, rest: 2.2, born: 0.6, fall: 0.55, sway: 0.5, swing: 1.7, wx: 0.5, wz: 0.24, box: 32, size: 0.042, slim: 1, alpha: 1, cols: four('#ee9db0', '#f0c0c8', '#e4d0ca', '#e5849c') },
  glint: { kind: K.glint, top: 3.2, rest: 0, born: 0.5, fall: 0.07, sway: 0.25, swing: 0.5, wx: 1.5, wz: 0.8, box: 22, size: 0.036, slim: 1, alpha: 1, cols: four('#c9d6e4', '#c0d3e2', '#dccfb6', '#c9d6e4') },
  flake: { kind: K.flake, top: 7.5, rest: 0.5, born: 0.5, fall: 1.05, sway: 0.35, swing: 1.2, wx: 0.22, wz: 0.1, box: 34, size: 0.042, slim: 1, alpha: 0.95, cols: four('#c4d2e1', '#b9c8d9', '#c9d6e4', '#bfcddd') },
  drizzle: { kind: K.streak, top: 6, rest: 0, born: 0.4, fall: 3.6, sway: 0, swing: 0, wx: 0.1, wz: 0.05, box: 24, size: 0.085, slim: 0.05, alpha: 0.42, cols: four('#e9eef0', '#dfe6e8', '#e9eef0', '#cfd9dd') },
  rain: { kind: K.streak, top: 8, rest: 0, born: 0.4, fall: 8.5, sway: 0, swing: 0, wx: 0.13, wz: 0.06, box: 30, size: 0.25, slim: 0.03, alpha: 0.5, cols: four('#e6edf0', '#d5dfe4', '#b6c4cc', '#e6edf0') },
  splash: { kind: K.splash, top: 0, rest: 1, born: 0.12, fall: 2, sway: 0, swing: 0, wx: 0, wz: 0, box: 26, size: 0.072, slim: 1.2, alpha: 0.85, cols: four('#cbd7e0', '#bfccd6', '#cbd7e0', '#bfccd6') },
} satisfies Record<string, Stuff>;
/** Places on the list: what floats, what splashes, what drizzles, what comes down in earnest. */
export const ROOM = [560, 1000, 700, 3450] as const;
const AT = [ROOM[0], ROOM[0] + ROOM[1], ROOM[0] + ROOM[1] + ROOM[2]] as const, TOTAL = AT[2] + ROOM[3];
/** How many of them float about, season by season. */
export const MANY: Record<Season, number> = { summer: 0, autumn: 430, winter: 560, spring: 560 };

/** Within so many metres of the camera, and of whatever the picture is about, a modest machine shows every single thing a big one shows. A camera focuses up to 10 m. */
export const SAME = 14;
/** Beyond that, this much of it. */
export const FAR: Record<Quality, number> = { low: 0.3, medium: 0.65, high: 1 };
/** The box of air hangs this far ahead of the lens, as a share of its side. What is behind the nose need not be worked out. */
export const AHEAD = 0.24;

/**
 * Where one of them is, and how big (s = 0: not at all). Numbers only, no vectors: this is GLSL and JavaScript at the same time,
 * so that the tests can run the very lines that the graphics card runs.
 * In: sx sy sz own rank (0..1, its own), t, the fields of Stuff, the lens (ex ey ez), the middle of the box (cx cz), the focus (fx fz), far.
 */
export const PLACE = /* glsl */`
  float n = t * fall * ( 0.8 + 0.4 * own ) / ( top + rest ) + sy, k = floor( n ), u = ( n - k ) * ( top + rest );
  float fell = min( u, top ), y = top - fell, loose = min( 1.0, y * 2.0 ), w = t * swing * ( 0.7 + 0.6 * own ) + own * 40.0;
  // A new place with every fall, or there would be columns in the air.
  float x = fract( sx + k * 0.7549 ) * box + wx * fell + sway * loose * sin( w );
  float z = fract( sz + k * 0.5698 ) * box + wz * fell + sway * loose * 0.8 * cos( w * 0.8 );
  // The box goes with the lens, and what is in it stays where it is.
  x = cx + mod( x - cx + box * 0.5, box ) - box * 0.5;
  z = cz + mod( z - cz + box * 0.5, box ) - box * 0.5;
  float eye = ( x - ex ) * ( x - ex ) + ( z - ez ) * ( z - ez ), about = ( x - fx ) * ( x - fx ) + ( z - fz ) * ( z - fz );
  float keep = mix( 1.0, far, smoothstep( SAME, SAME + 5.0, sqrt( min( eye, about ) ) ) );
  float s = clamp( ( keep - rank ) * 10.0 + 1.0, 0.0, 1.0 )
    * ( 1.0 - smoothstep( 0.8, 1.0, max( abs( x - cx ), abs( z - cz ) ) / ( box * 0.5 ) ) )
    * smoothstep( 0.0, born, u ) * ( 1.0 - smoothstep( 0.7, 1.0, ( u - top ) / max( rest, 0.01 ) ) )
    // Nothing on the lens, and nothing under a roof.
    * smoothstep( 1.0, 1.8, sqrt( eye + ( y - ey ) * ( y - ey ) ) ) * step( roofOver( x, z ), y + 0.02 );
`;

// ------------------------------------------------------------------ what is overhead, and what is underfoot
/** Roofs: half width, half depth, and the underside of the thatch at so many metres from the ridge. */
const ROOF: Partial<Record<Kind, readonly [number, number, (d: number) => number]>> = {
  barn: [6.35, 5.45, (d) => Math.min(7.5 - 0.37 * d, 3.5 + (5.45 - d) * 2.1)], coop: [1.75, 1.35, (d) => 2.6 - 0.35 * d], shed: [1.7, 1.35, () => 2.45],
  stallRed: [1.68, 0.9, (d) => 2.7 - 0.35 * d], stallBlue: [1.68, 0.9, (d) => 2.7 - 0.35 * d], watchtower: [1.5, 1.5, (d) => 6 - 0.4 * d], well: [1, 0.9, (d) => 2.6 - 0.5 * d],
  // The house has a porch along its front. What the numbers say about its back is inside the walls, where nobody looks.
  house: [4.6, 3.2, (d) => (d > 1.6 ? 2.85 : 4.7)], greenhouse: [2.5, 2, (d) => 3.2 - 0.6 * d], logShed: [3, 2, () => 2.35],
};
const CELLS = 2, MW = PAINTED.w * CELLS, MH = PAINTED.d * CELLS, TALL = 8, BANK = 4;
let over: Uint8Array | null = null;
/** Two numbers for every half metre: how high the roof is (0 = sky), and how far it is to the water. */
function overhead(): Uint8Array {
  if (over) return over;
  const out = new Uint8Array(MW * MH * 2), at = (i: number, o: number): number => o + (i + 0.5) / CELLS;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) out[(j * MW + i) * 2 + 1] = clamp(0.5 + shore(at(i, PAINTED.x), at(j, PAINTED.z)) / BANK, 0, 1) * 255;
  for (const o of getMap(2).objects) {
    const r = ROOF[o.kind];
    if (!r) continue;
    const reach = Math.hypot(r[0], r[1]) + 1;
    for (let j = Math.max(0, Math.floor((o.z - reach - PAINTED.z) * CELLS)); j < Math.min(MH, (o.z + reach - PAINTED.z) * CELLS); j++) for (let i = Math.max(0, Math.floor((o.x - reach - PAINTED.x) * CELLS)); i < Math.min(MW, (o.x + reach - PAINTED.x) * CELLS); i++) {
      // Half a cell more than there is: in between the numbers are mixed, and the drops under the eaves are the first to be noticed.
      const dx = at(i, PAINTED.x) - o.x, dz = at(j, PAINTED.z) - o.z, lx = Math.abs(rotX(dx, dz, -o.rot)), lz = Math.abs(rotZ(dx, dz, -o.rot));
      if (lx < r[0] + 0.36 && lz < r[1] + 0.36) out[(j * MW + i) * 2] = Math.max(out[(j * MW + i) * 2], clamp(r[2](Math.min(lz, r[1])) / TALL, 0, 1) * 255);
    }
  }
  return (over = out);
}
const sample = (x: number, z: number, c: 0 | 1): number => {
  const d = overhead(), u = clamp((x - PAINTED.x) * CELLS - 0.5, 0, MW - 1.001), v = clamp((z - PAINTED.z) * CELLS - 0.5, 0, MH - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p: number, q: number): number => d[((j + q) * MW + i + p) * 2 + c] / 255;
  return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b;
};
/** Height of the roof above this spot, 0 under the sky. The shader reads the same map. */
export const roofOver = (x: number, z: number): number => sample(x, z, 0) * TALL;

/** Sown once: everybody's leaf number 17 is the same leaf. */
export function seeds(): Float32Array {
  const r = new Rng(2718), out = new Float32Array(TOTAL * 5);
  for (let i = 0; i < out.length; i++) out[i] = r.next();
  return out;
}

// ------------------------------------------------------------------ shaders
const VERT = /* glsl */`
attribute vec4 aSeed;
attribute float aRank;
uniform float t;
uniform float far;
uniform float uPixel;
uniform vec2 uFocus;
uniform vec4 uFall[ 4 ];   // top, rest, born, fall
uniform vec4 uDrift[ 4 ];  // sway, swing, wx, wz
uniform vec4 uBody[ 4 ];   // kind, half length, width by length, how solid
uniform vec4 uMany;        // how much of each there is, 0..1
uniform float uBox[ 4 ];
uniform vec3 uCol[ 16 ];
uniform vec3 uSun;
uniform sampler2D uOver;
varying vec2 vQ;
varying vec4 vCol;
varying vec3 vOwn;         // shape, a number of its own, how far along it is
#include <fog_pars_vertex>
vec2 overAt( float x, float z ) { return texture2D( uOver, ( vec2( x, z ) - vec2( ${PAINTED.x.toFixed(1)}, ${PAINTED.z.toFixed(1)} ) ) / vec2( ${PAINTED.w.toFixed(1)}, ${PAINTED.d.toFixed(1)} ) ).rg; }
float roofOver( float x, float z ) { return overAt( x, z ).r * ${TALL.toFixed(1)}; }
#define SAME ${SAME.toFixed(1)}
void main() {
  int g = gl_InstanceID < ${AT[0]} ? 0 : gl_InstanceID < ${AT[1]} ? 1 : gl_InstanceID < ${AT[2]} ? 2 : 3;
  float sx = aSeed.x, sy = aSeed.y, sz = aSeed.z, own = aSeed.w, rank = aRank;
  float top = uFall[ g ].x, rest = uFall[ g ].y, born = uFall[ g ].z, fall = uFall[ g ].w, sway = uDrift[ g ].x, swing = uDrift[ g ].y, wx = uDrift[ g ].z, wz = uDrift[ g ].w, box = uBox[ g ];
  float ex = cameraPosition.x, ey = cameraPosition.y, ez = cameraPosition.z, fx = uFocus.x, fz = uFocus.y;
  float cx = ex - viewMatrix[ 0 ].z * box * ${AHEAD}, cz = ez - viewMatrix[ 2 ].z * box * ${AHEAD};
  gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); vQ = vec2( 0.0 ); vCol = vec4( 0.0 ); vOwn = vec3( 0.0 );
  #ifdef USE_FOG
    vFogDepth = 0.0;
  #endif
  if ( fract( rank * 37.0 + own ) > uMany[ g ] ) return;
${PLACE}
  if ( s < 0.01 ) return;
  vec4 body = uBody[ g ];
  float kind = body.x, life = clamp( u / ( top + rest ), 0.0, 1.0 );
  bool wet = overAt( x, z ).g < 0.5;
  // What has landed lies on the ground, or floats.
  vec3 at = vec3( x, y + ( 1.0 - loose ) * ( wet ? ${(WATER_Y + 0.015).toFixed(3)} : 0.02 ), z ), to = cameraPosition - at;
  float away = length( to ), px = away * uPixel, size = body.y * ( 0.75 + 0.5 * fract( own * 13.0 ) ) * s, alpha = body.w, lit = 1.0;
  vec2 q = position.xy;
  vec3 p;
  if ( kind < 1.5 ) {
    // A leaf has two sides and swings on its way down, a petal more so. On the ground it lies flat.
    float turn = own * 50.0 + w * 0.35 * loose, tip = loose * 1.45 * sin( w + 0.8 ), roll = loose * 0.8 * cos( w * 0.83 );
    vec3 r = vec3( cos( turn ), 0.0, - sin( turn ) ), f = vec3( sin( turn ), 0.0, cos( turn ) ), up = vec3( 0.0, 1.0, 0.0 );
    f = f * cos( tip ) + up * sin( tip ); up = cross( f, r ); r = r * cos( roll ) + up * sin( roll ); up = cross( f, r );
    float wide = max( size, px * 1.1 ); alpha *= size * size / ( wide * wide ); size = wide;
    p = at + ( r * q.x + f * q.y ) * size;
    // Light shines through it from behind, and the side that is turned away is the paler one.
    float face = dot( up, to ) > 0.0 ? 1.0 : 0.0;
    lit = mix( 0.8, 1.06, smoothstep( 0.1, 0.5, abs( dot( up, uSun ) ) ) ) * mix( 1.0, 0.86, face );
  } else if ( kind < 3.5 ) {
    if ( kind > 2.5 ) alpha *= smoothstep( 0.93, 1.0, sin( t * ( 1.1 + 2.2 * own ) + own * 90.0 ) );
    float wide = max( size, px * ( kind > 2.5 ? 3.0 : 0.9 ) ); alpha *= min( 1.0, size / wide ); size = wide;
    float a = kind > 2.5 ? 0.0 : own * 20.0 + w * 0.3;
    q = vec2( q.x * cos( a ) - q.y * sin( a ), q.x * sin( a ) + q.y * cos( a ) ) * size;
    p = at + vec3( viewMatrix[ 0 ].x, viewMatrix[ 1 ].x, viewMatrix[ 2 ].x ) * q.x + vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ) * q.y;
  } else if ( kind < 4.5 ) {
    vec3 down = normalize( vec3( wx, - 1.0, wz ) );
    float thin = size * body.z, wide = max( thin, px * 0.62 ); alpha *= thin / wide;
    p = at + down * q.y * size + normalize( cross( down, to ) ) * q.x * wide;
  } else if ( wet ) {
    // Rings on the water, flat as it is.
    kind = 6.0; size *= 0.8 + 3.0 * life; alpha *= 1.0 - life * life;
    p = at + vec3( q.x, 0.0, q.y ) * size;
  } else {
    size *= body.z; alpha *= 1.0 - smoothstep( 0.6, 1.0, life );
    p = at + vec3( viewMatrix[ 0 ].x, 0.0, viewMatrix[ 2 ].x ) * q.x * size + vec3( 0.0, ( q.y * 0.5 + 0.45 ) * 1.6 * size, 0.0 );
  }
  vQ = position.xy; vOwn = vec3( kind, own, life );
  vCol = vec4( uCol[ g * 4 + int( fract( own * 7.0 + rank ) * 3.999 ) ] * lit, alpha );
  vec4 mvPosition = viewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
uniform vec3 uDim;
varying vec2 vQ;
varying vec4 vCol;
varying vec3 vOwn;
#include <fog_pars_fragment>
float stroke( vec2 p, vec2 a, vec2 b, float r ) { vec2 d = b - a; float k = clamp( dot( p - a, d ) / dot( d, d ), 0.0, 1.0 ); return r * ( 1.0 - 0.55 * k ) - length( p - a - d * k ); }
void main() {
  vec2 p = vQ;
  float kind = floor( vOwn.x + 0.5 ), own = vOwn.y, life = vOwn.z, e, tone = 1.0;
  // Every shape is a distance to its own edge, so it is cut with scissors at any size.
  if ( kind < 0.5 ) {
    float side = p.x - 0.14 * sin( p.y * 2.4 + own * 6.0 );
    e = min( 0.6 * pow( max( 0.0, 1.0 - p.y * p.y ), 0.72 ) * ( 1.0 - 0.22 * p.y ) - abs( side ), 0.98 - abs( p.y ) );
    e = max( e, stroke( p, vec2( 0.0, - 0.7 ), vec2( 0.1, - 1.0 ), 0.07 ) );
    tone = abs( side ) < 0.045 ? 0.62 : side > 0.0 ? 1.0 : 0.8;
  } else if ( kind < 1.5 ) {
    e = min( 0.72 * sqrt( max( 0.0, 1.0 - p.y * p.y ) ) * ( 0.82 + 0.3 * p.y ) - abs( p.x ), length( p - vec2( 0.0, 1.16 ) ) - 0.36 );
    tone = p.y < - 0.25 + 0.3 * p.x ? 0.84 : 1.0;
  } else if ( kind < 2.5 ) {
    float a = atan( p.y, p.x );
    e = 0.82 + 0.07 * sin( a * 3.0 + own * 20.0 ) + 0.04 * sin( a * 5.0 + own * 47.0 ) - length( p );
    tone = dot( p, vec2( 0.5, - 0.7 ) ) > 0.22 ? 0.9 : 1.0;
  } else if ( kind < 3.5 ) {
    e = 0.9 - sqrt( abs( p.x ) ) - sqrt( abs( p.y ) );
  } else if ( kind < 4.5 ) {
    e = 1.0 - pow( abs( p.y ), 4.0 ) - abs( p.x );
  } else if ( kind < 5.5 ) {
    // A flat wet ring that opens, and three drops that jump out of it and come down again.
    float open = 0.25 + 0.6 * life, up = life * ( 1.25 - life ) * 3.4, small = 0.16 * ( 1.1 - 0.5 * life );
    e = ( 0.14 * ( 1.0 - life ) + 0.03 ) - abs( length( ( p - vec2( 0.0, - 0.78 ) ) * vec2( 1.0, 3.6 ) ) - open );
    e = max( e, small - length( p - vec2( - 0.25 - 0.55 * life, - 0.8 + up * 0.75 ) ) );
    e = max( e, small * 1.2 - length( p - vec2( ( own - 0.5 ) * 0.5, - 0.8 + up * ( 0.95 + 0.25 * own ) ) ) );
    e = max( e, small * 0.9 - length( p - vec2( 0.2 + 0.6 * life, - 0.8 + up * 0.6 ) ) );
  } else {
    float a = atan( p.y, p.x );
    e = 0.07 + 0.13 * ( 1.0 - life ) - abs( length( p ) - 0.78 );
    e = min( e, sin( a * 2.0 + own * 30.0 ) + 0.85 );
  }
  float a = clamp( e / max( 1e-4, fwidth( e ) ) + 0.5, 0.0, 1.0 ) * vCol.a;
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( vCol.rgb * tone * uDim, a );
  #include <colorspace_fragment>
  // Three hands the fog over in the colours of the screen, so it comes last.
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ the mesh
export class Air {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private season: Season | null = null;
  private quality: Quality = 'high';
  private snowing = false;
  private readonly px = new THREE.Vector4();

  constructor(private readonly scene: THREE.Scene) {
    const geo = new THREE.InstancedBufferGeometry(), all = new THREE.InstancedInterleavedBuffer(seeds(), 5), map = new THREE.DataTexture(overhead(), MW, MH, THREE.RGFormat);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aSeed', new THREE.InterleavedBufferAttribute(all, 4, 0)); geo.setAttribute('aRank', new THREE.InterleavedBufferAttribute(all, 1, 4)); geo.instanceCount = 0;
    map.magFilter = map.minFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
    const list = (): THREE.Vector4[] => ROOM.map(() => new THREE.Vector4());
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), t: { value: 0 }, far: { value: 1 }, uPixel: { value: 0.001 }, uFocus: { value: new THREE.Vector2() }, uFall: { value: list() }, uDrift: { value: list() }, uBody: { value: list() },
        uMany: { value: new THREE.Vector4() }, uBox: { value: [1, 1, 1, 1] }, uCol: { value: Array.from({ length: 16 }, () => new THREE.Color()) }, uSun: { value: SUN_DIR }, uOver: { value: map }, uDim: { value: new THREE.Color() },
      },
    });
    mat.name = 'air';
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.name = 'air'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
    // Photographs are taken with other cameras, and on smaller paper.
    this.mesh.onBeforeRender = (r, _s, camera) => { r.getCurrentViewport(this.px); mat.uniforms.uPixel.value = 2 / (Math.max(1, this.px.w) * camera.projectionMatrix.elements[5]); mat.uniformsNeedUpdate = true; };
    scene.add(this.mesh);
    for (const [g, s] of [[1, STUFF.splash], [2, STUFF.drizzle], [3, STUFF.rain]] as const) this.fill(g, s);
  }

  private fill(g: number, s: Stuff): void {
    const u = this.mesh.material.uniforms;
    u.uFall.value[g].set(s.top, s.rest, s.born, s.fall); u.uDrift.value[g].set(s.sway, s.swing, s.wx, s.wz); u.uBody.value[g].set(s.kind, s.size, s.slim, s.alpha); u.uBox.value[g] = s.box;
    for (let i = 0; i < 4; i++) { const c = s.cols[i % s.cols.length]; (u.uCol.value[g * 4 + i] as THREE.Color).setRGB(...c); }
  }

  /** Far away there is less of everything on a modest machine. Near by there is not: a petal that hides a tail hides it for everybody. */
  setQuality(q: Quality): void { this.quality = q; }

  update(f: AirFrame): void {
    const { mesh } = this, u = mesh.material.uniforms;
    if (f.season !== this.season) { this.season = f.season; if (f.season !== 'summer') this.fill(0, f.season === 'autumn' ? STUFF.leaf : f.season === 'winter' ? STUFF.glint : STUFF.petal); }
    const snow = f.snow > 0, rain = snow ? f.snow : f.rain, spring = f.season === 'spring' ? 1 : 0;
    // Summer: nothing. Not even something that cannot be seen.
    mesh.visible = f.season !== 'summer' || rain > 0;
    if (!mesh.visible) return;
    if (snow !== this.snowing) { this.snowing = snow; this.fill(3, snow ? STUFF.flake : STUFF.rain); }
    const wet = snow ? 0 : Math.max(0.16 * spring, rain);
    mesh.geometry.instanceCount = rain > 0 ? AT[2] + Math.ceil(ROOM[3] * Math.min(1, rain)) : spring ? AT[2] : AT[0];
    u.uMany.value.set(MANY[f.season] / ROOM[0], wet, spring, 1);
    u.t.value = f.time; u.far.value = FAR[this.quality]; u.uFocus.value.set(f.focus.x, f.focus.z);
    // Nothing up there shines by itself.
    const k = (1 - f.dark) ** 2; u.uDim.value.setRGB(0.045 + 0.955 * k, 0.065 + 0.935 * k, 0.12 + 0.88 * k);
  }

  dispose(): void { const { mesh } = this; this.scene.remove(mesh); (mesh.material.uniforms.uOver.value as THREE.Texture).dispose(); mesh.geometry.dispose(); mesh.material.dispose(); }
}
