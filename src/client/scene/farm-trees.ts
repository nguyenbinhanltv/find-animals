// What grows on a trunk, and what colour it is at that time of the year. Everything here is carved at the loading screen: a season costs no download.
import * as THREE from 'three';
import { clamp, Rng, smooth, TAU } from '../../shared/math.ts';
import { SEASONS, type Season } from '../../shared/season.ts';
import type { Part, PartName } from './farm-kit.ts';

type V3 = readonly [number, number, number];
type RGB = V3;
/** Dark core, body, sunny side. sRGB, as on the palette; linear only when it is written down. */
interface Ramp { dark: RGB; mid: RGB; light: RGB }
/** Indexed, like a Part, but in plain arrays. */
export interface Leafage { P: Float32Array; N: Float32Array; K: Float32Array; I: Uint32Array }
export interface Room { verts: number; index: number }

const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as unknown as RGB;
const ramp = (dark: string, mid: string, light: string): Ramp => ({ dark: rgb(dark), mid: rgb(mid), light: rgb(light) });
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WARM = rgb('#FFE9BE'), PLUM = rgb('#33222F');
/** The lighter stroke on an edge, and the same colour in the shade: both as in the Blender kits. */
const lit = (c: RGB, k: number): RGB => mix(c, WARM, k);
const dim = (c: RGB, k: number): RGB => mix(c, [c[0] * 0.4 + PLUM[0] * 0.1, c[1] * 0.385 + PLUM[1] * 0.1, c[2] * 0.45 + PLUM[2] * 0.1], k);
const on = (r: Ramp, k: number): RGB => (k < 0.5 ? mix(r.dark, r.mid, clamp(k * 2, 0, 1)) : mix(r.mid, r.light, clamp(k * 2 - 1, 0, 1)));
const lin = (c: number): number => (c <= 0.04045 ? Math.max(0, c) / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lerp3 = (a: V3, b: V3, t: number): V3 => mix(a, b, t);
/** Two directions square to n. */
const frame = (n: V3, turn = 0): [V3, V3] => {
  const s0 = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), t0 = cross(n, s0), c = Math.cos(turn), s = Math.sin(turn);
  return [add([s0[0] * c, s0[1] * c, s0[2] * c], t0, s), add([t0[0] * c, t0[1] * c, t0[2] * c], s0, -s)];
};
/** Slow blotches, -1..1. */
const mottle = (p: V3, f = 1): number => Math.sin(p[0] * 2.1 * f + 1.3) * Math.cos(p[2] * 1.9 * f - p[1] * 1.3 * f) * 0.6 + Math.sin(p[1] * 3.3 * f + p[0] * 1.1 + p[2] * 2.7) * 0.4;

/** A ball of leaves: middle and half-axes. */
type Ball = readonly [x: number, y: number, z: number, rx: number, ry: number, rz: number];
type Paint = (p: V3, n: V3) => RGB;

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

  /** The outside of a few balls that overlap, seen from their middle: one closed skin with creases where they meet. Returns where its faces are. */
  cloud(balls: readonly Ball[], detail: number, paint: Paint, facet = 0.42, floor = -9): { at: V3; n: V3; area: number }[] {
    const w = balls.reduce((s, b) => s + b[3], 0), c = balls.reduce<V3>((s, b) => add(s, b as unknown as V3, b[3] / w), [0, 0, 0]);
    const g = new THREE.IcosahedronGeometry(1, detail), q = g.attributes.position, turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.rng.next() * 6, this.rng.next() * 6, this.rng.next() * 6)), v = new THREE.Vector3();
    const ids = new Map<string, number>(), corner: number[] = [], P: V3[] = [], R: number[] = [];
    for (let i = 0; i < q.count; i++) {
      const key = `${q.getX(i).toFixed(3)} ${q.getY(i).toFixed(3)} ${q.getZ(i).toFixed(3)}`; let id = ids.get(key);
      if (id === undefined) {
        ids.set(key, id = P.length); v.fromBufferAttribute(q, i).applyMatrix4(turn);
        const j = 0.26 / (detail + 1), d = unit([v.x + this.rng.range(-j, j), v.y + this.rng.range(-j, j), v.z + this.rng.range(-j, j)]);
        let far = 0.05;
        for (const b of balls) {
          const o: V3 = [(c[0] - b[0]) / b[3], (c[1] - b[1]) / b[4], (c[2] - b[2]) / b[5]], e: V3 = [d[0] / b[3], d[1] / b[4], d[2] / b[5]], A = dot(e, e), B = dot(o, e), D = B * B - A * (dot(o, o) - 1);
          if (D > 0) far = Math.max(far, (-B + Math.sqrt(D)) / A);
        }
        const p = add(c, d, far); R.push(far); P.push([p[0], Math.max(p[1], floor + 0.1 * mottle(p, 2)), p[2]]);
      }
      corner.push(id);
    }
    g.dispose();
    // Faces, rolled normals, and how deep each corner sits between its neighbours.
    const N = P.map((): V3 => [0, 0, 0]), around = P.map(() => [0, 0]), face: V3[] = [];
    for (let i = 0; i < corner.length; i += 3) {
      const [a, b, e] = [corner[i], corner[i + 1], corner[i + 2]], n = cross(sub(P[b], P[a]), sub(P[e], P[a])); face.push(n);
      for (const k of [a, b, e]) { N[k] = add(N[k], n); around[k][0] += R[a] + R[b] + R[e] - R[k]; around[k][1] += 2; }
    }
    const colour = P.map((p, k) => { const n = unit(N[k]), deep = clamp((around[k][0] / around[k][1] - R[k]) / (R[k] * 0.3), 0, 1); return dim(paint(p, n), Math.min(0.85, deep * 0.75 + 0.42 * clamp((0.05 - n[1]) / 0.8, 0, 1))); });
    return face.map((n, f) => {
      const u = unit(n), t = [0, 1, 2].map((k) => corner[f * 3 + k]);
      this.i.push(...t.map((k) => this.vert(P[k], unit(lerp3(unit(N[k]), u, facet)), colour[k])));
      return { at: [0, 1, 2].map((a) => (P[t[0]][a] + P[t[1]][a] + P[t[2]][a]) / 3) as unknown as V3, n: u, area: len(n) };
    });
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

  /** A rounded dab on the skin, with its own light top. Five sides, as everything here. */
  puff(at: V3, n: V3, r: number, c: RGB, flat = 0.5): this {
    const up = unit(add(n, [0, 0.25, 0])), [s, t] = frame(up, this.rng.next() * TAU), m = 5;
    const ring = (h: number): V3[] => Array.from({ length: m }, (_, i) => { const a = i / m * TAU, k = r * 0.9 * (1 + this.rng.range(-0.1, 0.1)); return add(add(add(at, up, h), s, Math.cos(a) * k), t, Math.sin(a) * k); });
    const A = ring(-r * 0.55), B = ring(r * flat * 0.5), T = add(at, up, r * flat * 1.08), sh = (p: V3, k: number): RGB => { const v = k + 0.16 * unit(sub(p, at))[1]; return v > 0 ? lit(c, v) : dim(c, -v * 1.8); };
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, e = unit(add(lerp3(unit(sub(A[i], at)), unit(sub(A[j], at)), 0.5), up, 0.7)), f = unit(add(lerp3(sub(B[i], at), sub(B[j], at), 0.5), up, r * 0.9));
      const a = this.vert(A[i], e, sh(A[i], -0.16)), b = this.vert(A[j], e, sh(A[j], -0.16)), g = this.vert(B[j], unit(add(e, up)), sh(B[j], 0.03)), h = this.vert(B[i], unit(add(e, up)), sh(B[i], 0.03));
      this.i.push(a, b, g, a, g, h);
      const x = this.vert(B[i], f, sh(B[i], 0.03)), y = this.vert(B[j], f, sh(B[j], 0.03)), z = this.vert(T, unit(add(f, up)), sh(T, 0.13)); this.i.push(x, y, z);
    }
    return this;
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
  /** A handful of blossom: twenty facets, none of them the same size. Small ones make do with eight. */
  nub(at: V3, r: number, flat: number, paint: Paint, small = false, facet = 0.5): this {
    const g = small ? new THREE.OctahedronGeometry(1.1, 0) : new THREE.IcosahedronGeometry(1, 0), q = g.attributes.position, turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.rng.next() * 6, this.rng.next() * 6, this.rng.next() * 6)), v = new THREE.Vector3(), seen = new Map<string, readonly [V3, V3]>();
    const corner = Array.from({ length: q.count }, (_, i) => {
      const key = `${q.getX(i).toFixed(2)} ${q.getY(i).toFixed(2)} ${q.getZ(i).toFixed(2)}`; let hit = seen.get(key);
      if (!hit) { v.fromBufferAttribute(q, i).applyMatrix4(turn); const k = r * this.rng.range(0.82, 1.2), d: V3 = [v.x, v.y, v.z]; seen.set(key, hit = [[at[0] + d[0] * k, at[1] + d[1] * k * flat, at[2] + d[2] * k], unit([d[0], d[1] / flat, d[2]])]); }
      return hit;
    });
    g.dispose();
    for (let i = 0; i < corner.length; i += 3) { const [a, b, c] = [corner[i], corner[i + 1], corner[i + 2]], u = unit(cross(sub(b[0], a[0]), sub(c[0], a[0]))); this.i.push(...[a, b, c].map(([p, n]) => this.vert(p, unit(lerp3(n, u, facet)), paint(p, unit(lerp3(n, u, 0.35)))))); }
    return this;
  }

  /** One side of it, for materials that do not care which. */
  face(pts: readonly V3[], cs: readonly RGB[], n: V3): this { const v = pts.map((p, i) => this.vert(p, n, cs[i])); for (let i = 1; i + 1 < v.length; i++) this.i.push(v[0], v[i], v[i + 1]); return this; }

  /** Both sides of something thin. `n` is the way it takes its light. */
  sheet(pts: readonly V3[], cs: readonly RGB[], n: V3): this {
    for (const side of [1, -1]) {
      const v = pts.map((p, i) => this.vert(p, side > 0 ? n : unit(add([-n[0], -n[1], -n[2]], [0, 0.9, 0])), side > 0 ? cs[i] : dim(cs[i], 0.22))), flip = dot(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), n) * side < 0;
      for (let i = 1; i + 1 < v.length; i++) this.i.push(v[0], v[flip ? i + 1 : i], v[flip ? i : i + 1]);
    }
    return this;
  }
  /** A leaf with a crease, from p along d. */
  leaf(p: V3, d: V3, n: V3, l: number, w: number, c: RGB, curl = 0.16): this {
    const s = unit(cross(d, n)), up = unit(cross(s, d)), mid = add(add(p, d, l * 0.55), up, -l * 0.02), tip = add(add(p, d, l), up, -l * curl);
    for (const k of [1, -1]) this.sheet([p, add(add(mid, s, k * w / 2), up, l * 0.1), tip], [dim(c, 0.25), k > 0 ? lit(c, 0.12) : c, lit(c, 0.05)], unit(add(up, s, -k * 0.35)));
    return this;
  }
  /** A flower with its petals open, facing n. */
  bloom(p: V3, n: V3, r: number, petals: number, c: RGB, heart: RGB, cup = 0.42, round = false, both = true): this {
    const [s, t] = frame(n, this.rng.next() * TAU), at = (a: number, k: number, h: number): V3 => add(add(add(p, n, h * r), s, Math.cos(a) * k * r), t, Math.sin(a) * k * r);
    for (let i = 0; i < petals; i++) {
      const a = i / petals * TAU, half = TAU / petals * 0.46, q = this.tone(c, 0.05);
      const light = unit(add(n, unit(sub(at(a, 1, 0), p)), -0.3)), side = at(a - half, 0.66, cup * 0.5), back = at(a + half, 0.66, cup * 0.5);
      if (!both) this.face([p, side, at(a, 1, cup), back], [dim(q, 0.35), q, lit(q, 0.16), q], light); else if (round) this.sheet([p, side, at(a - half * 0.5, 1, cup), at(a + half * 0.5, 1, cup), back], [dim(q, 0.35), q, lit(q, 0.14), lit(q, 0.14), q], light); else this.sheet([p, side, at(a, 1, cup), back], [dim(q, 0.35), q, lit(q, 0.16), q], light);
    }
    const o = at(0, 0, cup * 0.7); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, b = a + TAU / 3; this.i.push(this.vert(at(a, 0.24, 0.1), n, dim(heart, 0.2)), this.vert(at(b, 0.24, 0.1), n, dim(heart, 0.2)), this.vert(o, n, lit(heart, 0.2))); }
    return this;
  }
  done(): Leafage { return { P: new Float32Array(this.p), N: new Float32Array(this.n), K: new Float32Array(this.k), I: new Uint32Array(this.i) }; }
}

// ------------------------------------------------------------------ crowns
/** Where the trunk of the kit ends, and its two stumps of branches. */
const FORK: V3 = [0.02, 2.62, 0.05], STUMPS: readonly V3[] = [[0.93, 2.63, 0.34], [-0.78, 2.68, -0.29]], SPIRE: readonly V3[] = [[0.03, 2.95, 0.03], [0.045, 3.3, 0]];
/** The trunk's own last seven corners, read off the kit, and the bark it wears there. */
export const RIM: readonly V3[] = [[-0.07, 2.676, 0.282], [0.146, 2.686, 0.266], [0.267, 2.706, 0.087], [0.202, 2.722, -0.12], [0, 2.721, -0.198], [-0.187, 2.704, -0.09], [-0.218, 2.685, 0.124]], RIM_BARK = rgb('#69503B');
const BARK = rgb('#866A4E'), BARK_RED = rgb('#6E4F44'), BARK_PALE = rgb('#9A8A78');
/** Never brighter than this: an animal with a white coat has to win. */
const RIME = rgb('#BDCBDA');

const bark = (c: RGB, rime = 0): Paint => (p, n) => {
  const b = n[1] > 0 ? lit(c, 0.16 * n[1]) : dim(c, -0.55 * n[1]), q = dim(b, 0.18 * (0.5 + 0.5 * mottle(p, 2)));
  return rime ? mix(q, RIME, rime * smooth((n[1] - 0.15) / 0.6) * smooth((p[1] - 2.3) / 1.2)) : q;
};
/** Foliage as the kit paints it: dark inside and below, light on top, in blotches. */
const foliage = (r: Ramp, y0: number, h: number, seed = 0): Paint => (p, n) => { const t = (p[1] - y0) / h; return lit(on(r, 0.22 + 0.5 * t + 0.28 * n[1] + 0.24 * mottle([p[0] + seed, p[1], p[2] - seed])), 0.12 * Math.max(0, n[1]) * clamp(t, 0, 1)); };
const around = (a: number, up: number): V3 => unit([Math.sin(a), up, Math.cos(a)]);

/** Limbs that fork and fork again. Calls back with every joint and every end, so that something can grow there. */
function branches(g: Grower, from: V3, dir: V3, l: number, r: number, depth: number, paint: Paint, grow: (p: V3, d: V3, depth: number) => void, wide = 0.75, lift = 0.16, deep = depth): void {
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

const GREEN = { summer: ramp('#293D22', '#466331', '#76934A'), spring: ramp('#5E8038', '#8FB04C', '#C0D274') } as const;
const PINK = ramp('#C25F84', '#EE9AB2', '#FFDCE0'), WHITE = ramp('#9C879F', '#C9BDC9', '#C9CAD5'), SCARLET = ramp('#8E1D17', '#CF311C', '#F2683A');
const ALMOND = ['#9C3022', '#B5482A', '#7C2A26', '#C76F30', '#CF8B3A'].map(rgb);

/** A winter tree: nothing but what was always under the leaves. */
function bare(seed: number): Leafage {
  const g = new Grower(seed), paint = bark(BARK, 0.62), none = (): void => undefined;
  g.stem(SPIRE, [0.18, 0.1], paint);
  branches(g, [0.04, 3.2, 0], around(seed, 1.7), 0.8, 0.1, 3, paint, none, 0.95, 0.06);
  for (let i = 0; i < 2; i++) branches(g, [0.02, 2.66 + i * 0.2, 0.04], around(seed + 2 + i * 2.4, 0.85), 0.95, 0.088, 3, paint, none, 0.95, 0.05);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.42, s[2]]), 0.78, 0.08, 3, paint, none, 0.95, 0.05);
  return g.done();
}

/** Storeys of level boughs, and the last leaves of the year, which are the best ones. */
function almond(): Leafage {
  const g = new Grower(71), paint = bark(BARK, 0.5), ends: [V3, V3][] = [], grow = (p: V3, d: V3): void => { ends.push([p, d]); };
  g.stem([[0, 3, 0.04], [-0.02, 3.5, 0.03], [0.03, 4.35, 0], [0.01, 4.95, 0.02]], [0.185, 0.145, 0.09, 0.03], paint);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.14, s[2]]), 0.95, 0.08, 1, paint, grow, 0.8, 0.03);
  for (const [y, r, n, a0] of [[2.74, 1.3, 3, 0.1], [3.5, 1.2, 5, 0.9], [4.25, 0.8, 4, 0.2]] as const) for (let i = 0; i < n; i++) branches(g, [0, y, 0.03], around(a0 + i * TAU / n + g.rng.range(-0.2, 0.2), 0.14), r * g.rng.range(0.9, 1.1), 0.072, 1, paint, grow, 0.8, 0.03);
  ends.push([[0.01, 4.95, 0.02], [0, 1, 0]]);
  for (const [p, d] of ends) {
    if (g.rng.next() < 0.2) continue;
    // They sit in rosettes at the tips, each as long as a hen.
    const turn = g.rng.next() * TAU; for (let i = 0, n = 2 + g.rng.int(3); i < n; i++) g.leaf(p, unit(add(around(turn + i * 1.5, g.rng.range(-0.55, 0.25)), d, 0.5)), [0, 1, 0], g.rng.range(0.34, 0.5), g.rng.range(0.19, 0.27), g.tone(g.rng.pick(ALMOND), 0.08));
  }
  fallen(g, 16, 2.3, (p) => g.leaf(p, around(g.rng.next() * TAU, 0), [0, 1, 0], 0.26, 0.15, g.tone(g.rng.pick(ALMOND), 0.08), 0));
  return g.done();
}
/** What has come down already. It lies flat, so nobody lies under it. */
function fallen(g: Grower, n: number, r: number, drop: (p: V3) => void): void { for (let i = 0; i < n; i++) { const a = g.rng.next() * TAU, k = 0.5 + Math.sqrt(g.rng.next()) * r; drop([Math.sin(a) * k, 0.03, Math.cos(a) * k]); } }

/** Peach and plum: dark wood first, then blossom along every bough, with daylight in between. */
function blossom(seed: number, r: Ramp, heart: RGB, green: number): Leafage {
  const g = new Grower(seed), paint = bark(BARK_RED), rng = g.rng, skin = foliage(r, 2.5, 2.4, seed), tips: [V3, V3][] = [];
  const grow = (p: V3, d: V3, depth: number): void => {
    if (depth > 1) return;
    const k = depth ? 0.27 : rng.range(0.3, 0.43); tips.push([p, d]);
    g.nub(add(p, [0, 1, 0], k * 0.25), k, 0.82, skin, !!depth);
    if (!depth) for (let i = rng.chance(0.35) ? 0 : 1; i < 2; i++) { const a = rng.next() * TAU; g.nub(add(p, [Math.sin(a) * k * 0.95, k * rng.range(-0.15, 0.55), Math.cos(a) * k * 0.95]), k * rng.range(0.62, 0.8), 0.9, skin, true); }
  };
  g.stem(SPIRE, [0.18, 0.1], paint);
  branches(g, [0.045, 3.22, 0], around(seed, 2.2), 0.78, 0.1, 2, paint, grow, 0.9, 0.1);
  for (let i = 0; i < 3; i++) branches(g, [0.02, 2.55 + i * 0.17, 0.04], around(0.2 + i * 2.1, 0.6 + i * 0.14), 1.0, 0.09, 2, paint, grow, 0.9, 0.08);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.42, s[2]]), 0.75, 0.078, 2, paint, grow, 0.9, 0.08);
  // Single blossoms on the rim: that is what makes it a flower and not a cauliflower.
  for (const [p, d] of tips) {
    if (rng.chance(0.4)) g.bloom(add(p, unit(add(d, [rng.range(-0.6, 0.6), rng.range(-0.2, 0.9), rng.range(-0.6, 0.6)])), 0.4), unit(add(d, [0, 0.5, 0])), rng.range(0.1, 0.15), 5, g.tone(r.light, 0.04), heart, 0.42, false, false);
    if (rng.chance(green)) g.leaf(add(p, d, 0.25), unit(add(d, [rng.range(-0.7, 0.7), 0.6, rng.range(-0.7, 0.7)])), [0, 1, 0], 0.26, 0.1, g.tone(GREEN.spring.mid));
  }
  return g.done();
}

/** The red cotton tree: tall, no leaf on it, and a flower the size of a fist on every twig. */
function cotton(): Leafage {
  const g = new Grower(913), low = bark(BARK), high = bark(BARK_PALE), paint: Paint = (p, n) => mix(low(p, n), high(p, n), smooth((p[1] - 2.6) / 1.6)), ends: [V3, V3][] = [], grow = (p: V3, d: V3): void => { ends.push([p, d]); }, rng = g.rng, red = rgb('#E23A22'), deep = rgb('#C92A1C'), heart = rgb('#F0A93A');
  g.stem([[0, 3, 0.04], [-0.02, 3.6, 0.03], [0.04, 4.7, 0], [0.02, 5.75, 0.02]], [0.205, 0.17, 0.105, 0.03], paint);
  for (const s of STUMPS) branches(g, s, unit([s[0], 0.3, s[2]]), 0.9, 0.082, 1, paint, grow, 0.8, 0.1);
  for (const [y, r, n, a0] of [[2.78, 1.35, 3, 0.1], [3.62, 1.3, 5, 0.85], [4.45, 0.95, 5, 0.3], [5.15, 0.55, 4, 0.9]] as const) for (let i = 0; i < n; i++) branches(g, [0, y, 0.02], around(a0 + i * TAU / n + rng.range(-0.15, 0.15), 0.32), r * rng.range(0.9, 1.08), 0.035 + r * 0.035, 1, paint, grow, 0.8, 0.1);
  ends.push([[0.02, 5.75, 0.02], [0, 1, 0]]);
  for (const [p, d] of ends) {
    const big = rng.range(0.19, 0.26); g.bloom(p, unit(add(d, [rng.range(-0.4, 0.4), 0.9, rng.range(-0.4, 0.4)])), big, 5, rng.chance(0.7) ? red : deep, heart, 0.6, true);
    if (rng.chance(0.2)) { const b = add(add(p, d, -0.3), [0, 1, 0], 0.07); g.bloom(b, unit([rng.range(-0.6, 0.6), 1, rng.range(-0.6, 0.6)]), big * 0.85, 5, red, heart, 0.6, true); }
  }
  fallen(g, 13, 2.2, (p) => g.bloom(p, [0, 1, 0], 0.13, 5, deep, heart, 0.3, true));
  return g.done();
}

/** The flame tree, without which there are no summer holidays: a flat green umbrella with the fire on top. */
function flame(): Leafage {
  const g = new Grower(505), paint = bark(BARK), rng = g.rng, leaf = foliage(ramp('#33582A', '#578A38', '#8FB54E'), 3, 1.5), fire = foliage(SCARLET, 3.0, 1.7), skin: Paint = (p, n) => (n[1] + 0.3 * mottle(p, 1.7) > -0.12 ? fire(p, n) : leaf(p, n));
  g.stem(SPIRE, [0.2, 0.13], paint); g.limb([SPIRE[1], [0.1, 3.95, 0.1]], [0.13, 0.05], 5, paint);
  const ring = 6, clouds: [Ball[], number][] = [[[[0, 4.2, 0, 1.05, 0.46, 1.05], [0.5, 4.34, 0.35, 0.66, 0.38, 0.66], [-0.55, 4.32, -0.2, 0.66, 0.4, 0.66]], 9]];
  for (let i = 0; i < ring; i++) {
    // Two of the boughs begin where the kit has already begun them.
    const a = 1.22 + i * TAU / ring, s = i % 3 ? undefined : STUMPS[i / 3], r = 1.52 + rng.range(-0.08, 0.1), c = Math.cos(a), q = Math.sin(a), x = q * r, z = c * r, y = 3.55 + (i % 2) * 0.16 + rng.range(-0.06, 0.06), from: V3 = s ?? [0.02, 2.62 + (i % 3) * 0.14, 0.04];
    const mid: V3 = s ? [x * 0.8, 2.98, z * 0.8] : [x * 0.5, 3.02 + (i % 3) * 0.06, z * 0.5];
    g.limb([from, mid, [x * 0.95, y - 0.1, z * 0.95]], [0.09, 0.065, 0.03], 4, paint); g.limb([mid, add(mid, [c * 0.5 + q * 0.2, 0.55, -q * 0.5 + c * 0.2])], [0.05, 0.015], 3, paint);
    clouds.push([[[x, y, z, 0.8, 0.36, 0.8], [x * 1.2 + 0.25 * c, y - 0.05, z * 1.2 - 0.25 * q, 0.5, 0.27, 0.5], [x * 0.9 - 0.4 * c, y + 0.12, z * 0.9 + 0.4 * q, 0.5, 0.3, 0.5]], 6]);
  }
  for (const [balls, n] of clouds) {
    const faces = g.cloud(balls, 1, skin, 0.4, 2.7);
    for (const f of g.spread(faces, n, (_p, q) => q[1] > 0.05)) g.puff(f.at, f.n, rng.range(0.24, 0.38), g.tone(rng.chance(0.86) ? fire(f.at, f.n) : leaf(f.at, f.n), 0.07), 0.62);
    for (const f of g.spread(faces, 6, (_p, q) => Math.abs(q[1]) < 0.7)) g.bloom(add(f.at, f.n, 0.06), unit(add(f.n, [0, 0.5, 0])), rng.range(0.13, 0.19), 5, g.tone(rgb('#E8491F'), 0.06), rgb('#F6C14A'), 0.42, false, false);
  }
  return g.done();
}

// ------------------------------------------------------------------ the kit's own green in other colours
/** What the kits call leaf_dark, leaf and leaf_light: how bright, to the eye. */
const DARKEST = 0.335, MIDDLE = 0.465, LIGHTEST = 0.59;
/** Rime on everything that looks up; `high` is where the tips begin. */
export interface Coat { leaf: Ramp; petal?: (r: number, g: number, b: number) => RGB | null; rime?: number; high?: number; /** metres from there to the very tip */ span?: number; /** two colours in blotches instead of one */ also?: Ramp }

/** Repaints what is green and leaves alone what is not. All of the light, the shade and the brushwork in the old paint stays. */
export function recolour(P: ArrayLike<number>, N: ArrayLike<number>, K: ArrayLike<number>, coat: Coat): Float32Array {
  const out = new Float32Array(K.length);
  for (let i = 0; i < K.length; i += 3) {
    // Gamma 2 is close enough to sRGB for telling a leaf from a plank, and a square root is cheap.
    const r = Math.sqrt(K[i]), g = Math.sqrt(K[i + 1]), b = Math.sqrt(K[i + 2]), green = smooth((g - r + 0.035) / 0.05) * smooth((g - b - 0.02) / 0.05) * smooth((r - b + 0.03) / 0.05), v = r * 0.3 + g * 0.55 + b * 0.15;
    let c: RGB = [r, g, b];
    if (green > 0) {
      const k = v < DARKEST ? 0 : v < MIDDLE ? (v - DARKEST) / (MIDDLE - DARKEST) * 0.5 : Math.min(1, 0.5 + (v - MIDDLE) / (LIGHTEST - MIDDLE) * 0.5), low = Math.min(1, v / DARKEST);
      let t = on(coat.leaf, k); if (coat.also) t = mix(t, on(coat.also, k), smooth(0.5 + mottle([P[i], P[i + 1], P[i + 2]], 0.9) * 1.6));
      c = mix(c, [t[0] * low, t[1] * low, t[2] * low], green);
    }
    const q = coat.petal?.(r, g, b); if (q) c = q;
    if (coat.rime) c = mix(c, RIME, coat.rime * smooth((N[i + 1] - 0.1) / 0.7) * (coat.high === undefined ? 1 : smooth((P[i + 1] - coat.high) / (coat.span ?? 0.4))));
    out[i] = c[0] * c[0]; out[i + 1] = c[1] * c[1]; out[i + 2] = c[2] * c[2];
  }
  return out;
}

// season colours: here. Whatever stands in the static chunks is repainted from this table; a general tint in the shader would come on top of it.
// A bush stays green all year: a brown or a grey one with a round back has been photographed as a sheep.
const BUSH: Record<Season, Coat> = {
  summer: { leaf: ramp('#2F4526', '#4F6B36', '#7D9649') }, autumn: { leaf: ramp('#54591F', '#87882F', '#BDB14A'), also: ramp('#6A6320', '#A39034', '#D0B44E') },
  winter: { leaf: ramp('#3C4A2E', '#5F6F42', '#879560'), rime: 0.2 }, spring: { leaf: ramp('#5A7638', '#8AA24C', '#B9C770') },
};
const WEED: Record<Season, Coat> = { ...BUSH, autumn: { leaf: ramp('#6A6230', '#A08F45', '#C9B265') }, winter: { leaf: ramp('#5C5B40', '#858262', '#ABA88C'), rime: 0.25 } };
const yellow = (r: number, g: number, b: number): boolean => r > 0.62 && g > 0.36 && r > g * 1.08 && g > b * 1.35;
/** Discs: brown, and darker than any petal. */
const COATS: Partial<Record<PartName, Record<Season, Coat>>> = {
  bush: BUSH, hedge: { ...BUSH, autumn: { leaf: ramp('#4F5527', '#7E7F38', '#A89F4E') }, winter: { leaf: ramp('#3A472D', '#5A6A40', '#7F8E5C'), rime: 0.24 } },
  // In spring they are still in bud, in winter nobody has cut them down. As high and as thick as ever: this row hides people.
  sunflowers: {
    summer: { leaf: ramp('#33492A', '#546F38', '#84994C') }, autumn: { leaf: ramp('#5D6229', '#8C8A3A', '#B7A851'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.95, g * 0.86, b * 0.7] : null) },
    winter: { leaf: ramp('#4A452B', '#776A40', '#A08E5A'), also: ramp('#5A442B', '#85663E', '#A98A58'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.5, g * 0.44, b * 0.62] : null), rime: 0.3, high: 0.9 }, spring: { leaf: ramp('#58753A', '#869F4B', '#B4C46E'), petal: (r, g, b) => (yellow(r, g, b) ? [g * 1.02, g * 1.08, b * 1.2] : null) },
  },
  pumpkin: {
    summer: { leaf: BUSH.summer.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.62, r * 0.68, b * 0.9 + 0.06] : null) }, autumn: BUSH.autumn,
    winter: { leaf: WEED.winter.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.82, g * 0.84, b] : null), rime: 0.3 }, spring: { leaf: BUSH.spring.leaf, petal: (r, g, b) => (r > g * 1.25 && g > b * 1.1 ? [r * 0.76, r * 0.82, b + 0.14] : null) },
  },
  carrotBed: { summer: { leaf: ramp('#34502A', '#56773A', '#869F4E') }, autumn: { leaf: ramp('#55652A', '#86933F', '#B0B057') }, winter: { leaf: ramp('#46553A', '#6D7C58', '#98A384'), rime: 0.5, high: 0.15 }, spring: BUSH.spring },
  corn: {
    summer: { leaf: ramp('#344D29', '#587639', '#90A855') }, autumn: { leaf: ramp('#6E6230', '#A68E45', '#D0B566') },
    winter: { leaf: ramp('#6F6146', '#9A8864', '#BDAE8C'), petal: (r, g, b) => (yellow(r, g, b) ? [r * 0.84, g * 0.86, b * 1.25] : null), rime: 0.3, high: 1.1 }, spring: { leaf: ramp('#5C7A3B', '#8CA750', '#BBCA76') },
  },
};
/** Stalls sell what they sell, whatever the month. */
const PRODUCE = new Set<PartName>(['stallRed', 'stallBlue', 'tree', 'stone']);

const coats = new WeakMap<Part, Partial<Record<Season, Float32Array | null>>>();
/** The colours of a part in a season, or null if nothing on it grows. */
export function coatOf(name: PartName, part: Part, s: Season): Float32Array | null {
  let all = coats.get(part); if (!all) coats.set(part, all = {});
  const hit = all[s]; if (hit !== undefined) return hit;
  const a = part.geo.attributes, K = a.color.array; let green = 0;
  if (!PRODUCE.has(name)) for (let i = 0; i < K.length; i += 3) if (K[i + 1] > K[i] && K[i + 1] > K[i + 2] * 1.25) green++;
  return all[s] = green > 8 ? recolour(a.position.array, a.normal.array, K, (COATS[name] ?? WEED)[s]) : null;
}

// ------------------------------------------------------------------ small things that grow
const MEADOW: Record<Season, Coat> = {
  summer: { leaf: ramp('#35502A', '#587538', '#8BA34E') }, autumn: { leaf: ramp('#77683A', '#B29A52', '#DEC680') },
  winter: { leaf: ramp('#62664A', '#8D8F70', '#ADB09A'), rime: 0.85, high: 0.07, span: 0.2 }, spring: { leaf: ramp('#5E7C3A', '#8DA84E', '#C0CE7A') },
};
/** season colours: here. By the name of the instanced part. */
export const GROWS: Record<'grassTuft' | 'flower' | 'reed' | 'lilypad', Record<Season, Coat>> = {
  grassTuft: MEADOW, flower: { ...MEADOW, winter: { leaf: MEADOW.winter.leaf } },
  reed: { summer: { leaf: ramp('#33502F', '#54753F', '#88A258') }, autumn: { leaf: ramp('#77703A', '#A99C4F', '#D2C27A') }, winter: { leaf: ramp('#75684A', '#A5946C', '#CBBB96'), rime: 0.5, high: 0.55 }, spring: { leaf: ramp('#58793C', '#88A652', '#BACB7C') } },
  lilypad: { summer: { leaf: ramp('#2F5535', '#4F7C48', '#84A660') }, autumn: { leaf: ramp('#6B682F', '#9A8E40', '#C2AE5C') }, winter: { leaf: ramp('#565539', '#7B7452', '#9A9272') }, spring: { leaf: ramp('#56853E', '#87B252', '#B8D47A') } },
};
/** One carved thing as the kit would hand it over. */
const asGeometry = (l: Leafage): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', l.P], ['normal', l.N], ['color', l.K]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(l.I, 1)); return g; };

/** A lotus in flower, a bud, and one leaf that has come up for air. Knee-high to a duck: whoever swims behind it is seen. */
export function lotus(): THREE.BufferGeometry {
  const g = new Grower(64), stem: Paint = () => rgb('#5D7F42'), pink = rgb('#F0A3B8'), tip = rgb('#FBDCE0');
  g.limb([[0, -0.1, 0], [0.015, 0.13, 0.01]], [0.012, 0.012], 3, stem); g.limb([[0.17, -0.1, 0.1], [0.2, 0.15, 0.12]], [0.01, 0.01], 3, stem);
  g.bloom([0.015, 0.12, 0.01], [0.08, 1, 0.1], 0.2, 8, pink, rgb('#F2C94B'), 0.42); g.bloom([0.015, 0.13, 0.01], [0.08, 1, 0.1], 0.145, 6, tip, rgb('#F2C94B'), 0.95);
  g.nub([0.2, 0.19, 0.12], 0.042, 1.75, (p, n) => mix(pink, tip, clamp((p[1] - 0.15) * 9 + n[1] * 0.2, 0, 1)));
  const c: V3 = [-0.24, 0.05, 0.14], green = rgb('#568C4B'), pale = rgb('#9CC270'), rim = (i: number): V3 => [c[0] + Math.sin(i / 9 * TAU) * 0.2, c[1] + 0.035 + 0.015 * (i % 3), c[2] + Math.cos(i / 9 * TAU) * 0.2];
  for (let i = 0; i < 9; i++) g.sheet([c, rim(i), rim((i + 1) % 9)], [pale, green, lit(green, (i % 2) * 0.1)], [0, 1, 0]);
  return asGeometry(g.done());
}
/** A metre of mustard on its ridge, in flower in the cold. Lower than a hen, and she knows it. */
export function mustard(): THREE.BufferGeometry {
  const g = new Grower(1212), rng = g.rng, soil = rgb('#7A5638'), leaf = rgb('#7C9350'), gold = rgb('#F3C733'), pale = rgb('#FFE882');
  for (const [z0, y0, z1, y1, n] of [[-0.3, 0, -0.13, 0.055, [0, 0.9, -0.4]], [-0.13, 0.055, 0.13, 0.055, [0, 1, 0]], [0.13, 0.055, 0.3, 0, [0, 0.9, 0.4]]] as const) { const up = [[-0.5, y0, z0], [0.5, y0, z0], [0.5, y1, z1], [-0.5, y1, z1]] as unknown as V3[]; g.face(up, [soil, soil, soil, soil].map((c, i) => dim(c, i % 2 ? 0.1 : 0.22)), n as unknown as V3); }
  for (let i = 0; i < 7; i++) {
    const x = -0.44 + i * 0.147 + rng.range(-0.03, 0.03), z = rng.range(-0.08, 0.08), h = rng.range(0.22, 0.29);
    for (let k = 0; k < 3; k++) { const a = rng.next() * TAU, d: V3 = [Math.sin(a), 0, Math.cos(a)], s: V3 = [d[2] * 0.045, 0, -d[0] * 0.045], m = add([x, 0.12, z], d, 0.08); g.face([[x, 0.05, z], add(m, s), add([x, 0.13, z], d, 0.18), add(m, s, -1)], [dim(leaf, 0.3), leaf, mix(leaf, RIME, 0.5), leaf], [0, 1, 0]); }
    g.face([[x - 0.01, 0.05, z], [x + 0.01, 0.05, z], [x, h, z]], [dim(leaf, 0.2), leaf, lit(leaf, 0.2)], [0, 1, 0]);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + i, p: V3 = [x + Math.sin(a) * 0.06, h + (k % 3) * 0.018, z + Math.cos(a) * 0.075], r = rng.range(0.045, 0.06); for (let j = 0; j < 4; j++) { const b = j / 4 * TAU + a, e = b + TAU / 4; g.face([[p[0], p[1] + 0.045, p[2]], [p[0] + Math.sin(b) * r, p[1], p[2] + Math.cos(b) * r], [p[0] + Math.sin(e) * r, p[1], p[2] + Math.cos(e) * r]], [pale, gold, dim(gold, 0.1)], unit([Math.sin(b + 0.8) * 0.6, 1.2, Math.cos(b + 0.8) * 0.6])); } }
  }
  return asGeometry(g.done());
}
/** Seven little flowers that came up together. Ankle-high. Their colour is up to the season. */
export function posy(): THREE.BufferGeometry {
  const g = new Grower(77), rng = g.rng, green = rgb('#7FA24A'), white = rgb('#FFFBF2'), heart = rgb('#F0B93C');
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, k = 0.07 + 0.27 * Math.sqrt(i / 7), x = Math.sin(a) * k, z = Math.cos(a) * k, h = rng.range(0.08, 0.17), r = rng.range(0.042, 0.06), n = unit([rng.range(-0.4, 0.4), 1, rng.range(-0.4, 0.4)]), [s, t] = frame(n, rng.next()), m: V3 = [x, h, z];
    g.face([[x - 0.012, 0, z], [x + 0.012, 0, z], m], [dim(green, 0.2), green, green], [0, 1, 0]);
    for (let j = 0; j < 5; j++) { const b = j / 5 * TAU, at = (e: number, q: number): V3 => add(add(m, s, Math.cos(e) * q), t, Math.sin(e) * q); g.face([m, at(b - 0.5, r), at(b, r * 1.25), at(b + 0.5, r)].slice(0, 4), [heart, white, white, white], n); }
  }
  return asGeometry(g.done());
}

// ------------------------------------------------------------------ which tree is what
type CrownName = 'green' | 'orange' | 'rust' | 'yellow' | 'bare' | 'bare2' | 'almond' | 'flame' | 'peach' | 'peach2' | 'plum' | 'cotton';
/** The tree by the gate is a different one every time. So far nobody has asked. */
const STAR: Record<Season, CrownName> = { summer: 'flame', autumn: 'yellow', winter: 'almond', spring: 'cotton' };
const WOOD: Record<Season, readonly CrownName[]> = { summer: ['green'], autumn: ['orange', 'rust', 'yellow', 'orange'], winter: ['bare', 'bare2'], spring: ['peach', 'plum', 'peach2'] };
/** Fruit on the kit's tree: green while it is small, red when it is time. */
const unripe: Coat['petal'] = (r, g, b) => (r > g * 1.5 ? [r * 0.78, r * 0.8, b * 1.3] : null);
const TREE: Partial<Record<CrownName, Coat>> = {
  green: { leaf: GREEN.summer, petal: unripe }, orange: { leaf: ramp('#A04A1E', '#E07E2C', '#F7B354'), also: ramp('#A95A1F', '#EA9C35', '#F9CB63') },
  rust: { leaf: ramp('#7C3020', '#BA512A', '#E08441'), also: ramp('#8C401E', '#CE6E2F', '#EA9E50') }, yellow: { leaf: ramp('#C98A22', '#F5B934', '#FFE27C'), also: ramp('#B98E2C', '#EBC247', '#FBE78C') },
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
    for (const [n, coat] of Object.entries(TREE) as [CrownName, Coat][]) this.crowns.set(n, { ...this.old, K: recolour(this.old.P, this.old.N, this.old.K, coat) });
    const made: [CrownName, () => Leafage][] = [['bare', () => bare(7)], ['bare2', () => bare(23)], ['almond', almond], ['flame', flame], ['cotton', cotton], ['plum', () => blossom(41, WHITE, rgb('#E9C75A'), 0.45)], ['peach', () => blossom(12, PINK, rgb('#F2C25B'), 0.25)], ['peach2', () => blossom(88, PINK, rgb('#F2C25B'), 0.25)]];
    for (const [n, f] of made) this.crowns.set(n, f());
  }
  /** `v`: the seed it was planted with, 0..1. */
  crown(s: Season, v: number, star: boolean): Leafage { const list = WOOD[s]; return this.crowns.get(star ? STAR[s] : list[Math.floor(((v * 13.7) % 1) * list.length)])!; }
  /** Room that one tree needs over the year, in corners and in indices. */
  room(v: number, star: boolean): Room { const all = [this.old, ...SEASONS.map((s) => this.crown(s, v, star))]; return { verts: Math.max(...all.map((c) => c.P.length / 3)), index: Math.max(...all.map((c) => c.I.length)) }; }
}
