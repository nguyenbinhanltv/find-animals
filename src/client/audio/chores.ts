// Work, and what it leaves behind. Evidence: a job can be heard, but never who is doing it,
// so there is no voice in here, not even a small one.
import type { Rng } from '../../shared/math.ts';
import { creak } from './beds.ts';
import { bubble, crackle, key, modal, noise, swell, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { one } from './foley.ts';

/** Seasoned timber, hit. */
export const plank = (o: Buf, r: Rng, t: number, p: number, g: number): void => {
  modal(o, t, [[152 * p, 0.08, 1], [247 * p, 0.055, 0.8], [418 * p, 0.032, 0.55], [733 * p, 0.018, 0.4], [1290 * p, 0.008, 0.25]], g);
  noise(o, r, { t, dur: 0.03, f: 1700, q: 0.5, g: 0.9 * g });
};
const soil = (o: Buf, r: Rng, t: number, d: number, n: number, g: number): void => crackle(o, r, { t, dur: d, n, f: [420, 2600], tau: [0.0015, 0.005], g, skew: 1.5, env: (u) => 1 - 0.7 * u });

// ---------------------------------------------------------------- strokes: short, and repeated while it lasts
/** Teeth, back and forth across something that does not want to. */
export const gnaw = one(0.36, (o, r, v) => {
  const p = [1, 1.1, 0.92, 1.04][v], n = [3, 2, 3, 4][v], gap = 0.31 / n;
  for (let i = 0; i < n; i++) {
    const t = 0.003 + i * gap, k = p * (i % 2 ? 0.85 : 1);
    noise(o, r, { t, dur: gap * 0.8, f: (u) => k * (1000 + 700 * u), q: 2.2, g: 1.1, env: swell });
    crackle(o, r, { t, dur: gap * 0.8, n: 20, f: [800 * k, 3600 * k], tau: [0.001, 0.0045], g: 0.75 });
    modal(o, t + gap * 0.5, [[520 * k, 0.014, 1], [860 * k, 0.009, 0.6]], 0.35);
  }
});
/** Two paws, and the earth flying out behind. */
export const dig = one(0.48, (o, r, v) => {
  const p = [1, 0.9, 1.1, 0.96][v];
  for (let i = 0; i < 2; i++) {
    const t = 0.003 + i * (0.13 + 0.015 * r.next());
    thud(o, t, 165 * p, 88, 0.018, 0.7);
    noise(o, r, { t, dur: 0.11, f: (u) => p * (1500 - 950 * u), q: 1, g: 1.5, env: (u) => Math.min(1, u * 6) * (1 - u) });
    soil(o, r, t, 0.11, 24, 0.6);
  }
  noise(o, r, { t: 0.25, dur: 0.14, f: 560 * p, q: 0.7, g: 0.5, env: swell }); soil(o, r, 0.24, 0.2, 22, 0.35);
});
/** Shoulder against timber; the timber is thinking about it. */
export const shove = one(0.55, (o, r, v) => {
  const p = [1, 0.92, 1.07][v];
  thud(o, 0.003, 132 * p, 64, 0.045, 0.7); noise(o, r, { t: 0.003, dur: 0.06, f: 500, q: 0.6, mode: 'lp', g: 1.2 });
  modal(o, 0.004, [[205 * p, 0.05, 1], [338 * p, 0.032, 0.6], [610 * p, 0.016, 0.35]], 0.5);
  creak(o, r, 0.09, 0.4, [0, 30 * p, 0.5, 54 * p, 1, 38 * p], 330 * p, 1.6);
  noise(o, r, { t: 0.1, dur: 0.26, f: (u) => 1500 - 600 * u, q: 0.8, g: 0.6, env: swell }); soil(o, r, 0.1, 0.3, 26, 0.35);
});
/** It sticks. */
const stuck = [[0, 52, 0.55, 118, 1, 150], [0, 96, 0.4, 60, 1, 128], [0, 44, 0.7, 100, 1, 74]] as const;
export const strain = one(0.62, (o, r, v) => {
  creak(o, r, 0.004, [0.56, 0.5, 0.58][v], stuck[v], [430, 480, 395][v], 1);
  modal(o, 0.004, [[260, 0.03, 1], [455, 0.02, 0.6]], 0.35);
});

// ---------------------------------------------------------------- what a finished job sounds like
/** Straw, a small hollow arrival, and a second one to be sure. */
export const egg = one(0.8, (o, r, v) => {
  const p = [1, 1.08, 0.94][v];
  noise(o, r, { t: 0.003, dur: 0.24, f: (u) => 2400 + 1200 * u, q: 0.6, g: 0.45, env: swell }); crackle(o, r, { t: 0.003, dur: 0.26, n: 40, f: [1700, 6000], tau: [0.0006, 0.003], g: 0.4 });
  for (const [t, g, k] of [[0.3, 1, 1], [0.41, 0.55, 1.07], [0.475, 0.3, 1.1]] as const) { modal(o, t, [[890 * p * k, 0.02, 1], [1720 * p * k, 0.011, 0.7], [3050 * p * k, 0.005, 0.4]], g); thud(o, t, 260, 170, 0.012, 0.5 * g); }
  crackle(o, r, { t: 0.42, dur: 0.25, n: 16, f: [1900, 5600], tau: [0.0006, 0.002], g: 0.25 });
});
/** The bed lets go of a carrot one root hair at a time, and then all at once. */
export const pluck = one(0.6, (o, r, v) => {
  const p = [1, 0.9, 1.1][v], t = [0.19, 0.23, 0.16][v];
  crackle(o, r, { t: 0.003, dur: t, n: 34, f: [600, 3000], tau: [0.001, 0.004], g: 0.65, skew: 0.5, env: (u) => 0.3 + 0.7 * u });
  noise(o, r, { t: 0.003, dur: t + 0.02, f: (u) => p * (320 + 900 * u * u), q: 3, g: 1.4, env: (u) => u * u });
  bubble(o, t, 390 * p, 1.7, 0.024, 1.5); noise(o, r, { t, dur: 0.05, f: 1500 * p, q: 0.8, g: 1.1 }); thud(o, t, 210 * p, 96, 0.022, 0.8);
  soil(o, r, t + 0.02, 0.28, 46, 0.5);
});
/** A rope that had been holding a gate, and a gate that notices. */
export const snap = one(1.15, (o, r, v) => {
  const p = [1, 0.93][v];
  crackle(o, r, { t: 0.003, dur: 0.15, n: 16, f: [1200, 4200], tau: [0.001, 0.003], g: 0.5, skew: 0.6 });
  noise(o, r, { t: 0.16, dur: 0.045, f: 2600, q: 0.5, g: 2 }); modal(o, 0.16, [[176 * p, 0.12, 1], [353 * p, 0.07, 0.8], [531 * p, 0.045, 0.6], [1240 * p, 0.012, 0.6]], 1);
  noise(o, r, { t: 0.165, dur: 0.13, f: (u) => 900 + 2400 * u, q: 1.4, g: 0.5, env: swell });
  let t = 0.33;
  for (let i = 0; i < 5; i++) { plank(o, r, t, p * (1.5 + 0.12 * (i % 2)), 0.6 - 0.1 * i); modal(o, t + 0.006, [[1130 * p, 0.05, 1], [1870 * p, 0.03, 0.6], [2960 * p, 0.018, 0.4]], 0.16 - 0.025 * i); t += 0.155 - 0.018 * i; }
});
/** Creak, crack, and the long moment before the ground. */
export const topple = one(1.55, (o, r, v) => {
  const p = [1, 0.9][v];
  creak(o, r, 0.003, 0.46, [0, 34, 0.6, 72, 1, 118], 360 * p, 1.9);
  for (const [t, g] of [[0.36, 0.7], [0.45, 1.4]] as const) { noise(o, r, { t, dur: 0.03, f: 2300, q: 0.5, g: 1.6 * g }); modal(o, t, [[610 * p, 0.018, 1], [1180 * p, 0.01, 0.7]], g); }
  noise(o, r, { t: 0.5, dur: 0.34, f: (u) => 420 + 700 * u, q: 0.9, g: 0.5, env: (u) => u * u * Math.min(1, (1 - u) * 9) });
  thud(o, 0.84, 128 * p, 48, 0.085, 1.2); plank(o, r, 0.84, 0.85 * p, 0.9); noise(o, r, { t: 0.84, dur: 0.14, f: 620, q: 0.5, mode: 'lp', g: 1.6 });
  plank(o, r, 1.01, 0.98 * p, 0.4); thud(o, 1.01, 110, 60, 0.04, 0.5); soil(o, r, 0.85, 0.55, 60, 0.45);
});
/** More keys than the farm has doors. */
export const jingle = one(0.95, (o, r, v) => {
  const n = [11, 13, 9][v], p = [1, 1.06, 0.95][v], keys = [2310, 2870, 3420, 3980, 4730, 5660];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.7 * r.next()) / n, f = keys[Math.floor(r.next() * 6)] * p * (1 + 0.02 * r.next()), g = key(u, [0, 0.9, 0.2, 0.6, 0.45, 1, 1, 0.35]) * (0.6 + 0.4 * r.next());
    modal(o, 0.003 + 0.6 * u, [[f, 0.055, 1], [f * 1.47, 0.035, 0.5], [f * 0.52, 0.02, 0.25]], 0.5 * g, 0.0003);
  }
  noise(o, r, { t: 0.003, dur: 0.02, f: 3200, q: 0.8, g: 0.4 }); modal(o, 0.003, [[690 * p, 0.02, 1]], 0.3);
});
/** Iron tongue, iron mouth, and a gate that has been waiting for this. */
export const latch = one(1.3, (o, r, v) => {
  const p = [1, 0.94][v], clack = (t: number, g: number, k: number): void => {
    modal(o, t, [[760 * p * k, 0.03, 1], [1390 * p * k, 0.022, 0.8], [2260 * p * k, 0.014, 0.6], [3710 * p * k, 0.007, 0.4]], 0.8 * g); noise(o, r, { t, dur: 0.018, f: 2900, q: 0.6, g: 0.9 * g }); thud(o, t, 210, 110, 0.016, 0.6 * g);
  };
  clack(0.003, 0.7, 1.1); clack(0.085, 1, 0.92); clack(0.13, 0.4, 1.2);
  creak(o, r, 0.26, 0.72, [0, 58, 0.45, 104, 0.75, 84, 1, 60], 700 * p, 0.9);
  plank(o, r, 1.02, 1.25 * p, 0.55); clack(1.03, 0.25, 0.85);
});
/** Something at the bottom changes hands, and the lake burps. */
export const bubbles = one(1.35, (o, r, v) => {
  const p = [1, 0.9, 1.1][v], n = [15, 17, 13][v];
  for (let i = 0; i < n; i++) { const u = i / n; bubble(o, 0.01 + 0.72 * u + 0.035 * r.next(), p * (210 + 380 * u + 130 * r.next()), 1, 0.032 - 0.014 * u, 0.55 + 0.45 * Math.sin(Math.PI * u)); }
  noise(o, r, { t: 0.78, dur: 0.24, f: (u) => 2600 - 1300 * u, q: 0.6, g: 0.9, env: (u) => Math.min(1, u * 7) * (1 - u) ** 1.4 });
  for (let i = 0; i < 7; i++) bubble(o, 0.86 + 0.34 * r.next(), p * r.range(900, 1900), 0.6, 0.009, 0.4);
});
/** One last armful of earth on top, patted. */
export const heap = one(1, (o, r, v) => {
  const p = [1, 0.9, 1.09][v];
  noise(o, r, { t: 0.003, dur: 0.4, f: (u) => p * (900 - 560 * u), q: 0.6, g: 1.2, env: (u) => Math.min(1, u * 5) * (1 - u) });
  soil(o, r, 0.003, 0.52, 95, 0.6);
  for (const [t, g] of [[0.42, 1], [0.61, 0.8]] as const) { thud(o, t, 148 * p, 72, 0.04, 1.1 * g); noise(o, r, { t, dur: 0.06, f: 700 * p, q: 0.6, g: 1.3 * g }); soil(o, r, t, 0.16, 14, 0.35 * g); }
});
/** A tonne of hay, persuaded. */
export const groan = one(1.95, (o, r, v) => {
  const p = [1, 0.92][v];
  creak(o, r, 0.003, 0.95, [0, 22, 0.35, 46, 0.65, 36, 1, 62], 240 * p, 2.6); creak(o, r, 0.3, 0.95, [0, 34, 0.5, 70, 1, 48], 410 * p, 1.7);
  noise(o, r, { t: 0.45, dur: 1.1, f: (u) => 380 + 160 * Math.sin(u * 19), q: 0.7, g: 0.9, env: swell }); soil(o, r, 0.5, 0.95, 80, 0.4);
  thud(o, 1.42, 112 * p, 52, 0.07, 0.7); plank(o, r, 1.42, 0.78 * p, 0.45); modal(o, 1.43, [[640 * p, 0.06, 1], [1015 * p, 0.04, 0.6]], 0.2); plank(o, r, 1.6, 0.9 * p, 0.16);
});

// ---------------------------------------------------------------- all over the farm
/** Brass on a post, rope in the teeth: small, bright and in a great hurry. The cart's bell is its grandfather. */
export const ring = one(2.9, (o, r) => {
  const f = 1108.7, parts: [number, number, number][] = [
    [0.5, 0.34, 0.16], [1, 0.62, 1], [1.0045, 0.55, 0.5], [1.22, 0.26, 0.3], [1.53, 0.24, 0.3], [2.03, 0.3, 0.62], [2.038, 0.26, 0.25], [2.74, 0.17, 0.34], [3.86, 0.1, 0.24], [5.2, 0.055, 0.15],
  ];
  [0, 0.17, 0.33, 0.5, 0.67, 0.85, 1.05].forEach((t, i) => {
    const g = [0.85, 0.75, 1, 0.8, 1, 0.78, 0.9][i], far = i % 2;
    // The clapper hits the other lip on the way back.
    modal(o, 0.003 + t, parts.map(([k, d, a]) => [f * k, d, a * (far && k > 1.9 ? 0.6 : 1)]), g * 0.42, 0.0005);
    noise(o, r, { t: 0.003 + t, dur: 0.01, f: 4200, q: 0.7, g: 0.5 * g });
  });
});
/** Down a hole that is exactly one rabbit wide. */
export const burrow = one(0.95, (o, r, v) => {
  const p = [1, 0.92, 1.08][v];
  for (let i = 0; i < 4; i++) { const t = 0.003 + i * 0.062; noise(o, r, { t, dur: 0.055, f: (u) => p * (1900 - 1000 * u), q: 0.9, g: 1, env: (u) => Math.min(1, u * 6) * (1 - u) }); soil(o, r, t, 0.06, 12, 0.5); }
  noise(o, r, { t: 0.22, dur: 0.34, f: (u) => p * (1100 * (1 - u) ** 1.5 + 170), q: 2.4, g: 1.7, env: swell });
  thud(o, 0.44, 138 * p, 66, 0.05, 1); soil(o, r, 0.4, 0.45, 42, 0.45);
});
/** Four rungs, one of them overdue. */
export const ladder = one(1.15, (o, r, v) => {
  for (let i = 0; i < 4; i++) {
    const t = 0.003 + i * 0.27 + 0.02 * r.next(), p = [1, 1.09, 0.95, 1.05][(i + v) % 4];
    plank(o, r, t, 1.55 * p, 0.8); thud(o, t, 150 * p, 84, 0.022, 0.7); noise(o, r, { t: t + 0.09, dur: 0.08, f: 1900, q: 0.8, g: 0.25, env: swell });
    if (i === 1 + v) creak(o, r, t + 0.03, 0.2, [0, 70, 1, 112], 560, 0.5);
  }
});
