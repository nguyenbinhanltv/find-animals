// Practice partners. The bot farmer receives exactly what a real farmer's client receives
// (a snapshot, audible events, its own HUD state) and nothing else.
import { CART_EVERY, CART_FIRST, EYE, FOCUS_RANGE, FOCUS_TICKS, GRAIN_RANGE, HUNGER_WARN, T } from './constants.ts';
import { moveDir, type AnimalInput } from './body.ts';
import { DRY, foxPose, onBar, SPRAY, WET, type Hap, type HapKind } from './happenings.ts';
import { CHORE_WHO, HERD_SPOT, nextAt, WORK, type Job } from './chores.ts';
import { clearLine, NO_SOLIDS, type Cloud } from './collide.ts';
import { BARN_DOOR, type Collider, type FarmMap, type Spot } from './map.ts';
import { clamp, dist, Rng, wrap, yawTo, type Seed } from './math.ts';
import { getNav, type P2 } from './nav.ts';
import { Mind, type Stimulus, type Task } from './npc.ts';
import { Props } from './props.ts';
import { B, type InputMsg, type MeMsg, type Snapshot, type SnapAnimal, type WorldEvent } from './protocol.ts';
import { aimDir, rayAnimal } from './sight.ts';
import { Act, ALL_SPECIES, CAT, CHICKEN, DOG, DUCK, eatActId, isWork, RABBIT, SHEEP, SPEC, type Species } from './species.ts';
import type { Animal, World } from './world.ts';

// ---------------------------------------------------------------- hider
export type HiderStyle = 'perform' | 'still';
/** What somebody with a list goes along with. A dark yard or a crowd around a heap of grain is rather an opportunity. */
const OBEYS: Record<HapKind, number> = { three: 0.9, roll: 0.85, dark: 0.3, ufo: 0.55, fox: 0.7, radio: 0.5, gust: 0.7, sprinkler: 0.75, burnt: 0.97, heap: 0.45, snow: 0 };

/** A friend pretending to be an animal: NPC habits plus nerves, hunger and bad ideas. */
export class HiderMind extends Mind {
  private nextMorph: number;
  private scare = 0;
  /** What it has to be for the next job. */
  private want: Species | -1 = -1;
  /** Filled by the room: spend the card, optionally at a point. */
  useCard: (x?: number, z?: number) => boolean = () => false;
  constructor(seed: Seed, readonly style: HiderStyle = 'perform') {
    super(seed);
    this.nextMorph = T(this.rng.range(50, 120));
  }

  /** Somebody with a list does not run after every cart. */
  override notice(w: World, a: Animal, what: Stimulus, x: number, z: number, d: number): void {
    if (w.hunting && (what === 'bell' || what === 'spill' || what === 'grain') && (a.b.work || this.rng.chance(0.65))) return;
    super.notice(w, a, what, x, z, d);
  }

  /** Friends do what the others do, most of the time, and when they see it in time. */
  override happen(w: World, a: Animal, h: Hap): void { if (this.style === 'perform' && this.rng.chance(OBEYS[h.k] * (a.b.work ? 0.75 : 1))) super.happen(w, a, h); }

  override think(w: World, a: Animal): AnimalInput {
    if (this.style === 'still') { const i = this.inp; i.mx = i.mz = 0; i.run = i.act1 = i.act2 = i.call = i.use = false; i.morph = -1; return i; }
    const inp = super.think(w, a);
    const f = w.farmer;
    if (!w.hunting || !f) return inp;
    const b = a.b, d = dist(f.b.x, f.b.z, b.x, b.z);
    const line = d < 24 && clearLine(w.map, NO_SOLIDS, w.clouds, 2.1, f.b.x, EYE, f.b.z, b.x, b.y + 0.4, b.z);
    const off = Math.abs(wrap(yawTo(f.b.x, f.b.z, b.x, b.z) - f.b.yaw));
    const pinned = line && f.b.aim && d < 11 && off < 0.12;
    this.scare = pinned ? this.scare + 1 : Math.max(0, this.scare - 2);

    const p = a.owner!;
    if (!p.cardUsed && w.tick % 10 === 0) {
      if (p.card === 'hayfever' && this.scare > 3 && this.rng.chance(0.5)) this.useCard();
      else if (p.card === 'entourage' && line && d < 13 && this.rng.chance(0.06)) this.useCard();
      else if (p.card === 'echo' && d < 16 && this.rng.chance(0.03)) { const t = this.rng.range(0, 6.28); this.useCard(b.x + Math.sin(t) * 8, b.z + Math.cos(t) * 8); }
    }
    // Losing one's nerve under the lens: bolt for the far side of something.
    if (this.scare === 6 && this.rng.chance(0.45)) this.q = [{ k: 'dash', yaw: f.b.yaw + (this.rng.chance(0.5) ? 1.3 : -1.3), n: T(this.rng.range(0.7, 1.5)) }, { k: 'wait', n: T(0.6) }];

    if ((--this.nextMorph <= 0 || (this.want >= 0 && this.want !== b.sp)) && b.morphCd === 0 && !b.work && w.bow?.id !== a.id && (!line || off > 1.1)) {
      const to = (this.want >= 0 && this.want !== b.sp ? this.want : this.rng.pick(ALL_SPECIES.filter((s) => s !== b.sp))) as Species;
      if (w.canMorph(a, to)) { inp.morph = to; inp.mx = inp.mz = 0; this.nextMorph = T(this.rng.range(60, 120)); this.want = -1; this.q = []; }
      else { this.nextMorph = T(2); if (this.q.length === 0 || w.tick % 40 === 0) { const p = this.around(w, a, b.x, b.z, 2, 5); if (p) this.q = [this.go(p.x, p.z)]; } }
    }
    return inp;
  }

  protected override choose(w: World, a: Animal): void {
    // Mud dries, a flock scatters and a key wants to be somewhere: what has been begun is brought to its end.
    const begun = a.owner!.jobs.find((j) => !j.done && j.at.length < j.all.length && (j.k === 'mud' || j.k === 'flock' || j.k === 'key'));
    if (begun) { const t = this.chore(w, a, begun); if (t) { this.q.push(...t); return; } }
    if (w.hungerOn && (w.tick - a.ate) / (SPEC[a.b.sp].full ?? 1) > HUNGER_WARN - T(6)) { const g = this.graze(w, a, a.spot); if (g.length) { this.q.push(...g); return; } }
    // Overthinking it.
    if (this.rng.chance(0.06)) { this.q.push({ k: 'wait', n: T(this.rng.range(4, 9)) }); return; }
    if (w.hunting && this.rng.chance(0.8)) { const t = this.chore(w, a); if (t) { this.q.push(...t, { k: 'wait', n: T(this.rng.range(0.4, 2.5)) }); return; } }
    super.choose(w, a);
    // An animal may doze for half a minute. Somebody with a list only pretends to.
    if (w.hunting && a.owner!.jobs.some((j) => !j.done)) for (const t of this.q) if (t.k === 'wait') t.n = Math.min(t.n, T(5)); else if (t.k === 'follow' || t.k === 'heel') t.n = Math.min(t.n, T(5));
  }

  protected override mouthfuls(): number { return 1 + this.rng.int(2); }
  /** There is a lot to do. Only somebody under the Farmer's nose takes their time. */
  protected override hurry(w: World, a: Animal, to: P2): boolean {
    const f = w.farmer?.b, far = dist(a.b.x, a.b.z, to.x, to.z);
    return far > 5 && this.rng.chance(!f || dist(f.x, f.z, a.b.x, a.b.z) > 17 ? 0.85 : 0.3);
  }
  /** The next thing on the list, or a reason to get changed. */
  private chore(w: World, a: Animal, only?: Job): Task[] | null {
    const jobs = only ? [only] : a.owner!.jobs.filter((j) => !j.done), me = 1 << a.b.sp, r = this.rng;
    const mine = jobs.filter((j) => CHORE_WHO[j.k] & me);
    if (!mine.length || (mine.every((j) => j.k === 'bells') && jobs.length > mine.length)) {
      const j = jobs.find((q) => q.k !== 'bells');
      if (j && this.want < 0) this.want = r.pick(ALL_SPECIES.filter((s) => CHORE_WHO[j.k] & (1 << s)));
      return null;
    }
    const where = (j: Job): Spot[] => nextAt(j).map((id) => (id === HERD_SPOT.id ? { ...HERD_SPOT, x: a.b.x, z: a.b.z } : w.map.spots.find((s) => s.id === id)!)).filter(Boolean);
    let best: { j: Job; s: Spot } | null = null, bd = Infinity;
    for (const j of mine) for (const s of where(j)) { const d = dist(s.x, s.z, a.b.x, a.b.z) * r.range(0.7, 1.3) + (j.k === 'bells' ? 25 : 0); if (d < bd) { bd = d; best = { j, s }; } }
    if (!best) return null;
    const { j, s } = best;
    if (j.k === 'bells' && !w.bellReady(a.owner!.pid)) { const p = dist(s.x, s.z, a.b.x, a.b.z) > 2 ? this.around(w, a, s.x, s.z, 0.9, 1.3) : null; return p ? [this.go(p.x, p.z, r.chance(0.4))] : [{ k: 'wait', n: T(r.range(1, 2)) }]; }
    if (s.kind === 'herd') {
      const o = w.byId(this.meet(w, a));
      if (!o || a.b.sp !== SHEEP) return null;
      const p = dist(o.b.x, o.b.z, a.b.x, a.b.z) > 3 ? this.around(w, a, o.b.x, o.b.z, 1, 2.4) : null;
      return [...(p ? [this.go(p.x, p.z)] : []), { k: 'work', at: HERD_SPOT, n: 0, started: false, lag: 6, quit: Infinity }];
    }
    if (WORK[s.kind]) return this.labour(w, a, s, true);
    // The rest is a matter of getting there; in the mud there is something to do as well.
    const p = this.around(w, a, s.x, s.z, 0, s.r * 0.7);
    return p ? [this.go(p.x, p.z, this.hurry(w, a, p)), ...(s.kind === 'wallow' ? [{ k: 'act', w: 2, started: false, n: 0 } as Task] : [])] : null;
  }
}

// ---------------------------------------------------------------- farmer
/** Does this one do what is done? Above zero = no. Nothing = cannot tell yet. */
function verdict(h: Hap, a: SnapAnimal, t: number): number {
  const c = t - h.t, left = h.until - t, me = 1 << a.sp;
  switch (h.k) {
    case 'roll': return a.sp === h.v && left < T(3) ? (dist(a.x, a.z, h.x, h.z) > 7 ? 7 : -5) : 0;
    case 'radio': return a.act === Act.Act2 && a.actT < 4 && c > 0 ? (onBar(h, t) < 0 || onBar(h, t) > 14 ? 5 : -4) : 0;
    case 'gust': return c > T(6) && left > T(2) && a.speed < 0.1 ? (Math.abs(wrap(a.yaw - h.v)) > 0.8 ? 6 : -4) : 0;
    case 'sprinkler': {
      if (c < T(5) || left < T(2)) return 0;
      let d = Infinity; for (let i = 0; i < h.path.length; i += 2) d = Math.min(d, dist(a.x, a.z, h.path[i], h.path[i + 1]));
      return DRY & me ? (d < SPRAY - 0.5 ? 7 : 0) : WET & me && d < 11 ? (d > SPRAY + 1 ? 4 : -4) : 0;
    }
    case 'heap': return c > T(7) && left > T(3) && a.sp !== CAT && dist(a.x, a.z, h.x, h.z) < 20 ? (dist(a.x, a.z, h.x, h.z) > 5 ? 4 : -4) : 0;
    case 'fox': { const f = foxPose(h, t), d = f ? dist(f.x, f.z, a.x, a.z) : 99; return f && d < 3.5 && (a.sp === CHICKEN || a.sp === DUCK || a.sp === RABBIT) ? (a.speed < 0.4 ? 6 : -4) : 0; }
    case 'dark': return c > T(9) && left > T(2) && a.sp !== CAT && a.sp !== DOG ? (a.speed > 0.3 || isWork(a.act) ? 5 : -3) : 0;
    default: return 0;
  }
}
export type FarmerStyle = 'observe' | 'spray';
export interface FarmerAct { msg: InputMsg; card: boolean; grain: P2 | null }

interface Memory { sp: Species; x: number; z: number; seen: number; still: number; runs: number; act: number; sus: number; fed: number }
interface Rumor { kind: 'morph' | 'growl' | 'spill' | 'grain' | 'quit' | 'bow'; x: number; z: number; tick: number; b: Species; done: boolean }

export class BotFarmer {
  private readonly rng: Rng;
  private readonly mem = new Map<number, Memory>();
  private rumors: Rumor[] = [];
  private clouds: Cloud[] = [];
  private seq = 0;
  private yaw = Math.PI; private pitch = -0.1;
  private target = 0; private targetAt = 0;
  /** Where and as what the target was last seen. Behind a haystack this is all there is. */
  private last = { x: 0, z: 0, sp: 0 as Species, seen: 0 };
  private path: P2[] = []; private pi = 0; private goalAt = 0;
  private calm = 0;
  private look = 0; private lookAt = 0;
  private start = -1;
  private readonly visible: SnapAnimal[] = [];
  /** What it knows about wagons, posts and holes, from the same messages a person's screen gets. */
  private props: Props | null = null;
  private seenZones: number[] = [];
  private readonly nerve: number;
  /** What is going on, and who has already been judged by it. */
  private hap: Hap | null = null; private readonly judged = new Set<number>();

  constructor(seed: Seed, readonly style: FarmerStyle = 'observe', /** ticks of hunt, to judge the clock */ private readonly total = T(135), /** frames for mistakes */ private film = 99) {
    this.rng = new Rng(seed);
    this.nerve = this.rng.range(0.85, 1.2);
  }

  think(map: FarmMap, epoch: number, s: Snapshot, evs: readonly WorldEvent[], me: MeMsg): FarmerAct {
    const t = s.tick, self = s.selfFarmer;
    const msg: InputMsg = { t: 'i', s: ++this.seq, b: 0, m: 0, y: this.yaw, p: this.pitch, v: t, k: -1 };
    const out: FarmerAct = { msg, card: false, grain: null };
    if (!self) return out;
    if (this.start < 0) { this.start = t; this.yaw = self.yaw; }
    this.props ??= new Props(map);
    this.listen(evs, t, self.x, self.z);
    const solids = this.props.solids(t, epoch);
    if (t % 4 === 0) this.observe(map, s, t, self.x, self.z, solids);

    const jam = t < me.jamUntil;
    const late = clamp((t - this.start) / this.total, 0, 1);
    if (!this.target && !jam && t % 5 === 0) this.decide(t, self.x, self.z, late);
    // Not sure enough for a frame, but sure enough for a ribbon.
    if (me.card === 'bow' && !me.cardUsed && !this.target && t % 10 === 0) {
      const a = this.visible.find((v) => (this.mem.get(v.id)?.sus ?? 0) > 9 && dist(v.x, v.z, self.x, self.z) < 9);
      if (a) { const y = yawTo(self.x, self.z, a.x, a.z); if (Math.abs(wrap(y - this.yaw)) < 0.12) out.card = true; else { this.yaw = wrap(this.yaw + clamp(wrap(y - this.yaw), -0.3, 0.3)); msg.y = this.yaw; } }
    }
    const live = this.target ? s.animals.find((a) => a.id === this.target && a.act !== Act.Caught) : undefined;
    const seen = !!live && Math.abs(wrap(yawTo(self.x, self.z, live.x, live.z) - this.yaw)) < 0.95
      && clearLine(map, solids, this.clouds, 2.1, self.x, EYE, self.z, live.x, live.y + SPEC[live.sp].hit[1][1], live.z);
    // Came out from behind the hay as something else: as far as anyone can tell, that is another animal.
    const other = seen && live.sp !== this.last.sp && t - this.last.seen > T(0.5);
    if (seen && !other) this.last = { x: live.x, z: live.z, sp: live.sp, seen: t };
    const lost = !seen && (t - this.last.seen > T(4) || dist(self.x, self.z, this.last.x, this.last.z) < 1.4);
    if (this.target && (!live || other || lost || t - this.targetAt > T(7) || jam)) { const m = this.mem.get(this.target); if (m) m.sus *= 0.55; this.target = 0; }
    const prey = this.target ? (seen ? live! : null) : null, trail = this.target && !prey ? this.last : null;

    let wantYaw = this.yaw, wantPitch = -0.12, turn = 2.4;
    let goal: P2 | null = null;
    if (prey && this.target) {
      const d = dist(self.x, self.z, prey.x, prey.z), h = SPEC[prey.sp].hit[1];
      wantYaw = yawTo(self.x, self.z, prey.x, prey.z); wantPitch = Math.atan2(prey.y + h[1] * prey.size - EYE, d); turn = 3.2;
      const off = Math.abs(wrap(wantYaw - this.yaw));
      if (d < FOCUS_RANGE - 1.2) {
        if (off < 0.3) msg.b |= B.aim;
        if (d > 7) goal = prey;
        if (s.focusId === prey.id && s.focusT >= FOCUS_TICKS) msg.b |= B.shoot;
      } else goal = prey;
    } else if (trail) {
      const d = dist(self.x, self.z, trail.x, trail.z);
      wantYaw = yawTo(self.x, self.z, trail.x, trail.z); turn = 3.2; goal = trail;
      if (d > 4) msg.b |= B.run;
    } else {
      // Patrol: amble between places, sweep the eyes.
      if (this.pi >= this.path.length || t - this.goalAt > T(14)) this.patrol(map, self.x, self.z, t);
      if (t > this.calm) goal = this.path[this.pi] ?? null;
      if (t > this.lookAt) { this.lookAt = t + T(this.rng.range(1.2, 3)); this.look = this.rng.range(-0.9, 0.9); }
      const best = this.visible.length && this.rng.chance(0.5) ? this.visible[0] : null;
      wantYaw = goal ? yawTo(self.x, self.z, goal.x, goal.z) + this.look : best ? yawTo(self.x, self.z, best.x, best.z) : this.yaw + this.look * 0.2;
      const crowd = this.visible.filter((a) => dist(a.x, a.z, self.x, self.z) < 10);
      if (this.style === 'observe') {
        if (t >= me.grainAt && crowd.length >= 3 && this.rng.chance(0.05)) {
          const c = this.rng.pick(crowd), d = dist(self.x, self.z, c.x, c.z), k = Math.min(1, (GRAIN_RANGE - 0.5) / (d || 1));
          out.grain = { x: self.x + (c.x - self.x) * k, z: self.z + (c.z - self.z) * k };
          this.calm = t + T(4); this.look = 0;
        }
        if (me.card === 'quitting' && !me.cardUsed && crowd.length >= 4 && late > 0.2 && this.rng.chance(0.03)) { out.card = true; this.calm = t + T(3); }
      }
    }
    if (me.card === 'quickfix' && !me.cardUsed && jam && me.jamUntil - t > T(5) && this.rng.chance(0.08)) out.card = true;

    // A hand, not a servo.
    const wob = Math.sin(t * 0.37) * 0.008;
    const dy = wrap(wantYaw - this.yaw), lim = turn * 0.05;
    this.yaw = wrap(this.yaw + clamp(dy * 0.45, -lim, lim) + wob);
    this.pitch = clamp(this.pitch + clamp((wantPitch - this.pitch) * 0.4, -0.12, 0.12), -1.2, 0.6);
    msg.y = this.yaw; msg.p = this.pitch;

    if (goal) {
      let p: P2 = goal;
      const hunt = prey ?? trail;
      if (hunt) {
        if (!this.path.length || this.pi >= this.path.length || t % 20 === 0) { this.path = getNav(map, 'farmer').path(self.x, self.z, hunt.x, hunt.z) ?? []; this.pi = 0; }
        p = this.path[this.pi] ?? goal;
      }
      if (dist(self.x, self.z, p.x, p.z) < 0.6) { this.pi++; if (!hunt && this.pi >= this.path.length) this.calm = t + T(this.visible.length > 2 ? this.rng.range(2.5, 7) : this.rng.range(0.6, 2)); }
      const y = yawTo(self.x, self.z, p.x, p.z), m = moveDir(1, 0, y);
      msg.b |= B.move; msg.m = Math.atan2(m.mx, m.mz);
      if (!hunt && dist(self.x, self.z, this.path.at(-1)?.x ?? 0, this.path.at(-1)?.z ?? 0) > 12) msg.b |= B.run;
    }
    return out;
  }

  private patrol(map: FarmMap, x: number, z: number, t: number): void {
    // Where it has not been for a while, and not at the other end of the world.
    const far = map.zones.map((o, i) => ({ o, i, d: dist(o.x, o.z, x, z) })).filter((q) => q.d > 5 && !this.seenZones.includes(q.i)).sort((a, b) => a.d - b.d).slice(0, 4);
    const c = far.length ? this.rng.pick(far) : { o: this.rng.pick(map.zones), i: -1 }, o = c.o;
    this.seenZones.push(c.i); if (this.seenZones.length > map.zones.length * 0.6) this.seenZones.shift();
    this.path = getNav(map, 'farmer').path(x, z, o.x + this.rng.range(-2, 2), o.z + this.rng.range(-2, 2)) ?? []; this.pi = 0; this.goalAt = t;
  }

  private listen(evs: readonly WorldEvent[], t: number, _x: number, _z: number): void {
    for (const e of evs) {
      if (e.e === 'morph') this.rumors.push({ kind: 'morph', x: e.x, z: e.z, tick: t, b: e.b, done: false });
      else if (e.e === 'growl' || e.e === 'spill' || e.e === 'grain' || e.e === 'quit') this.rumors.push({ kind: e.e, x: e.x, z: e.z, tick: t, b: 0, done: false });
      else if (e.e === 'trace') this.props!.apply(e);
      // It has come off, so its wearer is somebody else now. There are not many ways to do that.
      else if (e.e === 'bow' && !e.id && e.until === 0 && (e.x || e.z)) this.rumors.push({ kind: 'bow', x: e.x, z: e.z, tick: t, b: 0, done: false });
      else if (e.e === 'hap') { this.hap = e.h; this.judged.clear(); }
      else if (e.e === 'upshot' && e.k === 'three') for (const id of e.ids) { const m = this.mem.get(id); if (m) m.sus += this.rng.range(5, 11); }
      else if (e.e === 'dust') this.clouds.push({ x: e.x, z: e.z, until: e.until });
      else if (e.e === 'shot' && !e.ok) { this.film--; const m = this.mem.get(e.id); if (m) m.sus = -60; }
    }
    this.rumors = this.rumors.filter((r) => t - r.tick < T(7));
    this.clouds = this.clouds.filter((c) => t < c.until);
  }

  /** 5 Hz: judge only what is in view and unobstructed. */
  private observe(map: FarmMap, s: Snapshot, t: number, x: number, z: number, solids: readonly Collider[]): void {
    const vis = this.visible; vis.length = 0;
    const h = this.hap && t <= this.hap.until ? this.hap : null, dark = h?.k === 'dark';
    const stirred = !!h || this.rumors.some((r) => r.kind !== 'growl' && r.kind !== 'morph' && t - r.tick < T(5));
    for (const a of s.animals) {
      if (a.act === Act.Caught) continue;
      const d = dist(x, z, a.x, a.z);
      if (d > (dark ? 13 : 24) || Math.abs(wrap(yawTo(x, z, a.x, a.z) - this.yaw)) > (dark ? 0.35 : 0.85)) continue;
      if (!clearLine(map, solids, this.clouds, 2.1, x, EYE, z, a.x, a.y + 0.45, a.z)) continue;
      vis.push(a);
      let m = this.mem.get(a.id);
      if (!m) this.mem.set(a.id, (m = { sp: a.sp, x: a.x, z: a.z, seen: t, still: 0, runs: 0, act: 0, sus: this.rng.range(0, 6), fed: t }));
      const gap = t - m.seen;
      // Out of sight for a while: an animal is an animal again.
      if (gap > T(1.6)) {
        // Except the one that has not budged since last time. That one is remembered.
        const rooted = dist(a.x, a.z, m.x, m.z) < 0.12 && a.sp === m.sp;
        m.sus = m.sus > 0 && !rooted ? m.sus * 0.45 : m.sus; m.still = rooted ? m.still + gap : 0; m.sp = a.sp; m.act = a.act; m.fed = Math.max(m.fed, t - T(12)); }
      if (m.sp !== a.sp || a.act === Act.Morph) m.sus += m.sp !== a.sp ? 120 : 30;
      const moved = dist(a.x, a.z, m.x, m.z) > 0.05 || (a.act !== Act.None && a.act !== Act.Rest);
      m.still = moved ? 0 : m.still + 4;
      if (m.still > T(30)) m.sus += 0.7;
      if (a.speed > SPEC[a.sp].walk * 1.35 && !stirred && !a.swim) m.sus += 0.55;
      // Somebody at work is worth a second look. Most of the time it is just a goat.
      if (isWork(a.act) && !isWork(m.act)) m.sus += this.rng.range(2, 8);
      if (a.act !== m.act && a.act === eatActId(a.sp)) {
        const bit = 1 << a.sp;
        const food = map.food.some((f) => (f.mask & bit) && dist(f.x, f.z, a.x, a.z) < f.r + 0.4) || this.rumors.some((r) => (r.kind === 'spill' || r.kind === 'grain') && dist(r.x, r.z, a.x, a.z) < 2.2);
        m.sus += food ? -2.5 : 3; if (food) m.fed = t;
      }
      if (h && !this.judged.has(a.id)) { const v = verdict(h, a, t); if (v) { this.judged.add(a.id); m.sus += v; } }
      if (t - m.fed > T(40) * (SPEC[a.sp].full ?? 1) && gap < T(1)) m.sus += 0.12;
      m.sus *= 0.9975;
      m.sp = a.sp; m.x = a.x; m.z = a.z; m.act = a.act; m.seen = t;
    }
    vis.sort((p, q) => dist(p.x, p.z, x, z) - dist(q.x, q.z, x, z));

    for (const r of this.rumors) {
      if (r.done) continue;
      const age = t - r.tick;
      if (r.kind === 'morph' && age >= T(0.5)) {
        const near = vis.filter((a) => dist(a.x, a.z, r.x, r.z) < 3);
        const seesSpot = clearLine(map, solids, this.clouds, 2.1, x, EYE, z, r.x, 0.4, r.z) && Math.abs(wrap(yawTo(x, z, r.x, r.z) - this.yaw)) < 0.8;
        // In plain view and nobody glittered: someone is throwing their voice.
        if (seesSpot && !near.some((a) => a.act === Act.Morph || a.act === Act.Emerge) && age > T(0.9)) { r.done = true; continue; }
        if (near.length) { for (const a of near) this.mem.get(a.id)!.sus += 26 / near.length + (a.sp === r.b ? 14 : 0); r.done = true; }
      } else if (r.kind === 'bow') {
        const near = vis.filter((a) => dist(a.x, a.z, r.x, r.z) < 2.5);
        if (near.length && age > T(0.9)) { for (const a of near) this.mem.get(a.id)!.sus += 60 / near.length; r.done = true; }
      } else if (r.kind === 'growl') {
        const near = vis.filter((a) => dist(a.x, a.z, r.x, r.z) < 1.2);
        for (const a of near) this.mem.get(a.id)!.sus += 13 / near.length;
        r.done = true;
      } else if ((r.kind === 'spill' || r.kind === 'grain') && age > T(3.2)) {
        for (const a of vis) { const d = dist(a.x, a.z, r.x, r.z); if (d < 9 && a.act !== Act.Rest && a.y < 0.1 && a.sp !== 3 && a.sp < 6) this.mem.get(a.id)!.sus += d > 2.4 && a.speed < 0.1 ? 6 : d < 2 ? -4 : 0; }
        r.done = true;
      } else if (r.kind === 'quit' && age > T(1.6)) {
        for (const a of vis) if (dist(a.x, a.z, r.x, r.z) < 12) { const off = Math.abs(wrap(yawTo(a.x, a.z, BARN_DOOR.x, BARN_DOOR.z) - a.yaw)); this.mem.get(a.id)!.sus += off > 0.9 ? 11 : -3; }
        r.done = true;
      }
    }
  }

  private decide(t: number, x: number, z: number, late: number): void {
    if (this.style === 'spray') { const a = this.visible.find((v) => (this.mem.get(v.id)?.sus ?? 0) > -50); if (a) this.aimAt(a, t); return; }
    // The last frame is not for guessing.
    const bar = (15 - 8 * late) * this.nerve * (this.film <= 1 ? 1.6 : 1);
    let best: SnapAnimal | null = null, bs = bar;
    for (const a of this.visible) { const m = this.mem.get(a.id)!, v = m.sus - dist(x, z, a.x, a.z) * 0.35; if (v > bs) { bs = v; best = a; } }
    if (best) this.aimAt(best, t);
  }
  private aimAt(a: SnapAnimal, t: number): void { this.target = a.id; this.targetAt = t; this.path = []; this.last = { x: a.x, z: a.z, sp: a.sp, seen: t }; }

  /** Exposed for tests: would this ray hit that animal? */
  static looksAt(a: SnapAnimal, x: number, z: number, yaw: number, pitch: number): boolean { return rayAnimal(a, 0.05, x, EYE, z, aimDir(yaw, pitch)) < Infinity; }
  static bellDue(t: number, epoch: number): boolean { return (t - epoch - CART_FIRST) % CART_EVERY === 0; }
}
