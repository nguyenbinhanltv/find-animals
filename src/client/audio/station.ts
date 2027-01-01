// The country station. The game says every frame how far the tune has got; the record has to agree.
import { clamp } from '../../shared/math.ts';
import type { Loader } from './loader.ts';

/** Further apart than this (s) and the needle is moved. Less is a loose board under the gramophone. */
const SLACK = 0.06;
/** So far off that there is nothing to average. */
const LOST = 0.25;
/** The second needle takes over from the first in this time. */
const SWAP = 0.04;
/** By the time an order reaches the thread that plays, its clock has moved on. Whatever must be exact, or must not click, is ordered for a little later. */
const SOON = 0.05;
/** How much of everything that is not news is left while it plays. */
const UNDER = 0.35;

export class Station {
  private disc: { src: AudioBufferSourceNode; gain: GainNode; /** Clock time of its first beat. */ zero: number } | null = null;
  private asked = false;
  /** What the game said last, when it last said something new, and how far off the record is on average. */
  private said = -1; private news = 0; private off = 0;
  private ctx: AudioContext; private out: AudioNode; private bed: GainNode; private bank: Pick<Loader, 'get' | 'want'>;
  /** `bed`: what has to step back. */
  constructor(ctx: AudioContext, out: AudioNode, bed: GainNode, bank: Pick<Loader, 'get' | 'want'>) { this.ctx = ctx; this.out = out; this.bed = bed; this.bank = bank; }

  get on(): boolean { return this.disc !== null; }

  tune(at: number | null): void {
    if (at === null) { this.hush(); this.said = -1; return; }
    const tape = this.bank.get('radio'), now = this.ctx.currentTime;
    if (!tape) { if (!this.asked) { this.asked = true; this.bank.want('radio', 0, () => { /* the next frame picks it up */ }); } return; }
    if (at === this.said) {
      // The yard stands still, and so does the band. A missed frame or two is no reason to stop.
      if (now - this.news > 0.2) this.hush();
      return;
    }
    const first = this.said < 0 && at <= 0;
    this.said = at; this.news = now;
    // Not a beat before the clock has started.
    if (first) return;
    // What leaves here now is heard a little later; with some headphones, a lot.
    const want = at + clamp(this.ctx.outputLatency || this.ctx.baseLatency || 0, 0, 0.3);
    if (want > tape.duration - 0.2) { this.hush(); return; }
    if (!this.disc) { this.drop(tape, want); return; }
    const e = want - (now - this.disc.zero);
    this.off = Math.abs(e) > LOST ? e : this.off + (e - this.off) * 0.12;
    if (Math.abs(this.off) > SLACK) { this.lift(SWAP); this.drop(tape, want); }
  }
  /** Off, and the birds may have the yard back. */
  hush(): void { if (this.disc) { this.lift(0.08); this.bed.gain.setTargetAtTime(1, this.ctx.currentTime, 0.5); } }

  private drop(tape: AudioBuffer, from: number): void {
    const { ctx } = this, now = ctx.currentTime, at = now + SOON, src = ctx.createBufferSource(), gain = ctx.createGain(), disc = { src, gain, zero: now - from };
    src.buffer = tape;
    gain.gain.value = 0; gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + SWAP);
    src.connect(gain).connect(this.out);
    src.onended = (): void => { gain.disconnect(); if (this.disc === disc) this.hush(); };
    src.start(at, from + SOON);
    this.disc = disc; this.off = 0;
    this.bed.gain.setTargetAtTime(UNDER, now, 0.15);
  }
  private lift(fall: number): void {
    const d = this.disc, at = this.ctx.currentTime + SOON;
    if (!d) return;
    this.disc = null;
    // Firefox cannot hold a ramp half way; there it finishes first, which is over before this begins.
    d.gain.gain.cancelAndHoldAtTime?.(at);
    d.gain.gain.setTargetAtTime(0, at, fall / 3);
    d.src.stop(at + fall * 2.5);
  }
}
