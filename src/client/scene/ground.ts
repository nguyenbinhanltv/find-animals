// The painted ground: one canvas for the whole farm, a gently shaped terrain with the lake and the stream in it, and its material.
import * as THREE from 'three';
import { DUCK_POND, getMap, MUD, POND, rotX, rotZ, TRACKS, type MapObject } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import { cellAt, COURSE, courseX, FH, FW, ground, lakeside, noise2, PAINTED, RES, shore, wear, type Pt2 } from '../../shared/soil.ts';
import { LAND, paintLand } from './land.ts';
import { brushTexture, FOG_END, LIES_PARS, LIGHT_END, LIGHT_PARS, lightLoop, PAINT } from './paint.ts';
import { YEAR } from './seasons.ts';

/** The numbers behind the picture are shared with the server; whoever only paints finds them here. */
export { courseX, noise2, PAINTED, shore, wear };

/** Level ground: the farm and a stone's throw beyond its fence. */
const FLAT = { x0: -71, x1: 67, z0: -62, z1: 51 } as const;
/** Ground height. 0 everywhere bodies walk, except the beds of the lake and the stream. */
export function groundY(x: number, z: number): number {
  const s = shore(x, z);
  if (s < 0.35) return -0.2 * smooth(0.35 - s) - 0.34 * smooth((-0.6 - s) / 2.2);
  const out = Math.max(FLAT.x0 - x, x - FLAT.x1, FLAT.z0 - z, z - FLAT.z1, 0);
  if (out <= 0) return 0;
  // The stream keeps its level, so the hills have to let it through.
  return (smooth(out / 90) * (7 + 6 * noise2(x * 0.022 + 9, z * 0.022)) + smooth(out / 14) * (noise2(x * 0.06, z * 0.06 + 5) - 0.45) * 1.2) * smooth((s - 1) / 18);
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
const SAND = hex('#bfa377'), DAMP = hex('#8f7753'), BED = hex('#5f8a7c'), DEEP = hex('#3c6f6b');
const SLAB = hex('#b3a78f'), NEEDLE = [hex('#9a7a4c'), hex('#84683f'), hex('#b08f5a')];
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

  // Ruts of the old carts, of the hay wagon, and what the tractor left on its last day.
  for (const pts of [...TRACKS, [[-8, -24.6], [9, -24.6]], [[-36.4, -18], [-38.4, -18.6], [-40, -21], [-41, -23.4]]] as (readonly Pt2[])[])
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
    else if (o.kind === 'wheat') { till(o, 2, 1.25, 60, [SOIL_LIT, DIRT_DEEP, DRY], 0.6); straw(o.x, o.z, 0.2, 2.2, 40, 0.5); }
    else if (o.kind === 'lavender') { till(o, 2.2, 0.95, 70, [SOIL_LIT, DIRT_DEEP, hex('#8c5a3c')], 0.55); till(o, 2.1, 0.5, 50, [SOIL, SOIL_DARK], 0.6); }
    else if (o.kind === 'spruce') { blob(o.x, o.z, 1.8, css(NEEDLE[0]), 0.45, 0.3, o.v); for (let i = 0; i < 90; i++) { const [dx, dz] = disc(2.3); dab(o.x + dx, o.z + dz, rng.next() * TAU, rng.range(0.08, 0.2), 0.022, css(rng.pick(NEEDLE), rng.range(-12, 12)), 0.75); } }
    else if (o.kind === 'oak') {
      blob(o.x, o.z, 3.4, css(DIRT), 0.5, 0.2, 3); blob(o.x, o.z, 2.1, css(DIRT_DEEP), 0.5, 0.2, 8);
      for (let i = 0; i < 190; i++) { const [dx, dz] = disc(5); spot(o.x + dx, o.z + dz, 0.09, 0.05, rng.next() * 3, css(rng.pick([DRY, CLOVER[3], STRAW[2], hex('#b88a3e')]), rng.range(-10, 10)), 0.65); }
    } else if (o.kind === 'maple') {
      // The leaves of October are not painted here: they come and go with the season.
      for (let i = 0; i < 46; i++) { const [dx, dz] = disc(2.5); spot(o.x + dx, o.z + dz, 0.07, 0.045, rng.next() * 3, css(rng.pick([DRY, CLOVER[3], STRAW[2]]), rng.range(-10, 10)), 0.6); }
    } else if (o.kind === 'house') {
      // Flagstones from the porch to the ranch gate, and a bed along the wall for what the Farmer calls flowers.
      const walk: readonly Pt2[] = ([[0, 3.5], [0.25, 4.3], [0.1, 5.2], [-0.2, 6], [0, 6.9]] as const).map(([x, z]) => [o.x + rotX(x, z, o.rot), o.z + rotZ(x, z, o.rot)]);
      for (let i = 1; i < walk.length; i++) for (const t of [0.15, 0.6]) {
        const x = lerp(walk[i - 1][0], walk[i][0], t), z = lerp(walk[i - 1][1], walk[i][1], t), a = rng.range(-0.4, 0.4), r = rng.range(0.26, 0.38);
        spot(x + 0.03, z + 0.05, r * 1.12, r * 0.86, a, css(SOIL_LIT), 0.55); spot(x, z, r, r * 0.76, a, css(SLAB, rng.range(-12, 12)), 0.95); dab(x - 0.05, z - 0.06, a, r, 0.07, css(SLAB, 20), 0.5);
      }
      for (const side of [-1, 1]) for (let i = 0; i < 90; i++) { const x = side * rng.range(1.9, 4.6), z = 3.25 + rng.range(-0.15, 0.25); dab(o.x + rotX(x, z, o.rot), o.z + rotZ(x, z, o.rot), rng.range(-0.4, 0.4) - o.rot, rng.range(0.15, 0.4), rng.range(0.06, 0.12), css(rng.pick([SOIL, SOIL_DARK, CLOVER[1], CLOVER[2]]), rng.range(-8, 8)), 0.7); }
    } else if (o.kind === 'greenhouse' || o.kind === 'logShed') { blob(o.x, o.z, 3.5, css(DIRT), 0.45, 0.16, o.v); straw(o.x, o.z, 2.4, 3.9, 90, 0.5); }
    else if (o.kind === 'pump') { blob(o.x, o.z, 1.5, css(DAMP), 0.45, 0.25, 4); specks(o.x, o.z, 1.5, 40, [CLOVER[1], SOIL_LIT], 0.04, 0.6); }
    else if (o.kind === 'silo') { blob(o.x, o.z, 2.9, css(DUST), 0.55, 0.14, 6); specks(o.x + 1.6, o.z + 1.8, 1.6, 120, [STRAW[0], STRAW[1]], 0.03, 0.85); }
    else if (o.kind === 'waterTower') { blob(o.x, o.z, 1.7, css(DAMP), 0.5, 0.3, 2); blob(o.x + 0.3, o.z + 0.5, 0.8, css(SOIL), 0.4, 0.35, 9); }
    else if (o.kind === 'sacks') specks(o.x, o.z, 1.4, 60, [hex('#efe6cf'), STRAW[1]], 0.03, 0.7);
    else if (o.kind === 'hydrangea' || o.kind === 'milkCans') { blob(o.x, o.z, 1, css(o.kind === 'milkCans' ? DAMP : SOIL_LIT), 0.4, 0.3, o.v); specks(o.x, o.z, 1.1, 24, [CLOVER[1], DRY], 0.05, 0.6); }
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
const LEFT = [-170, -159, -148, -137, -126, -115, -104, -93, -82, -71, -64, -56, ...Array.from({ length: 21 }, (_, i) => DUCK_POND.x - 5 + i * 0.5), -36, -12], STRIP = 9.6, RIGHT = [40, 56, 67, 74, 82, 93, 104, 115, 126, 137, 148, 159, 170];
/** Rows: dense along the lake, coarse in the hills, and one wherever the stream bends. */
const ROWS = ((): number[] => {
  const z: number[] = [], run = (a: number, b: number, d: number): void => { for (let v = a; v < b - 1e-6; v += d) z.push(v); };
  run(-170, -120, 10); run(-120, -62, 5); run(-62, -4.4, 1.35); run(-4.4, 10.4, 0.4); run(10.4, 45, 1.35); run(45, 120, 5); run(120, 171, 10);
  const bends = COURSE.map((p) => p[1]);
  return [...z.filter((v) => !bends.some((b) => Math.abs(b - v) < 0.3)), ...bends].sort((a, b) => a - b);
})();
const COLS: readonly number[] = [...LEFT, ...Array.from({ length: 49 }, (_, i) => 20 - STRIP + i * 0.4), ...RIGHT];
/** A column of the weave at z: the strip moves with the stream, everything beside it gives way. */
function weave(k: number, z: number): number {
  const x = COLS[k], c = courseX(z) - 20, a = LEFT.length, b = a + 48;
  return k < a ? x + c * clamp((x + 37) / 47.4, 0, 1) : k > b ? x + c * clamp((64 - x) / 34.4, 0, 1) : x + c;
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
  // The duck pond is a small cloth of its own.
  const sheet = (x0: number, z0: number, x1: number, z1: number, step: number, h: number, wet: (x: number, z: number) => number): void => {
    const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), from = edge.length, d: number[] = [];
    for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const x = x0 + (x1 - x0) * k / nx, z = z0 + (z1 - z0) * j / nz, e = wet(x, z); d.push(e); pos.push(x, h, z); edge.push(e); flow.push(0, 0, 0); }
    for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const p = j * (nx + 1) + k, q = p + nx + 1; if (Math.min(d[p], d[p + 1], d[q], d[q + 1]) < 0.1) idx.push(from + p, from + q, from + p + 1, from + p + 1, from + q, from + q + 1); }
  };
  sheet(DUCK_POND.x - DUCK_POND.rx - 0.4, DUCK_POND.z - DUCK_POND.rz - 0.4, DUCK_POND.x + DUCK_POND.rx + 0.4, DUCK_POND.z + DUCK_POND.rz + 0.4, 0.5, y, (x, z) => shore(x, z) * 1.8);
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
uniform sampler2D uPatches;
uniform vec4 uRect;
uniform vec3 uMud;
uniform vec3 uPuddle;
uniform vec4 uGrass;
uniform vec4 uFields;
uniform vec4 uLitter;
uniform vec3 uLitter2;
uniform float uOaks;
${LIES_PARS}varying vec3 vPaintW;
vec2 gShade = vec2( 0.0 );
/** A leaf, or a petal, in every cell that has drawn a lucky number: how much of it is here, and which one it is. From far away they run together. */
vec2 strewn( vec2 p, float much, float px ) {
  vec2 c = floor( p ), f = fract( p ) - 0.5; vec3 h = fract( sin( vec3( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ), dot( c, vec2( 419.2, 371.9 ) ) ) ) * 43758.5453 );
  float a = h.z * 40.0; f -= ( h.xy - 0.5 ) * 0.44; f = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * f;
  float leaf = step( fract( h.x * 7.3 + h.y * 3.1 ), much ) * smoothstep( 0.27 + px, 0.27 - px, length( f * vec2( 1.0, 1.8 + h.z ) ) );
  return vec2( mix( leaf, much * 0.1, smoothstep( 0.25, 0.8, px ) ), h.z );
}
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
  float ours = rim.x * rim.y, flicks = texture2D( uBrush, mat2( 0.28, 0.96, - 0.96, 0.28 ) * w * 1.37 ).a;
  vec4 lies = texture2D( uLies, uv );
  vec3 near = texture2D( uGround, uv ).rgb, far = texture2D( uPatches, ( w + rough * 7.0 ) / ${(LAND * 2).toFixed(1)} + 0.5 ).rgb;
  // Grass turns with the year. Earth, sand and straw have seen it all before.
  float green = smoothstep( - 0.34, - 0.02, 1.0 - near.r / max( 1e-4, near.g ) ) * smoothstep( 1.5, 2.1, near.g / max( 1e-4, near.b ) ), crop = smoothstep( 1.5, 2.1, far.g / max( 1e-4, far.b ) );
  // No meadow turns everywhere on the same day.
  float early = 0.72 + 0.56 * smoothstep( 0.36, 0.62, texture2D( uBrush, w * 0.045 + 0.3 ).b * 0.75 + broad.b * 0.25 );
  near = mix( near, uGrass.rgb * dot( near, vec3( 0.3, 0.55, 0.15 ) ), green * min( 1.0, uGrass.a * early ) );
  far = mix( far, uFields.rgb * dot( far, vec3( 0.3, 0.55, 0.15 ) ), crop * uFields.a );
  // What has come down from the trees, in two colours and two layers, thick by the trunk.
  float px = length( fwidth( w ) ), fallen = uLitter.a * max( lies.g, lies.a * uOaks ) * ( 0.7 + 0.8 * broad.b );
  if ( fallen > 0.004 ) {
    vec2 one = strewn( w * 5.2, fallen, px * 5.2 ), two = strewn( mat2( 0.8, 0.6, - 0.6, 0.8 ) * w * 6.3 + 7.0, fallen * 0.8, px * 6.3 );
    near = mix( near, mix( uLitter2, uLitter.rgb, two.y ) * ( 0.75 + 0.3 * two.y ), two.x * 0.9 ); near = mix( near, mix( uLitter.rgb, uLitter2, step( 0.5, one.y ) ), one.x * 0.92 );
  }
  diffuseColor.rgb = mix( far, near, ours );
  if ( uFrost.z > 0.0 ) {
    // The same map the marks go by, with an edge of its own. Blades and clods are white on top and dark in between.
    float white = smoothstep( 0.3, 0.95, mix( 1.0, lies.r, ours ) + ( broad.b - 0.5 ) * 0.6 + ( fine.r - 0.5 ) * 0.4 ), tips = smoothstep( 0.34, 0.6, broad.g * 0.3 + fine.g * 0.3 + flicks * 0.4 );
    diffuseColor.rgb = mix( diffuseColor.rgb, uRime, white * mix( uFrost.w * crop, uFrost.z, ours ) * mix( 1.0, tips, 0.42 ) );
  }
  gStroke = ( mix( broad.r, broad.g, turn ) - 0.5 ) * 0.4 + ( mix( fine.g, fine.r, turn ) - 0.5 ) * 0.3;
  diffuseColor.rgb *= 1.0 + gStroke * 0.2;
  // Crisp little flicks of a small brush keep the foreground from looking out of focus.
  float flick = flicks + ( broad.a - 0.5 ) * 0.25;
  diffuseColor.rgb *= 1.0 - 0.15 * smoothstep( 0.24, 0.19, flick ) + 0.13 * smoothstep( 0.77, 0.82, flick );
  diffuseColor.rgb *= mix( vec3( 1.04, 1.0, 0.94 ), vec3( 0.97, 1.0, 1.03 ), broad.b );
  // Standing water in the wallow mirrors the sky at a low angle.
  float wet = smoothstep( uMud.z * 0.86, uMud.z * 0.6, length( w - uMud.xy ) + ( broad.b - 0.5 ) * 2.2 );
  if ( wet > 0.0 ) {
    float pool = smoothstep( 0.5, 0.56, broad.b * 0.6 + fine.b * 0.4 + ( fine.r - 0.5 ) * 0.1 ) * wet;
    float low = pow( 1.0 - abs( normalize( cameraPosition - vPaintW ).y ), 2.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - 0.3 * pool ), uPuddle, pool * ( 0.04 + 0.42 * low ) );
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
  private readonly fields = paintLand();
  private readonly uShade = { value: null as THREE.Texture | null };
  private readonly mat: THREE.MeshLambertMaterial;

  constructor() {
    this.mat = new THREE.MeshLambertMaterial();
    this.mat.name = 'ground';
    brushTexture();
    const rect = { value: new THREE.Vector4(PAINTED.x, PAINTED.z, PAINTED.w, PAINTED.d) };
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, PAINT, YEAR, { uGround: this.uGround, uShade: this.uShade, uPatches: { value: this.fields }, uRect: rect, uMud: { value: new THREE.Vector3(MUD.x, MUD.z, MUD.r) } });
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
