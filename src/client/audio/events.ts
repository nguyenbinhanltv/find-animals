// What happens to the whole yard. Everybody hears the same, whoever it hits, so there is
// no animal in here that could be somebody: a fox, a cook, and a great many stomachs.
import { TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { growl } from './animals.ts';
import { creak } from './beds.ts';
import { plank } from './chores.ts';
import { bubble, crackle, key, loopify, mix, modal, noise, osc, repitch, secs, SR, Svf, swell, thud, tinny } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { one, wingbeat } from './foley.ts';
import { sing } from './voice.ts';
import type { Script } from './voice.ts';

const set4 = (a: [number, number, number, number], p: number, q: number, r: number, s: number): void => { a[0] = p; a[1] = q; a[2] = r; a[3] = s; };
/** A pitch that goes wherever it likes, with overtones h. f and a are asked for the second. */
function line(o: Buf, t0: number, d: number, f: (t: number) => number, a: (t: number) => number, h: readonly number[], g = 1): void {
  const i0 = Math.round(t0 * SR), n = Math.min(Math.round(d * SR), o.length - i0);
  let ph = 0, v = 0, dv = 0, w = 0;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) { w = f(i / SR) / SR; dv = (a((i + 32) / SR) - v) / 32; }
    v += dv; ph += w;
    let s = 0;
    for (let k = 0; k < h.length; k++) s += osc((k + 1) * ph) * h[k];
    o[i0 + i] += s * v * g;
  }
}
/** Round metal: pans, lids, things that were hanging on the cart. */
const pan = (o: Buf, r: Rng, t: number, f: number, tau: number, g: number): void => {
  modal(o, t, [[f, tau, 0.8], [f * 1.58, tau * 0.8, 1], [f * 2.24, tau * 0.55, 0.7], [f * 2.92, tau * 0.4, 0.5], [f * 4.13, tau * 0.22, 0.35]], g, 0.0004);
  noise(o, r, { t, dur: 0.012, f: 4200, q: 0.6, g: 0.9 * g });
};
/** Whatever is round and has been dropped talks faster and faster until it lies. */
const settle = (o: Buf, r: Rng, t: number, gap: number, n: number, hit: (t: number, g: number, i: number) => void): void => { for (let i = 0; i < n; i++) { hit(t, 1 - 0.75 * i / n, i); t += gap * (1 - 0.86 * i / n) * (1 + 0.08 * r.next()); } };

// ---------------------------------------------------------------- the loudspeaker on its pole
/** Ahem. Squeal. Ding-dong, on the second beat of whatever it is going to play, less what it takes to be told. */
export const speaker = one(1.9, (o, r) => {
  thud(o, 0.003, 260, 90, 0.03, 1.1); noise(o, r, { t: 0.003, dur: 0.03, f: 2400, q: 0.5, g: 1.2 });
  crackle(o, r, { t: 0.01, dur: 0.5, n: 26, f: [900, 4200], tau: [0.0006, 0.003], g: 0.6 });
  for (const [t, d, p, g] of [[0.05, 0.13, 1, 0.8], [0.22, 0.2, 0.86, 1]] as const) {
    noise(o, r, { t, dur: 0.05, f: 1300 * p, q: 1, g: 1.1 * g });
    sing(o, t + 0.015, { dur: d, at(s, f) { const u = s / d; f.f0 = p * key(u, [0, 128, 0.3, 150, 1, 96]); f.amp = g * key(u, [0, 0, 0.1, 1, 0.5, 0.7, 1, 0]); f.buzz = 0.5; f.breath = 0.6; f.flutter = 0.9; f.rough = 0.5; f.jitter = 0.06; f.tilt = 3000; f.low = 0.3; set4(f.F, 480, 1050, 2300, 3300); } }, r, 0.9);
  }
  // Too close to its own microphone; then somebody takes a step back.
  line(o, 0.21, 0.31, (t) => 1745 + 60 * t, (t) => 0.42 * (t / 0.27) ** 3 * Math.min(1, Math.max(0, (0.31 - t) * 30)), [1, 0.2, 0.1]);
  for (const [t, f] of [[0.54, 740], [0.84, 587.3]] as const) { modal(o, t, [[f, 0.3, 1], [f * 1.004, 0.28, 0.5], [f * 2.01, 0.16, 0.4], [f * 3.02, 0.08, 0.22], [f * 5.4, 0.02, 0.15]], 0.5, 0.0015); noise(o, r, { t, dur: 0.01, f: 2200, q: 0.8, g: 0.3 }); }
  tinny(o, 260, 3900, 1.5);
});

// ---------------------------------------------------------------- three o'clock
/** The big one in the barn roof. It strikes once and thinks about it for five seconds. */
export const stroke = one(5.2, (o, r) => {
  const f = 146.8;
  modal(o, 0.002, ([[0.5, 1.5, 0.55], [0.501, 1.35, 0.28], [1, 1.15, 0.7], [1.0035, 1.05, 0.4], [1.245, 0.8, 0.45], [1.5, 0.6, 0.4], [2, 0.95, 1.25], [2.006, 0.85, 0.65], [2.51, 0.5, 0.6], [3.01, 0.45, 0.75], [4.08, 0.27, 0.55], [5.3, 0.15, 0.36], [6.7, 0.08, 0.22]] as const).map(([k, d, a]) => [f * k, d, a] as const), 0.5, 0.003);
  // Leather, iron, and a beam that takes the weight.
  thud(o, 0.002, 250, 82, 0.05, 0.9); noise(o, r, { t: 0.002, dur: 0.05, f: 1500, q: 0.5, g: 0.8 }); noise(o, r, { t: 0.002, dur: 0.25, f: 480, q: 0.7, g: 0.5 });
});
/** Open. And now nobody breathes until it shuts, one and a half seconds later to the tick. */
export const exposure = one(2.25, (o, r) => {
  const SHUT = 1.5, slab = (t: number, g: number, k: number): void => {
    thud(o, t, 190 * k, 58, 0.055, 1.3 * g); noise(o, r, { t, dur: 0.035, f: 2500 * k, q: 0.5, g: 1.9 * g });
    modal(o, t, [[405 * k, 0.035, 1], [880 * k, 0.026, 0.9], [1620 * k, 0.018, 0.8], [3050 * k, 0.009, 0.6]], g);
  };
  slab(0.002, 0.6, 1.3); slab(0.062, 1.1, 0.94); modal(o, 0.07, [[1310, 0.16, 0.5], [1985, 0.11, 0.35]], 0.25);
  // Clockwork: every second tooth a little shorter, and winding up towards the end.
  for (let i = 0; i < 21; i++) { const t = 0.17 + i * 0.0625, u = i / 20, k = (i % 2 ? 1.16 : 1) * (1 + 0.12 * u); modal(o, t, [[1180 * k, 0.008, 1], [2490 * k, 0.005, 0.7], [610 * k, 0.012, 0.5]], 0.3 + 0.14 * u); noise(o, r, { t, dur: 0.006, f: 3600, q: 0.7, g: 0.3 }); }
  line(o, 0.1, SHUT - 0.1, (t) => 150 + 34 * t, (t) => 0.13 * Math.min(1, t * 9) * Math.min(1, (SHUT - 0.1 - t) * 20), [1, 0.7, 0.5, 0.4, 0.2, 0.25]);
  slab(SHUT, 1.15, 0.9); slab(SHUT + 0.055, 0.5, 1.2);
  modal(o, SHUT + 0.13, [[2349.3, 0.19, 1], [2358, 0.17, 0.5], [6340, 0.04, 0.3]], 0.2, 0.0004);
});

// ---------------------------------------------------------------- mains
/** Fifty hertz, twice a beat, as heard through a tin roof. */
const MAINS = [1, 0.85, 0.5, 0.62, 0.3, 0.34, 0.16, 0.2, 0.1, 0.1] as const;
const contact = (o: Buf, r: Rng, t: number, g: number): void => { thud(o, t, 230, 74, 0.045, 1.2 * g); noise(o, r, { t, dur: 0.03, f: 1900, q: 0.5, g: 1.6 * g }); modal(o, t, [[340, 0.045, 1], [760, 0.03, 0.8], [1480, 0.016, 0.6]], 0.9 * g); crackle(o, r, { t, dur: 0.09, n: 14, f: [2400, 7500], tau: [0.0004, 0.002], g: 0.6 * g, skew: 2 }); };
/** It flickers twice, as the light does; then the switch, and everything runs down. */
export const powerOff = one(2.7, (o, r) => {
  const OFF = 0.7;
  line(o, 0, 2.6, (t) => 100 * key(t, [OFF, 1, 1.15, 0.72, 1.75, 0.4, 2.6, 0.2]), (t) => 0.34 * key(t, [0, 0.15, 0.17, 0.25, 0.2, 1, 0.57, 1, 0.6, 0.3, 0.68, 0.35, 0.7, 1, 1.2, 0.75, 2, 0.4, 2.6, 0]), MAINS);
  for (const t of [0.004, 0.2, 0.6]) { noise(o, r, { t, dur: 0.05, f: 3200, q: 0.5, g: 0.5 }); crackle(o, r, { t, dur: 0.08, n: 10, f: [2000, 7000], tau: [0.0004, 0.002], g: 0.45, skew: 1.5 }); }
  contact(o, r, OFF, 1);
  // The old refrigerator shakes itself and is still.
  settle(o, r, 1.72, 0.1, 4, (t, g) => { thud(o, t, 120, 64, 0.03, 0.5 * g); modal(o, t, [[270, 0.03, 1], [455, 0.02, 0.6]], 0.3 * g); });
});
export const powerOn = one(2, (o, r) => {
  contact(o, r, 0.003, 1); contact(o, r, 0.07, 0.35);
  line(o, 0.02, 1.9, (t) => 100 * key(t, [0, 0.3, 0.55, 0.96, 0.75, 1.02, 0.95, 1]), (t) => 0.34 * key(t, [0, 0, 0.1, 0.5, 0.7, 1, 1, 0.8, 1.9, 0]), MAINS);
  // Tubes, one after another: plink, plink-plink.
  for (const [t, f] of [[0.3, 2960], [0.47, 3520], [0.53, 3320], [0.78, 2640]] as const) { modal(o, t, [[f, 0.04, 1], [f * 1.52, 0.025, 0.6], [f * 2.3, 0.01, 0.3]], 0.3, 0.0003); noise(o, r, { t, dur: 0.02, f: 5200, q: 0.7, g: 0.3 }); }
});

// ---------------------------------------------------------------- visitors
/** Somebody in another galaxy has bought a musical saw and is very pleased with it. */
const SAW = [1, 0.3, 0.14, 0.05] as const;
/** The note it hovers on; all gestures leave from here or arrive here. */
const HOVER = 415;
/** The sound of one turn of the thing, 4 s, hovering. */
export function saucer(_r: Rng): Buf {
  const L = 4, X = 0.25, STEP = 25, n = Math.round(L * SR), pre = Math.round(X * SR), x = new Float32Array(n), mouth = new Svf(900, 2.2), belly = new Svf(190, 1);
  // Everything turns a whole number of times, and the pitch is trimmed until the phase does, too.
  // The run-up is the end of the last turn, so that the filters have nothing to get used to.
  const f = (t: number): number => HOVER * 2 ** (0.1 * Math.sin(TAU * 22 * t / L) + 0.17 * Math.sin(TAU * t / L) + 0.05 * Math.sin(TAU * 3 * t / L));
  let all = 0, last = 0, w = 0, a = 0;
  for (let i = 0; i < n; i += STEP) { const d = f(i / SR) * STEP / SR; all += d; if (i >= n - pre) last += d; }
  const trim = Math.round(all) / all;
  let ph = -last * trim;
  for (let i = -pre; i < n; i++) {
    const t = i / SR;
    if ((i + pre) % STEP === 0) { w = f(t) * trim / SR; a = 0.7 + 0.3 * Math.sin(TAU * 9 * t / L); mouth.set(900 + 520 * Math.sin(TAU * 6 * t / L), 2.2); }
    const p = ph, s = osc(p) + 0.45 * osc(2 * p) + 0.3 * osc(3 * p) + 0.14 * osc(5 * p), hum = osc(110 * (t + X)) + 0.6 * osc(165 * (t + X)), y = (s * 0.4 + mouth.bp(s)) * a + belly.lp(hum) * 0.3 * (0.6 + 0.4 * Math.sin(TAU * 36 * t / L));
    ph += w;
    if (i >= 0) x[i] = y;
  }
  return x;
}
/** Down it comes, waving. */
export const saucerIn = one(3.3, (o, r) => {
  line(o, 0.01, 3.2, (t) => HOVER * 2 ** (key(t, [0, 1.75, 1.5, 0.9, 2.5, -0.14, 2.9, 0.04, 3.2, 0]) + 0.13 * Math.sin(TAU * (7.5 - 0.6 * t) * t)), (t) => key(t, [0, 0, 0.7, 0.7, 2, 1, 2.6, 0.8, 3.2, 0]), SAW);
  noise(o, r, { t: 0.01, dur: 2.9, f: (u) => 2400 - 1700 * u, q: 1.4, g: 0.5, env: (u) => swell(u) * (0.65 + 0.35 * Math.sin(u * 150)) });
});
/** Hold on to your hat: up, up, up, and pop. */
export const saucerLift = one(2.5, (o, r) => {
  thud(o, 0.003, 420, 120, 0.05, 0.8); noise(o, r, { t: 0.003, dur: 0.2, f: (u) => 600 + 2200 * u, q: 1.2, g: 0.8, env: swell });
  line(o, 0.05, 2.1, (t) => 262 * 2 ** (2 * key(t / 2.1, [0, 0, 0.3, 0.2, 1, 1]) + 0.09 * Math.sin(TAU * (5 + 2.2 * t) * t)), (t) => key(t, [0, 0, 0.12, 0.8, 1.7, 1, 2.02, 0.9, 2.1, 0]), SAW, 0.85);
  // Bubbles in a straw.
  for (let i = 0; i < 24; i++) { const u = i / 24; bubble(o, 0.1 + 1.95 * u + 0.02 * r.next(), 420 * 2 ** (1.9 * u) * (i % 2 ? 1.26 : 1), 0.5, 0.022, 0.32); }
  bubble(o, 2.17, 620, 1.5, 0.03, 1.1); noise(o, r, { t: 2.17, dur: 0.03, f: 1900, q: 0.8, g: 0.6 });
});
/** It has lost interest: down a slide whistle for as long as three metres take, and boing. */
export const saucerDrop = one(1.6, (o, r) => {
  const DOWN = 0.62;
  noise(o, r, { t: 0.003, dur: 0.02, f: 2600, q: 0.7, g: 0.6 });
  line(o, 0.005, DOWN, (t) => 1480 * 2 ** (-2.7 * (t / DOWN) ** 1.3 + 0.03 * Math.sin(TAU * 11 * t)), (t) => key(t, [0, 0, 0.03, 0.9, 0.53, 0.8, DOWN, 0]), [1, 0.18, 0.08]);
  thud(o, DOWN, 170, 62, 0.05, 1.1); noise(o, r, { t: DOWN, dur: 0.12, f: 900, q: 0.5, g: 0.9 });
  line(o, DOWN + 0.01, 0.75, (t) => 300 * 2 ** (1.0 * Math.sin(TAU * 10.5 * t) * Math.exp(-4.5 * t) + 0.3 * t), (t) => 0.75 * key(t, [0, 0, 0.012, 1, 0.75, 0]) * Math.exp(-2.2 * t), [1, 0.5, 0.35, 0.15, 0.1]);
  crackle(o, r, { t: DOWN + 0.02, dur: 0.35, n: 22, f: [1500, 5200], tau: [0.0008, 0.003], g: 0.3, skew: 1.6 });
});
/** Two turns to get going, and then it is a star. */
export const saucerOut = one(2.5, (o, r) => {
  line(o, 0.005, 1.55, (t) => HOVER * 2 ** (key(t, [0, 0, 0.5, 0.15, 0.75, -0.2, 1.5, 2.7]) + 0.12 * Math.sin(TAU * (6 + 3.5 * t) * t)), (t) => key(t, [0, 0, 0.08, 0.9, 0.9, 1, 1.25, 0.6, 1.55, 0]), SAW);
  noise(o, r, { t: 0.55, dur: 1, f: (u) => 500 + 4200 * u * u, q: 1.1, g: 0.9, env: (u) => u * u * (1 - u) * 5.5 });
  for (const [t, f, g] of [[1.52, 2349.3, 0.3], [1.62, 3520, 0.34], [1.72, 2960, 0.16]] as const) modal(o, t, [[f, 0.16, 1], [f * 1.005, 0.15, 0.6], [f * 2.02, 0.06, 0.25]], g, 0.001);
});

// ---------------------------------------------------------------- the fox
/** Higher than any dog, hoarse, and through the nose. */
const yip = (p: number, d: number): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 480, 0.22, 905, 0.5, 830, 1, 430]); v.amp = key(u, [0, 0, 0.08, 1, 0.5, 0.95, 0.75, 0.5, 1, 0]);
    v.buzz = 0.5; v.breath = 0.5; v.flutter = 0.6; v.rough = 0.62; v.jitter = 0.05; v.tilt = 7500; v.low = 0;
    set4(v.F, key(u, [0, 520, 0.25, 1150, 1, 620]), key(u, [0, 1500, 0.25, 2150, 1, 1500]), 3150, 4400); set4(v.B, 150, 190, 300, 480); set4(v.G, 0.8, 1, 0.6, 0.25);
  },
});
/** Three short ones and a question. */
export const yap = one(1.15, (o, r, v) => {
  const beats = [[[0, 1, 0.13], [0.19, 1.06, 0.12], [0.37, 0.98, 0.14], [0.66, 1.16, 0.2]], [[0, 1.05, 0.12], [0.17, 1.1, 0.12], [0.34, 1.02, 0.17]], [[0, 0.95, 0.14], [0.21, 1, 0.13], [0.41, 1.04, 0.12], [0.58, 1, 0.12], [0.76, 0.92, 0.19]]][v];
  beats.forEach(([t, p, d], i) => sing(o, 0.004 + t, yip(p, d), r, 1 - 0.07 * i));
});
/** Breath and four light feet, six strides in 1.5 s. It is enjoying itself. */
export function trot(r: Rng): Buf {
  const L = 1.5, x = secs(L), wrap = (t: number, d: number, f: (s: Buf) => void): void => { const s = secs(d), at = (t + L) % L; f(s); mix(x, s, at); if (at + d > L) mix(x, s.slice(Math.round((L - at) * SR)), 0); };
  for (let i = 0; i < 6; i++) {
    const t = i * L / 6;
    for (const [dt, g, p] of [[0, 1, 1], [0.045, 0.7, 1.15], [0.11, 0.85, 0.9], [0.15, 0.55, 1.08]] as const) wrap(t + dt + 0.006 * r.next(), 0.07, (s) => { noise(s, r, { t: 0, dur: 0.035, f: 680 * p, q: 0.8, g: 1.2 * g }); thud(s, 0, 210 * p, 120, 0.009, 0.5 * g); crackle(s, r, { t: 0.003, dur: 0.035, n: 5, f: [2200, 5800], tau: [0.0006, 0.002], g: 0.35 * g }); });
    wrap(t + 0.02, 0.13, (s) => { noise(s, r, { t: 0, dur: 0.115, f: (u) => 1700 - 400 * u, q: 1.5, g: 1.05, env: (u) => Math.min(1, u * 6) * (1 - u) }); noise(s, r, { t: 0, dur: 0.1, f: 3600, q: 1, g: 0.3, env: swell }); });
    wrap(t + 0.14, 0.12, (s) => noise(s, r, { t: 0, dur: 0.1, f: (u) => 2300 + 700 * u, q: 1.7, g: 0.6, env: swell }));
  }
  return x;
}
/** What it leaves behind: a great deal of wing, and then down, coming down. */
export const feathers = one(1.25, (o, r, v) => {
  const n = [8, 7, 9][v], gap = [0.058, 0.066, 0.052][v];
  noise(o, r, { t: 0.003, dur: 0.14, f: (u) => 800 + 2600 * u, q: 0.8, g: 1.1, env: swell });
  for (let i = 0; i < n; i++) wingbeat(o, r, 0.01 + i * gap * (1 + 0.15 * r.next()), key(i / n, [0, 0.9, 0.4, 1, 1, 0.45]));
  crackle(o, r, { t: 0.05, dur: 0.5, n: 46, f: [2200, 7000], tau: [0.0005, 0.002], g: 0.4, skew: 1.3 });
  for (let i = 0; i < 3; i++) noise(o, r, { t: 0.5 + i * 0.19, dur: 0.24, f: (u) => 3200 - 900 * u, q: 0.9, g: 0.2 - 0.05 * i, env: swell });
});

// ---------------------------------------------------------------- sprinklers
const pipe = (o: Buf, r: Rng, t: number, p: number, g: number): void => { modal(o, t, [[318 * p, 0.07, 1], [521 * p, 0.05, 0.8], [1120 * p, 0.03, 0.5], [1890 * p, 0.015, 0.4]], g); thud(o, t, 170, 88, 0.025, 0.6 * g); noise(o, r, { t, dur: 0.015, f: 2600, q: 0.7, g: 0.6 * g }); };
/** A tap that needs oil, a knock in the pipe, air, more air, and there it is. */
export const hissOn = one(1.5, (o, r, v) => {
  const p = [1, 1.08, 0.93][v];
  creak(o, r, 0.003, 0.24, [0, 130 * p, 0.5, 235 * p, 1, 190 * p], 1250 * p, 0.55); pipe(o, r, 0.27, p, 0.8);
  for (let i = 0; i < 4; i++) { const t = 0.3 + i * 0.075 + 0.02 * r.next(); noise(o, r, { t, dur: 0.055, f: 2300 * p + 500 * i, q: 0.9, g: 0.8 + 0.12 * i, env: (u) => Math.min(1, u * 5) * (1 - u) }); bubble(o, t, 380 * p, 1, 0.012, 0.5); }
  noise(o, r, { t: 0.6, dur: 0.88, f: (u) => p * (3000 + 2400 * Math.min(1, u * 3)), q: 0.5, g: 1, env: (u) => key(u, [0, 0, 0.2, 1, 0.5, 0.8, 1, 0]) });
});
/** The same backwards, and three drops that were late. */
export const hissOff = one(1.35, (o, r, v) => {
  const p = [1, 1.08, 0.93][v];
  noise(o, r, { t: 0.003, dur: 0.7, f: (u) => p * (4800 * (1 - u) ** 1.6 + 700), q: 0.6, g: 1, env: (u) => Math.min(1, u * 16) * (1 - u) ** 1.2 });
  pipe(o, r, 0.5, p * 0.94, 0.55);
  [0.76, 0.93, 1.16].forEach((t, i) => { bubble(o, t + 0.03 * r.next(), p * [880, 1040, 760][i], 0.7, 0.014, 0.55 - 0.12 * i); noise(o, r, { t, dur: 0.01, f: 3800, q: 0.8, g: 0.2 }); });
});
/** Tick, tick, tick round to the fence, and trrrrt, back again. 3.6 s. */
export function spray(r: Rng): Buf {
  const L = 3.6, X = 0.3, o = secs(L + X), jet = new Svf(5200, 0.5), fan = new Svf(2400, 0.7);
  for (let i = 0; i < o.length; i++) { const w = r.next() * 2 - 1; o[i] = jet.bp(w) * 0.3 + fan.bp(w) * 0.13; }
  const x = loopify(o, L), tick = (t: number, g: number, k: number): void => { noise(x, r, { t, dur: 0.045, f: 3400 * k, q: 0.8, g: 1.8 * g, env: (u) => Math.min(1, u * 12) * (1 - u) ** 2 }); modal(x, t, [[1480 * k, 0.012, 1], [2630 * k, 0.008, 0.7], [4300 * k, 0.004, 0.4]], 0.65 * g); };
  for (let i = 0; i < 14; i++) tick(0.02 + i * 0.196, 0.9 + 0.1 * (i % 2), 1);
  for (let i = 0; i < 11; i++) tick(2.78 + i * 0.068, 0.5, 1.22);
  // What comes down again.
  crackle(x, r, { t: 0, dur: L - 0.05, n: 150, f: [1100, 5200], tau: [0.001, 0.004], g: 0.16 });
  return x;
}

// ---------------------------------------------------------------- burnt rice
/** Lid off, lid down, and the cook has seen enough. */
export const lid = one(1.75, (o, r) => {
  noise(o, r, { t: 0.003, dur: 0.3, f: (u) => 1400 + 2200 * u, q: 0.6, g: 0.7, env: swell });
  pan(o, r, 0.02, 830, 0.16, 0.8);
  settle(o, r, 0.17, 0.125, 11, (t, g, i) => pan(o, r, t, i % 2 ? 655 : 612, 0.085 * (0.5 + 0.5 * g), 0.75 * g));
  for (const [t, p, d, g] of [[0.98, 1, 0.13, 1], [1.2, 0.92, 0.12, 0.85], [1.37, 0.84, 0.2, 0.7]] as const) {
    noise(o, r, { t, dur: 0.06, f: 1700 * p, q: 0.7, g: 1.9 * g });
    sing(o, t + 0.01, { dur: d, at(s, f) { const u = s / d; f.f0 = p * key(u, [0, 250, 0.2, 215, 1, 130]); f.amp = g * key(u, [0, 0, 0.08, 1, 0.4, 0.6, 1, 0]); f.buzz = 0.3; f.breath = 1.1; f.flutter = 0.7; f.rough = 0.5; f.jitter = 0.07; f.tilt = 4200; f.low = 0.2; set4(f.F, 640, 1350, 2500, 3500); set4(f.B, 130, 180, 260, 360); set4(f.G, 1, 0.8, 0.5, 0.25); } }, r, 1);
  }
});
/** Nobody in particular: everybody. */
export const rumble = one(3, (o, r) => {
  // A hundred stomachs are six stomachs of different sizes.
  [[0, 0.72, 0, 0.9], [1, 0.95, 0.1, 0.9], [2, 1.15, 0.22, 0.8], [0, 1.45, 0.36, 0.65], [2, 0.84, 0.5, 0.9], [1, 1.7, 0.75, 0.5]].forEach(([v, p, t, g]) => mix(o, repitch(growl(v, r), p), t, 0.8 * g));
  noise(o, r, { t: 0.05, dur: 2.3, f: (u) => 95 + 60 * Math.sin(Math.PI * u), q: 1.2, g: 3, env: (u) => swell(u) * (0.7 + 0.3 * Math.sin(u * 47)) });
  // And one that had not been asked.
  bubble(o, 2.62, 190, 1.4, 0.05, 0.55); bubble(o, 2.78, 310, 1.1, 0.03, 0.35);
});

// ---------------------------------------------------------------- the cart
/** It leans, it thinks better of it, too late. The wheel has other plans. */
export const crash = one(4.5, (o, r) => {
  creak(o, r, 0.003, 0.36, [0, 44, 0.5, 86, 1, 150], 420, 1.5);
  const B = 0.34;
  thud(o, B, 150, 44, 0.11, 1.7); noise(o, r, { t: B, dur: 0.3, f: (u) => 1900 - 1500 * u, q: 0.5, g: 1.9 });
  plank(o, r, B, 0.8, 1.2); plank(o, r, B + 0.08, 1.15, 0.8); plank(o, r, B + 0.2, 0.95, 0.6); plank(o, r, B + 0.47, 1.3, 0.3);
  ([[0.05, 540, 0.24, 0.7], [0.15, 905, 0.15, 0.55], [0.26, 700, 0.2, 0.65], [0.42, 1210, 0.11, 0.4], [0.56, 610, 0.18, 0.5], [0.79, 840, 0.14, 0.35]] as const).forEach(([t, f, tau, g]) => pan(o, r, B + t, f, tau, g));
  settle(o, r, 1.32, 0.13, 10, (t, g, i) => pan(o, r, t, i % 2 ? 498 : 472, 0.07, 0.3 * g));
  noise(o, r, { t: B + 0.1, dur: 1.3, f: 2300, q: 0.5, g: 0.4, env: (u) => Math.min(1, u * 6) * (1 - u) ** 1.5 }); crackle(o, r, { t: B + 0.08, dur: 1.5, n: 190, f: [1100, 5200], tau: [0.0012, 0.005], g: 0.45, skew: 1.6, env: (u) => 1 - 0.7 * u });
  // Off down the yard with a squeak at every turn, and then flat on its side.
  let t = 1.05;
  for (let i = 0; i < 9; i++) { const g = 1.5 - 0.11 * i, gap = 0.19 + 0.014 * i; thud(o, t, 112, 62, 0.035, 0.9 * g); modal(o, t, [[232, 0.04, 1], [398, 0.026, 0.6], [760, 0.012, 0.35]], 0.45 * g); if (i % 2) creak(o, r, t + 0.03, 0.13, [0, 190 - 7 * i, 0.5, 262 - 9 * i, 1, 205 - 7 * i], 1180, 0.32 * g); noise(o, r, { t, dur: gap, f: 640, q: 0.7, g: 0.35 * g, env: swell }); t += gap; }
  settle(o, r, t + 0.05, 0.17, 11, (at, g, i) => { thud(o, at, 138, 76, 0.03, g); modal(o, at, [[i % 2 ? 262 : 246, 0.045, 1], [431, 0.03, 0.7], [812, 0.014, 0.4]], 0.8 * g); });
});

// ---------------------------------------------------------------- the gust
/** From the far end of the field to this one. */
export const whoosh = one(3, (o, r) => {
  noise(o, r, { t: 0.01, dur: 2.9, f: (u) => 180 + 900 * swell(Math.min(1, u * 1.15)), q: 0.9, g: 2.4, mode: 'lp', env: (u) => key(u, [0, 0, 0.42, 1, 0.6, 0.85, 1, 0]) });
  noise(o, r, { t: 0.25, dur: 2.5, f: (u) => 620 + 560 * Math.sin(Math.PI * u) + 60 * Math.sin(u * 31), q: 13, g: 7, env: (u) => swell(u) ** 1.5 });
  noise(o, r, { t: 0.4, dur: 2.2, f: (u) => 3000 + 1600 * u, q: 0.6, g: 0.3, env: (u) => swell(u) * (0.7 + 0.3 * Math.sin(u * 70)) });
  crackle(o, r, { t: 0.5, dur: 1.9, n: 130, f: [1900, 7000], tau: [0.0005, 0.0025], g: 0.42, env: swell });
  // A shutter that has been meaning to for years.
  plank(o, r, 1.18, 1.35, 0.4); plank(o, r, 1.47, 1.28, 0.25);
});

// ---------------------------------------------------------------- small pleasures
/** Hehehehe, says the kazoo. */
export const prank = one(1.05, (o, r) => {
  ([[0, 587, 0.1], [0.125, 554, 0.1], [0.25, 523, 0.1], [0.375, 494, 0.1], [0.53, 659, 0.34]] as const).forEach(([t, f0, d], i) => {
    noise(o, r, { t: 0.004 + t, dur: 0.02, f: 1500, q: 0.8, g: 0.3 });
    sing(o, 0.006 + t, {
      dur: d,
      at(s, f) {
        const u = s / d, end = i === 4;
        f.f0 = f0 * (end ? 2 ** (key(u, [0, -0.25, 0.3, 0.15, 1, 0.42]) + 0.035 * Math.sin(TAU * 13 * s)) : key(u, [0, 0.93, 0.3, 1.06, 1, 0.9])); f.amp = key(u, [0, 0, 0.12, 1, end ? 0.8 : 0.5, 0.85, 1, 0]);
        f.buzz = 0.85; f.breath = 0.12; f.flutter = 0.7; f.rough = 0.28; f.jitter = 0.008; f.tilt = 9000; f.low = 0.1; set4(f.F, 720, 1420, 2700, 4100); set4(f.B, 170, 150, 260, 420); set4(f.G, 0.7, 1, 0.8, 0.4);
      },
    }, r);
  });
});
/** Yes, there. */
export const onBeat = one(0.22, (o, r) => { modal(o, 0.001, [[1174.7, 0.026, 1], [1786, 0.014, 0.5], [3054, 0.006, 0.35]], 1); modal(o, 0.004, [[2349.3, 0.03, 0.25]], 1); noise(o, r, { t: 0.001, dur: 0.008, f: 3400, q: 0.7, g: 0.35 }); });
/** Somewhere around there. The block has been out in the rain. */
export const offBeat = one(0.2, (o, r) => { modal(o, 0.001, [[415.3, 0.014, 1], [588, 0.009, 0.5], [262, 0.018, 0.5]], 1); thud(o, 0.001, 210, 120, 0.016, 0.7); noise(o, r, { t: 0.001, dur: 0.03, f: 520, q: 0.6, mode: 'lp', g: 0.8 }); });
/** Satin once over, once under, and tight. */
export const bow = one(0.85, (o, r, v) => {
  const p = [1, 1.09][v];
  for (const [t, d, f, g] of [[0.003, 0.17, 2700, 0.8], [0.21, 0.2, 3300, 1]] as const) { noise(o, r, { t, dur: d, f: (u) => p * (f + 2600 * u), q: 0.9, g, env: swell }); crackle(o, r, { t, dur: d, n: 26, f: [2600, 7800], tau: [0.0004, 0.0016], g: 0.35 * g }); }
  noise(o, r, { t: 0.41, dur: 0.12, f: (u) => p * (1350 + 1500 * u), q: 10, g: 2.1, env: (u) => u * (1 - u) ** 0.5 * 2.4 });
  noise(o, r, { t: 0.53, dur: 0.014, f: 2900, q: 0.6, g: 1.6 }); modal(o, 0.53, [[587.3 * p, 0.035, 0.8], [1174.7 * p, 0.03, 0.7], [2349 * p, 0.07, 0.35]], 0.7);
});
/** FOOMP, as in grandmother's wedding picture. The rubber bulb says "cheese" on the way back. */
export const groupShot = one(2.6, (o, r) => {
  modal(o, 0.002, [[1720, 0.01, 1], [3150, 0.006, 0.7], [690, 0.018, 0.8]], 0.9); noise(o, r, { t: 0.002, dur: 0.012, f: 3200, q: 0.6, g: 1 });
  thud(o, 0.018, 240, 48, 0.12, 1.8); noise(o, r, { t: 0.018, dur: 0.55, f: (u) => 5200 * (1 - u) ** 2 + 320, q: 0.5, g: 2.6, env: (u) => Math.min(1, u * 40) * (1 - u) ** 2.2 }); noise(o, r, { t: 0.018, dur: 0.3, f: 300, q: 0.6, mode: 'lp', g: 1.4 });
  crackle(o, r, { t: 0.06, dur: 1.5, n: 120, f: [2600, 9000], tau: [0.0005, 0.003], g: 0.45, skew: 2, env: (u) => 1 - 0.8 * u });
  for (const [t, f] of [[0.2, 2960], [0.33, 3950], [0.47, 3320]] as const) modal(o, t, [[f, 0.07, 1], [f * 1.58, 0.04, 0.5]], 0.13);
  modal(o, 0.66, [[1480, 0.01, 1], [2900, 0.006, 0.7]], 0.4);
  sing(o, 0.7, { dur: 0.62, at(t, f) { const u = t / 0.62; f.f0 = key(u, [0, 430, 0.2, 720, 0.6, 655, 1, 380]); f.amp = 0.6 * key(u, [0, 0, 0.12, 0.8, 0.35, 1, 0.75, 0.7, 1, 0]); f.buzz = 0.25; f.breath = 0.35; f.flutter = 0.3; f.rough = 0.05; f.jitter = 0.01; f.tilt = 6000; f.low = 0; set4(f.F, 340, key(u, [0, 1700, 0.25, 2350, 0.8, 2250, 1, 1500]), 3050, 4000); set4(f.B, 90, 150, 220, 400); set4(f.G, 0.8, 0.7, 0.5, 0.2); } }, r);
  noise(o, r, { t: 0.72, dur: 0.6, f: 3600, q: 0.8, g: 0.12, env: swell });
});
