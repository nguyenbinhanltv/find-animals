// The one surface of the whole farm: vertex colour, flat-brush strokes and a warm-to-cool ramp.
import * as THREE from 'three';
import { Rng } from '../../shared/math.ts';
import { PLAIN, ROOFS, YEAR } from './seasons.ts';

export interface PaintOptions {
  tint?: THREE.ColorRepresentation;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  /** Strength of the brush strokes, 1 = default, 0 = flat paint. */
  brush?: number;
  /** Brush tiles per metre of object space. Small props and animals want more than buildings. */
  scale?: number;
  /** 'attr' sways by the vertex colour's alpha, 'height' by local height (instanced plants). */
  sway?: 'attr' | 'height';
  /** Standing crops and thin paper: lit by their own normal, whichever side faces the lens. */
  upright?: boolean;
  /** false: this one brings colours of its own for every season, so its green is not dyed a second time. Means nothing without `sway`. See seasons.ts. */
  season?: boolean;
}

/** Uniforms shared by every painted surface, so one write per frame drives them all. */
export const PAINT = {
  uBrush: { value: null as THREE.Texture | null },
  uPaintTime: { value: 0 },
  /** Interior of the barn: min xz, max xz. Empty by default. */
  uRoom: { value: new THREE.Vector4(1e5, 1e5, 1e5, 1e5) },
  /** Two door centres (xz, xz) the daylight enters through. */
  uDoors: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** How much of the daylight is gone, 0..1. Whatever shines by itself has to ask here whether it may. */
  uNight: { value: 0 },
  /** Where the wind goes (x, z), and how hard, 0..1. */
  uWind: { value: new THREE.Vector3(1, 0, 0) },
};
/** The Farmer's torch, for whatever throws its light back: where it is, where it points, how bright (0 = off), and the slope of its edge. */
export const TORCHLIGHT = { at: new THREE.Vector3(), to: new THREE.Vector3(0, 0, 1), lit: 0, slope: 0.27, /** The lamp in his hand as this screen shows it, from whoever draws it. */ hand: null as THREE.Vector3 | null };
/** A gust, on top of the usual breeze. Strength 0 is an ordinary afternoon. */
export function setWind(x: number, z: number, strength: number): void {
  const l = Math.hypot(x, z);
  if (l > 1e-6) PAINT.uWind.value.set(x / l, z / l, strength); else PAINT.uWind.value.z = strength;
}

// --------------------------------------------------------------------- texture
const SIZE = 256;

/** R: strokes along U. G: strokes along V. B: soft pigment blotches. A: bristle grain. All average 0.5. */
export function brushTexture(): THREE.Texture {
  if (PAINT.uBrush.value) return PAINT.uBrush.value;
  const rng = new Rng(4711), n = SIZE * SIZE;
  const ch = [0, 1, 2, 3].map(() => new Float32Array(n).fill(0.5));
  const wrap = (v: number): number => v & (SIZE - 1);

  const strokes = (buf: Float32Array, count: number, base: number, spread: number, lenA: number, lenB: number, wA: number, wB: number): void => {
    const bristle = new Float32Array(64);
    for (let s = 0; s < count; s++) {
      const a = base + rng.range(-spread, spread), dx = Math.cos(a), dy = Math.sin(a);
      const cx = rng.next() * SIZE, cy = rng.next() * SIZE;
      const len = rng.range(lenA, lenB), hw = rng.range(wA, wB), v = rng.next(), bow = rng.range(-0.12, 0.12);
      for (let i = 0; i < 64; i++) bristle[i] = rng.next();
      for (let t = -len; t <= len; t += 0.8) {
        const k = (t + len) / (2 * len);
        for (let w = -hw; w <= hw; w += 0.8) {
          const row = bristle[Math.floor((w + hw) * 1.25) & 63];
          // Loaded at the start, ragged and dry at the end.
          const body = Math.min(1, k * 9) * (k < 0.62 + row * 0.38 ? 1 : 0) * (1 - 0.55 * (w / hw) ** 4);
          if (body <= 0) continue;
          const b = w + bow * t * (t / len);
          const p = wrap(Math.round(cy + dy * t + dx * b)) * SIZE + wrap(Math.round(cx + dx * t - dy * b));
          const a2 = body * 0.62;
          buf[p] += (v + (row - 0.5) * 0.24 - buf[p]) * a2;
        }
      }
    }
  };
  strokes(ch[0], 210, 0, 0.2, 22, 62, 4, 10);
  strokes(ch[1], 210, Math.PI / 2, 0.3, 18, 52, 4, 9);
  strokes(ch[3], 620, 0.1, 0.5, 8, 22, 0.8, 2);

  // Tileable value noise for the blotches.
  for (const [cells, amp] of [[4, 0.55], [9, 0.3], [19, 0.15]] as const) {
    const grid = Array.from({ length: cells * cells }, () => rng.next() - 0.5);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE * cells, v = y / SIZE * cells, iu = Math.floor(u), iv = Math.floor(v);
      const fu = u - iu, fv = v - iv, su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
      const g = (i: number, j: number): number => grid[((iv + j) % cells) * cells + (iu + i) % cells];
      ch[2][y * SIZE + x] += amp * 1.5 * ((g(0, 0) * (1 - su) + g(1, 0) * su) * (1 - sv) + (g(0, 1) * (1 - su) + g(1, 1) * su) * sv);
    }
  }

  const data = new Uint8Array(n * 4);
  ch.forEach((buf, c) => {
    let mean = 0;
    for (const v of buf) mean += v;
    mean /= n;
    for (let i = 0; i < n; i++) data[i * 4 + c] = Math.max(0, Math.min(255, (buf[i] - mean + 0.5) * 255));
  });
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  PAINT.uBrush.value = tex;
  return tex;
}

// --------------------------------------------------------------------- shader pieces
const VERT_PARS = /* glsl */`
uniform float uPaintScale;
uniform float uPaintTime;
uniform vec3 uWind;
varying vec3 vPaintP;
varying vec3 vPaintN;
varying vec3 vPaintW;
`;
const VERT_BEGIN = /* glsl */`
vPaintP = position * uPaintScale;
vPaintN = objectNormal;
#ifdef USE_INSTANCING
  vPaintP += instanceMatrix[3].xyz * 0.37;
#endif
#if defined( SWAY_ATTR ) || defined( SWAY_HEIGHT )
  {
    #ifdef USE_INSTANCING
      vec2 swayAt = instanceMatrix[3].xz;
    #else
      vec2 swayAt = transformed.xz * 0.6;
    #endif
    #ifdef SWAY_ATTR
      float swayBy = color.a * 0.1;
    #else
      float swayBy = position.y * position.y * 0.55;
    #endif
    float gust = sin( uPaintTime * 0.55 + swayAt.x * 0.16 + swayAt.y * 0.11 ) * 0.5 + 0.7;
    transformed.x += swayBy * gust * sin( uPaintTime * 1.9 + swayAt.x * 1.3 + swayAt.y * 0.7 );
    transformed.z += swayBy * gust * 0.6 * sin( uPaintTime * 1.5 + swayAt.x * 0.8 - swayAt.y * 1.1 );
    if ( uWind.z > 0.0 ) {
      // Everything bows the same way, in waves that run over the farm faster than anybody in it.
      #ifdef SWAY_ATTR
        // A tree has leaves to flutter. A scarecrow would only come apart.
        float give = 0.7 * pow( color.a, 0.7 ), loose = smoothstep( 0.15, 0.6, color.a ); swayAt /= 0.6;
      #else
        float high = max( 0.0, position.y ), give = 0.95 * high * high / ( high + 0.5 ), loose = 1.0;
      #endif
      float own = swayAt.x * 2.3 + swayAt.y * 1.9, wave = sin( dot( swayAt, uWind.xy ) * 0.5 - uPaintTime * 5.5 );
      float lean = 0.74 + 0.26 * wave + 0.13 * loose * sin( uPaintTime * 17.0 + own ), side = 0.16 * loose * sin( uPaintTime * 13.0 + own * 1.7 );
      vec2 push = ( uWind.xy * lean + vec2( - uWind.y, uWind.x ) * side ) * give * uWind.z;
      transformed.y -= dot( push, push ) * 0.5 / max( 0.25, position.y );
      #ifdef USE_INSTANCING
        // Each tuft was planted facing some way of its own.
        push = vec2( dot( instanceMatrix[0].xz, push ), dot( instanceMatrix[2].xz, push ) ) / dot( instanceMatrix[0].xyz, instanceMatrix[0].xyz );
      #endif
      transformed.xz += push;
    }
  }
#endif
`;
const VERT_WORLD = /* glsl */`
{
  vec4 paintWorld = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    paintWorld = batchingMatrix * paintWorld;
  #endif
  #ifdef USE_INSTANCING
    paintWorld = instanceMatrix * paintWorld;
  #endif
  vPaintW = ( modelMatrix * paintWorld ).xyz;
}
`;

/** Strokes, daylight inside the barn, and the ramp that replaces plain Lambert. Shared with the ground. */
export const LIGHT_PARS = /* glsl */`
uniform vec4 uRoom;
uniform vec4 uDoors;
uniform float uNight;
/** What the sunny side gets on top, from everything around it. */
uniform vec3 uBounce;
/** Signed stroke height at this fragment, about -0.5..0.5. */
float gStroke = 0.0;
/** How brightly the torch shines on it. */
float gTorch = 0.0;

/** 1 outdoors. Indoors, daylight falls off with the distance to the doors. */
vec3 paintRoom( vec3 w, float up ) {
  vec2 a = smoothstep( uRoom.xy, uRoom.xy + 0.22, w.xz ) * smoothstep( uRoom.zw, uRoom.zw - 0.22, w.xz );
  float inside = a.x * a.y * ( w.y > 3.2 ? smoothstep( 0.15, -0.05, up ) : 1.0 );
  if ( inside <= 0.0 ) return vec3( 1.0 );
  float d1 = length( ( w.xz - uDoors.xy ) * vec2( 0.8, 1.0 ) ), d2 = length( w.xz - uDoors.zw );
  float glow = 1.3 * exp( - d1 * 0.24 ) + 0.9 * exp( - d2 * 0.36 );
  vec3 fill = vec3( 1.12, 0.97, 0.79 ) * ( 1.0 - 0.04 * w.y ) + vec3( 1.0, 0.8, 0.56 ) * glow;
  // At night it is the other way round: the sky is outside.
  return mix( vec3( 1.0 ), mix( fill, vec3( 0.4 ), uNight ), inside );
}

/** Brush-wobbled lookup, and a soft fade at the border of the shadow frustum. */
vec4 paintShadowCoord( vec4 c ) {
  c.xy += vec2( gStroke, - gStroke ) * 0.0035 * c.w;
  return c;
}
float paintShadowEdge( vec4 c ) {
  vec2 e = abs( c.xy / c.w - 0.5 ) * 2.0;
  return smoothstep( 0.84, 0.98, max( e.x, e.y ) );
}

void RE_Direct_Paint( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float raw = dot( geometryNormal, directLight.direction ) + gStroke * 0.34;
  // A broad lit plane with a brushed terminator reads as paint; a cosine reads as clay.
  float lit = smoothstep( - 0.06, 0.86, raw );
  reflectedLight.directDiffuse += lit * directLight.color * BRDF_Lambert( material.diffuseColor );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Paint

void RE_Direct_Torch( const in IncidentLight torch, const in vec3 geometryNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float raw = dot( geometryNormal, torch.direction ) + gStroke * 0.34;
  // A low beam catches every blade and pebble. A cosine would leave its spot on the ground in the dark.
  float lit = smoothstep( - 0.14, 0.05, raw ) * ( 0.45 + 0.55 * smoothstep( 0.0, 0.7, raw ) );
  vec3 light = lit * torch.color * ( 1.0 + gStroke * 0.5 );
  reflectedLight.directDiffuse += light * BRDF_Lambert( material.diffuseColor );
  gTorch = max( light.r, max( light.g, light.b ) );
}
`;
/** The night swallows everything at a few paces, except what the torch has found. By day this is three's own fog. */
export const FOG_END = /* glsl */`
#ifdef USE_FOG
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth ) * ( 1.0 - 0.94 * smoothstep( 0.0, 0.5, gTorch ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

/** The only spot light on the farm is the Farmer's torch. By day nobody pays for it. */
function torchLoop(src: string): string {
  const from = src.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'), to = src.indexOf('#pragma unroll_loop_end', from);
  if (from < 0 || to < 0) return src;
  return src.slice(0, from) + src.slice(from, to).replace('#pragma unroll_loop_start', 'if ( uNight > 0.0 ) {\n\t#pragma unroll_loop_start')
    .replace(/RE_Direct\(.*\);/, 'RE_Direct_Torch( directLight, geometryNormal, material, reflectedLight );') + '#pragma unroll_loop_end\n\t}' + src.slice(to + '#pragma unroll_loop_end'.length);
}

const shadowCall = 'vDirectionalShadowCoord[ i ] ) : 1.0;';
/** Three's light loop with our shadow lookup. `far` is the shadow value outside the frustum. */
export function lightLoop(far: string): string {
  const src = torchLoop(THREE.ShaderChunk.lights_fragment_begin);
  const at = src.indexOf(shadowCall);
  if (at < 0) return src;
  const from = src.lastIndexOf('? getShadow(', at);
  return src.slice(0, from)
    + `? mix( ${src.slice(from + 2, at)}paintShadowCoord( vDirectionalShadowCoord[ i ] ) ), ${far}, paintShadowEdge( vDirectionalShadowCoord[ i ] ) ) : 1.0;`
    + src.slice(at + shadowCall.length);
}

/** Where things lie in the yard: see landTexture(). */
export const LIES_PARS = /* glsl */`
uniform sampler2D uLies;
uniform vec4 uLand;
uniform vec4 uFrost;
uniform vec3 uRime;
`;
const FRAG_PARS = /* glsl */`
uniform sampler2D uBrush;
uniform float uBrushAmt;
varying vec3 vPaintP;
varying vec3 vPaintN;
varying vec3 vPaintW;
#if defined( SWAY_ATTR ) || defined( SWAY_HEIGHT )
  #define LAND
  uniform float uPaintScale;
  uniform vec4 uDye;
  /** Where green begins, and how much frost stays on it. */
  uniform vec2 uKey;
${LIES_PARS}
#endif
`;
/** Of all this only what is green turns with the year: more green than red by so much, and far from blue. */
const TURN = /* glsl */`
  #ifdef LAND
  {
    float leafy = smoothstep( uKey.x, uKey.x + 0.12, 1.0 - diffuseColor.r / max( 1e-4, diffuseColor.g ) ) * smoothstep( 1.35, 1.7, diffuseColor.g / max( 1e-4, diffuseColor.b ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, uDye.rgb * dot( diffuseColor.rgb, vec3( 0.3, 0.55, 0.15 ) ), leafy * uDye.a );
    if ( uFrost.x > 0.0 ) {
      // Frost falls from the open sky: on what looks up, not under a roof, and near the ground only where the ground is white as well.
      vec4 lies = texture2D( uLies, ( vPaintW.xz - uLand.xy ) / uLand.zw );
      float open = smoothstep( - 0.17, - 0.06, vPaintW.y - lies.b * ${ROOFS.toFixed(1)} ), ragged = ( stroke.a - 0.5 ) * 0.4 + ( stroke.b - 0.5 ) * 0.3, white, thaw = 0.0;
      #ifdef SWAY_HEIGHT
        float high = vPaintP.y / uPaintScale;
        white = uFrost.y * smoothstep( 0.05, 0.34, high + ragged * 0.12 ) * mix( 1.0, 0.5, smoothstep( 0.45, 0.7, high ) ) * lies.r;
      #else
        white = uFrost.x * uKey.y * smoothstep( 0.15, 0.65, dot( normalize( vNormal ), viewMatrix[ 1 ].xyz ) + ragged ) * mix( lies.r, 1.0, smoothstep( 0.1, 0.45, vPaintW.y ) );
        // Where the sun looks straight at it, it has begun to go. It would be too bright there anyway.
        #if NUM_DIR_LIGHTS > 0
          thaw = smoothstep( 0.4, 1.0, dot( normalize( vNormal ), directionalLights[ 0 ].direction ) );
        #endif
      #endif
      diffuseColor.rgb = mix( diffuseColor.rgb, uRime * ( 1.0 - 0.35 * thaw ), white * open * ( 1.0 - 0.4 * thaw ) );
    }
  }
  #endif
`;
const FRAG_COLOR = /* glsl */`
{
  vec3 pw = abs( vPaintN ); pw *= pw; pw *= pw; pw /= max( 1e-4, pw.x + pw.y + pw.z );
  vec4 stroke = texture2D( uBrush, vPaintP.zy ) * pw.x + texture2D( uBrush, vPaintP.xz ) * pw.y + texture2D( uBrush, vPaintP.xy ) * pw.z;
  gStroke = ( stroke.r - 0.5 + ( stroke.a - 0.5 ) * 0.35 ) * uBrushAmt;
${TURN}
  diffuseColor.rgb *= 1.0 + gStroke * 0.3;
  diffuseColor.rgb *= mix( vec3( 1.06, 1.0, 0.91 ), vec3( 0.94, 0.99, 1.06 ), clamp( 0.5 + ( stroke.b - 0.5 ) * 1.4 * uBrushAmt, 0.0, 1.0 ) );
}
`;
/** Runs after the lights: room daylight, sun bounce on the sunny side, a thin sky rim. */
export const LIGHT_END = /* glsl */`
{
  vec3 worldN = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
  vec3 room = paintRoom( vPaintW, worldN.y ), sheen = vec3( 0.42, 0.4, 0.38 );
  float day = 1.0 - uNight;
  #if NUM_HEMI_LIGHTS > 0
    // In the dark an edge against the sky is all there is to see of anybody.
    sheen = mix( sheen, hemisphereLights[ 0 ].skyColor * 0.9, uNight );
  #endif
  reflectedLight.indirectDiffuse *= room;
  #if NUM_DIR_LIGHTS > 0
    float toSun = dot( normal, directionalLights[ 0 ].direction ) * 0.5 + 0.5;
    reflectedLight.indirectDiffuse += diffuseColor.rgb * uBounce * toSun * toSun * room * day;
  #endif
  float rim = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
  rim *= rim; rim *= rim;
  reflectedLight.indirectDiffuse += ( diffuseColor.rgb * 0.7 + 0.05 ) * sheen * rim * saturate( worldN.y * 0.6 + 0.5 ) * room;
  // Opaque pigment never goes to ink: shade keeps a chalky, slightly grey body.
  vec3 total = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float value = dot( total, vec3( 0.3, 0.55, 0.15 ) );
  reflectedLight.indirectDiffuse += ( vec3( value ) * vec3( 1.02, 0.98, 1.0 ) - total ) * mix( 0.24, 0.06, smoothstep( 0.02, 0.35, value ) ) * ( 0.3 + 0.7 * day ) + vec3( 0.008, 0.0068, 0.0076 ) * day;
  #ifdef TONE_MAPPING
    // Neutral tone mapping subtracts its toe from every channel, which turns brick red into crimson.
    // Hand the toe back in advance; only the highlight shoulder is wanted.
    vec3 done = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    float low = max( 0.0, min( done.r, min( done.g, done.b ) ) );
    reflectedLight.indirectDiffuse += ( low < 0.04 ? 0.4 * sqrt( low ) : low + 0.04 ) - low;
  #endif
}
`;

/** What counts as green, and how much frost stays on it: fresh leaves, tufts that were planted in all sorts of yellow. Corn brings the colours of every season along and only wants less frost. */
const KEY = { leaves: [-0.06, 1], tufts: [-0.2, 1], corn: [-0.34, 0.45] } as const;
/** `dye`: what becomes of its green over the year, or nothing. Only what sways asks for it. */
export function patchPaint(shader: THREE.WebGLProgramParametersWithUniforms, scale: number, brush: number, dye: keyof typeof KEY | null = 'leaves'): void {
  Object.assign(shader.uniforms, PAINT, YEAR, { uPaintScale: { value: scale }, uBrushAmt: { value: brush }, uDye: dye && dye !== 'corn' ? YEAR.uLeaves : PLAIN, uKey: { value: new THREE.Vector2(...KEY[dye ?? 'leaves']) } });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BEGIN}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_WORLD}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
    .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${LIGHT_PARS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
    // Blades and petals are lit like the meadow around them, whichever side faces the lens.
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#if defined( SWAY_HEIGHT ) || defined( UPRIGHT )\n  normal = normalize( vNormal );\n#endif')
    .replace('#include <lights_fragment_begin>', lightLoop('1.0'))
    .replace('#include <aomap_fragment>', LIGHT_END)
    .replace('#include <fog_fragment>', FOG_END);
}

// --------------------------------------------------------------------- materials
const cache = new Map<string, THREE.MeshLambertMaterial>();

export function paintMaterial(opts: PaintOptions = {}): THREE.MeshLambertMaterial {
  const tint = new THREE.Color(opts.tint ?? 0xffffff), opacity = opts.opacity ?? 1;
  const transparent = opts.transparent ?? opacity < 1;
  const side = opts.side ?? THREE.FrontSide, brush = opts.brush ?? 1, scale = opts.scale ?? 1.7, sway = opts.sway ?? '', season = opts.season ?? true;
  const key = [tint.getHexString(), transparent, opacity, side, brush, scale, sway, season, opts.upright].join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  brushTexture();
  const mat = new THREE.MeshLambertMaterial({ color: tint, vertexColors: true, transparent, opacity, side });
  if (sway) mat.defines = { ...mat.defines, [sway === 'attr' ? 'SWAY_ATTR' : 'SWAY_HEIGHT']: '' };
  if (opts.upright) mat.defines = { ...mat.defines, UPRIGHT: '' };
  mat.onBeforeCompile = (shader) => patchPaint(shader, scale, brush, season ? sway === 'height' ? 'tufts' : 'leaves' : null);
  mat.customProgramCacheKey = () => `paint|${sway}`;
  mat.name = `paint ${key}`;
  cache.set(key, mat);
  return mat;
}

export function disposePaint(): void {
  for (const m of cache.values()) m.dispose();
  cache.clear();
  PAINT.uBrush.value?.dispose();
  PAINT.uBrush.value = null;
}
