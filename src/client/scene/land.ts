// The country round the farm: whose field is whose, what stands in it, and the picture of it all that lies beyond the painted yard.
import * as THREE from 'three';
import { GROUNDS, type Rect } from '../../shared/map.ts';
import { clamp, lerp, Rng, smooth, TAU } from '../../shared/math.ts';
import { courseX, noise2, shore, type Pt2 } from '../../shared/soil.ts';

/** Half-width of the land and of the picture of it. */
export const LAND = 170;
/** Pixels across: half a metre each, and the brush of the ground shader does the rest. */
const PX = 680;

// ------------------------------------------------------------------ fields
/** What a farmer next door has in the ground. */
export type Crop = 'grass' | 'clover' | 'wheat' | 'barley' | 'stubble' | 'plough' | 'rape' | 'maize';
/** Nobody asked the fields to line up with the fence. */
const TURN = { c: 0.94, s: 0.34, w: 26, d: 19 } as const;
export const across = (x: number, z: number): number => x * TURN.c + z * TURN.s;
export const along = (x: number, z: number): number => z * TURN.c - x * TURN.s;
const MAP: Crop[] = ['grass', 'wheat', 'clover', 'barley', 'plough', 'grass', 'maize', 'stubble', 'clover', 'rape', 'wheat', 'grass', 'maize', 'barley', 'clover'];
export interface Field { crop: Crop; /** metres to the next field */ edge: number; id: number }
const found: Field = { crop: 'grass', edge: 0, id: 0 };
/** Whose field this is. The result is reused by the next call. */
export function fieldAt(x: number, z: number): Field {
  const a = across(x, z) / TURN.w + noise2(z * 0.03, 3), b = along(x, z) / TURN.d + noise2(x * 0.03, 8), u = Math.floor(a), v = Math.floor(b), p = a - u, q = b - v;
  const id = ((u * 7 + v * 31 + u * v * 3) % 97 + 97) % 97;
  found.crop = MAP[id % MAP.length]; found.id = id; found.edge = Math.min(Math.min(p, 1 - p) * TURN.w, Math.min(q, 1 - q) * TURN.d);
  return found;
}

// ------------------------------------------------------------------ roads and houses
export interface Road { pts: readonly Pt2[]; w: number }
export const ROADS: readonly Road[] = [
  // From the big gate south to wherever the customers come from.
  { w: 1.7, pts: [[10.6, 37], [9.6, 52], [5, 70], [-6, 92], [-10, 116], [-26, 142], [-30, 170]] },
  // Behind the house to the next farms, and on along their letter boxes.
  { w: 1.3, pts: [[-61, 11.4], [-68, 12.6], [-78, 10], [-88, 3], [-92, -8], [-90, -24], [-96, -44], [-112, -62]] },
  { w: 1.1, pts: [[-88, 3], [-97, 12], [-101, 26], [-112, 40]] },
  // The mill has carts of its own.
  { w: 1.2, pts: [[59, -24], [72, -27], [88, -20], [104, -24], [128, -14], [170, -20]] },
  { w: 1.1, pts: [[5, 70], [30, 74], [58, 66], [84, 72], [120, 66]] },
];
/** The way of the hay cart: up from the south, through the town and out to the east. In the haze at both ends, so nobody sees it turn back. */
export const HAUL: Road = { w: 0, pts: [...[...ROADS[0].pts].reverse().slice(0, -2), ...ROADS[4].pts.slice(1)] };
/** Metres from the middle of the next road, less its half-width. */
export function roadside(x: number, z: number): number {
  let d = 99;
  for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - dx * k, z - az - dz * k) - r.w);
  }
  return d;
}
/** Metres beyond the land of this farm, negative inside. Its fence stands a good deal further in. */
export const beyond = (x: number, z: number, r: Rect = GROUNDS): number => Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1);

export type Far = 'farmhouse' | 'barn' | 'silo' | 'hillTree' | 'tree' | 'spruce' | 'maple' | 'pole' | 'haystack' | 'church' | 'townHouse1' | 'townHouse2' | 'roundBale' | 'farCow' | 'farSheep' | 'stoneWall' | 'bridge';
/** Nothing grows within so many metres of these. */
const ROOM: Partial<Record<Far, number>> = { farmhouse: 9.5, barn: 9.5, church: 10.5, townHouse1: 7.5, townHouse2: 7.5, farCow: 4, farSheep: 4 };
export interface Stand { part: Far; x: number; z: number; rot: number; s: number; /** which pot of paint */ v: number }
let stands: Stand[] | null = null;
/** Everything that stands out there. Worked out once, because the picture needs to know where the shadows go. */
export function neighbours(): readonly Stand[] {
  if (stands) return stands;
  const rng = new Rng(4711), out: Stand[] = [];
  const put = (part: Far, x: number, z: number, rot = rng.next() * TAU, s = 1): void => { out.push({ part, x, z, rot, s: s * rng.range(0.9, 1.12), v: rng.next() }); };
  const dry = (x: number, z: number, r: number): boolean => shore(x, z) > r && roadside(x, z) > r && beyond(x, z) > 5;
  // The neighbours: houses with their backs to the wind, and a few trees to keep it off.
  for (const [x, z, rot] of [[-97.5, 0, 1.9], [-84.6, -14, -1.4], [-99, -36, 1.8], [-93, 27, -2.4]] as const) {
    put('farmhouse', x, z, rot, 8);
    for (let i = 0; i < 4; i++) { const a = rot + Math.PI + (i - 1.5) * 0.45; put(i % 2 ? 'spruce' : 'hillTree', x + Math.sin(a) * rng.range(7, 9), z + Math.cos(a) * rng.range(7, 9), undefined, i % 2 ? 1.1 : 6); }
    if (rng.chance(0.5)) put('maple', x + Math.sin(rot + 0.9) * 7.5, z + Math.cos(rot + 0.9) * 7.5, undefined, 1.1);
  }
  // Where the south road forks there is a town: a white steeple, and everybody who wants to be near it.
  out.push({ part: 'church', x: 15, z: 83, rot: Math.PI + 0.12, s: 1.05, v: 0.6 });
  for (const [i, [x, z, rot]] of ([[-3.5, 68, 1.2], [-9.5, 79, 1.25], [12.8, 61.5, -1.35], [27.5, 82.5, 3.05], [36, 64, -0.2], [41, 79.5, 2.9], [-17, 98, 1.1], [3, 92, -1.9]] as const).entries()) put(i % 3 === 1 ? 'townHouse2' : 'townHouse1', x, z, rot, 1.05);
  // The stream got there first.
  out.push({ part: 'bridge', x: 21.6, z: 72.66, rot: Math.atan2(25, 4), s: 1.05, v: 0.5 });
  for (const [x, z] of [[8.6, 76.5], [28.5, 76], [-9, 64], [31.5, 60], [47, 70.5]] as const) put('maple', x, z, undefined, 1.15);
  for (const [x, z, rot] of [[-86, 15, 0.5], [-101, -22, -0.1], [70, 26, 2.9], [-34, -92, -0.6]] as const) { put('barn', x, z, rot, 0.95); if (rng.chance(0.7)) put('silo', x + Math.cos(rot + 2.2) * 9.5, z + Math.sin(rot + 2.2) * 9.5, undefined, 0.9); }
  for (const [x, z, rot] of [[74, 40, -2.2], [88, -44, 2.4], [-44, 90, 2.8], [-48, -96, 0.6], [104, 20, -1.6]] as const) { put('farmhouse', x, z, rot, 8); for (let i = 0; i < 4; i++) put(i % 2 ? 'hillTree' : 'spruce', x + rng.range(6, 9) * (i < 2 ? 1 : -1), z + rng.range(-7, 7), undefined, i % 2 ? 5.4 : 1.1); }
  // Walls along the roads, of whatever the plough brought up. Poles stand on the other side.
  for (const [r, from, to] of [[ROADS[0], 2, 36], [ROADS[3], 3, 34], [ROADS[1], 8, 30]] as const) for (let d = from; d < to; d += 1.98) {
    const at = onRoad(r, d, -(r.w + 1.5)); if (noise2(d * 0.16 + from * 9, 4) > 0.34 && beyond(at[0], at[1]) > 3.5 && shore(at[0], at[1]) > 1) out.push({ part: 'stoneWall', x: at[0], z: at[1], rot: at[2] - Math.PI / 2, s: 1, v: rng.next() });
  }
  // Cattle and sheep that belong to somebody else, far enough away to be nobody's alibi.
  const herds: [number, number][] = [];
  for (let i = 0; i < 4000 && herds.length < 6; i++) {
    const a = rng.next() * TAU, r = rng.range(60, 122), x = Math.sin(a) * r - 2, z = Math.cos(a) * r - 8, far = beyond(x, z), f = fieldAt(x, z);
    if (far < 35 || far > 62 || (f.crop !== 'grass' && f.crop !== 'clover') || f.edge < 3.5 || !dry(x, z, 7) || herds.some(([u, v]) => Math.hypot(u - x, v - z) < 34) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 11)) continue;
    const cows = herds.length % 2 === 0, n = cows ? 6 : 8; herds.push([x, z]);
    for (let k = 0; k < n; k++) { const b = k / n * TAU + rng.range(-0.3, 0.3), d = rng.range(2.4, cows ? 8 : 5.5); put(cows ? 'farCow' : 'farSheep', x + Math.sin(b) * d, z + Math.cos(b) * d, rng.chance(0.7) ? 0.8 + rng.range(-0.5, 0.5) : undefined); }
  }
  // Hay, rolled up where it was cut.
  for (let i = 0, n = 0; i < 3000 && n < 26; i++) {
    const a = rng.next() * TAU, r = rng.range(56, 104), x = Math.sin(a) * r - 2, z = Math.cos(a) * r - 8, far = beyond(x, z), f = fieldAt(x, z);
    if (far < 9 || far > 48 || (f.crop !== 'stubble' && f.crop !== 'grass') || f.edge < 2.5 || !dry(x, z, 3) || out.some((o) => Math.hypot(o.x - x, o.z - z) < (ROOM[o.part] ?? 5))) continue;
    n++; put('roundBale', x, z, 0.35 + (rng.chance(0.3) ? 1.2 : 0) + rng.range(-0.2, 0.2));
  }
  // A row of spruces here and there along a border, and old trees where a plough had to go round anyway.
  for (let i = 0; i < 9000 && out.length < 470; i++) {
    const a = rng.next() * TAU, r = rng.range(58, 126), x = Math.sin(a) * r - 2, z = Math.cos(a) * r - 8, far = beyond(x, z);
    if (far < 9 || !dry(x, z, 2.6) || out.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (ROOM[o.part] ?? 3) ** 2)) continue;
    const f = fieldAt(x, z), copse = noise2(x * 0.05 + 70, z * 0.05);
    if (f.edge < 1.1 && copse > 0.5) { if (copse > 0.66) put('spruce', x, z, undefined, rng.range(0.85, 1.3)); else if (far < 30) put(rng.chance(0.35) ? 'maple' : 'tree', x, z, undefined, rng.range(0.8, 1.15)); else put('hillTree', x, z, undefined, rng.range(3.4, 5.6)); } else if (f.crop === 'stubble' && f.edge > 3 && rng.chance(0.03)) put('haystack', x, z, undefined, rng.range(0.7, 0.95));
  }
  // Electricity came with the radio. One line along the south road, one to the neighbours.
  for (const r of [ROADS[0], ROADS[1]]) for (const p of lineOf(r)) out.push({ part: 'pole', x: p[0], z: p[1], rot: p[2], s: 1, v: 0.5 });
  // Whoever planted a tree in the road or left a cow in the stream has been asked to move it.
  return (stands = out.filter((o) => o.part === 'pole' || o.part === 'bridge' || (roadside(o.x, o.z) > (o.part === 'stoneWall' ? 0.6 : 0.8) && shore(o.x, o.z) > 0.6)));
}
/** A place along a road: x, z, and which way the road goes there. `side`: metres to the left of it. */
export function onRoad(r: Road, d: number, side = 0): readonly [number, number, number] {
  let i = 1, left = Math.max(0, d), l = 0;
  for (; ; i++) { l = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]); if (left <= l || i === r.pts.length - 1) break; left -= l; }
  const [ax, az] = r.pts[i - 1], ux = (r.pts[i][0] - ax) / l, uz = (r.pts[i][1] - az) / l, k = Math.min(left, l);
  return [ax + ux * k - uz * side, az + uz * k + ux * side, Math.atan2(ux, uz)];
}
/** Where the poles along a road stand: x, z, and which way the wire goes. */
export function lineOf(r: Road): (readonly [number, number, number])[] {
  const out: [number, number, number][] = [];
  let left = 9;
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], dx = r.pts[i][0] - ax, dz = r.pts[i][1] - az, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    for (; left < l; left += 21) { const x = ax + dx / l * left + nx * (r.w + 1.4), z = az + dz / l * left + nz * (r.w + 1.4); if (beyond(x, z) > 4 && beyond(x, z) < 92) out.push([x, z, Math.atan2(dx, dz)]); }
    left -= l;
  }
  return out;
}

// ------------------------------------------------------------------ the picture
type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Colour of a field, and of the furrows in it. */
const COAT: Record<Crop, readonly [RGB, RGB]> = {
  grass: [hex('#98a061'), hex('#a5a86a')], clover: [hex('#86985a'), hex('#94a262')], wheat: [hex('#cbb06c'), hex('#b6964f')], barley: [hex('#b9b475'), hex('#a6a262')],
  stubble: [hex('#c9b98a'), hex('#b5a273')], plough: [hex('#a98560'), hex('#8f6b49')], rape: [hex('#cdb556'), hex('#b3a24c')], maize: [hex('#8f9b52'), hex('#7b8646')],
};
const EDGE = hex('#7f8c4e'), BANK = hex('#a9966a'), WET = hex('#4f7a6e'), DUST = hex('#cfae80'), RUT = hex('#b08b5e');
/** Away from the sun, as the shadows fall. */
const SHADE = { x: 0.86, z: -0.5 } as const;

export function paintLand(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = PX;
  const ctx = cv.getContext('2d', { alpha: false })!, img = ctx.createImageData(PX, PX), D = img.data, step = LAND * 2 / PX;
  for (let j = 0, i = 0; j < PX; j++) {
    const z = (j + 0.5) * step - LAND, cx = courseX(z);
    for (let k = 0; k < PX; k++, i += 4) {
      const x = (k + 0.5) * step - LAND, f = fieldAt(x, z), [a, b] = COAT[f.crop], s = Math.abs(x - cx) < 14 ? shore(x, z) : 9;
      const big = noise2(x * 0.1, z * 0.1), row = f.crop === 'grass' || f.crop === 'clover' ? noise2(x * 0.3, z * 0.3) : 0.5 + 0.5 * Math.sin(along(x, z) * 2.9);
      const t = row * 0.75, m = 0.92 + big * 0.17, rim = smooth((1.5 - f.edge) / 1.1) * 0.75;
      let r = lerp(a[0], b[0], t) * m, g = lerp(a[1], b[1], t) * m, bl = lerp(a[2], b[2], t) * m;
      r = lerp(r, EDGE[0], rim); g = lerp(g, EDGE[1], rim); bl = lerp(bl, EDGE[2], rim);
      if (s < 3) { const q = smooth((3 - s) / 3), c = s < 0 ? WET : BANK; r = lerp(r, c[0], q); g = lerp(g, c[1], q); bl = lerp(bl, c[2], q); }
      D[i] = r; D[i + 1] = g; D[i + 2] = bl; D[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.setTransform(1 / step, 0, 0, 1 / step, PX / 2, PX / 2); ctx.lineCap = ctx.lineJoin = 'round';
  const css = (c: RGB): string => `rgb(${c[0]},${c[1]},${c[2]})`;
  for (const r of ROADS) for (const [w, c, alpha, off] of [[r.w * 2 + 1.6, EDGE, 0.45, 0], [r.w * 2, DUST, 0.95, 0], [0.55, RUT, 0.6, 0.55], [0.55, RUT, 0.6, -0.55]] as const) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = css(c); ctx.lineWidth = w; ctx.beginPath();
    r.pts.forEach(([x, z], i) => { if (i) ctx.lineTo(x + off, z + off * 0.3); else ctx.moveTo(x + off, z + off * 0.3); }); ctx.stroke();
  }
  // Nothing out there casts a real shadow, so they are painted under it.
  const size: Record<Far, readonly [number, number]> = { farmhouse: [0.6, 0.9], barn: [5, 8], silo: [2, 8], hillTree: [0.42, 1.1], tree: [2, 4.5], spruce: [1.1, 6], maple: [2, 5], pole: [0.16, 6], haystack: [1.6, 3], church: [4, 10], townHouse1: [3.4, 6], townHouse2: [3.4, 6], roundBale: [0.7, 1.5], farCow: [0.55, 1.5], farSheep: [0.35, 0.9], stoneWall: [0.7, 1], bridge: [0.1, 0.1] };
  ctx.fillStyle = '#4f5a3c';
  for (const o of neighbours()) { const [r, l] = size[o.part]; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(o.x + SHADE.x * l * o.s * 0.5, o.z + SHADE.z * l * o.s * 0.5, Math.max(r, l * 0.62) * o.s, r * o.s, Math.atan2(SHADE.z, SHADE.x), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
  return t;
}
