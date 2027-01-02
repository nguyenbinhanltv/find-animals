// Ambience: the sound of nothing much happening, and of a room with no windows.
import { clamp, TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { bubble, key, loopify, mix, modal, noise, osc, room, secs, SR, Svf, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { sing } from './voice.ts';

/** Brown-ish noise: leaky integration, no DC. */
export const brown = (r: Rng): (() => number) => { let b = 0; return () => (b = b * 0.985 + (r.next() * 2 - 1) * 0.13); };

/** Wind over grass, 9 s. The gusts have whole cycles per loop; the noise is cross-folded. */
export function wind(r: Rng): Buf[] {
  const L = 9, X = 0.8;
  return [0, 1].map((side) => {
    const o = secs(L + X), b = brown(r), low = new Svf(300, 0.5), floor = new Svf(110, 0.7), grass = new Svf(4200, 0.45), leaf = new Svf(1500, 0.6);
    let g = 0;
    for (let i = 0; i < o.length; i++) {
      if (i % 64 === 0) {
        const t = i / SR + side * 0.35;
        g = clamp(0.5 + 0.27 * Math.sin(TAU * t / L) + 0.2 * Math.sin(TAU * 3 * t / L + 1.3) + 0.13 * Math.sin(TAU * 5 * t / L + 4), 0.05, 1.1);
        low.set(260 + 420 * g, 0.5);
        grass.set(3400 + 1500 * g, 0.45);
      }
      const w = r.next() * 2 - 1;
      o[i] = floor.hp(low.lp(b())) * (0.35 + 0.65 * g) + grass.bp(w) * g * g * 0.05 + leaf.bp(w) * g * 0.05;
    }
    return loopify(o, L);
  });
}

/** The same with its sleeves rolled up, 6 s: a gap under the barn door, and a cloth somebody forgot on the line. */
export function gale(r: Rng): Buf[] {
  const L = 6, X = 0.8;
  return [0, 1].map((side) => {
    const o = secs(L + X), b = brown(r), low = new Svf(500, 0.6), floor = new Svf(120, 0.7), gap = new Svf(820, 9), leaf = new Svf(2900, 0.5);
    let g = 0, flap = 0;
    for (let i = 0; i < o.length; i++) {
      if (i % 64 === 0) {
        const t = i / SR + side * 0.22, w = TAU * t / L;
        g = clamp(0.66 + 0.2 * Math.sin(2 * w) + 0.16 * Math.sin(5 * w + 1) + 0.1 * Math.sin(9 * w + 2), 0.1, 1.15);
        low.set(380 + 620 * g, 0.6); gap.set(560 + 420 * g + side * 70, 9); leaf.set(2300 + 1300 * g, 0.5);
        flap = Math.max(0, Math.sin(38 * w)) ** 6 * clamp(2.4 * g - 1.6, 0, 1);
      }
      const w = r.next() * 2 - 1;
      o[i] = floor.hp(low.lp(b())) * (0.3 + 0.7 * g) * 0.7 + gap.bp(w) * g * g * 2.4 + leaf.bp(w) * (0.09 * g + 0.22 * flap);
    }
    return loopify(o, L);
  });
}

/** Crickets with a work ethic, 7 s. */
export function insects(r: Rng): Buf[] {
  const L = 7;
  const voices = [{ f: 4350, every: 1.0, n: 3, pan: 0.15, g: 1 }, { f: 4720, every: 1.4, n: 4, pan: 0.85, g: 0.7 }, { f: 5300, every: 0.5, n: 2, pan: 0.6, g: 0.32 }];
  const out = [secs(L), secs(L)];
  for (const v of voices) {
    for (let k = 0; k < Math.round(L / v.every); k++) {
      const start = k * v.every + 0.08 * r.next(), loud = v.g * (0.6 + 0.4 * r.next());
      for (let p = 0; p < v.n; p++) {
        const i0 = Math.round((start + p * 0.052) * SR), n = Math.round(0.034 * SR), w = v.f * (1 + 0.004 * r.next()) / SR;
        for (let i = 0; i < n; i++) {
          const s = osc(w * i) * Math.sin(Math.PI * i / n) ** 2 * loud, j = (i0 + i) % out[0].length;
          out[0][j] += s * Math.sqrt(1 - v.pan); out[1][j] += s * Math.sqrt(v.pan);
        }
      }
    }
  }
  return out;
}

/** The darkroom, 4 s: low room tone, a tired extractor fan, a mains transformer. */
export function darkroom(r: Rng): Buf[] {
  const L = 4, X = 0.5;
  return [0, 1].map((side) => {
    const o = secs(L + X), b = brown(r), rumble = new Svf(190, 0.6), floor = new Svf(70, 0.7), air = new Svf(430, 0.8);
    let a = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR;
      if (i % 32 === 0) { const blade = 0.5 + 0.5 * osc(9 * t + side * 0.08); a = (0.1 + 0.2 * blade * blade) * (0.85 + 0.15 * osc(2.25 * t)); }
      o[i] = floor.hp(rumble.lp(b())) * 0.55 + air.bp(r.next() * 2 - 1) * a + osc(100 * t) * 0.03 + osc(200 * t) * 0.014 + osc(300 * t) * 0.006;
    }
    return loopify(o, L);
  });
}
/** Developer, one drop at a time. */
export function drip(v: number, r: Rng): Buf {
  const o = secs(0.3), f = [980, 1240, 820][v];
  noise(o, r, { t: 0.001, dur: 0.008, f: 3500, q: 0.8, g: 0.3 });
  bubble(o, 0.004, f, 0.45, 0.02, 1); bubble(o, 0.05, f * 1.4, 0.6, 0.012, 0.4);
  return room(o, 1.2, 0.8, 0.45);
}

/** Dry metal on dry metal: a creak is a voice whose pitch is the stick-slip rate. */
export const creak = (o: Buf, r: Rng, t0: number, d: number, rate: readonly number[], f: number, g: number): void => {
  sing(o, t0, {
    dur: d,
    at(t, v) {
      const u = t / d, k = key(u, rate);
      v.f0 = k; v.amp = key(u, [0, 0, 0.15, 1, 0.8, 0.8, 1, 0]); v.buzz = 1; v.rough = 0.45; v.jitter = 0.12; v.breath = 0.04; v.flutter = 1; v.tilt = 9000; v.low = 0;
      const m = (k / rate[1]) ** 0.22;
      v.F[0] = f * m; v.F[1] = f * 1.94 * m; v.F[2] = f * 3.1 * m; v.F[3] = f * 4.6; v.B[0] = 45; v.B[1] = 70; v.B[2] = 110; v.B[3] = 200; v.G[0] = 0.8; v.G[1] = 1; v.G[2] = 0.5; v.G[3] = 0.25;
    },
  }, r, g);
};
/** The weathervane considers turning. */
export function vane(v: number, r: Rng): Buf {
  const o = secs(1.9);
  if (v === 0) { creak(o, r, 0.01, 0.8, [0, 46, 0.5, 128, 1, 70], 640, 0.9); creak(o, r, 1.0, 0.45, [0, 70, 1, 38], 560, 0.6); }
  else if (v === 1) creak(o, r, 0.01, 1.3, [0, 34, 0.35, 92, 0.6, 74, 1, 150], 700, 0.9);
  else { creak(o, r, 0.01, 0.5, [0, 110, 1, 52], 610, 0.8); creak(o, r, 0.65, 0.9, [0, 42, 0.7, 100, 1, 60], 660, 0.9); }
  return room(o, 0.6, 0.45, 0.35);
}

// ---------------------------------------------------------------- positional loops
/** Feed cart, 3.2 s = four turns of a wheel that is nearly round. */
export function cart(r: Rng): Buf {
  const L = 3.2, X = 0.3, o = secs(L + X), b = brown(r), lp = new Svf(330, 0.7), floor = new Svf(90, 0.7), gravel = new Svf(1500, 0.5);
  let lump = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 32 === 0) lump = 0.5 + 0.5 * osc(i / SR / 0.8 + 0.25);
    o[i] = floor.hp(lp.lp(b())) * (0.5 + 0.5 * lump * lump * lump) + gravel.bp(r.next() * 2 - 1) * (0.07 + 0.12 * lump);
  }
  const x = loopify(o, L);
  for (let k = 0; k < 4; k++) {
    const t = k * 0.8;
    creak(x, r, t + 0.2, 0.3, [0, 62 + 6 * (k % 2), 0.6, 104, 1, 88], 760, 0.9);
    thud(x, t + 0.03, 130, 74, 0.03, 0.55);
    modal(x, t + 0.032, [[270, 0.03, 1], [455, 0.02, 0.6], [820, 0.01, 0.3]], 0.34);
    modal(x, t + 0.43 + 0.03 * r.next(), [[340, 0.02, 1], [610, 0.014, 0.6]], 0.2);
    if (k % 2) modal(x, t + 0.56, [[1046, 0.1, 0.4], [1254, 0.07, 0.25]], 0.07);
  }
  return x;
}
/** The pond licking its shore, 5 s. */
export function water(r: Rng): Buf {
  const L = 5, X = 0.5, o = secs(L + X), f = new Svf(700, 0.8);
  let a = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 64 === 0) { const t = i / SR / L, s = osc(2 * t); f.set(480 + 260 * s, 0.8); a = 0.1 + 0.09 * s + 0.05 * osc(5 * t); }
    o[i] = f.bp(r.next() * 2 - 1) * a;
  }
  const x = loopify(o, L);
  for (let i = 0; i < 26; i++) {
    const one = secs(0.2);
    bubble(one, 0, r.range(330, 1000), r.range(0.2, 0.8), r.range(0.012, 0.03), 0.07 * (0.4 + r.next()));
    mix(x, one, r.next() * (L - 0.2));
  }
  return x;
}
/** The Farmer's bicycle, 2.1 s: three turns of the cranks, seven of the wheels, and one screw missing from the mudguard. */
export function bike(r: Rng): Buf {
  const L = 2.1, X = 0.3, o = secs(L + X), gravel = new Svf(1900, 0.5), road = new Svf(360, 0.7), floor = new Svf(110, 0.7), b = brown(r);
  let bump = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 32 === 0) bump = 0.5 + 0.5 * osc(7 * i / SR / L);
    o[i] = gravel.bp(r.next() * 2 - 1) * (0.13 + 0.07 * bump) + floor.hp(road.lp(b())) * (0.3 + 0.25 * bump * bump);
  }
  const x = loopify(o, L), wrapped = (t: number, d: number, f: (one: Buf) => void): void => { const s = secs(d); f(s); mix(x, s, t % L); if (t % L + d > L) mix(x, s.slice(Math.round((L - t % L) * SR)), 0); };
  // Chain over the sprocket.
  for (let i = 0; i < 48; i++) wrapped(i * L / 48 + 0.004 * r.next(), 0.03, (s) => modal(s, 0, [[2850 + 260 * (i % 3), 0.005, 1], [4600, 0.003, 0.5]], 0.1 + 0.09 * r.next()));
  for (let k = 0; k < 7; k++) {
    const t = k * L / 7;
    // The mudguard: struck once by the wheel, and then it goes on talking.
    for (let i = 0, at = t + 0.02 * r.next(), g = 0.5 + 0.35 * r.next(); i < 5; i++) { const q = 1 + 0.03 * r.next(); wrapped(at, 0.16, (s) => { modal(s, 0, [[523 * q, 0.022, 1], [874 * q, 0.02, 0.85], [1490 * q, 0.014, 0.7], [2380 * q, 0.008, 0.45]], g); noise(s, r, { t: 0, dur: 0.012, f: 2400, q: 0.6, g: 0.5 * g }); }); at += 0.036 - 0.003 * i; g *= 0.68; }
    wrapped(t + 0.15, 0.2, (s) => { thud(s, 0, 150, 84, 0.02, 0.35); modal(s, 0, [[330, 0.025, 1], [1120, 0.012, 0.4]], 0.22); });
  }
  for (let k = 0; k < 3; k++) wrapped(k * L / 3 + 0.34, 0.2, (s) => creak(s, r, 0, 0.17, [0, 210, 0.5, 290 + 12 * k, 1, 240], 1350, 0.5));
  return x;
}
/** The hay wagon on the move, 4.2 s: two turns of wheels made by somebody's grandfather. */
export function wagon(r: Rng): Buf {
  const L = 4.2, X = 0.4, o = secs(L + X), b = brown(r), lp = new Svf(240, 0.8), floor = new Svf(65, 0.7), stones = new Svf(900, 0.5);
  let lump = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 32 === 0) lump = 0.5 + 0.5 * osc(2 * i / SR / L + 0.6);
    o[i] = floor.hp(lp.lp(b())) * (0.5 + 0.4 * lump * lump) + stones.bp(r.next() * 2 - 1) * (0.1 + 0.12 * lump);
  }
  const x = loopify(o, L);
  for (let k = 0; k < 2; k++) {
    const t = k * L / 2;
    creak(x, r, t + 0.16, 0.85, [0, 26, 0.5, 47 + 4 * k, 1, 34], 290, 2.6);
    creak(x, r, t + 1.16, 0.6, [0, 52, 0.4, 84, 1, 62 - 6 * k], 470, 1.7);
    for (const [s, g] of [[0.04, 1], [1.08, 0.7], [1.55, 0.4]] as const) { thud(x, t + s, 104, 54, 0.05, 0.9 * g); modal(x, t + s, [[186, 0.05, 1], [312, 0.035, 0.7], [560, 0.018, 0.4]], 0.5 * g); }
    modal(x, t + 1.56, [[930, 0.05, 0.5], [1480, 0.03, 0.3]], 0.16);
  }
  return x;
}
