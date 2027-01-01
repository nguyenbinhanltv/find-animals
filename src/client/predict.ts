// Your own body runs ahead of the server on the same rules, then quietly corrects itself.
import { DT, EYE, FOCUS_TICKS, MORPH_COOLDOWN } from '../shared/constants.ts';
import { stepAnimal, stepFarmer, type AnimalBody, type AnimalInput, type FarmerBody, type FarmerInput, type Neighbor, type StepEnv } from '../shared/body.ts';
import { cartCollider, cartPose, type Cloud } from '../shared/collide.ts';
import { getMap, type FarmMap } from '../shared/map.ts';
import { clamp, lerp, lerpAngle } from '../shared/math.ts';
import { B, type InputMsg, type Snapshot } from '../shared/protocol.ts';
import { aimDir, pickTarget, type Target } from '../shared/sight.ts';
import { SPEC } from '../shared/species.ts';

export class Predictor {
  animal: AnimalBody | null = null;
  farmer: FarmerBody | null = null;
  private prevA: AnimalBody | null = null; private prevF: FarmerBody | null = null;
  private pending: InputMsg[] = [];
  private seq = 0; private acc = 0; private rate = 1;
  private ex = 0; private ez = 0; private ey = 0; private eyaw = 0;
  focusId = 0; focusT = 0;
  freeMorph = false;
  epoch = -1;
  private map: FarmMap = getMap(false);
  private env: StepEnv = { map: this.map, cart: null, others: [], selfId: 0, freeMorph: false };
  /** Worst correction of the last few seconds, for the debug overlay. */
  error = 0;

  reset(map: FarmMap): void {
    this.map = map; this.env.map = map; this.animal = this.farmer = this.prevA = this.prevF = null; this.pending = [];
    this.ex = this.ey = this.ez = this.eyaw = 0; this.focusId = this.focusT = 0;
  }
  /** New connection: the server counts from zero again. */
  restart(): void { this.seq = 0; this.pending = []; this.acc = 0; }

  setNeighbors(list: readonly Target[], selfId: number, farmer: { x: number; z: number } | null): void {
    const o: Neighbor[] = [];
    for (const a of list) o.push({ id: a.id, x: a.x, z: a.z, y: a.y, r: SPEC[a.sp].radius });
    if (farmer) o.push({ id: 0, x: farmer.x, z: farmer.z, y: 0, r: 0.3 });
    this.env.others = o; this.env.selfId = selfId;
  }

  /** One input with every key released, for when no more frames will come. */
  letGo(v: number, yaw: number, pitch: number): InputMsg { const m: InputMsg = { t: 'i', s: ++this.seq, b: 0, m: 0, y: yaw, p: pitch, v, k: -1 }; this.pending.push(m); return m; }

  /** Runs due 20 Hz steps. `sample` produces an input, `view` the animals at a given tick for focus. */
  update(dt: number, serverTick: number, viewTick: number, sample: (s: number, v: number) => InputMsg, send: (m: InputMsg) => void, scene: { animals: readonly Target[]; clouds: readonly Cloud[] }): void {
    this.acc = Math.min(this.acc + dt * this.rate, DT * 4);
    while (this.acc >= DT) {
      this.acc -= DT;
      const m = sample(++this.seq, viewTick);
      send(m);
      this.pending.push(m);
      if (this.pending.length > 60) this.pending.shift();
      if (this.animal) { this.prevA = { ...this.animal }; this.stepA(this.animal, m, serverTick); }
      if (this.farmer) { this.prevF = { ...this.farmer }; this.stepF(this.farmer, m, serverTick); this.focus(m, scene); }
    }
    const k = Math.exp(-dt * 9);
    this.ex *= k; this.ey *= k; this.ez *= k; this.eyaw *= k; this.error *= Math.exp(-dt * 0.5);
  }

  private stepA(b: AnimalBody, m: InputMsg, tick: number): void {
    const mv = (m.b & B.move) !== 0;
    const i: AnimalInput = { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: (m.b & B.run) !== 0, act1: (m.b & B.act1) !== 0, act2: (m.b & B.act2) !== 0, call: (m.b & B.call) !== 0, morph: m.k };
    this.env.cart = cartCollider(cartPose(this.epoch < 0 ? -1 : tick - this.epoch)); this.env.freeMorph = this.freeMorph;
    stepAnimal(b, i, this.env);
  }
  private stepF(b: FarmerBody, m: InputMsg, tick: number): void {
    const mv = (m.b & B.move) !== 0;
    const i: FarmerInput = { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: (m.b & B.run) !== 0, aim: (m.b & B.aim) !== 0, yaw: m.y, pitch: m.p };
    this.env.cart = cartCollider(cartPose(this.epoch < 0 ? -1 : tick - this.epoch));
    stepFarmer(b, i, this.env);
  }

  /** Same test the server will run on this very input. Purely a preview. */
  private focus(m: InputMsg, scene: { animals: readonly Target[]; clouds: readonly Cloud[] }): void {
    const f = this.farmer!;
    if (!f.aim || this.blocked) { this.focusId = this.focusT = 0; return; }
    const cart = cartCollider(cartPose(this.epoch < 0 ? -1 : m.v - this.epoch));
    const id = pickTarget({ map: this.map, cart, clouds: scene.clouds }, scene.animals, f.x, EYE, f.z, aimDir(f.yaw, f.pitch), this.focusId);
    if (id && id === this.focusId) this.focusT = Math.min(FOCUS_TICKS, this.focusT + 1); else { this.focusId = id; this.focusT = id ? 1 : 0; }
  }
  /** Jammed or winding: no focus. */
  blocked = false;

  reconcile(s: Snapshot, serverTick: number): void {
    // Keep one or two inputs waiting at the server: enough to ride out jitter, not enough to feel.
    const q = s.queue; this.rate = clamp(1 + (1.3 - q) * 0.02, 0.95, 1.05);
    while (this.pending.length && this.pending[0].s <= s.ack) this.pending.shift();
    if (s.selfAnimal) {
      const b = { ...s.selfAnimal };
      for (const m of this.pending) this.stepA(b, m, serverTick);
      const o = this.animal;
      if (o) {
        const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, d = Math.hypot(dx, dz), dyaw = lerpAngle(0, b.yaw - o.yaw, 1);
        this.error = Math.max(this.error, d);
        if (d < 2.5) { this.ex -= dx; this.ey -= dy; this.ez -= dz; this.eyaw -= Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); const p = this.prevA!; if (p) { p.x += dx; p.y += dy; p.z += dz; p.yaw += dyaw; } } else { this.ex = this.ey = this.ez = this.eyaw = 0; this.prevA = { ...b }; }
      }
      this.animal = b; this.prevA ??= { ...b };
    } else { this.animal = this.prevA = null; }
    if (s.selfFarmer) {
      const b = { ...s.selfFarmer };
      for (const m of this.pending) this.stepF(b, m, serverTick);
      const o = this.farmer;
      if (o) {
        const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz);
        this.error = Math.max(this.error, d);
        if (d < 2.5) { this.ex -= dx; this.ez -= dz; const p = this.prevF!; if (p) { p.x += dx; p.z += dz; } } else { this.ex = this.ez = 0; this.prevF = { ...b }; }
      }
      this.farmer = b; this.prevF ??= { ...b };
    } else { this.farmer = this.prevF = null; }
  }

  /** Smoothed pose to draw. */
  drawAnimal(): { x: number; y: number; z: number; yaw: number; speed: number; actF: number } | null {
    const a = this.animal, p = this.prevA;
    if (!a || !p) return null;
    const k = this.acc / DT;
    return { x: lerp(p.x, a.x, k) + this.ex, y: lerp(p.y, a.y, k) + this.ey, z: lerp(p.z, a.z, k) + this.ez, yaw: lerpAngle(p.yaw, a.yaw, k) + this.eyaw, speed: lerp(p.speed, a.speed, k), actF: p.act === a.act && a.actT >= p.actT ? lerp(p.actT, a.actT, k) : a.actT };
  }
  drawFarmer(): { x: number; z: number; speed: number } | null {
    const a = this.farmer, p = this.prevF;
    if (!a || !p) return null;
    const k = this.acc / DT;
    return { x: lerp(p.x, a.x, k) + this.ex, z: lerp(p.z, a.z, k) + this.ez, speed: Math.hypot(a.vx, a.vz) };
  }
  get morphCd(): number { return this.animal && !this.freeMorph ? clamp(this.animal.morphCd / MORPH_COOLDOWN, 0, 1) : 0; }
  get stepEnv(): StepEnv { return this.env; }
}
