// Manners of the newer half of the yard: what they do when they are not calling.
import { TAU } from '../../shared/math.ts';
import { bubble, crackle, key, modal, noise, swell, thud } from './dsp.ts';
import { one } from './foley.ts';
import { sing } from './voice.ts';

/** A goose with an opinion: a tyre going flat, on purpose. */
export const hiss = one(0.95, (o, r, v) => {
  const p = [1, 0.93, 1.07][v], d = [0.82, 0.92, 0.68][v], rattle = [31, 27, 36][v];
  const env = (u: number): number => Math.min(1, u * 9) * (1 - u) ** 0.6 * (0.82 + 0.18 * Math.sin(TAU * rattle * d * u));
  noise(o, r, { t: 0.002, dur: d, f: (u) => p * (2900 + 900 * Math.sin(Math.PI * u)), q: 1.3, g: 1.1, env });
  noise(o, r, { t: 0.002, dur: d, f: 6400 * p, q: 0.8, g: 0.5, env });
  sing(o, 0.01, {
    dur: d * 0.9,
    at(t, f) {
      const u = t / (d * 0.9);
      f.f0 = rattle * 1.6; f.amp = 0.4 * swell(u); f.buzz = 0.2; f.breath = 1.4; f.flutter = 0.8; f.rough = 0.3; f.jitter = 0.1; f.tilt = 1200; f.low = 0;
      f.F[0] = 820; f.F[1] = 1850; f.F[2] = 3100; f.F[3] = 4700; f.B[0] = 300; f.B[1] = 320; f.B[2] = 400; f.B[3] = 600; f.G[0] = 0.5; f.G[1] = 1; f.G[2] = 0.8; f.G[3] = 0.4;
    },
  }, r);
});
/** Ten kilos of wool and two ears, all arriving at different times. */
export const shake = one(1, (o, r, v) => {
  const n = [10, 8, 11][v], p = [1, 0.92, 1.08][v];
  let t = 0.005;
  for (let i = 0; i < n; i++) {
    const u = i / n, g = key(u, [0, 0.5, 0.3, 1, 0.7, 0.9, 1, 0.3]), gap = key(u, [0, 0.098, 0.35, 0.074, 0.7, 0.078, 1, 0.12]);
    noise(o, r, { t, dur: 0.085, f: (k) => p * (i % 2 ? 620 : 480) * (1 + 1.1 * Math.sin(Math.PI * k)), q: 0.8, g: 1.5 * g, env: swell });
    noise(o, r, { t: t + 0.03, dur: 0.016, f: 1900 * p, q: 0.9, g: 1.1 * g });
    thud(o, t + 0.03, 230 * p, 130, 0.012, 0.35 * g);
    crackle(o, r, { t, dur: 0.07, n: 5, f: [2200, 6000], tau: [0.0006, 0.002], g: 0.3 * g });
    t += gap;
  }
});

// ---------------------------------------------------------------- lunch, second sitting
/** Something from this morning comes up for a second opinion, and is milled sideways. */
export const cud = one(1.3, (o, r, v) => {
  const n = [3, 2, 3][v], gap = [0.36, 0.48, 0.34][v], p = [1, 0.9, 1.06][v];
  bubble(o, 0.005, 150 * p, 1.1, 0.035, 0.9); bubble(o, 0.06, 230 * p, 0.8, 0.02, 0.5);
  for (let i = 0; i < n; i++) {
    const t = 0.16 + i * gap, k = p * (i % 2 ? 0.88 : 1);
    noise(o, r, { t, dur: gap * 0.72, f: (u) => k * (420 + 520 * Math.sin(Math.PI * u)), q: 1.6, g: 1.3, env: swell });
    crackle(o, r, { t: t + 0.03, dur: gap * 0.6, n: 34, f: [500 * k, 2600 * k], tau: [0.0015, 0.005], g: 0.55 });
    bubble(o, t + gap * 0.66, 300 * k, 1.1, 0.014, 0.5); noise(o, r, { t: t + gap * 0.68, dur: 0.07, f: (u) => k * (330 + 500 * u), q: 4, g: 1, env: swell });
  }
});
/** Nobody has ever seen a dog chew. */
export const gulp = one(0.85, (o, r, v) => {
  const beats = [[0, 0.25, 0.5], [0, 0.19, 0.38, 0.57], [0, 0.32]][v];
  beats.forEach((t0, i) => {
    const t = 0.005 + t0, k = [1, 0.88, 1.08, 0.94][i];
    noise(o, r, { t, dur: 0.07, f: (u) => k * (1700 - 900 * u), q: 1.4, g: 1.2 });
    crackle(o, r, { t, dur: 0.06, n: 9, f: [1300, 4200], tau: [0.001, 0.003], g: 0.45 });
    bubble(o, t + 0.085, 420 * k, -0.55, 0.034, 1); thud(o, t + 0.09, 190 * k, 96, 0.026, 0.8);
    noise(o, r, { t: t + 0.085, dur: 0.06, f: (u) => k * (900 - 500 * u), q: 3.5, g: 1.1, env: swell });
  });
});
/** Out is lower than in, and both are in a hurry. */
export const pant = one(1.15, (o, r, v) => {
  const rate = [5.2, 4.6, 6][v], p = [1, 0.93, 1.08][v], n = Math.floor(1.05 * rate);
  for (let i = 0; i < n; i++) {
    const t = 0.005 + i / rate, half = 0.5 / rate, g = 0.75 + 0.25 * r.next();
    noise(o, r, { t, dur: half * 1.05, f: (u) => p * (1250 - 250 * u), q: 1.3, g: 1.3 * g, env: (u) => Math.min(1, u * 5) * (1 - u) });
    noise(o, r, { t, dur: half, f: 2700 * p, q: 1, g: 0.35 * g, env: swell });
    noise(o, r, { t: t + half, dur: half * 0.95, f: (u) => p * (1900 + 500 * u), q: 1.5, g: 0.7 * g, env: swell });
  }
});
/** Four drops at a time, and none of them on the floor. */
export const lap = one(0.95, (o, r, v) => {
  const n = [4, 3, 5][v], gap = [0.215, 0.25, 0.18][v];
  for (let i = 0; i < n; i++) {
    const t = 0.005 + i * gap + 0.012 * r.next(), k = 1 + 0.16 * (r.next() - 0.5);
    noise(o, r, { t, dur: 0.035, f: (u) => k * (3100 - 1300 * u), q: 1.2, g: 0.9 });
    bubble(o, t + 0.018, 980 * k, 0.9, 0.013, 1); bubble(o, t + 0.05, 1500 * k, 0.7, 0.008, 0.5);
    noise(o, r, { t: t + 0.045, dur: 0.05, f: 1400 * k, q: 2, g: 0.4, env: swell });
  }
});
/** A tongue with the grain of sandpaper. */
export const lick = one(1, (o, r, v) => {
  const n = [3, 4, 3][v], gap = [0.32, 0.235, 0.3][v], p = [1, 1.08, 0.93][v];
  for (let i = 0; i < n; i++) {
    const t = 0.005 + i * gap, d = gap * 0.68;
    noise(o, r, { t, dur: d, f: (u) => p * (1500 + 1500 * u), q: 1.1, g: 1.2, env: (u) => swell(u) * (0.6 + 0.4 * Math.sin(TAU * 62 * d * u)) });
    crackle(o, r, { t, dur: d, n: 22, f: [2400, 5600], tau: [0.0005, 0.0018], g: 0.3, env: swell });
    bubble(o, t + d, 720 * p, 0.8, 0.008, 0.35);
  }
});
/** A sewing machine for carrots. */
export const nibble = one(0.85, (o, r, v) => {
  const rate = [9.5, 11, 8.5][v], n = [7, 8, 5][v], p = [1, 1.07, 0.94][v];
  for (let i = 0; i < n; i++) {
    const t = 0.004 + i / rate + 0.008 * r.next(), g = 0.7 + 0.3 * r.next(), k = p * (1 + 0.12 * (r.next() - 0.5));
    modal(o, t, [[1480 * k, 0.006, 1], [2530 * k, 0.004, 0.7], [3900 * k, 0.002, 0.4]], 0.7 * g);
    crackle(o, r, { t, dur: 0.035, n: 9, f: [1700, 5200], tau: [0.0008, 0.0028], g: 0.7 * g, skew: 1.5 });
  }
});
/** Three short questions put to the air. */
export const sniff = one(0.7, (o, r, v) => {
  const beats = [[0, 0.15, 0.33], [0, 0.13, 0.25, 0.37], [0, 0.22]][v], p = [1, 1.1, 0.9][v];
  beats.forEach((t0, i) => {
    const d = i === beats.length - 1 ? 0.17 : 0.095;
    noise(o, r, { t: 0.004 + t0, dur: d, f: (u) => p * (1700 + 1500 * u), q: 1.5, g: 1, env: (u) => u ** 0.7 * Math.min(1, (1 - u) * 6) });
    noise(o, r, { t: 0.004 + t0, dur: d, f: 820 * p, q: 2, g: 0.35, env: swell });
  });
});
