// The cast. Each species is a few syllable scripts, and a call is a short phrase of syllables.
// What happens to them in a change of costume is in hybrid.ts.
import { lerp, smooth, TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import type { Species } from '../../shared/species.ts';
import { bubble, crackle, key, modal, noise, osc, room, secs, Svf, SR, swell, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { sing } from './voice.ts';
import type { Script } from './voice.ts';

const set4 = (a: [number, number, number, number], x: number, y: number, z: number, w: number): void => { a[0] = x; a[1] = y; a[2] = z; a[3] = w; };

// ---------------------------------------------------------------- chicken
/** "bok": beak pops open and shuts again. */
export const cluck = (p = 1): Script => ({
  dur: 0.105,
  at(t, v) {
    v.f0 = p * key(t, [0, 290, 0.02, 430, 0.05, 510, 0.105, 300]);
    v.amp = key(t, [0, 0, 0.007, 0.9, 0.04, 1, 0.075, 0.75, 0.1, 0]);
    v.buzz = 0.6; v.breath = 0.1; v.flutter = 0.5; v.rough = 0.12; v.jitter = 0.015; v.tilt = 7000; v.low = 0.25;
    set4(v.F, key(t, [0, 430, 0.022, 980, 0.07, 860, 0.105, 560]), key(t, [0, 950, 0.025, 1750, 0.1, 1300]), 2900, 4200);
    set4(v.B, 120, 170, 280, 380); set4(v.G, 1, 0.9, 0.5, 0.22);
  },
});
/** "b'GAWK": the indignant one. */
export const gawk = (p = 1): Script => ({
  dur: 0.37,
  at(t, v) {
    v.f0 = p * key(t, [0, 400, 0.035, 540, 0.065, 560, 0.12, 900, 0.2, 990, 0.29, 840, 0.37, 480]);
    v.amp = key(t, [0, 0, 0.008, 0.75, 0.04, 0.8, 0.066, 0.25, 0.092, 1, 0.25, 0.95, 0.33, 0.55, 0.37, 0]);
    v.buzz = 0.62; v.breath = 0.16; v.flutter = 0.6; v.rough = key(t, [0, 0.05, 0.12, 0.1, 0.2, 0.34, 0.37, 0.25]); v.jitter = 0.02; v.tilt = 9000; v.low = 0.12;
    set4(v.F, key(t, [0, 480, 0.04, 820, 0.066, 560, 0.12, 1080, 0.3, 980, 0.37, 620]), key(t, [0, 1000, 0.04, 1500, 0.066, 1150, 0.12, 2020, 0.28, 1850, 0.37, 1350]), 3150, 4500);
    set4(v.B, 140, 200, 320, 420); set4(v.G, 0.95, 1, 0.62, 0.3);
  },
});
/** A hen asking a question she already knows the answer to. */
const croon = (p = 1): Script => ({
  dur: 0.46,
  at(t, v) {
    const purr = 0.5 + 0.5 * Math.cos(TAU * 23 * t);
    v.f0 = p * key(t, [0, 330, 0.1, 360, 0.25, 320, 0.38, 500, 0.46, 620]);
    v.amp = key(t, [0, 0, 0.03, 0.8, 0.3, 0.8, 0.4, 1, 0.46, 0]) * (1 - key(t, [0, 0.75, 0.24, 0.6, 0.33, 0]) * purr);
    v.buzz = 0.5; v.breath = 0.1; v.flutter = 0.5; v.rough = 0.1; v.jitter = 0.015; v.tilt = 6000; v.low = 0.2;
    set4(v.F, key(t, [0, 560, 0.25, 640, 0.4, 1000]), key(t, [0, 1150, 0.25, 1300, 0.42, 1900]), 2900, 4200);
    set4(v.B, 130, 180, 300, 400); set4(v.G, 1, 0.8, 0.4, 0.2);
  },
});
export const beakShut = (o: Buf, r: Rng, t: number): void => noise(o, r, { t, dur: 0.018, f: 2400, q: 2.2, g: 0.5 });

function chicken(v: number, r: Rng): Buf {
  const o = secs(0.95), bok = (t: number, p: number, g: number): void => { sing(o, t, cluck(p), r, g); beakShut(o, r, t + 0.1); };
  if (v === 0) { bok(0.005, 1, 0.8); bok(0.175, 0.95, 0.85); sing(o, 0.35, gawk(1), r, 1); beakShut(o, r, 0.71); }
  else if (v === 1) { bok(0.005, 1.04, 0.9); bok(0.15, 1, 0.8); bok(0.295, 0.97, 0.85); bok(0.5, 1.16, 1); }
  else if (v === 2) { sing(o, 0.005, gawk(0.94), r, 1); beakShut(o, r, 0.365); bok(0.45, 0.94, 0.8); bok(0.61, 0.88, 0.7); }
  else { bok(0.005, 0.95, 0.9); sing(o, 0.16, croon(1), r, 0.95); beakShut(o, r, 0.615); }
  return o;
}

// ---------------------------------------------------------------- duck
/** "WAAK": naked pulses through the nose. */
export const quack = (p = 1, d = 0.21, bend = 0.82): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 205, 0.12, 268, 0.45, 250, 1, 250 * bend]);
    v.amp = key(u, [0, 0, 0.05, 0.8, 0.18, 1, 0.68, 0.85, 0.86, 0.5, 1, 0]);
    v.buzz = 0.95; v.breath = 0.12; v.flutter = 0.9; v.rough = key(u, [0, 0.55, 0.25, 0.3, 1, 0.5]); v.jitter = 0.02; v.tilt = 14000; v.low = 0;
    set4(v.F, key(u, [0, 420, 0.22, 640, 1, 520]), key(u, [0, 860, 0.2, 1420, 0.6, 1330, 1, 1020]), key(u, [0, 2250, 0.2, 2680, 1, 2420]), 3900);
    set4(v.B, 130, 130, 190, 320); set4(v.G, 0.22, 1, 0.85, 0.42);
  },
});
function duck(v: number, r: Rng): Buf {
  const o = secs(0.95);
  if (v === 0) { sing(o, 0.005, quack(1.04, 0.25), r, 1); sing(o, 0.3, quack(0.98, 0.2), r, 0.85); sing(o, 0.54, quack(0.9, 0.18), r, 0.62); }
  else if (v === 1) { sing(o, 0.005, quack(1.1, 0.42, 0.72), r, 1); sing(o, 0.5, quack(0.92, 0.17), r, 0.7); }
  else if (v === 2) { for (let i = 0; i < 5; i++) sing(o, 0.005 + i * 0.155, quack(1.14 - i * 0.07, 0.125), r, 1 - i * 0.12); }
  else { sing(o, 0.005, quack(0.96, 0.19), r, 0.9); sing(o, 0.27, quack(1.02, 0.3, 1.32), r, 1); }
  return o;
}

// ---------------------------------------------------------------- pig
/** Palate flapping in the airstream. f0 here is the flap rate. */
const snort = (p = 1, d = 0.24, up = 1.25): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = key(u, [0, 30, 0.4, 41, 1, 47]);
    v.amp = key(u, [0, 0, 0.12, 0.7, 0.6, 1, 0.85, 0.8, 1, 0]);
    v.buzz = 0.5; v.breath = 1.5; v.flutter = 0.96; v.rough = 0.35; v.jitter = 0.1; v.tilt = 2500; v.low = 0.5;
    const k = p * lerp(1, up, u);
    set4(v.F, 520 * k, 1280 * k, 2350 * k, 3600); set4(v.B, 130, 240, 380, 600); set4(v.G, 1, 0.7, 0.45, 0.2);
  },
});
/** "oink": o, then i, then the nose closes. */
export const oink = (p = 1): Script => ({
  dur: 0.32,
  at(t, v) {
    v.f0 = p * key(t, [0, 98, 0.05, 140, 0.13, 185, 0.2, 262, 0.25, 235, 0.32, 130]);
    v.amp = key(t, [0, 0, 0.014, 0.85, 0.08, 1, 0.2, 0.95, 0.26, 0.5, 0.32, 0]);
    v.buzz = 0.42; v.breath = 0.55; v.flutter = 0.95; v.rough = key(t, [0, 0.6, 0.14, 0.45, 0.22, 0.25]); v.jitter = 0.035; v.tilt = 4200; v.low = 0.35;
    set4(v.F, key(t, [0, 380, 0.07, 500, 0.14, 430, 0.2, 320, 0.32, 270]), key(t, [0, 720, 0.08, 860, 0.13, 1250, 0.2, 2080, 0.26, 2100, 0.32, 1500]), key(t, [0, 2300, 0.2, 2800]), 3600);
    set4(v.B, 90, 130, 200, 350); set4(v.G, 1, 0.95, 0.5, 0.2);
  },
});
export const grunt = (p = 1, d = 0.17): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 78, 0.25, 96, 1, 60]);
    v.amp = key(u, [0, 0, 0.1, 1, 0.6, 0.8, 1, 0]);
    v.buzz = 0.5; v.breath = 0.55; v.flutter = 0.95; v.rough = 0.55; v.jitter = 0.05; v.tilt = 2600; v.low = 0.5;
    set4(v.F, key(u, [0, 330, 0.3, 430, 1, 300]), key(u, [0, 850, 0.3, 1020, 1, 800]), 2250, 3300); set4(v.B, 100, 160, 260, 400); set4(v.G, 1, 0.6, 0.3, 0.12);
  },
});
function pig(v: number, r: Rng): Buf {
  const o = secs(0.98);
  if (v === 0) { sing(o, 0.005, snort(1, 0.25), r, 0.8); sing(o, 0.3, oink(1), r, 1); sing(o, 0.68, grunt(0.95, 0.18), r, 0.8); }
  else if (v === 1) { sing(o, 0.005, oink(0.98), r, 1); sing(o, 0.37, oink(1.12), r, 0.95); }
  else if (v === 2) { sing(o, 0.005, grunt(1.1, 0.15), r, 0.9); sing(o, 0.19, grunt(1, 0.15), r, 0.9); sing(o, 0.38, oink(1.06), r, 1); sing(o, 0.72, snort(0.9, 0.16, 0.8), r, 0.6); }
  else { sing(o, 0.005, snort(0.95, 0.2), r, 0.85); sing(o, 0.24, snort(1.1, 0.24, 1.4), r, 0.95); sing(o, 0.53, oink(0.9), r, 1); }
  return o;
}

// ---------------------------------------------------------------- goat
/** "m-EH-eh-eh-eh": a vowel shaken by its own diaphragm. */
export const bleat = (p = 1, d = 0.95, rate = 9.5, crack = 0): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d, th = TAU * (rate * (t - 0.13) - rate * 0.12 * t * t / d), shake = t < 0.13 ? 1 : 0.5 + 0.5 * Math.cos(th);
    const depth = key(t, [0, 0, 0.12, 0, 0.24, 0.9, d, 0.94]);
    const jump = crack > 0 && u > 0.3 && u < 0.58 ? 1 + crack * smooth((u - 0.3) * 14) * smooth((0.58 - u) * 14) : 1;
    v.f0 = p * key(u, [0, 225, 0.08, 285, 0.2, 335, 0.6, 305, 1, 215]) * jump * (1 + 0.055 * (shake - 0.5));
    v.amp = key(u, [0, 0, 0.03, 0.4, 0.08, 0.5, 0.13, 1, 0.75, 0.85, 1, 0]) * (1 - depth * (1 - shake) ** 0.95);
    v.buzz = 0.5; v.breath = 0.1 + 0.16 * (1 - shake); v.flutter = 0.7; v.rough = 0.16; v.jitter = 0.018; v.tilt = 7500; v.low = 0.12;
    const open = key(t, [0, 0, 0.055, 0, 0.115, 1]);
    set4(v.F, lerp(270, 690 + 50 * shake, open), lerp(1050, 1820, open), lerp(2100, 2650, open), 3700);
    set4(v.B, 95, 130, 190, 300); set4(v.G, 1, lerp(0.25, 0.9, open), lerp(0.1, 0.6, open), lerp(0, 0.3, open));
  },
});
function goat(v: number, r: Rng): Buf {
  const o = secs(1.15);
  if (v === 0) sing(o, 0.005, bleat(1, 1.02, 9.2), r);
  else if (v === 1) { sing(o, 0.005, bleat(1.1, 0.4, 10.5), r, 0.9); sing(o, 0.47, bleat(0.98, 0.6, 9), r, 1); }
  else if (v === 2) sing(o, 0.005, bleat(0.96, 1.08, 8.6, 0.55), r);
  else sing(o, 0.005, bleat(1.16, 0.85, 11), r);
  return o;
}

// ---------------------------------------------------------------- goose
/** "ah-HONK": a duck's elder sister, with a hinge in the middle and a grievance. */
export const honk = (p = 1, d = 0.4, hinge = 0.24): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d, up = smooth((u - hinge) * 16);
    v.f0 = p * key(u, [0, 118, hinge, 130, 0.5, 190, 0.8, 182, 1, 136]);
    v.amp = key(u, [0, 0, 0.04, 0.5, hinge - 0.02, 0.5, hinge + 0.03, 0.3, hinge + 0.1, 1, 0.8, 0.9, 1, 0]);
    v.buzz = 1; v.breath = 0.26; v.flutter = 0.9; v.rough = lerp(0.85, 0.62, up); v.jitter = 0.03; v.tilt = 9000; v.low = 0.05;
    set4(v.F, lerp(420, 540, up), lerp(780, 1000, up), lerp(1650, 1950, up), 3000); set4(v.B, 70, 85, 170, 300); set4(v.G, 0.62, 1, 0.42, 0.24);
  },
});
function goose(v: number, r: Rng): Buf {
  const o = secs(1.15);
  if (v === 0) { sing(o, 0.005, honk(1, 0.42), r, 1); sing(o, 0.52, honk(0.94, 0.36), r, 0.85); }
  else if (v === 1) { sing(o, 0.005, honk(1.05, 0.3, 0.3), r, 0.85); sing(o, 0.34, honk(1.1, 0.3, 0.2), r, 0.95); sing(o, 0.69, honk(1, 0.32, 0.2), r, 0.8); }
  else if (v === 2) sing(o, 0.005, honk(0.96, 0.74, 0.2), r, 1);
  else { sing(o, 0.005, honk(0.92, 0.26, 0.3), r, 0.75); sing(o, 0.36, honk(1.06, 0.58, 0.16), r, 1); }
  return o;
}

// ---------------------------------------------------------------- sheep
/** "b-aa-aa-aa": the goat's tune for a bigger and slower diaphragm, with straw in the throat. */
export const baa = (p = 1, d = 1, rate = 6.6, sag = 1): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d, shake = t < 0.12 ? 1 : 0.5 + 0.5 * Math.cos(TAU * rate * (t - 0.12)), depth = key(t, [0, 0, 0.12, 0, 0.26, 0.72, d, 0.8]), open = key(t, [0, 0, 0.035, 0, 0.085, 1]);
    v.f0 = p * key(u, [0, 132, 0.12, 162, 0.35, 176, 0.7, 166 * sag, 1, 126 * sag]) * (1 + 0.035 * (shake - 0.5));
    v.amp = key(u, [0, 0, 0.03, 0.35, 0.07, 0.5, 0.13, 1, 0.72, 0.9, 1, 0]) * (1 - depth * (1 - shake));
    v.buzz = 0.42; v.breath = 0.24 + 0.2 * (1 - shake); v.flutter = 0.85; v.rough = 0.5; v.jitter = 0.03; v.tilt = 5600; v.low = 0.12;
    set4(v.F, lerp(260, 740 + 40 * shake, open), lerp(760, 1360, open), 2400, 3350); set4(v.B, 120, 150, 230, 360); set4(v.G, lerp(1, 0.9, open), lerp(0.2, 1.1, open), 0.42 * open, 0.15 * open);
  },
});
function sheep(v: number, r: Rng): Buf {
  const o = secs(1.2);
  if (v === 0) sing(o, 0.005, baa(1, 1.05, 6.4), r);
  else if (v === 1) { sing(o, 0.005, baa(1.06, 0.42, 7.2), r, 0.85); sing(o, 0.5, baa(0.96, 0.66, 6.6), r); }
  else if (v === 2) sing(o, 0.005, baa(0.9, 1.15, 5.9, 0.86), r);
  else sing(o, 0.005, baa(1.1, 0.86, 7.4, 1.08), r);
  return o;
}

// ---------------------------------------------------------------- buffalo, who is a cow
/** "mmm-OOOO": begins behind closed lips, comes out when it is ready, and sags a little at the end. */
export const low = (p = 1, d = 1.5, peak = 0.5, drop = 0.8): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d, mouth = key(u, [0, 0, peak * 0.36, 0.06, peak * 0.9, 1, 0.8, 0.88, 1, 0.25]);
    v.f0 = p * key(u, [0, 122, peak * 0.4, 134, peak, 174, 0.78, 166, 1, 166 * drop]) * (1 + 0.008 * Math.sin(TAU * 4.6 * t) * u);
    v.amp = key(u, [0, 0, 0.07, 0.42, peak * 0.4, 0.5, peak, 1, 0.78, 0.95, 0.92, 0.55, 1, 0]);
    v.buzz = lerp(0.2, 0.42, mouth); v.breath = 0.05 + 0.04 * mouth; v.flutter = 0.7; v.rough = key(u, [0, 0.06, 0.6, 0.1, 1, 0.34]); v.jitter = 0.01; v.tilt = lerp(1100, 2900, mouth); v.low = lerp(0.5, 0.26, mouth);
    // Lips shut: one hum through the nose. Lips round: an "oo" that small loudspeakers, having no cellar, know by its second formant.
    set4(v.F, lerp(255, 440, mouth), lerp(980, 810, mouth), 2250, 3100); set4(v.B, lerp(60, 85, mouth), lerp(240, 95, mouth), 240, 420); set4(v.G, 1, lerp(0.12, 0.9, mouth), lerp(0.04, 0.15, mouth), 0.04);
  },
});
function buffalo(v: number, r: Rng): Buf {
  const o = secs(1.8);
  if (v === 0) sing(o, 0.005, low(1, 1.5), r);
  else if (v === 1) sing(o, 0.005, low(0.92, 1.75, 0.4, 0.76), r);
  else if (v === 2) { sing(o, 0.005, low(0.95, 0.42, 0.55, 0.88), r, 0.7); sing(o, 0.5, low(1.03, 1.2, 0.45), r); }
  else sing(o, 0.005, low(1.08, 1.35, 0.64, 0.86), r);
  return o;
}

// ---------------------------------------------------------------- dog
/** "WUF": a small explosion with teeth at both ends. */
export const wuf = (p = 1, d = 0.17): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 190, 0.2, 385, 0.45, 350, 1, 165]);
    v.amp = key(u, [0, 0, 0.05, 1, 0.45, 0.95, 0.72, 0.4, 1, 0]);
    v.buzz = 0.32; v.breath = 0.7; v.flutter = 0.8; v.rough = 0.6; v.jitter = 0.085; v.tilt = 5200; v.low = 0.35;
    set4(v.F, key(u, [0, 360, 0.25, 800, 0.6, 700, 1, 420]), key(u, [0, 840, 0.25, 1320, 1, 900]), 2450, 3600); set4(v.B, 150, 210, 330, 480); set4(v.G, 1, 0.8, 0.36, 0.18);
  },
});
/** What comes before the bark when it is meant. */
const grr = (p: number, d: number): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 62, 1, 84]); v.amp = key(u, [0, 0, 0.3, 0.6, 0.9, 0.8, 1, 0]); v.buzz = 0.5; v.breath = 0.7; v.flutter = 0.95; v.rough = 0.6; v.jitter = 0.07; v.tilt = 2600; v.low = 0.5;
    set4(v.F, 420, 980, 2200, 3300); set4(v.B, 120, 180, 300, 450); set4(v.G, 1, 0.6, 0.25, 0.08);
  },
});
function dog(v: number, r: Rng): Buf {
  const o = secs(0.9);
  if (v === 0) { sing(o, 0.005, wuf(1), r); sing(o, 0.3, wuf(0.96, 0.18), r, 0.95); }
  else if (v === 1) { sing(o, 0.005, wuf(1.1, 0.14), r, 0.85); sing(o, 0.21, wuf(1.02, 0.18), r); }
  else if (v === 2) { sing(o, 0.005, grr(1, 0.24), r, 0.42); sing(o, 0.23, wuf(0.94, 0.18), r); sing(o, 0.54, wuf(0.9, 0.17), r, 0.9); }
  else { sing(o, 0.005, wuf(0.9, 0.2), r); sing(o, 0.38, wuf(1.06, 0.15), r, 0.85); }
  return o;
}

// ---------------------------------------------------------------- cat
/** "mi-AA-ow": one smooth hill, and the mouth does the talking. */
export const meow = (p = 1, d = 0.75, top = 1, fall = 1): Script => ({
  dur: d,
  at(t, v) {
    const u = t / d;
    v.f0 = p * key(u, [0, 360, 0.14, 430, 0.42, 620 * top, 0.62, 570 * top, 1, 330 * fall]) * (1 + 0.01 * Math.sin(TAU * 6.3 * t) * u);
    v.amp = key(u, [0, 0, 0.06, 0.4, 0.22, 0.7, 0.45, 1, 0.75, 0.7, 1, 0]);
    v.buzz = 0.34; v.breath = 0.06; v.flutter = 0.3; v.rough = 0.05; v.jitter = 0.006; v.tilt = 7000; v.low = 0.06;
    set4(v.F, key(u, [0, 300, 0.15, 400, 0.45, 980, 0.66, 860, 1, 420]), key(u, [0, 2350, 0.18, 2250, 0.48, 1700, 0.7, 1300, 1, 820]), key(u, [0, 3050, 0.5, 2800, 1, 2600]), 4200);
    set4(v.B, 150, 190, 260, 360); set4(v.G, 1, 1, 0.45, 0.2);
  },
});
function cat(v: number, r: Rng): Buf {
  const o = secs(1);
  if (v === 0) sing(o, 0.005, meow(1, 0.78), r);
  else if (v === 1) { sing(o, 0.005, meow(1.14, 0.26, 0.92, 1.2), r, 0.75); sing(o, 0.33, meow(1, 0.6, 1.05), r); }
  else if (v === 2) sing(o, 0.005, meow(0.92, 0.95, 1.12, 0.9), r);
  else sing(o, 0.005, meow(1.1, 0.6, 1.1, 1.25), r);
  return o;
}

// ---------------------------------------------------------------- rabbit
/** Not a voice but a hind foot. The yard is the drum, and everybody under it knows the signal. */
export function stomp(o: Buf, r: Rng, t: number, p = 1, g = 1): void {
  thud(o, t, 290 * p, 112 * p, 0.034, 1.15 * g);
  modal(o, t, [[236 * p, 0.05, 0.9], [372 * p, 0.034, 0.75], [590 * p, 0.02, 0.5], [930 * p, 0.013, 0.55]], g);
  noise(o, r, { t, dur: 0.045, f: 1250 * p, q: 0.6, g: 1.5 * g });
  crackle(o, r, { t: t + 0.008, dur: 0.07, n: 9, f: [1500, 4200], tau: [0.001, 0.003], g: 0.3 * g, skew: 1.5 });
}
const STOMPS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0.002, 1, 1], [0.15, 0.96, 0.9]],
  [[0.002, 1.04, 0.8], [0.115, 1, 1], [0.23, 0.97, 0.85]],
  [[0.002, 0.94, 1], [0.3, 0.97, 0.95]],
  [[0.002, 1.02, 0.95], [0.13, 0.98, 0.85], [0.44, 0.94, 1]],
];
function rabbit(v: number, r: Rng): Buf { const o = secs(0.75); for (const [t, p, g] of STOMPS[v]) stomp(o, r, t, p, g); return o; }

const CAST: readonly ((v: number, r: Rng) => Buf)[] = [chicken, duck, pig, goat, goose, sheep, buffalo, dog, cat, rabbit];
export const callOf = (sp: Species, v: number, r: Rng): Buf => CAST[sp](v, r);

// ---------------------------------------------------------------- bodies that betray you
/** An empty stomach: wet, low and far too long. */
export function growl(v: number, r: Rng): Buf {
  const d = [1.75, 1.5, 1.9][v], o = secs(d + 0.25), seed = r.next() * 9;
  const roll = (t: number): number => 0.5 + 0.27 * Math.sin(TAU * 7.1 * t + seed) + 0.23 * Math.sin(TAU * 11.7 * t + seed * 3);
  const contour = [
    [0, 62, 0.16, 92, 0.42, 70, 0.6, 128, 0.78, 84, 1, 205],
    [0, 120, 0.2, 78, 0.45, 104, 0.7, 62, 0.85, 96, 1, 74],
    [0, 70, 0.2, 110, 0.35, 76, 0.55, 142, 0.7, 88, 0.84, 168, 1, 250],
  ][v];
  sing(o, 0.005, {
    dur: d,
    at(t, f) {
      const u = t / d, w = roll(t);
      f.f0 = key(u, contour) * (1 + 0.14 * (w - 0.5));
      f.amp = key(u, [0, 0, 0.1, 0.75, 0.28, 0.5, 0.42, 1, 0.62, 0.7, 0.76, 0.95, 0.9, 0.55, 1, 0]) * (0.25 + 0.75 * w);
      f.buzz = 0.15; f.breath = 0.18; f.flutter = 0.9; f.rough = 0.5; f.jitter = 0.05; f.tilt = 1500; f.low = 0.5;
      const m = 1 + 0.5 * Math.sin(TAU * 1.9 * t + seed) + 0.3 * (w - 0.5);
      set4(f.F, 250 * m, 560 * m, 1100, 2100); set4(f.B, 60, 90, 200, 500); set4(f.G, 1, 1, 0.45, 0.1);
    },
  }, r);
  const n = 17;
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (d - 0.2) * (i + r.next()) / n;
    bubble(o, t, r.range(150, 460), r.range(0.4, 1.3), r.range(0.018, 0.045), r.range(0.15, 0.5));
  }
  bubble(o, d + 0.02, 210, 1.6, 0.045, 0.7);
  return o;
}

/** "Ah… CHOO!" */
export function sneeze(v: number, r: Rng): Buf {
  const p = [1, 1.28, 0.8][v], hold = [0.14, 0.24, 0.1][v], o = secs(1.25);
  noise(o, r, { t: 0.005, dur: 0.2, f: (u) => 900 + 500 * u, q: 1.2, g: 0.45, env: swell });
  sing(o, 0.13, {
    dur: 0.25,
    at(t, f) {
      f.f0 = p * key(t, [0, 165, 0.1, 215, 0.25, 350]);
      f.amp = key(t, [0, 0, 0.05, 0.6, 0.2, 1, 0.235, 0.9, 0.25, 0]);
      f.buzz = 0.3; f.breath = 0.35; f.flutter = 0.5; f.rough = 0.1; f.tilt = 5000; f.low = 0.1; f.jitter = 0.015;
      set4(f.F, 860, 1480, 2650, 3700); set4(f.B, 110, 130, 200, 300); set4(f.G, 1, 0.8, 0.4, 0.2);
    },
  }, r, 0.75);
  const x = 0.38 + hold;
  noise(o, r, { t: x, dur: 0.17, f: (u) => 6200 - 2200 * u, q: 1.1, g: 2.2, env: (u) => Math.min(1, u * 14) * (1 - u) ** 0.8 });
  noise(o, r, { t: x, dur: 0.1, f: 1500, q: 0.6, g: 1.1 });
  sing(o, x + 0.06, {
    dur: 0.36,
    at(t, f) {
      f.f0 = p * key(t, [0, 330, 0.06, 300, 0.36, 128]);
      f.amp = key(t, [0, 0, 0.03, 1, 0.16, 0.8, 0.36, 0]);
      f.buzz = 0.45; f.breath = 0.5; f.flutter = 0.6; f.rough = 0.3; f.tilt = 6000; f.low = 0.2; f.jitter = 0.03;
      set4(f.F, 310, 2250, 2950, 3700); set4(f.B, 70, 140, 200, 300); set4(f.G, 1, 0.9, 0.7, 0.35);
    },
  }, r, 1);
  crackle(o, r, { t: x + 0.04, dur: 0.4, n: 30, f: [1800, 6000], tau: [0.001, 0.004], g: 0.5, skew: 1.8 });
  return o;
}

// ---------------------------------------------------------------- the neighbours (ambience only)
/** A cow two farms away. */
export function cow(v: number, r: Rng): Buf {
  const d = [1.7, 2.1][v], o = secs(d);
  sing(o, 0, {
    dur: d,
    at(t, f) {
      const u = t / d;
      f.f0 = [108, 96][v] * key(u, [0, 0.82, 0.2, 1.05, 0.6, 1.12, 0.85, 1, 1, 0.78]);
      f.amp = key(u, [0, 0, 0.12, 0.6, 0.5, 1, 0.8, 0.8, 1, 0]);
      f.buzz = 0.25; f.breath = 0.08; f.rough = 0.12; f.jitter = 0.012; f.tilt = 1600; f.low = 0.5;
      set4(f.F, key(u, [0, 250, 0.35, 420, 0.7, 520, 1, 330]), key(u, [0, 640, 0.35, 820, 0.7, 1000, 1, 700]), 2200, 3100); set4(f.B, 70, 100, 220, 400); set4(f.G, 1, 0.6, 0.12, 0.03);
    },
  }, r);
  const lp = new Svf(750, 0.6);
  for (let i = 0; i < o.length; i++) o[i] = lp.lp(o[i]);
  return room(o, 1.1, 0.75, 0.35);
}

const chirp = (o: Buf, t: number, d: number, f: readonly number[], g: number, warble = 0, rate = 30): void => {
  const i0 = Math.round(t * SR), n = Math.round(d * SR);
  let ph = 0, hz = 0, a = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    if (i % 16 === 0) { const u = i / n; hz = key(u, f) * (1 + warble * Math.sin(TAU * rate * i / SR)); a = Math.sin(Math.PI * u) ** 1.2 * g; }
    ph += hz / SR;
    o[i0 + i] += (osc(ph) + 0.12 * osc(2 * ph)) * a;
  }
};
export const BIRDS = 7;
/** Small birds with nothing to hide. Kept above the calls in pitch, so they never mask one. */
export function bird(v: number): Buf {
  const o = secs(1.3);
  if (v === 0) for (let i = 0; i < 3; i++) chirp(o, i * 0.16, 0.09, [0, 5200, 0.4, 4100, 1, 4700], 1 - i * 0.15);
  else if (v === 1) { chirp(o, 0, 0.26, [0, 4300, 1, 4200], 1); chirp(o, 0.32, 0.34, [0, 3500, 1, 3420], 0.9); }
  else if (v === 2) chirp(o, 0, 0.75, [0, 3900, 0.5, 4500, 1, 3600], 0.9, 0.06, 26);
  else if (v === 3) { chirp(o, 0, 0.12, [0, 3200, 1, 5200], 0.8); chirp(o, 0.15, 0.12, [0, 5200, 1, 3600], 1); chirp(o, 0.34, 0.2, [0, 3600, 0.5, 4600, 1, 4400], 0.9); }
  else if (v === 4) for (let i = 0; i < 6; i++) chirp(o, i * 0.095, 0.055, [0, 4600, 1, 3700], 0.9 - Math.abs(i - 2.5) * 0.12);
  else if (v === 5) { chirp(o, 0, 0.3, [0, 520, 0.3, 610, 1, 540], 1); chirp(o, 0.36, 0.5, [0, 540, 1, 500], 0.8); }
  else { chirp(o, 0, 0.15, [0, 2900, 1, 3300], 0.9); chirp(o, 0.2, 0.15, [0, 2900, 1, 3300], 0.9); chirp(o, 0.4, 0.35, [0, 3900, 0.3, 3000, 1, 2800], 1, 0.02, 40); }
  return room(o, 0.7, 0.55, 0.3);
}
