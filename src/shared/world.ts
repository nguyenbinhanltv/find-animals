// The authoritative farm: bodies, minds, cart, food, focus, photographs and cards.
// It knows who owns which animal; nothing in here leaves the server except through
// snapshotFor / eventsFor / meFor.
import {
  BELL_TICKS, BOW_RANGE, BOW_TICKS, CART_FIRST, GROUP_EVERY, GROUP_MIN, GROUP_RANGE, CART_EVERY, CART_SPILLS, CART_TRAVEL, CAUGHT_LINGER, DUST_RADIUS, DUST_TICKS, ECHO_RANGE,
  ENTOURAGE_MAX, ENTOURAGE_RANGE, ENTOURAGE_TICKS, EYE, FLOCK_NEED, FLOCK_RANGE, FLOCK_TICKS, FOCUS_TICKS, GHOST_SLOW, INNOCENT_SHARE, MUD_TICKS, STICK_TICKS, TRAP_EVERY, TRAP_FIRST, TRAP_RANGE, USE_REACH, FOV_AIM, GRAIN_COOLDOWN, GRAIN_LIFE, GRAIN_NOTICE,
  GRAIN_RANGE, HISTORY_TICKS, HUNGER_EVERY, HUNGER_GROWL, HUNGER_WARN, INPUT_BUFFER_MAX, SILENCE_TICKS, AWAY_TICKS, CHAT_EVERY, CHAT_MAX, JAM_TICKS, MAX_REWIND,
  MORPH_HEAR, QUIT_RANGE, SCATTER_RADIUS, SHOT_COOLDOWN, SPILL_LIFE, T,
} from './constants.ts';
import { buried, GHOST, makeBody, makeFarmer, morphBlock, NO_INPUT, stepAnimal, stepFarmer, stepGhost, type AnimalBody, type AnimalInput, type FarmerBody, type FarmerInput, type GhostBody, type Neighbor, type StepEnv } from './body.ts';
import { Director, GEESE_FIRST, GEESE_GAP, PRANK_TICKS, SHOWER_FIRST, SHOWER_GAP, type HapKind } from './happenings.ts';
import { DEAF } from './habits.ts';
import { NO_RULES, RAIN_EARS, SHOWER, THUNDER, type Season, type SeasonRules } from './season.ts';
import { assign, counts, HAUNT, HERD_SPOT, nextAt, tickOff, toil, WORK, type ChoreKind, type Job } from './chores.ts';
import { clearLine, type Cloud } from './collide.ts';
import { cartPoint, FEED_MASK, type Collider, type FarmMap, type FoodSpot, type Spot, type SpotKind } from './map.ts';
import { cartTime, Props, type Trace, type TraceKind } from './props.ts';
import { clamp, dist, lerp, lerpAngle, Rng, wrap, yawTo, type Seed } from './math.ts';
import { getNav, navClass } from './nav.ts';
import { HERDS, Mind, type Stimulus } from './npc.ts';
import { B, pullOf, type CamPose, type CardId, type InputMsg, type MeMsg, type PhotoAnimal, type PhotoRecord, type PrizeKind, type Role, type SnapAnimal, type Snapshot, type WorldEvent } from './protocol.ts';
import { aimDir, inPicture, pickTarget, type Scene, type Target } from './sight.ts';
import { Act, ALL_SPECIES, CHICKEN, COATS, SHEEP, eatActId, hushTicks, SPEC, type Species } from './species.ts';

export interface Animal {
  id: number; b: AnimalBody; coat: number; size: number;
  mind: Mind | null; owner: Actor | null;
  /** Tick of the last accepted meal, and where it was. */
  ate: number; spot: number; growl: number;
  caughtAt: number;
  /** Murmuring: ticks left of this one, when the next may start, until when it goes on, and when the mood comes back. */
  hush: number; breath: number; chat: number; mood: number;
}

/** A participant of this round, human or bot. */
export interface Actor {
  pid: string; name: string; bot: boolean;
  role: 'hider' | 'farmer';
  animal: Animal | null;
  card: CardId | null; cardUsed: boolean;
  /** Two to choose from, as long as there is a choice. */
  hand: [CardId, CardId] | null;
  caughtAt: number; gone: boolean;
  queue: InputMsg[]; last: InputMsg; ack: number; seen: number;
  /** Ticks since anything arrived. */
  dry: number;
  /** Nobody is holding the reins; how many ticks the animal may still manage by itself. */
  away: boolean; alone: number;
  entourage: number;
  /** The list in the pocket, and what has just come off it. */
  jobs: Job[]; news: { k: ChoreKind; done: boolean }[];
  /** The flock that follows, and until when. */
  flock: number[]; flockUntil: number;
  /** After the photograph. */
  ghost: GhostBody | null;
  /** When a bot's ghost gets its next thing done. */
  haunt: number;
  /** Two things that could happen to everybody, and until when there is a say in it. */
  prank: { a: HapKind; b: HapKind; until: number } | null;
  /** One-off notes for the owner. */
  notes: ('cardFail' | 'echoFar' | 'noFriends' | 'noJam' | 'sameFood' | 'noBow' | 'fewSitters' | 'lastFrame')[];
  /** For the prizes. */
  stats: Record<PrizeKind, number>; still: number;
}
const NO_STATS: Record<PrizeKind, number> = { extra: 0, busy: 0, quick: 0, loud: 0, runner: 0, statue: 0, hungry: 0 };

export interface FarmerState {
  actor: Actor; b: FarmerBody;
  focusId: number; focusT: number;
  jamUntil: number; shotAt: number; grainAt: number; throwAt: number;
  shots: number; misses: number;
  /** How long the current jam lasts. */
  jamLen: number;
  /** Frames left for mistakes. */
  film: number;
  groupAt: number;
}
/** A photograph that a camera on a post took all by itself; null = it looks at the sky. */
export interface TrapShot { i: number; photo: PhotoRecord | null }
export interface GroupShot { of: number; n: number; photo: PhotoRecord }
/** So many pictures fit on the strip, and so many of them from the boxes on the posts. */
const STRIP = 6, STRIP_TRAPS = 2;
interface Pile { id: number; kind: 'spill' | 'grain'; x: number; z: number; until: number; food: FoodSpot }
interface Frame { tick: number; list: Target[] }
interface Ev { ev: WorldEvent; /** hearing radius; 0 = everybody */ r: number; x: number; z: number }

/** Voice packets come every 20 ms; a mouth does not close between two words. */
const TALK_TAIL = T(0.35);
const EMPTY_INPUT: InputMsg = { t: 'i', s: 0, b: 0, m: 0, y: 0, p: 0, v: 0, k: -1 };

export class World {
  tick = 0;
  /** Bell clock starts here; Infinity = parked. */
  epoch = Infinity;
  readonly animals: Animal[] = [];
  private readonly ids = new Map<number, Animal>();
  readonly actors = new Map<string, Actor>();
  farmer: FarmerState | null = null;
  readonly piles: Pile[] = [];
  readonly clouds: Cloud[] = [];
  readonly photos: PhotoRecord[] = [];
  /** Everything in the yard that can be moved, gnawed or dug up. */
  readonly props: Props;
  /** For the Farmer's eyes; the room takes them out. */
  trapShots: TrapShot[] = [];
  groupShots: GroupShot[] = [];
  /** What the boxes on the posts have caught by accident. Nobody hears of it before the round is over. */
  private readonly lucky: PhotoRecord[] = [];
  /** Who wears the ribbon. */
  bow: { id: number; x: number; z: number; until: number } | null = null;
  /** Talking is calling. */
  calling = true;
  /** How much of all the lists together is enough. */
  share = 1;
  events: Ev[] = [];
  /** Set by the room. */
  onCaught: (a: Actor) => void = () => {};
  onMiss: () => void = () => {};
  onChore: () => void = () => {};
  /** What the day has in store. */
  readonly show: Director;
  /** It thunders, or it pours already. Every tick of it is known from the first roll on. */
  rain: { t: number; until: number } | null = null;
  /** Right now, and not just about to. */
  get wet(): boolean { return !!this.rain && this.tick >= this.rain.t && this.tick < this.rain.until; }
  /** The sky throws its own dice, and looks at nobody while it does: first drops of the shower before and of the one to come, and when the day is over. */
  private readonly sky: Rng; private rained = -Infinity; private pours = Infinity; private dusk = Infinity; private flies = Infinity;
  /** When wild geese last passed over the farm. Everybody hears them at the same moment, and most animals look up. */
  geese = -Infinity;
  /** Does a shower begin between these two ticks? Only good for the next minute. */
  breaks(from: number, to: number): boolean { return (this.rained >= from && this.rained <= to) || (this.pours >= from && this.pours <= to); }
  private pranks = 0;
  hungerOn = false;
  hunting = false;
  /** The farmer has left the darkroom; stays true behind the results. */
  farmerOut = false;
  freeMorph = false;

  readonly rng: Rng;
  private readonly pool: number[];
  private readonly frames: Frame[] = [];
  private near: Neighbor[] = [];
  private env: StepEnv;
  private pileSeq = 0;
  /** Where everything big was when the farmer pressed the shutter. */
  private readonly past: Collider[];
  private rings: { id: number; pid: string; t: number }[] = [];
  /** Every now and then it is a real animal's turn to do a job: how often, which ones, and those that nobody has taken up yet. */
  private errandAt = Infinity; private errandEvery = Infinity; private idle: SpotKind[] = [];
  readonly errands: SpotKind[] = [];

  constructor(readonly map: FarmMap, seed: Seed, readonly season: Season = 'summer', readonly rules: SeasonRules = NO_RULES) {
    this.rng = new Rng(seed);
    this.pool = this.rng.shuffle(Array.from({ length: 250 }, (_, i) => i + 1));
    this.props = new Props(map); this.past = this.props.spare(); this.show = new Director(this, new Rng(typeof seed === 'number' ? seed ^ 0x5bd1e995 : seed)); this.sky = new Rng(typeof seed === 'number' ? seed ^ 0x2c1b3c6d : seed);
    this.env = { map, tick: 0, props: this.props, solids: this.props.solids(0, -1), others: this.near, selfId: 0, freeMorph: false, work: false };
  }

  byId(id: number): Animal | undefined { return this.ids.get(id); }
  *foods(): Iterable<FoodSpot> { yield* this.map.food; for (const p of this.piles) yield p.food; }

  // ------------------------------------------------------------ population
  private add(sp: Species, x: number, z: number, mind: Mind | null, owner: Actor | null): Animal {
    const r = this.rng;
    const a: Animal = {
      id: this.pool.pop()!, b: makeBody(sp, x, z, r.range(-Math.PI, Math.PI)), coat: r.int(COATS), size: r.range(0.93, 1.08),
      mind, owner, ate: this.tick, spot: 0, growl: 0, caughtAt: -1, hush: 0, breath: 0, chat: 0, mood: this.tick + r.int(CHAT_EVERY),
    };
    this.animals.push(a); this.ids.set(a.id, a);
    // Order carries no information either.
    this.animals.sort((p, q) => p.id - q.id);
    return a;
  }

  private freeSpot(sp: Species, x: number, z: number, r0: number, r1: number): { x: number; z: number } | null {
    const nav = getNav(this.map, navClass(sp));
    for (let i = 0; i < 40; i++) {
      const t = this.rng.range(0, Math.PI * 2), d = this.rng.range(r0, r1), px = x + Math.sin(t) * d, pz = z + Math.cos(t) * d;
      if (!nav.open(px, pz) || this.animals.some((o) => dist(o.b.x, o.b.z, px, pz) < SPEC[sp].radius + SPEC[o.b.sp].radius + 0.08)) continue;
      return { x: px, z: pz };
    }
    return null;
  }

  /** Every species is present, but never in a head-count worth memorising. They live in groups where their kind likes to be. */
  populate(total: number): void {
    const r = this.rng, kinds = ALL_SPECIES.length, per = Math.floor(total / kinds), count = ALL_SPECIES.map(() => per);
    for (let i = 0; i < total; i++) { const a = r.int(kinds), b = r.int(kinds); if (count[a] > Math.max(2, per - 2) && count[b] < per + 2) { count[a]--; count[b]++; } }
    for (let i = total - per * kinds; i > 0; i--) count[r.int(kinds)]++;
    for (const sp of ALL_SPECIES) {
      const homes = r.shuffle(this.map.zones.filter((z) => z.who & (1 << sp)));
      if (!homes.length) homes.push(this.map.zones[0]);
      const minds: Mind[] = []; let left = count[sp], h = 0;
      while (left > 0) {
        const home = homes[h++ % homes.length], n = Math.min(left, HERDS[sp][0] + r.int(HERDS[sp][1]));
        const meals = this.map.food.filter((f) => f.mask & (1 << sp) && dist(f.x, f.z, home.x, home.z) < home.r + 3), at = meals.length && r.chance(0.7) ? r.pick(meals) : { x: home.x + r.range(-0.5, 0.5) * home.r, z: home.z + r.range(-0.5, 0.5) * home.r };
        for (let i = 0; i < n; i++) {
          const p = this.freeSpot(sp, at.x, at.z, 0.4, 3.4) ?? this.freeSpot(sp, home.x, home.z, 0, home.r + 2) ?? this.freeSpot(sp, 0, 2, 0, 11);
          if (p) { const mind = new Mind(r.fork(1e9)); mind.home = home; minds.push(mind); const a = this.add(sp, p.x, p.z, mind, null); a.ate = this.tick - r.int(HUNGER_WARN); }
        }
        left -= n;
      }
      // Some of every kind have never heard of seasons.
      if (this.rules.habits) { r.shuffle(minds); minds.slice(Math.ceil(minds.length * r.range(DEAF[0], DEAF[1]))).forEach((m) => (m.cares = true)); }
    }
  }

  addActor(pid: string, name: string, role: 'hider' | 'farmer', bot: boolean, film = Infinity): Actor {
    const a: Actor = { pid, name, bot, role, animal: null, card: null, cardUsed: false, caughtAt: -1, gone: false, queue: [], last: { ...EMPTY_INPUT }, ack: 0, seen: 0, dry: 0, away: false, alone: AWAY_TICKS, entourage: 0, jobs: [], news: [], flock: [], flockUntil: 0, ghost: null, haunt: 0, prank: null, notes: [], hand: null, stats: { ...NO_STATS }, still: 0 };
    this.actors.set(pid, a);
    if (role === 'farmer') {
      const s = this.map.farmerStart;
      this.farmer = { actor: a, b: makeFarmer(s.x, s.z, s.yaw), focusId: 0, focusT: 0, jamUntil: 0, shotAt: 0, grainAt: 0, throwAt: -99, shots: 0, misses: 0, jamLen: 0, film, groupAt: 0 };
      a.last = { ...EMPTY_INPUT, y: s.yaw };
    }
    return a;
  }

  /** Put a hider in the yard, next to animals of the same kind. */
  spawn(actor: Actor, sp: Species, at?: { x: number; z: number; yaw: number }, mind: Mind | null = null): Animal {
    if (actor.animal) return actor.animal;
    let p = at ? this.freeSpot(sp, at.x, at.z, 0, 1.6) : null;
    if (!p && !at) for (const o of this.rng.shuffle(this.animals.filter((n) => n.b.sp === sp && n.caughtAt < 0))) { p = this.freeSpot(sp, o.b.x, o.b.z, 0.8, 3); if (p) break; }
    p ??= this.freeSpot(sp, at?.x ?? 0, at?.z ?? 2, 0, 9) ?? { x: at?.x ?? 0, z: at?.z ?? 2 };
    const a = this.add(sp, p.x, p.z, mind, actor);
    if (mind && this.rules.habits) mind.cares = this.rng.chance(1 - DEAF[1]) && mind.heed;
    if (at) a.b.yaw = at.yaw;
    actor.animal = a; actor.last = { ...EMPTY_INPUT, s: actor.ack, m: a.b.yaw, y: a.b.yaw };
    if (actor.away) this.away(actor.pid, true);
    return a;
  }

  remove(pid: string): void {
    const a = this.actors.get(pid);
    if (!a) return;
    if (a.animal) this.drop(a.animal);
    this.actors.delete(pid);
  }
  private drop(a: Animal): void {
    const i = this.animals.indexOf(a);
    if (i >= 0) this.animals.splice(i, 1);
    // Back into the far half of the pool: numbers come round again late and in no order.
    if (this.ids.delete(a.id)) this.pool.splice(this.rng.int(this.pool.length >> 1), 0, a.id);
  }

  /** Everybody who hides gets a list. */
  deal(each: number): void {
    const who = this.rng.shuffle([...this.actors.values()].filter((a) => a.role === 'hider')), lists = assign(this.map, this.rng, who.length, each);
    who.forEach((a, i) => (a.jobs = lists[i]));
    // What people have to do, real animals do as well, or whoever is seen at it is a person. From lists drawn for nobody: theirs must not tell what is on the others.
    const sham = assign(this.map, this.rng, who.length, each).flat().flatMap((j) => j.all).map((id) => (id === HERD_SPOT.id ? HERD_SPOT : this.map.spots.find((s) => s.id === id)!).kind);
    this.idle = [...sham.filter((k) => WORK[k]), ...this.map.traps.map((): SpotKind => 'trap')];
  }
  /** The chore bar. What somebody took home unfinished is nobody's business any more. */
  bar(): { done: number; total: number } {
    let done = 0, total = 0;
    for (const a of this.actors.values()) for (const j of a.jobs) if (j.done) { done++; total++; } else if (!a.gone) total++;
    total = Math.ceil(total * this.share - 1e-6);
    return { done: Math.min(done, total), total };
  }

  startHunt(ticks = Infinity, haps: readonly HapKind[] = []): void {
    this.errandEvery = this.idle.length ? ticks / (this.idle.length * (INNOCENT_SHARE / (1 - INNOCENT_SHARE))) : Infinity; this.errandAt = this.tick + this.errandEvery * this.rng.range(0.3, 0.9);
    for (const a of this.actors.values()) a.hand = null;
    this.dusk = this.tick + ticks; if (this.rules.showers) this.pours = this.tick + T(this.sky.range(SHOWER_FIRST[0], SHOWER_FIRST[1]));
    if (this.season === 'autumn' && this.rules.habits) this.flies = this.tick + T(this.sky.range(GEESE_FIRST[0], GEESE_FIRST[1]));
    this.hunting = this.farmerOut = this.hungerOn = true; this.epoch = this.tick; this.pranks = 0; this.show.begin(ticks, haps);
    // Every stomach starts over, so that an early growl does not say "not a player". NPC clocks are staggered.
    for (const a of this.animals) { a.ate = this.tick + (a.owner ? 0 : this.rng.int(T(12))); a.spot = 0; a.growl = 0; }
  }

  // ------------------------------------------------------------ inputs
  input(pid: string, m: InputMsg): void {
    const a = this.actors.get(pid);
    if (!a || m.s <= a.seen) return;
    a.seen = m.s; a.queue.push(m);
    while (a.queue.length > INPUT_BUFFER_MAX) {
      // Catching up after a hiccup drops steps, never a key press.
      const old = a.queue.shift()!, n = a.queue[0];
      a.queue[0] = { ...n, b: n.b | (old.b & (B.act1 | B.act2 | B.call | B.shoot)), k: n.k >= 0 ? n.k : old.k };
    }
  }
  /** One input per tick, always. Missing packets repeat the last one, so lag never looks like lag. */
  private next(a: Actor): InputMsg {
    const m = a.queue.shift();
    if (m) { a.ack = m.s; a.last = m; a.dry = 0; return m; }
    // A second of silence is a hidden tab or a dead line, not lag: stop walking.
    if (++a.dry === SILENCE_TICKS) a.last = { ...a.last, b: 0, k: -1 };
    if (a.last.b & B.shoot || a.last.k >= 0) a.last = { ...a.last, b: a.last.b & ~B.shoot, k: -1 };
    return a.last;
  }
  /**
   * The line to this person went dead, or came back. Meanwhile their animal minds itself the way the real ones do:
   * one that froze the moment somebody lost their connection would be a gift to the Farmer.
   */
  away(pid: string, on: boolean): void {
    const p = this.actors.get(pid);
    if (!p || p.bot) return;
    p.away = on; p.queue.length = 0; p.last = { ...p.last, b: 0, k: -1 };
    // In the lobby there is nothing to hide, and a body without its owner simply waits.
    if (!p.animal) return;
    p.animal.mind = on && p.alone > 0 && !this.freeMorph && p.caughtAt < 0 ? new Mind(this.rng.fork(1e9)) : null;
    if (p.animal.mind && this.rules.habits) p.animal.mind.cares = this.rng.chance(1 - DEAF[1]);
    p.animal.mind?.settle(this);
  }
  /** A reloaded client counts from one again. */
  resetInput(pid: string): void { const a = this.actors.get(pid); if (a) { a.queue.length = 0; a.seen = a.ack = 0; a.last = { ...a.last, b: 0, k: -1, s: 0 }; } }

  /** Somebody is talking. To everybody around it looks and sounds like an animal muttering to itself, which they all do. */
  talk(pid: string): void { const a = this.actors.get(pid)?.animal; if (this.calling && a && a.caughtAt < 0) a.chat = Math.max(a.chat, this.tick + TALK_TAIL); }

  // ------------------------------------------------------------ simulation
  /** `r`: how far it can be heard, for both sides alike. In a downpour that is not far. */
  emit(ev: WorldEvent, x = 0, z = 0, r = 0): void { this.events.push({ ev, x, z, r: this.wet && (ev.e === 'morph' || ev.e === 'growl') ? r * RAIN_EARS : r }); }
  stir(what: Stimulus, x: number, z: number, radius: number, except = 0): void {
    for (const a of this.animals) {
      if (!a.mind || a.caughtAt >= 0 || a.id === except) continue;
      const d = dist(a.b.x, a.b.z, x, z);
      if (d <= radius) a.mind.notice(this, a, what, x, z, d);
    }
  }

  step(): void {
    const t = (this.env.tick = ++this.tick);
    this.env.solids = this.props.solids(t, this.epoch);
    this.map.routes.forEach((_, i) => this.stepCart(i, t));
    for (let i = this.piles.length - 1; i >= 0; i--) if (t >= this.piles[i].until) { this.emit({ e: 'eaten', id: this.piles[i].id }); this.piles.splice(i, 1); }
    for (let i = this.clouds.length - 1; i >= 0; i--) if (t >= this.clouds[i].until) this.clouds.splice(i, 1);
    this.stepSky(t);

    const near = this.near; near.length = 0;
    for (const a of this.animals) if (a.caughtAt < 0 && !buried(a.b.act, a.b.actT)) near.push({ id: a.id, x: a.b.x, z: a.b.z, y: a.b.y, r: SPEC[a.b.sp].radius, sp: a.b.sp });
    if (this.farmer && this.farmerOut && this.farmer.b.up < 1) near.push({ id: 0, x: this.farmer.b.x, z: this.farmer.b.z, y: 0, r: this.farmer.b.ride ? 0.5 : 0.3, sp: -1 });
    this.env.freeMorph = this.freeMorph; this.env.work = this.hunting || this.freeMorph;
    if (t >= this.errandAt) { this.errands.push(this.rng.pick(this.idle)); this.errandAt = t + this.errandEvery * this.rng.range(0.5, 1.5); }

    for (const a of [...this.animals]) this.stepOne(a, t);
    if (this.hunting) { this.show.step(t); this.stepPranks(t); } else this.show.stop();
    if (this.bow && (t >= this.bow.until || (this.ids.get(this.bow.id)?.caughtAt ?? 0) >= 0)) this.tie(0, 0, 0, 0);
    this.frames.push({ tick: t, list: this.animals.filter((a) => a.caughtAt < 0 && !buried(a.b.act, a.b.actT)).map((a) => ({ id: a.id, sp: a.b.sp, size: a.size, x: a.b.x, y: a.b.y, z: a.b.z, yaw: a.b.yaw })) });
    if (this.frames.length > HISTORY_TICKS) this.frames.shift();
    this.stepFarmer(t);
    if (!this.hunting) return;
    for (const a of this.actors.values()) if (a.role === 'hider') { if (a.ghost) this.stepGhost(a, a.ghost, t); else if (a.animal && a.caughtAt < 0) this.stepJobs(a, a.animal, t); }
    this.stepTraps(t);
  }

  /** Thunder, rain, and blue again. A shower that has begun pours itself out, whatever becomes of the round; but none begins just to be cut off. */
  private stepSky(t: number): void {
    // They wait until nothing else is going on: a yard that holds its breath for a photograph has no eyes for the sky.
    if (this.hunting && t >= this.flies && !this.show.now) { this.geese = t; this.flies = t + T(this.sky.range(GEESE_GAP[0], GEESE_GAP[1])); this.emit({ e: 'geese' }); }
    if (this.rain && t >= this.rain.until) this.rain = null;
    if (!this.hunting || t < this.pours - THUNDER || this.pours > this.dusk - T(6)) return;
    const s = (this.rain = { t: this.pours, until: this.pours + SHOWER }); this.rained = s.t; this.pours += T(this.sky.range(SHOWER_GAP[0], SHOWER_GAP[1])); this.emit({ e: 'rain', ...s });
  }

  private stepCart(i: number, t: number): void {
    const c = cartTime(i, t, this.epoch), road = this.map.routes[i];
    if (!(c >= CART_FIRST)) return;
    const k = (c - CART_FIRST) % CART_EVERY;
    if (k === 0) { this.emit({ e: 'bell', i }); const mid = cartPoint(road, 0.5); this.stir('bell', mid.x, mid.z, 26); }
    for (const f of CART_SPILLS) if (k === Math.round(f * CART_TRAVEL)) {
      const pose = this.props.cart(i, t, this.epoch), side = this.rng.chance(0.5) ? 1 : -1;
      const x = pose.x + Math.cos(pose.yaw) * 1.35 * side, z = pose.z - Math.sin(pose.yaw) * 1.35 * side;
      const p = this.pile('spill', x, z, t + SPILL_LIFE + this.rng.int(T(4)));
      this.emit({ e: 'spill', id: p.id, x, z, until: p.until });
      this.stir('spill', x, z, 15);
    }
  }
  private pile(kind: Pile['kind'], x: number, z: number, until: number): Pile {
    const id = ++this.pileSeq;
    const p: Pile = { id, kind, x, z, until, food: { id: 1000 + id, kind, x, z, r: 1.5, mask: FEED_MASK } };
    this.piles.push(p);
    return p;
  }

  /** A whole cartload. */
  heap(x: number, z: number, until: number): void { const p = this.pile('spill', x, z, until); p.food.r = 3; this.emit({ e: 'spill', id: p.id, x, z, until }); }

  // ------------------------------------------------------------ pranks
  /** At a third and at two thirds of the bar, whoever got it there decides what happens next. */
  private earn(who: Actor): void {
    const b = this.bar();
    if (!this.hunting || this.pranks >= 2 || who.gone || b.done * 3 < b.total * (this.pranks + 1)) return;
    const two = this.show.offer();
    if (!two) return;
    this.pranks++; if (who.prank) this.prank(who.pid, 0);
    who.prank = { a: two[0], b: two[1], until: this.tick + PRANK_TICKS };
  }
  prank(pid: string, i: number): void {
    const a = this.actors.get(pid), p = a?.prank;
    if (!a || !p || !this.hunting) return;
    a.prank = null; if (i === 1) this.show.wish(p.b, p.a); else this.show.wish(p.a, p.b);
  }
  private stepPranks(t: number): void { for (const a of this.actors.values()) if (a.prank && t >= a.prank.until - (a.bot ? T(9) : 0)) this.prank(a.pid, this.rng.int(2)); }

  private readonly aIn: AnimalInput = { ...NO_INPUT };
  private stepOne(a: Animal, t: number): void {
    if (a.caughtAt >= 0) { a.b.actT++; if (t - a.caughtAt > CAUGHT_LINGER) this.drop(a); return; }
    let inp: AnimalInput;
    if (a.owner && !a.mind) {
      const m = this.next(a.owner), o = this.aIn, mv = (m.b & B.move) !== 0;
      o.mx = mv ? Math.sin(m.m) : 0; o.mz = mv ? Math.cos(m.m) : 0;
      o.run = (m.b & B.run) !== 0; o.act1 = (m.b & B.act1) !== 0; o.act2 = (m.b & B.act2) !== 0; o.call = (m.b & B.call) !== 0; o.morph = m.k; o.use = (m.b & B.use) !== 0; o.pull = o.use ? pullOf(m) : 0;
      inp = o;
    } else {
      inp = a.mind!.think(this, a);
      if (a.owner?.away && --a.owner.alone <= 0) a.mind = null;
    }

    const from = a.b.sp;
    this.env.selfId = a.id;
    const out = stepAnimal(a.b, inp, this.env);
    if (out.morphStart) {
      this.emit({ e: 'morph', x: a.b.x, z: a.b.z, a: from, b: a.b.morphTo }, a.b.x, a.b.z, MORPH_HEAR + 3);
      // No ribbon is tied that well.
      if (this.bow?.id === a.id) this.tie(0, a.b.x, a.b.z, 0);
    }
    if (a.owner && this.hunting) {
      const s = a.owner.stats;
      if (out.morphStart) s.quick++;
      if (out.called) s.loud++;
      s.runner += a.b.speed / 20;
      if (a.b.speed < 0.05) s.statue = Math.max(s.statue, ++a.owner.still); else a.owner.still = 0;
    }
    if (out.worked) this.worked(a, out.worked, t);
    if (out.finished && out.finished === SPEC[a.b.sp].eat) this.eat(a, t);
    this.murmur(a, t);
    if (this.hungerOn) {
      const h = (t - a.ate) / (SPEC[a.b.sp].full ?? 1);
      if (h < HUNGER_GROWL) a.growl = 0;
      else if (h >= HUNGER_GROWL + a.growl * HUNGER_EVERY) { a.growl = Math.floor((h - HUNGER_GROWL) / HUNGER_EVERY) + 1; if (a.owner) a.owner.stats.hungry++; this.emit({ e: 'growl', x: a.b.x, z: a.b.z }, a.b.x, a.b.z, 16); }
    }
  }

  /** Nobody is silent by nature, so an animal that never mutters is no more suspicious than one that does. */
  private murmur(a: Animal, t: number): void {
    if (a.hush > 0) { a.hush--; return; }
    if (t >= a.mood) { a.chat = Math.max(a.chat, t + T(this.rng.range(0.8, CHAT_MAX))); a.mood = t + Math.round(CHAT_EVERY * this.rng.range(0.5, 1.5)); }
    if (t >= a.chat || t < a.breath || a.b.call > 0 || a.b.act === Act.Morph) return;
    a.hush = hushTicks(a.b.sp); a.breath = t + a.hush + this.rng.int(T(0.5));
  }

  /** Food within reach of this animal: the best candidate is one it did not use last. */
  private foodAt(a: Animal): FoodSpot | null {
    let same: FoodSpot | null = null;
    for (const f of this.foods()) {
      if (!(f.mask & (1 << a.b.sp)) || dist(f.x, f.z, a.b.x, a.b.z) > f.r + 0.15 || a.b.y > 0.2) continue;
      if (f.id !== a.spot) return f;
      same = f;
    }
    return same;
  }
  private eat(a: Animal, t: number): void {
    const f = this.foodAt(a);
    if (!f) return;
    if (f.id === a.spot) { a.owner?.notes.push('sameFood'); return; }
    a.ate = t; a.spot = f.id; a.growl = 0;
  }

  // ------------------------------------------------------------ jobs
  /** Something in the yard looks different now. Whoever reads this learns what and where, not who. */
  private mark(k: TraceKind, id: number, n: number, x: number, z: number, yaw = 0): void { const e: Trace = { k, id, n, t: this.tick, x, z, yaw }; this.props.apply(e); this.emit({ e: 'trace', ...e }); }
  private scene(s: Spot, yaw: number): void {
    const p = this.props, more = (k: TraceKind, most: number): void => this.mark(k, s.id, Math.min(most, p.count(k, s.id) + 1), s.x, s.z, yaw);
    switch (s.kind) {
      case 'nest': more('egg', 3); break;
      case 'bed': more('hole', 6); break;
      case 'rope': more('rope', 3); break;
      case 'post': more('post', 2); break;
      case 'deep': more('bubbles', 99); break;
      case 'dig': more('heap', 3); break;
      case 'latch': more('latch', 9); break;
      case 'wagon': this.mark('wagon', s.id, p.wagonAt ? 0 : 1, s.x, s.z); break;
      case 'trap': { const i = this.map.traps.findIndex((t) => t.x === s.x && t.z === s.z); if (i >= 0) this.mark('trap', i, 1, s.x, s.z); break; }
    }
  }
  /** An animal has finished a piece of work. The yard changes whoever it was; the list only for somebody who has one. */
  private worked(a: Animal, id: number, t: number): void {
    const s = id === HERD_SPOT.id ? HERD_SPOT : this.map.spots.find((q) => q.id === id), own = a.owner, job = own?.jobs.find((j) => s && counts(j, s.kind, s.id));
    if (!s) return;
    let good = true;
    switch (s.kind) {
      case 'stick': a.b.mouth = 1; a.b.mouthT = STICK_TICKS + this.rng.int(STICK_TICKS); break;
      case 'porch': if (job) { a.b.mouth = 2; this.mark('key', s.id, this.props.count('key', s.id) + 1, s.x, s.z); } else { a.b.mouth = 1; a.b.mouthT = STICK_TICKS; } break;
      case 'latch': good = a.b.mouth === 2; a.b.mouth = 0; if (good) this.scene(s, a.b.yaw); break;
      case 'herd': good = this.gather(a, t); break;
      case 'bell': this.ring(own?.pid ?? '', s); break;
      default: this.scene(s, a.b.yaw);
    }
    if (job && good) this.tick_(own!, job, s.id);
  }
  private tick_(who: Actor, j: Job, id: number): void { if (this.cross(who, j, id)) { this.onChore(); this.earn(who); } }
  /** Off the list, if that was the last of it. The bar hears about it from the caller. */
  private cross(who: Actor, j: Job, id: number): boolean { tickOff(j, id); who.news.push({ k: j.k, done: j.done }); if (j.done) who.stats.busy++; return j.done; }

  /** Up to four real sheep fall in behind this one. */
  private gather(a: Animal, t: number): boolean {
    const pals = this.animals.filter((o) => o.mind && !o.owner && o.caughtAt < 0 && o.b.sp === SHEEP && o.b.act !== Act.Stare && dist(o.b.x, o.b.z, a.b.x, a.b.z) < FLOCK_RANGE)
      .sort((m, n) => dist(m.b.x, m.b.z, a.b.x, a.b.z) - dist(n.b.x, n.b.z, a.b.x, a.b.z)).slice(0, 4);
    const ticks = a.owner ? FLOCK_TICKS : Math.round(FLOCK_TICKS * this.rng.range(0.2, 1));
    pals.forEach((o, i) => o.mind!.tail(a.id, ticks, i, 0.95 + i * 0.5));
    if (a.owner) { a.owner.flock = pals.map((o) => o.id); a.owner.flockUntil = t + ticks; }
    return pals.length >= 2;
  }
  private ring(pid: string, s: { id: number; x: number; z: number }): void {
    const t = this.tick;
    this.mark('bell', s.id, this.props.count('bell', s.id) + 1, s.x, s.z); this.stir('bell', s.x, s.z, 16);
    if (!pid) return;
    this.rings = this.rings.filter((r) => t - r.t <= BELL_TICKS && r.id !== s.id); 
    const other = this.rings.find((r) => r.pid !== pid), me = this.actors.get(pid)!;
    const has = (a: Actor | undefined): Job | undefined => a?.jobs.find((j) => j.k === 'bells' && !j.done);
    this.rings.push({ id: s.id, pid, t });
    // The second pair of hands has gone home: then one has to do.
    const alone = ![...this.actors.values()].some((a) => a !== me && a.role === 'hider' && !a.gone);
    if (!other && !alone) return;
    // Both lists first: the round may be over with this, and then it counts for both.
    const both = [me, other && this.actors.get(other.pid)].filter((a): a is Actor => { const j = has(a); return !!a && !!j && this.cross(a, j, j.at[0]); });
    if (both.length) this.onChore(); for (const a of both) this.earn(a);
  }

  /** Is it worth ringing now? Somebody on the other end is ready, or has just rung. Friends would say so. */
  bellReady(pid: string): boolean {
    if (this.rings.some((r) => r.pid !== pid && this.tick - r.t < BELL_TICKS - T(1))) return true;
    for (const a of this.actors.values()) {
      const j = a.pid !== pid && a.role === 'hider' && !a.gone ? a.jobs.find((q) => q.k === 'bells' && !q.done) : undefined, s = j && this.map.spots.find((q) => q.id === j.at[0]), b = a.ghost ?? a.animal?.b;
      if (s && b && (a.ghost && a.bot || dist(b.x, b.z, s.x, s.z) < 2.2)) return true;
    }
    return ![...this.actors.values()].some((a) => a.pid !== pid && a.role === 'hider' && !a.gone);
  }

  /** Jobs that are not work but a walk. */
  private stepJobs(who: Actor, a: Animal, t: number): void {
    for (const j of who.jobs) {
      if (j.done) continue;
      const at = (id: number): Spot | undefined => this.map.spots.find((s) => s.id === id && dist(s.x, s.z, a.b.x, a.b.z) < s.r);
      if (j.k === 'mud') {
        if (j.at.length === j.all.length) { if (a.b.mud === MUD_TICKS - 1 || a.b.mud === MUD_TICKS) this.tick_(who, j, j.at[0]); }
        else if (!a.b.mud) j.at = [...j.all];
        else { const s = j.at.map(at).find(Boolean); if (s) this.tick_(who, j, s.id); }
      } else if (j.k === 'key') { if (j.at.length === 1 && a.b.mouth !== 2) j.at = [...j.all]; } // dropped it somewhere, and it is back on its hook
      else if (j.k === 'flock' && j.at.length === 1) {
        if (t > who.flockUntil) { j.at = [...j.all]; continue; }
        const s = at(j.at[0]), near = s ? who.flock.filter((id) => { const o = this.byId(id); return o && o.caughtAt < 0 && dist(o.b.x, o.b.z, a.b.x, a.b.z) < 5; }).length : 0;
        if (s && near >= Math.min(FLOCK_NEED, who.flock.length)) this.tick_(who, j, s.id);
      }
    }
  }

  /** Where a ghost could lend a paw: only on its own list, and nobody asks for its species. */
  haunts(who: Actor): Spot | null {
    const g = who.ghost;
    if (!g) return null;
    let best: Spot | null = null, bd: number = GHOST.reach + 0.8;
    for (const j of who.jobs) if (!j.done) for (const id of nextAt(j)) {
      const s = this.map.spots.find((q) => q.id === id), p = s?.kind === 'wagon' ? this.props.wagon(this.tick) : s;
      if (!s || !p) continue;
      const d = dist(p.x, p.z, g.x, g.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  private stepGhost(who: Actor, g: GhostBody, t: number): void {
    if (who.bot) {
      // A bot's ghost does not need to be seen working, only to get somewhere at the same pace.
      const j = who.jobs.find((q) => !q.done);
      if (j && t >= who.haunt) { who.haunt = t + T(this.rng.range(16, 30)); const s = this.map.spots.find((q) => q.id === j.at[0]); if (s && j.k !== 'bells') this.scene(s, 0); this.tick_(who, j, j.at[0]); }
      return;
    }
    const m = this.next(who), mv = (m.b & B.move) !== 0, s = m.b & B.use ? this.haunts(who) : null;
    if (!s) g.work = g.workT = g.pulled = 0;
    else if (s.id !== g.work) { g.work = s.id; g.workT = g.pulled = 0; }
    else if (t % GHOST_SLOW === 0) {
      const w = WORK[s.kind] ?? HAUNT;
      [g.workT, g.pulled] = toil(w, s.id, CHICKEN, g.workT, g.pulled, pullOf(m));
      if (g.workT >= w.ticks) {
        g.work = g.workT = g.pulled = 0;
        const j = who.jobs.find((q) => !q.done && nextAt(q).includes(s.id))!;
        if (j.k === 'bells') this.ring(who.pid, s); else { this.scene(s, g.yaw); this.tick_(who, j, s.id); }
      }
    }
    stepGhost(g, mv ? Math.sin(m.m) : 0, mv ? Math.cos(m.m) : 0, (m.b & B.run) !== 0, m.y, this.map);
  }

  // ------------------------------------------------------------ farmer
  private stepTraps(t: number): void {
    this.map.traps.forEach((p, i) => {
      const c = t - this.epoch - TRAP_FIRST - i * (TRAP_EVERY >> 1);
      if (c < 0 || c % TRAP_EVERY) return;
      this.emit({ e: 'flash', i }, p.x, p.z, 34);
      const cam: CamPose = { x: p.x, y: 1.15, z: p.z, yaw: p.yaw, pitch: -0.05, fov: 62 }, now = this.frames[this.frames.length - 1]?.list ?? [];
      const scene = { map: this.map, solids: this.env.solids, clouds: this.clouds };
      if (this.props.askew[i]) { this.trapShots.push({ i, photo: null }); return; }
      const photo: PhotoRecord = { kind: 'trap', cam, tick: t, epoch: this.epoch, subject: 0, animals: this.posed(now.filter((a) => inPicture(scene, now, cam, a, TRAP_RANGE))), labels: [], sp: 0, c: this.rng.int(1000) };
      this.trapShots.push({ i, photo });
      const names = this.unnoticed(photo.animals);
      if (names.length) { this.lucky.push({ ...photo, labels: names }); if (this.lucky.length > 8) this.lucky.splice(this.lucky.reduce((m, p, k, l) => (p.labels.length < l[m].labels.length ? k : m), 0), 1); }
    });
  }
  /** People among these, still at large. Never leaves the server before the round is over. */
  private unnoticed(list: readonly { id: number }[], except = 0): PhotoRecord['labels'] {
    const out: PhotoRecord['labels'] = [];
    for (const p of this.actors.values()) if (p.role === 'hider' && p.animal && p.caughtAt < 0 && p.animal.id !== except && list.some((a) => a.id === p.animal!.id)) out.push({ id: p.animal.id, name: p.name });
    return out;
  }
  private tie(id: number, x: number, z: number, until: number): void { this.bow = id ? { id, x, z, until } : null; this.emit({ e: 'bow', id, x, z, until }); }
  /** Everybody into the frame, please. Says how many of them are people, and nothing else. */
  private portraitOf(f: FarmerState, seen: Target[], scene: Scene, t: number): void {
    if (t < f.groupAt || t < f.shotAt) return;
    f.groupAt = t + T(1);
    const cam: CamPose = { x: f.b.x, y: EYE, z: f.b.z, yaw: f.b.yaw, pitch: f.b.pitch, fov: FOV_AIM }, list = seen.filter((a) => inPicture(scene, seen, cam, a, GROUP_RANGE));
    if (list.length < GROUP_MIN) { f.actor.notes.push('fewSitters'); return; }
    // The last frame is for somebody in particular.
    if (f.film <= 1) { f.actor.notes.push('lastFrame'); return; }
    const photo: PhotoRecord = { kind: 'group', cam, tick: t, epoch: this.epoch, subject: 0, animals: this.posed(list), labels: [], sp: list[0].sp, c: this.rng.int(1000) }, labels = this.unnoticed(list);
    f.film--; f.groupAt = t + GROUP_EVERY; f.shotAt = t + SHOT_COOLDOWN; f.focusId = f.focusT = 0;
    this.photos.push({ ...photo, labels }); this.groupShots.push({ of: list.length, n: labels.length, photo });
    this.emit({ e: 'group', x: f.b.x, z: f.b.z }); this.onMiss();
  }
  /** Animals as the farmer saw them at a (slightly) past moment. */
  private seenAt(v: number): Target[] {
    const fr = this.frames, last = fr[fr.length - 1];
    const q = clamp(v, this.tick - MAX_REWIND, this.tick);
    let i = fr.length - 1;
    while (i > 0 && fr[i - 1].tick >= q) i--;
    const hi = fr[i], lo = fr[Math.max(0, i - 1)];
    if (hi === lo || q >= last.tick) return last.list;
    const k = clamp((q - lo.tick) / (hi.tick - lo.tick), 0, 1);
    const old = new Map(lo.list.map((a) => [a.id, a]));
    const out: Target[] = [];
    for (const b of hi.list) {
      const a = old.get(b.id);
      // Already caught animals are not targets even if the past says otherwise.
      if (this.ids.get(b.id)?.caughtAt !== -1) continue;
      out.push(a ? { id: b.id, sp: k < 0.5 ? a.sp : b.sp, size: b.size, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: lerpAngle(a.yaw, b.yaw, k) } : b);
    }
    return out;
  }

  private readonly fIn: FarmerInput = { mx: 0, mz: 0, run: false, aim: false, yaw: 0, pitch: 0, use: false };
  private stepFarmer(t: number): void {
    const f = this.farmer;
    if (!f) return;
    const m = this.next(f.actor);
    if (!this.hunting) { f.b.vx = f.b.vz = 0; if (!this.farmerOut) f.b.yaw = this.map.farmerStart.yaw; return; }
    const o = this.fIn, mv = (m.b & B.move) !== 0;
    o.mx = mv ? Math.sin(m.m) : 0; o.mz = mv ? Math.cos(m.m) : 0;
    o.run = (m.b & B.run) !== 0; o.aim = (m.b & B.aim) !== 0; o.yaw = m.y; o.pitch = m.p; o.use = (m.b & B.use) !== 0;
    this.env.selfId = 0;
    const did = stepFarmer(f.b, o, this.env);
    if (did === 'off') this.mark('bike', 0, 1, f.b.x, f.b.z, wrap(f.b.yaw));
    else if (did === 'fix') { const i = this.map.traps.findIndex((p, k) => this.props.askew[k] && dist(p.x, p.z, f.b.x, f.b.z) < USE_REACH); if (i >= 0) this.mark('trap', i, 0, this.map.traps[i].x, this.map.traps[i].z); }

    const jammed = t < f.jamUntil;
    // From up there one can see everything and prove nothing.
    if (!f.b.aim || f.b.up > 0 || jammed || t < f.shotAt) { f.focusId = 0; f.focusT = 0; return; }
    const seen = this.seenAt(m.v);
    const scene = { map: this.map, solids: this.props.solids(clamp(m.v, t - MAX_REWIND, t), this.epoch, this.past), clouds: this.clouds };
    if (m.b & B.call) { this.portraitOf(f, seen, scene, t); return; }
    const id = pickTarget(scene, seen, f.b.x, EYE, f.b.z, aimDir(f.b.yaw, f.b.pitch), f.focusId);
    if (id && id === f.focusId) f.focusT = Math.min(FOCUS_TICKS, f.focusT + 1);
    else { f.focusId = id; f.focusT = id ? 1 : 0; }
    if ((m.b & B.shoot) && id && f.focusT >= FOCUS_TICKS) this.shoot(f, id, seen, scene, t);
  }

  private shoot(f: FarmerState, id: number, seen: Target[], scene: Scene, t: number): void {
    const a = this.ids.get(id);
    if (!a || a.caughtAt >= 0) return;
    const cam: CamPose = { x: f.b.x, y: EYE, z: f.b.z, yaw: f.b.yaw, pitch: f.b.pitch, fov: FOV_AIM };
    const ok = a.owner !== null, c = this.rng.int(1000);
    const labels: PhotoRecord['labels'] = [];
    for (const p of this.actors.values()) {
      if (p.role !== 'hider' || !p.animal || p.caughtAt >= 0) continue;
      if (ok && p.animal.id === id) { labels.push({ id, name: p.name }); continue; }
      const s = seen.find((q) => q.id === p.animal!.id);
      if (!ok && s && inPicture(scene, seen, cam, s)) { labels.push({ id: s.id, name: p.name }); p.stats.extra++; }
    }
    f.shots++; f.focusId = 0; f.focusT = 0;
    this.photos.push({ kind: ok ? 'caught' : 'wrong', cam, tick: t, epoch: this.epoch, subject: id, animals: this.posed(seen), labels, sp: a.b.sp, c });
    if (ok) {
      const who = a.owner!;
      f.shotAt = t + SHOT_COOLDOWN;
      this.capture(who, t);
      this.emit({ e: 'shot', ok: true, id, sp: a.b.sp, cam, c, name: who.name, left: this.left() });
      this.onCaught(who);
    } else {
      f.misses++; f.film--; f.jamLen = JAM_TICKS; f.jamUntil = f.shotAt = t + f.jamLen;
      this.emit({ e: 'shot', ok: false, id, sp: a.b.sp, cam, c, name: '', left: this.left() });
      a.mind!.interrupt();
      if (a.b.act !== Act.Hop) { a.b.act = Act.Stare; a.b.actT = 0; a.b.idle = 0; a.b.yaw = lerpAngle(a.b.yaw, yawTo(a.b.x, a.b.z, f.b.x, f.b.z), 0.5); this.stares.set(a.id, t); }
      this.stir('scatter', a.b.x, a.b.z, SCATTER_RADIUS, a.id);
      this.onMiss();
    }
  }
  private readonly stares = new Map<number, number>();
  /** The innocent keeps its nose pointed at the lens for the whole awkward pause. */
  private stepStares(): void {
    const f = this.farmer;
    if (!f) return;
    for (const id of this.stares.keys()) {
      const a = this.ids.get(id);
      if (!a || a.b.act !== Act.Stare) { this.stares.delete(id); continue; }
      a.b.yaw = wrap(a.b.yaw + clamp(wrap(yawTo(a.b.x, a.b.z, f.b.x, f.b.z) - a.b.yaw), -0.35, 0.35));
    }
  }

  private posed(seen: readonly Target[]): PhotoAnimal[] {
    return seen.map((s) => {
      const a = this.ids.get(s.id)!;
      return { id: s.id, sp: s.sp, coat: a.coat, size: a.size, x: s.x, y: s.y, z: s.z, yaw: s.yaw, act: a.b.act, actT: Math.min(255, a.b.actT), speed: a.b.speed, mud: a.b.mud > 0, swim: a.b.swim, mouth: a.b.mouth };
    });
  }

  private capture(who: Actor, t: number): void {
    who.caughtAt = t;
    const a = who.animal;
    if (a) { a.caughtAt = t; a.b.act = Act.Caught; a.b.actT = 0; a.b.speed = a.b.vx = a.b.vz = 0; a.b.call = 0; a.b.mouth = 0; if (a.b.y < 0 && !a.b.swim) a.b.y = 0; }
    if (who.gone) return;
    who.ghost = { x: a?.b.x ?? 0, z: a?.b.z ?? 0, yaw: a?.b.yaw ?? 0, work: 0, workT: 0, pulled: 0 }; who.haunt = t + T(this.rng.range(20, 34));
    // What only a body can do is let go: nobody has to wallow any more, or to be followed.
    for (const j of who.jobs) if (!j.done) { if (j.k === 'flock') j.at = j.at.filter((id) => id !== HERD_SPOT.id); else if (j.k === 'mud' && j.at.length === j.all.length) j.at.shift(); }
  }
  /** Reconnect window ran out. */
  forfeit(pid: string): void {
    const a = this.actors.get(pid);
    if (!a || a.role !== 'hider' || a.gone) return;
    a.gone = true; a.ghost = null; if (a.caughtAt < 0) this.capture(a, this.tick);
  }
  /** How many of them the Farmer has on film. Somebody who went home does not count. */
  got(): number { let n = 0; for (const a of this.actors.values()) if (a.role === 'hider' && a.caughtAt >= 0 && !a.gone) n++; return n; }
  left(): number { let n = 0; for (const a of this.actors.values()) if (a.role === 'hider' && a.caughtAt < 0) n++; return n; }

  grain(pid: string, x: number, z: number): boolean {
    const f = this.farmer;
    if (!f || f.actor.pid !== pid || !this.hunting || this.tick < f.grainAt) return false;
    const d = dist(f.b.x, f.b.z, x, z), k = Math.min(1, GRAIN_RANGE / (d || 1));
    const gx = f.b.x + (x - f.b.x) * k, gz = f.b.z + (z - f.b.z) * k;
    const bd = this.map.bounds;
    const px = clamp(gx, bd.x0 + 0.3, bd.x1 - 0.3), pz = clamp(gz, bd.z0 + 0.3, bd.z1 - 0.3);
    if (f.b.ride || f.b.up > 0 || !clearLine(this.map, this.env.solids, [], DUST_RADIUS, f.b.x, EYE, f.b.z, px, 0.5, pz, true)) return false;
    f.grainAt = this.tick + GRAIN_COOLDOWN; f.throwAt = this.tick;
    const p = this.pile('grain', px, pz, this.tick + GRAIN_LIFE);
    this.emit({ e: 'grain', id: p.id, x: px, z: pz, fx: f.b.x, fz: f.b.z, until: p.until });
    this.stir('grain', px, pz, GRAIN_NOTICE);
    return true;
  }

  // ------------------------------------------------------------ cards
  /** Returns true when the card was spent. Anything invalid is free. */
  useCard(pid: string, x?: number, z?: number): boolean {
    const p = this.actors.get(pid);
    if (!p || !p.card || p.cardUsed || !this.hunting || p.caughtAt >= 0) return false;
    const t = this.tick, a = p.animal, f = this.farmer;
    const fail = (n: Actor['notes'][number]): false => { p.notes.push(n); return false; };
    switch (p.card) {
      case 'echo': {
        if (!a || x === undefined || z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return fail('echoFar');
        if (dist(a.b.x, a.b.z, x, z) > ECHO_RANGE) return fail('echoFar');
        const eye = a.b.y + SPEC[a.b.sp].camY;
        if (!clearLine(this.map, this.env.solids, [], DUST_RADIUS, a.b.x, eye, a.b.z, x, 0.35, z, true)) return fail('echoFar');
        const n = ALL_SPECIES.length, from = this.rng.int(n) as Species, to = ((from + 1 + this.rng.int(n - 1)) % n) as Species;
        this.emit({ e: 'morph', x, z, a: from, b: to }, x, z, MORPH_HEAR + 3);
        break;
      }
      case 'entourage': {
        if (!a) return false;
        // Their own kind first. If there is hardly any, whoever is nearby and no bigger comes along.
        const size = SPEC[a.b.sp].radius * 1.15, own = (o: Animal): number => (o.b.sp === a.b.sp ? 0 : 100);
        const pals = this.animals.filter((o) => o.mind && !o.owner && o.caughtAt < 0 && o.b.act !== Act.Stare && o.b.y < 0.3 && !o.b.swim && (o.b.sp === a.b.sp || SPEC[o.b.sp].radius <= size) && dist(o.b.x, o.b.z, a.b.x, a.b.z) <= ENTOURAGE_RANGE)
          .sort((m, n) => own(m) + dist(m.b.x, m.b.z, a.b.x, a.b.z) - own(n) - dist(n.b.x, n.b.z, a.b.x, a.b.z)).slice(0, ENTOURAGE_MAX);
        if (!pals.length) return fail('noFriends');
        pals.forEach((o, i) => o.mind!.tail(a.id, ENTOURAGE_TICKS, i));
        p.entourage = t + ENTOURAGE_TICKS;
        break;
      }
      case 'hayfever':
        if (!a) return false;
        this.clouds.push({ x: a.b.x, z: a.b.z, until: t + DUST_TICKS });
        this.emit({ e: 'dust', x: a.b.x, z: a.b.z, until: t + DUST_TICKS });
        this.emit({ e: 'sneeze', x: a.b.x, z: a.b.z }, a.b.x, a.b.z, 22);
        break;
      case 'quickfix':
        if (!f || f.actor !== p || t >= f.jamUntil) return fail('noJam');
        f.jamUntil = f.shotAt = t; f.focusId = f.focusT = 0;
        this.emit({ e: 'fixed' });
        break;
      case 'bow': {
        if (!f || f.actor !== p || f.b.ride || f.b.up > 0) return fail('noBow');
        const d = aimDir(f.b.yaw, f.b.pitch), seen = this.seenAt(t), wall = { map: this.map, solids: this.env.solids, clouds: this.clouds };
        // Whoever is in front of the nose, or next to where it points.
        const id = pickTarget(wall, seen, f.b.x, EYE, f.b.z, d, 0) || (seen.filter((o) => { const r = dist(o.x, o.z, f.b.x, f.b.z); return r < BOW_RANGE && Math.abs(wrap(yawTo(f.b.x, f.b.z, o.x, o.z) - f.b.yaw)) * r < 0.9 && clearLine(this.map, this.env.solids, this.clouds, DUST_RADIUS, f.b.x, EYE, f.b.z, o.x, o.y + 0.4, o.z); }).sort((m, n) => dist(m.x, m.z, f.b.x, f.b.z) - dist(n.x, n.z, f.b.x, f.b.z))[0]?.id ?? 0);
        const a2 = id ? this.ids.get(id) : undefined;
        if (!a2) return fail('noBow');
        this.tie(id, a2.b.x, a2.b.z, t + BOW_TICKS);
        break;
      }
      case 'quitting':
        if (!f || f.actor !== p) return false;
        this.emit({ e: 'quit', x: f.b.x, z: f.b.z });
        this.stir('quit', f.b.x, f.b.z, QUIT_RANGE);
        break;
    }
    p.cardUsed = true;
    return true;
  }

  // ------------------------------------------------------------ what each person may know
  /** Call once per tick after step(): drains events and keeps stares honest. */
  drain(): Ev[] { this.stepStares(); const e = this.events; this.events = []; return e; }

  ears(pid: string): { x: number; z: number } | null {
    const p = this.actors.get(pid);
    if (!p) return null;
    if (p.ghost) return p.ghost;
    if (p.role === 'hider' && p.caughtAt < 0 && p.animal) return p.animal.b;
    return this.farmer ? this.farmer.b : p.animal ? p.animal.b : null;
  }
  eventsFor(pid: string, evs: readonly Ev[]): WorldEvent[] {
    const e = this.ears(pid), out: WorldEvent[] = [];
    for (const v of evs) if (!v.r || (e && dist(e.x, e.z, v.x, v.z) <= v.r)) out.push(v.ev);
    return out;
  }

  /** Every animal as anybody may see it. Made once per tick and never changed afterwards. */
  herd(): SnapAnimal[] { return this.animals.map((a) => ({ id: a.id, sp: a.b.sp, coat: a.coat, size: a.size, x: a.b.x, y: a.b.y, z: a.b.z, yaw: a.b.yaw, speed: a.b.speed, act: a.b.act, actT: Math.min(255, a.b.actT), call: a.b.call, hush: a.hush, mud: a.b.mud > 0, swim: a.b.swim, mouth: a.b.mouth })); }

  /** `blind`: darkroom or waiting room. Only the clock gets through. */
  snapshotFor(pid: string, blind: boolean, herd: SnapAnimal[] = this.herd()): Snapshot {
    const p = this.actors.get(pid), f = this.farmer;
    const s: Snapshot = { tick: this.tick, ack: p?.ack ?? 0, queue: p?.queue.length ?? 0, farmer: null, animals: [], selfAnimal: null, selfFarmer: null, selfGhost: null, focusId: 0, focusT: 0 };
    if (blind) return s;
    if (f && this.farmerOut) s.farmer = { x: f.b.x, z: f.b.z, yaw: f.b.yaw, pitch: f.b.pitch, speed: Math.hypot(f.b.vx, f.b.vz), aim: f.b.aim, jam: this.tick < f.jamUntil, throwT: clamp(this.tick - f.throwAt, 0, 255), ride: f.b.ride, up: f.b.up };
    s.animals = herd;
    if (p?.role === 'hider' && p.animal && p.caughtAt < 0) s.selfAnimal = p.animal.b;
    if (p?.ghost) s.selfGhost = p.ghost;
    if (p?.role === 'farmer' && f) { s.selfFarmer = f.b; s.focusId = f.focusId; s.focusT = f.focusT; }
    return s;
  }

  meFor(pid: string, role: Role): MeMsg {
    const p = this.actors.get(pid), a = p?.animal ?? null, f = this.farmer;
    const mine = f && f.actor === p ? f : null;
    let hunger: 0 | 1 | 2 = 0, food: 0 | 1 | 2 = 0;
    if (a && p!.caughtAt < 0) {
      if (this.hungerOn) { const h = (this.tick - a.ate) / (SPEC[a.b.sp].full ?? 1); hunger = h >= HUNGER_GROWL ? 2 : h >= HUNGER_WARN ? 1 : 0; }
      const spot = this.foodAt(a);
      food = !spot ? 0 : spot.id === a.spot && this.hungerOn ? 2 : 1;
    }
    return {
      t: 'me', role, animal: a && p!.caughtAt < 0 ? a.id : 0, picked: !!a, card: p?.card ?? null, cardUsed: p?.cardUsed ?? false, hunger, food,
      jamUntil: mine?.jamUntil ?? 0, jamLen: mine?.jamLen ?? 0, shotAt: mine?.shotAt ?? 0, grainAt: mine?.grainAt ?? 0, groupAt: mine?.groupAt ?? 0, hand: p?.hand ?? null, entourage: p?.entourage ?? 0,
      jobs: role === 'hider' || role === 'spectator' ? (p?.jobs ?? []).map((j) => ({ k: j.k, at: nextAt(j), left: j.at.length, of: j.all.length, done: j.done })) : [],
      prank: p?.prank ?? null,
    };
  }

  canMorph(a: Animal, to: Species): boolean { return morphBlock(a.b, to, this.env) === ''; }

  /** Is the bite this species takes the one that fills it? Exposed for bots and tests. */
  static eats(sp: Species, act: number): boolean { return act === eatActId(sp); }

  // ------------------------------------------------------------ cards, before the hunt
  /** Two from the pile. One of them goes back. */
  dealCards(pid: string, from: readonly CardId[]): void { const a = this.actors.get(pid); if (a) { const [x, y] = this.rng.shuffle([...from]); a.hand = [x, y]; a.card = a.bot ? this.rng.pick([x, y]) : x; if (a.bot) a.hand = null; } }
  keep(pid: string, i: number): void { const a = this.actors.get(pid); if (a?.hand && !this.hunting && (i === 0 || i === 1)) { a.card = a.hand[i]; } }

  // ------------------------------------------------------------ the last picture
  /** The evening on one strip: where somebody was in the picture unnoticed first, then the rest, in the order in which they were taken. */
  strip(): PhotoRecord[] {
    const worth = (p: PhotoRecord): number => p.labels.length * (p.kind === 'caught' ? 1 : 3) + (p.kind === 'caught' ? 2 : p.kind === 'trap' ? -1 : 0);
    const own = [...this.photos].sort((a, b) => worth(b) - worth(a)), box = [...this.lucky].sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(STRIP_TRAPS, STRIP - own.length));
    const near = (p: PhotoRecord): PhotoRecord => ({ ...p, animals: p.animals.filter((a) => { const d = dist(a.x, a.z, p.cam.x, p.cam.z); return d < 3 || (d < 34 && Math.abs(wrap(yawTo(p.cam.x, p.cam.z, a.x, a.z) - p.cam.yaw)) < 0.9); }) });
    return [...own.slice(0, STRIP - Math.min(box.length, STRIP_TRAPS)), ...box].slice(0, STRIP).sort((a, b) => a.tick - b.tick).map(near);
  }
  finalPhoto(): PhotoRecord | null {
    let best: PhotoRecord | null = null;
    for (const p of this.photos) if (p.kind === 'wrong' && p.labels.length && (!best || p.labels.length >= best.labels.length)) best = p;
    if (best) return best;
    for (let i = this.photos.length - 1; i >= 0; i--) if (this.photos[i].kind === 'caught') return this.photos[i];
    return this.portrait();
  }

  /** Nobody was photographed: the survivor sits for one. */
  private portrait(): PhotoRecord | null {
    const who = this.rng.shuffle([...this.actors.values()].filter((a) => a.role === 'hider' && a.caughtAt < 0 && a.animal));
    const now = this.frames[this.frames.length - 1]?.list ?? [];
    for (const p of who) {
      const a = p.animal!, me = now.find((n) => n.id === a.id);
      if (!me) continue;
      const s = SPEC[a.b.sp];
      for (let i = 0; i < 16; i++) {
        const yaw = a.b.yaw + 0.5 + (i * Math.PI) / 8, d = s.camD * 0.74, y = s.camY * 1.25;
        const cam: CamPose = { x: a.b.x + Math.sin(yaw) * d, y: a.b.y + y, z: a.b.z + Math.cos(yaw) * d, yaw: wrap(yaw + Math.PI), pitch: -Math.atan2(y - SPEC[a.b.sp].camY * 0.75, d), fov: 40 };
        const scene = { map: this.map, solids: this.env.solids, clouds: [] };
        if (!clearLine(this.map, this.env.solids, [], 0, cam.x, cam.y, cam.z, a.b.x, a.b.y + 0.4, a.b.z) || !inPicture(scene, now, cam, me)) continue;
        return { kind: 'survivor', cam, tick: this.tick, epoch: this.epoch, subject: a.id, animals: this.posed(now), labels: [{ id: a.id, name: p.name }], sp: a.b.sp, c: this.rng.int(1000) };
      }
    }
    return null;
  }
}
