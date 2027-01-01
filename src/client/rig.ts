// A small animation driver shared by animals and the farmer: weights always sum to one,
// one-shots are scrubbed by the simulation clock so every screen shows the same pose.
import * as THREE from 'three';

/** Degrees, in terms of the animal at rest: + pitch = nose down, + yaw = to its left, + roll = onto its right side. */
type Turn = (k: number) => readonly [pitch: number, yaw?: number, roll?: number];
export interface Remix {
  name: string; /** Seconds of one round. */ dur: number;
  /** The clip it is cut from, and which second of it is shown at 0..1 of the round. */
  from: string; at(k: number): number;
  /** On top of that, by bone. */
  turn?: Record<string, Turn>;
  /** Bones that come from somewhere else. */
  take?: readonly { bones: RegExp; from: string; at(k: number): number }[];
}

/** A new looping clip cut out of the ones an animal already knows. Costs nothing afterwards: the mixer cannot tell. */
export function remix(clips: readonly THREE.AnimationClip[], r: Remix): THREE.AnimationClip | null {
  const find = (n: string): THREE.AnimationClip | undefined => clips.find((c) => c.name === n), base = find(r.from);
  if (!base) return null;
  const n = Math.max(8, Math.ceil(r.dur * 24)), times = Float32Array.from({ length: n + 1 }, (_, i) => (i / n) * r.dur), out: THREE.KeyframeTrack[] = [], turns = new Map(Object.entries(r.turn ?? {}));
  const q = new THREE.Quaternion(), d = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), twist = (v: Float32Array, turn: Turn): void => { for (let i = 0; i <= n; i++) { const [p, y = 0, o = 0] = turn(i / n); q.fromArray(v, i * 4).premultiply(d.setFromEuler(e.set(p * THREE.MathUtils.DEG2RAD, y * THREE.MathUtils.DEG2RAD, o * THREE.MathUtils.DEG2RAD))).toArray(v, i * 4); } };
  const copy = (src: THREE.AnimationClip, at: (k: number) => number, mine: (bone: string) => boolean): void => {
    for (const t of src.tracks) {
      const [bone, what] = t.name.split('.');
      if (!mine(bone)) continue;
      const read = (t as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant(), w = t.getValueSize(), v = new Float32Array((n + 1) * w), end = t.times[t.times.length - 1];
      for (let i = 0; i <= n; i++) v.set(read.evaluate(Math.min(end, Math.max(0, at(i / n)))) as Float32Array, i * w);
      const turn = what === 'quaternion' ? turns.get(bone) : undefined;
      if (turn) { twist(v, turn); turns.delete(bone); }
      out.push(new (t.constructor as new (n: string, t: Float32Array, v: Float32Array) => THREE.KeyframeTrack)(t.name, times, v));
    }
  };
  const taken = r.take ?? [];
  copy(base, r.at, (b) => !taken.some((t) => t.bones.test(b)));
  taken.forEach((t, i) => { const src = find(t.from); if (src) copy(src, t.at, (b) => t.bones.test(b) && !taken.slice(0, i).some((u) => u.bones.test(b))); });
  // A bone that kept still in the original.
  for (const [bone, turn] of turns) { const v = new Float32Array((n + 1) * 4); for (let i = 0; i <= n; i++) v[i * 4 + 3] = 1; twist(v, turn); out.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times as unknown as number[], v as unknown as number[])); }
  return new THREE.AnimationClip(r.name, r.dur, out);
}

interface Track { a: THREE.AnimationAction; w: number; loop: boolean }

export class Rig {
  readonly mixer: THREE.AnimationMixer;
  private tracks = new Map<string, Track>();
  private cur = '';
  private overlay: THREE.AnimationAction | null = null;
  constructor(readonly root: THREE.Object3D, private clips: readonly THREE.AnimationClip[], overlayClip?: THREE.AnimationClip) {
    this.mixer = new THREE.AnimationMixer(root);
    if (overlayClip) { this.overlay = this.mixer.clipAction(overlayClip); this.overlay.setLoop(THREE.LoopOnce, 1); this.overlay.clampWhenFinished = true; }
  }
  has(name: string): boolean { return this.clips.some((c) => c.name === name); }
  private track(name: string): Track | null {
    let t = this.tracks.get(name);
    if (t) return t;
    const clip = this.clips.find((c) => c.name === name);
    if (!clip) return null;
    const a = this.mixer.clipAction(clip);
    t = { a, w: 0, loop: false };
    a.play(); a.setEffectiveWeight(0);
    this.tracks.set(name, t);
    return t;
  }
  get current(): string { return this.cur; }
  duration(name: string): number { return this.clips.find((c) => c.name === name)?.duration ?? 1; }

  /** Looping clip at a given speed. */
  loop(name: string, rate: number, phase?: number): void {
    const t = this.track(name) ?? this.track('Idle');
    if (!t) return;
    if (!t.loop) { t.a.setLoop(THREE.LoopRepeat, Infinity); t.loop = true; }
    if (this.cur !== name) { if (phase !== undefined && t.w < 0.01) t.a.time = (phase % 1) * t.a.getClip().duration; this.cur = name; }
    t.a.paused = false; t.a.timeScale = rate;
  }
  /** Pose a one-shot at an exact fraction. */
  scrub(name: string, k: number): void {
    const t = this.track(name) ?? this.track('Idle');
    if (!t) return;
    t.loop = false; this.cur = name;
    t.a.timeScale = 0; t.a.paused = false;
    t.a.time = Math.min(0.999, Math.max(0, k)) * t.a.getClip().duration;
  }
  /** 0..1 through the current loop; used for footfalls. */
  phase(name: string): number { const t = this.tracks.get(name); return t && t.w > 0.3 ? (t.a.time / t.a.getClip().duration) % 1 : -1; }

  /** `k`: how far through, below zero = mouth shut. `much`: 1 = at the top of its voice. */
  call(k: number, much = 1): void {
    const o = this.overlay;
    if (!o) return;
    if (k < 0) { if (o.isRunning() || o.getEffectiveWeight() > 0) { o.setEffectiveWeight(0); o.stop(); } return; }
    if (!o.isRunning()) { o.reset(); o.play(); }
    o.timeScale = 0; o.time = k * o.getClip().duration;
    // Heavy weight lets the head win over the walk without stopping the legs.
    o.setEffectiveWeight(8 * much ** 2 * Math.min(1, k * 8, (1 - k) * 6));
  }

  update(dt: number, fade = 0.14): void {
    const step = fade > 0 ? dt / fade : 1;
    let sum = 0;
    for (const [n, t] of this.tracks) { t.w = THREE.MathUtils.clamp(t.w + (n === this.cur ? step : -step), 0, 1); sum += t.w; }
    for (const t of this.tracks.values()) { const w = sum > 0 ? t.w / sum : 0; t.a.setEffectiveWeight(w); t.a.enabled = w > 0; }
    this.mixer.update(dt);
  }
  dispose(): void { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.tracks.clear(); }
}
