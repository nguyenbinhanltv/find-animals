export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Wrap an angle to (-PI, PI]. */
export function wrap(a: number): number {
  a %= TAU;
  if (a > Math.PI) a -= TAU; else if (a <= -Math.PI) a += TAU;
  return a;
}
export const lerpAngle = (a: number, b: number, t: number): number => a + wrap(b - a) * t;
export const dist2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) ** 2 + (az - bz) ** 2;
export const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
/** Yaw 0 looks along +Z; positive yaw turns toward +X. */
export const yawTo = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(bx - ax, bz - az);

/** Small seeded PRNG (mulberry32). */
/** A number makes an evening that can be repeated, for tests and practice. Real rooms bring dice that nobody can wind back (see src/server/dice.ts). */
export type Seed = number | (() => number);
export class Rng {
  private s = 0; private readonly dice: (() => number) | null = null;
  constructor(seed: Seed) { if (typeof seed === 'number') this.s = seed >>> 0; else this.dice = seed; }
  /** For somebody who is to throw on their own. */
  fork(n = 2 ** 31): Seed { return this.dice ?? this.int(n); }
  next(): number {
    if (this.dice) return this.dice();
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(n: number): number { return Math.floor(this.next() * n); }
  chance(p: number): boolean { return this.next() < p; }
  pick<V>(list: readonly V[]): V { return list[this.int(list.length)]; }
  shuffle<V>(list: V[]): V[] {
    for (let i = list.length - 1; i > 0; i--) { const j = this.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }
}
