// Two places: a yard where things happen at their own pace, and a darkroom where nothing does.
// The yard has four faces. All of it runs by the clock and by dice thrown here: nothing that anybody does gets in.
import { EMBERS } from '../../shared/habits.ts';
import { clamp, lerp } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { POND } from '../../shared/map.ts';
import type { Extra, LoopName } from './bank.ts';
import type { Loader, Shuffle } from './loader.ts';
import { edge } from './ranges.ts';

export interface Ears { x: number; z: number; yaw: number }
/** Where it comes from. Full loudness up to `ref`, gone at `gone`; no `ref`: only leans to the correct side. */
interface Spot { x: number; z: number; ref?: number; gone?: number }
/** Barn roof. */
const VANE: Spot = { x: -20, z: -2 };
/** The fires of winter, where the animals lie around them. Only the nearest one is heard. */
export const FIRES: readonly Spot[] = EMBERS.map(([x, z]) => ({ x, z, ref: 2.5, gone: 18 }));
/** The near bank. */
const LAKE: Spot = { x: POND.x - 4, z: POND.z, ref: 9, gone: 62 };

interface Loop { name: LoopName; level?: number; at?: readonly Spot[]; /** Falls silent with the others. */ choir?: true; /** What a downpour does to it, 0..1. Without: nothing. */ wet?: number; /** Only heard in a downpour. */ shower?: true }
interface Happening { name: Extra; every: readonly [number, number]; level: readonly [number, number]; at?: Spot; choir?: true; /** Crosses from one side to the other. */ pass?: true; /** How much longer it takes to come round again in the rain. 0: it stays in bed. */ wet?: number }
export interface Score { loops: readonly Loop[]; events: readonly Happening[]; /** How far the beds wander from their level. */ sway: number }

const bird = (a: number, b: number, lo = 0.35, hi = 1): Happening => ({ name: 'bird', every: [a, b], level: [lo, hi], wet: 0 }), vane = (a: number, b: number): Happening => ({ name: 'vane', every: [a, b], level: [0.5, 1], at: VANE });
const cow = (a: number, b: number): Happening => ({ name: 'cow', every: [a, b], level: [0.6, 1], wet: 0 });
export const SCORE: Record<Season | 'darkroom', Score> = {
  summer: { loops: [{ name: 'wind', level: 0.9 }, { name: 'insects', level: 0.8, choir: true }, { name: 'cicadas', choir: true }], events: [bird(5, 16), vane(22, 55), cow(45, 110), { name: 'cicada', every: [7, 19], level: [0.45, 1], choir: true }], sway: 0.45 },
  autumn: { loops: [{ name: 'wind' }, { name: 'insects', level: 1.1 }, { name: 'crickets' }], events: [bird(8, 24), vane(14, 36), cow(45, 110), { name: 'leaves', every: [4, 13], level: [0.4, 1], pass: true }], sway: 0.45 },
  winter: { loops: [{ name: 'chill' }, { name: 'fire', at: FIRES }], events: [bird(20, 55, 0.3, 0.7), vane(12, 30), cow(60, 140)], sway: 0.35 },
  spring: { loops: [{ name: 'wind', level: 0.75, wet: 0.3 }, { name: 'drizzle', wet: 0.4 }, { name: 'rain', shower: true }], events: [bird(5, 15), vane(24, 60), cow(45, 110), { name: 'eaves', every: [0.7, 3.4], level: [0.3, 1], wet: 0.3 }, { name: 'frogs', every: [3.5, 13], level: [0.5, 1], at: LAKE, wet: 0.6 }], sway: 0.4 },
  darkroom: { loops: [{ name: 'darkroom' }], events: [{ name: 'drip', every: [1.6, 5.5], level: [0.4, 1] }], sway: 0.15 },
};

/** Cicadas go on until they stop, all in the same instant, for no reason at all: that is how they do it, and it means nothing. */
const SING = [35, 85] as const, HOLD = [2, 3] as const;
const dice = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);

interface Layer extends Loop { gain: GainNode; pan: StereoPannerNode | null; src: AudioBufferSourceNode | null; drift: number }
/** A bed of loops plus things that happen now and then, all into one gain. */
class Place {
  private readonly out: GainNode; private readonly choir: GainNode;
  private layers: Layer[]; private events: (Happening & { next: number })[];
  private level = 0; private idleSince = 0; private pour = 0;
  private swell = 0; private hush = 0; private still = false;
  constructor(private readonly ctx: BaseAudioContext, dest: AudioNode, private readonly bank: Loader, private readonly deck: Shuffle, private readonly score: Score) {
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    this.choir = ctx.createGain(); this.choir.gain.value = 0.7; this.choir.connect(this.out);
    this.layers = score.loops.map((l) => {
      const gain = ctx.createGain(), pan = l.at ? ctx.createStereoPanner() : null, to = l.choir ? this.choir : this.out;
      if (l.shower || l.at) gain.gain.value = 0;
      if (pan) gain.connect(pan).connect(to); else gain.connect(to);
      return { ...l, gain, pan, src: null, drift: 1 };
    });
    this.events = score.events.map((e) => ({ ...e, next: 0 }));
  }
  fade(level: number, tau: number): void {
    const now = this.ctx.currentTime;
    if (level > 0 && this.level === 0) { for (const e of this.events) e.next = now + e.every[0] * (0.3 + Math.random()); this.hush = now + dice(SING) * 0.7; this.still = false; this.swell = now + 4; this.choir.gain.setTargetAtTime(0.7, now, 0.3); }
    this.level = level;
    this.idleSince = now;
    this.out.gain.setTargetAtTime(level, now, tau);
  }
  /** 0..1, as often as anybody likes. */
  rain(k: number): void {
    if (k === this.pour) return;
    this.pour = k;
    for (const l of this.layers) if (l.shower || l.wet !== undefined) l.gain.gain.setTargetAtTime(this.loud(l), this.ctx.currentTime, 0.12);
  }
  private loud(l: Layer): number { return (l.level ?? 1) * l.drift * (l.shower ? this.pour : lerp(1, l.wet ?? 1, this.pour)); }
  tick(ears: Ears): void {
    const now = this.ctx.currentTime, { sway } = this.score;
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
      const move = Math.random() < 0.08;
      if (move) l.drift = clamp(l.drift + (Math.random() - 0.5) * sway, 1 - sway, 1 + sway * 0.4);
      if (l.at && l.pan) { const at = l.at.reduce((a, b) => (off(b, ears) < off(a, ears) ? b : a)); l.gain.gain.setTargetAtTime(this.loud(l) * near(at, ears), now, 0.25); l.pan.pan.setTargetAtTime(lean(at, ears), now, 0.15); } else if (move) l.gain.gain.setTargetAtTime(this.loud(l), now, 2.2);
    }
    this.sing(now);
    for (const e of this.events) {
      if (now < e.next) continue;
      e.next = now + dice(e.every) * (this.pour > 0.3 ? e.wet || 1 : 1);
      // When everybody holds their breath, so do the birds.
      if (!this.still && !(this.pour > 0.3 && e.wet === 0)) this.happen(e, ears);
    }
  }
  private sing(now: number): void {
    const g = this.choir.gain;
    if (now >= this.hush) {
      this.still = !this.still;
      if (this.still) { g.setTargetAtTime(0, now, 0.03); this.hush = now + dice(HOLD); } else { g.setTargetAtTime(0.75, now, 0.9); this.hush = now + dice(SING); this.swell = now + 4; }
    } else if (!this.still && now >= this.swell) { this.swell = now + 4 + 6 * Math.random(); g.setTargetAtTime(0.4 + 0.6 * Math.random(), now, 1.8); }
  }
  /** Not by dice: something that everybody hears at the same moment. */
  once(name: Extra, ears: Ears): void { if (this.level > 0) this.happen({ name, every: [0, 0], level: [0.9, 1], pass: true }, ears); }
  private happen(e: Happening, ears: Ears): void {
    const b = this.bank.get(e.name, this.deck.take(e.name));
    if (!b) return;
    const now = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(), side = (Math.random() * 2 - 1) * 0.85;
    s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = dice(e.level) * (e.at ? near(e.at, ears) : 1);
    p.pan.value = e.at ? lean(e.at, ears) : side;
    if (e.pass) { const from = side < 0 ? -0.9 : 0.9; p.pan.setValueAtTime(from, now); p.pan.linearRampToValueAtTime(-from * (0.3 + 0.6 * Math.random()), now + b.duration); }
    s.connect(g).connect(p).connect(e.choir ? this.choir : this.out);
    s.onended = (): void => p.disconnect();
    s.start();
  }
}
/** Facing +Z the right-hand side is -X. */
const lean = (at: Spot, ears: Ears): number => clamp(-Math.sin(Math.atan2(at.x - ears.x, at.z - ears.z) - ears.yaw) * 0.7, -1, 1);
const off = (at: Spot, ears: Ears): number => Math.hypot(at.x - ears.x, at.z - ears.z);
const near = (at: Spot, ears: Ears): number => { const d = off(at, ears); return at.ref && at.gone ? at.ref / Math.max(at.ref, d) * edge({ carry: at.gone * 0.6, gone: at.gone }, d) : 1; };

/** One yard, four of them. Changing takes about two seconds, and the one that has gone stops its tapes by itself. */
class Yard {
  private all: Partial<Record<Season, Place>> = {}; private now: Place | null = null; private level = 0;
  constructor(private readonly make: (s: Season) => Place) { }
  season(s: Season): void {
    const p = this.all[s] ??= this.make(s);
    if (p === this.now) return;
    // The one that goes takes no rain with it. It would still be pouring when it comes back.
    this.now?.rain(0); this.now?.fade(0, 0.7);
    this.now = p; p.fade(this.level, 0.7);
  }
  fade(level: number, tau: number): void { this.level = level; this.now?.fade(level, tau); }
  rain(k: number): void { this.now?.rain(k); }
  private ears: Ears = { x: 0, z: 0, yaw: 0 };
  once(name: Extra): void { this.now?.once(name, this.ears); }
  tick(ears: Ears): void { this.ears = ears; for (const p of Object.values(this.all)) p.tick(ears); }
}

export interface Ambience { yard: Yard; darkroom: Place }
export const createAmbience = (ctx: BaseAudioContext, dest: AudioNode, bank: Loader, deck: Shuffle): Ambience => ({
  yard: new Yard((s) => new Place(ctx, dest, bank, deck, SCORE[s])),
  darkroom: new Place(ctx, dest, bank, deck, SCORE.darkroom),
});
