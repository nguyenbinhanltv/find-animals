// Sample-level building blocks. Pure functions over Float32Arrays: no WebAudio, so they run in a
// worker, on the main thread, and in Node for measurement.
import { clamp, lerp, TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';

export const SR = 44100;
export type Buf = Float32Array<ArrayBuffer>;
export const secs = (s: number): Buf => new Float32Array(Math.ceil(s * SR));

/** Key-framed curve: flat list t0,v0,t1,v1,… with eased segments and held ends. */
export function key(t: number, k: readonly number[]): number {
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) {
    if (t < k[i]) {
      const u = (t - k[i - 2]) / (k[i] - k[i - 2]);
      return k[i - 1] + (k[i + 1] - k[i - 1]) * u * u * (3 - 2 * u);
    }
  }
  return k[k.length - 1];
}

const TABLE = 4096, sine = new Float32Array(TABLE + 1);
for (let i = 0; i <= TABLE; i++) sine[i] = Math.sin(TAU * i / TABLE);
/** Sine of a phase in cycles (>= 0), interpolated from a table: several times faster than Math.sin. */
export function osc(cycles: number): number {
  const p = (cycles - Math.floor(cycles)) * TABLE, i = p | 0;
  return sine[i] + (sine[i + 1] - sine[i]) * (p - i);
}

/** State-variable filter (TPT): stays stable while the cutoff is swept. */
export class Svf {
  private a1 = 0; private a2 = 0; private k = 1; private g = 0; private s1 = 0; private s2 = 0;
  constructor(f = 1000, q = 0.7) { this.set(f, q); }
  set(f: number, q: number): this {
    this.g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR);
    this.k = 1 / q;
    this.a1 = 1 / (1 + this.g * (this.g + this.k));
    this.a2 = this.g * this.a1;
    return this;
  }
  lp(x: number): number {
    const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.g * v1;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    return v2;
  }
  /** Unity gain at the centre, whatever the Q. */
  bp(x: number): number {
    const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.g * v1;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    return v1 * this.k;
  }
  hp(x: number): number {
    const v3 = x - this.s2, v1 = this.a1 * this.s1 + this.a2 * v3, v2 = this.s2 + this.g * v1;
    this.s1 = 2 * v1 - this.s1; this.s2 = 2 * v2 - this.s2;
    return x - this.k * v1 - v2;
  }
}

export type Curve = number | ((u: number) => number);
const at = (c: Curve, u: number): number => (typeof c === 'number' ? c : c(u));
const BLOCK = 32;

export interface NoiseOpts { t: number; dur: number; f: Curve; q?: number; g?: number; mode?: 'bp' | 'lp' | 'hp'; /** gain over u = 0..1 */ env?: Curve }
/** Percussive default envelope: instant rise, exponential fall that reaches zero. */
export const decay = (u: number): number => Math.exp(-5 * u) * (1 - u);
export const swell = (u: number): number => Math.sin(Math.PI * u) ** 2;

/** Filtered white noise with a swept filter. */
export function noise(out: Buf, r: Rng, o: NoiseOpts): void {
  const i0 = Math.round(o.t * SR), n = Math.round(o.dur * SR), env = o.env ?? decay, gain = o.g ?? 1, q = o.q ?? 0.7;
  const svf = new Svf(), mode = o.mode ?? 'bp';
  let e = 0;
  for (let b = 0; b < n; b += BLOCK) {
    const u1 = Math.min(1, (b + BLOCK) / n), e1 = at(env, u1);
    svf.set(at(o.f, u1), q);
    const m = Math.min(BLOCK, n - b), de = (e1 - e) / m;
    for (let i = 0; i < m; i++) {
      const j = i0 + b + i;
      if (j >= out.length) return;
      e += de;
      const w = r.next() * 2 - 1;
      if (j >= 0) out[j] += (mode === 'bp' ? svf.bp(w) : mode === 'lp' ? svf.lp(w) : svf.hp(w)) * e * gain;
    }
  }
}

/** Sine whose pitch falls from f0 to f1: bodies, soil, drum skins. */
export function thud(out: Buf, t: number, f0: number, f1: number, tau: number, g: number): void {
  const i0 = Math.round(t * SR), n = Math.round(tau * 6 * SR);
  const ed = Math.exp(-1 / (tau * SR)), fd = Math.exp(-1 / (tau * 0.4 * SR));
  let ph = 0, e = 1, fall = 1;
  for (let i = 0; i < n && i0 + i < out.length; i++, e *= ed) {
    ph += (f1 + (f0 - f1) * fall) / SR;
    fall *= fd;
    out[i0 + i] += osc(ph) * e * g * Math.min(1, i / 40) * Math.min(1, (n - i) / 200);
  }
}

/** Struck object: decaying partials [Hz, decay seconds, gain]. */
export function modal(out: Buf, t: number, modes: readonly (readonly [number, number, number])[], g: number, attack = 0.0006): void {
  const i0 = Math.round(t * SR), a = attack * SR;
  for (const [f, tau, mg] of modes) {
    // Two-pole recursion: one multiply-add per sample instead of Math.sin.
    const w = TAU * f / SR, d = Math.exp(-1 / (tau * SR)), c = 2 * d * Math.cos(w), d2 = d * d;
    const n = Math.min(out.length - i0, Math.round(tau * 7 * SR));
    let y1 = -Math.sin(w) / d, y2 = -Math.sin(2 * w) / d2;
    for (let i = 0; i < n; i++) {
      const y = c * y1 - d2 * y2;
      y2 = y1; y1 = y;
      out[i0 + i] += y * g * mg * (i < a ? i / a : 1);
    }
  }
}

/** Minnaert bubble: a short sine that rises as the bubble nears the surface. */
export function bubble(out: Buf, t: number, f: number, rise: number, tau: number, g: number): void {
  const i0 = Math.round(t * SR), n = Math.round(tau * 6 * SR);
  const ed = Math.exp(-1 / (tau * SR));
  let ph = 0, e = 1;
  for (let i = 0; i < n && i0 + i < out.length; i++, e *= ed) {
    ph += f * (1 + rise * (1 - e)) / SR;
    out[i0 + i] += osc(ph) * e * g * Math.min(1, i / 60) * Math.min(1, (n - i) / 100);
  }
}

export interface CrackleOpts {
  t: number; dur: number; n: number;
  f: readonly [number, number]; tau: readonly [number, number]; g: number;
  /** >1 packs grains toward the start, <1 toward the end. */
  skew?: number;
  /** Loudness of a grain over u = 0..1. */
  env?: Curve;
}
/** Many tiny ringing grains: gravel, straw, paper, corn. */
export function crackle(out: Buf, r: Rng, o: CrackleOpts): void {
  for (let i = 0; i < o.n; i++) {
    const u = r.next() ** (o.skew ?? 1), f = o.f[0] * (o.f[1] / o.f[0]) ** r.next(), tau = lerp(o.tau[0], o.tau[1], r.next());
    const loud = (0.25 + 0.75 * r.next() ** 3) * at(o.env ?? 1, u);
    modal(out, o.t + u * o.dur, [[f, tau, 1], [f * 1.63, tau * 0.6, 0.5]], o.g * loud * (r.chance(0.5) ? 1 : -1), 0.0002);
  }
}

export const mix = (out: Buf, src: Buf, t: number, g = 1): void => {
  const i0 = Math.round(t * SR), n = Math.min(src.length, out.length - i0);
  for (let i = 0; i < n; i++) out[i0 + i] += src[i] * g;
};

/** The same thing from a larger or smaller throat. */
export function repitch(x: Buf, rate: number): Buf {
  const out = new Float32Array(Math.floor((x.length - 1) / rate));
  for (let i = 0; i < out.length; i++) { const p = i * rate, k = p | 0; out[i] = x[k] + (x[k + 1] - x[k]) * (p - k); }
  return out;
}

/** What a small loudspeaker leaves of anything: no cellar, no attic, and a biscuit tin in between. In place. */
export function tinny(x: Buf, lo: number, hi: number, drive: number): Buf {
  const a = new Svf(lo, 0.75), tin = new Svf(1150, 1.1), b = new Svf(hi, 0.6), c = new Svf(hi, 0.9), g = drive / Math.max(1e-9, peakOf(x));
  for (let i = 0; i < x.length; i++) { const y = a.hp(x[i] * g); x[i] = c.lp(b.lp(Math.tanh(y + 0.6 * tin.bp(y)))); }
  return x;
}

/** Small Schroeder room, for the darkroom drip and the far-away sounds. */
export function room(x: Buf, tail: number, wet: number, damp: number): Buf {
  const out = new Float32Array(x.length + Math.round(tail * SR));
  out.set(x);
  const combs = [1557, 1867, 2053, 2311].map((n) => ({ b: new Float32Array(n), i: 0, lp: 0, fb: 10 ** (-3 * n / SR / tail) }));
  const aps = [556, 441].map((n) => ({ b: new Float32Array(n), i: 0 }));
  for (let i = 0; i < out.length; i++) {
    const dry = i < x.length ? x[i] : 0;
    let w = 0;
    for (const c of combs) {
      const y = c.b[c.i];
      c.lp += (y - c.lp) * damp;
      c.b[c.i] = dry + c.lp * c.fb;
      if (++c.i === c.b.length) c.i = 0;
      w += y * 0.25;
    }
    for (const a of aps) {
      const y = a.b[a.i], v = w + y * 0.6;
      a.b[a.i] = v;
      if (++a.i === a.b.length) a.i = 0;
      w = y - v * 0.6;
    }
    out[i] = dry * (1 - wet * 0.5) + w * wet;
  }
  return out;
}

/** Turns length L + X into a seamless loop of length L by folding the surplus over the head (equal power). */
export function loopify(x: Buf, L: number): Buf {
  const n = Math.round(L * SR), xf = x.length - n, out = x.slice(0, n);
  for (let i = 0; i < xf; i++) {
    const u = i / xf;
    out[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u);
  }
  return out;
}

/** Peak of 100 ms K-weighted loudness, in LUFS-like dB. Mono. */
export function loudness(x: Buf): number {
  const hop = Math.round(0.025 * SR), e: number[] = [];
  // One-pole stand-ins for the K curve: roll off below 60 Hz, +4 dB above 1.5 kHz.
  const kl = 1 - Math.exp(-TAU * 60 / SR), kh = 1 - Math.exp(-TAU * 1500 / SR);
  let acc = 0, lo = 0, hi = 0;
  for (let i = 0; i < x.length; i++) {
    lo += (x[i] - lo) * kl;
    const a = x[i] - lo;
    hi += (a - hi) * kh;
    const y = a + (a - hi) * 0.58;
    acc += y * y;
    if ((i + 1) % hop === 0) { e.push(acc); acc = 0; }
  }
  e.push(acc, 0, 0, 0);
  let best = 1e-12;
  for (let i = 0; i + 3 < e.length; i++) best = Math.max(best, e[i] + e[i + 1] + e[i + 2] + e[i + 3]);
  return -0.69 + 10 * Math.log10(best / (hop * 4));
}

const PEAK = 0.92;
/** Linear up to 0.6, then bends so that nothing passes PEAK. */
function bend(v: number): number {
  const a = Math.abs(v);
  if (a < 0.6) return v;
  return Math.sign(v) * (0.6 + (PEAK - 0.6) * Math.tanh((a - 0.6) / (PEAK - 0.6)));
}

/** One-shot mastering: remove DC, trim the tail, fade both ends, bring to a loudness, tame peaks. */
export function finish(x: Buf, lufs: number, fadeOut = 0.012): Buf {
  const dc = new Svf(28, 0.7);
  let peak = 0;
  for (let i = 0; i < x.length; i++) { x[i] = dc.hp(x[i]); peak = Math.max(peak, Math.abs(x[i])); }
  let end = x.length;
  while (end > 1 && Math.abs(x[end - 1]) < peak * 0.0012) end--;
  const out = x.slice(0, Math.min(x.length, end + 64));
  const fi = 24, fo = Math.min(out.length >> 1, Math.round(fadeOut * SR));
  for (let i = 0; i < fi; i++) out[i] *= i / fi;
  for (let i = 0; i < fo; i++) out[out.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fo);
  // Clicks have little energy for their peak: allow at most 5 dB of bending before giving up loudness.
  let g = 10 ** ((lufs - loudness(out)) / 20);
  g = Math.min(g, (PEAK * 1.78) / Math.max(1e-9, peakOf(out)));
  for (let i = 0; i < out.length; i++) out[i] = bend(out[i] * g);
  return out;
}

export function peakOf(x: Buf): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

/** Loops: no fades, only level. All channels share one gain. */
export function level(ch: Buf[], lufs: number): Buf[] {
  let l = -120, p = 0;
  for (const c of ch) { l = Math.max(l, loudness(c)); p = Math.max(p, peakOf(c)); }
  const g = Math.min(10 ** ((lufs - l) / 20), 0.9 / Math.max(p, 1e-9));
  for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g;
  return ch;
}
