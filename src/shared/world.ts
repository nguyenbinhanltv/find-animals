// The authoritative farm: bodies, minds, cart, food, focus, photographs and cards.
// It knows who owns which animal; nothing in here leaves the server except through
// snapshotFor / eventsFor / meFor.
import {
  CART_FIRST, CART_EVERY, CART_SPILLS, CART_TRAVEL, CAUGHT_LINGER, DUST_RADIUS, DUST_TICKS, ECHO_RANGE,
  ENTOURAGE_MAX, ENTOURAGE_RANGE, ENTOURAGE_TICKS, EYE, FOCUS_TICKS, FOV_AIM, GRAIN_COOLDOWN, GRAIN_LIFE, GRAIN_NOTICE,
  GRAIN_RANGE, HISTORY_TICKS, HUNGER_EVERY, HUNGER_GROWL, HUNGER_WARN, INPUT_BUFFER_MAX, SILENCE_TICKS, AWAY_TICKS, CHAT_EVERY, CHAT_MAX, JAM_TICKS, MAX_REWIND,
  MORPH_HEAR, QUIT_RANGE, SCATTER_RADIUS, SHOT_COOLDOWN, SPILL_LIFE, T,
} from './constants.ts';
import { makeBody, morphBlock, NO_INPUT, stepAnimal, stepFarmer, type AnimalBody, type AnimalInput, type FarmerBody, type FarmerInput, type Neighbor, type StepEnv } from './body.ts';
import { cartCollider, cartPose, clearLine, newCart, type Cloud } from './collide.ts';
import { ALL_MASK, cartPoint, type Collider, type FarmMap, type FoodSpot } from './map.ts';
import { clamp, dist, lerp, lerpAngle, Rng, wrap, yawTo } from './math.ts';
import { getNav, navClass } from './nav.ts';
import { Mind, type Stimulus } from './npc.ts';
import { B, type CamPose, type CardId, type InputMsg, type MeMsg, type PhotoAnimal, type PhotoRecord, type Role, type SnapAnimal, type Snapshot, type WorldEvent } from './protocol.ts';
import { aimDir, inPicture, pickTarget, type Target } from './sight.ts';
import { Act, ALL_SPECIES, COATS, eatActId, hushTicks, SPEC, type Species } from './species.ts';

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
  caughtAt: number; gone: boolean;
  queue: InputMsg[]; last: InputMsg; ack: number; seen: number;
  /** Ticks since anything arrived. */
  dry: number;
  /** Nobody is holding the reins; how many ticks the animal may still manage by itself. */
  away: boolean; alone: number;
  entourage: number;
  /** One-off notes for the owner. */
  notes: ('cardFail' | 'echoFar' | 'noFriends' | 'noJam' | 'sameFood')[];
}

export interface FarmerState {
  actor: Actor; b: FarmerBody;
  focusId: number; focusT: number;
  jamUntil: number; shotAt: number; grainAt: number; throwAt: number;
  shots: number; misses: number;
  /** How long the current jam lasts. */
  jamLen: number;
  /** Frames left for mistakes. */
  film: number;
}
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
  events: Ev[] = [];
  /** Set by the room. */
  onCaught: (a: Actor) => void = () => {};
  onMiss: () => void = () => {};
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
  private readonly cart = newCart();
  /** Where the cart was when the farmer pressed the shutter. */
  private readonly pastCart = newCart();

  constructor(readonly map: FarmMap, seed: number) {
    this.rng = new Rng(seed);
    this.pool = this.rng.shuffle(Array.from({ length: 250 }, (_, i) => i + 1));
    this.env = { map, cart: null, others: this.near, selfId: 0, freeMorph: false };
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

  /** Every species is present, but never in a head-count worth memorising. */
  populate(total: number): void {
    const per = Math.floor(total / 4), count = [per, per, per, per];
    for (let i = 0; i < per; i++) { const a = this.rng.int(4), b = this.rng.int(4); if (count[a] > Math.max(3, per - 2) && count[b] < per + 2) { count[a]--; count[b]++; } }
    for (let i = total - per * 4; i > 0; i--) count[this.rng.int(4)]++;
    for (const sp of ALL_SPECIES) {
      const homes = this.rng.shuffle([...this.map.food.filter((f) => f.mask & (1 << sp)).map((f) => ({ x: f.x, z: f.z })), ...this.map.rests]);
      let left = count[sp], h = 0;
      while (left > 0) {
        const c = homes[h++ % homes.length], n = Math.min(left, 1 + this.rng.int(3));
        for (let i = 0; i < n; i++) {
          const p = this.freeSpot(sp, c.x, c.z, 0.4, 3) ?? this.freeSpot(sp, 0, 2, 0, 9);
          if (p) { const a = this.add(sp, p.x, p.z, new Mind(this.rng.int(1e9)), null); a.ate = this.tick - this.rng.int(HUNGER_WARN); }
        }
        left -= n;
      }
    }
  }

  addActor(pid: string, name: string, role: 'hider' | 'farmer', bot: boolean, film = Infinity): Actor {
    const a: Actor = { pid, name, bot, role, animal: null, card: null, cardUsed: false, caughtAt: -1, gone: false, queue: [], last: { ...EMPTY_INPUT }, ack: 0, seen: 0, dry: 0, away: false, alone: AWAY_TICKS, entourage: 0, notes: [] };
    this.actors.set(pid, a);
    if (role === 'farmer') {
      const s = this.map.farmerStart;
      this.farmer = { actor: a, b: { x: s.x, z: s.z, vx: 0, vz: 0, yaw: s.yaw, pitch: -0.1, aim: false }, focusId: 0, focusT: 0, jamUntil: 0, shotAt: 0, grainAt: 0, throwAt: -99, shots: 0, misses: 0, jamLen: 0, film };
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

  startHunt(): void {
    this.hunting = this.farmerOut = this.hungerOn = true; this.epoch = this.tick;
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
    if (p.animal) p.animal.mind = on && p.alone > 0 && !this.freeMorph && p.caughtAt < 0 ? new Mind(this.rng.int(1e9)) : null;
  }
  /** A reloaded client counts from one again. */
  resetInput(pid: string): void { const a = this.actors.get(pid); if (a) { a.queue.length = 0; a.seen = a.ack = 0; a.last = { ...a.last, b: 0, k: -1, s: 0 }; } }

  /** Somebody is talking. To everybody around it looks and sounds like an animal muttering to itself, which they all do. */
  talk(pid: string): void { const a = this.actors.get(pid)?.animal; if (a && a.caughtAt < 0) a.chat = Math.max(a.chat, this.tick + TALK_TAIL); }

  // ------------------------------------------------------------ simulation
  private emit(ev: WorldEvent, x = 0, z = 0, r = 0): void { this.events.push({ ev, x, z, r }); }
  private stir(what: Stimulus, x: number, z: number, radius: number, except = 0): void {
    for (const a of this.animals) {
      if (!a.mind || a.caughtAt >= 0 || a.id === except) continue;
      const d = dist(a.b.x, a.b.z, x, z);
      if (d <= radius) a.mind.notice(this, a, what, x, z, d);
    }
  }

  step(): void {
    const t = ++this.tick;
    this.stepCart(t);
    for (let i = this.piles.length - 1; i >= 0; i--) if (t >= this.piles[i].until) { this.emit({ e: 'eaten', id: this.piles[i].id }); this.piles.splice(i, 1); }
    for (let i = this.clouds.length - 1; i >= 0; i--) if (t >= this.clouds[i].until) this.clouds.splice(i, 1);

    const near = this.near; near.length = 0;
    for (const a of this.animals) if (a.caughtAt < 0) near.push({ id: a.id, x: a.b.x, z: a.b.z, y: a.b.y, r: SPEC[a.b.sp].radius });
    if (this.farmer && this.farmerOut) near.push({ id: 0, x: this.farmer.b.x, z: this.farmer.b.z, y: 0, r: 0.3 });
    this.env.cart = this.cart; this.env.freeMorph = this.freeMorph;

    for (const a of [...this.animals]) this.stepOne(a, t);
    this.frames.push({ tick: t, list: this.animals.filter((a) => a.caughtAt < 0).map((a) => ({ id: a.id, sp: a.b.sp, size: a.size, x: a.b.x, y: a.b.y, z: a.b.z, yaw: a.b.yaw })) });
    if (this.frames.length > HISTORY_TICKS) this.frames.shift();
    this.stepFarmer(t);
  }

  private stepCart(t: number): void {
    const c = t - this.epoch;
    const pose = cartPose(Number.isFinite(c) ? c : -1);
    cartCollider(pose, this.cart);
    if (!(c >= CART_FIRST)) return;
    const k = (c - CART_FIRST) % CART_EVERY;
    if (k === 0) { this.emit({ e: 'bell' }); const mid = cartPoint(0.5); this.stir('bell', mid.x, mid.z, 26); }
    for (const f of CART_SPILLS) if (k === Math.round(f * CART_TRAVEL)) {
      const side = this.rng.chance(0.5) ? 1 : -1;
      const x = pose.x + Math.cos(pose.yaw) * 1.35 * side, z = pose.z - Math.sin(pose.yaw) * 1.35 * side;
      const p = this.pile('spill', x, z, t + SPILL_LIFE + this.rng.int(T(4)));
      this.emit({ e: 'spill', id: p.id, x, z, until: p.until });
      this.stir('spill', x, z, 15);
    }
  }
  private pile(kind: Pile['kind'], x: number, z: number, until: number): Pile {
    const id = ++this.pileSeq;
    const p: Pile = { id, kind, x, z, until, food: { id: 1000 + id, kind, x, z, r: 1.5, mask: ALL_MASK } };
    this.piles.push(p);
    return p;
  }

  private readonly aIn: AnimalInput = { ...NO_INPUT };
  private stepOne(a: Animal, t: number): void {
    if (a.caughtAt >= 0) { a.b.actT++; if (t - a.caughtAt > CAUGHT_LINGER) this.drop(a); return; }
    let inp: AnimalInput;
    if (a.owner && !a.mind) {
      const m = this.next(a.owner), o = this.aIn, mv = (m.b & B.move) !== 0;
      o.mx = mv ? Math.sin(m.m) : 0; o.mz = mv ? Math.cos(m.m) : 0;
      o.run = (m.b & B.run) !== 0; o.act1 = (m.b & B.act1) !== 0; o.act2 = (m.b & B.act2) !== 0; o.call = (m.b & B.call) !== 0; o.morph = m.k;
      inp = o;
    } else {
      inp = a.mind!.think(this, a);
      if (a.owner?.away && --a.owner.alone <= 0) a.mind = null;
    }

    const from = a.b.sp;
    this.env.selfId = a.id;
    const out = stepAnimal(a.b, inp, this.env);
    if (out.morphStart) this.emit({ e: 'morph', x: a.b.x, z: a.b.z, a: from, b: a.b.morphTo }, a.b.x, a.b.z, MORPH_HEAR + 3);
    if (out.finished && out.finished === SPEC[a.b.sp].eat) this.eat(a, t);
    this.murmur(a, t);
    if (this.hungerOn) {
      const h = t - a.ate;
      if (h < HUNGER_GROWL) a.growl = 0;
      else if (h >= HUNGER_GROWL + a.growl * HUNGER_EVERY) { a.growl = Math.floor((h - HUNGER_GROWL) / HUNGER_EVERY) + 1; this.emit({ e: 'growl', x: a.b.x, z: a.b.z }, a.b.x, a.b.z, 16); }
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

  // ------------------------------------------------------------ farmer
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

  private readonly fIn: FarmerInput = { mx: 0, mz: 0, run: false, aim: false, yaw: 0, pitch: 0 };
  private stepFarmer(t: number): void {
    const f = this.farmer;
    if (!f) return;
    const m = this.next(f.actor);
    if (!this.hunting) { f.b.vx = f.b.vz = 0; if (!this.farmerOut) f.b.yaw = this.map.farmerStart.yaw; return; }
    const o = this.fIn, mv = (m.b & B.move) !== 0;
    o.mx = mv ? Math.sin(m.m) : 0; o.mz = mv ? Math.cos(m.m) : 0;
    o.run = (m.b & B.run) !== 0; o.aim = (m.b & B.aim) !== 0; o.yaw = m.y; o.pitch = m.p;
    this.env.selfId = 0;
    stepFarmer(f.b, o, this.env);

    const jammed = t < f.jamUntil;
    if (!f.b.aim || jammed || t < f.shotAt) { f.focusId = 0; f.focusT = 0; return; }
    const seen = this.seenAt(m.v);
    const cart = cartCollider(cartPose(clamp(m.v, t - MAX_REWIND, t) - this.epoch), this.pastCart);
    const scene = { map: this.map, cart, clouds: this.clouds };
    const id = pickTarget(scene, seen, f.b.x, EYE, f.b.z, aimDir(f.b.yaw, f.b.pitch), f.focusId);
    if (id && id === f.focusId) f.focusT = Math.min(FOCUS_TICKS, f.focusT + 1);
    else { f.focusId = id; f.focusT = id ? 1 : 0; }
    if ((m.b & B.shoot) && id && f.focusT >= FOCUS_TICKS) this.shoot(f, id, seen, scene, t);
  }

  private shoot(f: FarmerState, id: number, seen: Target[], scene: { map: FarmMap; cart: Collider | null; clouds: readonly Cloud[] }, t: number): void {
    const a = this.ids.get(id);
    if (!a || a.caughtAt >= 0) return;
    const cam: CamPose = { x: f.b.x, y: EYE, z: f.b.z, yaw: f.b.yaw, pitch: f.b.pitch, fov: FOV_AIM };
    const ok = a.owner !== null, c = this.rng.int(1000);
    const labels: PhotoRecord['labels'] = [];
    for (const p of this.actors.values()) {
      if (p.role !== 'hider' || !p.animal || p.caughtAt >= 0) continue;
      if (ok && p.animal.id === id) { labels.push({ id, name: p.name }); continue; }
      const s = seen.find((q) => q.id === p.animal!.id);
      if (!ok && s && inPicture(scene, seen, cam, s)) labels.push({ id: s.id, name: p.name });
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
      return { id: s.id, sp: s.sp, coat: a.coat, size: a.size, x: s.x, y: s.y, z: s.z, yaw: s.yaw, act: a.b.act, actT: Math.min(255, a.b.actT), speed: a.b.speed, mud: a.b.mud > 0, swim: a.b.swim };
    });
  }

  private capture(who: Actor, t: number): void {
    who.caughtAt = t;
    const a = who.animal;
    if (a) { a.caughtAt = t; a.b.act = Act.Caught; a.b.actT = 0; a.b.speed = a.b.vx = a.b.vz = 0; a.b.call = 0; }
  }
  /** Reconnect window ran out. */
  forfeit(pid: string): void {
    const a = this.actors.get(pid);
    if (!a || a.role !== 'hider' || a.caughtAt >= 0) return;
    a.gone = true; this.capture(a, this.tick);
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
    if (!clearLine(this.map, this.cart, [], DUST_RADIUS, f.b.x, EYE, f.b.z, px, 0.5, pz)) return false;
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
        if (!clearLine(this.map, this.cart, [], DUST_RADIUS, a.b.x, eye, a.b.z, x, 0.35, z)) return fail('echoFar');
        const from = this.rng.int(4) as Species, to = ((from + 1 + this.rng.int(3)) % 4) as Species;
        this.emit({ e: 'morph', x, z, a: from, b: to }, x, z, MORPH_HEAR + 3);
        break;
      }
      case 'entourage': {
        if (!a) return false;
        const pals = this.animals.filter((o) => o.mind && !o.owner && o.caughtAt < 0 && o.b.sp === a.b.sp && o.b.act !== Act.Stare && dist(o.b.x, o.b.z, a.b.x, a.b.z) <= ENTOURAGE_RANGE)
          .sort((m, n) => dist(m.b.x, m.b.z, a.b.x, a.b.z) - dist(n.b.x, n.b.z, a.b.x, a.b.z)).slice(0, ENTOURAGE_MAX);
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
    if (p.role === 'hider' && p.caughtAt < 0 && p.animal) return p.animal.b;
    return this.farmer ? this.farmer.b : p.animal ? p.animal.b : null;
  }
  eventsFor(pid: string, evs: readonly Ev[]): WorldEvent[] {
    const e = this.ears(pid), out: WorldEvent[] = [];
    for (const v of evs) if (!v.r || (e && dist(e.x, e.z, v.x, v.z) <= v.r)) out.push(v.ev);
    return out;
  }

  /** Every animal as anybody may see it. Made once per tick and never changed afterwards. */
  herd(): SnapAnimal[] { return this.animals.map((a) => ({ id: a.id, sp: a.b.sp, coat: a.coat, size: a.size, x: a.b.x, y: a.b.y, z: a.b.z, yaw: a.b.yaw, speed: a.b.speed, act: a.b.act, actT: Math.min(255, a.b.actT), call: a.b.call, hush: a.hush, mud: a.b.mud > 0, swim: a.b.swim })); }

  /** `blind`: darkroom or waiting room. Only the clock gets through. */
  snapshotFor(pid: string, blind: boolean, herd: SnapAnimal[] = this.herd()): Snapshot {
    const p = this.actors.get(pid), f = this.farmer;
    const s: Snapshot = { tick: this.tick, ack: p?.ack ?? 0, queue: p?.queue.length ?? 0, farmer: null, animals: [], selfAnimal: null, selfFarmer: null, focusId: 0, focusT: 0 };
    if (blind) return s;
    if (f && this.farmerOut) s.farmer = { x: f.b.x, z: f.b.z, yaw: f.b.yaw, pitch: f.b.pitch, speed: Math.hypot(f.b.vx, f.b.vz), aim: f.b.aim, jam: this.tick < f.jamUntil, throwT: clamp(this.tick - f.throwAt, 0, 255) };
    s.animals = herd;
    if (p?.role === 'hider' && p.animal && p.caughtAt < 0) s.selfAnimal = p.animal.b;
    if (p?.role === 'farmer' && f) { s.selfFarmer = f.b; s.focusId = f.focusId; s.focusT = f.focusT; }
    return s;
  }

  meFor(pid: string, role: Role): MeMsg {
    const p = this.actors.get(pid), a = p?.animal ?? null, f = this.farmer;
    const mine = f && f.actor === p ? f : null;
    let hunger: 0 | 1 | 2 = 0, food: 0 | 1 | 2 = 0;
    if (a && p!.caughtAt < 0) {
      if (this.hungerOn) { const h = this.tick - a.ate; hunger = h >= HUNGER_GROWL ? 2 : h >= HUNGER_WARN ? 1 : 0; }
      const spot = this.foodAt(a);
      food = !spot ? 0 : spot.id === a.spot && this.hungerOn ? 2 : 1;
    }
    return {
      t: 'me', role, animal: a && p!.caughtAt < 0 ? a.id : 0, picked: !!a, card: p?.card ?? null, cardUsed: p?.cardUsed ?? false, hunger, food,
      jamUntil: mine?.jamUntil ?? 0, jamLen: mine?.jamLen ?? 0, shotAt: mine?.shotAt ?? 0, grainAt: mine?.grainAt ?? 0, entourage: p?.entourage ?? 0,
    };
  }

  canMorph(a: Animal, to: Species): boolean { this.env.cart = this.cart; return morphBlock(a.b, to, this.env) === ''; }

  /** Is the bite this species takes the one that fills it? Exposed for bots and tests. */
  static eats(sp: Species, act: number): boolean { return act === eatActId(sp); }

  // ------------------------------------------------------------ the last picture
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
      const big = a.b.sp >= 2;
      for (let i = 0; i < 16; i++) {
        const yaw = a.b.yaw + 0.5 + (i * Math.PI) / 8, d = big ? 3.1 : 2.2, y = big ? 1.1 : 0.75;
        const cam: CamPose = { x: a.b.x + Math.sin(yaw) * d, y: a.b.y + y, z: a.b.z + Math.cos(yaw) * d, yaw: wrap(yaw + Math.PI), pitch: -Math.atan2(y - SPEC[a.b.sp].camY * 0.75, d), fov: 40 };
        const scene = { map: this.map, cart: this.cart, clouds: [] };
        if (!clearLine(this.map, this.cart, [], 0, cam.x, cam.y, cam.z, a.b.x, a.b.y + 0.4, a.b.z) || !inPicture(scene, now, cam, me)) continue;
        return { kind: 'survivor', cam, tick: this.tick, epoch: this.epoch, subject: a.id, animals: this.posed(now), labels: [{ id: a.id, name: p.name }], sp: a.b.sp, c: this.rng.int(1000) };
      }
    }
    return null;
  }
}
