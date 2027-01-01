// The painted ground: one canvas for the whole farm, a gently shaped terrain with the lake and the stream in it, and its material.
import * as THREE from 'three';
import { getMap, MUD, POND, rotX, rotZ, ROUTES, STREAM_HW, STREAMS, type MapObject } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import { brushTexture, FOG_END, LIGHT_END, LIGHT_PARS, lightLoop, PAINT } from './paint.ts';

/** World rectangle covered by the painted canvas and the baked shade: all of the farm, whatever part of it is open. */
export const PAINTED = { x: -53, z: -43, w: 106, d: 86 } as const;

// ------------------------------------------------------------------ small noise
const NG = 64;
const grid = (() => { const r = new Rng(90210); return Float32Array.from({ length: NG * NG }, () => r.next()); })();
/** Smooth value noise, 0..1, period 64 cells. */
export function noise2(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = (iy & 63) * NG, b = ((iy + 1) & 63) * NG, p = ix & 63, q = (ix + 1) & 63;
  return lerp(lerp(grid[a + p], grid[a + q], u), lerp(grid[b + p], grid[b + q], u), v);
}

// ------------------------------------------------------------------ water
type Pt2 = readonly [number, number];
/** Middle line of the stream from horizon to horizon, north to south. What it does inside the lake nobody sees. */
const COURSE: readonly Pt2[] = [[10, -170], [34, -105], [23, -70], ...[...STREAMS[0]].reverse(), ...STREAMS[1], [22, 75], [9, 110], [30, 170]];
/** Where the middle line is at z. Terrain and water are woven along it, so the banks run clean. */
export function courseX(z: number): number {
  let i = 1;
  while (i < COURSE.length - 1 && COURSE[i][1] < z) i++;
  const [ax, az] = COURSE[i - 1], [bx, bz] = COURSE[i];
  return lerp(ax, bx, clamp((z - az) / (bz - az), 0, 1));
}
/** 1 by the lake, 0 by the stream. Belongs to the last call of shore(). */
let lakeside = 0;
/** Metres from the nearest waterline, negative = wet. Bridges do not count. */
export function shore(x: number, z: number): number {
  const ux = (x - POND.x) / POND.rx, uz = (z - POND.z) / POND.rz, e = Math.hypot(ux, uz);
  const lake = e < 0.05 ? -POND.rz : (e - 1) * e / Math.hypot(ux / POND.rx, uz / POND.rz);
  let run = 1e9;
  for (let i = 1; i < COURSE.length; i++) {
    const [ax, az] = COURSE[i - 1], [bx, bz] = COURSE[i];
    if (z < az - 8 || z > bz + 8) continue;
    const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    run = Math.min(run, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  run -= STREAM_HW;
  lakeside = smooth((run - lake) / 3 + 0.5);
  // The corners at the mouths are washed round, and no bank was drawn with a ruler.
  const h = clamp(0.5 + (run - lake) / 1.2, 0, 1), d = lerp(run, lake, h) - 0.6 * h * (1 - h);
  return d > 3 ? d : d + (noise2(x * 0.8 + 3, z * 0.8) - 0.5) * 0.2;
}

/** Ground height. 0 everywhere bodies walk, except the beds of the lake and the stream. */
export function groundY(x: number, z: number): number {
  const s = shore(x, z);
  if (s < 0.35) return -0.2 * smooth(0.35 - s) - 0.34 * smooth((-0.6 - s) / 2.2);
  const out = Math.max(Math.abs(x) - 56, Math.abs(z) - 51, 0);
  if (out <= 0) return 0;
  // The stream keeps its level, so the hills have to let it through.
  return (smooth(out / 90) * (7 + 6 * noise2(x * 0.022 + 9, z * 0.022)) + smooth(out / 14) * (noise2(x * 0.06, z * 0.06 + 5) - 0.45) * 1.2) * smooth((s - 1) / 18);
}

// ------------------------------------------------------------------ where feet have been
interface Trail { pts: readonly Pt2[]; w: number }
/** Worn routes. Widths are half-widths. */
const TRAILS: readonly Trail[] = [
  { w: 1.3, pts: [[6, 74], [9.6, 52], [10.4, 38], [11, 30], [10.6, 24.4], [8.4, 19.6], [3.4, 18.3], [0, 17.4], [0, 12], [-1, 7], [-1.4, 2]] },
  ...ROUTES.map((r) => ({ w: 1.3, pts: r.points })),
  // Through the barn, the coop run and the hay, and over the north bridge.
  { w: 1.3, pts: [[-3, 0], [-8, -1.2], [-14, -2], [-18.5, -2], [-20, -6.5], [-20, -10.4], [-17.2, -13], [-13, -12], [-10, -12], [-7.8, -13.4], [-6.4, -14.7], [-2, -14.9], [4, -15.1], [9, -15], [13, -14.7], [16.4, -14.5], [17.8, -12.4], [19.8, -10.8], [26, -11.8], [29, -11.4]] },
  { w: 1, pts: [[2.6, -2], [6, -5.6], [10.6, -7.8], [15, -9.8], [18, -10.8]] },
  { w: 0.9, pts: [[-1.2, -2], [-1.7, -8], [-1.6, -14.6]] },
  // Over the south bridge; the other one to the tower.
  { w: 1.1, pts: [[0, 17.4], [5, 17.8], [10, 16.2], [14.7, 15.1], [21, 14.5], [26, 14.7], [31, 15]] },
  { w: 0.9, pts: [[4, 5], [7.4, 9.8], [9.8, 14], [10.4, 15.8]] },
  // All round the far bank: pen, road, orchard, mill.
  { w: 1.2, pts: [[29, -11.4], [30.6, -9.6], [31, -7.2], [32.2, -5.6], [34, -3.4], [34, -2]] },
  { w: 1, pts: [[30.7, 7.4], [31, 10.4], [31, 15], [29.5, 16.8], [29.5, 19.6], [30.1, 21.4], [28.8, 23.8], [28.8, 26.2], [33, 26], [35.4, 24.4], [38.2, 23.9], [39.2, 22.2], [38.2, 19.6], [38.1, 16.6], [39.6, 13.2], [42, 11.4], [42.8, 7.4], [42.2, 3.6], [41.3, 1.2], [40, -1.2], [38.6, -3], [38.4, -5], [39, -10.6], [37.8, -14.2], [34, -14.4]] },
  { w: 1, pts: [[36.4, -3.6], [38.6, -3]] },
  { w: 0.95, pts: [[38, -14], [41.2, -17.4], [41, -22.6], [37.2, -25.6], [31.4, -25.6]] },
  // West: between the sunflowers, past the shed to the machines, and through the market.
  { w: 1, pts: [[-2.6, 9.6], [-7, 10.1], [-11.3, 10.1], [-13.6, 11.9], [-19.4, 12.6], [-26.8, 12.4], [-30.2, 8.8], [-30.1, 4.6], [-31, -1], [-32.4, -6.4], [-31, -11.8], [-32.6, -16.2], [-34.4, -18], [-36.4, -18], [-39.6, -18], [-41.8, -20.6]] },
  { w: 1, pts: [[-30.4, 8.2], [-32, 7.2], [-34.4, 7.9], [-36.2, 9.1], [-38.8, 10.3], [-38.6, 4.6], [-38, -1], [-38.4, -7], [-37.9, -11.6], [-38.6, -15.4], [-39.4, -18]] },
  { w: 0.95, pts: [[-31, -11.8], [-26.4, -11], [-20, -10.4]] },
  { w: 0.8, pts: [[-27, 12.4], [-27, 17.4], [-26.4, 20], [-26.8, 22.8], [-23.4, 23.6], [-19.4, 24], [-17.4, 26], [-13.8, 25.6], [-13, 22.8], [-12.6, 21], [-8.6, 19.6], [-4, 18.4], [0, 17.4]] },
  // The track behind the hedges.
  { w: 1.1, pts: [[-34.4, -18], [-32.6, -23], [-27, -24.8], [-22.6, -23.8], [-18, -23.2], [-14, -23.5], [-8, -24.6], [6, -24.6], [9.4, -23.7], [15, -23.6], [18.6, -21.6], [18.4, -16], [18.2, -11]] },
  { w: 0.85, pts: [[5, -25], [4.8, -29], [6, -33]] },
];
/** Trampled places: x, z, half-sizes, how bare. */
const BARE: readonly (readonly [number, number, number, number, number])[] = [
  [-1, 1.8, 10.2, 7.8, 1], [0, 16.4, 3.6, 2.6, 0.9], [4.3, 10.2, 2.4, 2.4, 0.8], [12, 12.2, 2, 2, 0.7], [-21.6, -15, 4.8, 3.8, 0.8], [31, -13.5, 5, 4.6, 0.8],
  [-41.4, 5, 3.8, 9.4, 0.9], [-41.6, -24.6, 5, 6, 0.85], [-34, 5.6, 2.4, 1.8, 0.85], [39.6, -1.6, 2.4, 3, 0.7],
  // Under the corn: too dry for grass.
  [-0.4, 26.6, 7.6, 5, 0.5], [-2.4, 34.2, 9, 3.2, 0.5], [31.6, -31.1, 5.2, 5.2, 0.5],
];

const RES = 4, FW = PAINTED.w * RES, FH = PAINTED.d * RES;
/** What does not depend on who plays: distance to the next trail, its heading, and how bare the earth is. */
interface Worn { d: Float32Array; a: Float32Array; w: Float32Array }
let worn: Worn | null = null;
function ground(): Worn {
  if (worn) return worn;
  const d = new Float32Array(FW * FH).fill(9), a = new Float32Array(FW * FH), w = new Float32Array(FW * FH), farm = getMap(2);
  const each = (x0: number, z0: number, x1: number, z1: number, f: (i: number, x: number, z: number) => void): void => {
    for (let j = Math.max(0, Math.floor((z0 - PAINTED.z) * RES)); j < Math.min(FH, (z1 - PAINTED.z) * RES); j++)
      for (let k = Math.max(0, Math.floor((x0 - PAINTED.x) * RES)); k < Math.min(FW, (x1 - PAINTED.x) * RES); k++) f(j * FW + k, PAINTED.x + (k + 0.5) / RES, PAINTED.z + (j + 0.5) / RES);
  };
  for (const t of TRAILS) for (let i = 1; i < t.pts.length; i++) {
    const [ax, az] = t.pts[i - 1], dx = t.pts[i][0] - ax, dz = t.pts[i][1] - az, l2 = dx * dx + dz * dz, m = t.w + 2, turn = Math.atan2(dz, dx);
    each(Math.min(ax, ax + dx) - m, Math.min(az, az + dz) - m, Math.max(ax, ax + dx) + m, Math.max(az, az + dz) + m, (c, x, z) => {
      const k = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), ex = x - ax - dx * k, ez = z - az - dz * k, q = Math.sqrt(ex * ex + ez * ez) - t.w;
      if (q < d[c]) { d[c] = q; a[c] = turn; }
    });
  }
  const rag = (x: number, z: number): number => (noise2(x * 0.55 + 3, z * 0.55) - 0.5) * 1.1 + (noise2(x * 1.7, z * 1.7 + 7) - 0.5) * 0.5;
  each(PAINTED.x, PAINTED.z, PAINTED.x + PAINTED.w, PAINTED.z + PAINTED.d, (c, x, z) => { if (d[c] < 1.5) w[c] = smooth(0.5 - (d[c] + rag(x, z)) / 1.1); });
  // Wherever there is something to eat, somebody has been standing.
  for (const [x0, z0, rx, rz, k] of [...BARE, ...farm.food.filter((f) => f.kind === 'trough').map((f) => [f.x, f.z, 2.1, 2.1, 0.75] as const)])
    each(x0 - rx * 1.5, z0 - rz * 1.5, x0 + rx * 1.5, z0 + rz * 1.5, (c, x, z) => {
      const u = Math.abs(x - x0) / rx, v = Math.abs(z - z0) / rz, q = Math.cbrt(u * u * u + v * v * v);
      w[c] = Math.max(w[c], smooth((1.1 - q) * Math.min(rx, rz) / 1.6 + rag(x, z) * 0.6) * k);
    });
  // Clover wins against any number of feet.
  for (const f of farm.food) if (f.kind === 'grass') each(f.x - f.r * 1.3, f.z - f.r * 1.3, f.x + f.r * 1.3, f.z + f.r * 1.3, (c, x, z) => { w[c] *= smooth((Math.hypot(x - f.x, z - f.z) - f.r * 0.75) / (f.r * 0.5)); });
  return (worn = { d, a, w });
}
const cellAt = (x: number, z: number): number => clamp(Math.floor((z - PAINTED.z) * RES), 0, FH - 1) * FW + clamp(Math.floor((x - PAINTED.x) * RES), 0, FW - 1);
/** 0 = meadow, 1 = bare dusty earth. Drives both the paint and where grass refuses to grow. */
export const wear = (x: number, z: number): number => ground().w[cellAt(x, z)];

// ------------------------------------------------------------------ painting
type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, j = 0): string => `rgb(${clamp(c[0] + j, 0, 255) | 0},${clamp(c[1] + j, 0, 255) | 0},${clamp(c[2] + j * 0.8, 0, 255) | 0})`;

const GRASS = hex('#8d9a58'), GRASS_LIT = hex('#a6a863'), GRASS_DEEP = hex('#7a8a50'), DRY = hex('#b5a76c');
const DIRT = hex('#c49c6e'), DUST = hex('#d6b88c'), DIRT_DEEP = hex('#a97f55');
const SOIL = hex('#7b573b'), SOIL_DARK = hex('#604129'), SOIL_LIT = hex('#9c7550');
const CLOVER = [hex('#6f8c48'), hex('#7f9c52'), hex('#5f7c40'), hex('#8fa95a')];
const SAND = hex('#bfa377'), DAMP = hex('#8f7753'), BED = hex('#5f8a7c'), DEEP = hex('#3c6f6b');
const FLOOR = hex('#a98459'), STRAW = [hex('#dcb864'), hex('#ecd089'), hex('#c69a4c')];

/** What the ground wants to be at a point, before the brush touches it. */
function pigment(x: number, z: number): RGB {
  const big = noise2(x * 0.11 + 20, z * 0.11), mid = noise2(x * 0.42, z * 0.42 + 30);
  let c = mix(GRASS, GRASS_LIT, smooth(big * 1.3 - 0.15));
  c = mix(c, GRASS_DEEP, smooth(mid * 1.6 - 0.7) * 0.7);
  const w = wear(x, z);
  const dust = mix(DIRT, DUST, smooth(mid * 0.7 + big * 0.7 - 0.2));
  c = w < 0.45 ? mix(c, DRY, w / 0.45 * 0.9) : mix(mix(c, DRY, 0.9), dust, smooth((w - 0.45) / 0.35));
  // A beach by the lake, a narrow damp lip by the stream.
  const s = shore(x, z);
  if (s < 1.3) {
    const wide = lerp(0.5, 0.9, lakeside);
    c = mix(c, SAND, smooth((wide + 0.25 - s + (mid - 0.5) * 0.5) / wide));
    c = mix(c, DAMP, smooth((0.3 - s) / 0.35) * 0.65);
    if (s < 0) c = mix(mix(c, BED, smooth(-s / 0.8)), DEEP, smooth((-0.9 - s) / 2.6));
  }
  return c;
}

export interface PaintedGround { canvas: HTMLCanvasElement; ms: number }

/** Paints the whole farm. `px` is the canvas width. */
export function paintGround(px: number): PaintedGround {
  const t0 = performance.now();
  const map = getMap(2), paths = ground(), S = px / PAINTED.w, rng = new Rng(1234);
  const canvas = document.createElement('canvas');
  canvas.width = px; canvas.height = Math.round(PAINTED.d * S);
  const ctx = canvas.getContext('2d', { alpha: false })!;

  // Underpainting: a coarse pigment field scaled up.
  const field: RGB[] = new Array(FW * FH);
  const small = document.createElement('canvas'); small.width = FW; small.height = FH;
  const sctx = small.getContext('2d')!, img = sctx.createImageData(FW, FH);
  for (let j = 0, i = 0; j < FH; j++) for (let k = 0; k < FW; k++, i++) {
    const c = pigment(PAINTED.x + (k + 0.5) / RES, PAINTED.z + (j + 0.5) / RES);
    field[i] = c;
    img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);

  // From here on everything is in metres.
  ctx.setTransform(S, 0, 0, S, -PAINTED.x * S, -PAINTED.z * S);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const at = (x: number, z: number): RGB => field[cellAt(x, z)];
  const dab = (x: number, z: number, a: number, len: number, w: number, color: string, alpha: number): void => {
    const dx = Math.cos(a) * len / 2, dz = Math.sin(a) * len / 2, b = rng.range(-0.18, 0.18) * len;
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x - dx, z - dz); ctx.quadraticCurveTo(x - dz * b, z + dx * b, x + dx, z + dz); ctx.stroke();
  };
  const spot = (x: number, z: number, rx: number, rz: number, a: number, color: string, alpha: number): void => {
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, z, rx, rz, a, 0, TAU); ctx.fill();
  };
  /** Ragged filled patch. */
  const blob = (x: number, z: number, r: number, color: string, alpha: number, rough = 0.16, seed = 0): void => {
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = i / 26 * TAU, k = r * (1 + (noise2(Math.cos(a) * 1.7 + 11 + seed, Math.sin(a) * 1.7 + 11 + seed) - 0.5) * 2 * rough);
      ctx.lineTo(x + Math.cos(a) * k, z + Math.sin(a) * k);
    }
    ctx.fill();
  };
  const disc = (r: number): Pt2 => { const a = rng.next() * TAU, k = Math.sqrt(rng.next()) * r; return [Math.cos(a) * k, Math.sin(a) * k]; };

  /** Loose strokes over a turned rectangle: tilled beds. */
  const till = (o: MapObject, hw: number, hd: number, n: number, colors: readonly RGB[], alpha = 0.6): void => {
    for (let i = 0; i < n; i++) {
      const lx = rng.range(-hw, hw), lz = rng.range(-hd, hd);
      dab(o.x + rotX(lx, lz, o.rot), o.z + rotZ(lx, lz, o.rot), -o.rot, rng.range(0.4, 1), rng.range(0.07, 0.16), css(rng.pick(colors), rng.range(-8, 8)), alpha);
    }
  };
  const specks = (x: number, z: number, r: number, n: number, colors: readonly RGB[], size = 0.03, alpha = 0.8): void => {
    for (let i = 0; i < n; i++) { const [dx, dz] = disc(r); spot(x + dx, z + dz, size * rng.range(0.6, 1.3), size * rng.range(0.5, 0.9), rng.next() * 3, css(rng.pick(colors), rng.range(-14, 10)), alpha); }
  };

  // Broad strokes picked up from the underpainting. Only the edges of a path and the banks are followed; open ground is
  // scumbled every which way, or the yard would look like a long exposure.
  const AREA = PAINTED.w * PAINTED.d;
  for (const [count, l0, l1, w0, w1, alpha, jit] of [[0.78, 0.7, 1.6, 0.26, 0.55, 0.5, 7], [1.3, 0.3, 0.8, 0.09, 0.22, 0.6, 11]] as const) {
    for (let i = 0; i < count * AREA; i++) {
      const x = PAINTED.x + rng.next() * PAINTED.w, z = PAINTED.z + rng.next() * PAINTED.d, c = cellAt(x, z), s = shore(x, z);
      let edge = Math.abs(paths.d[c]) < 0.6, flow = edge ? paths.a[c] : noise2(x * 0.16, z * 0.16 + 40) * 7;
      if (Math.abs(s) < 1.1) { edge = true; flow = Math.atan2(shore(x + 0.2, z) - s, s - shore(x, z + 0.2)); }
      dab(x, z, flow + rng.range(-1, 1) * (edge ? 0.3 : 0.7), rng.range(l0, l1), rng.range(w0, w1), css(field[c], rng.range(-jit, jit)), alpha);
    }
  }

  // Ruts of the carts, of the hay wagon, and what the tractor left on its last day.
  for (const pts of [...ROUTES.map((r) => r.points), [[-8, -24.6], [9, -24.6]], [[-36.4, -18], [-38.4, -18.6], [-40, -21], [-41, -23.4]]] as (readonly Pt2[])[])
    for (const side of [-0.5, 0.5]) for (const [w, color, alpha] of [[0.26, DIRT_DEEP, 0.34], [0.11, SOIL_LIT, 0.26]] as const) {
      ctx.globalAlpha = alpha; ctx.strokeStyle = css(color); ctx.lineWidth = w; ctx.beginPath();
      pts.forEach(([x, z], i) => {
        const [qx, qz] = pts[Math.min(i + 1, pts.length - 1)], [px0, pz0] = pts[Math.max(i - 1, 0)];
        const l = Math.hypot(qx - px0, qz - pz0), nx = -(qz - pz0) / l * side, nz = (qx - px0) / l * side;
        if (i) ctx.lineTo(x + nx, z + nz); else ctx.moveTo(x + nx, z + nz);
      });
      ctx.stroke();
    }

  const straw = (x: number, z: number, r0: number, r1: number, n: number, alpha = 0.75): void => {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * TAU, k = lerp(r0, r1, rng.next() ** 1.7);
      dab(x + Math.cos(a) * k, z + Math.sin(a) * k, rng.next() * TAU, rng.range(0.14, 0.42), rng.range(0.025, 0.05), css(rng.pick(STRAW), rng.range(-10, 10)), alpha);
    }
  };

  for (const o of map.objects) {
    if (o.kind === 'barn') {
      // Plank-hard earth, swept in the middle, straw against the walls.
      ctx.globalAlpha = 1; ctx.fillStyle = css(FLOOR); ctx.fillRect(o.x - 5.9, o.z - 4.9, 11.8, 9.8);
      for (let i = 0; i < 420; i++) {
        const x = o.x + rng.range(-5.7, 5.7), z = o.z + rng.range(-4.7, 4.7);
        dab(x, z, rng.range(-0.25, 0.25), rng.range(0.5, 1.6), rng.range(0.1, 0.3), css(mix(FLOOR, DUST, rng.next() * 0.55), rng.range(-12, 6)), 0.5);
      }
      for (let i = 0; i < 620; i++) {
        const x = o.x + rng.range(-5.6, 5.6), z = o.z + rng.range(-4.6, 4.6);
        const edge = Math.min(5.7 - Math.abs(x - o.x), 4.7 - Math.abs(z - o.z));
        if (rng.next() < Math.exp(-edge * 0.75) * 1.1) dab(x, z, rng.next() * TAU, rng.range(0.18, 0.5), rng.range(0.03, 0.06), css(rng.pick(STRAW), rng.range(-14, 6)), 0.85);
      }
    } else if (o.kind === 'haystack') straw(o.x, o.z, 1.2, 3.1, 260, 0.8);
    else if (o.kind === 'bale') straw(o.x, o.z, 0.3, 1.5, 46);
    else if (o.kind === 'baleStack') straw(o.x, o.z, 0.5, 2.1, 80);
    else if (o.kind === 'coop') straw(o.x + 1, o.z + 2, 0.5, 2.6, 80, 0.5);
    else if (o.kind === 'tree') {
      for (let i = 0; i < 46; i++) { const [dx, dz] = disc(2.3); spot(o.x + dx, o.z + dz, 0.07, 0.045, rng.next() * 3, css(rng.pick([DRY, CLOVER[3], STRAW[2]]), rng.range(-10, 10)), 0.6); }
    } else if (o.kind === 'sunflowers') till(o, 2.2, 0.55, 90, [SOIL, SOIL_LIT, SOIL_DARK]);
    else if (o.kind === 'corn') { till(o, 2.1, 0.75, 46, [SOIL_LIT, DIRT_DEEP], 0.5); till(o, 2.1, 0.45, 56, [SOIL, SOIL_LIT, SOIL_DARK]); straw(o.x, o.z, 0.3, 2, 14, 0.5); }
    else if (o.kind === 'carrotBed') till(o, 1.6, 0.75, 100, [SOIL, SOIL_LIT, SOIL_DARK]);
    else if (o.kind === 'burrow') { blob(o.x, o.z, 1, css(SOIL_LIT), 0.5, 0.25, o.v); specks(o.x + Math.sin(o.rot) * 0.7, o.z + Math.cos(o.rot) * 0.7, 0.8, 50, [SOIL, SOIL_LIT]); }
    else if (o.kind === 'nest') straw(o.x, o.z, 0.2, 0.95, 46, 0.7);
    else if (o.kind === 'cushion') { blob(o.x, o.z, 1.3, css(STRAW[1]), 0.16, 0.2, o.v); blob(o.x, o.z, 0.85, css(STRAW[1]), 0.24, 0.2, o.v + 1); straw(o.x, o.z, 0.3, 0.8, 12); }
    else if (o.kind === 'woodpile') specks(o.x, o.z, 1.5, 70, [STRAW[0], DUST, FLOOR], 0.05, 0.7);
    else if (o.kind === 'windmill') { blob(o.x, o.z, 2.7, css(DUST), 0.5, 0.12, 5); specks(o.x, o.z, 3, 90, [hex('#efe6cf'), DUST], 0.04, 0.6); }
    else if (o.kind === 'stallRed' || o.kind === 'stallBlue') specks(o.x + Math.sin(o.rot) * 0.9, o.z + Math.cos(o.rot) * 0.9, 1.5, 60, [STRAW[0], CLOVER[1], hex('#b4563e')], 0.03, 0.7);
    else if (o.kind === 'tractor' || o.kind === 'harrow' || o.kind === 'tyres') { blob(o.x + 0.3, o.z + 0.2, 1.1, css(SOIL_DARK), 0.22, 0.3, o.v); blob(o.x - 0.2, o.z + 0.1, 0.6, '#3b2f29', 0.25, 0.35, o.v + 2); specks(o.x, o.z, 1.6, 50, [hex('#a8603c'), SOIL], 0.03, 0.7); }
    else if (o.kind === 'rubPost' || o.kind === 'bellPost' || o.kind === 'meetSign') { const r = o.kind === 'meetSign' ? 1.5 : 0.85; blob(o.x, o.z, r, css(DRY), 0.6, 0.25, o.v); blob(o.x, o.z, r * 0.65, css(DIRT), 0.6, 0.25, o.v + 1); if (o.kind === 'rubPost') specks(o.x, o.z, 0.9, 16, [hex('#f2ead8')], 0.04, 0.7); }
    else if (o.kind === 'sprinkler') { blob(o.x, o.z, 1.9, css(CLOVER[2]), 0.28, 0.2, 9); blob(o.x, o.z, 0.5, css(SOIL_LIT), 0.5, 0.3, 4); }
    else if (o.kind === 'bowl') specks(o.x, o.z, 0.55, 22, [STRAW[0], SOIL_LIT], 0.022);
  }
  // Where the earth is soft enough to dig it has been tried before.
  for (const s of map.spots) if (s.kind === 'dig') { blob(s.x, s.z, 0.62, css(SOIL_LIT), 0.55, 0.3, s.id); blob(s.x, s.z, 0.36, css(SOIL), 0.55, 0.3, s.id + 1); specks(s.x, s.z, 0.8, 34, [SOIL_LIT, SOIL]); }

  // Mud: churned, darker to the middle, wet light on top.
  blob(MUD.x, MUD.z, MUD.r * 1.24, css(SOIL_LIT), 0.55, 0.14, 1);
  blob(MUD.x, MUD.z, MUD.r * 1.06, css(SOIL), 0.95, 0.1, 2);
  blob(MUD.x + 0.1, MUD.z + 0.1, MUD.r * 0.8, css(SOIL_DARK), 0.75, 0.2, 3);
  for (let i = 0; i < 260; i++) {
    const [dx, dz] = disc(MUD.r * 0.98), a = Math.atan2(dz, dx) + Math.PI / 2 + rng.range(-0.5, 0.5);
    dab(MUD.x + dx, MUD.z + dz, a, rng.range(0.25, 0.8), rng.range(0.05, 0.16), css(rng.pick([SOIL, SOIL_DARK, SOIL_DARK, SOIL_LIT]), rng.range(-10, 10)), 0.6);
  }
  for (let i = 0; i < 34; i++) { const [dx, dz] = disc(MUD.r * 0.72); dab(MUD.x + dx, MUD.z + dz, rng.range(-0.3, 0.3), rng.range(0.15, 0.5), 0.035, '#c9a888', 0.4); }

  for (const f of map.food) {
    if (f.kind === 'grass') {
      for (let i = 0; i < 300; i++) {
        const [dx, dz] = disc(f.r * 1.08), edge = 1 - Math.hypot(dx, dz) / (f.r * 1.1);
        spot(f.x + dx, f.z + dz, rng.range(0.05, 0.13), rng.range(0.04, 0.09), rng.next() * 3, css(rng.pick(CLOVER), rng.range(-8, 8)), 0.35 + 0.5 * smooth(edge * 2.5));
      }
      for (let i = 0; i < 26; i++) { const [dx, dz] = disc(f.r * 0.95); spot(f.x + dx, f.z + dz, 0.035, 0.035, 0, '#efe6cf', 0.85); }
    } else if (f.kind === 'dirt') {
      blob(f.x, f.z, f.r * 1.02, css(SOIL_LIT), 0.6, 0.22, f.id);
      blob(f.x, f.z, f.r * 0.8, css(SOIL), 0.85, 0.2, f.id + 3);
      const base = rng.range(-0.5, 0.5);
      for (let i = 0; i < 120; i++) { const [dx, dz] = disc(f.r * 0.85); dab(f.x + dx, f.z + dz, base + rng.range(-0.35, 0.35), rng.range(0.2, 0.6), rng.range(0.04, 0.12), css(rng.pick([SOIL_DARK, SOIL, SOIL_LIT]), rng.range(-8, 8)), 0.7); }
      for (let i = 0; i < 60; i++) { const [dx, dz] = disc(f.r * 1.2); spot(f.x + dx, f.z + dz, rng.range(0.02, 0.06), rng.range(0.02, 0.045), 0, css(rng.pick([SOIL_LIT, DIRT_DEEP]), rng.range(-12, 12)), 0.8); }
    } else if (f.kind === 'trough' || f.kind === 'tray') {
      const wide = f.kind === 'trough' ? 1.7 : 1.1;
      for (let i = 0; i < 190; i++) { const [dx, dz] = disc(wide); spot(f.x + dx, f.z + dz, rng.range(0.015, 0.035), 0.018, rng.next() * 3, css(rng.pick(STRAW), rng.range(-16, 8)), 0.8); }
    } else if (f.kind === 'hay') straw(f.x, f.z, 0.1, f.r, 90, 0.7);
    else if (f.kind === 'water' && f.r < 1.5) { // bucket: a damp ring
      blob(f.x, f.z, 0.62, css(SOIL_LIT), 0.4, 0.3, f.id); blob(f.x + 0.1, f.z + 0.05, 0.4, css(SOIL), 0.35, 0.3, f.id);
    }
  }

  // Pebbles and crumbs in the dust, blades in the meadow.
  for (let i = 0; i < AREA * 0.53; i++) {
    const x = PAINTED.x + rng.next() * PAINTED.w, z = PAINTED.z + rng.next() * PAINTED.d;
    if (shore(x, z) < 0.1) continue;
    const c = at(x, z);
    if (c[0] - c[1] > 22) spot(x, z, rng.range(0.02, 0.05), rng.range(0.015, 0.035), rng.next() * 3, css(c, rng.pick([-26, 16])), 0.5);
    else dab(x, z, -Math.PI / 2 + rng.range(-0.5, 0.5), rng.range(0.1, 0.24), 0.03, css(c, rng.pick([-18, 16])), 0.5);
  }
  ctx.globalAlpha = 1;
  return { canvas, ms: performance.now() - t0 };
}

// ------------------------------------------------------------------ terrain
/** Columns left and right of the strip that follows the stream, and its half-width. */
const LEFT = [-170, -159, -148, -137, -126, -115, -104, -93, -82, -73, -64, -56, -36, -12], STRIP = 9.6, RIGHT = [40, 56, 64, 73, 82, 93, 104, 115, 126, 137, 148, 159, 170];
/** Rows: dense along the lake, coarse in the hills, and one wherever the stream bends. */
const ROWS = ((): number[] => {
  const z: number[] = [], run = (a: number, b: number, d: number): void => { for (let v = a; v < b - 1e-6; v += d) z.push(v); };
  run(-170, -120, 10); run(-120, -45, 5); run(-45, -4.4, 1.35); run(-4.4, 10.4, 0.4); run(10.4, 45, 1.35); run(45, 120, 5); run(120, 171, 10);
  const bends = COURSE.map((p) => p[1]);
  return [...z.filter((v) => !bends.some((b) => Math.abs(b - v) < 0.3)), ...bends].sort((a, b) => a - b);
})();
const COLS: readonly number[] = [...LEFT, ...Array.from({ length: 49 }, (_, i) => 20 - STRIP + i * 0.4), ...RIGHT];
/** A column of the weave at z: the strip moves with the stream, everything beside it gives way. */
function weave(k: number, z: number): number {
  const x = COLS[k], c = courseX(z) - 20, a = LEFT.length, b = a + 48;
  return k < a ? x + c * clamp((x + 64) / 74.4, 0, 1) : k > b ? x + c * clamp((64 - x) / 34.4, 0, 1) : x + c;
}

const FIELDS = ['#a5a468', '#b9a86a', '#98a061', '#c6ae74', '#8c9a5c', '#adab70'].map((h) => new THREE.Color(h));

const BANK = new THREE.Color('#a9966a'), WET = new THREE.Color('#4f7a6e');

/** Half-width of the land and of the picture of it. */
const LAND = 170, LANDPX = 256;
/** Patchwork of distant fields, slanted so it never lines up with the fence, with the stream running through. */
function paintFields(): THREE.DataTexture {
  const out = new Uint8Array(LANDPX * LANDPX * 4), c = new THREE.Color(), step = LAND * 2 / LANDPX;
  for (let j = 0, i = 0; j < LANDPX; j++) for (let k = 0; k < LANDPX; k++, i += 4) {
    const x = (k + 0.5) * step - LAND, z = (j + 0.5) * step - LAND, s = Math.abs(x - courseX(z)) < 16 ? shore(x, z) : 9;
    const u = Math.floor((x * 0.94 + z * 0.34) / 26 + noise2(z * 0.03, 3)), v = Math.floor((z * 0.94 - x * 0.34) / 19 + noise2(x * 0.03, 8));
    c.copy(FIELDS[((u * 7 + v * 13) % 6 + 6) % 6]).multiplyScalar(0.94 + noise2(x * 0.1, z * 0.1) * 0.14);
    if (s < 2) c.lerp(s < 0 ? WET : BANK, smooth((2 - s) / 2));
    c.convertLinearToSRGB();
    out[i] = c.r * 255; out[i + 1] = c.g * 255; out[i + 2] = c.b * 255; out[i + 3] = 255;
  }
  const t = new THREE.DataTexture(out, LANDPX, LANDPX);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

function terrain(): THREE.BufferGeometry {
  const nx = COLS.length, nz = ROWS.length, pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3);
  const n = new THREE.Vector3();
  for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i += 3) {
    const z = ROWS[j], x = weave(k, z);
    pos[i] = x; pos[i + 1] = groundY(x, z); pos[i + 2] = z;
    n.set(groundY(x - 0.3, z) - groundY(x + 0.3, z), 0.6, groundY(x, z - 0.3) - groundY(x, z + 0.3)).normalize();
    nor[i] = n.x; nor[i + 1] = n.y; nor[i + 2] = n.z;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, o = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
    const a = j * nx + k, b = a + 1, d = a + nx, e = d + 1;
    idx[o++] = a; idx[o++] = d; idx[o++] = b; idx[o++] = b; idx[o++] = d; idx[o++] = e;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** The water surface, woven like the ground below it. `aShore`: metres from the waterline, `aFlow`: across, along, 1 = stream. */
export function waterSheet(y: number): THREE.BufferGeometry {
  const a = LEFT.length, n = 49, pos: number[] = [], edge: number[] = [], flow: number[] = [], idx: number[] = [], at = new Map<number, number>();
  const rows = ROWS.filter((z) => Math.abs(z) < 118), S = rows.map((z) => Array.from({ length: n }, (_, k) => shore(weave(a + k, z), z)));
  const vertex = (j: number, k: number): number => {
    const key = j * n + k, hit = at.get(key);
    if (hit !== undefined) return hit;
    const z = rows[j], x = weave(a + k, z), lake = Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
    pos.push(x, y, z); edge.push(S[j][k]); flow.push(x - courseX(z), z, smooth((lake - 0.92) / 0.3));
    at.set(key, edge.length - 1);
    return edge.length - 1;
  };
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < n - 1; k++) {
    if (Math.min(S[j][k], S[j + 1][k], S[j][k + 1], S[j + 1][k + 1]) > 0.1) continue;
    const p = vertex(j, k), q = vertex(j, k + 1), r = vertex(j + 1, k), s = vertex(j + 1, k + 1);
    idx.push(p, r, q, q, r, s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aShore', new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(idx);
  return g;
}

const GROUND_PARS = /* glsl */`
uniform sampler2D uBrush;
uniform sampler2D uGround;
uniform sampler2D uShade;
uniform sampler2D uFields;
uniform vec4 uRect;
uniform vec3 uMud;
uniform vec3 uSkyTint;
varying vec3 vPaintW;
vec2 gShade = vec2( 0.0 );
`;
const GROUND_COLOR = /* glsl */`
{
  vec2 w = vPaintW.xz;
  vec4 broad = texture2D( uBrush, mat2( 0.9, 0.44, - 0.44, 0.9 ) * w * 0.27 );
  vec4 fine = texture2D( uBrush, mat2( 0.5, - 0.87, 0.87, 0.5 ) * w * 0.83 );
  vec2 rough = ( vec2( broad.r, broad.g ) - 0.5 ) * 0.34 + ( vec2( fine.g, fine.r ) - 0.5 ) * 0.14;
  // The painter turns the wrist every metre or two; one direction everywhere reads as motion blur.
  float turn = smoothstep( 0.4, 0.6, texture2D( uBrush, w * 0.19 ).b + ( broad.a - 0.5 ) * 0.2 );
  // Dragging the lookup along the strokes turns a soft map into brushed edges at any distance.
  vec2 uv = ( w + rough - uRect.xy ) / uRect.zw;
  vec2 rim = smoothstep( 0.5, 0.455, abs( ( w + rough * 5.0 - uRect.xy ) / uRect.zw - 0.5 ) );
  diffuseColor.rgb = mix( texture2D( uFields, ( w + rough * 7.0 ) / ${(LAND * 2).toFixed(1)} + 0.5 ).rgb, texture2D( uGround, uv ).rgb, rim.x * rim.y );
  gStroke = ( mix( broad.r, broad.g, turn ) - 0.5 ) * 0.4 + ( mix( fine.g, fine.r, turn ) - 0.5 ) * 0.3;
  diffuseColor.rgb *= 1.0 + gStroke * 0.2;
  // Crisp little flicks of a small brush keep the foreground from looking out of focus.
  float flick = texture2D( uBrush, mat2( 0.28, 0.96, - 0.96, 0.28 ) * w * 1.37 ).a + ( broad.a - 0.5 ) * 0.25;
  diffuseColor.rgb *= 1.0 - 0.15 * smoothstep( 0.24, 0.19, flick ) + 0.13 * smoothstep( 0.77, 0.82, flick );
  diffuseColor.rgb *= mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.97, 1.0, 1.03 ), broad.b );
  // Standing water in the wallow mirrors the sky at a low angle.
  float wet = smoothstep( uMud.z * 0.86, uMud.z * 0.6, length( w - uMud.xy ) + ( broad.b - 0.5 ) * 2.2 );
  if ( wet > 0.0 ) {
    float pool = smoothstep( 0.5, 0.56, broad.b * 0.6 + fine.b * 0.4 + ( fine.r - 0.5 ) * 0.1 ) * wet;
    float low = pow( 1.0 - abs( normalize( cameraPosition - vPaintW ).y ), 2.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - 0.3 * pool ), uSkyTint, pool * ( 0.04 + 0.42 * low ) );
  }
  vec2 su = ( w + rough * 0.3 - uRect.xy ) / uRect.zw;
  vec2 si = step( abs( su - 0.5 ), vec2( 0.499 ) );
  gShade = texture2D( uShade, su ).rg * si.x * si.y;
}
`;

export class Ground {
  readonly mesh: THREE.Mesh;
  /** Milliseconds spent painting the last canvas. */
  ms = 0;
  private tex: THREE.CanvasTexture<HTMLCanvasElement> | null = null;
  private readonly uGround = { value: null as THREE.Texture | null };
  private readonly fields = paintFields();
  private readonly uShade = { value: null as THREE.Texture | null };
  private readonly mat: THREE.MeshLambertMaterial;

  constructor() {
    this.mat = new THREE.MeshLambertMaterial();
    this.mat.name = 'ground';
    brushTexture();
    const rect = { value: new THREE.Vector4(PAINTED.x, PAINTED.z, PAINTED.w, PAINTED.d) };
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, PAINT, {
        uGround: this.uGround, uShade: this.uShade, uFields: { value: this.fields }, uRect: rect, uMud: { value: new THREE.Vector3(MUD.x, MUD.z, MUD.r) }, uSkyTint: { value: new THREE.Color('#b7ab8e') },
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPaintW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvPaintW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${GROUND_PARS}`)
        .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${LIGHT_PARS}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${GROUND_COLOR}`)
        .replace('#include <lights_fragment_begin>', lightLoop('1.0 - gShade.r')
          // Without a shadow map the baked shade does the whole job.
          .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
          #ifndef USE_SHADOWMAP
            directLight.color *= 1.0 - gShade.r;
          #endif`))
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= 1.0 - 0.62 * gShade.g;\nreflectedLight.directDiffuse *= 1.0 - 0.25 * gShade.g;\n${LIGHT_END}`)
        .replace('#include <fog_fragment>', FOG_END);
    };
    this.mesh = new THREE.Mesh(terrain(), this.mat);
    this.mesh.name = 'ground';
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
  }

  /** One canvas serves every yard: behind the hurdles it is the same farm. */
  paint(px: number): void {
    if (this.tex?.image.width === px) return;
    const { canvas, ms } = paintGround(px);
    this.ms = ms;
    this.tex?.dispose();
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; t.anisotropy = 8;
    this.tex = t;
    this.uGround.value = t;
  }
  /** R: sun shadow of the static world, G: contact occlusion. */
  setShade(t: THREE.Texture): void { this.uShade.value = t; }

  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); this.fields.dispose(); this.tex?.dispose(); }
}
