// A change of costume, heard: one script is bent into another while it is being sung.
import { lerp, TAU } from '../../shared/math.ts';
import type { Rng } from '../../shared/math.ts';
import type { Species } from '../../shared/species.ts';
import { baa, beakShut, bleat, cluck, gawk, grunt, honk, low, meow, oink, quack, stomp, wuf } from './animals.ts';
import { osc, secs, SR } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { newFrame, sing } from './voice.ts';
import type { Frame, Script } from './voice.ts';

interface Hook {
  /** The most telling syllable. */
  s: Script;
  /** Where a handover may cut it, and where it may be joined. */
  cut: number; join: number;
  /** A hen is four times as loud as a goose for the same breath. Both halves have to be understood. */
  g: number;
  /** Said before the syllable on the way out, and for how long: a bark alone is over before anybody has understood it. */
  lead?: readonly [number, (o: Buf, t: number, r: Rng, g: number) => void];
  /** The last word, so that what is heard last is unmistakably the new one. Long syllables do without. */
  last?: (o: Buf, t: number, r: Rng, g: number) => void;
}
/** A rabbit says nothing. It holds its breath, which at least has a pitch to bend. */
const held: Script = {
  dur: 0.3,
  at(t, v) {
    v.f0 = 118 + 60 * t; v.amp = 0.35 * Math.min(1, t * 25) * Math.min(1, (0.3 - t) * 12); v.buzz = 0.15; v.breath = 0.25; v.flutter = 0.6; v.rough = 0.2; v.jitter = 0.02; v.tilt = 1600; v.low = 0.7;
    v.F[0] = 290; v.F[1] = 780; v.F[2] = 2200; v.F[3] = 3400; v.B[0] = 90; v.B[1] = 160; v.B[2] = 260; v.B[3] = 400; v.G[0] = 1; v.G[1] = 0.4; v.G[2] = 0.1; v.G[3] = 0.03;
  },
};
const drum = (o: Buf, t: number, r: Rng, g: number): void => { stomp(o, r, t, 1, g); stomp(o, r, t + 0.14, 0.96, 0.95 * g); };
/** In the order of the species. `p`: two takes, a little apart. */
const HOOKS: readonly ((p: number) => Hook)[] = [
  (p) => ({ s: gawk(p), cut: 0.27, join: 0.1, g: 0.5, last: (o, t, r, g) => { sing(o, t, cluck(1), r, g); beakShut(o, r, t + 0.1); } }),
  (p) => ({ s: quack(p * 1.02, 0.3), cut: 0.21, join: 0.05, g: 1, last: (o, t, r, g) => sing(o, t, quack(0.94, 0.17), r, 0.75 * g) }),
  (p) => ({ s: oink(p), cut: 0.235, join: 0.045, g: 1.2, last: (o, t, r, g) => sing(o, t, grunt(1, 0.18), r, 0.85 * g) }),
  (p) => ({ s: bleat(p, 0.62, 10), cut: 0.36, join: 0.1, g: 1.15 }),
  (p) => ({ s: honk(p, 0.4, 0.2), cut: 0.29, join: 0.11, g: 1.95, last: (o, t, r, g) => sing(o, t, honk(0.95, 0.26, 0.16), r, 0.8 * g) }),
  (p) => ({ s: baa(p, 0.68, 7.4), cut: 0.38, join: 0.085, g: 1.7 }),
  (p) => ({ s: low(p, 0.82, 0.42), cut: 0.4, join: 0.1, g: 1.25 }),
  (p) => ({ s: wuf(p, 0.19), cut: 0.085, join: 0.02, g: 1.1, lead: [0.24, (o, t, r, g) => sing(o, t, wuf(p * 1.02), r, g)], last: (o, t, r, g) => sing(o, t + 0.05, wuf(0.95), r, g) }),
  (p) => ({ s: meow(p, 0.62), cut: 0.34, join: 0.09, g: 0.7 }),
  () => ({ s: held, cut: 0.07, join: 0.22, g: 0.36, lead: [0.24, drum], last: drum }),
];
const SWITCH = 0.2;

/** The same "b-dwoi-oing" under every handover, so that a morph is known as a morph whoever is involved. */
function spring(o: Buf, t0: number, g: number): void {
  const i0 = Math.round(t0 * SR), n = Math.round(0.3 * SR);
  let ph = 0, f = 520;
  for (let i = 0; i < n && i0 + i < o.length; i++) {
    const t = i / SR, u = i / n;
    if (i % 16 === 0) f = 520 * 2 ** (1.15 * Math.sin(TAU * 11 * t) * Math.exp(-7 * t) - 0.35 * u);
    ph += f / SR;
    o[i0 + i] += (osc(ph) + 0.25 * osc(2 * ph)) * g * Math.min(1, u * 20) * (1 - u) ** 1.5;
  }
}

/** Starts as a, loses its grip, and snaps into b like a rubber band. */
export function hybrid(a: Species, b: Species, take: number, r: Rng): Buf {
  const p = take ? 1.06 : 0.97, A = HOOKS[a](p), B = HOOKS[b](p), fa = newFrame(), fb = newFrame(), t0 = 0.005 + (A.lead?.[0] ?? 0);
  A.s.at(A.cut, fa); B.s.at(B.join, fb);
  const mid = A.cut, end = mid + SWITCH;
  const mixed = (v: Frame, k: number): void => {
    const num = (x: number, y: number): number => lerp(x, y, k), hz = (x: number, y: number): number => x * (y / x) ** k;
    v.f0 = hz(fa.f0, fb.f0); v.buzz = num(fa.buzz, fb.buzz); v.breath = num(fa.breath, fb.breath) * 0.6; v.flutter = num(fa.flutter, fb.flutter);
    v.rough = num(fa.rough, fb.rough); v.jitter = 0.01; v.tilt = hz(fa.tilt, fb.tilt); v.low = num(fa.low, fb.low);
    for (let i = 0; i < 4; i++) { v.F[i] = hz(fa.F[i], fb.F[i]); v.B[i] = hz(fa.B[i], fb.B[i]); v.G[i] = num(fa.G[i], fb.G[i]); }
  };
  const script: Script = {
    dur: end + B.s.dur - B.join,
    at(t, v) {
      if (t < mid) { A.s.at(t, v); v.amp *= A.g; return; }
      if (t >= end) { B.s.at(t - end + B.join, v); v.amp *= B.g; return; }
      const u = (t - mid) / SWITCH, k = 1 - Math.exp(-5 * u) * Math.cos(TAU * 1.25 * u) * (1 - u);
      mixed(v, k);
      // The pitch is flung up, down and back: "b-wow-ip".
      v.f0 *= 2 ** (1.05 * Math.sin(TAU * 1.5 * u) * (1 - u) ** 0.7);
      v.amp = lerp(fa.amp * A.g, fb.amp * B.g, k) * (1 - 0.45 * Math.sin(Math.PI * u) ** 4);
    },
  };
  const o = secs(t0 + script.dur + (B.last ? 0.36 : 0.02));
  A.lead?.[1](o, 0.005, r, A.g);
  sing(o, t0, script, r);
  spring(o, t0 + mid, 0.42);
  B.last?.(o, t0 + script.dur + 0.045, r, B.g);
  return o;
}
