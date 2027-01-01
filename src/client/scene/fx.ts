// Every short-lived thing: morph gold, dust, feathers, splashes, wakes, hoof prints, flying earth, a flash on a post, the hay cloud and the fading ghost.
// All sprites share one painted atlas and one instanced draw call; nothing is allocated per frame.
// Two ways in: particles that live by themselves (put), and dabs that somebody places anew every frame (dab).
import * as THREE from 'three';
import { DUST_RADIUS } from '../../shared/constants.ts';
import { inPond } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import type { Quality } from '../contracts.ts';
import { brushTexture, PAINT } from './paint.ts';
import { LOOK, SUN_DIR } from './sky.ts';
import { WATER_Y } from './water.ts';

/** 'smoke': black, out of a pot that was forgotten. 'earth': thrown by paws that mean it. 'chip': off a post or a gate. 'straw': somebody is making herself comfortable. */
export type PuffKind = 'dust' | 'dirt' | 'feather' | 'grass' | 'hay' | 'mud' | 'steam' | 'earth' | 'chip' | 'straw' | 'smoke' | 'corn';

// ------------------------------------------------------------------ atlas
export const S = { puff: 0, puff2: 1, mote: 2, spark: 3, feather: 4, blade: 5, clod: 6, drop: 7, straw: 8, ring: 9, streak: 10, hoof: 11, glow: 12, crown: 13, chip: 14, bubble: 15, note: 16, notes: 17, leaf: 18, jet: 19, smear: 20, arc: 21, haze: 22, corn: 23 } as const;
const CELL = 128, COLS = 4, ROWS = 6;

/** White-to-grey shapes on transparency; the particle colour tints them. */
function paintAtlas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = CELL * COLS; cv.height = CELL * ROWS;
  const ctx = cv.getContext('2d')!, rng = new Rng(88);
  const cell = (i: number, draw: () => void): void => {
    ctx.save();
    ctx.beginPath(); ctx.rect((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL); ctx.clip();
    ctx.translate((i % COLS + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw(); ctx.restore();
  };
  const disc = (x: number, y: number, r: number, c: string): void => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const grey = (v: number, a = 1): string => `rgba(${v},${v},${v},${a})`;
  // Puffs: overlapping dabs, shaded below, with a broken edge.
  for (const i of [S.puff, S.puff2]) cell(i, () => {
    const lumps = Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU + rng.range(-0.3, 0.3), d = k ? rng.range(14, 27) : 0; return [Math.cos(a) * d, Math.sin(a) * d, rng.range(15, 25)] as const; });
    for (const [x, y, r] of lumps) disc(x, y + 3, r + 2, grey(178, 0.9));
    for (const [x, y, r] of lumps) disc(x - 1, y - 3, r - 1, grey(226, 0.85));
    for (const [x, y, r] of lumps) disc(x - 4, y - 8, r * 0.62, grey(255, 0.7));
    ctx.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 46; k++) { const a = rng.next() * TAU, d = rng.range(33, 52), l = rng.range(6, 20); ctx.globalAlpha = rng.range(0.3, 0.9); ctx.strokeStyle = '#000'; ctx.lineWidth = rng.range(1.5, 5); ctx.beginPath(); ctx.moveTo(Math.cos(a) * d - l / 2, Math.sin(a) * d); ctx.lineTo(Math.cos(a) * d + l / 2, Math.sin(a) * d + 2); ctx.stroke(); }
  });
  cell(S.mote, () => { disc(0, 0, 24, grey(190, 0.5)); disc(0, 0, 18, grey(225)); disc(-4, -5, 9, grey(255)); });
  cell(S.spark, () => {
    ctx.fillStyle = grey(255); ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, r = k % 2 ? 8 : k % 4 ? 34 : 56; ctx.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
    ctx.fill();
  });
  cell(S.feather, () => {
    ctx.fillStyle = grey(238); ctx.beginPath(); ctx.moveTo(0, -52); ctx.bezierCurveTo(26, -28, 22, 16, 3, 38); ctx.bezierCurveTo(-20, 16, -24, -28, 0, -52); ctx.fill();
    ctx.strokeStyle = grey(150); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(4, 0, 2, 56); ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 3.5;
    for (const [y, s] of [[-16, 1], [6, -1], [14, 1]]) { ctx.beginPath(); ctx.moveTo(s * 5, y); ctx.lineTo(s * 26, y - 12); ctx.stroke(); }
  });
  cell(S.blade, () => { ctx.fillStyle = grey(230); ctx.beginPath(); ctx.moveTo(-5, 52); ctx.quadraticCurveTo(-16, -8, 10, -54); ctx.quadraticCurveTo(10, -4, 7, 52); ctx.fill(); });
  cell(S.clod, () => { ctx.fillStyle = grey(165); ctx.beginPath(); for (const [x, y] of [[-30, 6], [-18, -24], [10, -30], [32, -8], [26, 22], [-6, 30]]) ctx.lineTo(x, y); ctx.fill(); ctx.fillStyle = grey(240); ctx.beginPath(); for (const [x, y] of [[-26, 2], [-16, -22], [9, -27], [26, -8], [2, 2]]) ctx.lineTo(x, y); ctx.fill(); });
  cell(S.drop, () => { ctx.fillStyle = grey(225); ctx.beginPath(); ctx.moveTo(0, -46); ctx.bezierCurveTo(8, -16, 24, 0, 24, 18); ctx.arc(0, 18, 24, 0, Math.PI); ctx.bezierCurveTo(-24, 0, -8, -16, 0, -46); ctx.fill(); disc(-8, 16, 7, grey(255)); });
  cell(S.straw, () => { ctx.strokeStyle = grey(200); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-50, 8); ctx.quadraticCurveTo(0, -8, 50, 4); ctx.stroke(); ctx.strokeStyle = grey(255); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-48, 5); ctx.quadraticCurveTo(0, -11, 48, 1); ctx.stroke(); });
  cell(S.ring, () => { for (let k = 0; k < 42; k++) { const a = k / 42 * TAU + rng.range(-0.05, 0.05), r = rng.range(45, 54); ctx.globalAlpha = rng.range(0.45, 1); ctx.strokeStyle = grey(rng.range(215, 255)); ctx.lineWidth = rng.range(4, 9); ctx.beginPath(); ctx.arc(0, 0, r, a, a + rng.range(0.14, 0.34)); ctx.stroke(); } });
  // One arm of a wake: a dry horizontal stroke, heavy at the front.
  cell(S.streak, () => { for (let k = 0; k < 9; k++) { ctx.globalAlpha = rng.range(0.5, 0.95); ctx.strokeStyle = grey(rng.range(225, 255)); ctx.lineWidth = rng.range(2, 5.5); const y = (k - 4) * 2.6; ctx.beginPath(); ctx.moveTo(-54 + rng.range(0, 26), y); ctx.quadraticCurveTo(0, y - 5, 50 - rng.range(0, 14), y); ctx.stroke(); } });
  cell(S.hoof, () => { for (const s of [-1, 1]) { ctx.fillStyle = grey(205); ctx.beginPath(); ctx.ellipse(s * 15, 2, 12, 34, s * -0.13, 0, TAU); ctx.fill(); ctx.fillStyle = grey(255); ctx.beginPath(); ctx.ellipse(s * 20, -4, 4, 26, s * -0.13, 0, TAU); ctx.fill(); } });
  cell(S.glow, () => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, grey(255, 1)); g.addColorStop(0.25, grey(255, 0.55)); g.addColorStop(0.6, grey(255, 0.14)); g.addColorStop(1, grey(255, 0)); ctx.fillStyle = g; ctx.fillRect(-64, -64, 128, 128); });
  // Splash: fat tongues of water leaning outward, each with a bead on its tip.
  cell(S.crown, () => {
    for (let k = -3; k <= 3; k++) {
      const x = k * 11, tip = k * 16 + rng.range(-3, 3), y = -34 + Math.abs(k) * 11 + rng.range(-7, 7);
      ctx.fillStyle = grey(k % 2 ? 222 : 245); ctx.beginPath(); ctx.moveTo(x - 10, 54); ctx.quadraticCurveTo(x - 7, 10, tip - 4, y); ctx.lineTo(tip + 4, y); ctx.quadraticCurveTo(x + 9, 10, x + 10, 54); ctx.fill();
      disc(tip, y - 2, 7.5, grey(255));
    }
    ctx.fillStyle = grey(232); ctx.beginPath(); ctx.ellipse(0, 50, 44, 12, 0, 0, TAU); ctx.fill();
  });
  // A sliver with one torn end, lighter where it broke.
  cell(S.chip, () => { ctx.fillStyle = grey(185); ctx.beginPath(); for (const [x, y] of [[-12, 50], [-17, 4], [-8, -52], [1, -36], [6, -48], [15, -8], [11, 42]]) ctx.lineTo(x, y); ctx.fill(); ctx.fillStyle = grey(255); ctx.beginPath(); for (const [x, y] of [[-6, 44], [-11, 2], [-7, -42], [0, -30], [5, -38], [6, 0], [3, 36]]) ctx.lineTo(x, y); ctx.fill(); });
  cell(S.bubble, () => { disc(0, 0, 50, grey(190, 0.28)); ctx.strokeStyle = grey(250, 0.95); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 47, 0, TAU); ctx.stroke(); ctx.strokeStyle = grey(255, 0.8); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, 32, 2.0, 3.1); ctx.stroke(); disc(-17, -21, 8.5, grey(255)); });
  // Cut out of cardboard: dark, with a light edge where the scissors went.
  const note = (x: number, flag: boolean): void => { ctx.save(); ctx.translate(x, 30); ctx.rotate(-0.42); ctx.beginPath(); ctx.ellipse(0, 0, 19, 13.5, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.beginPath(); ctx.rect(x + 11, -44, 7, 70); ctx.fill(); ctx.stroke(); if (flag) { ctx.beginPath(); ctx.moveTo(x + 12, -46); ctx.bezierCurveTo(x + 20, -24, x + 46, -22, x + 34, 8); ctx.bezierCurveTo(x + 36, -12, x + 22, -14, x + 14, -20); ctx.closePath(); ctx.fill(); ctx.stroke(); } };
  for (const [i, two] of [[S.note, false], [S.notes, true]] as const) cell(i, () => {
    for (const [line, fill, w] of [[255, 255, 9], [176, 176, 0.5]] as const) {
      ctx.strokeStyle = grey(line); ctx.fillStyle = grey(fill); ctx.lineWidth = w;
      if (two) { note(-34, false); note(12, false); ctx.beginPath(); for (const [x, y] of [[-23, -48], [30, -54], [30, -38], [-23, -32]]) ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke(); } else note(-12, true);
    }
  });
  cell(S.leaf, () => { ctx.fillStyle = grey(200); ctx.beginPath(); ctx.moveTo(0, -50); ctx.bezierCurveTo(34, -26, 30, 20, 2, 40); ctx.bezierCurveTo(-30, 20, -32, -24, 0, -50); ctx.fill(); ctx.fillStyle = grey(250); ctx.beginPath(); ctx.moveTo(0, -48); ctx.bezierCurveTo(-28, -22, -26, 18, 1, 38); ctx.quadraticCurveTo(-6, 0, 0, -48); ctx.fill(); ctx.strokeStyle = grey(160); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(-3, 6, 3, 56); ctx.stroke(); });
  // Water in a hurry: blunt head up, and what trails behind it.
  cell(S.jet, () => { ctx.fillStyle = grey(228); ctx.beginPath(); ctx.moveTo(0, 60); ctx.bezierCurveTo(-7, 20, -16, -22, -13, -44); ctx.arc(0, -44, 13, Math.PI, 0); ctx.bezierCurveTo(16, -22, 7, 20, 0, 60); ctx.fill(); ctx.fillStyle = grey(255); ctx.beginPath(); ctx.ellipse(-2, -38, 6.5, 14, 0, 0, TAU); ctx.fill(); });
  // A finger drawn sideways through wet paint.
  cell(S.smear, () => {
    for (let k = 0; k < 30; k++) { const y = (k / 29 - 0.5) * 92, half = 56 * Math.sqrt(Math.max(0, 1 - (y / 50) ** 2)) * rng.range(0.72, 1); ctx.globalAlpha = rng.range(0.5, 1) * (1 - 0.5 * (y / 50) ** 2); ctx.strokeStyle = grey(rng.range(206, 255)); ctx.lineWidth = rng.range(3, 7); const g = ctx.createLinearGradient(-half, 0, half, 0); g.addColorStop(0, grey(240, 0)); g.addColorStop(0.3, grey(244, 1)); g.addColorStop(0.7, grey(244, 1)); g.addColorStop(1, grey(240, 0)); ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(-half, y); ctx.quadraticCurveTo(0, y + rng.range(-3, 3), half, y); ctx.stroke(); }
  });
  // Half a hoop, standing on the lower edge of its cell.
  cell(S.arc, () => { ctx.strokeStyle = grey(255); for (const [w, a] of [[9, 0.25], [6, 0.4], [3, 0.6]] as const) { ctx.lineWidth = w; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(0, 60, 54, Math.PI, 0); ctx.stroke(); } });
  // Dust or mist by the yard: no outline, only a middle.
  cell(S.haze, () => { for (let k = 0; k < 26; k++) { const a = rng.next() * TAU, d = rng.range(0, 30), r = rng.range(14, 30), x = Math.cos(a) * d * 1.1, y = Math.sin(a) * d * 0.8, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, grey(rng.range(222, 255), 0.3)); g.addColorStop(1, grey(240, 0)); ctx.fillStyle = g; ctx.fillRect(-64, -64, 128, 128); } });
  cell(S.corn, () => { ctx.fillStyle = grey(190); ctx.beginPath(); ctx.moveTo(0, -40); ctx.bezierCurveTo(34, -30, 36, 24, 0, 38); ctx.bezierCurveTo(-36, 24, -34, -30, 0, -40); ctx.fill(); ctx.fillStyle = grey(255); ctx.beginPath(); ctx.ellipse(-7, -6, 14, 22, 0.2, 0, TAU); ctx.fill(); });
  return cv;
}

const VERT = /* glsl */`
attribute vec4 iPos;    // xyz, rotation
attribute vec4 iShape;  // width, height, sprite (+32 additive), flat (0.25: afloat, below ground level and not ashamed of it; 0.4: a light, in front of whatever makes it)
attribute vec4 iColor;
uniform float uNight;
uniform vec4 uTorch;    // where the lamp is, and how bright
uniform vec3 uBeam;     // where it points
uniform float uMoon;
varying float vLit;
varying vec2 vUv;
varying vec4 vCol;
varying float vAdd;
varying float vY;
varying float vFog;
void main() {
  float s = iShape.z, add = step( 31.5, s );
  s -= add * 32.0;
  vAdd = add; vCol = iColor; vLit = 0.0;
  if ( uNight > 0.0 && add < 0.5 ) {
    // Nothing in here shines by itself, so in the dark it is as dark as the rest, unless somebody points a lamp at it.
    vec3 off = iPos.xyz - uTorch.xyz; float far = length( off );
    vLit = uTorch.w * smoothstep( 0.9636, 0.9985, dot( off, uBeam ) / max( 0.01, far ) ) * min( 1.0, 2.4 * pow( max( far, 1.0 ), -0.55 ) ) * ( 1.0 - smoothstep( 17.0, 27.0, far ) );
    vCol.rgb *= mix( vec3( 1.0 ), vec3( 0.02, 0.03, 0.055 ) * uMoon + vec3( 1.0, 0.76, 0.44 ) * vLit, uNight );
  }
  vec2 cell = vec2( mod( s, ${COLS}.0 ), floor( s / ${COLS}.0 ) );
  vUv = vec2( cell.x + uv.x, cell.y + 1.0 - uv.y ) / vec2( ${COLS}.0, ${ROWS}.0 );
  float c = cos( iPos.w ), n = sin( iPos.w );
  vec2 q = position.xy * iShape.xy;
  vec4 mv;
  if ( iShape.w > 0.5 ) {
    // Flat on the ground: local +y points along the yaw.
    vec3 p = iPos.xyz + vec3( q.x * c + q.y * n, 0.0, - q.x * n + q.y * c );
    vY = 1.0;
    mv = viewMatrix * vec4( p, 1.0 );
  } else {
    mv = viewMatrix * vec4( iPos.xyz, 1.0 );
    if ( iShape.w > 0.3 ) mv.xyz -= normalize( mv.xyz ) * 0.35;
    mv.xy += vec2( q.x * c - q.y * n, q.x * n + q.y * c );
    vY = iShape.w > 0.1 && iShape.w < 0.3 ? 1.0 : ( ( mv - viewMatrix[ 3 ] ) * viewMatrix ).y / max( 0.1, 0.22 * iShape.y );
  }
  vFog = - mv.z;
  gl_Position = projectionMatrix * mv;
  gl_Position.z -= 0.0004 * gl_Position.w * iShape.w;
}`;
const FRAG = /* glsl */`
uniform sampler2D uAtlas;
uniform vec3 uFogColor;
uniform vec2 uFogRange;
varying vec2 vUv;
varying vec4 vCol;
varying float vAdd;
varying float vY;
varying float vLit;
varying float vFog;
void main() {
  vec4 t = texture2D( uAtlas, vUv );
  // Sprites sink softly into the ground instead of being sliced by it.
  float a = t.a * vCol.a * smoothstep( -0.1, 1.0, vY );
  if ( a < 0.004 ) discard;
  vec3 shade = mix( vec3( 0.62, 0.57, 0.6 ), vec3( 1.0 ), smoothstep( 0.55, 1.0, t.r ) );
  vec3 col = mix( vCol.rgb * mix( shade, t.rgb, vAdd ), uFogColor, smoothstep( uFogRange.x, uFogRange.y, vFog ) * ( 1.0 - vAdd ) * ( 1.0 - smoothstep( 0.0, 0.5, vLit ) ) );
  gl_FragColor = vec4( col, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1.0 - vAdd ) );
}`;

// ------------------------------------------------------------------ pool
const MAX = 720, TRACKS = 180, DABS = 1300, STRIDE = 24, DAB = 12;
/** Field offsets in the particle record. */
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, AGE = 6, LIFE = 7, W0 = 8, W1 = 9, ASP = 10, ROT = 11, SPIN = 12, SPR = 13, R = 14, G = 15, B = 16, A = 17, DRAG = 18, GRAV = 19, MODE = 20, FADE = 21, FLOOR = 22;
/** MODE: 0 billboard, 1 flat, 2 billboard spiralling in to (VX, VY, VZ), 3 fluttering feather, 4 billboard on the water, 5 light in front of its lamp. */
const TRACK_LIFE = 20;

export const lin = (h: string): readonly [number, number, number] => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const GOLD = lin('#ffb52a'), GOLD_DEEP = lin('#f0931a'), GOLD_PALE = lin('#ffe38a');
const DUST = lin('#e2c596'), DUST_LIGHT = lin('#f2dfb6'), SOIL = lin('#8a6242'), MUD = lin('#6a4730'), FOAM = lin('#f7f0dc'), WATER = lin('#9cc9bd');
const EARTH = lin('#7d5638'), EARTH_DARK = lin('#5f4029'), EARTH_DUST = lin('#b08a63'), CHIP = lin('#dcae74'), CHIP_PALE = lin('#f0d3a0'), FLASH = lin('#fff3d2'), SMOKE = lin('#d9d2c6');
const SOOT = lin('#3b332e'), SOOT_PALE = lin('#6d625a');
const GREEN = lin('#93ab57'), HAY = lin('#e6c36c'), STEAM = lin('#f8f1e2'), FEATHER = lin('#f6eedd');

interface Ghost { root: THREE.Object3D | null; t: number; mat: THREE.ShaderMaterial }
interface Cloud { x: number; z: number; t: number; life: number; seed: number }
/** The hay cloud is a skirt, a middle and a cap, all inside the rule radius. */
const TIERS = { n: [9, 7, 4], from: [0, 9, 16], r: [1.28, 1.0, 0.42], y: [0.55, 1.35, 2.0], size: [0.86, 0.84, 0.82] } as const;
const BLOBS = 20, CLOUDS = 3, GHOSTS = 6, GHOST_LIFE = 0.5;

const GHOST_VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uK;
varying vec3 vN; varying vec3 vV; varying vec3 vO;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vO = position;
  vec4 mv = modelViewMatrix * vec4( transformed, 1.0 );
  vN = normalize( normalMatrix * objectNormal );
  // Swell in view space so quantised or scaled meshes behave alike.
  mv.xyz += vN * ( 0.015 + 0.11 * uK );
  vV = - mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const GHOST_FRAG = /* glsl */`
uniform sampler2D uBrush;
uniform float uK;
uniform float uNight;
varying vec3 vN; varying vec3 vV; varying vec3 vO;
void main() {
  float n = texture2D( uBrush, vO.xy * 1.3 + vO.z * 0.7 ).r * 0.7 + texture2D( uBrush, vO.zy * 1.1 ).g * 0.3;
  float cut = uK * 0.62 + 0.2;
  if ( n < cut - 0.05 ) discard;
  float rim = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) );
  float burn = smoothstep( cut + 0.14, cut, n );
  vec3 col = mix( vec3( 1.0, 0.4, 0.02 ), vec3( 1.0, 0.8, 0.25 ), clamp( rim * 1.1 + burn, 0.0, 1.0 ) );
  gl_FragColor = vec4( col * ( 1.0 - 0.92 * uNight ), min( 1.0, 0.58 + 0.45 * rim + 0.5 * burn ) * ( 1.0 - uK * uK ) );
  #include <colorspace_fragment>
}`;

// Dust lumps are painted, not lit like stone: three flat tones with brushed borders.
const BLOB_VERT = /* glsl */`
varying vec3 vN; varying vec3 vO; varying vec3 vV; varying float vH;
void main() {
  vO = position + instanceMatrix[3].xyz * 0.3;
  vec4 w = instanceMatrix * vec4( position, 1.0 );
  vN = normalize( mat3( instanceMatrix ) * normal );
  vH = w.y;
  vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BLOB_FRAG = /* glsl */`
uniform sampler2D uBrush;
uniform vec3 uSunDir;
uniform float uNight;
varying vec3 vN; varying vec3 vO; varying vec3 vV; varying float vH;
void main() {
  vec3 n = normalize( vN );
  float b = texture2D( uBrush, vO.xy * 0.55 + vO.z * 0.3 ).r - 0.5;
  float l = dot( n, uSunDir ) * 0.42 + n.y * 0.22 + 0.45 + b * 0.22;
  vec3 col = mix( vec3( 0.3, 0.19, 0.095 ), vec3( 0.47, 0.32, 0.165 ), smoothstep( 0.2, 0.34, l ) );
  col = mix( col, vec3( 0.68, 0.5, 0.27 ), smoothstep( 0.48, 0.6, l ) );
  col = mix( col, vec3( 0.86, 0.69, 0.42 ), smoothstep( 0.82, 0.93, l ) );
  float rim = 1.0 - max( 0.0, dot( n, normalize( vV ) ) );
  col = mix( col, vec3( 0.74, 0.57, 0.34 ), smoothstep( 0.45, 0.95, rim ) * 0.6 );
  col *= ( 0.86 + 0.14 * smoothstep( 0.0, 1.2, vH ) ) * ( 1.0 - 0.95 * uNight );
  gl_FragColor = vec4( col, 1.0 );
  #include <colorspace_fragment>
}`;

export class Fx {
  private readonly p = new Float32Array(MAX * STRIDE);
  private n = 0;
  /** Oldest-first overwrite position once the pool is full. */
  private next = 0;
  private readonly tracks = new Float32Array(TRACKS * 4);
  private trackHead = 0; private trackCount = 0;
  private readonly dabs = new Float32Array(DABS * DAB);
  private dabCount = 0;
  private readonly bPos = new THREE.InstancedBufferAttribute(new Float32Array((MAX + TRACKS + DABS) * 4), 4);
  private readonly bShape = new THREE.InstancedBufferAttribute(new Float32Array((MAX + TRACKS + DABS) * 4), 4);
  private readonly bColor = new THREE.InstancedBufferAttribute(new Float32Array((MAX + TRACKS + DABS) * 4), 4);
  private readonly buffers = [this.bPos, this.bShape, this.bColor];
  /** Write position in the instance buffers while packing. */
  private j = 0;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly mat: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private readonly atlas: THREE.CanvasTexture;
  private readonly blobs: THREE.InstancedMesh;
  private readonly blobMat: THREE.ShaderMaterial;
  private readonly clouds: Cloud[] = Array.from({ length: CLOUDS }, () => ({ x: 0, z: 0, t: 0, life: 0, seed: 0 }));
  private readonly ghosts: Ghost[] = [];
  private readonly rng = new Rng(9);
  private density = 1;
  private dt = 0.016;
  private time = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, quality: Quality) {
    this.atlas = new THREE.CanvasTexture(paintAtlas());
    this.atlas.colorSpace = THREE.SRGBColorSpace; this.atlas.flipY = false;
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo.index = quad.index; this.geo.setAttribute('position', quad.attributes.position); this.geo.setAttribute('uv', quad.attributes.uv);
    for (const b of this.buffers) b.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iPos', this.bPos); this.geo.setAttribute('iShape', this.bShape); this.geo.setAttribute('iColor', this.bColor);
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: { value: this.atlas }, uFogColor: { value: (scene.fog as THREE.Fog | null)?.color ?? new THREE.Color(LOOK.fogColor) }, uFogRange: { value: new THREE.Vector2(LOOK.fogNear, LOOK.fogFar) }, uNight: PAINT.uNight, uTorch: { value: new THREE.Vector4() }, uBeam: { value: new THREE.Vector3(0, 0, 1) }, uMoon: { value: 1 } },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.name = 'fx'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;

    this.blobMat = new THREE.ShaderMaterial({
      uniforms: { uBrush: PAINT.uBrush, uNight: PAINT.uNight, uSunDir: { value: SUN_DIR } }, vertexShader: BLOB_VERT, fragmentShader: BLOB_FRAG, toneMapped: false, fog: false,
    });
    this.blobs = new THREE.InstancedMesh(lump(), this.blobMat, BLOBS * CLOUDS);
    this.blobs.name = 'hay cloud'; this.blobs.frustumCulled = false; this.blobs.count = 0; this.blobs.visible = false; this.blobs.castShadow = true;
    scene.add(this.mesh, this.blobs);

    brushTexture();
    for (let i = 0; i < GHOSTS; i++) this.ghosts.push({
      root: null, t: 0,
      mat: new THREE.ShaderMaterial({ uniforms: { uBrush: PAINT.uBrush, uNight: PAINT.uNight, uK: { value: 0 } }, vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
    });
    this.setQuality(quality);
  }

  /** The only light there is when there is none. null: it is off, or it is day. `farmer`: eyes that are used to electric light. */
  torch(t: { x: number; y: number; z: number; yaw: number; pitch: number } | null, farmer: boolean): void {
    const u = this.mat.uniforms, fog = this.scene.fog as THREE.Fog | null; u.uMoon.value = farmer ? 0.3 : 1;
    (u.uTorch.value as THREE.Vector4).set(t?.x ?? 0, t?.y ?? 0, t?.z ?? 0, t ? 1 : 0);
    if (t) (u.uBeam.value as THREE.Vector3).set(Math.sin(t.yaw) * Math.cos(t.pitch), Math.sin(t.pitch), Math.cos(t.yaw) * Math.cos(t.pitch));
    if (fog) (u.uFogRange.value as THREE.Vector2).set(fog.near, fog.far);
  }

  setQuality(q: Quality): void { this.density = q === 'low' ? 0.55 : q === 'medium' ? 0.8 : 1; }

  // ---------------------------------------------------------------- spawning
  private spawn(): number {
    let i: number;
    if (this.n < MAX) i = this.n++; else { i = this.next; this.next = (this.next + 1) % MAX; }
    const o = i * STRIDE;
    this.p.fill(0, o, o + STRIDE);
    this.p[o + ASP] = 1; this.p[o + FADE] = 0.35; this.p[o + FLOOR] = -99;
    return o;
  }
  private put(x: number, y: number, z: number, sprite: number, c: readonly [number, number, number], alpha: number, w0: number, w1: number, life: number): number {
    const o = this.spawn(), p = this.p;
    p[o + X] = x; p[o + Y] = y; p[o + Z] = z; p[o + SPR] = sprite; p[o + R] = c[0]; p[o + G] = c[1]; p[o + B] = c[2]; p[o + A] = alpha;
    p[o + W0] = w0; p[o + W1] = w1; p[o + LIFE] = life;
    return o;
  }

  /** One touch of the brush, for this frame only. `kind`: 0 billboard, 1 flat on the ground, 0.4 a light in front of its lamp. */
  dab(x: number, y: number, z: number, rot: number, w: number, h: number, sprite: number, c: readonly [number, number, number], alpha: number, kind = 0): void {
    if (this.dabCount >= DABS || alpha < 0.004) return;
    const d = this.dabs, o = this.dabCount++ * DAB;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = rot; d[o + 4] = w; d[o + 5] = h; d[o + 6] = sprite; d[o + 7] = kind; d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = alpha;
  }

  gather(x: number, y: number, z: number, scale: number): void {
    const { p, rng } = this;
    // A ring of light closing on the spot, then motes spiralling in, later ones bigger and faster.
    let o = this.put(x, 0.03, z, S.ring, GOLD, 1, 2.6 * scale, 0.5 * scale, 0.78);
    p[o + MODE] = 1; p[o + SPIN] = 2.4; p[o + FADE] = 0.2;
    o = this.put(x, 0.028, z, S.glow, GOLD, 0.75, 0.6 * scale, 3.0 * scale, 0.84); p[o + MODE] = 1; p[o + FADE] = 0.1;
    o = this.put(x, y, z, S.glow, GOLD, 0.8, 0.25 * scale, 2.0 * scale, 0.84); p[o + FADE] = 0.1;
    // Gold does not shine in the dark either. Whoever changes while the lights are out is seen in the beam of the lamp or not at all.
    const day = 1 - 0.95 * PAINT.uNight.value;
    o = this.put(x, y, z, S.glow + 32, GOLD_PALE, 0.5 * day, 0.1, 1.2 * scale, 0.84); p[o + FADE] = 0.1;
    for (let i = 0; i < 34; i++) {
      const k = i / 34, star = i % 4 === 3;
      o = this.put(x, y, z, star ? S.spark : S.mote, star ? GOLD_PALE : i % 3 ? GOLD : GOLD_DEEP, 1, (star ? 0.34 : 0.2) * (0.75 + k * 0.6) * scale, 0.07 * scale, 0.5);
      p[o + MODE] = 2; p[o + VX] = x; p[o + VY] = y; p[o + VZ] = z;
      p[o + AGE] = -k * 0.34; p[o + ROT] = rng.next() * TAU; p[o + SPIN] = rng.range(2.5, 4.5);
      p[o + DRAG] = rng.range(0.75, 1.35) * scale;       // start radius
      p[o + GRAV] = rng.range(-0.45, 0.75) * scale;      // start height
    }
  }

  burst(x: number, y: number, z: number, scale: number): void {
    const { p, rng } = this;
    let o = this.put(x, 0.035, z, S.ring, GOLD, 1, 0.5 * scale, 3.5 * scale, 0.6); p[o + MODE] = 1; p[o + SPIN] = 1; p[o + FADE] = 0.75;
    o = this.put(x, 0.03, z, S.ring, GOLD_PALE, 0.85, 0.3 * scale, 2.3 * scale, 0.75); p[o + MODE] = 1; p[o + SPIN] = -1.4; p[o + FADE] = 0.8;
    o = this.put(x, y, z, S.glow + 32, GOLD_PALE, 1 - 0.95 * PAINT.uNight.value, 2.2 * scale, 3.0 * scale, 0.22); p[o + FADE] = 1;
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * TAU + rng.range(-0.12, 0.12), v = rng.range(2.1, 3.1) * scale;
      o = this.put(x + Math.cos(a) * 0.2 * scale, 0.14 + rng.next() * 0.16, z + Math.sin(a) * 0.2 * scale, i % 2 ? S.puff : S.puff2, i % 3 ? GOLD : GOLD_PALE, 0.92, 0.2 * scale, rng.range(0.5, 0.72) * scale, rng.range(0.5, 0.8));
      p[o + VX] = Math.cos(a) * v; p[o + VZ] = Math.sin(a) * v; p[o + VY] = rng.range(0.15, 0.7); p[o + DRAG] = 4.2; p[o + ROT] = rng.next() * TAU; p[o + SPIN] = rng.range(-1.6, 1.6); p[o + FADE] = 0.6;
    }
    for (let i = 0; i < 24; i++) {
      const a = rng.next() * TAU, u = rng.range(0.1, 1), v = rng.range(1.6, 3.6) * scale;
      o = this.put(x, y, z, i % 3 ? S.spark : S.mote, i % 2 ? GOLD_PALE : GOLD, 1, rng.range(0.12, 0.26) * scale, 0.02, rng.range(0.45, 0.88));
      p[o + VX] = Math.cos(a) * v * (1 - u * 0.5); p[o + VZ] = Math.sin(a) * v * (1 - u * 0.5); p[o + VY] = v * u; p[o + DRAG] = 2.6; p[o + GRAV] = -3.4; p[o + ROT] = rng.next() * 3; p[o + SPIN] = rng.range(-5, 5); p[o + FADE] = 0.3;
    }
  }

  ghost(mesh: THREE.Object3D): void {
    let g = this.ghosts.find((c) => !c.root);
    if (!g) { g = this.ghosts.reduce((a, b) => (a.t > b.t ? a : b)); this.endGhost(g); }
    mesh.traverse((c) => {
      const m = c as THREE.SkinnedMesh, geo = m.geometry;
      if (!m.isMesh) return;
      m.material = g.mat; m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 7;
      // A baked pose usually borrows the living animal's index. Disposing the ghost would delete that buffer too.
      if (!m.isSkinnedMesh && !geo.userData.shared && geo.index) geo.setIndex(geo.index.clone());
    });
    g.root = mesh; g.t = 0; g.mat.uniforms.uK.value = 0;
    this.scene.add(mesh);
  }
  /** Everything this class has put in the scene. */
  get meshes(): THREE.Object3D[] { return [this.mesh, this.blobs, ...this.ghosts.flatMap((g) => g.root ?? [])]; }
  private endGhost(g: Ghost): void {
    g.root?.removeFromParent();
    g.root?.traverse((c) => {
      const m = c as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      // A skinned clone shares its geometry with the living herd; only a baked pose owns its own.
      if (m.isSkinnedMesh) m.skeleton.dispose(); else if (!m.geometry.userData.shared) m.geometry.dispose();
    });
    g.root = null;
  }

  hayCloud(x: number, z: number, seconds: number): void {
    let c = this.clouds.find((k) => k.t >= k.life);
    c ??= this.clouds.reduce((a, b) => (a.life - a.t < b.life - b.t ? a : b));
    c.x = x; c.z = z; c.t = 0; c.life = seconds; c.seed = this.rng.next() * 100;
    for (let i = 0; i < 26; i++) this.cloudPuff(c, 2.6);
    this.puff(x, 0.5, z, 'hay', 18);
  }
  private cloudPuff(c: Cloud, v: number): void {
    const { p, rng } = this, a = rng.next() * TAU, h = rng.range(0.15, 2.0), r = DUST_RADIUS * Math.sqrt(Math.max(0.1, 1 - (h / 2.7) ** 2)) * rng.range(0.85, 1);
    const o = this.put(c.x + Math.cos(a) * r, h, c.z + Math.sin(a) * r, rng.chance(0.5) ? S.puff : S.puff2, rng.chance(0.5) ? DUST : DUST_LIGHT, 0.85, rng.range(0.5, 0.8), rng.range(1.1, 1.7), rng.range(0.5, 0.95));
    p[o + VX] = Math.cos(a) * v * 0.3; p[o + VZ] = Math.sin(a) * v * 0.3; p[o + VY] = rng.range(0.1, 0.6); p[o + DRAG] = 2.5; p[o + ROT] = rng.range(-0.5, 0.5); p[o + SPIN] = rng.range(-0.7, 0.7); p[o + FADE] = 0.6;
  }

  splash(x: number, z: number, power: number): void {
    const { p, rng } = this, k = clamp(power, 0.15, 2), y = WATER_Y;
    for (let i = 0; i < 2; i++) { const o = this.put(x, y + 0.016, z, S.ring, FOAM, 0.85, 0.25 * k, (1.5 + i * 0.7) * (0.5 + k * 0.5), 0.8 + i * 0.35); p[o + MODE] = 1; p[o + AGE] = -i * 0.12; p[o + ROT] = rng.next() * TAU; p[o + FADE] = 0.8; }
    if (k > 0.45) { const o = this.put(x, y + 0.2 * k, z, S.crown, FOAM, 0.9, 0.5 * k, 1.15 * k, 0.4); p[o + VY] = 0.6; p[o + FADE] = 0.5; }
    for (let i = 0, n = Math.round((9 + 15 * k)); i < n; i++) {
      const a = rng.next() * TAU, v = rng.range(0.5, 1.7) * (0.5 + k * 0.5), o = this.put(x + Math.cos(a) * 0.12, y + 0.03, z + Math.sin(a) * 0.12, S.drop, i % 3 ? FOAM : WATER, 0.95, rng.range(0.08, 0.17) * (0.7 + k * 0.4), 0.05, rng.range(0.45, 0.8));
      p[o + VX] = Math.cos(a) * v; p[o + VZ] = Math.sin(a) * v; p[o + VY] = rng.range(1.5, 3.2) * (0.5 + k * 0.5); p[o + GRAV] = -8.5; p[o + ASP] = 1.5; p[o + FADE] = 0.2; p[o + FLOOR] = y;
    }
    for (let i = 0; i < 5 * k; i++) { const a = rng.next() * TAU, o = this.put(x + Math.cos(a) * 0.15, y + 0.1, z + Math.sin(a) * 0.15, S.puff, FOAM, 0.6, 0.16 * k, 0.45 * k, 0.45); p[o + VX] = Math.cos(a) * 0.9; p[o + VZ] = Math.sin(a) * 0.9; p[o + VY] = 0.7; p[o + DRAG] = 3; p[o + FADE] = 0.7; }
  }

  /** A bird goes under, tail last. What remains is a ring and the question how long it can hold its breath. */
  dive(x: number, z: number): void {
    this.splash(x, z, 0.5);
    this.bubbles(x, z, 5);
  }
  /** Breath from below: each bubble comes up, sits there for a moment and is gone. */
  bubbles(x: number, z: number, count = 9): void {
    const { p, rng } = this;
    for (let i = 0; i < count; i++) {
      const a = rng.next() * TAU, d = 0.3 * Math.sqrt(rng.next()), w = rng.range(0.05, 0.125), late = i * 0.09 + rng.range(0, 0.1), life = rng.range(0.45, 0.85), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
      let o = this.put(bx, WATER_Y + w * 0.3, bz, S.bubble, FOAM, 0.9, 0.02, w, life); p[o + MODE] = 4; p[o + AGE] = -late; p[o + FADE] = 0.06;
      if (i % 2) continue;
      o = this.put(bx, WATER_Y + 0.015, bz, S.ring, FOAM, 0.5, w * 0.8, w * 5, 0.6); p[o + MODE] = 1; p[o + AGE] = -late - life; p[o + FADE] = 0.9;
    }
    const o = this.put(x, WATER_Y + 0.014, z, S.ring, FOAM, 0.45, 0.3, 1.5, 1.1); p[o + MODE] = 1; p[o + ROT] = rng.next() * TAU; p[o + FADE] = 0.9;
  }

  /** At the mouth of a hole that looks towards `yaw`. `out`: somebody has arrived, in a hurry; otherwise only the hind legs say goodbye. */
  burrow(x: number, z: number, yaw: number, out: boolean): void {
    const mx = x + Math.sin(yaw) * 0.45, mz = z + Math.cos(yaw) * 0.45;
    this.puff(mx, 0.12, mz, 'earth', out ? 19 : 11, yaw); this.puff(mx, 0.06, mz, 'dust', out ? 4 : 2, yaw);
    if (out) this.puff(x, 0.25, z, 'earth', 7);
  }

  /** A trap camera on its post takes a picture: light first, then the smoke it was made with. `soft`: for eyes that asked for less. */
  flash(x: number, y: number, z: number, soft = false): void {
    const { p, rng } = this, k = soft ? 0.35 : 1;
    let o = this.put(x, y, z, S.glow + 32, FLASH, k, 1.1, 5.2, 0.16); p[o + MODE] = 5; p[o + FADE] = 0.8;
    o = this.put(x, y, z, S.glow + 32, GOLD_PALE, 0.55 * k, 2.2, 1.1, 0.38); p[o + MODE] = 5; p[o + FADE] = 0.95;
    o = this.put(x, 0.03, z, S.glow + 32, FLASH, 0.6 * k, 6, 7.5, 0.2); p[o + MODE] = 1; p[o + FADE] = 0.9;
    if (!soft) { o = this.put(x, y, z, S.spark + 32, FLASH, 1, 0.5, 2.3, 0.13); p[o + MODE] = 5; p[o + FADE] = 0.5; o = this.put(x, y, z, S.spark + 32, FLASH, 0.8, 0.3, 1.5, 0.17); p[o + MODE] = 5; p[o + ROT] = Math.PI / 4; p[o + FADE] = 0.6; }
    for (let i = 0; i < 5; i++) {
      o = this.put(x + rng.range(-0.05, 0.05), y + 0.05 + i * 0.02, z + rng.range(-0.05, 0.05), i % 2 ? S.puff : S.puff2, SMOKE, 0.62, rng.range(0.1, 0.16), rng.range(0.34, 0.55), rng.range(0.9, 1.5));
      p[o + AGE] = -0.06 - i * 0.03; p[o + VX] = rng.range(-0.15, 0.15); p[o + VZ] = rng.range(-0.15, 0.15); p[o + VY] = rng.range(0.35, 0.75); p[o + DRAG] = 0.9; p[o + ROT] = rng.next() * TAU; p[o + SPIN] = rng.range(-0.8, 0.8); p[o + FADE] = 0.85;
    }
  }

  wake(x: number, z: number, yaw: number, speed: number): void {
    if (speed < 0.12) return;
    const { p, rng } = this, k = clamp(speed / 2.4, 0.25, 1.15);
    // No per-duck state: each call draws its share of an even emission rate.
    if (rng.next() > this.dt * lerp(6, 13, k)) return;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const s of [-1, 1]) {
      const bx = x + fx * 0.08 + fz * s * 0.13, bz = z + fz * 0.08 - fx * s * 0.13;
      const o = this.put(bx, WATER_Y + 0.014, bz, S.streak, FOAM, Math.min(1, 0.8 * k + 0.2), 0.42, 1.25, 1.5);
      // Arms trail back from the breast at about 24 degrees and drift apart.
      p[o + MODE] = 1; p[o + ROT] = yaw + Math.PI / 2 + s * 0.42 * -1; p[o + ASP] = 0.5;
      p[o + VX] = fz * s * 0.4 * k; p[o + VZ] = -fx * s * 0.4 * k; p[o + DRAG] = 0.5; p[o + FADE] = 0.85;
    }
    if (rng.chance(0.35)) { const o = this.put(x - fx * 0.2, WATER_Y + 0.013, z - fz * 0.2, S.ring, FOAM, 0.3 * k, 0.2, 0.75, 1.1); p[o + MODE] = 1; p[o + ROT] = rng.next() * TAU; p[o + FADE] = 0.9; }
  }

  puff(x: number, y: number, z: number, kind: PuffKind, count: number, dirYaw?: number): void {
    const { p, rng } = this, soft = kind === 'dust' || kind === 'steam' || kind === 'smoke';
    const n = soft ? Math.max(1, Math.round(count * this.density)) : count;
    for (let i = 0; i < n; i++) {
      // A direction narrows the spray to a cone; without one it goes everywhere.
      const a = dirYaw === undefined ? rng.next() * TAU : dirYaw + rng.range(-0.5, 0.5), sx = Math.sin(a), sz = Math.cos(a);
      let o: number, v: number;
      switch (kind) {
        case 'dust':
          v = rng.range(0.4, 1.3);
          o = this.put(x + sx * 0.08, y + 0.06 + rng.next() * 0.08, z + sz * 0.08, i % 2 ? S.puff : S.puff2, i % 3 ? DUST : DUST_LIGHT, 0.72, rng.range(0.14, 0.24), rng.range(0.45, 0.8), rng.range(0.5, 0.95));
          p[o + VY] = rng.range(0.15, 0.5); p[o + DRAG] = 2.4; p[o + SPIN] = rng.range(-1.5, 1.5); p[o + FADE] = 0.75; break;
        case 'steam':
          v = rng.range(0.02, 0.14);
          o = this.put(x + sx * 0.03, y, z + sz * 0.03, i % 2 ? S.puff : S.puff2, STEAM, 0.8, rng.range(0.09, 0.15), rng.range(0.32, 0.55), rng.range(0.8, 1.3));
          p[o + VY] = rng.range(0.35, 0.7); p[o + DRAG] = 0.9; p[o + SPIN] = rng.range(-1, 1); p[o + FADE] = 0.8; break;
        case 'smoke':
          v = rng.range(0.04, 0.22);
          o = this.put(x + sx * 0.06, y, z + sz * 0.06, i % 2 ? S.puff : S.puff2, rng.chance(0.3) ? SOOT_PALE : SOOT, 0.8, rng.range(0.18, 0.3), rng.range(1.1, 1.9), rng.range(2.2, 3.4));
          p[o + VY] = rng.range(1.2, 1.8); p[o + DRAG] = 0.2; p[o + SPIN] = rng.range(-0.7, 0.7); p[o + FADE] = 0.85; break;
        case 'dirt': case 'mud':
          v = rng.range(0.5, 1.7);
          o = this.put(x, y + 0.03, z, S.clod, kind === 'mud' ? MUD : SOIL, 1, rng.range(0.07, 0.16), rng.range(0.05, 0.1), rng.range(0.5, 0.9));
          p[o + VY] = rng.range(1.2, 2.8); p[o + GRAV] = -9; p[o + SPIN] = rng.range(-9, 9); p[o + FADE] = 0.15; p[o + FLOOR] = 0.02; break;
        case 'grass':
          v = rng.range(0.3, 1.1);
          o = this.put(x, y + 0.04, z, S.blade, GREEN, 1, rng.range(0.12, 0.21), 0.12, rng.range(0.6, 1.1));
          p[o + VY] = rng.range(0.9, 1.9); p[o + GRAV] = -5; p[o + DRAG] = 1.2; p[o + ASP] = 1.35; p[o + SPIN] = rng.range(-7, 7); p[o + FADE] = 0.2; p[o + FLOOR] = 0.03; break;
        case 'hay':
          v = rng.range(0.4, 1.5);
          o = this.put(x, y + 0.04, z, S.straw, i % 3 ? HAY : DUST_LIGHT, 1, rng.range(0.17, 0.32), 0.2, rng.range(0.7, 1.4));
          p[o + VY] = rng.range(0.9, 2.3); p[o + GRAV] = -3.6; p[o + DRAG] = 1.6; p[o + SPIN] = rng.range(-5, 5); p[o + FADE] = 0.2; p[o + FLOOR] = 0.03; break;
        case 'corn':
          v = rng.range(0.6, 3.4);
          o = this.put(x + sx * 0.1, y, z + sz * 0.1, S.corn, i % 3 ? HAY : GOLD, 1, rng.range(0.045, 0.085), 0.05, rng.range(0.8, 1.5));
          p[o + VY] = rng.range(0.6, 2.6); p[o + GRAV] = -8.5; p[o + DRAG] = 0.5; p[o + SPIN] = rng.range(-9, 9); p[o + FADE] = 0.2; p[o + FLOOR] = 0.02; break;
        case 'earth':
          // Mostly clods, and now and then the dust that was between them.
          if (i % 4 === 3) {
            v = rng.range(0.3, 0.9);
            o = this.put(x + sx * 0.1, y + 0.08, z + sz * 0.1, S.puff2, EARTH_DUST, 0.6, rng.range(0.12, 0.2), rng.range(0.36, 0.6), rng.range(0.45, 0.8));
            p[o + VY] = rng.range(0.3, 0.7); p[o + DRAG] = 2.2; p[o + SPIN] = rng.range(-1.5, 1.5); p[o + FADE] = 0.75; break;
          }
          v = rng.range(0.9, 2.3);
          o = this.put(x, y + 0.05, z, S.clod, i % 3 ? EARTH : EARTH_DARK, 1, rng.range(0.07, 0.19), rng.range(0.05, 0.13), rng.range(0.7, 1.25));
          p[o + VY] = rng.range(1.5, 3.1); p[o + GRAV] = -9; p[o + SPIN] = rng.range(-10, 10); p[o + FADE] = 0.2; p[o + FLOOR] = 0.025; break;
        case 'chip':
          v = rng.range(0.4, 1.4);
          o = this.put(x, y, z, S.chip, i % 3 ? CHIP : CHIP_PALE, 1, rng.range(0.035, 0.07), 0.035, rng.range(0.6, 1.1));
          p[o + VY] = rng.range(0.5, 1.8); p[o + GRAV] = -7.5; p[o + DRAG] = 0.6; p[o + ASP] = 2; p[o + SPIN] = rng.range(-13, 13); p[o + FADE] = 0.2; p[o + FLOOR] = 0.025; break;
        case 'straw':
          v = rng.range(0.25, 0.8);
          o = this.put(x + sx * 0.18, y + 0.05, z + sz * 0.18, S.straw, i % 3 ? HAY : DUST_LIGHT, 1, rng.range(0.11, 0.2), 0.12, rng.range(0.6, 1.1));
          p[o + VY] = rng.range(0.5, 1.15); p[o + GRAV] = -2.6; p[o + DRAG] = 1.8; p[o + SPIN] = rng.range(-4, 4); p[o + FADE] = 0.25; p[o + FLOOR] = 0.03; break;
        case 'feather':
          v = rng.range(0.5, 1.6);
          o = this.put(x, y, z, S.feather, FEATHER, 1, rng.range(0.15, 0.27), 0.2, rng.range(1.2, 2.3));
          p[o + VY] = rng.range(1.2, 2.8); p[o + GRAV] = -1.7; p[o + DRAG] = 2.1; p[o + MODE] = 3; p[o + SPIN] = rng.range(1.5, 3.2); p[o + FADE] = 0.2; p[o + FLOOR] = 0.03; break;
      }
      p[o + VX] = sx * v; p[o + VZ] = sz * v; p[o + ROT] = rng.next() * TAU;
    }
  }

  track(x: number, z: number, yaw: number): void {
    if (inPond(x, z, 0.1)) return;
    const o = this.trackHead * 4;
    this.tracks[o] = x; this.tracks[o + 1] = z; this.tracks[o + 2] = yaw + this.rng.range(-0.15, 0.15); this.tracks[o + 3] = this.time;
    this.trackHead = (this.trackHead + 1) % TRACKS;
    this.trackCount = Math.min(TRACKS, this.trackCount + 1);
  }

  // ---------------------------------------------------------------- per frame
  update(dt: number, _camera: THREE.Camera): void {
    dt = Math.min(dt, 0.1);
    this.dt = dt; this.time += dt;
    for (const g of this.ghosts) if (g.root) { g.t += dt; g.mat.uniforms.uK.value = Math.min(1, g.t / GHOST_LIFE); if (g.t >= GHOST_LIFE) this.endGhost(g); }
    this.boil(dt);
    this.simulate(dt);
    this.pack();
  }

  private simulate(dt: number): void {
    const { p } = this;
    for (let i = 0; i < this.n; i++) {
      const o = i * STRIDE;
      p[o + AGE] += dt;
      if (p[o + AGE] >= p[o + LIFE]) {
        // Swap-remove keeps the live block packed.
        const last = --this.n;
        if (last !== i) p.copyWithin(o, last * STRIDE, (last + 1) * STRIDE);
        i--; continue;
      }
      if (p[o + AGE] < 0 || p[o + MODE] === 2) continue;
      const d = Math.exp(-p[o + DRAG] * dt);
      p[o + VY] += p[o + GRAV] * dt;
      p[o + VX] *= d; p[o + VY] *= d; p[o + VZ] *= d;
      p[o + X] += p[o + VX] * dt; p[o + Y] += p[o + VY] * dt; p[o + Z] += p[o + VZ] * dt;
      if (p[o + Y] < p[o + FLOOR]) { p[o + Y] = p[o + FLOOR]; p[o + VX] *= 0.2; p[o + VZ] *= 0.2; p[o + VY] = 0; p[o + SPIN] *= 0.3; }
      if (p[o + MODE] === 3) { const w = p[o + AGE] * p[o + SPIN] * 2.2; p[o + X] += Math.sin(w) * 0.35 * dt; p[o + ROT] = Math.sin(w) * 0.9 + p[o + SPIN]; } else p[o + ROT] += p[o + SPIN] * dt;
    }
  }

  private pack(): void {
    const { p } = this;
    this.j = 0;
    for (let i = 0; i < this.trackCount; i++) {
      const o = i * 4, k = (this.time - this.tracks[o + 3]) / TRACK_LIFE;
      if (k < 1) this.emit(this.tracks[o], 0.012, this.tracks[o + 1], this.tracks[o + 2], 0.15, 0.15, S.hoof, 1, MUD[0], MUD[1], MUD[2], 0.85 * (1 - smooth((k - 0.35) / 0.65)));
    }
    // Flat marks first, then everything that stands in the air.
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < this.n; i++) {
      const o = i * STRIDE, mode = p[o + MODE], flat = mode === 1 ? 1 : 0;
      if (flat === pass || p[o + AGE] < 0) continue;
      const k = p[o + AGE] / p[o + LIFE], grow = 1 - (1 - k) * (1 - k);
      const w = lerp(p[o + W0], p[o + W1], grow), a = p[o + A] * Math.min(1, k * 14) * Math.min(1, (1 - k) / p[o + FADE]);
      let x = p[o + X], y = p[o + Y], z = p[o + Z];
      if (mode === 2) {
        const e = 1 - k * k, ang = p[o + ROT] + k * p[o + SPIN];
        x = p[o + VX] + Math.cos(ang) * p[o + DRAG] * e; z = p[o + VZ] + Math.sin(ang) * p[o + DRAG] * e;
        y = Math.max(0.05, p[o + VY] + p[o + GRAV] * e + 0.12 * Math.sin(k * Math.PI));
      }
      this.emit(x, y, z, p[o + ROT], w, w * p[o + ASP], p[o + SPR], mode === 4 ? 0.25 : mode === 5 ? 0.4 : flat, p[o + R], p[o + G], p[o + B], a);
    }
    const d = this.dabs;
    for (let i = 0, o = 0; i < this.dabCount; i++, o += DAB) this.emit(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8], d[o + 9], d[o + 10], d[o + 11]);
    this.dabCount = 0;
    const count = this.j / 4;
    this.geo.instanceCount = count; this.mesh.visible = count > 0;
    if (!count) return;
    for (const b of this.buffers) { b.clearUpdateRanges(); b.addUpdateRange(0, this.j); b.needsUpdate = true; }
  }
  private emit(x: number, y: number, z: number, rot: number, w: number, h: number, sprite: number, flat: number, r: number, g: number, b: number, a: number): void {
    const P = this.bPos.array, H = this.bShape.array, C = this.bColor.array, j = this.j;
    P[j] = x; P[j + 1] = y; P[j + 2] = z; P[j + 3] = rot; H[j] = w; H[j + 1] = h; H[j + 2] = sprite; H[j + 3] = flat; C[j] = r; C[j + 1] = g; C[j + 2] = b; C[j + 3] = a;
    this.j = j + 4;
  }

  /** Solid lumps do the hiding, loose sprites do the softness. */
  private boil(dt: number): void {
    let j = 0;
    for (const c of this.clouds) {
      if (c.t >= c.life) continue;
      c.t += dt;
      const grow = smooth(c.t / 0.22) * (1 + 0.14 * Math.sin(clamp(c.t / 0.5, 0, 1) * Math.PI)), out = smooth((c.life - c.t) / 0.4);
      for (let i = 0; i < BLOBS; i++) {
        const tier = i < 9 ? 0 : i < 16 ? 1 : 2, per = TIERS.n[tier], idx = i - TIERS.from[tier], h = (i * 0.618 + c.seed) % 1;
        const a = idx / per * TAU + tier * 0.5 + c.seed + c.t * (0.25 + 0.2 * h) * (i % 2 ? 1 : -1), r = TIERS.r[tier];
        const size = (TIERS.size[tier] + 0.12 * h) * (1 + 0.07 * Math.sin(c.t * (4 + h * 3) + i * 1.7)) * grow * lerp(0.15, 1, out);
        this.v.set(c.x + Math.cos(a) * r * grow, TIERS.y[tier] * lerp(0.4, 1, grow) + 0.25 * (1 - out), c.z + Math.sin(a) * r * grow);
        this.blobs.setMatrixAt(j++, this.m.compose(this.v, this.q.setFromEuler(this.e.set(c.t * 0.5 * h, a * 1.7, h * 6)), this.s.set(size, size * 0.92, size)));
      }
      if (this.rng.next() < dt * 46 * this.density) this.cloudPuff(c, 1.4);
      if (this.rng.next() < dt * 9) this.puff(c.x + this.rng.range(-1.4, 1.4), 1.6, c.z + this.rng.range(-1.4, 1.4), 'hay', 1);
      if (c.t >= c.life) for (let i = 0; i < 22; i++) this.cloudPuff(c, 1);
    }
    this.blobs.count = j; this.blobs.visible = j > 0;
    if (j) this.blobs.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.n = this.next = this.trackHead = this.trackCount = this.dabCount = 0;
    this.geo.instanceCount = 0; this.mesh.visible = false;
    for (const c of this.clouds) c.t = c.life = 0;
    this.blobs.count = 0; this.blobs.visible = false;
    for (const g of this.ghosts) if (g.root) this.endGhost(g);
  }
  dispose(): void {
    this.clear();
    this.mesh.removeFromParent(); this.blobs.removeFromParent();
    this.geo.dispose(); this.mat.dispose(); this.atlas.dispose(); this.blobs.geometry.dispose(); this.blobs.dispose(); this.blobMat.dispose();
    for (const g of this.ghosts) g.mat.dispose();
  }
}

/** A dust lump: an icosphere with a few soft knuckles. */
function lump(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 4).deleteAttribute('uv'), q = g.attributes.position, v = new THREE.Vector3();
  const knobs = [[0.9, 0.2, 0.3], [-0.6, 0.7, 0.4], [0.1, 0.4, -0.9], [-0.7, -0.1, -0.7], [0.3, 0.95, -0.1], [-0.2, -0.3, 0.95], [0.6, -0.5, -0.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i).normalize();
    let k = 0;
    for (const n of knobs) k = Math.max(k, smooth((v.dot(n) - 0.55) / 0.45));
    v.multiplyScalar(0.84 + 0.2 * k); q.setXYZ(i, v.x, v.y, v.z);
  }
  // Smooth normals across the unindexed faces.
  const n = g.attributes.normal, sum = new Map<string, THREE.Vector3>(), key = (i: number): string => `${q.getX(i).toFixed(3)},${q.getY(i).toFixed(3)},${q.getZ(i).toFixed(3)}`;
  g.computeVertexNormals();
  for (let i = 0; i < q.count; i++) { const k = key(i), s = sum.get(k); v.fromBufferAttribute(n, i); if (s) s.add(v); else sum.set(k, v.clone()); }
  for (let i = 0; i < q.count; i++) { v.copy(sum.get(key(i))!).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
