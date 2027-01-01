// A small animation driver shared by animals and the farmer: weights always sum to one,
// one-shots are scrubbed by the simulation clock so every screen shows the same pose.
import * as THREE from 'three';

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
