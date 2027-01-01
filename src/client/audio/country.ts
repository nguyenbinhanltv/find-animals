// "Ninety Miles to the Feed Store": seven bars of D major for washboard, banjo, string bass, mouth organ
// and fiddle, out of a loudspeaker on a pole. A cousin of the waltz in score.ts: it sneaks up on the
// fifth by the same G#-A, only in daylight.
// People nod to the "one" of every bar, so the one gets everything: a boot on the floorboards, the
// cowbell, the lowest note of the bass, a full strum, and a new chord. Two and four only get a brush.
import type { Rng } from '../../shared/math.ts';
import { hz, pluck } from './band.ts';
import { crackle, key, mix, modal, noise, secs, SR, swell, thud, tinny } from './dsp.ts';
import type { Buf } from './dsp.ts';
import { parse } from './score.ts';
import { sing } from './voice.ts';

/** 100 to the minute, four to the bar: shared/happenings.ts counts the same in ticks. */
export const BEAT = 0.6, BAR = 4 * BEAT, BARS = 7, TUNE = BAR * BARS;
/** Lazy eighths. Beats to seconds. */
const lazy = (b: number): number => (Math.floor(b) + (b % 1 >= 0.5 ? 0.61 + (b % 1 - 0.5) * 0.78 : (b % 1) * 1.22)) * BEAT;

/** [bass on one, bass on three, the way to the next one, strings from low to high] */
const CHORD = { D: [38, 45, 42, [57, 62, 66, 69]], G: [43, 38, 40, [55, 59, 62, 67]], D2: [38, 45, 39, [57, 62, 66, 69]], E7: [40, 47, 44, [56, 59, 62, 64]], A7: [45, 40, 37, [57, 61, 64, 67]] } as const;
const WAY = ['D', 'D', 'G', 'D2', 'E7', 'A7', 'D'] as const;
// Eighths, as in score.ts. Every bar leans into the next one.
const ORGAN = ['r.6 A4.1 B4.1', 'D5.3 E5.1 F#5.2 A5.2', 'B5.3 A5.1 G5.2 D5.1 E5.1', 'F#5.2 r.6', 'r.8', 'C#5.2 B4.1 G4.1 A4.2 G4.1 A4.1', 'F#4.3 r.5'];
const FIDDLE = ['r.8', 'r.8', 'r.8', 'r.2 D5.1 E5.1 D5.2 A4.2', 'B4.2 G#4.1 B4.1 E5.2 F#5.1 G#5.1', 'A5.2 G5.1 E5.1 C#5.1 D5.1 E5.1 C#5.1', 'D5.3 r.5'];

/** Ten reeds and a pair of hands. */
function organ(o: Buf, r: Rng, t: number, d: number, midi: number, g: number): void {
  const f0 = hz(midi);
  sing(o, t, {
    dur: d,
    at(s, v) {
      const u = s / d, hand = 0.5 + 0.5 * Math.sin(s * 33 - 1.4) * Math.min(1, s * 4);
      v.f0 = f0 * key(s, [0, 0.975, 0.05, 1]); v.amp = g * key(s, [0, 0, 0.03, 0.9, Math.max(0.04, d * 0.6), 0.8, d, 0]) * (0.78 + 0.22 * hand); v.buzz = 0.55; v.breath = 0.07; v.flutter = 0.4; v.rough = 0.04; v.jitter = 0.003; v.tilt = 4200; v.low = 0.1;
      v.F[0] = 620 + 260 * hand * (1 - 0.3 * u); v.F[1] = 1500 + 300 * hand; v.F[2] = 2600; v.F[3] = 3500; v.B[0] = 190; v.B[1] = 260; v.B[2] = 380; v.B[3] = 500; v.G[0] = 1; v.G[1] = 0.9; v.G[2] = 0.5; v.G[3] = 0.25;
    },
  }, r);
}
/** Learned from an uncle, who had learned it from a door. */
function fiddle(o: Buf, r: Rng, t: number, d: number, midi: number, g: number): void {
  const f0 = hz(midi);
  sing(o, t, {
    dur: d,
    at(s, v) {
      v.f0 = f0 * key(s, [0, 0.955, 0.06, 1]) * (1 + 0.008 * Math.sin(s * 36) * Math.min(1, Math.max(0, s - 0.1) * 6)); v.amp = g * key(s, [0, 0, 0.045, 1, Math.max(0.05, d - 0.07), 0.8, d, 0]); v.buzz = 0.3; v.breath = 0.1; v.flutter = 0.5; v.rough = 0.05; v.jitter = 0.005; v.tilt = 7000; v.low = 0.1;
      v.F[0] = 480; v.F[1] = 1180; v.F[2] = 2500; v.F[3] = 3700; v.B[0] = 160; v.B[1] = 260; v.B[2] = 380; v.B[3] = 520; v.G[0] = 1; v.G[1] = 0.8; v.G[2] = 0.75; v.G[3] = 0.35;
    },
  }, r);
}
/** Gut over a big box. The box is what a small loudspeaker still gets to hear. */
function bass(o: Buf, r: Rng, t: number, midi: number, g: number, ring = 1): void {
  const f = hz(midi);
  modal(o, t, [[f, 0.34 * ring, 0.9], [2 * f, 0.26 * ring, 1], [3.01 * f, 0.19 * ring, 0.8], [4.02 * f, 0.13 * ring, 0.55], [5.04 * f, 0.09 * ring, 0.4], [6.07 * f, 0.06 * ring, 0.25]], g, 0.006);
  noise(o, r, { t, dur: 0.035, f: 700, q: 0.8, g: 0.4 * g });
}
const washboard = (o: Buf, r: Rng, t: number, g: number, up: boolean): void => { for (let i = 0; i < 6; i++) modal(o, t + i * 0.011, [[(up ? 2050 : 1750) + 90 * i, 0.006, 1], [3350, 0.004, 0.6]], 0.34 * g); noise(o, r, { t, dur: 0.07, f: 2900, q: 0.8, g: 0.6 * g, env: swell }); };
const brush = (o: Buf, r: Rng, t: number, g: number): void => { noise(o, r, { t, dur: 0.11, f: 3300, q: 0.5, g: 1.1 * g }); noise(o, r, { t: t - 0.05, dur: 0.06, f: 2600, q: 0.7, g: 0.3 * g, env: (u) => u * u }); };
const boot = (o: Buf, r: Rng, t: number, g: number): void => { thud(o, t, 330, 118, 0.05, 1.5 * g); modal(o, t, [[212, 0.05, 1], [365, 0.032, 0.7], [690, 0.014, 0.4]], 0.8 * g); noise(o, r, { t, dur: 0.05, f: 900, q: 0.5, g: 1.2 * g }); };
/** Tuned, as far as a cow allows: a D with an A in it. */
const cowbell = (o: Buf, r: Rng, t: number, g: number): void => { modal(o, t, [[587.3, 0.11, 1], [880, 0.09, 0.9], [1490, 0.04, 0.5], [2330, 0.02, 0.35]], 0.6 * g, 0.0004); noise(o, r, { t, dur: 0.008, f: 3000, q: 0.7, g: 0.5 * g }); };

/** The whole broadcast, mono, with a little room at the end for the last note to get out. */
export function country(r: Rng): Buf {
  const o = secs(TUNE + 0.5), strings = new Map<number, Buf>();
  const string = (t: number, midi: number, g: number, short = false): void => {
    const k = midi + (short ? 200 : 0);
    let s = strings.get(k);
    if (!s) strings.set(k, (s = pluck(midi, r, short ? 0.22 : 1.15, short ? 0.55 : 0.8)));
    mix(o, s, Math.max(0, t + r.range(-0.004, 0.006)), g);
  };
  const strum = (t: number, notes: readonly number[], g: number, short = false): void => notes.forEach((m, i) => string(t + i * 0.009, m, g, short));
  for (let b = 0; b < BARS; b++) {
    const at = b * BAR, [low, fifth, walk, notes] = CHORD[WAY[b]], intro = b === 0, end = b === BARS - 1;
    if (intro) {
      // One, two, three, and. No boot and no bell: the first one that counts is the next one.
      for (const [q, g] of [[0, 1], [1, 0.8], [2, 0.9], [2.5, 0.5], [3, 1], [3.5, 0.7]] as const) washboard(o, r, at + lazy(q), g, q % 1 > 0);
      strum(at, [62, 66, 69], 0.5); strum(at + lazy(1), [62, 66, 69], 0.3, true);
      [57, 59, 61, 62, 64].forEach((m, i) => string(at + lazy(1.5 + i * 0.5), m, 0.5 + 0.06 * i));
      bass(o, r, at + lazy(3), 33, 0.5, 0.6); bass(o, r, at + lazy(3.5), 37, 0.55, 0.5);
    } else {
      boot(o, r, at, 0.8); cowbell(o, r, at, 0.95); bass(o, r, at, low, 1.15, 1.2); strum(at, notes, 0.66);
      if (!end) {
        bass(o, r, at + lazy(2), fifth, 0.55, 0.7); bass(o, r, at + lazy(3.5), walk, 0.45, 0.4);
        for (const q of [1, 3]) { brush(o, r, at + lazy(q), 0.6); strum(at + lazy(q), notes.slice(1), 0.34, true); }
        // The right hand never stops, it only looks the other way on the one.
        [2, 1, 3, 2, 1, 3].forEach((n, i) => string(at + lazy([0.5, 1.5, 2, 2.5, 3, 3.5][i]), notes[n], i === 2 ? 0.45 : 0.36));
      } else {
        // Down the steps, and shut the door.
        [69, 68, 69, 71].forEach((m, i) => string(at + lazy(1 + i * 0.5), m, 0.5)); brush(o, r, at + lazy(1), 0.45);
        strum(at + lazy(3), [62, 66, 69, 74], 0.7); bass(o, r, at + lazy(3), 38, 0.9, 0.7); washboard(o, r, at + lazy(3), 0.7, false);
      }
    }
    for (const n of parse(ORGAN[b], 8)) organ(o, r, at + lazy(n.t), lazy(n.t + n.len / 2) - lazy(n.t) + 0.02, n.midi, n.t === 0 ? 0.95 : 0.8);
    for (const n of parse(FIDDLE[b], 8)) fiddle(o, r, at + lazy(n.t), lazy(n.t + n.len / 2) - lazy(n.t) + 0.025, n.midi, n.t === 0 ? 0.95 : 0.8);
  }
  // Every station is as loud as it is allowed to be, all the time.
  let loud = 0;
  const up = 1 - Math.exp(-1 / (0.004 * SR)), down = 1 - Math.exp(-1 / (0.16 * SR));
  for (let i = 0; i < o.length; i++) { const a = Math.abs(o[i]); loud += (a - loud) * (a > loud ? up : down); o[i] /= 0.2 + loud ** 0.45; }
  tinny(o, 210, 3900, 1.9);
  // Dust on the valves, and a fly on the microphone.
  crackle(o, r, { t: 0, dur: TUNE, n: 110, f: [1200, 5200], tau: [0.0003, 0.0014], g: 0.07 });
  noise(o, r, { t: 0, dur: TUNE + 0.3, f: 2600, q: 0.4, g: 0.018, env: (u) => Math.min(1, u * 60) * Math.min(1, (1 - u) * 40) });
  return o;
}
