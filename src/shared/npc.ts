// Animal minds. An NPC only ever produces the same inputs a player can press.
import { ELBOWS, FLOCK_NEED, HEAP_ID, T } from './constants.ts';
import { NO_INPUT, type AnimalInput } from './body.ts';
import { hitch, HERD_SPOT, WORK } from './chores.ts';
import { CROWD, FAR, HABITS, inDoor, inTheWay, LAZY, nooks, roofOver, roofs, SEASONAL, type Deed, type Habit, type Nook } from './habits.ts';
import { BAR, BEAT, DRY, EXPOSE, onBar, SPRAY, UFO_DROP, WET, type Hap } from './happenings.ts';
import { BARN_DOOR, bridgeEnd, eastBank, inWater, MUD, pondAt, type FoodSpot, type Spot, type Zone } from './map.ts';
import { getNav, navClass, type P2 } from './nav.ts';
import { dist, Rng, wrap, yawTo, type Seed } from './math.ts';
import { Act, BUFFALO, CAT, CHICKEN, DOG, DUCK, GOAT, GOOSE, PIG, RABBIT, SHEEP, SPEC } from './species.ts';
import { roomiest } from './spread.ts';
import type { Animal, World } from './world.ts';

export type Stimulus = 'bell' | 'spill' | 'grain' | 'scatter' | 'quit' | 'fox';

export type Task =
  | { k: 'wait'; n: number; /** not beyond this tick, however late it began */ until?: number }
  | { k: 'go'; x: number; z: number; run: boolean; stop: number; path?: P2[] | null; i: number; stuck: number; t: number; /** tick at which to give up */ until?: number; /** where it was a while ago */ was?: P2 }
  | { k: 'face'; x: number; z: number; n: number }
  | { k: 'act'; w: 1 | 2; started: boolean; n: number }
  | { k: 'call' }
  | { k: 'follow'; id: number; /** ticks, detours included */ n: number; gap: number; side: number; eager?: boolean; end?: number; sp?: number }
  /** Trots after the boots. */
  | { k: 'heel'; n: number; gap: number; end?: number }
  | { k: 'work'; at: Spot; n: number; started: boolean; /** how long it takes to see which way to pull */ lag: number; /** loses interest at this point */ quit: number }
  /** Something on the "one" of every bar. */
  | { k: 'dance'; h: Hap; end: number; /** bar it has already done, and when in this one it gets to it */ bar: number; lag: number }
  | { k: 'dash'; yaw: number; n: number }
  | { k: 'steer'; yaw: number; n: number; turn: number };

/** How many keep together: at least, and up to so many more. By species. */
export const HERDS: readonly (readonly [number, number])[] = [[2, 3], [2, 4], [1, 3], [1, 3], [2, 3], [4, 4], [1, 2], [1, 1], [1, 1], [2, 3]];
/** One in eight has never minded getting wet, and it is the same one every time. Otherwise whoever stays out twice running would be a person. */
const HARDY = 0.12;
/** Nobody lies down or sits down to dinner in a corner that is this full already, unless there is nothing else. */
const NO_ROOM = 1.25 ** 1.5;
/** How tempting a handful of grain is. */
const KEEN = [0.88, 0.72, 0.68, 0.42, 0.7, 0.5, 0.3, 0.75, 0, 0.35];

/** One input object per mind: nothing is allocated in the hot loop. */
const blank = (): AnimalInput => ({ ...NO_INPUT });

export class Mind {
  protected q: Task[] = [];
  protected inp = blank();
  protected rng: Rng;
  /** `on`: only in between. Afterwards it goes on with what it was doing. */
  private pending: { at: number; tasks: () => Task[]; weight: number; on?: boolean } | null = null;
  /** Personality. */
  readonly energy: number; readonly greed: number; readonly loyal: number; readonly odd: number;
  friend = 0;
  /** Where it lives. */
  home: Zone | null = null;
  /** Knows what time of year it is. From birth, and one in five does not. */
  cares = false;
  /** Notices the weather and the year at all. Only the bots of a tournament can be told not to. */
  heed = true;
  /** How often it goes to such a place out of sheer laziness, and how long it lies there, against the usual. Who has a list has less time. */
  protected lazy = LAZY; protected doze = 1;
  /** The place of the season it is at or on its way to, and the roof it has run for. */
  nook: Nook | null = null; private roof: Nook | null = null;
  /** The shower, and the wild geese, it has heard of already. */
  private heard = -1; private flock = -Infinity;
  private lastSpot = -1;
  /** Has just made way, or has just been frightened: not again so soon. */
  private shy = 0;
  get heeling(): boolean { return this.q[0]?.k === 'heel'; }

  constructor(seed: Seed) {
    this.rng = new Rng(seed);
    this.energy = this.rng.range(0.6, 1.4); this.greed = this.rng.range(0.6, 1.4);
    this.loyal = this.rng.next(); this.odd = this.rng.next();
  }

  think(w: World, a: Animal): AnimalInput {
    const inp = this.inp;
    inp.mx = inp.mz = 0; inp.run = inp.act1 = inp.act2 = inp.call = false; inp.morph = -1; inp.use = false; inp.pull = 0;
    if (w.rain && w.rain.t !== this.heard) { this.heard = w.rain.t; this.thunder(w, a, w.rain); }
    if (w.geese !== this.flock) { this.flock = w.geese; if (w.tick - w.geese < T(1)) this.gaze(w, a); }
    if (this.pending && w.tick >= this.pending.at) { const p = this.pending, was = this.roof; this.roof = null; const t = p.tasks(), stays = p.on || ((this.nook || was) && !t.some((x) => x.k === 'go' || x.k === 'follow' || x.k === 'work' || x.k === 'heel'));
      // Whoever only looks up or answers does not lose a good place by it.
      this.pending = null; if (t === this.q) this.roof = was; else if (stays) { this.roof = was; this.q.unshift(...t); } else { this.q = t; this.nook = null; }
    }
    this.boots(w, a);
    for (let guard = 0; guard < 4; guard++) {
      if (!this.q.length) { this.roof = null; if (this.nook && (a.b.y < 0.1 || !this.nook.up)) this.nook = null; this.choose(w, a); }
      if (!this.q.length) break;
      if (!this.run(w, a, this.q[0])) break;
      this.q.shift();
    }
    return inp;
  }

  /** Something happened nearby. Everybody takes a moment to notice. */
  notice(w: World, a: Animal, what: Stimulus, x: number, z: number, d: number): void {
    const r = this.rng, sp = a.b.sp;
    const later = (tasks: () => Task[], lo = 0.4, hi = 2, weight = 1): void => {
      if (this.pending && this.pending.weight > weight) return;
      this.pending = { at: w.tick + T(r.range(lo, hi)), tasks, weight };
    };
    // A flock on the move lets the bell ring. Otherwise every other one is gone before it gets anywhere.
    if (what === 'bell' && this.q.some((t) => t.k === 'follow' && t.eager)) return;
    // A rabbit's first thought is not to have been noticed.
    if (sp === RABBIT && what !== 'quit' && d < 15 && r.chance(what === 'scatter' ? 0.55 : 0.85)) {
      const snack = what === 'grain' && d < 8 && r.chance(0.4) && w.seat(x, z);
      later(() => [{ k: 'wait', n: T(r.range(1.8, 4.5)) }, ...(snack ? this.feast(w, a, x, z, false) : [])], 0.05, 0.4, 5);
      return;
    }
    // It would have to be a very good reason to get anybody out from under a roof.
    if (what === 'bell' && this.roof && w.wet && r.chance(0.65)) return;
    // Cats have heard it all before.
    if (sp === CAT && (what === 'grain' || what === 'bell') && !r.chance(0.12)) return;
    switch (what) {
      case 'bell': {
        if (d > 19 || !r.chance((a.b.act === Act.Rest ? 0.45 : 0.84) * (0.75 + this.greed * 0.25))) return;
        later(() => {
          const look: Task[] = [this.face(x, z, 14)];
          if (sp === DUCK || sp === GOOSE) { const ahead = this.ahead(w, a, x, z); if (ahead) return [...look, { k: 'follow', id: ahead.id, n: T(r.range(4, 8)), gap: 0.62, side: 0 }]; }
          if (sp === DOG && r.chance(0.6)) look.push({ k: 'call' });
          if (SPEC[sp].climbs && r.chance(0.55)) { const p = this.perch(w, a); if (p) return [...look, ...p, { k: 'wait', n: T(r.range(4, 9)) }]; }
          const q = this.around(w, a, x, z, 1.6, 4.5);
          return q ? [...look, this.go(q.x, q.z, sp === CHICKEN || sp === DOG ? r.chance(0.7) : sp === BUFFALO ? false : r.chance(0.35))] : look;
        });
        return;
      }
      case 'grain': {
        if (d > 9) return;
        const keen = KEEN[sp] * (a.b.act === Act.Rest ? 0.5 : 1);
        if (r.chance(keen) && w.seat(x, z)) later(() => this.feast(w, a, x, z, false), 0.4, 1.7, 2);
        else if (r.chance(0.6)) later(() => [this.face(x, z, 16), { k: 'wait', n: T(r.range(1, 3)) }], 0.4, 1.5);
        return;
      }
      case 'scatter': {
        const away = yawTo(x, z, a.b.x, a.b.z) + r.range(-0.6, 0.6);
        // Some just look up, and nobody is quicker than a person could be.
        if (r.chance((a.b.act === Act.Rest ? 0.35 : 0.14) + (sp === BUFFALO ? 0.35 : sp === CAT || sp === GOOSE ? 0.2 : 0))) later(() => [this.face(x, z, 16), { k: 'wait', n: T(r.range(0.8, 2.5)) }], 0.3, 1.3, 5);
        else later(() => [{ k: 'dash', yaw: away, n: T(r.range(0.9, 2)) }, { k: 'wait', n: T(r.range(0.6, 2.2)) }], 0.1, 0.95, 5);
        return;
      }
      case 'fox': {
        if (w.tick < this.shy || a.b.y > 0.3 || a.b.swim) return;
        const small = sp === CHICKEN || sp === DUCK || sp === RABBIT;
        if (small || sp === CAT || sp === GOOSE) {
          if (d > (small ? 8 : 5)) return;
          this.shy = w.tick + T(r.range(2.2, 4));
          // The goose will have a word with it. The cat is suddenly somewhere else, higher up.
          if (sp === GOOSE && r.chance(0.6)) { later(() => [this.face(x, z, 12), { k: 'act', w: 1, started: false, n: 0 }, { k: 'call' }], 0.1, 0.5, 5); return; }
          if (sp === CAT) { const p = this.perch(w, a); if (p) { later(() => p, 0.1, 0.4, 5); return; } }
          if (r.chance(0.1)) return;
          later(() => [{ k: 'dash', yaw: yawTo(x, z, a.b.x, a.b.z) + r.range(-0.7, 0.7), n: T(r.range(1.1, 2.2)) }, { k: 'wait', n: T(r.range(0.6, 2.4)) }], 0.05, 0.5, 5);
          return;
        }
        // The big ones want to see it off.
        this.shy = w.tick + T(r.range(4, 7));
        if (!r.chance(sp === DOG ? 0.95 : 0.72)) return;
        if (sp === DOG) later(() => [{ k: 'call' }, { k: 'dash', yaw: yawTo(a.b.x, a.b.z, x, z), n: T(r.range(1, 2)) }, { k: 'call' }, { k: 'wait', n: T(r.range(0.5, 2)) }], 0.1, 0.5, 4);
        else later(() => { const p = d > 4 ? this.around(w, a, x, z, 2, 4.5) : null; return [...(p ? [this.go(p.x, p.z, r.chance(0.5), 1)] : []), this.face(x, z, 16), { k: 'wait', n: T(r.range(1, 3)) }]; }, 0.2, 1, 4);
        return;
      }
      case 'quit':
        if (!r.chance(0.84)) return;
        later(() => {
          const yaw = yawTo(a.b.x, a.b.z, BARN_DOOR.x, BARN_DOOR.z);
          const out: Task[] = [{ k: 'dash', yaw, n: T(r.range(0.4, 0.9)) }, this.face(BARN_DOOR.x, BARN_DOOR.z, 20), { k: 'wait', n: T(r.range(1.5, 3.5)) }];
          return out;
        }, 0.1, 0.8, 4);
    }
  }

  /** Somebody in boots comes running. Everybody makes way, each in its own manner. */
  private boots(w: World, a: Animal): void {
    const f = w.farmer && w.farmerOut ? w.farmer.b : null, b = a.b;
    if (!f || f.up > 0 || w.tick < this.shy || b.y > 0.3 || b.swim) return;
    const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), v = Math.hypot(f.vx, f.vz);
    if (v < 3.4 || d > (f.ride ? 3.6 : 2.3) || (dx * f.vx + dz * f.vz) / (d * v || 1) < 0.72) return;
    const r = this.rng;
    this.shy = w.tick + T(r.range(1.4, 2.6));
    if (b.sp === BUFFALO || b.act === Act.Act1 || b.act === Act.Act2 || r.chance(b.act === Act.Rest || b.work ? 0.5 : 0.12)) return;
    // To the side on which it already stands.
    const side = dx * f.vz - dz * f.vx > 0 ? 1 : -1, yaw = Math.atan2(f.vx, f.vz) + side * r.range(0.9, 1.5);
    const go: Task[] = b.sp === GOOSE ? [this.face(f.x, f.z, 10), { k: 'act', w: 1, started: false, n: 0 }] : [{ k: 'dash', yaw, n: T(b.sp === PIG || b.sp === SHEEP || b.sp === GOAT ? r.range(0.45, 0.8) : r.range(0.3, 0.6)) }, ...(r.chance(0.5) ? [this.face(f.x, f.z, 12)] : []), { k: 'wait', n: T(r.range(0.3, 1.6)) }];
    if (!this.pending || this.pending.weight < 4) this.pending = { at: w.tick + 1 + r.int(5), tasks: () => go, weight: 4 };
  }

  /** The whole farm is in on it. Nothing a person with the same four keys could not do. */
  happen(w: World, a: Animal, h: Hap): void {
    const r = this.rng, b = a.b, sp = b.sp, me = 1 << sp, d = dist(b.x, b.z, h.x, h.z);
    const then = (lo: number, hi: number, tasks: () => Task[], weight = 3): void => { this.pending = { at: h.t + T(r.range(lo, hi)), tasks, weight }; };
    /** Until so many seconds after the end of it. */
    const over = (lo: number, hi: number, end = h.until): Task => ({ k: 'wait', n: Math.max(1, end - w.tick + T(r.range(lo, hi))) });
    switch (h.k) {
      case 'three': if (r.chance(0.94)) then(1, 2.6, () => [over(0.1, 1.8, h.t + EXPOSE[1])], 6); return;
      case 'roll':
        if (sp !== h.v || !r.chance(0.88)) return;
        then(0.5, 2.2, () => {
          const p = this.around(w, a, h.x, h.z, 0.7, 4.2) ?? this.around(w, a, h.x, h.z, 2, 6), late = dist(b.x, b.z, h.x, h.z) / SPEC[sp].walk > 13;
          return p ? [this.go(p.x, p.z, late), this.face(h.x, h.z, 14), ...(r.chance(0.3) ? [{ k: 'call' } as Task] : []), over(0.3, 3)] : [];
        });
        return;
      case 'dark':
        // Some have only been waiting for it.
        if (!r.chance(sp === CAT ? 0.3 : sp === DOG ? 0.55 : 0.84)) return;
        then(0.5, 3, () => { const near = w.map.rests.filter((p) => dist(p.x, p.z, b.x, b.z) < 6), c = near.length && r.chance(0.5) ? r.pick(near) : null, p = c && this.around(w, a, c.x, c.z, 0, 1.6); return [...(p ? [this.go(p.x, p.z)] : []), over(-1, 2.5)]; });
        return;
      case 'ufo':
        if (d > 30 || !r.chance(0.86)) return;
        if (d < 4.5 && sp !== RABBIT && r.chance(0.3)) then(2, 3.8, () => [{ k: 'dash', yaw: yawTo(h.x, h.z, b.x, b.z), n: T(r.range(0.8, 1.5)) }, this.face(h.x, h.z, 14), over(0.3, 2, h.t + UFO_DROP)], 5);
        else then(0.6, 2.6, () => [this.face(h.x, h.z, 16), over(0.3, 2.5, h.t + UFO_DROP)]);
        return;
      case 'fox': if (r.chance(0.7) && d < 40) then(0.3, 1.6, () => [this.face(h.x, h.z, 16), { k: 'wait', n: T(r.range(0.6, 2.2)) }]); return;
      case 'radio': if (r.chance(0.84)) then(0.4, 2.2, () => [{ k: 'dance', h, end: h.until - r.int(BAR), bar: -1, lag: 0 }]); return;
      case 'gust': if (r.chance(0.88)) then(1.4, 4.2, () => [this.face(b.x + Math.sin(h.v) * 9, b.z + Math.cos(h.v) * 9, 30), over(-1.5, 1)]); return;
      case 'sprinkler': {
        let at = -1, bd = 15;
        for (let i = 0; i < h.path.length; i += 2) { const q = dist(b.x, b.z, h.path[i], h.path[i + 1]); if (q < bd) { bd = q; at = i; } }
        if (at < 0) return;
        const x = h.path[at], z = h.path[at + 1];
        if (WET & me && r.chance(0.86)) then(0.5, 2.5, () => { const p = this.around(w, a, x, z, 0.6, SPRAY - 0.8); return p ? [this.go(p.x, p.z, r.chance(sp === BUFFALO ? 0.1 : 0.6)), { k: 'act', w: r.chance(0.6) ? 2 : 1, started: false, n: 0 }, { k: 'wait', n: T(r.range(0.5, 2)) }, { k: 'act', w: 2, started: false, n: 0 }, over(-2, 2)] : []; });
        else if (DRY & me && bd < SPRAY + 1.2 && r.chance(0.9)) then(0.2, 1.3, () => { const t = yawTo(x, z, b.x, b.z) + r.range(-0.5, 0.5), p = this.around(w, a, x + Math.sin(t) * (SPRAY + 2.4), z + Math.cos(t) * (SPRAY + 2.4), 0, 1.4); return [...(p ? [this.go(p.x, p.z, r.chance(0.8))] : [{ k: 'dash', yaw: t, n: T(1.2) } as Task]), this.face(x, z, 14), over(-5, 1)]; }, 5);
        return;
      }
      case 'snow': this.gaze(w, a); return;
      case 'burnt':
        if (!r.chance(0.93)) return;
        then(0.4, 3.6, () => { const g = this.graze(w, a), to = g[0]; if (to?.k === 'go') to.run = dist(b.x, b.z, to.x, to.z) > 9 || r.chance(0.4); return g; });
        return;
      case 'heap':
        if (sp === CAT || d > 30 || !r.chance(0.5)) return;
        // The rest looks up, sees how many are running already, and lets them.
        if (!w.seat(h.x, h.z)) { if (d < 16) then(0.6, 2.4, () => [this.face(h.x, h.z, 16), { k: 'wait', n: T(r.range(0.8, 2.6)) }]); return; }
        then(0.5, 2.8, () => { const p = this.around(w, a, h.x, h.z, 0.8, 2.7) ?? this.around(w, a, h.x, h.z, 2, 4), out: Task[] = []; if (!p) return out; out.push(this.go(p.x, p.z, r.chance(sp === BUFFALO ? 0.1 : 0.75), 0.3), this.face(h.x, h.z, 14)); this.meal(out, a, 3 + r.int(4)); return out; });
        return;
    }
  }
  /** One look up, and on with the day. Nobody has to do anything about it, and nobody gets up for it. */
  private gaze(w: World, a: Animal): void {
    const r = this.rng;
    if (!this.heed || this.pending || a.b.act === Act.Rest || a.b.work || !r.chance(0.75)) return;
    this.pending = { at: w.tick + T(r.range(0.3, 2.6)), weight: 1, on: true, tasks: () => (this.busy() ? [] : [{ k: 'wait', n: T(r.range(0.7, 2.4)) }, ...(r.chance(0.12) ? [{ k: 'call' } as Task] : [])]) };
  }
  /** In the middle of a piece of work that would be lost. */
  protected busy(): boolean { return this.q.some((t) => t.k === 'work'); }

  // ------------------------------------------------------------ the time of year
  /** Somewhere that suits the season, and what its kind does there. Null = the good places are taken, or too far away. */
  private season(w: World, a: Animal): Task[] | null {
    const b = a.b, r = this.rng, all: { n: Nook; h: Habit; s: number }[] = [];
    if (w.animals.reduce((n, o) => n + (o.mind?.nook ? 1 : 0), 1) > CROWD * w.animals.length) return null;
    for (const h of HABITS[w.season][b.sp]) for (const n of nooks(w.map, h.at)) {
      const d = dist(n.x, n.z, b.x, b.z);
      if (d > FAR || n.up > (SPEC[b.sp].climbs ?? 0)) continue;
      const full = this.crush(w, b.sp, n.x, n.z); if (full > NO_ROOM) continue;
      all.push({ n, h, s: ((d + 4) * r.range(0.6, 1.4) * full) / h.p - (h.mates ? h.mates * 5 * Math.min(3, this.others(w, a, n, b.sp)) : 0) });
    }
    all.sort((p, q) => p.s - q.s);
    for (const { n, h } of all.slice(0, 5)) {
      const p = this.berth(w, a, n); if (!p) continue;
      this.nook = n; const out: Task[] = h.do[0] === 'file' ? [] : [this.go(p.x, p.z)];
      for (const d of h.do) if (d === 'lie' || d === 'up' || r.chance(0.85)) this.deed(w, a, d, n, p, h, out);
      return out;
    }
    return null;
  }
  /** How many are there already or on their way: of one kind, or how much room all of them take. */
  private others(w: World, a: Animal, n: Nook, sp = -1): number {
    let sum = 0;
    for (const o of w.animals) if (o !== a && o.caughtAt < 0 && (sp < 0 || o.b.sp === sp) && (dist(o.b.x, o.b.z, n.x, n.z) < n.b + 0.2 || (o.mind && (o.mind.nook === n || o.mind.roof === n)))) sum += sp < 0 ? SPEC[o.b.sp].radius / SPEC[SHEEP].radius : 1;
    return sum;
  }
  /** A free bit of ground there, if there is still room and nobody has to work on it. */
  private berth(w: World, a: Animal, n: Nook): P2 | null {
    const size = SPEC[a.b.sp].radius, nx = n.up ? 1.15 : n.a ? n.a + size : 0, far = n.up ? 1.6 : Math.max(n.b, nx + 0.3);
    if (this.others(w, a, n) + Math.min(1, size / SPEC[SHEEP].radius) > n.n + 0.01) return null;
    for (let i = 0; i < 3; i++) { const p = this.around(w, a, n.x, n.z, nx, far); if (!p) return null; if (!inTheWay(w.map, p.x, p.z, size)) return p; }
    return null;
  }
  private hollow(w: World, a: Animal): boolean { return (w.tick - a.ate) / (SPEC[a.b.sp].full ?? 1) > T(26); }
  /** When its stomach gets it up, however good the place. Before it is heard, mostly. */
  private peckish(a: Animal): number { return a.ate + T(this.rng.range(25, 38)) * (SPEC[a.b.sp].full ?? 1); }
  private deed(w: World, a: Animal, d: Deed, n: Nook, p: P2, h: Habit, out: Task[]): void {
    const r = this.rng, sp = a.b.sp, act = (k: 1 | 2): void => { out.push({ k: 'act', w: k, started: false, n: 0 }); if (r.chance(0.5)) out.push({ k: 'wait', n: T(r.range(0.2, 1.6)) }); };
    switch (d) {
      case 'lie': out.push({ k: 'wait', n: T(r.range(15, 36) * (h.long ?? 1) * this.doze), until: this.peckish(a) }); return;
      case 'stand': out.push({ k: 'wait', n: T(r.range(2, 6.5)) }); return;
      case 'one': if (n.a > 1) out.push(this.face(n.x, n.z, 20)); act(1); return;
      case 'two': act(2); return;
      case 'call': out.push({ k: 'call' }); return;
      case 'up': out.push(this.face(n.x, n.z, 20)); act(2); return;
      case 'file': { const o = this.ahead(w, a, n.x, n.z); if (o) out.push({ k: 'follow', id: o.id, n: T(r.range(4, 8)), gap: 0.62, side: 0 }); out.push(this.go(p.x, p.z)); return; }
      case 'down': {
        // It is somewhere else afterwards, and just as comfortable.
        const o = w.map.burrows[n.hole]; out.push(this.face(o.x, o.z, 14)); act(2); return;
      }
      case 'lap': {
        const nav = getNav(w.map, navClass(sp)), run = sp === DOG && r.chance(0.7), size = r.range(1.5, 2.6), from = r.range(0, 6.28), way = r.chance(0.5) ? 0.9 : -0.9;
        for (let i = 0; i < 7; i++) { const t = from + i * way, x = n.x + Math.sin(t) * size, z = n.z + Math.cos(t) * size; if (nav.open(x, z)) out.push(this.go(x, z, run, 0.4)); }
        out.push(this.go(p.x, p.z)); // Not where the last lap happened to end: that may be a door.
      }
    }
  }

  // ------------------------------------------------------------ rain
  /** Runs from it, or would. */
  private shuns(sp: number): boolean { return this.heed && this.odd >= HARDY && !(WET & (1 << sp)); }
  /** Has been here all along: what has begun is no news, and there is no hurry. */
  settle(w: World): void { if (!w.rain) return; this.heard = w.rain.t; this.q = [{ k: 'wait', n: T(this.rng.range(0.5, 4)) }]; }
  /** Feathers and mud do not mind. Everybody else would rather be somewhere dry, some of them sooner, and some never think of it. */
  protected thunder(w: World, a: Animal, s: { t: number; until: number }): void {
    if (!this.heed) return;
    const r = this.rng;
    // Work is work, and it gets neither lighter nor quieter by the weather.
    if (this.busy() || (this.pending && this.pending.weight > 4)) return;
    if (WET & (1 << a.b.sp)) { if (!this.pending && r.chance(0.55)) this.pending = { at: s.t + T(r.range(1, 7)), weight: 1, on: true, tasks: () => (this.busy() || !w.wet ? [] : [{ k: 'act', w: r.chance(0.5) ? 1 : 2, started: false, n: 0 }, { k: 'wait', n: T(r.range(0.5, 3)) }, { k: 'act', w: r.chance(0.5) ? 1 : 2, started: false, n: 0 }]) }; return; }
    if (this.shuns(a.b.sp) && r.chance(0.94)) this.pending = { at: s.t + T(r.chance(0.12) ? -r.range(0.3, 2.3) : r.range(0.2, 2.8)), weight: 4, tasks: () => (this.busy() || (this.hollow(w, a) && r.chance(0.35)) ? this.q : this.shelter(w, a, s.until) ?? this.q) };
  }
  /** To the nearest roof at a run, and there until it is over, or until hunger is worse than getting wet. They come out one by one. */
  private shelter(w: World, a: Animal, until: number): Task[] | null {
    const b = a.b, r = this.rng, end = Math.min(until + T(r.range(0.4, 9)), Math.max(this.peckish(a) + T(3), w.tick + T(5))), stay: Task = { k: 'wait', n: end - w.tick, until: end };
    this.roof = roofOver(w.map, b.sp, b.x, b.z); if (this.roof) return [stay];
    const near = roofs(w.map, b.sp).map(([n, far]) => ({ n, s: (dist(n.x, n.z, b.x, b.z) + far) * r.range(0.8, 1.2) })).filter((q) => q.s < FAR + 6).sort((p, q) => p.s - q.s);
    for (const { n } of near.slice(0, 12)) { const p = this.berth(w, a, n); if (p) { this.roof = n; return [this.go(p.x, p.z, r.chance(0.94)), stay]; } }
    return null;
  }

  /** Put down somewhere else, a little dizzy. Then the day goes on. */
  land(w: World): void { this.pending = this.nook = this.roof = null; this.q = [{ k: 'wait', n: T(this.rng.range(0.8, 3)) }]; this.shy = w.tick + T(2); }

  /** Entourage card, or a flock on the move: tag along with somebody for a while. */
  tail(id: number, ticks: number, slot: number, gap = 0.55 + slot * 0.12): void {
    this.pending = this.nook = this.roof = null;
    this.q = [{ k: 'follow', id, n: ticks, gap, side: ((slot % 3) - 1) * (gap > 0.9 ? 0.8 : 0.55), eager: true }, { k: 'wait', n: T(1) }];
  }
  interrupt(): void { this.q = [{ k: 'wait', n: T(this.rng.range(0.5, 1.5)) }]; this.pending = this.nook = this.roof = null; }

  // ------------------------------------------------------------ helpers
  protected go(x: number, z: number, run = false, stop = 0.22): Task { return { k: 'go', x, z, run, stop, i: 0, stuck: 0, t: 0 }; }
  protected face(x: number, z: number, n = 24): Task { return { k: 'face', x, z, n }; }

  /** Free, reachable place in a ring around a point. */
  protected around(w: World, a: Animal, x: number, z: number, r0: number, r1: number): P2 | null {
    const nav = getNav(w.map, navClass(a.b.sp)), rr = SPEC[a.b.sp].radius;
    for (let i = 0; i < 14; i++) {
      const t = this.rng.range(0, Math.PI * 2), d = this.rng.range(r0, r1);
      const px = x + Math.sin(t) * d, pz = z + Math.cos(t) * d;
      if (!nav.open(px, pz)) continue;
      if (w.animals.some((o) => o !== a && o.caughtAt < 0 && dist(o.b.x, o.b.z, px, pz) < rr + SPEC[o.b.sp].radius)) continue;
      return { x: px, z: pz };
    }
    return null;
  }

  /** The duck in front of this one on the way to a treat. */
  private ahead(w: World, a: Animal, x: number, z: number): Animal | null {
    const mine = dist(a.b.x, a.b.z, x, z);
    let best: Animal | null = null, bd = -1;
    for (const o of w.animals) {
      if (o === a || o.b.sp !== a.b.sp || o.caughtAt >= 0) continue;
      const d = dist(o.b.x, o.b.z, x, z);
      if (d < mine - 0.1 && d > bd && dist(o.b.x, o.b.z, a.b.x, a.b.z) < 9) { bd = d; best = o; }
    }
    return best;
  }

  protected feast(w: World, a: Animal, x: number, z: number, queue: boolean): Task[] {
    const r = this.rng, sp = a.b.sp, out: Task[] = [];
    if (queue) { const o = this.ahead(w, a, x, z); if (o) out.push({ k: 'follow', id: o.id, n: T(r.range(2, 5)), gap: 0.62, side: 0 }); }
    const p = this.around(w, a, x, z, 0.35, 1.25) ?? { x, z };
    out.push(this.go(p.x, p.z, sp === CHICKEN ? r.chance(0.75) : sp === PIG ? r.chance(0.5) : r.chance(0.15), 0.3), this.face(x, z, 16));
    this.meal(out, a, 2 + r.int(3));
    return out;
  }

  protected meal(out: Task[], a: Animal, bites: number): void {
    for (let i = 0; i < bites; i++) {
      out.push({ k: 'act', w: SPEC[a.b.sp].eat, started: false, n: 0 });
      if (this.rng.chance(0.5)) out.push({ k: 'wait', n: T(this.rng.range(0.2, 1.8)) });
      if (this.rng.chance(0.12)) out.push({ k: 'call' });
    }
  }

  protected perch(w: World, a: Animal): Task[] | null {
    const climbs = SPEC[a.b.sp].climbs ?? 0;
    const spots = w.map.colliders.filter((o) => o.perch > 0 && o.perch <= climbs && dist(o.x, o.z, a.b.x, a.b.z) < 13 && !w.animals.some((n) => n.b.y > 0.1 && dist(n.b.x, n.b.z, o.x, o.z) < 1));
    if (!spots.length) return null;
    const o = this.rng.pick(spots), p = this.around(w, a, o.x, o.z, 1.15, 1.6);
    return p ? [this.go(p.x, p.z), this.face(o.x, o.z, 20), { k: 'act', w: 2, started: false, n: 0 }] : null;
  }

  /** Walk over there and do what there is to do. Null = not somebody of this kind, or no way in. */
  protected labour(w: World, a: Animal, s: Spot, careful = false): Task[] | null {
    const def = WORK[s.kind], r = this.rng;
    if (!def || !(def.who & (1 << a.b.sp))) return null;
    const work: Task = { k: 'work', at: s, n: 0, started: false, lag: T(r.range(0.15, 0.7)), quit: !careful && r.chance(0.12) ? r.int(def.ticks) : Infinity };
    if (s.lvl > (SPEC[a.b.sp].climbs ?? 0)) return null;
    if (s.kind === 'high') {
      const p = a.b.y > 0.45 && dist(a.b.x, a.b.z, s.x, s.z) < 0.8 ? [] : this.around(w, a, s.x, s.z, 1.1, 1.7);
      return !p ? null : p instanceof Array ? [work] : [this.go(p.x, p.z), this.face(s.x, s.z, 20), { k: 'act', w: 2, started: false, n: 0 }, work];
    }
    const at = s.kind === 'wagon' ? w.props.wagon(w.tick) : s, rr = SPEC[a.b.sp].radius;
    if (!at) return null;
    const solid = s.kind === 'post' || s.kind === 'bell' || s.kind === 'trap' || s.kind === 'rope' || s.kind === 'wagon' || s.kind === 'latch';
    const p = this.around(w, a, at.x, at.z, solid ? rr + (s.kind === 'wagon' ? 1.1 : 0.2) : 0, Math.max(rr + 0.3, s.r - 0.15));
    return p ? [this.go(p.x, p.z, this.hurry(w, a, p), 0.15), this.face(at.x, at.z, 20), work] : null;
  }
  protected mouthfuls(): number { return 2 + this.rng.int(5); }
  protected hurry(_w: World, _a: Animal, _to: P2): boolean { return false; }
  /** It is a real animal's turn to lay an egg, to call the flock or to look out from a bale. */
  private errand(w: World, a: Animal): Task[] | null {
    const { sp, x, z, mouth } = a.b;
    for (const k of w.errands) {
      if (!(WORK[k]!.who & (1 << sp)) || (k === 'latch' && !mouth) || (k === 'porch' && mouth)) continue;
      let t: Task[] | null = null;
      if (k === 'herd') { if (w.animals.filter((o) => o !== a && o.b.sp === sp && o.caughtAt < 0 && dist(o.b.x, o.b.z, x, z) < 7).length >= FLOCK_NEED) t = [{ k: 'work', at: HERD_SPOT, n: 0, started: false, lag: T(this.rng.range(0.15, 0.7)), quit: Infinity }]; }
      // Of some things there is only one on the farm, and for those one has to come from further away.
      else for (const s of this.rng.shuffle(w.map.spots.filter((o) => o.kind === k && dist(o.x, o.z, x, z) < (k === 'latch' || k === 'wagon' ? 48 : 24))).slice(0, 4)) if ((t = this.labour(w, a, s))) break;
      if (t) { w.errands.splice(w.errands.indexOf(k), 1); return t; }
    }
    return null;
  }

  protected pickFood(w: World, a: Animal, avoid = -1, reach = 16): FoodSpot | null {
    const bit = 1 << a.b.sp;
    let best: FoodSpot | null = null, bs = Infinity;
    // Whoever is really hungry takes the nearest plate, full house or not.
    const starved = w.tick - a.ate > T(40);
    for (const f of w.foods()) {
      if (!(f.mask & bit) || f.id === avoid) continue;
      const d = dist(a.b.x, a.b.z, f.x, f.z);
      if (d >= reach * 2) continue;
      const full = starved || f.id > HEAP_ID ? 1 : this.crush(w, a.b.sp, f.x, f.z);
      let s = (d + 2) * this.rng.range(0.6, 1.4) * full + (f.id === this.lastSpot ? 9 : 0) + (full > NO_ROOM ? 12 : 0);
      if (s >= bs || (f.id > HEAP_ID && !w.seat(f.x, f.z, false))) continue;
      // Nobody likes to eat in a crowd.
      for (const o of w.animals) if (o !== a && o.caughtAt < 0 && dist(o.b.x, o.b.z, f.x, f.z) < f.r + 0.6) s += ELBOWS;
      if (s < bs) { bs = s; best = f; }
    }
    if (best) { this.lastSpot = best.id; if (best.id > HEAP_ID) w.seat(best.x, best.z); }
    return best;
  }

  protected graze(w: World, a: Animal, avoid = -1): Task[] {
    const f = this.pickFood(w, a, avoid);
    if (!f) return [];
    const solid = f.kind === 'trough';
    const p = this.around(w, a, f.x, f.z, solid ? 0.75 : 0.1, f.r - 0.3);
    if (!p) return [];
    // Nobody strolls to dinner in the rain, unless it has feathers.
    const out: Task[] = [this.go(p.x, p.z, this.hurry(w, a, p) || (w.wet && this.shuns(a.b.sp)))];
    if (solid || f.kind === 'tray' || this.rng.chance(0.4)) out.push(this.face(f.x, f.z));
    this.meal(out, a, this.mouthfuls());
    return out;
  }

  // ------------------------------------------------------------ what next?
  protected choose(w: World, a: Animal): void {
    const r = this.rng, sp = a.b.sp, q = this.q;
    if (w.errands.length && !a.owner) { const g = this.errand(w, a); if (g) { q.push(...g, { k: 'wait', n: T(r.range(0.5, 4)) }); return; } }
    let roll = r.next();
    const take = (p: number): boolean => { if (roll < p) return true; roll -= p; return false; };

    // Most animals notice their stomach before the neighbours do.
    if ((w.tick - a.ate) / (SPEC[sp].full ?? 1) > T(22) && r.chance(0.85)) { const g = this.graze(w, a, a.spot); if (g.length) { q.push(...g); return; } }
    if (w.wet && this.shuns(sp) && r.chance(0.85)) { const t = this.shelter(w, a, w.rain!.until); if (t) { q.push(...t); return; } }
    if (a.b.y > 0.1 && r.chance(0.55)) { q.push({ k: 'wait', n: T(r.range(3, 9)) }); return; }
    // A sheep that has lost its flock goes looking for it.
    if (sp === SHEEP && !a.owner && r.chance(0.6)) { const p = this.company(w, a); if (p) { q.push(this.go(p.x, p.z), { k: 'wait', n: T(r.range(2, 9)) }); return; } }
    // Home is where the others are. Now and then somebody moves.
    const home = this.home;
    if (home && !a.owner && dist(a.b.x, a.b.z, home.x, home.z) > home.r + 3 && r.chance(0.5)) { const p = this.around(w, a, home.x, home.z, 0, home.r * 0.7); if (p) { q.push(this.go(p.x, p.z)); return; } }
    if (home && !a.owner && sp !== SHEEP && r.chance(0.02)) { const other = w.map.zones.filter((z) => z !== home && z.who & (1 << sp)); if (other.length) this.home = roomiest(w.map, r, other, (z) => w.animals.reduce((k, o) => k + (o.mind?.home === z ? 1 : 0), 0), 1); }
    const habit = this.habit(w, a);
    if (habit) { q.push(...habit); return; }
    // Who knows what time of year it is has something to look forward to, and lies down more often for it.
    // But not with something between its teeth: that is on its way somewhere.
    const idle = this.cares && !a.b.mouth;
    if (idle && r.chance(this.lazy / this.energy)) { const t = this.season(w, a); if (t) { q.push(...t); return; } }
    if (take(0.34 * this.greed)) { q.push(...this.graze(w, a), { k: 'wait', n: T(r.chance(0.35) ? r.range(6, 14) : r.range(0.8, 5)) }); return; }
    if (take(0.27 / this.energy)) {
      if (idle && r.chance(SEASONAL)) { const t = this.season(w, a); if (t) { q.push(...t); return; } }
      const near = sp === CAT ? w.map.objects.filter((o) => o.kind === 'cushion' && dist(o.x, o.z, a.b.x, a.b.z) < 15) : w.map.rests.filter((p) => dist(p.x, p.z, a.b.x, a.b.z) < 9);
      if (near.length && r.chance(0.6)) { const c = r.pick(near), p = this.around(w, a, c.x, c.z, 0, sp === CAT ? 0.4 : 1.8); if (p) q.push(this.go(p.x, p.z)); }
      // Anywhere but in the door of the barn.
      else if (w.rules.habits && inDoor(w.map, a.b.x, a.b.z)) { const p = this.around(w, a, a.b.x, a.b.z, 2.5, 5); if (p) q.push(this.go(p.x, p.z)); }
      q.push({ k: 'wait', n: T(r.range(12, 32)) });
      return;
    }
    if (take(0.17 * (0.5 + this.loyal))) {
      const f = w.byId(this.friend);
      if (!f || f.caughtAt >= 0 || f.b.sp !== sp || f === a) this.friend = this.meet(w, a);
      const o = w.byId(this.friend);
      if (o) {
        const file = sp === DUCK || sp === GOOSE;
        if (file || r.chance(0.35)) q.push({ k: 'follow', id: o.id, n: T(r.range(5, 14)), gap: sp === DUCK ? 0.62 : sp === GOOSE ? 0.74 : SPEC[sp].radius * 2 + 0.5, side: file ? 0 : r.range(-0.6, 0.6) });
        else { const p = this.around(w, a, o.b.x, o.b.z, 0.7, 1.7); if (p) q.push(this.go(p.x, p.z), { k: 'wait', n: T(r.range(1, 5)) }); }
        if (r.chance(0.3)) q.push({ k: 'call' });
        return;
      }
    }
    if (take(0.16)) { q.push(...this.own(w, a)); return; }
    if (take(0.08 + this.odd * 0.07)) { q.push(...this.silly(w, a)); return; }
    // Stroll.
    const p = this.around(w, a, a.b.x, a.b.z, 2, 8);
    if (p) q.push(this.go(p.x, p.z));
    q.push({ k: 'wait', n: T(r.range(1, 7.5)) });
    if (r.chance(0.2)) q.push({ k: 'call' });
  }

  protected meet(w: World, a: Animal): number {
    const near = w.animals.filter((o) => o !== a && o.b.sp === a.b.sp && o.caughtAt < 0).sort((p, q) => dist(p.b.x, p.b.z, a.b.x, a.b.z) - dist(q.b.x, q.b.z, a.b.x, a.b.z));
    return near.length ? near[Math.min(near.length - 1, this.rng.int(3))].id : 0;
  }

  /** What everybody knows about their kind. Whoever wears the costume had better know it too. */
  private habit(w: World, a: Animal): Task[] | null {
    const r = this.rng, b = a.b, f = w.farmer && w.farmerOut && w.farmer.b.up < 1 ? w.farmer.b : null, df = f ? dist(f.x, f.z, b.x, b.z) : Infinity;
    switch (b.sp) {
      case GOOSE: // The yard is hers.
        if (f && df < 12 && !f.ride && r.chance(0.34)) { const p = this.around(w, a, f.x, f.z, 1.2, 2.2); if (p) return [this.go(p.x, p.z, r.chance(0.3), 0.3), this.face(f.x, f.z, 16), { k: 'act', w: 1, started: false, n: 0 }, ...(r.chance(0.5) ? [{ k: 'act', w: 1, started: false, n: 0 } as Task] : [{ k: 'call' } as Task]), { k: 'wait', n: T(r.range(0.5, 2.5)) }]; }
        return null;
      case SHEEP: {
        if (!r.chance(0.42)) return null;
        const o = w.byId(this.meet(w, a));
        if (!o) return null;
        const d = dist(o.b.x, o.b.z, b.x, b.z);
        if (d < 2.4) return r.chance(0.4) ? [{ k: 'follow', id: o.id, n: T(r.range(5, 16)), gap: 1 + r.next(), side: r.range(-0.9, 0.9) }] : null;
        const p = this.around(w, a, o.b.x, o.b.z, 0.9, 2);
        return p ? [this.go(p.x, p.z, d > 8 && r.chance(0.5)), ...(r.chance(0.3) ? [{ k: 'call' } as Task] : []), { k: 'wait', n: T(r.range(1, 5)) }] : null;
      }
      case DOG: {
        if (f && df < 30 && r.chance(0.3 + this.loyal * 0.4) && w.animals.filter((o) => o.mind?.heeling).length < 2) return [{ k: 'heel', n: T(r.range(7, 18)), gap: r.range(1.6, 2.8) }, { k: 'act', w: 2, started: false, n: 0 }, ...(r.chance(0.5) ? [{ k: 'call' } as Task] : [])];
        if (b.mouth || !r.chance(0.3)) return null;
        const s = w.map.spots.filter((p) => p.kind === 'stick' && dist(p.x, p.z, b.x, b.z) < 16);
        return s.length ? this.labour(w, a, r.pick(s)) : null;
      }
      case CAT: {
        if (b.y > 0.45 && r.chance(0.5)) return [{ k: 'wait', n: T(r.range(8, 26)) }];
        if (r.chance(0.12)) return this.perch(w, a);
        return null;
      }
      case BUFFALO: return r.chance(0.25) ? [{ k: 'act', w: 1, started: false, n: 0 }, { k: 'act', w: 1, started: false, n: 0 }, { k: 'wait', n: T(r.range(4, 14)) }] : null;
      default: return null;
    }
  }

  /** Species hobbies. */
  private own(w: World, a: Animal): Task[] {
    const r = this.rng, b = a.b;
    switch (b.sp) {
      case CHICKEN: return [{ k: 'act', w: 2, started: false, n: 0 }, { k: 'steer', yaw: b.yaw, n: 6, turn: 0 }, { k: 'act', w: 1, started: false, n: 0 }];
      case DUCK: case GOOSE: {
        const pond = pondAt(b.x); if (dist(b.x, b.z, pond.x, pond.z) > 17) return [{ k: 'act', w: 1, started: false, n: 0 }];
        const out: Task[] = [];
        for (let i = 1 + r.int(3); i > 0; i--) { const t = r.range(0, 6.28), k = r.range(0.2, 0.8); out.push(this.go(pond.x + Math.sin(t) * pond.rx * k, pond.z + Math.cos(t) * pond.rz * k)); if (r.chance(0.5)) out.push({ k: 'act', w: r.chance(0.5) ? 1 : 2, started: false, n: 0 }); }
        out.push({ k: 'wait', n: T(r.range(1, 5)) });
        return out;
      }
      case RABBIT: {
        const h = w.props.holes.filter((o) => dist(o.x, o.z, b.x, b.z) < 14);
        if (h.length && r.chance(0.4)) { const o = r.pick(h); return [this.go(o.x + Math.sin(o.yaw) * 0.75, o.z + Math.cos(o.yaw) * 0.75, r.chance(0.5)), this.face(o.x, o.z, 14), { k: 'act', w: 2, started: false, n: 0 }, { k: 'wait', n: T(r.range(1, 4)) }]; }
        return [{ k: 'act', w: 2, started: false, n: 0 }, { k: 'wait', n: T(r.range(0.5, 2)) }, ...(r.chance(0.4) ? [{ k: 'call' } as Task] : [])];
      }
      case SHEEP: case DOG: return [{ k: 'act', w: 2, started: false, n: 0 }];
      case PIG: case BUFFALO: {
        if (r.chance(0.6) && dist(b.x, b.z, MUD.x, MUD.z) < 20) { const p = this.around(w, a, MUD.x, MUD.z, 0.2, 1.8); if (p) return [this.go(p.x, p.z), { k: 'act', w: 2, started: false, n: 0 }, { k: 'wait', n: T(r.range(1, 6)) }, { k: 'act', w: 2, started: false, n: 0 }]; }
        return [{ k: 'act', w: r.chance(0.5) ? 1 : 2, started: false, n: 0 }];
      }
      default: {
        const p = this.perch(w, a);
        return p ? [...p, { k: 'wait', n: T(r.range(4, 12)) }] : [{ k: 'act', w: 2, started: false, n: 0 }];
      }
    }
  }

  /** The things you would swear only a human would do. */
  private silly(w: World, a: Animal): Task[] {
    const r = this.rng, b = a.b;
    switch (r.int(7)) {
      case 0: return [{ k: 'steer', yaw: b.yaw, n: T(r.range(2, 4)), turn: r.chance(0.5) ? 0.11 : -0.11 }, { k: 'wait', n: T(1.5) }];
      case 1: return [{ k: 'dash', yaw: b.yaw + r.range(-1, 1), n: T(r.range(0.6, 1.6)) }, { k: 'wait', n: T(r.range(1, 3)) }, { k: 'call' }];
      case 2: { const y = b.yaw; return [{ k: 'steer', yaw: y, n: T(1.2), turn: 0 }, { k: 'steer', yaw: y + Math.PI, n: T(1.4), turn: 0 }, { k: 'steer', yaw: y, n: T(1), turn: 0 }, { k: 'wait', n: T(2) }]; }
      case 3: return [{ k: 'call' }, { k: 'wait', n: T(1.2) }, { k: 'call' }, { k: 'wait', n: T(1.2) }, { k: 'call' }];
      case 4: return [{ k: 'act', w: 2, started: false, n: 0 }, { k: 'act', w: 1, started: false, n: 0 }, { k: 'act', w: 2, started: false, n: 0 }];
      case 5: { const h = w.map.objects.filter((o) => (o.kind === 'haystack' || o.kind === 'crates' || o.kind === 'hedge') && dist(o.x, o.z, b.x, b.z) < 12); if (!h.length) return []; const o = r.pick(h), p = this.around(w, a, o.x, o.z, 1.2, 2.6); return p ? [this.go(p.x, p.z), this.face(o.x, o.z), { k: 'wait', n: T(r.range(3, 7)) }] : []; }
      default: { const o = w.farmer ? w.farmer.b : null; return o && dist(o.x, o.z, b.x, b.z) < 9 ? [this.face(o.x, o.z), { k: 'wait', n: T(r.range(1.5, 4)) }] : [{ k: 'wait', n: T(3) }]; }
    }
  }

  // ------------------------------------------------------------ doing it
  /** True when the task is over. */
  private run(w: World, a: Animal, t: Task): boolean {
    const b = a.b, inp = this.inp;
    switch (t.k) {
      case 'wait': return --t.n <= 0 || (t.until !== undefined && w.tick >= t.until);
      case 'call': inp.call = true; return true;
      case 'act':
        if (!t.started) {
          if (b.act === Act.None || b.act === Act.Rest) { if (b.speed < 0.25) { if (t.w === 1) inp.act1 = true; else inp.act2 = true; } if (++t.n > 30) return true; if (b.act !== Act.Rest && b.speed < 0.25 && b.lock === 0) t.started = true; }
          else if (b.act === Act.Act1 || b.act === Act.Act2 || b.act === Act.Hop || b.act === Act.Burrow) t.started = true;
          else if (++t.n > 30) return true;
          return false;
        }
        return b.act === Act.None;
      case 'face': {
        const diff = wrap(yawTo(b.x, b.z, t.x, t.z) - b.yaw);
        if (Math.abs(diff) < 0.3 || --t.n <= 0) return true;
        this.steer(w, a, yawTo(b.x, b.z, t.x, t.z), false, false);
        return false;
      }
      case 'work': {
        if (b.work) t.started = true;
        else if (t.started || ++t.n > 24) return true;
        if (b.workT >= t.quit) return true;
        inp.use = true;
        const way = b.work ? hitch(WORK[t.at.kind]!, b.work, b.sp, b.workT) : 0;
        if (way && --t.lag < 0) { inp.pull = way; } else if (!way && t.lag < 0) t.lag = T(this.rng.range(0.15, 0.7));
        return false;
      }
      case 'heel': {
        const f = w.farmer?.b;
        t.end ??= w.tick + t.n;
        if (!f || w.tick >= t.end || f.up > 0) return true;
        const gx = f.x - Math.sin(f.yaw) * t.gap, gz = f.z - Math.cos(f.yaw) * t.gap, d = dist(b.x, b.z, f.x, f.z);
        if (d > 7) { this.q.unshift({ ...this.go(gx, gz, true, 1.5), until: Math.min(t.end, w.tick + T(1.2)) } as Task); return false; }
        if (d > t.gap + 0.4) this.steer(w, a, yawTo(b.x, b.z, gx, gz), d > t.gap + 1.4, true); else if (d < t.gap - 0.6) this.steer(w, a, yawTo(f.x, f.z, b.x, b.z), false, false);
        this.chatter();
        return false;
      }
      case 'dance': {
        const at = onBar(t.h, w.tick), bar = Math.floor((w.tick - t.h.t) / BAR);
        if (w.tick >= t.end) return true;
        if (bar !== t.bar) { t.bar = bar; t.lag = at < 0 || this.rng.chance(0.14) ? 99 : this.rng.int(BEAT >> 1); }
        if (at >= 0 && at >= t.lag && b.speed < 0.25) { t.lag = 99; if (this.rng.chance(0.82)) inp.act2 = true; else inp.call = true; }
        return false;
      }
      case 'steer': t.yaw += t.turn; this.steer(w, a, t.yaw, false, true); return --t.n <= 0;
      case 'dash': this.steer(w, a, t.yaw, true, true); return --t.n <= 0;
      case 'follow': {
        const o = w.byId(t.id);
        t.end ??= w.tick + t.n; t.sp ??= o?.b.sp;
        if (w.tick >= t.end || !o || o.caughtAt >= 0 || o === a) return true;
        // That is not who it was following. It takes a moment to sink in.
        if (o.b.sp !== t.sp) { t.sp = o.b.sp; t.end = Math.min(t.end, w.tick + T(this.rng.range(0.4, 1.5))); }
        const fx = Math.sin(o.b.yaw), fz = Math.cos(o.b.yaw);
        const gx = o.b.x - fx * t.gap - fz * t.side, gz = o.b.z - fz * t.gap + fx * t.side;
        const d = dist(b.x, b.z, gx, gz);
        if (d > 4) { this.q.unshift({ ...this.go(gx, gz, t.eager || d > 7, 1.5), until: t.end } as Task); return false; }
        if (d > (o.b.speed > 0.3 ? 0.12 : 0.34)) this.steer(w, a, yawTo(b.x, b.z, gx, gz), d > 1.5 || o.b.speed > SPEC[b.sp].walk * 1.3, false);
        this.chatter();
        return false;
      }
      case 'go': {
        if (t.path === undefined) {
          // For those who swim the map knows the water below a bridge, not the planks. Whoever stands on them has to get off at one end first.
          const nav = getNav(w.map, navClass(b.sp)), off = navClass(b.sp) === 'duck' && !b.swim ? bridgeEnd(b.x, b.z, t.x, t.z) : null;
          // From one bank to the other some of them take a bridge like everybody else.
          const walks = !off && navClass(b.sp) === 'duck' && !inWater(b.x, b.z) && !inWater(t.x, t.z) && eastBank(b.x, b.z) !== eastBank(t.x, t.z) && this.rng.chance(0.5) ? getNav(w.map, 'big').path(b.x, b.z, t.x, t.z) : null;
          t.path = walks ?? (off ? [off, ...(nav.path(off.x, off.z, t.x, t.z) ?? [])] : nav.path(b.x, b.z, t.x, t.z)); t.i = 0;
        }
        if (!t.path || !t.path.length || ++t.t > T(25) || (t.until !== undefined && w.tick >= t.until)) return true;
        // Five seconds on the same half metre: round and round the goal, or somebody is lying in front of it. It was not that important.
        if (w.rules.habits && t.t % T(5) === 1) { if (t.was && dist(t.was.x, t.was.z, b.x, b.z) < 0.6) { this.sidestep(w, a); return true; } t.was = { x: b.x, z: b.z }; }
        let p = t.path[t.i];
        const last = t.i === t.path.length - 1;
        const d = dist(b.x, b.z, p.x, p.z);
        // Brake for the goal so nobody overshoots: stopping distance from current speed.
        const brake = (b.speed * b.speed) / (2 * SPEC[b.sp].decel);
        if (d < (last ? Math.max(t.stop, brake) : 0.4)) { if (last) return true; p = t.path[++t.i]; }
        if (b.speed < 0.15 && b.act === Act.None && b.lock === 0) { if (++t.stuck > 24) return true; } else if (t.stuck > 0 && b.speed > 0.6) t.stuck = 0;
        this.steer(w, a, yawTo(b.x, b.z, p.x, p.z), t.run, true);
        this.chatter();
        return false;
      }
    }
  }

  /** Where the other sheep are, if there are not three of them around already. */
  private company(w: World, a: Animal): P2 | null {
    const d = (o: Animal): number => dist(o.b.x, o.b.z, a.b.x, a.b.z), pals = w.animals.filter((o) => o !== a && o.b.sp === SHEEP && o.caughtAt < 0).sort((m, n) => d(m) - d(n)), o = pals[FLOCK_NEED - 1];
    return o && d(o) > 6 ? this.around(w, a, o.b.x, o.b.z, 0.9, 3) : null;
  }

  /** How full it is over there. A flock of sheep fills a small corner by itself, and would fall apart if every sheep minded. */
  private crush(w: World, sp: number, x: number, z: number): number { const c = w.crush(x, z); return sp === SHEEP ? Math.min(1, c) : c; }

  /** A moment's thought and a few metres somewhere else first, or the next idea would begin with the same wagon in front of the same nose. */
  private sidestep(w: World, a: Animal): void {
    const then = this.q[1]?.k; if (then && then !== 'wait' && then !== 'go') return;
    const p = this.around(w, a, a.b.x, a.b.z, 2, 5); if (p) this.q.splice(1, 0, { k: 'wait', n: T(this.rng.range(0.5, 2.5)) }, this.go(p.x, p.z));
  }

  /** Animals talk while they walk, too. */
  private chatter(): void { if (this.rng.chance(0.0018)) this.inp.call = true; }

  protected steer(w: World, a: Animal, yaw: number, run: boolean, avoid: boolean): void {
    if (avoid) {
      // Step around whoever is in the way.
      const b = a.b, r = SPEC[b.sp].radius, sx = Math.sin(yaw), sz = Math.cos(yaw);
      let bend = 0;
      for (const o of w.animals) {
        if (o === a || o.caughtAt >= 0 || SPEC[o.b.sp].radius < r * 0.6) continue;
        const dx = o.b.x - b.x, dz = o.b.z - b.z, rr = r + SPEC[o.b.sp].radius + 0.35;
        if (dx * dx + dz * dz > (rr + 0.4) ** 2) continue;
        const f = dx * sx + dz * sz;
        if (f <= 0) continue;
        const side = dx * sz - dz * sx;
        if (Math.abs(side) < rr * 0.7) bend += side > 0 ? -0.7 : 0.7;
      }
      yaw += Math.max(-1.1, Math.min(1.1, bend));
    }
    this.inp.mx = Math.sin(yaw); this.inp.mz = Math.cos(yaw); this.inp.run = run;
  }

}
