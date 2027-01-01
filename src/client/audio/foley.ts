// Feet, feathers, mud and lunch.
import { clamp } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { bubble, crackle, decay, key, modal, noise, osc, secs, SR, swell, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { sing } from './voice.ts';

type Make = (v: number, r: Rng) => Buf;
export const one = (d: number, f: (o: Buf, r: Rng, v: number) => void): Make => (v, r) => { const o = secs(d); f(o, r, v); return o; };

// ---------------------------------------------------------------- steps
/** Two toes, hard ground. */
export const hoof = one(0.16, (o, r, v) => {
  const p = [1, 0.9, 1.1, 0.96][v];
  for (let i = 0; i < 2; i++) {
    const t = 0.002 + i * (0.014 + 0.006 * r.next()), g = i ? 0.7 : 1;
    modal(o, t, [[560 * p, 0.017, 1], [1130 * p, 0.01, 0.6], [1870 * p, 0.006, 0.35]], g * 0.8);
    noise(o, r, { t, dur: 0.03, f: 2300, q: 0.8, g: 0.5 * g });
  }
  thud(o, 0.002, 150 * p, 82, 0.022, 0.9);
  crackle(o, r, { t: 0.02, dur: 0.06, n: 7, f: [1500, 4200], tau: [0.001, 0.003], g: 0.3, skew: 1.5 });
});
/** Three toes, no weight. */
export const pad = one(0.12, (o, r, v) => {
  const p = [1, 1.12, 0.9, 1.05][v];
  noise(o, r, { t: 0.001, dur: 0.05, f: 620 * p, q: 0.7, g: 1 });
  thud(o, 0.001, 220 * p, 130, 0.014, 0.5);
  crackle(o, r, { t: 0.004, dur: 0.05, n: 6, f: [2400, 5600], tau: [0.0008, 0.002], g: 0.28 });
});
/** Rubber boot, heel then sole, on gravel. */
export const boots = one(0.28, (o, r, v) => {
  const p = [1, 0.92, 1.07, 0.97][v];
  thud(o, 0.002, 118 * p, 54, 0.038, 1);
  noise(o, r, { t: 0.002, dur: 0.08, f: 420, q: 0.7, mode: 'lp', g: 1.3 });
  crackle(o, r, { t: 0.006, dur: 0.1, n: 22, f: [900, 4200], tau: [0.001, 0.005], g: 0.4, skew: 1.5 });
  const t = 0.095 + 0.012 * r.next();
  thud(o, t, 96 * p, 60, 0.024, 0.45);
  noise(o, r, { t, dur: 0.09, f: (u) => 1500 - 600 * u, q: 0.6, g: 0.5 });
  crackle(o, r, { t, dur: 0.11, n: 22, f: [1200, 4800], tau: [0.001, 0.004], g: 0.32, skew: 1.2 });
});

// ---------------------------------------------------------------- feathers
export const wingbeat = (o: Buf, r: Rng, t: number, g: number): void => {
  noise(o, r, { t, dur: 0.075, f: (u) => 760 - 420 * u, q: 0.9, g: 1.5 * g, env: (u) => Math.sin(Math.PI * u ** 0.6) ** 2 });
  noise(o, r, { t: t + 0.012, dur: 0.05, f: 3000, q: 0.6, g: 0.35 * g, env: swell });
  thud(o, t + 0.006, 190, 80, 0.016, 0.5 * g);
};
export const flap = one(0.52, (o, r, v) => {
  const n = [5, 4, 6][v], gap = [0.088, 0.104, 0.074][v];
  for (let i = 0; i < n; i++) wingbeat(o, r, 0.002 + i * gap * (1 + 0.06 * r.next()), key(i / n, [0, 0.8, 0.3, 1, 1, 0.55]));
});
export const preen = one(0.62, (o, r, v) => {
  const n = [4, 5, 3][v];
  for (let i = 0; i < n; i++) {
    const t = 0.01 + i * 0.57 / n;
    noise(o, r, { t, dur: 0.1, f: (u) => 2600 + 1800 * u, q: 0.8, g: 0.5, env: swell });
    crackle(o, r, { t, dur: 0.1, n: 16, f: [2500, 7000], tau: [0.0006, 0.002], g: 0.45 });
  }
});
/** Everybody nearby flinches: a puff of feathers and a hiccup. */
export const startle = one(0.34, (o, r, v) => {
  noise(o, r, { t: 0.002, dur: 0.16, f: (u) => 700 + 2600 * u, q: 0.9, g: 1, env: swell });
  wingbeat(o, r, 0.05, 0.9); wingbeat(o, r, 0.13, 0.6);
  bubble(o, 0.02, [360, 420, 310][v], 0.9, 0.04, 0.8);
});

// ---------------------------------------------------------------- water and mud
export const splash = one(0.95, (o, r, v) => {
  const p = [1, 0.9, 1.1][v];
  thud(o, 0.002, 210 * p, 70, 0.05, 1);
  noise(o, r, { t: 0.002, dur: 0.2, f: (u) => 3400 - 2500 * u, q: 0.5, g: 2.2 });
  noise(o, r, { t: 0.05, dur: 0.6, f: (u) => 4200 - 1800 * u, q: 0.5, g: 0.8, env: (u) => Math.min(1, u * 8) * decay(u) * 1.6 });
  crackle(o, r, { t: 0.1, dur: 0.7, n: 70, f: [1400, 6000], tau: [0.001, 0.005], g: 0.35, skew: 1.7, env: (u) => 1 - 0.7 * u });
  for (let i = 0; i < 12; i++) { const u = r.next() ** 1.5; bubble(o, 0.08 + u * 0.6, r.range(320, 1200) * p, r.range(0.3, 1), r.range(0.012, 0.03), 0.5 * (1 - 0.6 * u)); }
});
/** One lazy paddle stroke. */
export const swim = one(0.5, (o, r, v) => {
  noise(o, r, { t: 0.002, dur: 0.32, f: (u) => 480 + 700 * Math.sin(Math.PI * u), q: 1.1, g: 1, env: swell });
  for (let i = 0; i < [3, 4, 3][v]; i++) bubble(o, 0.06 + i * 0.085 + 0.03 * r.next(), r.range(380, 820), 0.7, r.range(0.014, 0.024), 0.5);
});
export const squelch = one(0.36, (o, r, v) => {
  const p = [1, 0.85, 1.14][v];
  thud(o, 0.002, 130 * p, 64, 0.03, 0.8);
  noise(o, r, { t: 0.002, dur: 0.14, f: (u) => p * (950 - 720 * u), q: 3.2, g: 2.2, env: (u) => Math.min(1, u * 9) * (1 - u) });
  // Suction letting go of the foot.
  noise(o, r, { t: 0.13, dur: 0.16, f: (u) => p * (260 + 1100 * u * u), q: 4.5, g: 2.6, env: (u) => u * u * (1 - u) * 6.5 });
  for (let i = 0; i < 5; i++) bubble(o, 0.03 + 0.24 * r.next(), r.range(240, 700) * p, 1.2, r.range(0.008, 0.02), 0.55);
  bubble(o, 0.275, 380 * p, 1.6, 0.014, 0.8);
});
/** A pig discovering momentum. */
export const skid = one(0.72, (o, r, v) => {
  const p = [1, 1.12][v];
  noise(o, r, { t: 0.002, dur: 0.66, f: (u) => p * (1500 - 900 * u), q: 0.7, g: 1.1, env: (u) => Math.min(1, u * 10) * (1 - u) ** 0.8 });
  sing(o, 0.03, {
    dur: 0.5,
    at(t, f) {
      const u = t / 0.5;
      f.f0 = p * (118 - 62 * u); f.amp = 0.5 * Math.min(1, u * 8) * (1 - u); f.buzz = 0.9; f.rough = 0.5; f.jitter = 0.25; f.breath = 0.3; f.flutter = 1; f.tilt = 2600;
      f.F[0] = 420; f.F[1] = 900 - 200 * u; f.F[2] = 1700; f.F[3] = 2900;
    },
  }, r);
  crackle(o, r, { t: 0.01, dur: 0.66, n: 90, f: [1000, 4600], tau: [0.001, 0.004], g: 0.42, skew: 1.3, env: (u) => 1 - 0.8 * u });
});
export const roll = one(1.35, (o, r, v) => {
  for (let i = 0; i < 3; i++) {
    const t = 0.02 + i * 0.4;
    noise(o, r, { t, dur: 0.42, f: (u) => 190 + 260 * Math.sin(Math.PI * u), q: 1, g: 1.6, env: swell });
    noise(o, r, { t: t + 0.1, dur: 0.22, f: (u) => 900 - 560 * u, q: 3, g: 1, env: swell });
    for (let j = 0; j < 5; j++) bubble(o, t + 0.38 * r.next(), r.range(170, 560), 1, r.range(0.01, 0.03), 0.4);
  }
  sing(o, 0.3, {
    dur: 0.55,
    at(t, f) {
      const u = t / 0.55;
      f.f0 = [74, 66][v] * key(u, [0, 1, 0.4, 1.35, 1, 0.85]); f.amp = 0.75 * swell(u); f.breath = 0.5; f.flutter = 0.95; f.rough = 0.5; f.buzz = 0.35; f.tilt = 1400; f.low = 0.6; f.jitter = 0.05;
      f.F[0] = 330; f.F[1] = 820; f.F[2] = 2100; f.F[3] = 3200; f.G[1] = 0.5; f.G[2] = 0.15; f.G[3] = 0.05;
    },
  }, r);
});

// ---------------------------------------------------------------- lunch
/** A beak is a small hammer. One strike, sometimes with a nervous second; the animation supplies the rhythm. */
export const peck = one(0.2, (o, r, v) => {
  const beats = [[0], [0, 0.085], [0], [0, 0.07]][v], p = [1, 1.08, 0.95, 1.03][v];
  beats.forEach((t, i) => {
    const g = [1, 0.6][i], q = p * (1 + 0.04 * r.next());
    modal(o, 0.002 + t, [[980 * q, 0.011, 1], [2240 * q, 0.005, 0.7], [3650 * q, 0.003, 0.4]], g);
    noise(o, r, { t: 0.002 + t, dur: 0.018, f: 3200, q: 0.8, g: 0.7 * g });
    thud(o, 0.002 + t, 260, 150, 0.01, 0.5 * g);
    crackle(o, r, { t: 0.012 + t, dur: 0.05, n: 5, f: [1800, 5000], tau: [0.001, 0.002], g: 0.3 * g });
  });
});
/** Snout as shovel. */
export const root = one(0.92, (o, r, v) => {
  const n = [3, 2, 4][v], gap = 0.84 / n;
  for (let i = 0; i < n; i++) {
    const t = 0.005 + i * gap, d = Math.min(0.24, gap * 0.8);
    sing(o, t, {
      dur: d,
      at(s, f) {
        const u = s / d;
        f.f0 = 34 + 10 * u; f.amp = 0.9 * key(u, [0, 0, 0.2, 1, 0.7, 0.8, 1, 0]); f.breath = 1.5; f.flutter = 0.9; f.buzz = 0.3; f.rough = 0.4; f.jitter = 0.12; f.tilt = 1500;
        const k = i % 2 ? 1.15 : 0.95;
        f.F[0] = 430 * k; f.F[1] = 1150 * k; f.F[2] = 2200; f.F[3] = 3400; f.B[0] = 150; f.B[1] = 260; f.B[2] = 400; f.B[3] = 500; f.G[1] = 0.6; f.G[2] = 0.3; f.G[3] = 0.1;
      },
    }, r);
    crackle(o, r, { t: t + 0.04, dur: gap * 0.9, n: 26, f: [500, 2600], tau: [0.002, 0.006], g: 0.5 });
    thud(o, t + d * 0.5, 120, 70, 0.03, 0.6);
  }
});
/** Mouth open, naturally. */
export const chew = one(0.95, (o, r, v) => {
  const n = [4, 5, 3][v], gap = 0.9 / n;
  for (let i = 0; i < n; i++) {
    const t = 0.01 + i * gap + 0.02 * r.next(), k = i % 2 ? 0.86 : 1;
    crackle(o, r, { t, dur: 0.07, n: 26, f: [900 * k, 4200 * k], tau: [0.001, 0.004], g: 0.65, skew: 1.4 });
    noise(o, r, { t, dur: 0.09, f: (u) => k * (1300 - 700 * u), q: 1.5, g: 1.1 });
    noise(o, r, { t: t + 0.095, dur: 0.07, f: (u) => k * (380 + 700 * u), q: 4, g: 1.2, env: swell });
    bubble(o, t + 0.13, 420 * k, 1.2, 0.01, 0.35);
  }
});
/** Bottoms up. */
export const dip = one(1.1, (o, r, v) => {
  noise(o, r, { t: 0.002, dur: 0.16, f: (u) => 1900 - 1100 * u, q: 0.7, g: 1.2 });
  thud(o, 0.002, 190, 90, 0.03, 0.6);
  const n = [6, 7, 5][v];
  for (let i = 0; i < n; i++) bubble(o, 0.2 + i * 0.58 / n + 0.03 * r.next(), 260 + 45 * i + 50 * r.next(), 0.9, 0.024, 0.85);
  noise(o, r, { t: 0.8, dur: 0.2, f: 2600, q: 0.6, g: 0.45, env: swell });
  for (let i = 0; i < 4; i++) bubble(o, 0.85 + 0.2 * r.next(), r.range(900, 1700), 0.6, 0.008, 0.3);
});
export const scratch = one(0.56, (o, r, v) => {
  const beats = [[0, 0.15, 0.34], [0, 0.17], [0, 0.13, 0.26, 0.42]][v];
  beats.forEach((t, i) => {
    noise(o, r, { t: 0.002 + t, dur: 0.1, f: (u) => 2700 - 1300 * u, q: 0.9, g: 1, env: (u) => Math.min(1, u * 5) * (1 - u) });
    crackle(o, r, { t: 0.01 + t, dur: 0.12, n: 20, f: [1300, 4600], tau: [0.001, 0.004], g: 0.5, skew: 1.2 });
    thud(o, 0.002 + t, 160, 100, 0.012, i ? 0.3 : 0.5);
  });
});
/** Goat meets woodwork. */
export const thump = one(0.5, (o, r, v) => {
  const p = [1, 0.9, 1.08][v];
  thud(o, 0.002, 170 * p, 62, 0.07, 1);
  modal(o, 0.002, [[196 * p, 0.07, 0.8], [318 * p, 0.05, 0.6], [541 * p, 0.03, 0.45], [905 * p, 0.018, 0.4]], 1.3);
  noise(o, r, { t: 0.002, dur: 0.05, f: 1400, q: 0.5, g: 1.6 });
  crackle(o, r, { t: 0.06, dur: 0.25, n: 12, f: [700, 2600], tau: [0.002, 0.006], g: 0.25, skew: 1.4 });
});
export const hay = one(0.62, (o, r, v) => {
  const n = [3, 4, 2][v];
  for (let i = 0; i < n; i++) {
    const t = 0.005 + i * 0.5 / n;
    noise(o, r, { t, dur: 0.2, f: (u) => 2400 + 1700 * u, q: 0.6, g: 0.55, env: swell });
    crackle(o, r, { t, dur: 0.2, n: 46, f: [1900, 7000], tau: [0.0006, 0.003], g: 0.5 });
  }
});

// ---------------------------------------------------------------- corn
/** A handful of bait, thrown. */
export const grain = one(0.95, (o, r, v) => {
  noise(o, r, { t: 0.002, dur: 0.2, f: (u) => 700 + 1500 * u, q: 1, g: 0.55, env: swell });
  crackle(o, r, { t: 0.14, dur: 0.72, n: [150, 120, 180][v], f: [1500, 6200], tau: [0.0012, 0.005], g: 0.6, skew: 1.9, env: (u) => 1 - 0.75 * u });
  crackle(o, r, { t: 0.16, dur: 0.3, n: 24, f: [420, 900], tau: [0.003, 0.008], g: 0.35, skew: 1.5 });
});
/** A sack tips off the cart. */
export const spill = one(1.6, (o, r, v) => {
  modal(o, 0.002, [[210, 0.05, 1], [365, 0.035, 0.7], [690, 0.02, 0.4]], 0.9);
  thud(o, 0.05, 120, 58, 0.06, 0.8);
  noise(o, r, { t: 0.06, dur: 1.2, f: (u) => 2600 - 1000 * u, q: 0.5, g: 0.45, env: (u) => Math.min(1, u * 9) * (1 - u) ** 1.2 });
  crackle(o, r, { t: 0.06, dur: 1.35, n: [330, 290][v], f: [1100, 5200], tau: [0.0012, 0.005], g: 0.5, skew: 1.5, env: (u) => 1 - 0.7 * u });
});
/** A last golden handful where somebody used to be. */
export const burst = one(1.5, (o, r, v) => {
  thud(o, 0.002, 300, 74, 0.06, 1);
  noise(o, r, { t: 0.002, dur: 0.22, f: (u) => 2400 - 1700 * u, q: 0.5, g: 1.8 });
  const scale = [1174.7, 1318.5, 1480, 1760, 1975.5, 2349.3, 2637, 2960];
  for (let i = 0; i < 22; i++) {
    const u = (i + r.next()) / 22, f = scale[clamp(Math.floor(u * 6 + r.next() * 3) - v, 0, 7)];
    modal(o, 0.05 + 0.75 * u ** 1.3, [[f, 0.11, 1], [f * 2.76, 0.03, 0.35]], 0.2 * (1 - 0.55 * u));
  }
  crackle(o, r, { t: 0.08, dur: 0.9, n: 110, f: [1700, 6500], tau: [0.001, 0.004], g: 0.35, skew: 1.5, env: (u) => 1 - 0.8 * u });
});

// ---------------------------------------------------------------- bell, whistle
/** Two warm strikes on a cast cart bell. */
export const bell = one(3.4, (o, r) => {
  const f = 523, parts: [number, number, number][] = [
    [0.5, 1.15, 0.5], [1, 0.95, 1], [1.003, 0.9, 0.35], [1.19, 0.62, 0.5], [1.505, 0.42, 0.3], [2, 0.5, 0.6], [2.006, 0.45, 0.2],
    [2.52, 0.24, 0.22], [3.01, 0.2, 0.2], [4.17, 0.11, 0.14], [5.43, 0.06, 0.09],
  ];
  for (const [t, g] of [[0.002, 1], [0.44, 0.8]] as const) {
    modal(o, t, parts.map(([k, d, a]) => [f * k, d, a]), g * 0.5, 0.0012);
    noise(o, r, { t, dur: 0.014, f: 2600, q: 0.8, g: 0.35 * g });
  }
});
/** Quitting time: toot… TOOOOT. */
export const whistle = one(2.5, (o, r) => {
  const pipes = [392, 493.9, 587.3];
  for (const [t, d, top] of [[0.005, 0.34, 0.985], [0.5, 1.75, 1]] as const) {
    pipes.forEach((f, i) => {
      const i0 = Math.round(t * SR), n = Math.round(d * SR), lag = 0.02 * i, steam = [0, 0, 0.05 + lag, 0.55, 0.16 + lag, 1, d - 0.22, 1, d, 0];
      let ph = r.next(), p = 0, dp = 0;
      for (let j = 0; j < n && i0 + j < o.length; j++) {
        if (j % 32 === 0) dp = (key((j + 32) / SR, steam) - p) / 32;
        p += dp;
        ph += f * top * (0.8 + 0.2 * p) * (1 + 0.004 * osc((5.2 + i * 0.4) * j / SR)) / SR;
        o[i0 + j] += p * p * (osc(ph) + 0.42 * osc(2 * ph + 0.06) * p + 0.24 * osc(3 * ph) * p + 0.08 * osc(5 * ph)) * 0.3;
      }
    });
    const env = (u: number): number => Math.min(1, u * d * 12) * Math.min(1, (1 - u) * d * 5);
    noise(o, r, { t, dur: d, f: 1180, q: 2.5, g: 0.5, env });
    noise(o, r, { t, dur: d + 0.12, f: 5200, q: 0.5, g: 0.16, env });
  }
});
