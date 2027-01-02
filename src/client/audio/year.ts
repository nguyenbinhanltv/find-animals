// What the year sounds like when nobody does anything. Loops are beds: whatever they have to say, they say it above
// or below a growling stomach, never on top of it (tests/unit/sound.test.ts has the scales).
import { clamp, lerp, TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import { honk } from './animals.ts';
import { brown } from './beds.ts';
import { bubble, crackle, key, loopify, mix, modal, noise, osc, room, secs, SR, Svf, thud } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { one } from './foley.ts';
import { sing } from './voice.ts';

/** Something short, anywhere in a loop: what sticks out at the end comes back in at the start. */
const round = (x: Buf, s: Buf, t: number, g = 1): void => { const L = x.length / SR; mix(x, s, t, g); if (t + s.length / SR > L) mix(x, s.slice(Math.round((L - t) * SR)), 0, g); };
/** Left and right of somebody who stands in the middle. */
const sides = (pan: number): readonly [number, number] => [Math.sqrt(1 - pan), Math.sqrt(pan)];

// ---------------------------------------------------------------- summer
/**
 * One cicada, sample by sample: two drum skins on a hollow belly. `buzz`: how often a second they click,
 * `beat`: how often it takes the whole song from the top.
 */
const drum = (r: Rng, f: number, buzz: number): ((t: number, a: number) => number) => {
  const belly = new Svf(f, 7), rib = new Svf(f * 1.34, 10);
  let ph = r.next(), pitch = ph;
  return (t, a) => {
    ph += buzz * (1 + 0.03 * osc(3.1 * t + 7)) / SR; pitch += f / SR;
    const k = 1 - (ph - Math.floor(ph)), w = (r.next() * 2 - 1) * k * k;
    return (belly.bp(1.5 * w + 0.35 * osc(pitch) * k) + 0.4 * rib.bp(w)) * a;
  };
};
/** The flamboyant tree at noon, 8 s: five of them near enough to have a name, and the rest of the province. */
export function cicadas(r: Rng): Buf[] {
  const L = 8, X = 0.9, out = [secs(L + X), secs(L + X)], n = out[0].length;
  for (const [f, buzz, beat, g, pan] of [[4250, 172, 0, 0.9, 0.2], [4900, 205, 5, 0.75, 0.78], [5600, 148, 0, 0.6, 0.55], [3750, 120, 7, 0.55, 0.9], [6400, 232, 3, 0.4, 0.08]] as const) {
    const sing1 = drum(r, f, buzz), [l, rr] = sides(pan), at = r.next();
    let a = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      // Whole numbers of turns in a loop, or it would be caught starting over.
      if (i % 64 === 0) a = g * (0.62 + 0.38 * osc(at + t / L + 4)) * (beat ? 0.35 + 0.65 * (0.5 + 0.5 * osc(at + beat * 4 * t / L)) ** 0.6 : 1);
      const s = sing1(t, a);
      out[0][i] += s * l; out[1][i] += s * rr;
    }
  }
  for (const o of out) { const far = new Svf(5200, 1.6); for (let i = 0; i < n; i++) o[i] += far.bp(r.next() * 2 - 1) * 0.2; }
  return out.map((o) => loopify(o, L));
}
/** The one on the nearest trunk. It clears its throat, gets going, cannot stop, and runs down like a toy. */
export const cicada = one(6, (o, r, v) => {
  const f = [4450, 3900, 5150][v], d = [5.4, 4.8, 5.9][v], s = drum(r, f, [150, 118, 186][v]), n = Math.round(d * SR);
  let a = 0, ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = t / d;
    if (i % 64 === 0) { ph += 64 * key(u, [0, 2.6, 0.4, 7, 0.55, 15, 0.8, 15, 1, 4]) / SR; a = key(u, [0, 0, 0.05, 0.25, 0.5, 0.8, 0.62, 1, 0.8, 0.9, 1, 0]) * lerp(0.5 + 0.5 * osc(ph), 1, key(u, [0, 0, 0.35, 0.15, 0.55, 0.9, 0.8, 0.85, 1, 0.1])); }
    o[i] = s(t, a);
  }
});

// ---------------------------------------------------------------- autumn
/** Evening in the stubble, 8 s: two that never breathe, and three that count. */
export function crickets(r: Rng): Buf[] {
  const L = 8, out = [secs(L), secs(L)], n = out[0].length;
  for (const [f, rate, g, pan] of [[2960, 43, 0.3, 0.22], [3380, 51, 0.22, 0.8]] as const) {
    const [l, rr] = sides(pan), w = Math.round(f * L) / L, p = r.next();
    for (let i = 0; i < n; i++) { const t = i / SR, wing = Math.max(0, osc(rate * t)), s = osc(w * t) * wing * wing * g * (0.7 + 0.3 * osc(p + 2 * t / L)); out[0][i] += s * l; out[1][i] += s * rr; }
  }
  for (const [f, every, syl, g, pan] of [[4050, 1, 3, 1, 0.3], [4480, 1.6, 4, 0.75, 0.7], [3700, 2, 5, 0.5, 0.95]] as const) {
    const [l, rr] = sides(pan);
    for (let k = 0; k < L / every; k++) {
      if (r.chance(0.12)) continue;
      const s = secs(0.05 * syl), loud = g * (0.65 + 0.35 * r.next());
      for (let p = 0; p < syl; p++) for (let i = 0, m = Math.round(0.036 * SR), i0 = Math.round(p * 0.047 * SR); i < m; i++) s[i0 + i] = (osc(f * i / SR) + 0.18 * osc(2 * f * i / SR)) * Math.sin(Math.PI * i / m) ** 1.4 * loud * (0.7 + 0.3 * p / syl);
      const t = k * every + 0.12 * r.next(); round(out[0], s, t, l); round(out[1], s, t, rr);
    }
  }
  return out;
}
/** Dry leaves on a swept yard, in a hurry. */
export const leaves = one(2.1, (o, r, v) => {
  const d = [1.5, 1.9, 1.1, 1.7][v], gust = (u: number): number => key(u, v % 2 ? [0, 0, 0.3, 1, 0.5, 0.35, 0.72, 0.8, 1, 0] : [0, 0, 0.45, 0.9, 0.7, 1, 1, 0]);
  crackle(o, r, { t: 0.02, dur: d, n: Math.round(170 * d), f: [1900, 7200], tau: [0.0004, 0.0024], g: 0.5, env: gust });
  // A big one, going end over end.
  for (let i = 0, t = 0.25 * d; t < 0.9 * d; i++, t += 0.07 + 0.06 * r.next()) noise(o, r, { t, dur: 0.03, f: 1700 + 500 * r.next(), q: 1.4, g: 0.7 * gust(t / d) });
  noise(o, r, { t: 0, dur: d, f: (u) => 3600 + 1500 * gust(u), q: 0.5, g: 0.16, env: gust });
});
/** Wild geese, a long way up, all of them giving directions. Nobody down here sounds like that. */
export const geese = one(6.5, (o, r, v) => {
  const x = secs(5.6), n = [13, 10][v], sky = new Svf(1500, 0.6), haze = new Svf(520, 0.7);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.7 * r.next()) / n, p = [1.62, 1.84, 1.5, 2.02][(i * 3 + v) % 4] * (1 + 0.04 * r.next());
    sing(x, 0.05 + 5 * u, honk(p, 0.2 + 0.1 * r.next(), 0.16), r, (0.3 + 0.7 * Math.sin(Math.PI * u)) * (0.6 + 0.4 * r.next()));
  }
  for (let i = 0; i < x.length; i++) x[i] = haze.hp(sky.lp(x[i]));
  o.set(room(x, 0.9, 0.62, 0.35).subarray(0, o.length));
});

// ---------------------------------------------------------------- winter
/** The north-east wind, 9 s. It has come a long way, it is not loud, and it finds the gap in the fence. */
export function chill(r: Rng): Buf[] {
  const L = 9, X = 0.9;
  return [0, 1].map((side) => {
    const o = secs(L + X), b = brown(r), low = new Svf(120, 0.7), low2 = new Svf(120, 0.6), floor = new Svf(38, 0.7), gap = new Svf(1900, 16), dry = new Svf(5200, 0.5);
    let g = 0;
    for (let i = 0; i < o.length; i++) {
      if (i % 64 === 0) {
        const w = TAU * (i / SR + side * 0.5) / L;
        g = clamp(0.5 + 0.3 * Math.sin(w + 2) + 0.2 * Math.sin(2 * w) + 0.12 * Math.sin(5 * w + 1), 0.04, 1.1);
        low.set(95 + 75 * g, 0.7); low2.set(105 + 90 * g, 0.6); gap.set(1650 + 420 * g + 90 * side, 16); dry.set(4300 + 2000 * g, 0.5);
      }
      const w = r.next() * 2 - 1;
      o[i] = floor.hp(low2.lp(low.lp(b()))) * (0.45 + 0.75 * g) * 1.5 + gap.bp(w) * g * g * 0.1 + dry.bp(w) * (0.008 + 0.034 * g * g);
    }
    return loopify(o, L);
  });
}
/** A small fire of logs that has burnt down, 7 s. It does not burn, it thinks about it. */
export function fire(r: Rng): Buf {
  const L = 7, X = 0.6, o = secs(L + X), breath = new Svf(2600, 0.4), ash = new Svf(6200, 0.5);
  let a = 0;
  for (let i = 0; i < o.length; i++) {
    if (i % 128 === 0) a = 0.05 + 0.022 * osc(3 * i / SR / L) + 0.018 * osc(0.3 + 7 * i / SR / L);
    const w = r.next() * 2 - 1;
    o[i] = (breath.bp(w) * 0.5 + ash.bp(w)) * a;
  }
  const x = loopify(o, L);
  for (let i = 0; i < 150; i++) { const s = secs(0.02); modal(s, 0, [[r.range(2200, 7800), r.range(0.0003, 0.0016), 1]], (0.15 + 0.85 * r.next() ** 4) * 0.6, 0.0001); round(x, s, L * r.next()); }
  // A stalk of bamboo that nobody took out first.
  for (let i = 0; i < 9; i++) {
    const s = secs(0.09), f = r.range(1500, 2600), t = L * (i + r.next()) / 9, g = 0.35 + 0.65 * r.next();
    modal(s, 0, [[f, 0.005, 1], [f * 1.9, 0.003, 0.8], [f * 3.1, 0.0016, 0.6]], g, 0.0002); noise(s, r, { t: 0, dur: 0.012, f: 4600, q: 0.5, g: 0.9 * g });
    round(x, s, t); for (let k = 0, q = t; k < 4; k++) { q += 0.018 + 0.05 * r.next(); const e = secs(0.02); modal(e, 0, [[r.range(2600, 6500), 0.001, 1]], 0.4 * g, 0.0001); round(x, e, q % L); }
  }
  return x;
}

// ---------------------------------------------------------------- spring
/** Fine rain on banana leaves, 8 s. Too little to get wet, too much to hang out the washing. */
export function drizzle(r: Rng): Buf[] {
  const L = 8, X = 0.7;
  return [0, 1].map(() => {
    const o = secs(L + X), veil = new Svf(6400, 0.5), leaf = new Svf(3000, 0.6), p = r.next();
    for (let i = 0; i < o.length; i++) { const w = r.next() * 2 - 1, a = 0.8 + 0.2 * osc(p + 2 * i / SR / L); o[i] = (veil.bp(w) * 0.03 + leaf.bp(w) * 0.014) * a; }
    const x = loopify(o, L);
    for (let i = 0; i < 340; i++) { const s = secs(0.03), big = r.next() ** 5; drop(s, r, 0, lerp(5200, 1700, big) * r.range(0.8, 1.3), 0.09 + 0.4 * big); round(x, s, L * r.next()); }
    return x;
  });
}
/** One drop on one leaf. */
const drop = (o: Buf, r: Rng, t: number, f: number, g: number): void => { modal(o, t, [[f, 0.0022, 1], [f * 1.71, 0.0012, 0.5]], g, 0.0002); noise(o, r, { t, dur: 0.004, f: 1.3 * f, q: 0.7, g: 0.6 * g }); };
/** What the thatch gives back, drop by drop, into the big jar. */
export const eaves = one(0.5, (o, r, v) => {
  const f = [1250, 1680, 1040, 1460][v];
  noise(o, r, { t: 0.001, dur: 0.01, f: 3800, q: 0.7, g: 0.4 });
  bubble(o, 0.012, f, 0.5, 0.024, 1); bubble(o, 0.075, f * 1.33, 0.7, 0.014, 0.35);
  if (v % 2) bubble(o, 0.19, f * 1.12, 0.6, 0.012, 0.22);
  modal(o, 0.012, [[f * 2.4, 0.03, 0.06], [f * 3.3, 0.02, 0.04]], 1);
});
/** At the lake. Two kinds: one knocks, one is let out of a bag. Neither sounds the least bit hungry. */
export const frogs = one(2.9, (o, r, v) => {
  const knock = (t: number, f: number, g: number): void => { const s = secs(0.12); for (let k = 0; k < 4; k++) modal(s, k * 0.011, [[f, 0.006, 1], [f * 1.52, 0.004, 0.55], [f * 2.3, 0.002, 0.3]], g * (0.5 + 0.17 * k), 0.0006); mix(o, s, t); };
  const talk = (t0: number, f: number, n: number, gap: number, g: number): void => { for (let i = 0; i < n; i++) { const t = t0 + i * gap * (1 + 0.1 * r.next()); knock(t, f, g); knock(t + 0.13, f * 1.16, 0.8 * g); } };
  const bag = (t: number, p: number, g: number): void => sing(o, t, { dur: 0.42, at(s, f) { const u = s / 0.42; f.f0 = p * key(u, [0, 150, 0.3, 190, 1, 168]); f.amp = key(u, [0, 0, 0.08, 1, 0.5, 0.8, 1, 0]); f.buzz = 0.9; f.breath = 0.05; f.flutter = 0.5; f.rough = 0.1; f.jitter = 0.01; f.tilt = 7000; f.low = 0;
    const m = key(u, [0, 0.8, 0.4, 1.2, 1, 0.9]); f.F[0] = 1350 * m; f.F[1] = 2250 * m; f.F[2] = 3000; f.F[3] = 4200; f.B[0] = 120; f.B[1] = 160; f.B[2] = 300; f.B[3] = 500; f.G[0] = 1; f.G[1] = 0.8; f.G[2] = 0.3; f.G[3] = 0.1; } }, r, g);
  if (v === 0) { talk(0.01, 1720, 4, 0.52, 1); talk(0.3, 2150, 4, 0.49, 0.5); }
  else if (v === 1) { bag(0.01, 1, 1); bag(0.62, 1.22, 0.7); bag(1.16, 1, 0.95); bag(1.8, 1.24, 0.6); }
  else { talk(0.01, 1900, 6, 0.33, 0.8); bag(0.5, 1.1, 0.7); talk(0.9, 1560, 3, 0.56, 0.6); }
});

// ---------------------------------------------------------------- the shower
/** It comes down, 7 s: on leaves, on thatch, on the tin over the pump, and on whoever is still standing there. */
export function rain(r: Rng): Buf[] {
  const L = 7, X = 0.7;
  return [0, 1].map((side) => {
    const o = secs(L + X), sheet = new Svf(5600, 0.42), ground = new Svf(2300, 0.5), roar = new Svf(640, 0.45), p = r.next();
    for (let i = 0; i < o.length; i++) { const w = r.next() * 2 - 1, t = i / SR / L, a = 0.86 + 0.14 * osc(p + 3 * t); o[i] = (sheet.bp(w) * 0.34 + ground.bp(r.next() * 2 - 1) * 0.16 + roar.bp(w) * 0.085) * a; }
    const x = loopify(o, L);
    for (let i = 0; i < 520; i++) { const s = secs(0.03), big = r.next() ** 4; drop(s, r, 0, lerp(6000, 1500, big) * r.range(0.8, 1.25), 0.14 + 0.5 * big); round(x, s, L * r.next()); }
    // Tin rings longer than leaves.
    for (let i = 0; i < 60; i++) { const s = secs(0.1), f = r.pick([2140, 2710, 3390, 4260]); modal(s, 0, [[f, 0.011, 1], [f * 1.47, 0.007, 0.5]], 0.12 + 0.16 * r.next(), 0.0003); round(x, s, L * r.next(), side ? 1 : 0.45); }
    return x;
  });
}
/** Thunder, far enough away to be polite: a crack with the top taken off, and then furniture being moved upstairs. */
export const thunder = one(5.4, (o, r, v) => {
  const roll = v ? [[0.02, 1.1, 1], [0.7, 1.3, 0.75], [1.7, 1.6, 0.9], [3, 1.9, 0.5]] : [[0.02, 1.5, 0.7], [0.9, 1.2, 1], [1.9, 1.3, 0.6], [2.6, 2.3, 0.65]];
  noise(o, r, { t: 0.005, dur: 0.32, f: (u) => lerp(1500, 260, u), q: 0.5, g: v ? 1.3 : 0.7 });
  for (const [t, d, g] of roll) {
    const at = r.next() * 9, bump = (u: number): number => key(u, [0, 0, 0.12, 1, 0.45, 0.55, 1, 0]) * (0.66 + 0.34 * Math.sin(at + 31 * u) * Math.sin(at + 13 * u));
    noise(o, r, { t, dur: d, f: (u) => lerp(190, 85, u), q: 0.9, g: 3.4 * g, env: bump });
    // Small loudspeakers have no cellar, so some of it has to happen upstairs.
    noise(o, r, { t, dur: d * 0.8, f: (u) => lerp(620, 300, u), q: 0.7, g: 0.9 * g, env: bump });
    thud(o, t + 0.03, 96, 44, 0.12, 0.9 * g);
  }
  o.set(room(o.slice(0, Math.round(4.9 * SR)), 0.5, 0.3, 0.6).subarray(0, o.length));
});
