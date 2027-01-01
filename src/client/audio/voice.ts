// A throat: band-limited pulse source plus breath noise through four moving formants.
// Every animal, the sneeze, the tuba and the creaky weathervane are scripts for this one instrument.
import type { Rng } from '../../shared/math.ts';
import { SR, Svf } from './dsp.ts';
import type { Buf } from './dsp.ts';

export interface Frame {
  f0: number; amp: number;
  /** 0 = round saw-like source, 1 = naked pulses (nasal, reedy). */
  buzz: number;
  breath: number;
  /** 0..1, how strongly the breath is chopped by the vocal folds: snoring, snorting. */
  flutter: number;
  /** 0..1, every other pulse weaker: growl, strain. */
  rough: number;
  /** Random pitch error per cycle. */
  jitter: number;
  /** Source low-pass in Hz. */
  tilt: number;
  /** Unformed chest tone. */
  low: number;
  F: [number, number, number, number];
  B: [number, number, number, number];
  G: [number, number, number, number];
}
export const newFrame = (): Frame => ({
  f0: 200, amp: 0, buzz: 0.4, breath: 0, flutter: 0, rough: 0, jitter: 0.01, tilt: 9000, low: 0,
  F: [500, 1500, 2500, 3500], B: [90, 140, 220, 320], G: [1, 0.7, 0.4, 0.2],
});
export interface Script { dur: number; at(t: number, v: Frame): void }

const STEP = 48;

function blep(ph: number, dt: number): number {
  if (ph < dt) { const t = ph / dt; return t + t - t * t - 1; }
  if (ph > 1 - dt) { const t = (ph - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

export function sing(out: Buf, t0: number, s: Script, r: Rng, gain = 1): void {
  const i0 = Math.round(t0 * SR), n = Math.min(Math.round(s.dur * SR), out.length - i0);
  const v = newFrame(), res = [new Svf(), new Svf(), new Svf(), new Svf()], chest = new Svf(260, 0.7);
  s.at(0, v);
  let f0 = v.f0, amp = v.amp, ph = 0, odd = false, cycF = 1, cycA = 1, prev = 0, lp = 0;
  for (let b = 0; b < n; b += STEP) {
    const m = Math.min(STEP, n - b);
    s.at((b + m) / SR, v);
    const df = (v.f0 - f0) / m, da = (v.amp - amp) / m, k = 1 - Math.exp(-2 * Math.PI * v.tilt / SR);
    for (let j = 0; j < 4; j++) res[j].set(v.F[j], v.F[j] / v.B[j]);
    const [g0, g1, g2, g3] = v.G;
    for (let i = 0; i < m; i++) {
      f0 += df; amp += da;
      const dt = Math.min(0.45, f0 * cycF / SR);
      ph += dt;
      if (ph >= 1) {
        ph -= 1; odd = !odd;
        cycF = 1 + (r.next() * 2 - 1) * v.jitter;
        cycA = (odd ? 1 - v.rough * 0.75 : 1) * (1 - r.next() * v.rough * 0.3);
      }
      const saw = (1 - 2 * ph + blep(ph, dt)) * cycA, pulse = (saw - prev) * 5.8;
      prev = saw;
      const gate = v.flutter > 0 ? 1 - v.flutter + v.flutter * 1.9 * (1 - ph) ** 3 : 1;
      let x = saw * (1 - v.buzz) + pulse * v.buzz;
      lp += (x - lp) * k;
      x = lp + (r.next() * 2 - 1) * v.breath * gate;
      // Alternating signs keep neighbouring resonances from cancelling between their peaks.
      const y = res[0].bp(x) * g0 - res[1].bp(x) * g1 + res[2].bp(x) * g2 - res[3].bp(x) * g3 + (v.low > 0 ? chest.lp(x) * v.low : 0);
      out[i0 + b + i] += Math.tanh(y * 1.3) * amp * gain;
    }
  }
}
