// The painted ground: one canvas made from the map data, a gently shaped terrain and its material.
import * as THREE from 'three';
import { CART_PATH, MUD, POND, rotX, rotZ, type FarmMap } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import { brushTexture, LIGHT_END, LIGHT_PARS, lightLoop, PAINT } from './paint.ts';

/** World rectangle covered by the painted canvas and the baked shade. */
export const PAINTED = { x: -38, z: -32, w: 76, d: 64 } as const;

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

// ------------------------------------------------------------------ where feet have been
type Pt2 = readonly [number, number];
interface Trail { pts: readonly Pt2[]; w: number }
/** Worn routes: two loops around the yard, sharing it, plus spurs. Widths are half-widths. */
const TRAILS: readonly Trail[] = [
  { w: 1.5, pts: [[0.6, 40], [0.2, 26], [0, 18], [0, 12], [-1, 7], [-1.4, 2]] },
  { w: 1.35, pts: [[-3, 0.6], [-8, -0.9], [-14, -2], [-18.5, -2], [-20, -6.5], [-20.4, -10], [-19.6, -14], [-17, -15.3], [-13, -15.5], [-8, -14.7], [-2, -14.2], [4, -14.1], [9, -15.1], [12.5, -15.2], [17, -14.9], [20.4, -12], [21, -8.6], [22.9, -4], [24.2, 1], [23.8, 5], [22, 10.2], [19.6, 11.6], [17.4, 16.4], [10, 17.4], [3.5, 18], [0, 18]] },
  { w: 1.1, pts: [[0, 18], [-7, 18.7], [-12.6, 17.2], [-13.7, 14], [-19, 13.7], [-25.8, 13.5], [-26.6, 9.6], [-20, 8.2], [-13.6, 6.6], [-8, 3.2], [-4, 1.6]] },
  { w: 1.1, pts: [[-1, -2], [-1.9, -8], [-2, -14]] },
  { w: 0.95, pts: [[3, -1.4], [7.4, -4.6], [11, -6.2], [17, -6.6], [21, -7]] },
  { w: 0.9, pts: [[5, 4], [8, 8.4], [12, 10.4], [18, 11.4]] },
];
const YARD = { x: -1, z: 1.8, rx: 9.6, rz: 7.4 };

/** Distance to the closest trail minus its half-width, and its direction. */
const near = { d: 0, a: 0 };
/** Flat segment list: ax, az, dx, dz, 1 / length², half-width, heading. */
const SEGS = Float64Array.from(TRAILS.flatMap((t) => t.pts.slice(1).flatMap(([bx, bz], i) => {
  const [ax, az] = t.pts[i], dx = bx - ax, dz = bz - az;
  return [ax, az, dx, dz, 1 / (dx * dx + dz * dz), t.w, Math.atan2(dz, dx)];
})));
function trail(x: number, z: number): typeof near {
  near.d = 99;
  for (let i = 0; i < SEGS.length; i += 7) {
    const px = x - SEGS[i], pz = z - SEGS[i + 1], dx = SEGS[i + 2], dz = SEGS[i + 3];
    let k = (px * dx + pz * dz) * SEGS[i + 4];
    k = k < 0 ? 0 : k > 1 ? 1 : k;
    const ex = px - dx * k, ez = pz - dz * k, d = Math.sqrt(ex * ex + ez * ez) - SEGS[i + 5];
    if (d < near.d) { near.d = d; near.a = SEGS[i + 6]; }
  }
  return near;
}

/** Ellipse metric of the pond: 1 on the shoreline. */
export const pondD = (x: number, z: number): number => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);

/** Ground height. 0 everywhere bodies walk, except the pond bed. */
export function groundY(x: number, z: number): number {
  const d = pondD(x, z);
  if (d < 1.05) return -0.2 * smooth((1.05 - d) / 0.16) - 0.34 * smooth((0.9 - d) / 0.5);
  const out = Math.max(Math.abs(x) - 42, Math.abs(z) - 40, 0);
  if (out <= 0) return 0;
  return smooth(out / 90) * (7 + 6 * noise2(x * 0.022 + 9, z * 0.022)) + smooth(out / 14) * (noise2(x * 0.06, z * 0.06 + 5) - 0.45) * 1.2;
}

/** 0 = meadow, 1 = bare dusty earth. Drives both the paint and where grass refuses to grow. */
export function wear(x: number, z: number): number {
  const n = (noise2(x * 0.55 + 3, z * 0.55) - 0.5) * 1.1 + (noise2(x * 1.7, z * 1.7 + 7) - 0.5) * 0.5;
  const path = smooth(0.5 - (trail(x, z).d + n) / 1.1);
  const yd = Math.hypot((x - YARD.x) / YARD.rx, (z - YARD.z) / YARD.rz);
  const yard = smooth((1.12 - yd) / 0.34 + n * 0.5);
  // The coop run is scratched bare; the back of the barn and the haystack lane get trampled too.
  const coop = smooth((4.4 - Math.hypot(x + 21.2, (z + 14.8) * 1.25)) / 2.2 + n * 0.6) * 0.8;
  const pen = smooth((5 - Math.hypot((x - 20.5) * 0.9, z + 14.2)) / 2.6 + n * 0.7) * 0.75;
  const well = smooth((2.3 - Math.hypot(x - 2, z - 9.7)) / 1.1 + n * 0.6) * 0.8;
  return Math.min(1, Math.max(path, yard, coop, pen, well));
}

// ------------------------------------------------------------------ painting
type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, j = 0): string => `rgb(${clamp(c[0] + j, 0, 255) | 0},${clamp(c[1] + j, 0, 255) | 0},${clamp(c[2] + j * 0.8, 0, 255) | 0})`;

const GRASS = hex('#8d9a58'), GRASS_LIT = hex('#a6a863'), GRASS_DEEP = hex('#7a8a50'), DRY = hex('#b5a76c');
const DIRT = hex('#c49c6e'), DUST = hex('#d6b88c'), DIRT_DEEP = hex('#a97f55');
const SOIL = hex('#7b573b'), SOIL_DARK = hex('#604129'), SOIL_LIT = hex('#9c7550');
const CLOVER = [hex('#6f8c48'), hex('#7f9c52'), hex('#5f7c40'), hex('#8fa95a')];
const SAND = hex('#bfa377'), BED = hex('#5f8a7c'), DEEP = hex('#3c6f6b');
const FLOOR = hex('#a98459'), STRAW = [hex('#dcb864'), hex('#ecd089'), hex('#c69a4c')];

/** What the ground wants to be at a point, before the brush touches it. */
function pigment(x: number, z: number): RGB {
  const big = noise2(x * 0.11 + 20, z * 0.11), mid = noise2(x * 0.42, z * 0.42 + 30);
  let c = mix(GRASS, GRASS_LIT, smooth(big * 1.3 - 0.15));
  c = mix(c, GRASS_DEEP, smooth(mid * 1.6 - 0.7) * 0.7);
  const w = wear(x, z);
  const dust = mix(DIRT, DUST, smooth(mid * 0.7 + big * 0.7 - 0.2));
  c = w < 0.45 ? mix(c, DRY, w / 0.45 * 0.9) : mix(mix(c, DRY, 0.9), dust, smooth((w - 0.45) / 0.35));
  const p = pondD(x, z) + (mid - 0.5) * 0.05;
  if (p < 1.2) {
    c = mix(c, SAND, smooth((1.2 - p) / 0.13));
    if (p < 1) c = mix(mix(c, BED, smooth((1 - p) / 0.14)), DEEP, smooth((0.85 - p) / 0.4));
  }
  return c;
}

export interface PaintedGround { canvas: HTMLCanvasElement; ms: number }

/** Paints the whole yard. `px` is the canvas width. */
export function paintGround(map: FarmMap, px: number): PaintedGround {
  const t0 = performance.now();
  const S = px / PAINTED.w, rng = new Rng(1234);
  const canvas = document.createElement('canvas');
  canvas.width = px; canvas.height = Math.round(PAINTED.d * S);
  const ctx = canvas.getContext('2d', { alpha: false })!;

  // Underpainting: a coarse pigment field scaled up.
  const fw = PAINTED.w * 4, fh = PAINTED.d * 4;
  const field: RGB[] = new Array(fw * fh);
  const small = document.createElement('canvas'); small.width = fw; small.height = fh;
  const sctx = small.getContext('2d')!, img = sctx.createImageData(fw, fh);
  for (let j = 0, i = 0; j < fh; j++) for (let k = 0; k < fw; k++, i++) {
    const c = pigment(PAINTED.x + (k + 0.5) / 4, PAINTED.z + (j + 0.5) / 4);
    field[i] = c;
    img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);

  // From here on everything is in metres.
  ctx.setTransform(S, 0, 0, S, -PAINTED.x * S, -PAINTED.z * S);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const at = (x: number, z: number): RGB => field[clamp(Math.floor((z - PAINTED.z) * 4), 0, fh - 1) * fw + clamp(Math.floor((x - PAINTED.x) * 4), 0, fw - 1)];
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

  // Broad strokes picked up from the underpainting. Only the edges of a path follow it; open ground is
  // scumbled every which way, or the yard would look like a long exposure.
  for (const [count, l0, l1, w0, w1, alpha, jit] of [[3800, 0.7, 1.6, 0.26, 0.55, 0.5, 7], [6400, 0.3, 0.8, 0.09, 0.22, 0.6, 11]] as const) {
    for (let i = 0; i < count; i++) {
      const x = PAINTED.x + rng.next() * PAINTED.w, z = PAINTED.z + rng.next() * PAINTED.d;
      const t = trail(x, z), edge = Math.abs(t.d) < 0.6, flow = edge ? t.a : noise2(x * 0.16, z * 0.16 + 40) * 7;
      dab(x, z, flow + rng.range(-1, 1) * (edge ? 0.3 : 0.7), rng.range(l0, l1), rng.range(w0, w1), css(at(x, z), rng.range(-jit, jit)), alpha);
    }
  }

  // Cart ruts.
  for (const side of [-0.5, 0.5]) for (const [w, color, alpha] of [[0.26, DIRT_DEEP, 0.34], [0.11, SOIL_LIT, 0.26]] as const) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = css(color); ctx.lineWidth = w; ctx.beginPath();
    CART_PATH.forEach(([x, z], i) => {
      const [qx, qz] = CART_PATH[Math.min(i + 1, CART_PATH.length - 1)], [px0, pz0] = CART_PATH[Math.max(i - 1, 0)];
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
    } else if (o.kind === 'sunflowers') {
      // Tilled bed under the row.
      for (let i = 0; i < 90; i++) {
        const lx = rng.range(-2.2, 2.2), lz = rng.range(-0.55, 0.55);
        dab(o.x + rotX(lx, lz, o.rot), o.z + rotZ(lx, lz, o.rot), -o.rot, rng.range(0.4, 1), rng.range(0.07, 0.16), css(rng.pick([SOIL, SOIL_LIT, SOIL_DARK]), rng.range(-8, 8)), 0.6);
      }
    }
  }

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
    } else if (f.r < 1.5) { // bucket: a damp ring
      blob(f.x, f.z, 0.62, css(SOIL_LIT), 0.4, 0.3, f.id); blob(f.x + 0.1, f.z + 0.05, 0.4, css(SOIL), 0.35, 0.3, f.id);
    }
  }

  // Pebbles and crumbs in the dust, blades in the meadow.
  for (let i = 0; i < 2600; i++) {
    const x = PAINTED.x + rng.next() * PAINTED.w, z = PAINTED.z + rng.next() * PAINTED.d;
    if (pondD(x, z) < 1.02) continue;
    const c = at(x, z);
    if (c[0] - c[1] > 22) spot(x, z, rng.range(0.02, 0.05), rng.range(0.015, 0.035), rng.next() * 3, css(c, rng.pick([-26, 16])), 0.5);
    else dab(x, z, -Math.PI / 2 + rng.range(-0.5, 0.5), rng.range(0.1, 0.24), 0.03, css(c, rng.pick([-18, 16])), 0.5);
  }
  ctx.globalAlpha = 1;
  return { canvas, ms: performance.now() - t0 };
}

// ------------------------------------------------------------------ terrain
/** Grid lines, dense only where the pond bends the ground. */
function lines(half: number, flat: number, a: number, b: number, fine: number): number[] {
  const out: number[] = [];
  for (let v = -half; v < -flat; v += 9) out.push(v);
  for (let v = -flat; v < a; v += 6) out.push(v);
  for (let v = a; v <= b; v += fine) out.push(v);
  for (let v = b + 3; v < flat; v += 6) out.push(v);
  for (let v = flat; v <= half; v += 9) out.push(v);
  return out;
}

const FIELDS = ['#a5a468', '#b9a86a', '#98a061', '#c6ae74', '#8c9a5c', '#adab70'].map((h) => new THREE.Color(h));

function terrain(): THREE.BufferGeometry {
  const xs = lines(150, 42, POND.x - 7.2, POND.x + 7.2, 0.42), zs = lines(150, 42, POND.z - 5.8, POND.z + 5.8, 0.42);
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3);
  const c = new THREE.Color(), n = new THREE.Vector3();
  for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i += 3) {
    const x = xs[k], z = zs[j];
    pos[i] = x; pos[i + 1] = groundY(x, z); pos[i + 2] = z;
    n.set(groundY(x - 0.3, z) - groundY(x + 0.3, z), 0.6, groundY(x, z - 0.3) - groundY(x, z + 0.3)).normalize();
    nor[i] = n.x; nor[i + 1] = n.y; nor[i + 2] = n.z;
    // Patchwork of distant fields, slanted so it never lines up with the fence.
    const u = Math.floor((x * 0.94 + z * 0.34) / 26 + noise2(z * 0.03, 3)), v = Math.floor((z * 0.94 - x * 0.34) / 19 + noise2(x * 0.03, 8));
    c.copy(FIELDS[((u * 7 + v * 13) % 6 + 6) % 6]).multiplyScalar(0.94 + noise2(x * 0.1, z * 0.1) * 0.14);
    col[i] = c.r; col[i + 1] = c.g; col[i + 2] = c.b;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, o = 0; j < nz - 1; j++) for (let k = 0; k < nx - 1; k++) {
    const a = j * nx + k, b = a + 1, d = a + nx, e = d + 1;
    idx[o++] = a; idx[o++] = d; idx[o++] = b; idx[o++] = b; idx[o++] = d; idx[o++] = e;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

const GROUND_PARS = /* glsl */`
uniform sampler2D uBrush;
uniform sampler2D uGround;
uniform sampler2D uShade;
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
  diffuseColor.rgb = mix( diffuseColor.rgb, texture2D( uGround, uv ).rgb, rim.x * rim.y );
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
  private tex: THREE.CanvasTexture | null = null;
  private readonly uGround = { value: null as THREE.Texture | null };
  private readonly uShade = { value: null as THREE.Texture | null };
  private readonly mat: THREE.MeshLambertMaterial;

  constructor() {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mat.name = 'ground';
    brushTexture();
    const rect = { value: new THREE.Vector4(PAINTED.x, PAINTED.z, PAINTED.w, PAINTED.d) };
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, PAINT, {
        uGround: this.uGround, uShade: this.uShade, uRect: rect, uMud: { value: new THREE.Vector3(MUD.x, MUD.z, MUD.r) }, uSkyTint: { value: new THREE.Color('#b7ab8e') },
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
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= 1.0 - 0.62 * gShade.g;\nreflectedLight.directDiffuse *= 1.0 - 0.25 * gShade.g;\n${LIGHT_END}`);
    };
    this.mesh = new THREE.Mesh(terrain(), this.mat);
    this.mesh.name = 'ground';
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
  }

  setMap(map: FarmMap, px: number): void {
    const { canvas, ms } = paintGround(map, px);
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

  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); this.tex?.dispose(); }
}
