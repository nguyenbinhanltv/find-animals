// The mixing desk: voices, buses, scenes, and everything a browser can do to an AudioContext.
//
//   source → air → gain → panner ─ world ─┐
//   source → gain ───────────────── flat ─┤
//   radio ────────────────────────────────┴ sfx ──────┐
//   yard, darkroom ───────────────── ambience ─┐      ├ master → limiter → ceiling → out
//   music → duck ─────────────────────── music ┴ bed ─┘
import { clamp, smooth } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { SPECIES_KEYS } from '../../shared/species.ts';
import type { AudioApi, AudioScene, Sfx, SfxOpts } from '../contracts.ts';
import { createAmbience } from './ambience.ts';
import type { Ambience } from './ambience.ts';
import { hybridTake, OF_SEASON, TAPE } from './bank.ts';
import type { LoopName } from './bank.ts';
import { Loader, Shuffle } from './loader.ts';
import { Music } from './music.ts';
import { edge, heard, RANGE, through } from './ranges.ts';
import type { Range } from './ranges.ts';
import { Station } from './station.ts';

const VOICES = 32;
/** Stolen voices fade out on their own slot while the thief already speaks on another. */
const SPARE = 6;
const EAR_Y = 1.5, SOURCE_Y = 0.4;
/** A sound that is still being synthesised may arrive this late (ms) and be played anyway. */
const LATE = 180;
/** What the game depends on is worth hearing even this late. */
const VITAL = 500;
/** Two sounds closer than this (m) come from one running animal. */
const SAME_BODY = 1.7;
/** The sounds of last season are kept for so long (ms): the yard needs about two seconds to change, and another four to stop its tapes. */
const KEEP = 9000;

interface Slot {
  air: BiquadFilterNode; gain: GainNode; pan: PannerNode;
  src: AudioBufferSourceNode | null;
  name: Sfx; q: Range; x: number; y: number; z: number; level: number; score: number; t0: number;
}
interface Flat { src: AudioBufferSourceNode; gain: GainNode; name: Sfx; score: number; t0: number }
type LoopKind = Parameters<AudioApi['loop']>[1];
interface Loop { name: LoopName; x: number; y: number; z: number; level: number; quiet: number; node: { src: AudioBufferSourceNode; gain: GainNode; /** None, if it comes from everywhere. */ via: { air: BiquadFilterNode; pan: PannerNode } | null } | null }

interface Mix { world: number; yard: number; dark: number; music: number }
const SCENES: Record<AudioScene, Mix> = {
  menu: { world: 0.6, yard: 0.6, dark: 0, music: 1 },
  yard: { world: 1, yard: 1, dark: 0, music: 0 },
  darkroom: { world: 0, yard: 0, dark: 1, music: 0 },
  results: { world: 0.45, yard: 0.5, dark: 0, music: 0.9 },
  off: { world: 0, yard: 0, dark: 0, music: 0 },
};

/** For dev tools and tests. */
export interface EngineProbe { ctx: AudioContext | null; out: AudioNode | null; bank: Loader; voices(): number; stats: { played: number; stolen: number; culled: number; missed: number } }

export class Engine implements AudioApi {
  readonly bank = new Loader();
  readonly stats = { played: 0, stolen: 0, culled: 0, missed: 0 };
  private deck = new Shuffle();
  private ctx: AudioContext | null = null;
  private master!: GainNode; private tap!: AudioNode; private sfx!: GainNode; private amb!: GainNode; private mus!: GainNode;
  private world!: GainNode; private flat!: GainNode; private musicFade!: GainNode; private duck!: GainNode;
  private places!: Ambience; private music!: Music; private station!: Station;
  private slots: Slot[] = []; private flats = new Set<Flat>(); private loops = new Map<string, Loop>();
  private vol = { master: 0.8, sfx: 1, ambience: 0.8, music: 0.6 };
  private where: AudioScene = 'off';
  private time: Season | null = null; private pour = 0;
  private ears = { x: 0, y: EAR_Y, z: 0, yaw: 0 };
  private unlockedAt = -1e9; private early: [Sfx, SfxOpts | undefined][] = [];

  // ---------------------------------------------------------------- lifecycle
  unlock(): void {
    if (!this.ctx) {
      try { this.build(new AudioContext({ latencyHint: 'interactive' })); } catch { this.ctx = null; return; }
      this.unlockedAt = performance.now();
    }
    this.wake();
  }
  private wake(): void {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && !document.hidden) this.ctx.resume().catch(() => { /* the next gesture tries again */ });
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    const gain = (to: AudioNode, v: number): GainNode => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // A curve that is exactly linear below 0.8 and can never leave ±0.97, for what the limiter lets through.
    const ceiling = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = a < 0.8 ? x : Math.sign(x) * (0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17)); }
    ceiling.curve = curve;
    ceiling.connect(ctx.destination);
    // Chrome's compressor adds make-up gain, (1 / gain at full scale)^0.6; undo it, and halve into the curve's ±2 domain.
    const lim = ctx.createDynamicsCompressor(), THRESH = -9, RATIO = 10, makeup = -(THRESH - THRESH / RATIO) * 0.6;
    lim.threshold.value = THRESH; lim.ratio.value = RATIO; lim.knee.value = 6; lim.attack.value = 0.002; lim.release.value = 0.16;
    lim.connect(gain(ceiling, 0.5 * 10 ** (-makeup / 20)));
    this.tap = ceiling;
    this.master = gain(lim, 0);
    const bed = gain(this.master, 1);
    this.sfx = gain(this.master, 0); this.amb = gain(bed, 0); this.mus = gain(bed, 0);
    this.world = gain(this.sfx, 0); this.flat = gain(this.sfx, 1);
    this.duck = gain(this.mus, 1); this.musicFade = gain(this.duck, 0);
    for (let i = 0; i < VOICES + SPARE; i++) {
      const pan = this.panner(), g = ctx.createGain(), air = ctx.createBiquadFilter();
      air.type = 'lowpass'; air.Q.value = 0.3;
      air.connect(g).connect(pan).connect(this.world);
      this.slots.push({ air, gain: g, pan, src: null, name: 'pad', q: RANGE.pad, x: 0, y: 0, z: 0, level: 0, score: 0, t0: 0 });
    }
    this.places = createAmbience(ctx, this.amb, this.bank, this.deck);
    this.places.yard.season(this.time ?? 'summer'); this.places.yard.rain(this.pour);
    this.music = new Music(ctx, this.musicFade, this.bank);
    // The tune is part of the game, so it listens to the slider for effects, not to the one for music.
    this.station = new Station(ctx, this.sfx, bed, this.bank);
    this.volumes(this.vol);
    this.scene(this.where, true);
    this.place();

    ctx.addEventListener('statechange', () => {
      // A record that has been standing still is never where it should be.
      if (ctx.state !== 'running') { this.station.hush(); return; }
      const list = this.early; this.early = [];
      if (performance.now() - this.unlockedAt < 1200) for (const [n, o] of list) this.play(n, o);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { this.wake(); this.master.gain.setTargetAtTime(this.level(this.vol.master), ctx.currentTime, 0.12); return; }
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => { if (document.hidden && ctx.state === 'running') ctx.suspend().catch(() => { /* already gone */ }); }, 160);
    });
    // Browsers may re-suspend (device change, call, sleep): any later gesture brings the sound back.
    for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, () => this.wake(), { capture: true, passive: true });
    setInterval(() => this.tick(), 200);
    this.bank.start();
  }
  private panner(): PannerNode {
    const p = (this.ctx as AudioContext).createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.rolloffFactor = 1;
    return p;
  }

  // ---------------------------------------------------------------- mix
  /** Slider to gain: a little steeper than linear feels even to the hand. */
  private level(v: number): number { return clamp(v, 0, 1) ** 1.6; }
  volumes(s: { master: number; sfx: number; ambience: number; music: number }): void {
    this.vol = { master: s.master, sfx: s.sfx, ambience: s.ambience, music: s.music };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (!document.hidden) this.master.gain.setTargetAtTime(this.level(s.master), t, 0.05);
    this.sfx.gain.setTargetAtTime(this.level(s.sfx), t, 0.05);
    this.amb.gain.setTargetAtTime(this.level(s.ambience), t, 0.05);
    this.mus.gain.setTargetAtTime(this.level(s.music), t, 0.05);
  }
  scene(s: AudioScene, force = false): void {
    if (s === this.where && !force) return;
    const from = this.where;
    this.where = s;
    if (!this.ctx) return;
    const m = SCENES[s], t = this.ctx.currentTime;
    // The darkroom door shuts fast: not even the tail of a quack may leak in.
    this.world.gain.setTargetAtTime(m.world, t, s === 'darkroom' ? 0.025 : from === 'darkroom' ? 0.12 : 0.3);
    this.places.yard.fade(m.yard, s === 'darkroom' ? 0.05 : 0.5);
    this.places.darkroom.fade(m.dark, s === 'darkroom' ? 0.35 : 0.12);
    this.musicFade.gain.setTargetAtTime(m.music, t, m.music > 0 ? 0.25 : 0.45);
    if (m.music > 0) this.music.play(s === 'results' ? 'results' : 'menu');
    else setTimeout(() => { if (SCENES[this.where].music === 0) this.music.stop(); }, 2200);
    if (m.world === 0) setTimeout(() => { if (SCENES[this.where].world === 0) for (const k of this.slots) this.release(k); }, 250);
  }

  // ---------------------------------------------------------------- listener
  listener(x: number, y: number, z: number, yaw: number): void {
    const e = this.ears;
    e.x = x; e.y = y; e.z = z; e.yaw = yaw;
    if (this.ctx?.state !== 'running') return;
    this.place();
    for (const s of this.slots) if (s.src) this.aim(s, s.q, false);
    for (const l of this.loops.values()) this.aimLoop(l);
  }
  private place(): void {
    const l = (this.ctx as AudioContext).listener, e = this.ears, fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    if (l.positionX) {
      l.positionX.value = e.x; l.positionY.value = e.y; l.positionZ.value = e.z;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(e.x, e.y, e.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  /** Distance fade, air absorption and position. Runs every frame for every live voice. */
  private aim(v: { air: BiquadFilterNode; gain: GainNode; pan: PannerNode; x: number; y: number; z: number; level: number }, q: Range, now: boolean): void {
    const ctx = this.ctx as AudioContext, e = this.ears, dx = v.x - e.x, dz = v.z - e.z, d = Math.hypot(dx, dz), fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
    const g = v.level * edge(q, d);
    // Behind you is duller: HRTF alone leaves front and back ambiguous on most ears.
    const back = d > 0.5 ? clamp(-(dx * fx + dz * fz) / d, 0, 1) : 0;
    const cut = (1700 + 18000 * Math.exp(-d / 15)) * (1 - 0.38 * back);
    // Your own feet and your own camera sit at the listener; keep them centred instead of flickering left and right.
    const own = 1 - smooth(d / 0.9), px = v.x + (e.x + fx * 0.9 - v.x) * own, pz = v.z + (e.z + fz * 0.9 - v.z) * own;
    if (now) {
      v.pan.refDistance = q.ref; v.pan.maxDistance = Math.max(q.gone, q.ref);
      v.gain.gain.cancelScheduledValues(0); v.gain.gain.setValueAtTime(g, ctx.currentTime);
      v.air.frequency.cancelScheduledValues(0); v.air.frequency.setValueAtTime(cut, ctx.currentTime);
    } else {
      v.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.03);
      v.air.frequency.setTargetAtTime(cut, ctx.currentTime, 0.05);
    }
    if (v.pan.positionX) { v.pan.positionX.value = px; v.pan.positionY.value = v.y; v.pan.positionZ.value = pz; } else v.pan.setPosition(px, v.y, pz);
  }

  // ---------------------------------------------------------------- one-shots
  play(name: Sfx, opts?: SfxOpts): void {
    const ctx = this.ctx, positional = opts?.x !== undefined && opts.z !== undefined;
    if (!ctx) return;
    if (ctx.state !== 'running') {
      // The very click that unlocks the sound deserves its own tick.
      if (!positional && performance.now() - this.unlockedAt < 600 && this.early.length < 4) this.early.push([name, opts]);
      return;
    }
    if (positional && (SCENES[this.where].world === 0 || this.range(opts) > through(name, this.pour).gone)) { this.stats.culled++; return; }
    if ((opts?.gain ?? 1) <= 0) return;
    let take: number, used: (() => void) | undefined;
    if (name === 'hybrid') {
      const a = opts?.a ?? 0, b = opts?.b ?? 0;
      if (a === b) { this.play(SPECIES_KEYS[a], opts); return; }
      const v = this.deck.hybrid(a, b);
      take = hybridTake(a, b, v); used = () => this.bank.heard(a, b, v);
    } else take = this.deck.take(name);
    const t0 = performance.now(), late = RANGE[name].prio === 3 ? VITAL : LATE, ready = this.bank.get(name, take);
    if (ready) { this.sound(name, ready, opts, positional); used?.(); return; }
    this.bank.want(name, take, (b) => { if (performance.now() - t0 < late && ctx.state === 'running') this.sound(name, b, opts, positional); else this.stats.missed++; used?.(); });
  }
  private range(o: SfxOpts): number { return Math.hypot((o.x ?? 0) - this.ears.x, (o.z ?? 0) - this.ears.z); }

  private sound(name: Sfx, buf: AudioBuffer, o: SfxOpts | undefined, positional: boolean): void {
    const ctx = this.ctx as AudioContext, q = through(name, this.pour), level = clamp(o?.gain ?? 1, 0, 4), now = ctx.currentTime;
    if (positional && q.gap && this.slots.some((s) => s.src && s.name === name && now - s.t0 < (q.gap as number) && Math.hypot(s.x - (o?.x ?? 0), s.z - (o?.z ?? 0)) < SAME_BODY)) return;
    const score = q.prio * 10 + 20 * Math.log10(Math.max(1e-4, level * (positional ? heard(q, this.range(o as SfxOpts)) : 1))) / 6;
    if (!this.room(name, q, score)) { this.stats.culled++; return; }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    // voice 0..1: a big slow throat to a small quick one, about a third of an octave either way.
    src.playbackRate.value = clamp((o?.rate ?? 1) * 2 ** (((o?.voice ?? 0.5) - 0.5) * 0.62) * (1 + (Math.random() * 2 - 1) * q.jitter), 0.25, 4);
    this.stats.played++;
    if (name === 'win' || name === 'lose' || name === 'caught') {
      this.duck.gain.cancelScheduledValues(now);
      this.duck.gain.setTargetAtTime(0.12, now, 0.05); this.duck.gain.setTargetAtTime(1, now + buf.duration * 0.85, 0.5);
    }
    if (!positional) {
      const gain = ctx.createGain(), f: Flat = { src, gain, name, score, t0: now };
      gain.gain.value = level;
      src.connect(gain).connect(this.flat);
      src.onended = (): void => { this.flats.delete(f); gain.disconnect(); };
      this.flats.add(f);
      src.start();
      return;
    }
    const s = this.slots.find((k) => !k.src);
    if (!s) { this.stats.culled++; return; }
    Object.assign(s, { src, name, q, x: o?.x, y: o?.y ?? SOURCE_Y, z: o?.z, level, score, t0: now });
    this.aim(s, q, true);
    src.connect(s.air);
    src.onended = (): void => { src.disconnect(); if (s.src === src) s.src = null; };
    src.start();
  }

  /** Makes room for a sound of this score, or says no. */
  private room(name: Sfx, q: Range, score: number): boolean {
    let all = 0, same = 0, weak: Slot | Flat | null = null, twin: Slot | Flat | null = null;
    const see = (v: Slot | Flat): void => {
      // A voice already fading out (score -1e9) no longer counts.
      if (v.score < -1e8) return;
      all++;
      if (!weak || v.score < weak.score) weak = v;
      if (v.name === name) { same++; if (!twin || v.score < twin.score || (v.score === twin.score && v.t0 < twin.t0)) twin = v; }
    };
    for (const s of this.slots) if (s.src) see(s);
    for (const f of this.flats) see(f);
    const victim = same >= q.cap ? twin : all >= VOICES ? weak : null;
    if (!victim) return true;
    if ((victim as Slot | Flat).score > score) return false;
    this.stats.stolen++;
    this.release(victim);
    return true;
  }
  private release(v: Slot | Flat): void {
    if (!v.src || v.score < -1e8) return;
    const t = (this.ctx as AudioContext).currentTime;
    v.score = -1e9;
    if ('level' in v) v.level = 0;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setTargetAtTime(0, t, 0.006);
    v.src.stop(t + 0.04);
  }
  voices(): number { let n = this.flats.size; for (const s of this.slots) if (s.src) n++; return n; }

  // ---------------------------------------------------------------- loops
  loop(key: string, name: LoopKind, x: number, y: number, z: number, gain: number): void {
    let l = this.loops.get(key);
    if (!l) { l = { name: TAPE[name], x, y, z, level: gain, quiet: 0, node: null }; this.loops.set(key, l); }
    l.x = x; l.y = y; l.z = z; l.level = clamp(gain, 0, 4);
    if (this.ctx?.state !== 'running') return;
    if (l.node) this.aimLoop(l); else if (l.level > 0) this.spin(l);
  }
  private aimLoop(l: Loop, now = false): void {
    const n = l.node;
    if (n?.via) this.aim({ gain: n.gain, ...n.via, x: l.x, y: l.y, z: l.z, level: now ? 0 : l.level }, RANGE[l.name], now);
    else n?.gain.gain.setTargetAtTime(l.level, (this.ctx as AudioContext).currentTime, 0.08);
  }
  private spin(l: Loop): void {
    const ctx = this.ctx as AudioContext, b = this.bank.get(l.name);
    if (!b) { this.bank.want(l.name, 0, () => { /* the next tick picks it up */ }); return; }
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = b; src.loop = true; gain.gain.value = 0;
    l.node = { src, gain, via: null }; l.quiet = 0;
    if (RANGE[l.name].flat) src.connect(gain).connect(this.world);
    else {
      const air = ctx.createBiquadFilter(), pan = this.panner();
      air.type = 'lowpass'; air.Q.value = 0.3;
      src.connect(air).connect(gain).connect(pan).connect(this.world);
      l.node.via = { air, pan };
      this.aimLoop(l, true);
    }
    this.aimLoop(l);
    src.start(ctx.currentTime, Math.random() * b.duration);
  }

  // ---------------------------------------------------------------- the time of year, and the country station
  season(s: Season): void {
    const was = this.time;
    if (s === was) return;
    this.time = s;
    this.bank.fetch(OF_SEASON[s]);
    if (this.ctx) this.places.yard.season(s);
    if (was) setTimeout(() => { if (this.time !== was) this.bank.drop(OF_SEASON[was]); }, KEEP);
  }
  /** Every frame. What is already under way keeps the reach it set out with. */
  rain(k: number): void { if (k === this.pour) return; this.pour = k; if (this.ctx) this.places.yard.rain(k); }
  geese(): void { if (this.ctx?.state === 'running') this.places.yard.once('geese'); }
  radio(at: number | null): void { if (this.ctx?.state === 'running') this.station.tune(at); }

  /** Five times a second: everything that need not happen every frame. */
  private tick(): void {
    if (this.ctx?.state !== 'running') return;
    this.places.yard.tick(this.ears);
    this.places.darkroom.tick(this.ears);
    this.music.tick();
    for (const l of this.loops.values()) {
      if (l.level > 0) { l.quiet = 0; if (!l.node) this.spin(l); continue; }
      if (l.node && ++l.quiet > 4) { l.node.src.stop(); (l.node.via?.pan ?? l.node.gain).disconnect(); l.node = null; }
    }
  }

  get probe(): EngineProbe { return { ctx: this.ctx, out: this.ctx ? this.tap : null, bank: this.bank, voices: () => this.voices(), stats: this.stats }; }
}
