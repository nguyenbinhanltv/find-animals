// The lie of the land as numbers: where the water is, where feet have worn the grass away. The brush paints by it, the grass
// grows by it, and the frost keeps to it, on the screen as well as in the head of a Farmer made of code.
import { DUCK_POND, getMap, POND, ROUTES, STREAM_HW, STREAMS, WHEAT } from './map.ts';
import { clamp, lerp, Rng, smooth } from './math.ts';

/** World rectangle covered by the painted canvas and the baked shade: all of the farm, whatever part of it is open. */
export const PAINTED = { x: -67, z: -59, w: 130, d: 102 } as const;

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
export type Pt2 = readonly [number, number];
/** Middle line of the stream from horizon to horizon, north to south. What it does inside the lake nobody sees. */
export const COURSE: readonly Pt2[] = [[10, -170], [34, -105], [23, -70], ...[...STREAMS[0]].reverse(), ...STREAMS[1], [22, 75], [9, 110], [30, 170]];
/** Where the middle line is at z. Terrain and water are woven along it, so the banks run clean. */
export function courseX(z: number): number {
  let i = 1;
  while (i < COURSE.length - 1 && COURSE[i][1] < z) i++;
  const [ax, az] = COURSE[i - 1], [bx, bz] = COURSE[i];
  return lerp(ax, bx, clamp((z - az) / (bz - az), 0, 1));
}
/** Metres from the edge of an oval, negative inside. */
function rim(p: { x: number; z: number; rx: number; rz: number }, x: number, z: number): number {
  const ux = (x - p.x) / p.rx, uz = (z - p.z) / p.rz, e = Math.hypot(ux, uz);
  return e < 0.05 ? -Math.min(p.rx, p.rz) : (e - 1) * e / Math.hypot(ux / p.rx, uz / p.rz);
}
/** 1 by the lake, 0 by the stream. Belongs to the last call of shore(). */
export let lakeside = 0;
/** Metres from the nearest waterline, negative = wet. Bridges do not count. */
export function shore(x: number, z: number): number {
  // The duck pond is by itself: whoever stands over there need not ask about the stream.
  if (x < -30) { lakeside = 1; const d = rim(DUCK_POND, x, z); return d > 3 ? d : d + (noise2(x * 0.8 + 3, z * 0.8) - 0.5) * 0.2; }
  const lake = rim(POND, x, z);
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
  { w: 0.85, pts: [[5, -25], [4.8, -29], [6, -33], [4.6, -38.2]] },
  // Out of the market, round the oak and behind the house; the other way in is the ranch gate.
  { w: 1.1, pts: [[-38.8, 10.3], [-42, 9.8], [-45.6, 10.6], [-49, 11.2], [-51.6, 12.8], [-54, 17.2], [-54.6, 20.4], [-52.8, 26.6], [-54.6, 31.8]] },
  { w: 1.1, pts: [[-38.6, -7.6], [-42.6, -9], [-47.8, -9.4], [-50, -8], [-51, -6.6], [-54, -6]] },
  { w: 0.9, pts: [[-50.2, -6.4], [-48.8, -3.4], [-48.8, 3.4], [-49.2, 8.4], [-49.6, 11]] },
  { w: 0.8, pts: [[-58, -6], [-60.9, -2], [-61, 5], [-59.6, 9.6], [-55.8, 10.6], [-51.6, 11.6]] },
  // Behind the machines into the spruces, and out again at the other end.
  { w: 0.95, pts: [[-41.8, -20.6], [-45.4, -23.4], [-48.4, -24.5], [-52, -24.8], [-54.6, -29.4], [-57, -35], [-56.8, -41], [-53, -44.2], [-49, -40.8], [-44, -40.2], [-38, -36.8], [-31.6, -37.4]] },
  { w: 0.7, pts: [[-53, -44.2], [-56.2, -46.6]] },
  // The north lane: silo, wheat, water tower, and over the third bridge to the sunflowers.
  { w: 1.2, pts: [[-31.6, -37.4], [-24, -38.6], [-16, -39], [-6, -38.8], [4.6, -38.4], [12, -39.2], [19, -39.8], [22.4, -40.4], [28.6, -41.6], [32, -42.4], [36, -42.7], [42, -42.5], [47, -42.6], [53.6, -42.4]] },
  { w: 1, pts: [[-31.6, -37.4], [-31.4, -40.6], [-29.4, -47.6], [-25.2, -50]] },
  { w: 0.75, pts: [[-24.6, -38.8], [-24, -47], [-9.9, -47.1], [3.6, -47.1], [5.4, -44], [4.8, -38.6]] },
  { w: 0.75, pts: [[-9.9, -38.9], [-9.9, -47.1], [-9.9, -53.2]] },
  // East: from the corn through the lavender to the mill, and round the maples.
  { w: 0.95, pts: [[37.2, -25.6], [43, -24.6], [48.4, -24.6], [56.4, -24.4]] },
  { w: 1, pts: [[41, -18], [45.6, -13], [47.8, -8.6], [48.4, -2], [47.4, 3.4], [47.2, 8.4], [52.8, 9.6], [53.2, 16], [52.8, 24.4], [52.4, 29.4], [47, 33.4], [41, 31], [38.4, 26], [38.2, 23.9]] },
  { w: 0.9, pts: [[42.8, 7.4], [47.2, 8.4]] },
  { w: 0.8, pts: [[47.6, -36.4], [47.8, -42.4]] }, { w: 0.8, pts: [[43, -24.6], [45.6, -30], [47.6, -36.4]] },
];
/** Trampled places: x, z, half-sizes, how bare. */
const BARE: readonly (readonly [number, number, number, number, number])[] = [
  [-1, 1.8, 10.2, 7.8, 1], [0, 16.4, 3.6, 2.6, 0.9], [4.3, 10.2, 2.4, 2.4, 0.8], [12, 12.2, 2, 2, 0.7], [-21.6, -15, 4.8, 3.8, 0.8], [31, -13.5, 5, 4.6, 0.8],
  [-41.4, 5, 3.8, 9.4, 0.9], [-41.6, -24.6, 5, 6, 0.85], [-34, 5.6, 2.4, 1.8, 0.85], [39.6, -1.6, 2.4, 3, 0.7],
  // In front of the porch, where the truck used to stand.
  [-54.4, -6.2, 4.4, 1.9, 0.9], [-50.2, -4.8, 1.7, 1.7, 0.8], [-54.6, 18.2, 3.6, 3, 0.85], [-49.4, 13.4, 3, 3.2, 0.7], [-31, -42.6, 5.4, 3.4, 0.9], [5.5, -46.6, 2.6, 2.6, 0.7], [49, -2.6, 2.6, 4, 0.7],
  // Under the wheat.
  ...WHEAT.map((p) => [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, 6.1, 2.6, 0.5] as const),
  [44, -46.8, 12, 6.8, 0.42], [53, -31.4, 5.2, 4.8, 0.4], [53, -19, 5.2, 3.6, 0.4],
  // Under the corn: too dry for grass.
  [-0.4, 26.6, 7.6, 5, 0.5], [-2.4, 34.2, 9, 3.2, 0.5], [31.6, -31.1, 5.2, 5.2, 0.5],
];

export const RES = 4, FW = PAINTED.w * RES, FH = PAINTED.d * RES;
/** What does not depend on who plays: distance to the next trail, its heading, and how bare the earth is. */
export interface Worn { d: Float32Array; a: Float32Array; w: Float32Array }
let worn: Worn | null = null;
export function ground(): Worn {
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
export const cellAt = (x: number, z: number): number => clamp(Math.floor((z - PAINTED.z) * RES), 0, FH - 1) * FW + clamp(Math.floor((x - PAINTED.x) * RES), 0, FW - 1);
/** 0 = meadow, 1 = bare dusty earth. Drives both the paint and where grass refuses to grow. */
export const wear = (x: number, z: number): number => ground().w[cellAt(x, z)];
