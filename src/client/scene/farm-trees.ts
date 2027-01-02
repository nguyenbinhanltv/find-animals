// What grows on a trunk, and what colour it is at that time of the year. Everything here is carved at the loading screen: a season costs no download.
import * as THREE from 'three';
import { clamp, Rng, smooth, TAU } from '../../shared/math.ts';
import { SEASONS, type Season } from '../../shared/season.ts';
import type { Part, PartName } from './farm-kit.ts';

export type V3 = readonly [number, number, number];
export type RGB = V3;
/** Dark core, body, sunny side. sRGB, as on the palette; linear only when it is written down. */
export interface Ramp { dark: RGB; mid: RGB; light: RGB }
/** Indexed, like a Part, but in plain arrays. */
export interface Leafage { P: Float32Array; N: Float32Array; K: Float32Array; I: Uint32Array }
export interface Room { verts: number; index: number }

export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as RGB;
export const ramp = (dark: string, mid: string, light: string): Ramp => ({ dark: rgb(dark), mid: rgb(mid), light: rgb(light) });
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WARM = rgb('#FFE9BE'), DUSK = rgb('#33222F');
/** The lighter stroke on an edge, and the same colour in the shade: both as in the Blender kits. */
const lit = (c: RGB, k: number): RGB => mix(c, WARM, k);
const dim = (c: RGB, k: number): RGB => mix(c, [c[0] * 0.4 + DUSK[0] * 0.1, c[1] * 0.385 + DUSK[1] * 0.1, c[2] * 0.45 + DUSK[2] * 0.1], k);
const on = (r: Ramp, k: number): RGB => (k < 0.5 ? mix(r.dark, r.mid, clamp(k * 2, 0, 1)) : mix(r.mid, r.light, clamp(k * 2 - 1, 0, 1)));
const lin = (c: number): number => (c <= 0.04045 ? Math.max(0, c) / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp3 = (a: V3, b: V3, t: number): V3 => mix(a, b, t);
/** Two directions square to n. */
const frame = (n: V3, turn = 0): [V3, V3] => {
  const s0 = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t0 = cross(n, s0), c = Math.cos(turn), s = Math.sin(turn);
  return [add([s0[0] * c, s0[1] * c, s0[2] * c], t0, s), add([t0[0] * c, t0[1] * c, t0[2] * c], s0, -s)];
};
/** Slow blotches, -1..1. */
const mottle = (p: V3, f = 1): number => Math.sin(p[0] * 2.1 * f + 1.3) * Math.cos(p[2] * 1.9 * f - p[1] * 1.3 * f) * 0.6 + Math.sin(p[1] * 3.3 * f + p[0] * 1.1 + p[2] * 2.7) * 0.4;

type Paint = (p: V3, n: V3) => RGB;
/** The outline of a maple leaf: angle from its tip, and how far out. */
const MAPLE: readonly (readonly [number, number])[] = [[0, 1], [0.44, 0.48], [0.95, 0.9], [1.5, 0.42], [2.05, 0.62], [Math.PI, 0.24], [-2.05, 0.62], [-1.5, 0.42], [-0.95, 0.9], [-0.44, 0.48]];

/** Grows limbs, clouds and petals into one geometry. Same seed, same tree, on every screen. */
export class Grower {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly k: number[] = [];
  private readonly i: number[] = [];
  readonly rng: Rng;
  constructor(seed: number) { this.rng = new Rng(seed); }

  private vert(p: V3, n: V3, c: RGB): number { this.p.push(...p); this.n.push(...n); this.k.push(lin(c[0]), lin(c[1]), lin(c[2])); return this.p.length / 3 - 1; }
  tone(c: RGB, v = 0.06): RGB { const k = 1 + this.rng.range(-v, v), h = this.rng.range(-v, v) * 0.4; return [c[0] * (k + h), c[1] * k, c[2] * (k - h)]; }

  /** A tapering tube through the points. The last radius may be 0. */
  limb(path: readonly V3[], r: readonly number[], sides: number, paint: Paint): this {
    let last: number[] = [];
    for (const [j, at] of path.entries()) {
      const d = unit(sub(path[Math.min(path.length - 1, j + 1)], path[Math.max(0, j - 1)])), [s, t] = frame(d), ring: number[] = [];
      for (let i = 0; i < sides; i++) {
        const a = i / sides * TAU + 0.5, n: V3 = add([s[0] * Math.cos(a), s[1] * Math.cos(a), s[2] * Math.cos(a)], t, Math.sin(a)), p = add(at, n, r[j]);
        ring.push(this.vert(p, n, paint(p, n)));
      }
      for (let i = 0; last.length && i < sides; i++) { const a = last[i], b = last[(i + 1) % sides], c = ring[i], e = ring[(i + 1) % sides]; this.i.push(a, b, e); if (r[j] > 0) this.i.push(a, e, c); }
      last = ring;
    }
    return this;
  }

  /** Evenly spread places on faces above `low`, best of a dozen each time. */
  spread(on: readonly { at: V3; n: V3; area: number }[], count: number, ok: (at: V3, n: V3) => boolean): { at: V3; n: V3 }[] {
    const from = on.filter((f) => ok(f.at, f.n)), out: { at: V3; n: V3 }[] = [], sum = from.reduce((s, f) => s + f.area, 0);
    for (let i = 0; i < count && from.length; i++) {
      let best = from[0], far = -1;
      for (let k = 0; k < 12; k++) { let r = this.rng.next() * sum, j = 0; while (j < from.length - 1 && (r -= from[j].area) > 0) j++; const d = Math.min(9, ...out.map((o) => len(sub(o.at, from[j].at)))); if (d > far) { far = d; best = from[j]; } }
      out.push(best);
    }
    return out;
  }

  /** The trunk goes on: its first ring is the rim of the kit's trunk, corner by corner, so there is no step and no seam. */
  stem(path: readonly V3[], r: readonly number[], paint: Paint): this {
    const n = RIM.length, turn = RIM.map((p) => Math.atan2(p[0] - FORK[0], p[2] - FORK[2])); let last: number[] = [];
    for (let j = 0; j <= path.length; j++) {
      const ring = turn.map((a, i) => { const d: V3 = [Math.sin(a), 0, Math.cos(a)], p = j ? add(path[j - 1], d, r[j - 1]) : RIM[i]; return this.vert(p, d, mix(RIM_BARK, paint(p, d), smooth((p[1] - 2.7) / 0.6))); });
      for (let i = 0; last.length && i < n; i++) { const k = (i + 1) % n; this.i.push(last[i], last[k], ring[k], last[i], ring[k], ring[i]); }
      last = ring;
    }
    return this;
  }
  /** Something round and small: a cherry, a berry. `look`: how much of it turns to the sky, and with that how much frost it gets. Only what is seen from near is `round`. */
  bead(at: V3, r: number, c: RGB, round = false, look = 1): this {
    const a0 = this.rng.next() * TAU, v = (d: V3, q: RGB): number => this.vert(add(at, d, r), unit([d[0], d[1] * look, d[2]]), q), n = round ? 5 : 4, rows = round ? [[0.9, 0.46], [0.9, -0.44]] as const : [[1.08, 0.02]] as const;
    let last = [v([0, 0.96, 0], lit(c, 0.34))];
    for (const [j, [k, y]] of rows.entries()) { const ring = Array.from({ length: n }, (_, i) => { const a = a0 + (i + j / 2) / n * TAU; return v([Math.sin(a) * k, y, Math.cos(a) * k], y > 0.1 ? lit(c, 0.1) : dim(c, y < -0.1 ? 0.35 : 0.12)); }); for (let i = 0; i < n; i++) { const o = (i + 1) % n; if (last.length === 1) this.i.push(last[0], ring[i], ring[o]); else this.i.push(last[i], ring[i], last[o], last[o], ring[i], ring[o]); } last = ring; }
    const low = v([0, -1, 0], dim(c, 0.7)); for (let i = 0; i < n; i++) this.i.push(low, last[(i + 1) % n], last[i]);
    return this;
  }
  /** A handful of blossom: twenty facets, or eight where it is small, and every corner from another pot of pink. */
  dab(at: V3, r: number, flat: number, paint: Paint, small = false): this {
    const g = small ? new THREE.OctahedronGeometry(1.12, 0) : new THREE.IcosahedronGeometry(1, 0), q = g.attributes.position, turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.rng.next() * 6, this.rng.next() * 6, this.rng.next() * 6)), v = new THREE.Vector3(), seen = new Map<string, readonly [V3, V3, RGB]>();
    const corner = Array.from({ length: q.count }, (_, i) => {
      const key = `${q.getX(i).toFixed(2)} ${q.getY(i).toFixed(2)} ${q.getZ(i).toFixed(2)}`; let hit = seen.get(key);
      if (!hit) { v.fromBufferAttribute(q, i).applyMatrix4(turn); const k = r * this.rng.range(0.9, 1.14), p: V3 = [at[0] + v.x * k, at[1] + v.y * k * flat, at[2] + v.z * k], n = unit([v.x, v.y / flat, v.z]); seen.set(key, hit = [p, n, paint(p, n)]); }
      return hit;
    });
    g.dispose();
    for (let i = 0; i < corner.length; i += 3) { const t = [corner[i], corner[i + 1], corner[i + 2]], u = unit(cross(sub(t[1][0], t[0][0]), sub(t[2][0], t[0][0]))); this.i.push(...t.map(([p, n, c]) => this.vert(p, unit(lerp3(n, u, 0.3)), c))); }
    return this;
  }

  /** One side of it, for materials that do not care which. */
  face(pts: readonly V3[], cs: readonly RGB[], n: V3): this { const v = pts.map((p, i) => this.vert(p, n, cs[i])); for (let i = 1; i + 1 < v.length; i++) this.i.push(v[0], v[i], v[i + 1]); return this; }

  /** A flower with its petals open, facing n: seen from there, and from behind only where the material does not care. */
  bloom(p: V3, n: V3, r: number, petals: number, c: RGB, heart: RGB, cup = 0.42, slim = 0.46): this {
    const [s, t] = frame(n, this.rng.next() * TAU), at = (a: number, k: number, h: number): V3 => add(add(add(p, n, h * r), s, Math.cos(a) * k * r), t, Math.sin(a) * k * r);
    for (let i = 0; i < petals; i++) { const a = i / petals * TAU, half = TAU / petals * slim, q = this.tone(c, 0.04); this.face([p, at(a - half, 0.66, cup * 0.5), at(a, 1, cup), at(a + half, 0.66, cup * 0.5)], [heart, q, lit(q, 0.06), dim(q, 0.08)], unit(add(n, unit(sub(at(a, 1, 0), p)), -0.3))); }
    return this;
  }
  /** Five points and a notch between each two of them: everybody has pressed one of these in a book. */
  maple(p: V3, n: V3, r: number, c: RGB): this {
    const [s, t] = frame(n, this.rng.next() * TAU), rim = MAPLE.map(([a, k]): V3 => add(add(add(p, s, Math.cos(a) * k * r), t, Math.sin(a) * k * r), n, -0.1 * r * k * k)), q = this.tone(c, 0.06);
    return this.face([p, ...rim, rim[0]], [lit(q, 0.2), ...MAPLE.map(([, k]) => (k > 0.55 ? lit(q, 0.08) : dim(q, 0.12))), lit(q, 0.08)], n);
  }
  done(): Leafage { return { P: new Float32Array(this.p), N: new Float32Array(this.n), K: new Float32Array(this.k), I: new Uint32Array(this.i) }; }
}

// ------------------------------------------------------------------ crowns
/** Where the trunk of the kit ends, and its two stumps of branches. */
const FORK: V3 = [0.02, 2.62, 0.05], STUMPS: readonly V3[] = [[0.93, 2.63, 0.34], [-0.78, 2.68, -0.29]];
/** The trunk's own last seven corners, read off the kit, and the bark it wears there. */
export const RIM: readonly V3[] = [[-0.07, 2.676, 0.282], [0.146, 2.686, 0.266], [0.267, 2.706, 0.087], [0.202, 2.722, -0.12], [0, 2.721, -0.198], [-0.187, 2.704, -0.09], [-0.218, 2.685, 0.124]], RIM_BARK = rgb('#69503B');
export const BARK = rgb('#866A4E'), BARK_RED = rgb('#6E4F44'), BARK_PALE = rgb('#9A8A78');
/** The lightest paint a blossom may wear. On the screen that is no brighter than the frost: an animal with a white coat has to win. */
const WHITE = rgb('#CAB7B2');

// No rime in the paint: hoar frost is the business of paint.ts, which knows about roofs, the hour and the sun.
export const bark = (c: RGB): Paint => (p, n) => dim(n[1] > 0 ? lit(c, 0.16 * n[1]) : dim(c, -0.55 * n[1]), 0.18 * (0.5 + 0.5 * mottle(p, 2)));
export const around = (a: number, up: number): V3 => unit([Math.sin(a), up, Math.cos(a)]);

/** Limbs that fork and fork again. Calls back with every joint and every end, so that something can grow there. */
export function branches(g: Grower, from: V3, dir: V3, l: number, r: number, depth: number, paint: Paint, grow: (p: V3, d: V3, depth: number) => void, wide = 0.75, lift = 0.16, deep = depth): void {
  const rng = g.rng, a = add(from, dir, l * 0.52), d = unit(add(dir, [rng.range(-0.22, 0.22), rng.range(0, 0.22) + lift, rng.range(-0.22, 0.22)])), b = add(a, d, l * 0.48), thin = 0.62;
  g.limb(depth ? [from, a, b] : [from, b], depth ? [r, r * 0.8, r * thin] : [r, 0], clamp(depth + 2, 3, 5), paint);
  grow(b, d, depth);
  if (!depth) return;
  // One goes on, one turns off at the end, one leaves halfway: that is most of what there is to know about trees.
  const [s, q] = frame(d, rng.next() * TAU);
  for (const [at, k, m] of [[b, 0.62, 0.84], [b, -0.72, 0.72], [lerp3(a, b, rng.range(0, 0.5)), rng.chance(0.5) ? 1 : -1, 0.6]] as const) {
    if (m < 0.7 && depth === 1 && depth < deep) continue;
    const side = m < 0.7 ? q : s;
    branches(g, at, unit(add(add(d, side, k * wide), [0, 1, 0], lift)), l * m * rng.range(0.85, 1.05), r * thin * (m < 0.7 ? 0.8 : 1), depth - 1, paint, grow, wide, lift, deep);
  }
}

export const GREEN = { summer: ramp('#293D22', '#466331', '#76934A'), spring: ramp('#5E8038', '#8FB04C', '#C0D274') } as const;
/** Pink in the shade, or a white tree against the light is a grey one. */
export const CHERRY = ramp('#CB7395', '#EDA5BA', '#F7D0D8'), APPLE: Ramp = { dark: rgb('#CB8799'), mid: rgb('#D2B0B4'), light: WHITE };

/** Limbs all around a trunk, storey by storey: how high, how long, how many, from which side on. */
function storeys(g: Grower, paint: Paint, grow: (p: V3, d: V3) => void, rows: readonly (readonly [y: number, l: number, n: number, a0: number])[], up: number, depth: number, wide: number, lift: number): void {
  for (const [y, l, n, a0] of rows) for (let i = 0; i < n; i++) branches(g, [0, y, 0.02], around(a0 + i * TAU / n + g.rng.range(-0.18, 0.18), up), l * g.rng.range(0.9, 1.08), 0.045 + l * 0.05, depth, paint, grow, wide, lift);
}

/** Somewhere on a bough: where, which way it grows there, and how thick it is. */
interface Bud { p: V3; d: V3; r: number }
/** An old tree forks. Four boughs, each of them nearly as thick as what it comes from, go out at least as much as they go up; one of them is in a hurry. Every bough hands out its joints, the thick one first. */
function fork(g: Grower, turn: number, paint: Paint, sides: number): Bud[][] {
  const rng = g.rng;
  g.stem([[0.02, 2.9, 0.03], [0.02, 3.02, 0.03]], [0.16, 0.01], paint);
  return [0.35, 2.05, 3.5, 5.3].map((a0, i) => {
    const a = a0 + turn + rng.range(-0.16, 0.16), hurry = i === 1, r = [0.172, 0.142, 0.108, 0.07], path: V3[] = [[0.02 + Math.sin(a) * 0.07, 2.66, 0.05 + Math.cos(a) * 0.07]];
    for (const [out, up] of hurry ? [[0.14, 0.5], [0.24, 0.5], [0.34, 0.42]] as const : [[0.3, 0.4], [0.5, 0.27], [0.5, 0.36]] as const) { const last = path[path.length - 1], k = rng.range(0.9, 1.1), w = rng.range(-0.13, 0.13); path.push([last[0] + Math.sin(a) * out * k + Math.cos(a) * w, last[1] + up * rng.range(0.85, 1.15), last[2] + Math.cos(a) * out * k - Math.sin(a) * w]); }
    g.limb(path, r, sides, paint);
    return [1, 2, 3].map((j) => ({ p: path[j], d: unit(sub(path[j], path[j - 1])), r: r[j] }));
  });
}
/** Away from the trunk, a little to one side. */
const aside = ({ p, d }: Bud, k: number, up: number): V3 => { const a = Math.atan2(p[0], p[2]); return unit([d[0] * 0.4 + Math.sin(a) * 0.5 + Math.cos(a) * k, up, d[2] * 0.4 + Math.cos(a) * 0.5 - Math.sin(a) * k]); };

/** A winter tree: nothing but what was always under the leaves. As wide as in summer, and a bird's nest could not hide in it. */
function bare(seed: number): Leafage {
  const g = new Grower(seed), rng = g.rng, paint = bark(BARK), none = (): void => undefined;
  for (const [i, [low, mid, end]] of fork(g, seed * 0.31, paint, 5).entries()) {
    const s = i % 2 ? 1 : -1;
    branches(g, end.p, end.d, 0.7, 0.068, 2, paint, none, 0.95, 0.06); branches(g, mid.p, aside(mid, s * 0.9, 0.5), 0.66, 0.062, 2, paint, none, 0.95, 0.06);
    branches(g, low.p, aside(low, -s * 0.8, 1), rng.range(0.55, 0.75), 0.05, 1, paint, none, 0.9, 0.1);
  }
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.4, s[2]]), 0.74, 0.078, 2, paint, none, 0.95, 0.06);
  return g.done();
}

/** The rowan keeps its berries until the birds come for them. So far the birds have been busy hiding. */
function rowan(): Leafage {
  const g = new Grower(71), rng = g.rng, paint = bark(BARK_PALE), red = rgb('#C3221C'), deep = rgb('#A3191C'), ends: V3[] = [], grow = (p: V3): void => { ends.push(p); };
  g.stem([[0, 3, 0.04], [-0.02, 3.6, 0.03], [0.03, 4.4, 0], [0.01, 5, 0.02]], [0.185, 0.14, 0.08, 0.02], paint);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.3, s[2]]), 0.85, 0.084, 1, paint, grow, 0.85, 0.1);
  storeys(g, paint, grow, [[2.74, 1.25, 4, 0.3], [3.35, 1.15, 5, 0.9], [4.05, 0.85, 4, 0.2], [4.6, 0.5, 3, 0.7]], 0.42, 1, 0.85, 0.1);
  for (const p of ends) {
    if (rng.chance(0.28)) continue;
    // They hang in bunches as big as a hen's head: round on top, ragged below.
    const r = rng.range(0.1, 0.14), c = rng.chance(0.7) ? red : deep, turn = rng.next() * TAU;
    for (let i = 0; i < 6; i++) { const a = turn + i * 2.4, k = i ? r * 0.9 : 0; g.bead([p[0] + Math.sin(a) * k, p[1] - 0.07 - (i % 3) * 0.055, p[2] + Math.cos(a) * k], rng.range(0.056, 0.07), g.tone(c, 0.08), false, 0.25); }
  }
  return g.done();
}

/** Apple and cherry: the same old wood, and blossom by the handful along every bough, with daylight in between. A cherry is pink all over, an apple has its first leaves out (`green`). */
function blossom(seed: number, r: Ramp, flower: RGB, heart: RGB, green: boolean): Leafage {
  const g = new Grower(seed), rng = g.rng, paint = bark(BARK_RED);
  const skin: Paint = (p, n) => on(r, clamp(0.5 + 0.42 * n[1] + 0.06 * (p[1] - 3.6) + rng.range(-0.2, 0.2), 0.04, 1));
  const handful = (at: V3, w: number, small = false): void => {
    g.dab(at, w, 0.78, skin, small);
    const on = (low: number, high: number, k: number): [V3, V3] => { const b = rng.next() * TAU, n = unit([Math.sin(b), rng.range(low, high), Math.cos(b)]); return [add(at, [n[0] * w, n[1] * w * 0.78, n[2] * w], k), n]; };
    // Single flowers on top, as big as a saucer: that is what makes it a blossom and not a cauliflower.
    if (!small) g.bloom(...on(-0.1, 0.9, 0.93), rng.range(0.15, 0.2), 5, flower, heart, 0.3);
    for (let i = 0; green && i < 2; i++) { const [p, n] = on(-0.7, 0.7, 0.9); g.face(blade(p, n, rng, 0.18), [GREEN.spring.dark, GREEN.spring.mid, GREEN.spring.light, GREEN.spring.mid].map((c) => g.tone(c)), unit(add(n, [0, 0.5, 0]))); }
  };
  /** What hangs around the end of a bough. */
  const cloud = (p: V3, a: number, k: number, full: boolean): void => {
    const c = Math.cos(a), q = Math.sin(a), side = rng.chance(0.5) ? 1 : -1, at = (out: number, up: number, turn: number): V3 => [p[0] + (q * out + c * turn) * k, p[1] + up * k, p[2] + (c * out - q * turn) * k];
    handful(at(0, 0.15, 0), k); handful(at(0.5, 0.05, side * 0.85), k * 0.76); if (full) handful(at(-0.25, 0.5, -side * 0.85), k * 0.78); handful(at(0.62, 0.35, -side * 0.7), k * 0.52, true); if (full) handful(at(-0.9, 0.25, side * 0.45), k * 0.5, true);
  };
  for (const [i, [, mid, end]] of fork(g, seed * 0.31, paint, 4).entries()) {
    const s = i % 2 ? 1 : -1, d = aside(mid, s * 1.25, 1.15), tip = add(add(mid.p, d, 0.74), [0, 0.06, 0]), ends = add(end.p, end.d, 0.22);
    g.limb([mid.p, add(mid.p, d, 0.38), tip], [0.066, 0.05, 0.02], 3, paint); g.limb([end.p, ends], [0.07, 0], 4, paint);
    cloud(ends, Math.atan2(end.p[0], end.p[2]), rng.range(0.54, 0.6), true); cloud(tip, Math.atan2(tip[0], tip[2]), rng.range(0.48, 0.54), false);
  }
  g.dab([0.05, 3.9, 0], 0.62, 0.7, skin, true);
  for (const s of STUMPS) { const a = Math.atan2(s[0], s[2]), tip: V3 = [s[0] * 1.62, 3.12, s[2] * 1.62]; g.limb([s, [s[0] * 1.3, 2.82, s[2] * 1.3], tip], [0.08, 0.06, 0.02], 4, paint); cloud(tip, a, rng.range(0.45, 0.5), false); }
  return g.done();
}
/** A small leaf that sticks out of a skin. */
const blade = (p: V3, n: V3, rng: Rng, long = 0.26): V3[] => { const [s, t] = frame(n, rng.next() * TAU), l = long * rng.range(0.8, 1.2), up = add(p, n, 0.02); return [up, add(add(up, s, l * 0.5), t, -l * 0.26), add(add(up, s, l), n, l * 0.35), add(add(up, s, l * 0.5), t, l * 0.26)]; };

/** The magnolia is in a hurry: cups as big as a goose's head, upright on every twig, and not a leaf yet. */
function magnolia(): Leafage {
  const g = new Grower(913), rng = g.rng, low = bark(BARK), high = bark(BARK_PALE), paint: Paint = (p, n) => mix(low(p, n), high(p, n), smooth((p[1] - 2.6) / 1.2)), ends: [V3, V3][] = [], grow = (p: V3, d: V3): void => { ends.push([p, d]); };
  g.stem([[0, 3, 0.04], [-0.02, 3.55, 0.03], [0.04, 4.3, 0], [0.02, 4.85, 0.02]], [0.19, 0.14, 0.08, 0.025], paint);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.42, s[2]]), 0.85, 0.08, 1, paint, grow, 0.85, 0.3);
  storeys(g, paint, grow, [[2.76, 1.3, 4, 0.35], [3.35, 1.15, 5, 0.85], [3.95, 0.85, 4, 0.3]], 0.6, 1, 0.85, 0.3);
  ends.push([[0.02, 4.85, 0.02], [0, 1, 0]]);
  for (const [p, d] of ends) if (rng.chance(0.86)) goblet(g, p, unit(add(d, [rng.range(-0.15, 0.15), 1.7, rng.range(-0.15, 0.15)])), rng.range(0.3, 0.42), rng.range(0.9, 1.25));
  // What has come down already lies flat, so nobody lies under it.
  fallen(g, 12, 2.1, (p) => g.face(blade(p, [0, 1, 0], rng).map((q): V3 => [q[0], 0.03, q[2]]), [rgb('#D98CAB'), rgb('#E9C6CF'), WHITE, rgb('#E9C6CF')], [0, 1, 0]));
  return g.done();
}
/** Six petals that stand, three outside and three a little taller inside. Dark at the foot, nearly white at the lip. */
function goblet(g: Grower, p: V3, up: V3, h: number, open: number): void {
  const [s, t] = frame(up, g.rng.next() * TAU), R = h * 0.36, foot = g.tone(rgb('#B44A7E'), 0.05), belly = g.tone(rgb('#DE95B2'), 0.05), lip = mix(WHITE, belly, 0.18), at = (d: V3, k: number, y: number): V3 => add(add(p, d, k), up, y);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6, inner = i % 2, d = add([s[0] * Math.cos(a), s[1] * Math.cos(a), s[2] * Math.cos(a)], t, Math.sin(a)), e = cross(up, d), k = inner ? 0.84 : 1;
    const b = at(d, R * 0.12, 0), m = at(d, R * 1.1 * k, h * 0.42), tip = at(d, R * (inner ? 0.42 : 0.86) * open, h * (inner ? 1.08 : 0.96)), side = (q: number): V3 => add(at(d, R * 0.86 * k, h * 0.5), e, q * R * 0.78);
    g.face([m, b, side(1), tip], [belly, foot, mix(belly, lip, 0.45), lip], unit(add(add(d, e, 0.45), up, 0.2))); g.face([m, tip, side(-1), b], [belly, lip, mix(belly, lip, 0.45), foot], unit(add(add(d, e, -0.45), up, 0.2)));
  }
  g.face(Array.from({ length: 5 }, (_, i) => at(add([s[0] * Math.cos(i * TAU / 5), s[1] * Math.cos(i * TAU / 5), s[2] * Math.cos(i * TAU / 5)], t, Math.sin(i * TAU / 5)), R * 0.72, h * 0.6)), [0, 1, 2, 3, 4].map(() => belly), up);
}
function fallen(g: Grower, n: number, r: number, drop: (p: V3) => void): void { for (let i = 0; i < n; i++) { const a = g.rng.next() * TAU, k = 0.5 + Math.sqrt(g.rng.next()) * r; drop([Math.sin(a) * k, 0.03, Math.cos(a) * k]); } }

/** Where the faces of a crown are, for whatever is to hang on it. */
function skinOf({ P, I }: Leafage): { at: V3; n: V3; area: number }[] {
  const p = (i: number): V3 => [P[I[i] * 3], P[I[i] * 3 + 1], P[I[i] * 3 + 2]];
  return Array.from({ length: I.length / 3 }, (_, f) => { const a = p(f * 3), b = p(f * 3 + 1), c = p(f * 3 + 2), n = cross(sub(b, a), sub(c, a)); return { at: lerp3(lerp3(a, b, 0.5), c, 1 / 3), n: unit(n), area: len(n) }; });
}
/** Cherries, by twos and threes on long stalks, all around the crown where one can see them from below. */
function cherries(old: Leafage): Leafage {
  const g = new Grower(505), rng = g.rng, red = rgb('#C81E22'), dark = rgb('#9C1420'), stalk: Paint = () => rgb('#8FA650'), out = (p: V3): number => Math.hypot(p[0], p[2]);
  for (const f of g.spread(skinOf(old), 58, (p, n) => p[1] > 2.52 && n[1] < 0.75 && out(p) > 0.8)) {
    const from = add(f.at, f.n, 0.05), turn = rng.next() * TAU;
    for (let i = 0, n = rng.chance(0.6) ? 3 : 2; i < n; i++) { const a = turn + i * TAU / n, p: V3 = [from[0] + Math.sin(a) * 0.095 + f.n[0] * 0.06, from[1] - rng.range(0.15, 0.24), from[2] + Math.cos(a) * 0.095 + f.n[2] * 0.06]; g.limb([p, from], [0.014, 0], 3, stalk); g.bead(p, rng.range(0.078, 0.092), g.tone(rng.chance(0.75) ? red : dark), true); }
  }
  return g.done();
}
/** Under the big one lies what has let go. */
function mapleLeaves(seed: number, n: number, colours: readonly RGB[]): Leafage { const g = new Grower(seed); fallen(g, n, 2.5, (p) => g.maple([p[0], 0.045, p[2]], [0, 1, 0], g.rng.range(0.15, 0.24), g.rng.pick(colours))); return g.done(); }
const join = (a: Leafage, b: Leafage): Leafage => {
  const put = (x: Float32Array, y: Float32Array): Float32Array => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o; }, I = new Uint32Array(a.I.length + b.I.length);
  I.set(a.I); b.I.forEach((i, k) => { I[a.I.length + k] = i + a.P.length / 3; }); return { P: put(a.P, b.P), N: put(a.N, b.N), K: put(a.K, b.K), I };
};

// ------------------------------------------------------------------ the kit's own green in other colours
/** What the kits call leaf_dark, leaf and leaf_light: how bright, to the eye. */
const DARKEST = 0.335, MIDDLE = 0.465, LIGHTEST = 0.59;
export interface Coat { leaf: Ramp; petal?: (r: number, g: number, b: number) => RGB | null; /** two colours in blotches instead of one */ also?: Ramp;
  /** Not only what is green, but everything that is no redder than this (red to green): needles, ripe wheat, a maple in October. */ all?: number;
  /** Or says for itself what is a leaf. */ leafy?: (r: number, g: number, b: number) => boolean }

/** Repaints what is green and leaves alone what is not. All of the light, the shade and the brushwork in the old paint stays. */
export function recolour(P: ArrayLike<number>, N: ArrayLike<number>, K: ArrayLike<number>, coat: Coat): Float32Array {
  const out = new Float32Array(K.length);
  for (let i = 0; i < K.length; i += 3) {
    // Gamma 2 is close enough to sRGB for telling a leaf from a plank, and a square root is cheap.
    const r = Math.sqrt(K[i]), g = Math.sqrt(K[i + 1]), b = Math.sqrt(K[i + 2]), v = r * 0.3 + g * 0.55 + b * 0.15;
    const green = coat.leafy ? +coat.leafy(r, g, b) : coat.all !== undefined ? +(r < g * coat.all) : smooth((g - r + 0.035) / 0.05) * smooth((g - b - 0.02) / 0.05) * smooth((r - b + 0.03) / 0.05);
    let c: RGB = [r, g, b];
    if (green > 0) {
      const k = v < DARKEST ? 0 : v < MIDDLE ? (v - DARKEST) / (MIDDLE - DARKEST) * 0.5 : Math.min(1, 0.5 + (v - MIDDLE) / (LIGHTEST - MIDDLE) * 0.5), low = Math.min(1, v / DARKEST);
      let t = on(coat.leaf, k); if (coat.also) t = mix(t, on(coat.also, k), smooth(0.5 + mottle([P[i], P[i + 1], P[i + 2]], 0.9) * 1.6));
      c = mix(c, [t[0] * low, t[1] * low, t[2] * low], green);
    }
    const q = coat.petal?.(r, g, b); if (q) c = q;
    out[i] = c[0] * c[0]; out[i + 1] = c[1] * c[1]; out[i + 2] = c[2] * c[2];
  }
  return out;
}

// season colours: here. Whatever stands in the static chunks is repainted from this table; a general tint in the shader would come on top of it.
// A bush stays green all year: a brown or a grey one with a round back has been photographed as a sheep.
export const BUSH: Record<Season, Coat> = {
  summer: { leaf: ramp('#2F4526', '#4F6B36', '#7D9649') }, autumn: { leaf: ramp('#54591F', '#87882F', '#BDB14A'), also: ramp('#6A6320', '#A39034', '#D0B44E') },
  winter: { leaf: ramp('#2C3A27', '#455736', '#64754A') }, spring: { leaf: ramp('#5A7638', '#8AA24C', '#B9C770') },
};
export const WEED: Record<Season, Coat> = { ...BUSH, autumn: { leaf: ramp('#6A6230', '#A08F45', '#C9B265') }, winter: { leaf: ramp('#5C5B40', '#858262', '#ABA88C') } };
const yellow = (r: number, g: number, b: number): boolean => r > 0.62 && g > 0.36 && r > g * 1.08 && g > b * 1.35;
/** Discs: brown, and darker than any petal. */
export const COATS: Partial<Record<PartName, Record<Season, Coat>>> = {
  bush: BUSH, hedge: { ...BUSH, autumn: { leaf: ramp('#4F5527', '#7E7F38', '#A89F4E') }, winter: { leaf: ramp('#3A472D', '#5A6A40', '#7F8E5C') } },
  // In spring they are still in bud, in winter nobody has cut them down. As high and as thick as ever: this row hides people.
  sunflowers: {
    summer: { leaf: ramp('#33492A', '#546F38', '#84994C') }, autumn: { leaf: ramp('#5D6229', '#8C8A3A', '#B7A851'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.95, g * 0.86, b * 0.7] : null) },
    winter: { leaf: ramp('#4A452B', '#776A40', '#A08E5A'), also: ramp('#5A442B', '#85663E', '#A98A58'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.5, g * 0.44, b * 0.62] : null) }, spring: { leaf: ramp('#58753A', '#869F4B', '#B4C46E'), petal: (r, g, b) => (yellow(r, g, b) ? [g * 1.02, g * 1.08, b * 1.2] : null) },
  },
  pumpkin: {
    summer: { leaf: BUSH.summer.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.62, r * 0.68, b * 0.9 + 0.06] : null) }, autumn: BUSH.autumn,
    winter: { leaf: WEED.winter.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.82, g * 0.84, b] : null) }, spring: { leaf: BUSH.spring.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.76, r * 0.82, b + 0.14] : null) },
  },
  carrotBed: { summer: { leaf: ramp('#34502A', '#56773A', '#869F4E') }, autumn: { leaf: ramp('#55652A', '#86933F', '#B0B057') }, winter: { leaf: ramp('#46553A', '#6D7C58', '#98A384') }, spring: BUSH.spring },
  corn: {
    summer: { leaf: ramp('#344D29', '#587639', '#90A855') }, autumn: { leaf: ramp('#6E6230', '#A68E45', '#D0B566') },
    winter: { leaf: ramp('#6F6146', '#9A8864', '#BDAE8C'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.84, g * 0.86, b * 1.25] : null) }, spring: { leaf: ramp('#5C7A3B', '#8CA750', '#BBCA76') },
  },
};
/** Stalls sell what they sell, whatever the month. Paint stays paint, and it is always May under glass. */
const PRODUCE = new Set<PartName>(['stallRed', 'stallBlue', 'tree', 'stone', 'pump', 'beehive', 'milkCans', 'greenhouse', 'rowboat']);

const coats = new WeakMap<Part, Partial<Record<Season, Float32Array | null>>>();
/** The colours of a part in a season, or null if nothing on it grows. */
export function coatOf(name: PartName, part: Part, s: Season): Float32Array | null {
  let all = coats.get(part); if (!all) coats.set(part, all = {});
  const hit = all[s]; if (hit !== undefined) return hit;
  const a = part.geo.attributes, K = a.color.array; let green = 0;
  if (!PRODUCE.has(name)) for (let i = 0; i < K.length; i += 3) if (K[i + 1] > K[i] && K[i + 1] > K[i + 2] * 1.25) green++;
  return all[s] = green > 8 || (part.real && COATS[name]) ? recolour(a.position.array, a.normal.array, K, (COATS[name] ?? WEED)[s]) : null;
}

// ------------------------------------------------------------------ small things that grow
const MEADOW: Record<Season, Coat> = {
  summer: { leaf: ramp('#35502A', '#587538', '#8BA34E') }, autumn: { leaf: ramp('#77683A', '#B29A52', '#DEC680') },
  winter: { leaf: ramp('#62664A', '#8D8F70', '#ADB09A') }, spring: { leaf: ramp('#5E7C3A', '#8DA84E', '#C0CE7A') },
};
/** season colours: here. By the name of the instanced part. */
export const GROWS: Record<'grassTuft' | 'flower' | 'lupine' | 'reed' | 'lilypad', Record<Season, Coat>> = {
  grassTuft: MEADOW, lupine: MEADOW, flower: { ...MEADOW, winter: { leaf: MEADOW.winter.leaf } },
  reed: { summer: { leaf: ramp('#33502F', '#54753F', '#88A258') }, autumn: { leaf: ramp('#77703A', '#A99C4F', '#D2C27A') }, winter: { leaf: ramp('#75684A', '#A5946C', '#CBBB96') }, spring: { leaf: ramp('#58793C', '#88A652', '#BACB7C') } },
  lilypad: { summer: { leaf: ramp('#2F5535', '#4F7C48', '#84A660') }, autumn: { leaf: ramp('#6B682F', '#9A8E40', '#C2AE5C') }, winter: { leaf: ramp('#3F3A2C', '#5C5440', '#736A54') }, spring: { leaf: ramp('#56853E', '#87B252', '#B8D47A') } },
};
/** One carved thing as the kit would hand it over. */
export const asGeometry = (l: Leafage): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', l.P], ['normal', l.N], ['color', l.K]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(l.I, 1)); return g; };

// What follows is grown where it stands, straight into one geometry a season. None of it reaches higher than a hen's back.
const LILY = { white: [WHITE, rgb('#C9BBA6')], pink: [rgb('#D993AB'), rgb('#DDB2BD')] } as const;
/** A water lily: it lies on the water like a saucer. Whoever swims behind it is seen. */
export function lily(g: Grower, x: number, y: number, z: number, s: number, pink: boolean): void {
  const [out, inn] = LILY[pink ? 'pink' : 'white'], n = unit([g.rng.range(-0.08, 0.08), 1, g.rng.range(-0.08, 0.08)]), gold = rgb('#E3AE34');
  for (const [r, petals, cup, h, c] of [[0.25, 8, 0.1, 0.012, dim(out, 0.06)], [0.2, 7, 0.34, 0.016, out], [0.125, 6, 0.8, 0.02, inn]] as const) g.bloom(add([x, y, z], n, h), n, r * s, petals, c, mix(c, rgb('#D58AA4'), 0.3), cup, 0.4);
  g.bead([x, y + 0.05 * s, z], 0.042 * s, gold);
}

const KALE = [[rgb('#54816F'), rgb('#7FA68F'), rgb('#A6BD9F')], [rgb('#67507A'), rgb('#8F6F98'), rgb('#7C9C7C')]] as const;
/** A head of winter cabbage, wide open: big leaves low on the outside, smaller ones upright in the middle. Nothing that sleeps looks like that. */
export function cabbage(g: Grower, x: number, y: number, z: number, s: number, purple: boolean): void {
  const rng = g.rng, [body, rim, vein] = KALE[purple ? 1 : 0], turn = rng.next() * TAU;
  for (const [n, r, h, w, k] of [[6, 0.25, 0.1, 0.2, 0], [5, 0.19, 0.19, 0.15, 0.4], [3, 0.09, 0.24, 0.09, 1]] as const) for (let i = 0; i < n; i++) {
    const a = turn + k + (i + rng.range(-0.12, 0.12)) * TAU / n, c = Math.sin(a), q = Math.cos(a), far = r * rng.range(0.9, 1.1), high = h * rng.range(0.88, 1.1), t = g.tone(body, 0.07);
    const at = (d: number, up: number, side: number): V3 => [x + (c * d + q * side) * s, y + up * s, z + (q * d - c * side) * s];
    g.face([at(0.015, 0.05, 0), at(far * 0.58, 0.045 + high * 0.42, w * 0.5), at(far, high, w * 0.34), at(far * 1.06, high * 0.86, 0), at(far, high, -w * 0.34), at(far * 0.58, 0.045 + high * 0.42, -w * 0.5)], [vein, t, rim, mix(rim, vein, 0.5), rim, dim(t, 0.12)], unit([-c * (0.3 + k * 0.5), 1, -q * (0.3 + k * 0.5)]));
  }
}
/** A metre of earth heaped up along x, for things to stand in a row on. */
export function ridge(g: Grower, x: number, y: number, z: number): void {
  const soil = rgb('#7A5638');
  for (const [v0, h0, v1, h1, n] of [[-0.3, 0, -0.13, 0.055, -0.4], [-0.13, 0.055, 0.13, 0.055, 0], [0.13, 0.055, 0.3, 0, 0.4]] as const) g.face([[x - 0.52, y + h0, z + v0], [x + 0.52, y + h0, z + v0], [x + 0.52, y + h1, z + v1], [x - 0.52, y + h1, z + v1]], [0.22, 0.1, 0.22, 0.1].map((k) => dim(soil, k)), unit([0, 1, n]));
}

const TULIP = { red: rgb('#CF2F28'), yellow: rgb('#EDBE34'), pink: rgb('#E77F9F') } as const, GREYGREEN = rgb('#6F9660'), STALK = rgb('#94A84E');
/** What a drift is made of. */
export type Flower = keyof typeof TULIP | 'daffodil' | 'daisy' | 'aster';
/** One flower on its stalk. Ankle-high, whatever it is. */
export function flower(g: Grower, x: number, z: number, kind: Flower, s: number): void {
  const rng = g.rng, tall = { daffodil: 0.25, daisy: 0.2, aster: 0.225, red: 0.21, yellow: 0.21, pink: 0.21 }[kind] * s * rng.range(0.85, 1.15), a0 = rng.next() * TAU, top: V3 = [x + rng.range(-0.03, 0.03), tall, z + rng.range(-0.03, 0.03)];
  const side = (a: number, k: number, h: number, o: V3 = [x, 0, z]): V3 => [o[0] + Math.sin(a) * k, o[1] + h, o[2] + Math.cos(a) * k], up: V3 = [0, 1, 0];
  g.face([side(a0, 0.011, 0), side(a0, -0.011, 0), top], [dim(STALK, 0.25), dim(STALK, 0.25), STALK], up);
  if (kind === 'daisy' || kind === 'aster') {
    const n = unit([rng.range(-0.9, 0.9), 1, rng.range(-0.9, 0.9)]), [u, v] = frame(n, a0), r = (kind === 'daisy' ? 0.078 : 0.06) * s, c = g.tone(kind === 'daisy' ? rgb('#F0B92C') : rgb('#8B6CB4'), 0.07), at = (a: number, k: number, h: number): V3 => add(add(add(top, u, Math.cos(a) * k), v, Math.sin(a) * k), n, h);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.face([top, at(a - 0.28, r, 0.012), at(a + 0.28, r, 0.012)], [dim(c, 0.3), c, lit(c, 0.12)], n); }
    const eye = kind === 'daisy' ? rgb('#7A4520') : rgb('#E8B437'); g.face([0, 1, 2, 3].map((i) => at(i / 4 * TAU, r * 0.34, 0.016)), [eye, eye, eye, lit(eye, 0.2)], n);
    return;
  }
  const tulip = kind !== 'daffodil';
  for (const k of [0, 1]) { const a = a0 + 0.8 + k * (Math.PI + rng.range(-0.5, 0.5)), w = tulip ? 0.03 : 0.012, h = tall * (tulip ? 0.72 : 0.95), m = side(a, tulip ? 0.05 : 0.03, h * 0.5); g.face([side(a, 0.008, 0), side(a + 1.57, w, 0, m), side(a, tulip ? 0.11 : 0.07, h), side(a + 1.57, -w, 0, m)].slice(0, 4), [dim(GREYGREEN, 0.3), GREYGREEN, lit(GREYGREEN, 0.15), dim(GREYGREEN, 0.1)], unit([Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4])); }
  if (tulip) {
    const c = g.tone(TULIP[kind], 0.06), R = 0.052 * s, H = 0.125 * s;
    for (let i = 0; i < 4; i++) { const a = a0 + i * TAU / 4; g.face([side(a, 0.006, 0, top), side(a + 0.72, R, H * 0.42, top), side(a, R * 0.8, H, top), side(a - 0.72, R, H * 0.42, top)], [dim(c, 0.3), dim(c, 0.08), lit(c, 0.22), c], unit([Math.sin(a), 0.9, Math.cos(a)])); }
    return;
  }
  const n = unit([Math.sin(a0) * 0.9, 0.6, Math.cos(a0) * 0.9]), [u, v] = frame(n, a0), gold = rgb('#E99B1E'), rim = (i: number): V3 => add(add(add(top, n, 0.062 * s), u, Math.cos(i * TAU / 5) * 0.034 * s), v, Math.sin(i * TAU / 5) * 0.034 * s);
  g.bloom(top, n, 0.088 * s, 5, rgb('#EFD764'), rgb('#DDB840'), 0.06); for (let i = 0; i < 5; i++) g.face([top, rim(i), rim(i + 1)], [dim(gold, 0.3), gold, lit(gold, 0.2)], unit(add(n, up, 0.5)));
}

// ------------------------------------------------------------------ which tree is what
type CrownName = 'green' | 'cherries' | 'orange' | 'rust' | 'yellow' | 'sugar' | 'bare' | 'bare2' | 'rowan' | 'apple' | 'apple2' | 'cherry' | 'cherry2' | 'magnolia';
/** The tree by the gate is a different one every time. So far nobody has asked. */
const STAR: Record<Season, CrownName> = { summer: 'cherries', autumn: 'sugar', winter: 'rowan', spring: 'magnolia' };
const WOOD: Record<Season, readonly CrownName[]> = { summer: ['green'], autumn: ['orange', 'rust', 'yellow', 'orange'], winter: ['bare', 'bare2'], spring: ['cherry', 'apple', 'cherry2', 'apple2'] };
/** Fruit on the kit's tree: green while it is small, red when it is time. */
const unripe: Coat['petal'] = (r, g, b) => (r > g * 1.5 ? [r * 0.78, r * 0.8, b * 1.3] : null);
/** Nobody has ever picked an apple from a maple. */
const fruitless = (r: Ramp): Coat['petal'] => (R, G) => (R > G * 1.5 ? on(r, clamp(R * 0.5, 0, 1)) : null);
const maple = (leaf: Ramp, also: Ramp): Coat => ({ leaf, also, petal: fruitless(leaf) });
export const TREE: Partial<Record<CrownName, Coat>> = {
  green: { leaf: GREEN.summer, petal: unripe }, cherries: { leaf: GREEN.summer, petal: fruitless(GREEN.summer) }, orange: maple(ramp('#A04A1E', '#E07E2C', '#F7B354'), ramp('#A95A1F', '#EA9C35', '#F9CB63')),
  rust: maple(ramp('#7C3020', '#BA512A', '#E08441'), ramp('#8C401E', '#CE6E2F', '#EA9E50')), yellow: maple(ramp('#C98A22', '#F5B934', '#FFE27C'), ramp('#B98E2C', '#EBC247', '#FBE78C')), sugar: maple(ramp('#C88418', '#F4B52A', '#FFDC68'), ramp('#C8741C', '#EFA02A', '#FCC850')),
};

/** The tree of the kit, taken apart: what stays all year, and the crowns that do not. */
export class Trees {
  /** Trunk and boughs, as the kit has them. */
  readonly trunk: Part;
  /** The crown that has always been there: the shade on the ground is baked with it. */
  readonly old: Leafage;
  private readonly crowns = new Map<CrownName, Leafage>();

  constructor(tree: Part) {
    const a = tree.geo.attributes, P = a.position.array as Float32Array, N = a.normal.array as Float32Array, K = a.color.array as Float32Array, I = tree.geo.index!.array;
    const wood: number[] = [], crown: number[] = [];
    for (let i = 0; i < I.length; i += 3) {
      let r = 0, g = 0, low = 9; for (let k = 0; k < 3; k++) { const v = I[i + k] * 3; r += K[v]; g += K[v + 1]; low = Math.min(low, P[v + 1]); }
      // Bark is brown. Leaves are greener than that, and fruit is redder.
      (low > 1.2 && (g > r * 0.85 || g < r * 0.4) ? crown : wood).push(I[i], I[i + 1], I[i + 2]);
    }
    const pick = (list: number[]): Leafage => { const at = new Map<number, number>(), id = list.map((v) => { let k = at.get(v); if (k === undefined) at.set(v, k = at.size); return k; }), take = (src: Float32Array): Float32Array => { const o = new Float32Array(at.size * 3); for (const [v, k] of at) for (let j = 0; j < 3; j++) o[k * 3 + j] = src[v * 3 + j]; return o; }; return { P: take(P), N: take(N), K: take(K), I: new Uint32Array(id) }; };
    const w = pick(wood), geo = new THREE.BufferGeometry();
    for (const [n, src] of [['position', w.P], ['normal', w.N], ['color', w.K]] as const) geo.setAttribute(n, new THREE.BufferAttribute(src, 3));
    geo.setIndex(new THREE.BufferAttribute(w.I, 1)); geo.computeBoundingBox();
    this.trunk = { geo, tris: wood.length / 3, box: geo.boundingBox!, real: tree.real }; this.old = pick(crown);
    const dressed = (n: CrownName): Leafage => ({ ...this.old, K: recolour(this.old.P, this.old.N, this.old.K, TREE[n]!) });
    const made: Record<CrownName, () => Leafage> = {
      green: () => dressed('green'), cherries: () => join(dressed('cherries'), cherries(this.old)), orange: () => dressed('orange'), rust: () => dressed('rust'), yellow: () => dressed('yellow'), sugar: () => join(dressed('sugar'), mapleLeaves(34, 40, ['#E9A72C', '#F2C04A', '#D9772A'].map(rgb))),
      bare: () => bare(7), bare2: () => bare(23), rowan, magnolia, cherry: () => blossom(12, CHERRY, rgb('#E8C8D0'), rgb('#C04A78'), false), cherry2: () => blossom(88, CHERRY, rgb('#E8C8D0'), rgb('#C04A78'), false),
      apple: () => blossom(41, APPLE, WHITE, rgb('#E6C48C'), true), apple2: () => blossom(57, APPLE, WHITE, rgb('#E6C48C'), true),
    };
    for (const [n, f] of Object.entries(made) as [CrownName, () => Leafage][]) this.crowns.set(n, f());
  }
  /** `v`: the seed it was planted with, 0..1. */
  crown(s: Season, v: number, star: boolean): Leafage { const list = WOOD[s]; return this.crowns.get(star ? STAR[s] : list[Math.floor(((v * 13.7) % 1) * list.length)])!; }
  /** Room that one tree needs over the year, in corners and in indices. */
  room(v: number, star: boolean): Room { const all = [this.old, ...SEASONS.map((s) => this.crown(s, v, star))]; return { verts: Math.max(...all.map((c) => c.P.length / 3)), index: Math.max(...all.map((c) => c.I.length)) }; }
}
