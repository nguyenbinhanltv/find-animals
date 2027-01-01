// Two places: a yard where things happen at their own pace, and a darkroom where nothing does.
import { clamp } from '../../shared/math.ts';
import type { Extra, LoopName } from './bank.ts';
import type { Loader, Shuffle } from './loader.ts';

/** Barn roof. Only used to lean the creak to the correct side. */
const VANE = { x: -20, z: -2 };
export interface Ears { x: number; z: number; yaw: number }

interface Layer { name: LoopName; gain: GainNode; src: AudioBufferSourceNode | null; level: number }
interface Event { name: Extra; every: readonly [number, number]; next: number; level: readonly [number, number] }

/** A bed of loops plus things that happen now and then, all into one gain. */
class Place {
  readonly out: GainNode;
  private layers: Layer[]; private events: Event[];
  private level = 0; private idleSince = 0;
  private ctx: BaseAudioContext; private bank: Loader; private deck: Shuffle; private sway: number;
  constructor(ctx: BaseAudioContext, dest: AudioNode, bank: Loader, deck: Shuffle, loops: readonly LoopName[], events: readonly Omit<Event, 'next'>[], sway: number) {
    this.ctx = ctx; this.bank = bank; this.deck = deck; this.sway = sway;
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    this.layers = loops.map((name) => { const gain = ctx.createGain(); gain.connect(this.out); return { name, gain, src: null, level: 1 }; });
    this.events = events.map((e) => ({ ...e, next: 0 }));
  }
  fade(level: number, tau: number): void {
    if (level > 0 && this.level === 0) for (const e of this.events) e.next = this.ctx.currentTime + e.every[0] * (0.3 + Math.random());
    this.level = level;
    this.idleSince = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(level, this.ctx.currentTime, tau);
  }
  tick(ears: Ears): void {
    const now = this.ctx.currentTime;
    if (this.level === 0) {
      if (now - this.idleSince > 4) for (const l of this.layers) { l.src?.stop(); l.src?.disconnect(); l.src = null; }
      return;
    }
    for (const l of this.layers) {
      const b = this.bank.get(l.name);
      if (!l.src && b) {
        l.src = this.ctx.createBufferSource(); l.src.buffer = b; l.src.loop = true;
        l.src.connect(l.gain); l.src.start(now, Math.random() * b.duration);
      }
      // Slow drift hides the loop points better than longer loops would.
      if (Math.random() < 0.08) { l.level = clamp(l.level + (Math.random() - 0.5) * this.sway, 1 - this.sway, 1 + this.sway * 0.4); l.gain.gain.setTargetAtTime(l.level, now, 2.2); }
    }
    for (const e of this.events) {
      if (now < e.next) continue;
      e.next = now + e.every[0] + Math.random() * (e.every[1] - e.every[0]);
      this.happen(e, ears);
    }
  }
  private happen(e: Event, ears: Ears): void {
    const b = this.bank.get(e.name, this.deck.take(e.name));
    if (!b) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = e.level[0] + Math.random() * (e.level[1] - e.level[0]);
    // Facing +Z the right-hand side is -X.
    p.pan.value = e.name === 'vane' ? clamp(-Math.sin(Math.atan2(VANE.x - ears.x, VANE.z - ears.z) - ears.yaw) * 0.7, -1, 1) : (Math.random() * 2 - 1) * 0.85;
    s.connect(g).connect(p).connect(this.out);
    s.onended = (): void => p.disconnect();
    s.start();
  }
}

export interface Ambience { yard: Place; darkroom: Place }
export const createAmbience = (ctx: BaseAudioContext, dest: AudioNode, bank: Loader, deck: Shuffle): Ambience => ({
  yard: new Place(ctx, dest, bank, deck, ['wind', 'insects'], [
    { name: 'bird', every: [2.5, 9], level: [0.35, 1] },
    { name: 'vane', every: [16, 42], level: [0.5, 1] },
    { name: 'cow', every: [38, 95], level: [0.6, 1] },
  ], 0.45),
  darkroom: new Place(ctx, dest, bank, deck, ['darkroom'], [{ name: 'drip', every: [1.6, 5.5], level: [0.4, 1] }], 0.15),
});
