// Plays the score a little ahead of time from sampled plucks and toots.
import { BANJO, TUBA } from './bank.ts';
import type { Extra } from './bank.ts';
import type { Loader } from './loader.ts';
import { BEATS, chorus, TEMPO } from './score.ts';
import type { Mood, Note } from './score.ts';

const AHEAD = 0.9;
const BAND: readonly Extra[] = ['banjo', 'banjoSoft', 'tuba', 'block', 'jawHarp'];
const SEAT: Partial<Record<Extra, readonly [number, number]>> = { banjo: [-0.18, 1], banjoSoft: [0.3, 0.62], tuba: [0.04, 0.74], block: [0.5, 0.8], jawHarp: [-0.45, 0.62] };
const sampled = (lo: number, step: number, n: number, midi: number): [number, number] => {
  const i = Math.max(0, Math.min(n - 1, Math.round((midi - lo) / step)));
  return [i, 2 ** ((midi - lo - i * step) / 12)];
};

export class Music {
  private seats = new Map<Extra, GainNode>();
  private live = new Set<AudioBufferSourceNode>();
  private mood: Mood | null = null;
  private notes: Note[] = [];
  private i = 0; private pass = 0; private origin = 0;
  private ctx: BaseAudioContext; private out: AudioNode; private bank: Pick<Loader, 'get' | 'has'>;
  constructor(ctx: BaseAudioContext, out: AudioNode, bank: Pick<Loader, 'get' | 'has'>) { this.ctx = ctx; this.out = out; this.bank = bank; }

  play(mood: Mood): void {
    if (this.mood === mood) return;
    this.stop();
    this.mood = mood;
    this.pass = 0; this.notes = []; this.i = 0; this.origin = 0;
  }
  stop(): void {
    this.mood = null;
    for (const s of this.live) { try { s.stop(); } catch { /* not started yet */ } }
    this.live.clear();
  }

  /** Call several times a second. */
  tick(ahead = AHEAD): void {
    if (!this.mood) return;
    const now = this.ctx.currentTime;
    if (!this.origin) {
      if (!BAND.every((n) => this.bank.has(n))) return;
      this.origin = now + 0.35;
      this.notes = chorus(0, this.mood);
    }
    const beat = 60 / TEMPO[this.mood];
    for (;;) {
      if (this.i >= this.notes.length) {
        if (this.origin + BEATS * beat > now + ahead) return;
        this.origin += BEATS * beat; this.i = 0; this.pass++;
        this.notes = chorus(this.pass, this.mood);
      }
      const n = this.notes[this.i], at = this.origin + n.t * beat;
      if (at > now + ahead) return;
      this.i++;
      // After a stall, skip what is already over instead of playing it all at once.
      if (at >= now - 0.02) this.note(n, Math.max(at, now));
    }
  }

  private seat(inst: Extra): GainNode {
    let g = this.seats.get(inst);
    if (!g) {
      const [pan, gain] = SEAT[inst] ?? [0, 1], p = this.ctx.createStereoPanner();
      g = this.ctx.createGain();
      g.gain.value = gain; p.pan.value = pan;
      g.connect(p).connect(this.out);
      this.seats.set(inst, g);
    }
    return g;
  }
  private note(n: Note, at: number): void {
    const [take, rate] = n.inst === 'banjo' || n.inst === 'banjoSoft' ? sampled(BANJO.lo, BANJO.step, BANJO.n, n.midi)
      : n.inst === 'tuba' ? sampled(TUBA.lo, TUBA.step, TUBA.n, n.midi) : [n.midi, 1];
    const b = this.bank.get(n.inst, take);
    if (!b) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = n.vel;
    if (n.inst === 'tuba' && this.mood) g.gain.setTargetAtTime(0, at + n.len * 60 / TEMPO[this.mood], 0.03);
    s.connect(g).connect(this.seat(n.inst));
    s.onended = (): void => { this.live.delete(s); g.disconnect(); };
    this.live.add(s);
    s.start(at);
  }
}
