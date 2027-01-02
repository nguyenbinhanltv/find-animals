// Movement resolution and ray tests over the shared obstacle list.
import { LEAF, byStream, CART, cartPoint, makeCollider, onBridge, pondAt, streamAt, STREAM_HW, type Collider, type FarmMap, type Route } from './map.ts';
import { CART_EVERY, CART_FIRST, CART_TRAVEL } from './constants.ts';
import { CAT, CHICKEN, DUCK, type Species } from './species.ts';
import { clamp, dist, smooth } from './math.ts';

export interface CartPose { x: number; z: number; yaw: number; moving: boolean; run: number; k: number }

/** A cart is a pure function of time since its bell clock started, so nobody has to send it. */
export function cartPose(road: Route, t: number): CartPose {
  const first = CART_FIRST;
  if (t < first) return { ...cartPoint(road, 0), moving: false, run: -1, k: 0 };
  const run = Math.floor((t - first) / CART_EVERY);
  const k = Math.min(1, (t - first - run * CART_EVERY) / CART_TRAVEL);
  const back = run % 2 === 1;
  // Ease only the ends so the cart keeps a steady trundle.
  const e = k < 0.1 ? smooth(k / 0.1) * 0.05 + k * 0.5 : k > 0.9 ? 1 - (smooth((1 - k) / 0.1) * 0.05 + (1 - k) * 0.5) : 0.1 + (k - 0.1) * (0.8 / 0.8);
  const p = cartPoint(road, back ? 1 - e : e);
  return { x: p.x, z: p.z, yaw: back ? p.yaw + Math.PI : p.yaw, moving: k < 1, run, k };
}

export const newCart = (): Collider => makeCollider(0, 0, 0, CART.hw * 2, CART.hd * 2, CART.h, { sight: true });
/** Nothing big is about. */
export const NO_SOLIDS: readonly Collider[] = [];
/** Writes into `into`, so that nobody allocates per tick. */
export function cartCollider(p: CartPose, into: Collider): Collider {
  into.x = p.x; into.z = p.z; into.cos = Math.cos(p.yaw); into.sin = Math.sin(p.yaw);
  return into;
}

export interface Pt { x: number; z: number }

/** Push a circle out of one collider. Returns true on contact. */
function pushOut(p: Pt, r: number, c: Collider): boolean {
  const dx = p.x - c.x, dz = p.z - c.z;
  const reach = c.br + r;
  if (dx * dx + dz * dz > reach * reach) return false;
  if (!c.box) {
    const d = Math.hypot(dx, dz) || 1e-6;
    if (d >= c.r + r) return false;
    const k = (c.r + r) / d;
    p.x = c.x + dx * k; p.z = c.z + dz * k;
    return true;
  }
  // World → local is the inverse of rotX/rotZ.
  const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
  const qx = Math.min(c.hw, Math.max(-c.hw, lx)), qz = Math.min(c.hd, Math.max(-c.hd, lz));
  let ox = lx - qx, oz = lz - qz;
  const d2 = ox * ox + oz * oz;
  if (d2 >= r * r) return false;
  let nx: number, nz: number;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    ox /= d; oz /= d;
    nx = qx + ox * r; nz = qz + oz * r;
  } else {
    // Centre is inside: leave through the nearest face.
    const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
    if (px < pz) { nx = Math.sign(lx || 1) * (c.hw + r); nz = lz; } else { nx = lx; nz = Math.sign(lz || 1) * (c.hd + r); }
  }
  p.x = c.x + nx * c.cos + nz * c.sin;
  p.z = c.z - nx * c.sin + nz * c.cos;
  return true;
}

// --- Broad phase: colliders bucketed by 3 m cell, with room for the widest body. ---
const CELL = 3, MARGIN = 0.75;
interface Buckets { x0: number; z0: number; w: number; h: number; cells: Collider[][]; /** only what blocks the eye */ opaque: Collider[]; /** corn: blocks the eye by and by */ soft: Collider[]; solid: Collider[] }
const index = new WeakMap<FarmMap, Buckets>();
function buckets(map: FarmMap): Buckets {
  let b = index.get(map);
  if (b) return b;
  const r = map.bounds, x0 = r.x0 - CELL, z0 = r.z0 - CELL;
  const w = Math.ceil((r.x1 - x0) / CELL) + 1, h = Math.ceil((r.z1 - z0) / CELL) + 1;
  const cells: Collider[][] = Array.from({ length: w * h }, () => []);
  for (const c of map.colliders) {
    if (c.soft) continue;
    const ex = (c.box ? Math.abs(c.hw * c.cos) + Math.abs(c.hd * c.sin) : c.r) + MARGIN, ez = (c.box ? Math.abs(c.hw * c.sin) + Math.abs(c.hd * c.cos) : c.r) + MARGIN;
    for (let j = Math.max(0, Math.floor((c.z - ez - z0) / CELL)); j <= Math.min(h - 1, Math.floor((c.z + ez - z0) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((c.x - ex - x0) / CELL)); i <= Math.min(w - 1, Math.floor((c.x + ex - x0) / CELL)); i++) cells[j * w + i].push(c);
  }
  index.set(map, (b = { x0, z0, w, h, cells, opaque: map.colliders.filter((c) => c.sight && !c.soft), soft: map.colliders.filter((c) => c.soft), solid: map.colliders.filter((c) => !c.soft) }));
  return b;
}
const NONE: Collider[] = [];
function nearby(map: FarmMap, x: number, z: number): readonly Collider[] {
  const b = buckets(map), i = Math.floor((x - b.x0) / CELL), j = Math.floor((z - b.z0) / CELL);
  return i < 0 || j < 0 || i >= b.w || j >= b.h ? NONE : b.cells[j * b.w + i];
}

const skip = (c: Collider, r: number, y: number): boolean => r <= c.passR || y >= c.h - 0.06 || (c.over && y < -0.1);

/** Resolve a body against walls, water and bounds. Returns true on any contact. */
export function resolveMove(map: FarmMap, p: Pt, r: number, y: number, swims: boolean, wades: boolean, extra: readonly Collider[]): boolean {
  let hit = false;
  for (let it = 0; it < 3; it++) {
    let any = false;
    for (const c of nearby(map, p.x, p.z)) if (!skip(c, r, y) && pushOut(p, r, c)) any = true;
    for (const c of extra) if (pushOut(p, r, c)) any = true;
    if (!swims && !wades) {
      const q = pondAt(p.x), gx = q.rx + r * 0.6, gz = q.rz + r * 0.6;
      const ux = (p.x - q.x) / gx, uz = (p.z - q.z) / gz;
      const d = Math.hypot(ux, uz);
      if (d < 1) { const k = 1 / (d || 1e-6); p.x = q.x + ux * k * gx; p.z = q.z + uz * k * gz; any = true; }
      if (byStream(p.x) && !onBridge(p.x, p.z)) {
        const s = streamAt(p.x, p.z), gap = STREAM_HW + r * 0.6;
        if (s.d < gap) { const q = gap / (s.d || 1e-6); p.x = s.x + (p.x - s.x) * q; p.z = s.z + (p.z - s.z) * q; any = true; }
      }
    }
    const b = map.bounds;
    if (p.x < b.x0 + r) { p.x = b.x0 + r; any = true; } else if (p.x > b.x1 - r) { p.x = b.x1 - r; any = true; }
    if (p.z < b.z0 + r) { p.z = b.z0 + r; any = true; } else if (p.z > b.z1 - r) { p.z = b.z1 - r; any = true; }
    if (!any) break;
    hit = true;
  }
  return hit;
}

/** Would a body of this radius stand here without being shoved? */
export function fits(map: FarmMap, x: number, z: number, r: number, y: number, swims: boolean, wades: boolean, extra: readonly Collider[]): boolean {
  const p = { x, z };
  resolveMove(map, p, r, y, swims, wades, extra);
  return Math.hypot(p.x - x, p.z - z) < 0.06;
}

function localInside(c: Collider, x: number, z: number): boolean {
  const dx = x - c.x, dz = z - c.z;
  if (!c.box) return dx * dx + dz * dz < c.r * c.r;
  return Math.abs(dx * c.cos - dz * c.sin) < c.hw && Math.abs(dx * c.sin + dz * c.cos) < c.hd;
}

/** Top of whatever perch is under a body that is already at height y. */
export function groundAt(map: FarmMap, x: number, z: number, y: number): number {
  let g = 0;
  for (const c of nearby(map, x, z)) if (c.perch && c.h > g && y >= c.h - 0.06 && localInside(c, x, z)) g = c.h;
  return g;
}

/** Closest perch ahead that somebody who climbs this well can hop to. */
export function perchAhead(map: FarmMap, x: number, z: number, yaw: number, y: number, reach: number, climbs: number): { x: number; z: number; h: number } | null {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let best: { x: number; z: number; h: number } | null = null, bd = reach;
  for (const c of map.colliders) {
    if (!c.perch || c.perch > climbs) continue;
    const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
    if (d < 0.5 || d > bd) continue;
    if (y > 0.1 && localInside(c, x, z)) continue;
    if ((dx * fx + dz * fz) / d < 0.55) continue;
    // A hop goes over nothing but air: no walls or fences in between.
    if (nearby(map, x, z).some((o) => o !== c && rayCollider(o, x, y + 0.5, z, dx / d, 0, dz / d) < d)) continue;
    bd = d; best = { x: c.x, z: c.z, h: c.h };
  }
  return best;
}

/** Distance along a unit ray to one collider, or Infinity. */
export function rayCollider(c: Collider, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  const rx = ox - c.x, rz = oz - c.z;
  if (c.box) {
    const lx = rx * c.cos - rz * c.sin, lz = rx * c.sin + rz * c.cos;
    const vx = dx * c.cos - dz * c.sin, vz = dx * c.sin + dz * c.cos;
    let t0 = 0, t1 = Infinity;
    for (let a = 0; a < 3; a++) {
      const o = a === 0 ? lx : a === 1 ? oy : lz, v = a === 0 ? vx : a === 1 ? dy : vz;
      const lo = a === 0 ? -c.hw : a === 1 ? 0 : -c.hd, hi = a === 0 ? c.hw : a === 1 ? c.h : c.hd;
      if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) return Infinity; continue; }
      let a0 = (lo - o) / v, a1 = (hi - o) / v;
      if (a0 > a1) { const s = a0; a0 = a1; a1 = s; }
      if (a0 > t0) t0 = a0;
      if (a1 < t1) t1 = a1;
      if (t0 > t1) return Infinity;
    }
    return t0;
  }
  const a = dx * dx + dz * dz, b = rx * dx + rz * dz, k = rx * rx + rz * rz - c.r * c.r;
  let best = Infinity;
  if (a > 1e-9) {
    const disc = b * b - a * k;
    if (disc < 0) return Infinity;
    const s = Math.sqrt(disc), tIn = (-b - s) / a, tOut = (-b + s) / a;
    if (tOut < 0) return Infinity;
    const t = Math.max(0, tIn), y = oy + dy * t;
    if (y >= 0 && y <= c.h) best = t;
    else if (y > c.h && dy < 0) { const tt = (c.h - oy) / dy; if (tt >= t && tt <= tOut) best = tt; }
  } else if (k < 0 && dy < 0 && oy > c.h) best = (c.h - oy) / dy;
  return best;
}

export function raySphere(cx: number, cy: number, cz: number, r: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  const mx = ox - cx, my = oy - cy, mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r;
  if (c > 0 && b > 0) return Infinity;
  const disc = b * b - c;
  return disc < 0 ? Infinity : Math.max(0, -b - Math.sqrt(disc));
}

export interface Cloud { x: number; z: number; until: number }

/** So much corn can be seen through (m). */
const CORN_SEE = 1.5;
const spans: [number, number][] = [];
/** Where a ray gets lost among the stalks or in the leaves, or `max`. */
function throughSoft(soft: readonly Collider[], see: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number {
  spans.length = 0;
  // Nothing is measured from under the ground: a ray that ends in the part of somebody that has sunk in would find no leaves on its way back.
  const end0 = dy < 0 && oy > 0 ? Math.min(max, -oy / dy) : max;
  for (const c of soft) {
    const rx = c.x - ox, rz = c.z - oz, reach = max + c.br;
    if (rx * rx + rz * rz > reach * reach) continue;
    const t0 = rayCollider(c, ox, oy, oz, dx, dy, dz);
    if (t0 >= max) continue;
    // The far side is the near side seen from the other end.
    const t1 = end0 - rayCollider(c, ox + dx * end0, Math.max(0, oy + dy * end0), oz + dz * end0, -dx, -dy, -dz);
    if (t1 > t0) spans.push([t0, t1]);
  }
  if (!spans.length) return max;
  spans.sort((a, b) => a[0] - b[0]);
  let sum = 0, end = 0;
  for (const [a, b] of spans) { const s = Math.max(a, end); if (b <= s) continue; if (sum + b - s > see) return s + see - sum; sum += b - s; end = b; }
  return max;
}

/** So deep they sink into a heap of leaves (m): all four end up equally low in it. A hen on tiptoe would look out at the top. */
const SINK: Partial<Record<Species, number>> = { [CHICKEN]: 0.24, [DUCK]: 0.26, [CAT]: 0.04 };
/** How much lower somebody sits for being in a heap. It follows from the place and the kind alone, so it is the same for the lens, for the eye, and for everybody. */
export function nestle(map: FarmMap, sp: Species, x: number, z: number): number {
  const s = map.leaves.length ? SINK[sp] : undefined; if (!s) return 0;
  let k = 0; for (const l of map.leaves) k = Math.max(k, smooth(clamp((LEAF.r + 0.1 - dist(l.x, l.z, x, z)) / 0.35, 0, 1)));
  return s * k;
}

/** First sight-blocking hit along a unit ray. `solid` also counts see-through fences, but neither corn nor leaves (for the camera boom). `over`: something is thrown, and leaves are no wall. */
export function raycast(map: FarmMap, extra: readonly Collider[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, solid = false, over = false): number {
  let best = max;
  const b = buckets(map);
  for (const c of solid ? b.solid : b.opaque) {
    const rx = c.x - ox, rz = c.z - oz, reach = best + c.br;
    if (rx * rx + rz * rz > reach * reach) continue;
    const t = rayCollider(c, ox, oy, oz, dx, dy, dz);
    if (t < best) best = t;
  }
  for (const c of extra) { const t = rayCollider(c, ox, oy, oz, dx, dy, dz); if (t < best) best = t; }
  if (!solid && b.soft.length) best = throughSoft(b.soft, CORN_SEE, ox, oy, oz, dx, dy, dz, best);
  return solid || over || !map.leaves.length ? best : throughSoft(map.leaves, LEAF.see, ox, oy, oz, dx, dy, dz, best);
}

/** Straight line of sight between two points, including dust. */
export function clearLine(map: FarmMap, extra: readonly Collider[], clouds: readonly Cloud[], dustR: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, over = false): boolean {
  let dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  dx /= len; dy /= len; dz /= len;
  if (raycast(map, extra, ax, ay, az, dx, dy, dz, len, false, over) < len - 1e-4) return false;
  for (const c of clouds) if (raySphere(c.x, 0.7, c.z, dustR, ax, ay, az, dx, dy, dz) < len) return false;
  return true;
}
