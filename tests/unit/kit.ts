// What the tests have in common: a stage without a room, and a table with people on fake lines.
import { expect } from 'vitest';
import { NO_INPUT, type AnimalInput } from '../../src/shared/body.ts';
import { hitch, WORK, type ChoreKind, type Job } from '../../src/shared/chores.ts';
import { EYE, FOCUS_TICKS, PREP_TICKS } from '../../src/shared/constants.ts';
import { getMap, type Spot, type SpotKind, type Yard } from '../../src/shared/map.ts';
import { dist, yawTo } from '../../src/shared/math.ts';
import { B, decodeSnapshot, type InputMsg, type ServerMsg, type Snapshot, type WorldEvent } from '../../src/shared/protocol.ts';
import { getNav, navClass } from '../../src/shared/nav.ts';
import { Room, type Link, type Player } from '../../src/shared/room.ts';
import { GOAT, SPEC, type Species } from '../../src/shared/species.ts';
import { World, type Actor, type Animal } from '../../src/shared/world.ts';
import type { Season, SeasonRules } from '../../src/shared/season.ts';

/** Keys that pull to one side, seen from a camera that looks along +Z. */
export const pulling = (way: number): Pick<InputMsg, 'm' | 'y'> & { mv: number } => ({ mv: way ? B.move : 0, m: way > 0 ? -Math.PI / 2 : Math.PI / 2, y: 0 });

/** What somebody at work has to press now. `wrong`: pulls the other way. */
export function busy(w: World, pid: string, wrong = false): Pick<InputMsg, 'b' | 'm' | 'y'> {
  const p = w.actors.get(pid)!, b = p.animal!.b, g = p.ghost, id = g ? g.work : b.work, s = id ? w.map.spots.find((q) => q.id === id) : undefined, kind = s?.kind ?? (id ? 'herd' : null);
  const way = kind && WORK[kind] ? hitch(WORK[kind]!, id, g ? 0 : b.sp, g ? g.workT : b.workT) : 0, k = pulling(wrong ? -way : way);
  return { b: B.use | k.mv, m: k.m, y: k.y };
}
/** Stand there, looking at it, at rest. */
export function settle(a: Animal, s: { x: number; z: number }, off = 0.6, y = 0): void { Object.assign(a.b, { x: s.x + off, z: s.z, y, yaw: -Math.PI / 2, speed: 0, vx: 0, vz: 0, vy: 0, act: 0, actT: 0, lock: 0, then: 0, work: 0, workT: 0, pulled: 0, morphCd: 0 }); }

/** A tiny scripted stage: one farmer, hand-placed animals, no herd unless asked. */
export class Stage {
  w: World; seq = new Map<string, number>(); log: WorldEvent[] = []; f: Actor; caught: string[] = [];
  constructor(yard: Yard = 1, seed = 1) { this.w = new World(getMap(yard), seed); this.f = this.w.addActor('f', 'Farmer', 'farmer', false); this.w.onCaught = (a) => this.caught.push(a.pid); }
  hider(pid: string, sp: Species, x: number, z: number, yaw = 0): Animal { const a = this.w.addActor(pid, pid, 'hider', false), n = this.w.spawn(a, sp); Object.assign(n.b, { x, z, yaw }); n.size = 1; return n; }
  /** A real animal that does what `keys` says, which is nothing unless asked. */
  npc(sp: Species, x: number, z: number, yaw = 0, keys: (a: Animal) => Partial<AnimalInput> = () => ({})): Animal {
    const a = (this.w as unknown as { add(...q: unknown[]): Animal }).add(sp, x, z, { think: (_: World, me: Animal) => ({ ...NO_INPUT, ...keys(me) }), notice() {}, interrupt() {}, tail() {}, happen() {}, land() {} }, null);
    a.b.yaw = yaw; a.size = 1; return a;
  }
  send(pid: string, p: Partial<InputMsg>): void { const s = (this.seq.get(pid) ?? 0) + 1; this.seq.set(pid, s); this.w.input(pid, { t: 'i', s, b: 0, m: 0, y: 0, p: 0, v: this.w.tick, k: -1, ...p }); }
  tick(n = 1, each?: () => void): void { for (let i = 0; i < n; i++) { each?.(); this.w.step(); this.log.push(...this.w.drain().map((e) => e.ev)); } }
  place(x: number, z: number): void { Object.assign(this.w.farmer!.b, { x, z, vx: 0, vz: 0 }); }
  aimAt(a: Animal, extra = 0): void { const f = this.w.farmer!.b, h = SPEC[a.b.sp].hit[1], d = dist(a.b.x, a.b.z, f.x, f.z); this.send('f', { b: B.aim | extra, y: yawTo(f.x, f.z, a.b.x, a.b.z), p: Math.atan2(a.b.y + h[1] - EYE, d), v: this.w.tick + 1 }); }
  shoot(a: Animal): void { this.tick(FOCUS_TICKS + 1, () => this.aimAt(a)); this.tick(1, () => this.aimAt(a, B.shoot)); }
  /** Photographed, without the trouble of taking the photograph. */
  nab(pid: string): void { (this.w as unknown as { capture(a: Actor, t: number): void }).capture(this.w.actors.get(pid)!, this.w.tick); }
  shots(): Extract<WorldEvent, { e: 'shot' }>[] { return this.log.filter((e) => e.e === 'shot') as never; }
  traces(k?: string): Extract<WorldEvent, { e: 'trace' }>[] { return this.log.filter((e) => e.e === 'trace' && (!k || e.k === k)) as never; }

  spot(id: number): Spot { return this.w.map.spots.find((s) => s.id === id)!; }
  spots(kind: SpotKind): Spot[] { return this.w.map.spots.filter((s) => s.kind === kind); }
  /** Puts this job, and nothing else, on somebody's list. */
  list(pid: string, k: ChoreKind, at: number[]): Job { const j: Job = { k, at: [...at], all: [...at], done: false }; this.w.actors.get(pid)!.jobs = [j]; return j; }
  stand(a: Animal, s: { x: number; z: number }, off = 0.6, y = 0): void { settle(a, s, off, y); }
  /** Walks there on the keys, the way a person would. False = did not arrive. */
  walk(pid: string, to: { x: number; z: number }, stop = 0.5, run = true, max = 2400): boolean {
    const b = this.w.actors.get(pid)!.animal!.b, nav = getNav(this.w.map, navClass(b.sp)); let path = nav.path(b.x, b.z, to.x, to.z) ?? [], i = 0;
    for (let n = 0; n < max; n++) {
      if (dist(b.x, b.z, to.x, to.z) < stop) { this.send(pid, {}); this.tick(8); return true; }
      if (n % 100 === 99 || i >= path.length) { path = nav.path(b.x, b.z, to.x, to.z) ?? []; i = 0; }
      const p = path[i] ?? to; if (dist(b.x, b.z, p.x, p.z) < 0.45 && i < path.length - 1) i++;
      this.send(pid, { b: B.move | (run ? B.run : 0), m: yawTo(b.x, b.z, p.x, p.z) }); this.tick();
    }
    return false;
  }
  /** One tick with the key held, pulling whichever way it is stuck. `wrong`: the other way. */
  toil(pid: string, wrong = false): void {
    this.send(pid, busy(this.w, pid, wrong)); this.tick();
  }
  /** Holds the key until something comes of it. Returns the ticks it took, or -1. */
  work(pid: string, done: () => boolean, max = 400): number { for (let i = 1; i <= max; i++) { this.toil(pid); if (done()) { this.send(pid, {}); this.tick(8); return i; } } return -1; }
}

export class Guest implements Link {
  msgs: ServerMsg[] = []; raw: { tick: number; bytes: Uint8Array }[] = []; last: Snapshot | null = null; p!: Player; id = ''; token = ''; herd = new Set<number>(); full = false; s = 0;
  /** `at`: clock of the room when it arrived. */
  at: number[] = [];
  clock = (): number => 0;
  send(m: ServerMsg): void { this.msgs.push(structuredClone(m)); this.at.push(this.clock()); if (m.t === 'welcome') { this.id = m.id; this.token = m.token; } }
  snap(b: Uint8Array): void { this.last = decodeSnapshot(b.slice()); if (this.full) this.raw.push({ tick: this.last.tick, bytes: b.slice() }); for (const a of this.last.animals) this.herd.add(a.id); }
  get<K extends ServerMsg['t']>(t: K): Extract<ServerMsg, { t: K }>[] { return this.msgs.filter((m) => m.t === t) as never; }
  now<K extends ServerMsg['t']>(t: K): Extract<ServerMsg, { t: K }> { return this.get(t).at(-1)!; }
}

/** A room with people in it. */
export class Table {
  r: Room; gs: Guest[] = [];
  constructor(names: readonly string[], seed = 1, forced?: { yard?: Yard; npcs?: number; season?: Season; rules?: SeasonRules }) { this.r = new Room('TEST', seed, null, (() => { let n = 0; return () => `tok${seed}-${++n}`; })(), forced); for (const n of names) this.sit(n); }
  sit(name: string): Guest { const g = new Guest(); g.clock = () => this.r.clock; const p = this.r.join(name, g); if (typeof p === 'string') throw new Error(p); g.p = p; this.gs.push(g); return g; }
  run(n: number, each?: (i: number) => void): void { for (let i = 0; i < n; i++) { each?.(i); this.r.tick(); } }
  /** Start and get everybody into the hunt. */
  hunt(as: (i: number) => Species = () => GOAT): { f: Guest; hs: Guest[] } {
    const { r, gs } = this; expect(r.start()).toBe(true); for (const g of gs) r.handle(g.p, { t: 'loaded' });
    this.run(2); gs.forEach((g, i) => r.handle(g.p, { t: 'pick', sp: as(i) })); this.run(PREP_TICKS + 2); expect(r.phase).toBe('hunt');
    return { f: gs.find((g) => r.role(g.p) === 'farmer')!, hs: gs.filter((g) => r.role(g.p) === 'hider') };
  }
  press(g: Guest, p: Partial<InputMsg> = {}): void { this.r.handle(g.p, { t: 'i', s: ++g.s, b: 0, m: 0, y: 0, p: 0, v: this.r.world.tick, k: -1, ...p }); }
  /** Photographed, without the trouble of taking the photograph. */
  nab(pid: string): void { const w = this.r.world as unknown as { capture(a: unknown, t: number): void }, a = this.r.world.actors.get(pid)!; w.capture(a, this.r.world.tick); this.r.world.onCaught(a); }
  actor(g: Guest): Actor { return this.r.world.actors.get(g.id)!; }
}
/** What may be in an event, and nothing else. */
export const SHAPES: Readonly<Record<string, string>> = {
  trace: 'e,id,k,n,t,x,yaw,z', flash: 'e,i', morph: 'a,b,e,x,z', growl: 'e,x,z', sneeze: 'e,x,z', dust: 'e,until,x,z', grain: 'e,fx,fz,id,until,x,z', spill: 'e,id,until,x,z', eaten: 'e,id', bell: 'e,i', quit: 'e,x,z', fixed: 'e', shot: 'c,cam,e,id,left,name,ok,sp',
  hap: 'e,h', rain: 'e,t,until', geese: 'e', upshot: 'e,ids,k,n,of', bow: 'e,id,until,x,z', group: 'e,x,z',
};
export const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
