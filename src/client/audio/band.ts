// The farm band: a banjo, a tuba, a jaw harp and somebody hitting a block of wood.
// Also the stings and interface sounds, which are played on the same instruments.
import { lerp } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { crackle, key, mix, modal, noise, secs, SR, Svf, swell, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { sing } from './voice.ts';

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Karplus-Strong string over a drum skin. ring = T60 in seconds. */
export function pluck(midi: number, r: Rng, ring = 1.1, bright = 0.72): Buf {
  const f = hz(midi), dur = Math.min(1.5, ring * 1.05), o = secs(dur), n = o.length;
  const s = (1 - bright) * 0.5, period = SR / f, len = Math.floor(period - s - 0.3), frac = period - s - len, ap = (1 - frac) / (1 + frac);
  const line = new Float32Array(len), pick = Math.max(2, Math.round(len * 0.13));
  const src = new Float32Array(len), lp = new Svf(5200, 0.6);
  for (let i = 0; i < len; i++) src[i] = lp.lp(r.next() * 2 - 1);
  let mean = 0;
  for (let i = 0; i < len; i++) { line[i] = src[i] - src[(i + len - pick) % len]; mean += line[i] / len; }
  for (let i = 0; i < len; i++) line[i] -= mean;
  const fb = 10 ** (-3 / (f * ring));
  let p = 0, x1 = 0, a1 = 0, y1 = 0;
  const skin = new Svf(690, 1.6), skin2 = new Svf(1480, 1.8);
  for (let i = 0; i < n; i++) {
    const x = line[p], avg = (1 - s) * x + s * x1;
    x1 = x;
    const y = ap * (avg - y1) + a1;
    a1 = avg; y1 = y;
    line[p] = y * fb;
    if (++p === len) p = 0;
    o[i] = (x * 0.45 + skin.bp(x) * 0.7 + skin2.bp(x) * 0.5) * Math.min(1, (n - i) / 1500);
  }
  modal(o, 0, [[290, 0.022, 1], [460, 0.016, 0.7]], 0.22);
  noise(o, r, { t: 0, dur: 0.008, f: 4200, q: 0.6, g: 0.25 });
  return o;
}

/** A tuba that has eaten. */
export function tuba(midi: number, d: number, r: Rng, fall = 0): Buf {
  const f = hz(midi), o = secs(d + 0.02);
  sing(o, 0, {
    dur: d,
    at(t, v) {
      const u = t / d, e = key(t, [0, 0, 0.035, 1, 0.12, 0.78, d * 0.62, 0.66, d, 0]);
      v.f0 = f * key(t, [0, 0.955, 0.05, 1.004, 0.1, 1]) * 2 ** (-fall * u * u / 12) * (d > 0.9 ? 1 + 0.007 * Math.sin(t * 32) * u : 1);
      v.amp = e; v.buzz = 0.12; v.breath = 0.05; v.flutter = 0.8; v.rough = 0.03; v.jitter = 0.004; v.tilt = 420 + 1500 * e * e; v.low = 0.55;
      v.F[0] = 235; v.F[1] = 470; v.F[2] = 900; v.F[3] = 1700; v.B[0] = 130; v.B[1] = 200; v.B[2] = 320; v.B[3] = 500; v.G[0] = 1; v.G[1] = 1; v.G[2] = 0.7; v.G[3] = 0.22;
    },
  }, r);
  noise(o, r, { t: 0, dur: 0.05, f: 420, q: 0.8, g: 0.2, env: swell });
  return o;
}

/** "boi-oi-oing": a steel tongue, and a mouth changing its mind. */
export function jawHarp(v: number, r: Rng): Buf {
  const d = 0.95, o = secs(d);
  sing(o, 0, {
    dur: d,
    at(t, f) {
      const u = t / d, m = Math.cos(t * [34, 21][v]) * Math.exp(-t * 2);
      f.f0 = hz(38); f.amp = key(t, [0, 0, 0.004, 1, 0.1, 0.7, d, 0]) * Math.exp(-t * 1.6); f.buzz = 0.9; f.breath = 0; f.rough = 0; f.jitter = 0; f.tilt = 5000 - 3000 * u; f.low = 0.12;
      f.F[0] = 420; f.F[1] = 1250 * 2 ** (0.75 * m + (v ? 0.5 * u : -0.35 * u)); f.F[2] = f.F[1] * 2.1; f.F[3] = 3600; f.B[0] = 90; f.B[1] = 70; f.B[2] = 160; f.B[3] = 300; f.G[0] = 0.4; f.G[1] = 1; f.G[2] = 0.4; f.G[3] = 0.12;
    },
  }, r);
  return o;
}

export function block(v: number, r: Rng): Buf {
  const o = secs(0.16), f = [830, 1110][v];
  modal(o, 0.001, [[f, 0.018, 1], [f * 1.52, 0.011, 0.5], [f * 2.6, 0.005, 0.3]], 1);
  noise(o, r, { t: 0.001, dur: 0.01, f: 2600, q: 0.7, g: 0.3 });
  return o;
}

// ---------------------------------------------------------------- interface: wood and paper
const wood = (o: Buf, r: Rng, t: number, f: number, tau: number, g: number): void => {
  modal(o, t, [[f, tau, 1], [f * 2.76, tau * 0.35, 0.3], [f * 5.4, tau * 0.12, 0.16]], g);
  noise(o, r, { t, dur: 0.008, f: 2800, q: 0.7, g: 0.22 * g });
};
const paper = (o: Buf, r: Rng, t: number, d: number, g: number, up = true): void => {
  noise(o, r, { t, dur: d, f: (u) => (up ? lerp(2300, 5200, u) : lerp(4800, 2200, u)), q: 0.7, g: 0.6 * g, env: (u) => swell(u) * (0.75 + 0.25 * Math.sin(u * 40)) });
  crackle(o, r, { t, dur: d, n: Math.round(d * 160), f: [2200, 7000], tau: [0.0006, 0.002], g: 0.4 * g });
};
export function uiTick(v: number, r: Rng): Buf { const o = secs(0.12); wood(o, r, 0.001, [880, 940, 820][v], 0.016, 1); return o; }
export function uiOpen(v: number, r: Rng): Buf { const o = secs(0.34); paper(o, r, 0.002, 0.2, 1, v === 0); wood(o, r, 0.19, 620, 0.014, 0.35); return o; }
export function uiGood(_v: number, r: Rng): Buf { const o = secs(0.6); wood(o, r, 0.001, 587.3, 0.055, 0.9); wood(o, r, 0.095, 880, 0.075, 1); return o; }
export function uiBad(_v: number, r: Rng): Buf { const o = secs(0.5); wood(o, r, 0.001, 311.1, 0.045, 1); wood(o, r, 0.13, 233.1, 0.06, 1); thud(o, 0.13, 120, 80, 0.03, 0.4); return o; }
export function countdown(_v: number, r: Rng): Buf { const o = secs(0.3); wood(o, r, 0.001, 659.3, 0.03, 1); modal(o, 0.001, [[1977, 0.012, 0.35], [329.6, 0.03, 0.4]], 0.8); return o; }
export function stamp(v: number, r: Rng): Buf {
  const o = secs(0.34), p = [1, 0.92][v];
  thud(o, 0.002, 165 * p, 72, 0.035, 1.1); noise(o, r, { t: 0.002, dur: 0.05, f: 1500, q: 0.5, mode: 'lp', g: 1.3 });
  modal(o, 0.002, [[262 * p, 0.035, 0.9], [455 * p, 0.022, 0.7], [1020 * p, 0.008, 0.4]], 0.9);
  paper(o, r, 0.09, 0.12, 0.35, false);
  return o;
}

/** A bar over a hollow: the wood from above, given time to finish its sentence. */
const bar = (o: Buf, r: Rng, t: number, f: number, tau: number, g: number): void => {
  modal(o, t, [[f, tau, 1], [f * 3.93, tau * 0.22, 0.2], [f * 9.2, tau * 0.05, 0.07]], g, 0.0015);
  noise(o, r, { t, dur: 0.014, f: 1100, q: 0.7, g: 0.16 * g });
};
/** Part of a job: a step up, and the door left open. */
export function choreStep(_v: number, r: Rng): Buf { const o = secs(0.75); bar(o, r, 0.001, 440, 0.13, 0.75); bar(o, r, 0.1, 587.3, 0.17, 0.9); return o; }
/** A whole one: the win, played by somebody who does not want to be overheard. */
export function choreDone(_v: number, r: Rng): Buf {
  const o = secs(1.5);
  for (const [t, f, g] of [[0.001, 293.7, 0.55], [0.002, 440, 0.6], [0.11, 587.3, 0.75], [0.22, 740, 0.8], [0.36, 880, 0.95]] as const) bar(o, r, t, f, t > 0.3 ? 0.26 : 0.17, g);
  mix(o, pluck(62, r, 0.9, 0.42), 0.36, 0.35);
  return o;
}
/** Somebody, somewhere, has done something. Two low bars, and no more about it. */
export function barUp(_v: number, r: Rng): Buf { const o = secs(0.9); bar(o, r, 0.001, 293.7, 0.19, 0.9); bar(o, r, 0.075, 370, 0.21, 0.75); return o; }

// ---------------------------------------------------------------- stings
type Hit = readonly [number, number, number];
const strings = (o: Buf, r: Rng, hits: readonly Hit[], ring = 1.1): void => { for (const [t, m, g] of hits) mix(o, pluck(m, r, ring), t, g); };
const horn = (o: Buf, r: Rng, hits: readonly (readonly [number, number, number, number, number?])[]): void => { for (const [t, m, d, g, fall] of hits) mix(o, tuba(m, d, r, fall), t, g); };

/** A roll up the neck, oom-pah, and a bow. */
export function win(_v: number, r: Rng): Buf {
  const o = secs(3);
  strings(o, r, [[0, 62, 0.7], [0.08, 66, 0.7], [0.16, 69, 0.75], [0.24, 74, 0.8], [0.36, 78, 0.9], [0.48, 76, 0.7], [0.6, 74, 0.8],
    [0.96, 67, 0.5], [0.97, 71, 0.5], [0.98, 76, 0.7], [1.2, 69, 0.5], [1.21, 73, 0.5], [1.22, 79, 0.8], [1.56, 62, 0.6], [1.575, 66, 0.6], [1.59, 69, 0.6], [1.605, 74, 0.9], [1.95, 86, 0.5]], 1.25);
  horn(o, r, [[0.36, 38, 0.3, 0.9], [0.72, 45, 0.24, 0.7], [0.96, 43, 0.22, 0.8], [1.2, 45, 0.22, 0.85], [1.56, 38, 0.55, 1]]);
  for (const t of [0.72, 1.2, 1.56]) mix(o, block(0, r), t, 0.35);
  mix(o, block(1, r), 1.95, 0.5);
  return o;
}
/** Three steps down the cellar stairs and a sigh. */
export function lose(_v: number, r: Rng): Buf {
  const o = secs(3);
  horn(o, r, [[0, 45, 0.3, 0.85, 0.6], [0.38, 44, 0.3, 0.85, 0.6], [0.76, 43, 0.3, 0.9, 0.6], [1.14, 42, 1.15, 1, 3.2]]);
  strings(o, r, [[0.02, 69, 0.45], [0.4, 68, 0.45], [0.78, 67, 0.5], [1.16, 62, 0.4], [1.19, 66, 0.4], [1.22, 72, 0.5], [2.42, 61, 0.6]], 1);
  return o;
}
/** Everything stops: a low stab, a wrong chord, and ice. */
export function caught(_v: number, r: Rng): Buf {
  const o = secs(1.9);
  thud(o, 0.002, 180, 58, 0.09, 1); noise(o, r, { t: 0.002, dur: 0.05, f: 2000, q: 0.5, g: 0.8 });
  horn(o, r, [[0, 33, 0.9, 1.2], [0, 39, 0.75, 0.6]]);
  strings(o, r, [[0.004, 62, 0.6], [0.012, 65, 0.6], [0.02, 68, 0.6], [0.028, 71, 0.7]], 1.3);
  modal(o, 0.05, [[2217.5, 0.34, 1], [2349.3, 0.34, 0.9], [3322, 0.2, 0.3]], 0.09, 0.03);
  return o;
}
