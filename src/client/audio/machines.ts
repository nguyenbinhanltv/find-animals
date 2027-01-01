// The instant camera: an opinionated little machine.
import { TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { crackle, key, loopify, modal, noise, osc, secs, SR, Svf, swell, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { sing } from './voice.ts';

export function shutter(v: number, r: Rng): Buf {
  const o = secs(0.42), p = [1, 0.96, 1.05][v];
  const clack = (t: number, g: number, k: number): void => {
    noise(o, r, { t, dur: 0.02, f: 3600 * k, q: 0.6, g: 1.3 * g });
    modal(o, t, [[3150 * p * k, 0.006, 0.7], [1720 * p * k, 0.011, 0.9], [840 * p * k, 0.016, 0.8]], g);
    thud(o, t, 190 * k, 84, 0.024, 1.1 * g);
  };
  clack(0.002, 0.8, 1.12);
  noise(o, r, { t: 0.016, dur: 0.05, f: (u) => 2200 + 2400 * u, q: 1.2, g: 0.5, env: swell });
  clack(0.066, 1.1, 0.9);
  modal(o, 0.07, [[2640 * p, 0.05, 0.16], [3980 * p, 0.035, 0.1], [412 * p, 0.03, 0.4]], 1);
  clack(0.128, 0.35, 1.3);
  return o;
}

interface Motor { dur: number; /** Hz */ f(t: number): number; amp(t: number): number; /** rubber roller flutter, Hz */ roller: number; grit: number }
/** Small DC motor: commutator buzz, gear whine six times up, rollers chopping both. */
function motor(o: Buf, t0: number, m: Motor, r: Rng): void {
  const i0 = Math.round(t0 * SR), n = Math.min(Math.round(m.dur * SR), o.length - i0), body = new Svf(620, 0.8), air = new Svf(2600, 0.8);
  let ph = 0, rp = 0, f = m.f(0), a = 0, wob = 0;
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) { f = m.f(i / SR); a = m.amp(i / SR); wob += ((r.next() * 2 - 1) - wob) * 0.05; }
    ph += f * (1 + m.grit * 0.1 * wob) / SR; rp += m.roller * (f / 150) / SR;
    const s = osc(ph), c = osc(rp), chop = 0.72 + 0.28 * c * c * c;
    const hum = s * 0.55 + osc(2 * ph + 0.08) * 0.5 + osc(3 * ph) * 0.28 + osc(4 * ph + 0.16) * 0.2;
    const gear = osc(6 * ph + 0.13 * s + 1) * 0.2 + osc(11.02 * ph) * 0.07;
    const grit = (r.next() * 2 - 1) * (0.25 + 0.75 * (rp % 1 < 0.25 ? 1 : 0));
    const x = (hum + gear) * chop;
    o[i0 + i] += a * (x * 0.55 + body.bp(x) * 0.5 + air.bp(grit) * (0.25 + m.grit));
  }
}

/** Smooth and proud: the motor hums a rising fourth and sets the print down gently. */
export function printOk(v: number, r: Rng): Buf {
  const o = secs(1.75), k = [1, 1.06][v];
  modal(o, 0.002, [[620, 0.014, 1], [1410, 0.008, 0.6]], 0.5);
  motor(o, 0.03, {
    dur: 1.42, roller: 21, grit: 0.05,
    f: (t) => k * key(t, [0, 60, 0.09, 147, 0.62, 147, 0.7, 196, 1.28, 196, 1.42, 120]),
    amp: (t) => key(t, [0, 0, 0.06, 0.8, 0.62, 0.8, 0.72, 1, 1.26, 0.95, 1.42, 0]),
  }, r);
  noise(o, r, { t: 0.15, dur: 1.2, f: (u) => 3600 + 1400 * u, q: 0.6, g: 0.22, env: swell });
  modal(o, 1.47, [[740, 0.02, 1], [1110, 0.014, 0.5]], 0.55);
  modal(o, 1.53, [[1567.98, 0.06, 1], [3135, 0.025, 0.3]], 0.22);
  return o;
}
/** Strained and crooked: it starts well, thinks about it, and chews the corner. */
export function printBad(v: number, r: Rng): Buf {
  const o = secs(1.9), k = [1, 0.94][v];
  modal(o, 0.002, [[620, 0.014, 1], [1410, 0.008, 0.6]], 0.5);
  motor(o, 0.03, {
    dur: 1.55, roller: 15, grit: 0.45,
    f: (t) => k * key(t, [0, 60, 0.09, 150, 0.3, 146, 0.48, 92, 0.6, 138, 0.74, 84, 0.86, 132, 1.0, 76, 1.16, 104, 1.55, 42]),
    amp: (t) => key(t, [0, 0, 0.06, 0.8, 0.44, 0.9, 0.5, 0.5, 0.6, 1, 0.72, 0.45, 0.86, 1, 1.0, 0.5, 1.16, 0.95, 1.55, 0]),
  }, r);
  // Paper going in at an angle.
  for (const [t, d] of [[0.46, 0.12], [0.72, 0.13], [0.98, 0.16]] as const) {
    crackle(o, r, { t, dur: d, n: 38, f: [1300, 5600], tau: [0.0008, 0.003], g: 0.5 });
    noise(o, r, { t, dur: d, f: (u) => 1900 - 800 * u, q: 3, g: 0.8, env: swell });
  }
  for (let i = 0; i < 5; i++) modal(o, 1.16 + i * 0.05 + i * i * 0.012, [[930, 0.008, 1], [2100, 0.004, 0.6]], 0.45 - i * 0.05);
  thud(o, 1.66, 150, 70, 0.04, 0.9); modal(o, 1.66, [[330, 0.03, 1], [505, 0.02, 0.6]], 0.6);
  return o;
}
/** KRRNCH. Then a gear remembering how many teeth it used to have. */
export function jam(v: number, r: Rng): Buf {
  const o = secs(1.3), k = [1, 0.93][v];
  thud(o, 0.002, 210, 66, 0.05, 1);
  modal(o, 0.002, [[480 * k, 0.02, 1], [1130 * k, 0.014, 0.8], [2270 * k, 0.008, 0.5]], 0.8);
  noise(o, r, { t: 0.004, dur: 0.34, f: (u) => 3000 - 1900 * u, q: 0.9, g: 1.2, env: (u) => (0.55 + 0.45 * Math.sin(u * 62)) * (1 - u) });
  crackle(o, r, { t: 0.01, dur: 0.42, n: 120, f: [900, 5800], tau: [0.001, 0.004], g: 0.75, skew: 1.3 });
  motor(o, 0.02, { dur: 0.85, roller: 30, grit: 0.7, f: (t) => key(t, [0, 190, 0.3, 120, 0.85, 34]), amp: (t) => key(t, [0, 0, 0.04, 0.9, 0.35, 0.8, 0.85, 0]) }, r);
  let t = 0.36;
  for (let i = 0; i < 6; i++) {
    modal(o, t, [[1040 * k, 0.009, 1], [2390 * k, 0.005, 0.6], [520 * k, 0.014, 0.6]], 0.75 - i * 0.08);
    t += 0.06 + i * 0.026;
  }
  return o;
}
/** Loop, 2 s: straining, slipping, straining. Everything turns a whole number of times. */
export function jamWhirr(r: Rng): Buf {
  const L = 2, o = secs(L + 0.2);
  motor(o, 0, { dur: L + 0.2, roller: 16, grit: 0.5, f: (t) => 118 - 24 * Math.cos(TAU * t) ** 3, amp: (t) => 0.8 + 0.2 * Math.sin(TAU * t) }, r);
  const x = loopify(o, L);
  for (let i = 0; i < 14; i++) {
    const t = (i * L) / 14 + 0.004 * r.next(), s = i % 7;
    if (s > 4) continue;
    modal(x, Math.min(t, L - 0.06), [[980 + 30 * s, 0.006, 1], [2280, 0.003, 0.6]], 0.34 + 0.05 * s);
  }
  return x;
}
export function fixed(_v: number, r: Rng): Buf {
  const o = secs(0.95);
  thud(o, 0.002, 190, 88, 0.035, 1); modal(o, 0.002, [[520, 0.022, 1], [1250, 0.012, 0.7]], 0.9);
  noise(o, r, { t: 0.002, dur: 0.03, f: 2600, q: 0.6, g: 0.7 });
  motor(o, 0.1, { dur: 0.3, roller: 24, grit: 0.05, f: (t) => key(t, [0, 80, 0.24, 236, 0.3, 236]), amp: (t) => key(t, [0, 0, 0.05, 0.6, 0.22, 0.6, 0.3, 0]) }, r);
  modal(o, 0.42, [[1174.7, 0.13, 1], [2349, 0.06, 0.3], [3520, 0.03, 0.15]], 0.5);
  modal(o, 0.53, [[1568, 0.16, 1], [3136, 0.07, 0.3], [4700, 0.03, 0.12]], 0.5);
  return o;
}
export function focusTick(v: number, r: Rng): Buf {
  const o = secs(0.05), p = [1, 1.05, 0.96][v];
  modal(o, 0.001, [[2350 * p, 0.0045, 1], [3900 * p, 0.0025, 0.6], [1180 * p, 0.006, 0.4]], 1);
  noise(o, r, { t: 0.001, dur: 0.006, f: 4200, q: 0.7, g: 0.5 });
  return o;
}
export function focusLock(_v: number, r: Rng): Buf {
  const o = secs(0.4);
  for (const [t, f] of [[0.001, 1318.5], [0.075, 1760]] as const) {
    modal(o, t, [[f, 0.045, 1], [f * 2.01, 0.018, 0.35], [f * 3.9, 0.006, 0.3]], 0.8);
    noise(o, r, { t, dur: 0.008, f: 3600, q: 0.7, g: 0.4 });
  }
  return o;
}
/** Trigger pulled, nobody home. */
export function dry(v: number, r: Rng): Buf {
  const o = secs(0.24), p = [1, 1.07][v];
  modal(o, 0.001, [[1290 * p, 0.007, 1], [655 * p, 0.014, 0.9], [2750 * p, 0.004, 0.5]], 1);
  noise(o, r, { t: 0.001, dur: 0.01, f: 2400, q: 0.7, g: 0.5 });
  modal(o, 0.07, [[545 * p, 0.012, 1], [1120 * p, 0.007, 0.6]], 0.55);
  modal(o, 0.072, [[405, 0.045, 0.14]], 1);
  return o;
}

// ---------------------------------------------------------------- the trap camera on its post
/** An old flash bulb: pop, tinkle, and the long whine of something charging up for next time. */
export function flash(v: number, r: Rng): Buf {
  const o = secs(1.75), p = [1, 0.94][v];
  modal(o, 0.002, [[1720, 0.008, 1], [3150, 0.005, 0.7], [690, 0.014, 0.6]], 0.7);
  noise(o, r, { t: 0.03, dur: 0.11, f: (u) => 4200 - 3000 * u, q: 0.45, g: 2.4, env: (u) => (1 - u) ** 2.5 }); thud(o, 0.03, 330 * p, 92, 0.045, 1.3);
  crackle(o, r, { t: 0.05, dur: 0.34, n: 42, f: [3000, 9000], tau: [0.0006, 0.003], g: 0.45, skew: 2 });
  for (const [t, f] of [[0.09, 3350], [0.15, 4480], [0.24, 3900]] as const) modal(o, t, [[f * p, 0.05, 1], [f * 1.58 * p, 0.03, 0.5]], 0.14);
  const i0 = Math.round(0.16 * SR), n = Math.round(1.5 * SR);
  let ph = 0, f = 0, a = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    if (i % 32 === 0) { const u = i / n; f = p * (900 + 4700 * (1 - Math.exp(-2.6 * u))) * (1 + 0.006 * osc(23 * i / SR)); a = 0.3 * key(u, [0, 0, 0.12, 1, 0.55, 0.6, 1, 0]); }
    ph += f / SR;
    o[i0 + i] += (osc(ph) + 0.3 * osc(2 * ph) + 0.35 * osc(0.5 * ph)) * a;
  }
  return o;
}
/** A dry pivot. `to` < 1 turns away, > 1 comes back. */
const swivel = (o: Buf, r: Rng, t: number, d: number, f: number, to: number, g: number): void => sing(o, t, {
  dur: d,
  at(s, v) {
    const u = s / d;
    v.f0 = f * (1 + (to - 1) * u) * (1 + 0.05 * Math.sin(u * 31)); v.amp = key(u, [0, 0, 0.12, 1, 0.8, 0.7, 1, 0]); v.buzz = 0.9; v.rough = 0.25; v.jitter = 0.05; v.breath = 0.08; v.flutter = 1; v.tilt = 9000; v.low = 0;
    v.F[0] = 1150; v.F[1] = 2250; v.F[2] = 3400; v.F[3] = 4800; v.B[0] = 90; v.B[1] = 110; v.B[2] = 180; v.B[3] = 300; v.G[0] = 0.6; v.G[1] = 1; v.G[2] = 0.5; v.G[3] = 0.2;
  },
}, r, g);
const tin = (o: Buf, r: Rng, t: number, p: number, g: number): void => { modal(o, t, [[388 * p, 0.035, 1], [742 * p, 0.028, 0.8], [1310 * p, 0.018, 0.6], [2480 * p, 0.009, 0.4]], g); noise(o, r, { t, dur: 0.02, f: 2100, q: 0.6, g: 0.8 * g }); };
/** Head against tin box: it looks the other way now. */
export function knock(v: number, r: Rng): Buf {
  const o = secs(0.95), p = [1, 0.93, 1.06][v];
  thud(o, 0.002, 180 * p, 84, 0.03, 1); tin(o, r, 0.002, p, 1); swivel(o, r, 0.07, 0.34, 330 * p, 0.62, 0.5);
  tin(o, r, 0.45, p * 0.9, 0.55); tin(o, r, 0.56, p * 0.93, 0.3); tin(o, r, 0.63, p * 0.95, 0.16);
  return o;
}
/** Back, click by click, and a pat on the head. */
export function mend(v: number, r: Rng): Buf {
  const o = secs(1.05), p = [1, 1.06][v];
  swivel(o, r, 0.002, 0.36, 215 * p, 1.5, 0.45);
  for (let i = 0; i < 5; i++) { const t = 0.05 + i * 0.075; modal(o, t, [[1180 * p * (1 + 0.03 * i), 0.009, 1], [2410 * p, 0.005, 0.6], [560 * p, 0.013, 0.5]], 0.5 + 0.06 * i); noise(o, r, { t, dur: 0.008, f: 3000, q: 0.7, g: 0.3 }); }
  modal(o, 0.48, [[1480, 0.05, 1], [2960, 0.02, 0.3]], 0.2);
  for (const [t, g] of [[0.6, 0.8], [0.75, 1]] as const) { tin(o, r, t, p * 1.12, 0.6 * g); thud(o, t, 200, 110, 0.02, 0.8 * g); }
  return o;
}

// ---------------------------------------------------------------- the bicycle
/** Stand up, chain tight, and a saddle that has carried heavier things, but not gladly. */
export function mount(v: number, r: Rng): Buf {
  const o = secs(0.95), p = [1, 0.94][v];
  modal(o, 0.002, [[640 * p, 0.05, 1], [1180 * p, 0.035, 0.8], [2050 * p, 0.022, 0.5], [3300 * p, 0.012, 0.35]], 0.9); noise(o, r, { t: 0.002, dur: 0.02, f: 2800, q: 0.6, g: 0.7 }); thud(o, 0.002, 190, 100, 0.02, 0.5);
  for (let i = 0; i < 6; i++) modal(o, 0.13 + i * 0.035 + 0.01 * r.next(), [[2700 * p * (1 + 0.1 * r.next()), 0.007, 1], [4150 * p, 0.004, 0.6]], 0.34);
  swivel(o, r, 0.33, 0.2, 265 * p, 0.7, 0.5); swivel(o, r, 0.56, 0.13, 220 * p, 1.35, 0.32);
  thud(o, 0.35, 125 * p, 66, 0.04, 0.9); crackle(o, r, { t: 0.6, dur: 0.28, n: 30, f: [1000, 4200], tau: [0.001, 0.004], g: 0.35, skew: 1.3 });
  return o;
}
/** Thumb, twice: trrring-trrring. */
export function bikeBell(v: number, r: Rng): Buf {
  const o = secs(1.55), f = [2217.5, 2093][v];
  for (const [t0, n] of [[0.002, 6], [0.3, 7]] as const) for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.031, g = key(i / n, [0, 0.6, 0.4, 1, 1, 0.7]);
    modal(o, t, [[f, 0.27, 1], [f * 1.007, 0.24, 0.7], [f * 2.71, 0.09, 0.5], [f * 4.6, 0.03, 0.25]], 0.24 * g, 0.0003);
    noise(o, r, { t, dur: 0.006, f: 5200, q: 0.7, g: 0.35 * g });
  }
  return o;
}
