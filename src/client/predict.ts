// Your own body runs ahead of the server on the same rules, then quietly corrects itself.
import { DT, EYE, FOCUS_TICKS, MORPH_COOLDOWN } from '../shared/constants.ts';
import { buried, stepAnimal, stepFarmer, stepGhost, type AnimalBody, type AnimalInput, type FarmerBody, type FarmerInput, type GhostBody, type Neighbor, type StepEnv } from '../shared/body.ts';
import type { Cloud } from '../shared/collide.ts';
import type { Collider } from '../shared/map.ts';
import { clamp, lerp, lerpAngle } from '../shared/math.ts';
import type { Props } from '../shared/props.ts';
import { B, pullOf, type InputMsg, type Snapshot } from '../shared/protocol.ts';
import { aimDir, pickTarget, type Target } from '../shared/sight.ts';
import { SPEC } from '../shared/species.ts';

export class Predictor {
  animal: AnimalBody | null = null;
  farmer: FarmerBody | null = null;
  ghost: GhostBody | null = null;
  private prevA: AnimalBody | null = null; private prevF: FarmerBody | null = null; private prevG: GhostBody | null = null;
  private pending: InputMsg[] = [];
  private seq = 0; private acc = 0; private rate = 1;
  private ex = 0; private ez = 0; private ey = 0; private eyaw = 0;
  focusId = 0; focusT = 0;
  freeMorph = false;
  epoch = -1;
  private env: StepEnv; private past: Collider[];
  /** Worst correction of the last few seconds, for the debug overlay. */
  error = 0;

  constructor(props: Props) { this.env = { map: props.map, tick: 0, solids: [], props, work: false, others: [], selfId: 0, freeMorph: false }; this.past = props.spare(); }

  /** Another yard, or the same one put back in order. */
  book(props: Props): void { this.env.map = props.map; this.env.props = props; this.past = props.spare(); }
  reset(props: Props): void {
    this.book(props); this.animal = this.farmer = this.ghost = this.prevA = this.prevF = this.prevG = null; this.pending = [];
    this.ex = this.ey = this.ez = this.eyaw = 0; this.focusId = this.focusT = 0;
  }
  /** New connection: the server counts from zero again. */
  restart(): void { this.seq = 0; this.pending = []; this.acc = 0; }

  setNeighbors(list: readonly (Target & { act?: number; actT?: number })[], selfId: number, farmer: { x: number; z: number; ride?: boolean } | null): void {
    const o: Neighbor[] = [];
    for (const a of list) if (!buried(a.act ?? 0, a.actT ?? 0)) o.push({ id: a.id, x: a.x, z: a.z, y: a.y, r: SPEC[a.sp].radius, sp: a.sp });
    if (farmer) o.push({ id: 0, x: farmer.x, z: farmer.z, y: 0, r: farmer.ride ? 0.5 : 0.3, sp: -1 });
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
      if (this.ghost) { this.prevG = { ...this.ghost }; this.stepG(this.ghost, m); }
    }
    const k = Math.exp(-dt * 9);
    this.ex *= k; this.ey *= k; this.ez *= k; this.eyaw *= k; this.error *= Math.exp(-dt * 0.5);
  }

  /** The world as it will be at this tick. */
  private at(tick: number): void { this.env.tick = Math.floor(tick); this.env.solids = this.env.props.solids(tick, this.epoch); this.env.freeMorph = this.freeMorph; }
  private stepA(b: AnimalBody, m: InputMsg, tick: number): void {
    const mv = (m.b & B.move) !== 0;
    const i: AnimalInput = { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: (m.b & B.run) !== 0, act1: (m.b & B.act1) !== 0, act2: (m.b & B.act2) !== 0, call: (m.b & B.call) !== 0, morph: m.k, use: (m.b & B.use) !== 0, pull: m.b & B.use ? pullOf(m) : 0 };
    this.at(tick);
    stepAnimal(b, i, this.env);
  }
  private stepF(b: FarmerBody, m: InputMsg, tick: number): void {
    const mv = (m.b & B.move) !== 0;
    const i: FarmerInput = { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: (m.b & B.run) !== 0, aim: (m.b & B.aim) !== 0, yaw: m.y, pitch: m.p, use: (m.b & B.use) !== 0 };
    this.at(tick);
    stepFarmer(b, i, this.env);
  }
  private stepG(b: GhostBody, m: InputMsg): void { const mv = (m.b & B.move) !== 0; stepGhost(b, mv ? Math.sin(m.m) : 0, mv ? Math.cos(m.m) : 0, (m.b & B.run) !== 0, m.y, this.env.map); }

  /** Same test the server will run on this very input. Purely a preview. */
  private focus(m: InputMsg, scene: { animals: readonly Target[]; clouds: readonly Cloud[] }): void {
    const f = this.farmer!;
    if (!f.aim || f.up > 0 || this.blocked) { this.focusId = this.focusT = 0; return; }
    const id = pickTarget({ map: this.env.map, solids: this.env.props.solids(m.v, this.epoch, this.past), clouds: scene.clouds }, scene.animals, f.x, EYE, f.z, aimDir(f.yaw, f.pitch), this.focusId);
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
    if (s.selfGhost) {
      const b = { ...s.selfGhost };
      for (const m of this.pending) this.stepG(b, m);
      const o = this.ghost;
      if (o) { const dx = b.x - o.x, dz = b.z - o.z; this.ex -= dx; this.ez -= dz; if (this.prevG) { this.prevG.x += dx; this.prevG.z += dz; } }
      this.ghost = b; this.prevG ??= { ...b };
    } else { this.ghost = this.prevG = null; }
  }

  /** Smoothed pose to draw. */
  drawAnimal(): { x: number; y: number; z: number; yaw: number; speed: number; actF: number } | null {
    const a = this.animal, p = this.prevA;
    if (!a || !p) return null;
    const k = this.acc / DT;
    return { x: lerp(p.x, a.x, k) + this.ex, y: lerp(p.y, a.y, k) + this.ey, z: lerp(p.z, a.z, k) + this.ez, yaw: lerpAngle(p.yaw, a.yaw, k) + this.eyaw, speed: lerp(p.speed, a.speed, k), actF: p.act === a.act && a.actT >= p.actT ? lerp(p.actT, a.actT, k) : a.actT };
  }
  drawGhost(): { x: number; z: number; speed: number } | null {
    const a = this.ghost, p = this.prevG;
    if (!a || !p) return null;
    const k = this.acc / DT;
    return { x: lerp(p.x, a.x, k) + this.ex, z: lerp(p.z, a.z, k) + this.ez, speed: Math.hypot(a.x - p.x, a.z - p.z) / DT };
  }
  drawFarmer(): { x: number; z: number; up: number; speed: number } | null {
    const a = this.farmer, p = this.prevF;
    if (!a || !p) return null;
    const k = this.acc / DT;
    return { x: lerp(p.x, a.x, k) + this.ex, z: lerp(p.z, a.z, k) + this.ez, up: lerp(p.up, a.up, k), speed: Math.hypot(a.vx, a.vz) };
  }
  get morphCd(): number { return this.animal && !this.freeMorph ? clamp(this.animal.morphCd / MORPH_COOLDOWN, 0, 1) : 0; }
  get stepEnv(): StepEnv { return this.env; }
}
