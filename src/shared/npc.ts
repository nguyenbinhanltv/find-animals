// Animal minds. An NPC only ever produces the same inputs a player can press.
import { T } from './constants.ts';
import { NO_INPUT, type AnimalInput } from './body.ts';
import { BARN_DOOR, MUD, POND, type FoodSpot } from './map.ts';
import { getNav, navClass, type P2 } from './nav.ts';
import { dist, Rng, wrap, yawTo } from './math.ts';
import { Act, CHICKEN, DUCK, GOAT, PIG, SPEC } from './species.ts';
import type { Animal, World } from './world.ts';

export type Stimulus = 'bell' | 'spill' | 'grain' | 'scatter' | 'quit';

type Task =
  | { k: 'wait'; n: number }
  | { k: 'go'; x: number; z: number; run: boolean; stop: number; path?: P2[] | null; i: number; stuck: number; t: number; /** tick at which to give up */ until?: number }
  | { k: 'face'; x: number; z: number; n: number }
  | { k: 'act'; w: 1 | 2; started: boolean; n: number }
  | { k: 'call' }
  | { k: 'follow'; id: number; /** ticks, detours included */ n: number; gap: number; side: number; eager?: boolean; end?: number; sp?: number }
  | { k: 'dash'; yaw: number; n: number }
  | { k: 'steer'; yaw: number; n: number; turn: number };

/** One input object per mind: nothing is allocated in the hot loop. */
const blank = (): AnimalInput => ({ ...NO_INPUT });

export class Mind {
  protected q: Task[] = [];
  protected inp = blank();
  protected rng: Rng;
  private pending: { at: number; tasks: () => Task[]; weight: number } | null = null;
  /** Personality. */
  readonly energy: number; readonly greed: number; readonly loyal: number; readonly odd: number;
  friend = 0;
  private lastSpot = -1;

  constructor(seed: number) {
    this.rng = new Rng(seed);
    this.energy = this.rng.range(0.6, 1.4); this.greed = this.rng.range(0.6, 1.4);
    this.loyal = this.rng.next(); this.odd = this.rng.next();
  }

  think(w: World, a: Animal): AnimalInput {
    const inp = this.inp;
    inp.mx = inp.mz = 0; inp.run = inp.act1 = inp.act2 = inp.call = false; inp.morph = -1;
    if (this.pending && w.tick >= this.pending.at) { this.q = this.pending.tasks(); this.pending = null; }
    for (let guard = 0; guard < 4; guard++) {
      if (!this.q.length) this.choose(w, a);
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
    switch (what) {
      case 'bell': {
        if (d > 19 || !r.chance((a.b.act === Act.Rest ? 0.45 : 0.84) * (0.75 + this.greed * 0.25))) return;
        later(() => {
          const look: Task[] = [this.face(x, z, 14)];
          if (sp === DUCK) { const ahead = this.ahead(w, a, x, z); if (ahead) return [...look, { k: 'follow', id: ahead.id, n: T(r.range(4, 8)), gap: 0.62, side: 0 }]; }
          if (sp === GOAT && r.chance(0.55)) { const p = this.perch(w, a); if (p) return [...look, ...p, { k: 'wait', n: T(r.range(4, 9)) }]; }
          const q = this.around(w, a, x, z, 1.6, 4.5);
          return q ? [...look, this.go(q.x, q.z, sp === CHICKEN ? r.chance(0.7) : r.chance(0.35))] : look;
        });
        return;
      }
      case 'spill':
        if (d > 12 || !r.chance(0.8 * Math.min(1.1, this.greed + 0.25)) || (a.b.act === Act.Rest && r.chance(0.5)) || (sp === GOAT && a.b.y > 0.1 && r.chance(0.6))) return;
        later(() => this.feast(w, a, x, z, sp === DUCK), 0.4, 2, 2);
        return;
      case 'grain': {
        if (d > 9) return;
        const keen = [0.88, 0.72, 0.68, 0.42][sp] * (a.b.act === Act.Rest ? 0.5 : 1);
        if (r.chance(keen)) later(() => this.feast(w, a, x, z, false), 0.4, 1.7, 2);
        else if (r.chance(0.6)) later(() => [this.face(x, z, 16), { k: 'wait', n: T(r.range(1, 3)) }], 0.4, 1.5);
        return;
      }
      case 'scatter': {
        const away = yawTo(x, z, a.b.x, a.b.z) + r.range(-0.6, 0.6);
        // Some just look up, and nobody is quicker than a person could be.
        if (r.chance(a.b.act === Act.Rest ? 0.35 : 0.14)) later(() => [this.face(x, z, 16), { k: 'wait', n: T(r.range(0.8, 2.5)) }], 0.3, 1.3, 5);
        else later(() => [{ k: 'dash', yaw: away, n: T(r.range(0.9, 2)) }, { k: 'wait', n: T(r.range(0.6, 2.2)) }], 0.1, 0.95, 5);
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

  /** Entourage card: tag along with somebody for a while. */
  tail(id: number, ticks: number, slot: number): void {
    this.pending = null;
    this.q = [{ k: 'follow', id, n: ticks, gap: 0.55 + slot * 0.12, side: (slot - 1) * 0.55, eager: true }, { k: 'wait', n: T(1) }];
  }
  interrupt(): void { this.q = [{ k: 'wait', n: T(this.rng.range(0.5, 1.5)) }]; this.pending = null; }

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
      if (o === a || o.b.sp !== DUCK || o.caughtAt >= 0) continue;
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
    const spots = w.map.objects.filter((o) => o.kind === 'bale' && dist(o.x, o.z, a.b.x, a.b.z) < 13 && !w.animals.some((n) => n.b.y > 0.1 && dist(n.b.x, n.b.z, o.x, o.z) < 1));
    if (!spots.length) return null;
    const o = this.rng.pick(spots), p = this.around(w, a, o.x, o.z, 1.15, 1.6);
    return p ? [this.go(p.x, p.z), this.face(o.x, o.z, 20), { k: 'act', w: 2, started: false, n: 0 }] : null;
  }

  protected pickFood(w: World, a: Animal, avoid = -1, reach = 16): FoodSpot | null {
    const bit = 1 << a.b.sp;
    let best: FoodSpot | null = null, bs = Infinity;
    for (const f of w.foods()) {
      if (!(f.mask & bit) || f.id === avoid) continue;
      const d = dist(a.b.x, a.b.z, f.x, f.z);
      const s = d * this.rng.range(0.6, 1.4) + (f.id === this.lastSpot ? 9 : 0);
      if (d < reach * 2 && s < bs) { bs = s; best = f; }
    }
    if (best) this.lastSpot = best.id;
    return best;
  }

  protected graze(w: World, a: Animal, avoid = -1): Task[] {
    const f = this.pickFood(w, a, avoid);
    if (!f) return [];
    const solid = f.kind === 'trough';
    const p = this.around(w, a, f.x, f.z, solid ? 0.75 : 0.1, f.r - 0.3);
    if (!p) return [];
    const out: Task[] = [this.go(p.x, p.z)];
    if (solid || f.kind === 'tray' || this.rng.chance(0.4)) out.push(this.face(f.x, f.z));
    this.meal(out, a, 2 + this.rng.int(5));
    return out;
  }

  // ------------------------------------------------------------ what next?
  protected choose(w: World, a: Animal): void {
    const r = this.rng, sp = a.b.sp, q = this.q;
    let roll = r.next();
    const take = (p: number): boolean => { if (roll < p) return true; roll -= p; return false; };

    // Most animals notice their stomach before the neighbours do.
    if (w.tick - a.ate > T(22) && r.chance(0.85)) { const g = this.graze(w, a, a.spot); if (g.length) { q.push(...g); return; } }
    if (a.b.y > 0.1 && r.chance(0.55)) { q.push({ k: 'wait', n: T(r.range(3, 9)) }); return; }
    if (take(0.34 * this.greed)) { q.push(...this.graze(w, a), { k: 'wait', n: T(r.chance(0.35) ? r.range(6, 14) : r.range(0.8, 5)) }); return; }
    if (take(0.27 / this.energy)) {
      const near = w.map.rests.filter((p) => dist(p.x, p.z, a.b.x, a.b.z) < 9);
      if (near.length && r.chance(0.6)) { const c = r.pick(near), p = this.around(w, a, c.x, c.z, 0, 1.8); if (p) q.push(this.go(p.x, p.z)); }
      q.push({ k: 'wait', n: T(r.range(12, 32)) });
      return;
    }
    if (take(0.17 * (0.5 + this.loyal))) {
      const f = w.byId(this.friend);
      if (!f || f.caughtAt >= 0 || f.b.sp !== sp || f === a) this.friend = this.meet(w, a);
      const o = w.byId(this.friend);
      if (o) {
        if (sp === DUCK || r.chance(0.35)) q.push({ k: 'follow', id: o.id, n: T(r.range(5, 14)), gap: sp === DUCK ? 0.62 : SPEC[sp].radius * 2 + 0.5, side: sp === DUCK ? 0 : r.range(-0.6, 0.6) });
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

  private meet(w: World, a: Animal): number {
    const near = w.animals.filter((o) => o !== a && o.b.sp === a.b.sp && o.caughtAt < 0).sort((p, q) => dist(p.b.x, p.b.z, a.b.x, a.b.z) - dist(q.b.x, q.b.z, a.b.x, a.b.z));
    return near.length ? near[Math.min(near.length - 1, this.rng.int(3))].id : 0;
  }

  /** Species hobbies. */
  private own(w: World, a: Animal): Task[] {
    const r = this.rng, b = a.b;
    switch (b.sp) {
      case CHICKEN: return [{ k: 'act', w: 2, started: false, n: 0 }, { k: 'steer', yaw: b.yaw, n: 6, turn: 0 }, { k: 'act', w: 1, started: false, n: 0 }];
      case DUCK: {
        if (dist(b.x, b.z, POND.x, POND.z) > 17) return [{ k: 'act', w: 1, started: false, n: 0 }];
        const out: Task[] = [];
        for (let i = 1 + r.int(3); i > 0; i--) { const t = r.range(0, 6.28), k = r.range(0.2, 0.8); out.push(this.go(POND.x + Math.sin(t) * POND.rx * k, POND.z + Math.cos(t) * POND.rz * k)); if (r.chance(0.5)) out.push({ k: 'act', w: r.chance(0.5) ? 1 : 2, started: false, n: 0 }); }
        out.push({ k: 'wait', n: T(r.range(1, 5)) });
        return out;
      }
      case PIG: {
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
      case 'wait': return --t.n <= 0;
      case 'call': inp.call = true; return true;
      case 'act':
        if (!t.started) {
          if (b.act === Act.None || b.act === Act.Rest) { if (b.speed < 0.25) { if (t.w === 1) inp.act1 = true; else inp.act2 = true; } if (++t.n > 30) return true; if (b.act !== Act.Rest && b.speed < 0.25 && b.lock === 0) t.started = true; }
          else if (b.act === Act.Act1 || b.act === Act.Act2 || b.act === Act.Hop) t.started = true;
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
        if (t.path === undefined) { t.path = getNav(w.map, navClass(b.sp)).path(b.x, b.z, t.x, t.z); t.i = 0; }
        if (!t.path || !t.path.length || ++t.t > T(25) || (t.until !== undefined && w.tick >= t.until)) return true;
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

  /** Animals talk while they walk, too. */
  private chatter(): void { if (this.rng.chance(0.0018)) this.inp.call = true; }

  protected steer(w: World, a: Animal, yaw: number, run: boolean, avoid: boolean): void {
    if (avoid) {
      // Step around whoever is in the way.
      const b = a.b, r = SPEC[b.sp].radius, sx = Math.sin(yaw), sz = Math.cos(yaw);
      let bend = 0;
      for (const o of w.animals) {
        if (o === a || o.caughtAt >= 0) continue;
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
