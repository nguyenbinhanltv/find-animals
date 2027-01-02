// Honey-coloured afternoon: the look constants, a painted dome, and four ranges of hills with a farmhouse.
import * as THREE from 'three';
import { FULL } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import type { Kit } from './farm-kit.ts';
import { groundY, noise2 } from './ground.ts';
import { PAINT } from './paint.ts';
import { YEAR, type Look } from './seasons.ts';

/** How far off the mountains stand (m), and a good twelfth more behind the crest. From the far corner of the yard one still has to see them whole. */
const RIM = 352;
/** Renderer and fog settings the whole set was painted for: a day in autumn. What the other seasons make of it is in seasons.ts. `far` is the camera far plane it needs. */
export const LOOK = {
  toneMapping: THREE.NeutralToneMapping as THREE.ToneMapping,
  exposure: 1.0,
  fogColor: '#ecd8b2',
  fogNear: 32,
  fogFar: 330,
  clear: '#ecd8b2',
  far: Math.ceil(RIM * 1.09 + Math.hypot(Math.max(-FULL.x0, FULL.x1), Math.max(-FULL.z0, FULL.z1))),
} as const;

/** The same farm without electricity. Who sees what in it is up to FarmView. */
export const DARK = { fog: '#060a18', horizon: '#1b2b4d', clear: '#060a18' } as const;

/** Toward the sun: over the left shoulder of somebody standing at the gate, about 31 degrees up. */
export const SUN_DIR = new THREE.Vector3(-0.72, 0.5, 0.42).normalize();

// ------------------------------------------------------------------ clouds
/** RGBA canvas, wraps in x. Flat horizontal brushwork: mauve bellies, cream bodies, a lit upper edge. */
function paintClouds(): HTMLCanvasElement {
  const W = 2048, H = 512, rng = new Rng(606), cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const stroke = (x: number, y: number, len: number, w: number, color: string, alpha: number): void => {
    // A flat brush: a few parallel bristle bands of uneven length.
    const bands = Math.max(2, Math.round(w / 4));
    ctx.fillStyle = color;
    for (let i = 0; i < bands; i++) {
      const o = rng.range(-0.16, 0.16) * len, l = len * rng.range(0.72, 1.05), yy = y + (i - bands / 2) * w / bands;
      ctx.globalAlpha = alpha * rng.range(0.7, 1);
      for (const wrap of [-W, 0, W]) { ctx.beginPath(); ctx.roundRect(x + o - l / 2 + wrap, yy, l, w / bands + 0.7, 2); ctx.fill(); }
    }
  };
  for (let c = 0; c < 15; c++) {
    const big = c < 9, cx = (c + rng.range(-0.3, 0.3)) / 15 * W * 1.0 + (c % 2) * 30, base = big ? rng.range(250, 372) : rng.range(90, 210);
    const span = big ? rng.range(120, 250) : rng.range(70, 150), tall = span * rng.range(0.26, 0.4);
    const lumps = Array.from({ length: big ? 4 : 2 }, (_, i, ) => ({ x: cx + ((i + 0.5) / (big ? 4 : 2) - 0.5) * span * 1.35 + rng.range(-14, 14), r: span * rng.range(0.22, 0.36), h: tall * rng.range(0.6, 1.1) }));
    const pass = (n: number, lo: number, hi: number, colors: string[], alpha: number): void => {
      for (let i = 0; i < n; i++) {
        const l = rng.pick(lumps), k = rng.range(lo, hi), half = l.r * Math.sqrt(Math.max(0, 1 - k * k)), y = base - k * l.h;
        stroke(l.x + rng.range(-1, 1) * half * 0.8, y, rng.range(0.5, 1.1) * l.r, rng.range(7, 15), rng.pick(colors), alpha);
      }
    };
    const f = big ? 1 : 0.6;
    pass(46 * f, -0.06, 0.35, ['#cdb7a6', '#d6c0aa', '#c7b4ab'], 0.55);
    pass(70 * f, 0.12, 0.78, ['#f2e2c4', '#ecd9ba', '#f5e8cf'], 0.66);
    pass(34 * f, 0.58, 0.98, ['#fff5e0', '#fdf0d2'], 0.8);
    // Long dry drags trailing off the base.
    for (let i = 0; i < 9 * f; i++) stroke(cx + rng.range(-0.8, 0.8) * span, base + rng.range(-2, 12), rng.range(0.4, 0.9) * span, rng.range(3, 7), rng.pick(['#e2cdb0', '#f0dfc0']), 0.4);
  }
  return cv;
}

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
  gl_Position = p.xyww;
}`;
const DOME_FRAG = /* glsl */`
uniform sampler2D uBrush;
uniform sampler2D uClouds;
uniform float uPaintTime;
uniform vec3 uHorizon;
uniform vec3 uMiddle;
uniform vec3 uTop;
uniform vec3 uGlow;
/** What the clouds are dipped in, how deep, and how many there are. */
uniform vec3 uDip;
uniform vec2 uCover;
uniform vec3 uSunDir;
uniform float uNight;
varying vec3 vDir;
/** A few stars, dabbed on with the tip of the brush. Rows of cells round the sky, one in six has one. */
float stars( vec3 d, float el, float az ) {
  float rows = 26.0, row = floor( el / 1.5707963 * rows ), at = ( row + 0.5 ) / rows * 1.5707963, n = max( 3.0, floor( cos( at ) * 104.0 ) );
  vec2 cell = vec2( floor( az * n ), row );
  vec3 h = fract( sin( vec3( dot( cell, vec2( 127.1, 311.7 ) ), dot( cell, vec2( 269.5, 183.3 ) ), dot( cell, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
  if ( h.z > 0.12 ) return 0.0;
  float a = ( ( cell.x + 0.2 + 0.6 * h.x ) / n - 0.5 ) * 6.2831853, e = ( row + 0.2 + 0.6 * h.y ) / rows * 1.5707963;
  float off = length( d - vec3( sin( a ) * cos( e ), sin( e ), - cos( a ) * cos( e ) ) ), size = 0.0009 + 0.0018 * fract( h.z * 53.0 ), px = fwidth( d.y ) + fwidth( d.x );
  return smoothstep( size + max( px, 0.0008 ), size * 0.4, off ) * ( 0.45 + 0.55 * fract( h.z * 97.0 ) ) * ( 0.8 + 0.2 * sin( uPaintTime * ( 2.0 + h.x * 3.0 ) + h.y * 40.0 ) );
}
void main() {
  vec3 d = normalize( vDir );
  float el = asin( clamp( d.y, - 1.0, 1.0 ) ), az = atan( d.x, - d.z ) / 6.2831853 + 0.5;
  // Derivatives jump where atan wraps; take them from the other branch there.
  float az2 = fract( az + 0.5 );
  vec2 dx = vec2( abs( dFdx( az ) ) < abs( dFdx( az2 ) ) ? dFdx( az ) : dFdx( az2 ), dFdx( el ) );
  vec2 dy = vec2( abs( dFdy( az ) ) < abs( dFdy( az2 ) ) ? dFdy( az ) : dFdy( az2 ), dFdy( el ) );
  vec2 bs = vec2( 9.0, 2.6 );
  vec4 b = textureGrad( uBrush, vec2( az, el ) * bs, dx * bs, dy * bs );
  float h = el / 1.5707963 + ( b.r - 0.5 ) * 0.055;
  vec3 col = mix( uHorizon, uMiddle, smoothstep( 0.02, 0.2, h ) );
  col = mix( col, uTop, smoothstep( 0.16, 0.62, h ) );
  float s = max( 0.0, dot( d, uSunDir ) );
  col = mix( col, uGlow, 0.55 * pow( s, 5.0 ) + 0.45 * pow( s, 60.0 ) );
  col *= 1.0 + ( b.b - 0.5 ) * 0.05;
  vec2 cs = vec2( 1.0, 1.0 / 1.05 );
  vec2 drag = ( vec2( b.r, b.g ) - 0.5 ) * vec2( 0.0025, 0.004 );
  vec2 cu = vec2( az + uPaintTime * 0.00042, 1.0 - el * cs.y ) + drag;
  vec4 c = textureGrad( uClouds, cu, dx * cs, dy * cs );
  float keep = smoothstep( 0.015, 0.1, el ) * step( cu.y, 1.0 ) * step( 0.0, cu.y );
  vec3 cc = mix( mix( c.rgb, uDip * dot( c.rgb, vec3( 0.36, 0.66, 0.18 ) ), uCover.x ), uHorizon, 0.5 * smoothstep( 0.42, 0.06, el ) );
  c.a *= uCover.y;
  col = mix( col, cc, c.a * keep * 0.94 );
  if ( uNight > 0.0 ) {
    vec3 night = mix( uHorizon, vec3( 0.0035, 0.007, 0.022 ), smoothstep( 0.0, 0.5, h ) );
    night = mix( night, vec3( 0.012, 0.018, 0.038 ), c.a * keep * 0.7 );
    night += vec3( 0.85, 0.9, 1.0 ) * stars( d, el, az ) * ( 1.0 - c.a * keep ) * smoothstep( 0.05, 0.16, el );
    col = mix( col, night, uNight );
  }
  gl_FragColor = vec4( el < 0.0 ? uHorizon : col, 1.0 );
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------ hills
const HILL_VERT = /* glsl */`
varying vec3 vCol;
varying vec3 vN;
varying vec3 vP;
varying float vHaze;
/** 0 = a hill. A tree knows its number, and by that what it does in autumn. */
varying float vTree;
uniform float uHaze;
void main() {
  vCol = color; vTree = 0.0;
  vec3 p = position, n = normal;
  #ifdef USE_INSTANCING
    p = ( instanceMatrix * vec4( p, 1.0 ) ).xyz;
    n = mat3( instanceMatrix ) * n;
    vTree = 0.01 + 0.99 * fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 12.9898, 78.233 ) ) ) * 437.58 );
  #endif
  #ifdef USE_INSTANCING_COLOR
    vCol *= instanceColor;
  #endif
  vN = n; vP = p;
  float far = length( p.xz );
  // The air turns things pale, and then blue.
  vHaze = uHaze * smoothstep( 40.0, 320.0, far ) * ( 1.0 - 0.42 * smoothstep( 290.0, 335.0, far ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const HILL_FRAG = /* glsl */`
uniform sampler2D uBrush;
uniform vec3 uHorizon;
uniform vec3 uSunDir;
uniform float uNight;
varying vec3 vCol;
varying vec3 vN;
varying vec3 vP;
varying float vHaze;
varying float vTree;
uniform vec4 uHills;
uniform vec4 uWoods;
uniform vec4 uWoods2;
uniform vec4 uFrost;
uniform vec3 uRime;
void main() {
  vec3 n = normalize( vN ), own = vCol; float value = dot( own, vec3( 0.3, 0.55, 0.15 ) );
  if ( vTree > 0.0 ) own = mix( own, ( vTree < uWoods2.a ? uWoods2.rgb : uWoods.rgb ) * value, uWoods.a * smoothstep( - 0.55, - 0.2, 1.0 - own.r / own.g ) * smoothstep( 1.35, 1.7, own.g / own.b ) );
  else own = mix( own, uHills.rgb * value, uHills.a );
  vec4 b = texture2D( uBrush, vec2( vP.x + vP.z * 0.6, vP.y * 2.4 + vP.z * 0.2 ) * 0.035 );
  float lit = smoothstep( -0.35, 0.8, dot( n, uSunDir ) + ( b.r - 0.5 ) * 0.5 );
  if ( uFrost.w > 0.0 ) own = mix( own, uRime, uFrost.w * smoothstep( 0.1, 0.9, n.y + ( b.r - 0.5 ) * 0.4 + ( b.b - 0.5 ) * 0.5 ) );
  vec3 col = own * mix( vec3( 0.62, 0.64, 0.68 ), vec3( 1.12, 1.03, 0.86 ), lit );
  col *= 1.0 + ( b.r - 0.5 ) * 0.22 + ( b.b - 0.5 ) * 0.12;
  // Haze pools in the valleys, so each range gets a clean crest against the next.
  float pool = 0.35 * smoothstep( 16.0, 0.0, vP.y );
  // Cut out of black paper at night, the near ones blackest.
  col *= mix( vec3( 1.0 ), vec3( 0.008, 0.013, 0.03 ), uNight );
  gl_FragColor = vec4( mix( col, uHorizon, clamp( vHaze + pool * vHaze, 0.0, 0.94 ) * ( 1.0 - 0.45 * uNight ) ), 1.0 );
  #include <colorspace_fragment>
}`;

interface Range { r: number; h: number; rough: number; seed: number; color: string; crest: string }
const RANGES: readonly Range[] = [
  { r: 128, h: 13, rough: 9, seed: 3, color: '#a3a262', crest: '#8f9a5a' },
  { r: 186, h: 24, rough: 16, seed: 17, color: '#8fa072', crest: '#82966c' },
  { r: 262, h: 40, rough: 26, seed: 29, color: '#8aa092', crest: '#8ba398' },
  // Mountains, as far as the eye of the camera goes. Somebody else's.
  { r: RIM, h: 70, rough: 58, seed: 41, color: '#6f8ea0', crest: '#7d9db0' },
];
/** Crest height of a range at an angle. */
const crest = (g: Range, a: number): number => {
  const x = Math.cos(a) * 2.2 + g.seed, y = Math.sin(a) * 2.2 + g.seed * 1.7;
  return g.h + (noise2(x * 1.4, y * 1.4) - 0.5) * 2 * g.rough * 0.7 + (noise2(x * 4.2, y * 4.2) - 0.5) * g.rough * 0.45;
};

export function hills(): THREE.BufferGeometry {
  const SEG = 112, rows = [[-22, -0.35], [-13, 0.3], [-5, 0.8], [0, 1], [9, 0.9]] as const;
  const pos: number[] = [], col: number[] = [], idx: number[] = [], a = new THREE.Color(), b = new THREE.Color(), c = new THREE.Color();
  for (const g of RANGES) {
    const v0 = pos.length / 3;
    a.set(g.color); b.set(g.crest);
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG * TAU, h = crest(g, t);
      for (const [dr, k] of rows) {
        const r = g.r + dr * (g.r / 128) + (noise2(Math.cos(t) * 3 + dr, Math.sin(t) * 3 + g.seed) - 0.5) * 6;
        pos.push(Math.cos(t) * r, h * k - 1, Math.sin(t) * r);
        c.copy(a).lerp(b, smooth(k)).multiplyScalar(0.93 + 0.16 * noise2(t * 9 + dr, g.seed + dr * 0.3));
        col.push(c.r, c.g, c.b);
      }
    }
    const R = rows.length;
    for (let i = 0; i < SEG; i++) for (let k = 0; k < R - 1; k++) {
      const p = v0 + i * R + k, q = p + R;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

export class Sky {
  readonly group = new THREE.Group();
  /** For whatever else stands so far away that the haze gets it. */
  readonly haze: THREE.Material;
  private readonly trash: { dispose(): void }[] = [];
  tris = 0;
  private readonly horizon = new THREE.Color(LOOK.fogColor); private readonly day = new THREE.Color(LOOK.fogColor); private readonly night = new THREE.Color(DARK.horizon);
  private readonly u = { uMiddle: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uDip: { value: new THREE.Color() }, uCover: { value: new THREE.Vector2(0, 1) }, uHaze: { value: 0.86 } };

  constructor(kit: Kit) {
    const shared = { uBrush: PAINT.uBrush, uPaintTime: PAINT.uPaintTime, uNight: PAINT.uNight, uHorizon: { value: this.horizon }, uSunDir: { value: SUN_DIR } };
    const clouds = new THREE.CanvasTexture(paintClouds());
    clouds.colorSpace = THREE.SRGBColorSpace; clouds.wrapS = THREE.RepeatWrapping; clouds.flipY = false; clouds.anisotropy = 4;
    const domeMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, ...this.u, uClouds: { value: clouds } },
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false,
    });
    const domeGeo = new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, Math.PI * 0.62);
    const dome = new THREE.Mesh(domeGeo, domeMat);
    // Last of the opaques: only the pixels nothing else covered get shaded.
    dome.frustumCulled = false; dome.renderOrder = 5; dome.name = 'sky'; dome.matrixAutoUpdate = false;

    const hillMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uHaze: this.u.uHaze, uHills: YEAR.uHills, uWoods: YEAR.uWoods, uWoods2: YEAR.uWoods2, uFrost: YEAR.uFrost, uRime: YEAR.uRime }, vertexShader: HILL_VERT, fragmentShader: HILL_FRAG, vertexColors: true, toneMapped: false, fog: false,
    });
    this.haze = hillMat;
    const hillGeo = hills(), hill = new THREE.Mesh(hillGeo, hillMat);
    hill.frustumCulled = false; hill.renderOrder = 4; hill.name = 'hills'; hill.matrixAutoUpdate = false;
    this.group.add(dome, hill);
    this.trash.push(clouds, domeMat, domeGeo, hillMat, hillGeo);
    this.tris += domeGeo.index!.count / 3 + hillGeo.index!.count / 3;
    this.woods(kit, hillMat);
  }

  /** The sky of a season. Whoever calls this calls setNight() after it. */
  setLook(l: Look): void {
    const u = this.u, [dip, deep] = l.clouds.dip;
    this.day.copy(l.fog.color); u.uMiddle.value.copy(l.dome.middle); u.uTop.value.copy(l.dome.top); u.uGlow.value.copy(l.dome.glow); u.uDip.value.copy(dip); u.uCover.value.set(deep, l.clouds.cover); u.uHaze.value = l.haze;
  }
  /** 0..1. */
  setNight(k: number): void { this.horizon.copy(this.day).lerp(this.night, k); }

  /** Tree lines along the crests, copses in the near fields and one farmhouse with its chimney. */
  private woods(kit: Kit, mat: THREE.Material): void {
    const part = kit.get('hillTree'), size = part.box.max.y - part.box.min.y, rng = new Rng(2024);
    const spots: { x: number; y: number; z: number; h: number; c: THREE.Color }[] = [];
    const tone = (): THREE.Color => new THREE.Color(rng.pick(['#ffffff', '#f2ecd2', '#e3ead8', '#ffe9c0'])).multiplyScalar(rng.range(0.85, 1.1));
    for (const [gi, count, h0, h1] of [[0, 96, 4.5, 8.5], [1, 84, 6, 11]] as const) {
      const g = RANGES[gi];
      for (let i = 0, t = 0; i < count; i++) {
        // Copses that overlap, then a stretch of bare crest, now and then a loner.
        t += rng.chance(0.2) ? rng.range(0.1, 0.24) : rng.range(0.012, 0.03);
        const r = g.r + rng.range(-5, 1);
        spots.push({ x: Math.cos(t) * r, y: crest(g, t) * lerp(0.84, 0.98, clamp((r - g.r + 5) / 6, 0, 1)) - 1.6, z: Math.sin(t) * r, h: rng.range(h0, h1), c: tone() });
      }
    }
    const mesh = new THREE.InstancedMesh(part.geo, mat, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach((s, i) => {
      const k = s.h / size;
      mesh.setMatrixAt(i, m.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, rng.next() * TAU), sc.set(k * rng.range(0.9, 1.25), k, k * rng.range(0.9, 1.25))));
      mesh.setColorAt(i, s.c);
    });
    mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'woods'; mesh.matrixAutoUpdate = false;
    this.tris += part.tris * spots.length;

    const house = kit.get('farmhouse'), hs = 7.5 / (house.box.max.y - house.box.min.y);
    const home = new THREE.InstancedMesh(house.geo, mat, 1);
    home.setMatrixAt(0, m.compose(at.set(47, groundY(47, -98) - 0.3, -98), q.setFromAxisAngle(up, -0.5), sc.setScalar(hs)));
    home.setColorAt(0, new THREE.Color('#fff6e6'));
    home.frustumCulled = false; home.renderOrder = 3; home.name = 'farmhouse'; home.matrixAutoUpdate = false;
    this.tris += house.tris;
    this.group.add(mesh, home);
    this.trash.push(mesh, home);
  }
  dispose(): void { for (const t of this.trash) t.dispose(); }
}
