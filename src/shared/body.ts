// How bodies move. The same function drives humans, NPCs, bots and client prediction,
// so nothing about motion can tell a person from an animal.
import {
  DT, EMERGE_TICKS, FLOCK_NEED, FLOCK_RANGE, MORPH_COOLDOWN, MORPH_TICKS, MUD_TICKS, REST_TICKS, STARE_TICKS, STARTLE_TICKS, USE_REACH,
} from './constants.ts';
import { fits, groundAt, perchAhead, resolveMove } from './collide.ts';
import { byStream, inMud, inWater, onBridge, rotX, rotZ, streamAt, STREAM_HW, type Burrow, type Collider, type FarmMap, type Spot } from './map.ts';
import { clamp, dist, lerp, wrap } from './math.ts';
import { HERD_SPOT, toil, WORK } from './chores.ts';
import type { Props } from './props.ts';
import { Act, bit, BUFFALO, BURROW_IN, BURROW_OUT, BURROW_REACH, BURROW_TICKS, CAT, DOG, FARMER, HOP_REACH, HOP_TICKS, HOP_WIND, isWork, PIG, RABBIT, SHEEP, SPEC, type ActId, type Species } from './species.ts';

export interface AnimalBody {
  sp: Species;
  x: number; y: number; z: number;
  yaw: number; speed: number;
  vx: number; vz: number; vy: number;
  act: ActId; actT: number;
  /** Ticks left in the current call (0 = silent). */
  call: number;
  idle: number; lock: number;
  /** Performance (1 or 2) asked for while lying down or moving; starts once it stands on its feet, still. */
  then: number;
  /** Ticks until the next morph is allowed. */
  morphCd: number;
  morphTo: Species;
  mud: number;
  swim: boolean;
  /** Place where it is working (0 = nowhere), how far it has got, and for how long it has been pulling the right way. */
  work: number; workT: number; pulled: number;
  /** Between the teeth: 0 nothing, 1 a stick, 2 the key. */
  mouth: number; mouthT: number;
  /** Hop arc; for a burrow the way in (t) and the number of the way out (ty). */
  hx: number; hy: number; hz: number; tx: number; ty: number; tz: number;
}

export interface AnimalInput {
  /** World-space direction; zero vector = stand still. */
  mx: number; mz: number;
  run: boolean; act1: boolean; act2: boolean; call: boolean;
  /** -1 or the species to become. */
  morph: number;
  /** Busy paws: held down as long as the work goes on. */
  use: boolean;
  /** Which way it is pulled meanwhile: -1 left, 1 right, as seen from behind. */
  pull: number;
}
export const NO_INPUT: AnimalInput = { mx: 0, mz: 0, run: false, act1: false, act2: false, call: false, morph: -1, use: false, pull: 0 };

export interface Neighbor { id: number; x: number; z: number; r: number; y: number; /** -1 = a person in boots */ sp: number }
export interface StepEnv {
  map: FarmMap;
  tick: number;
  /** Carts and the hay wagon, where they are at this tick. */
  solids: readonly Collider[];
  props: Props;
  /** False while the Farmer is still in the darkroom: nobody starts on a job before the hunt does. */
  work: boolean;
  others: readonly Neighbor[];
  selfId: number;
  /** Lobby: morph as often as you like. */
  freeMorph: boolean;
}

/** What one step did, for sounds and bookkeeping. */
export interface StepOut { morphStart: boolean; morphDone: boolean; finished: 0 | 1 | 2; peak: 0 | 1 | 2; called: boolean; /** id of the place where a job has just been finished */ worked: number }
const out: StepOut = { morphStart: false, morphDone: false, finished: 0, peak: 0, called: false, worked: 0 };

export function makeBody(sp: Species, x: number, z: number, yaw: number): AnimalBody {
  return {
    sp, x, y: 0, z, yaw, speed: 0, vx: 0, vz: 0, vy: 0, act: Act.None, actT: 0, call: 0, idle: 0, lock: 0, then: 0,
    morphCd: 0, morphTo: sp, mud: 0, swim: false, work: 0, workT: 0, pulled: 0, mouth: 0, mouthT: 0, hx: 0, hy: 0, hz: 0, tx: 0, ty: 0, tz: 0,
  };
}

export type MorphBlock = '' | 'same' | 'cooldown' | 'busy' | 'fit' | 'water';
/** Why a morph would be refused right now. Shared so the wheel can warn before committing. */
export function morphBlock(b: AnimalBody, to: Species, env: StepEnv): MorphBlock {
  if (to === b.sp) return 'same';
  if (b.morphCd > 0 && !env.freeMorph) return 'cooldown';
  if (b.act === Act.Morph || b.act === Act.Caught || b.act === Act.Hop || b.act === Act.Stare || b.act === Act.Burrow || b.act === Act.Float) return 'busy';
  const s = SPEC[to];
  if (!s.swims && inWater(b.x, b.z, s.radius * 0.5)) return 'water';
  // Only climbers know how to be on top of things, and goats stay off the high ones.
  if (b.y > 0.1 && (s.climbs ?? 0) < (b.y > 1.08 ? 2 : 1)) return 'fit';
  if (!fits(env.map, b.x, b.z, s.radius, b.y, !!s.swims, false, env.solids)) return 'fit';
  return '';
}

/** Height of a swimming duck's feet. */
export const FLOAT_Y = -0.24;

function begin(b: AnimalBody, act: ActId): void { b.act = act; b.actT = 0; b.idle = 0; if (!isWork(act)) b.work = b.workT = b.pulled = 0; }

/** Where this body could lend a paw right now. Shared, so that the screen offers exactly what would work. */
export function workAt(b: AnimalBody, env: StepEnv): Spot | null {
  let best: Spot | null = null, bd = Infinity;
  if (!env.work) return null;
  for (const s of env.map.spots) {
    const w = WORK[s.kind];
    if (!w || !(w.who & (1 << b.sp)) || (w.high ? b.y < 0.45 : b.y > 0.2) || (w.mouth && !b.mouth) || (b.mouth && (s.kind === 'porch' || s.kind === 'stick'))) continue;
    const at = s.kind === 'wagon' ? env.props.wagon(env.tick) : s;
    if (!at || (s.kind === 'wagon' && env.props.wagon(env.tick)!.moving)) continue;
    const d = dist(b.x, b.z, at.x, at.z);
    if (d <= s.r && d < bd) { bd = d; best = s; }
  }
  if (best || b.sp !== SHEEP || b.y > 0.2) return best;
  let n = b.work === HERD_SPOT.id ? 2 : 0;
  for (const o of env.others) if (o.sp === SHEEP && o.id !== env.selfId && dist(o.x, o.z, b.x, b.z) < FLOCK_RANGE) n++;
  return n >= FLOCK_NEED ? HERD_SPOT : null;
}
/** The hole a rabbit is standing at. */
export function holeAt(b: { x: number; z: number; y: number }, holes: readonly Burrow[]): Burrow | null { return b.y > 0.2 ? null : holes.find((h) => dist(h.x, h.z, b.x, b.z) < BURROW_REACH) ?? null; }
/** Nobody can see it, touch it or photograph it. */
export const buried = (act: number, actT: number): boolean => act === Act.Burrow && actT >= BURROW_IN && actT < BURROW_OUT;
const WALLOWS = bit(PIG, BUFFALO), CARRIES = bit(DOG, CAT);

export function stepAnimal(b: AnimalBody, inp: AnimalInput, env: StepEnv): StepOut {
  out.morphStart = out.morphDone = out.called = false; out.finished = out.peak = out.worked = 0;
  if (b.act === Act.Caught) { b.actT++; b.speed = b.vx = b.vz = 0; return out; }
  // Kicking does not help.
  if (b.act === Act.Float) { b.actT++; b.speed = b.vx = b.vz = b.vy = 0; if (b.morphCd > 0) b.morphCd--; if (b.call > 0) b.call--; if (inp.call && b.call === 0) { b.call = SPEC[b.sp].callTicks; out.called = true; } return out; }

  if (b.morphCd > 0) b.morphCd--;
  if (b.mud > 0) b.mud--;
  if (b.call > 0) b.call--;
  if (b.lock > 0) b.lock--;
  if (b.mouth === 1 && --b.mouthT <= 0) b.mouth = 0;

  const s = SPEC[b.sp];
  const want = inp.mx !== 0 || inp.mz !== 0;
  let held = b.lock > 0;

  // Changing interrupts whatever the wheel did not call busy, lying down included.
  const morphs = inp.morph >= 0 && morphBlock(b, inp.morph as Species, env) === '';
  if (morphs) {
    b.morphTo = inp.morph as Species; b.morphCd = MORPH_COOLDOWN; b.then = b.lock = 0;
    // Feet planted: the spot that was checked is the spot where the new body appears.
    b.speed = b.vx = b.vz = 0;
    begin(b, Act.Morph); held = true; out.morphStart = true;
  } else if (b.act !== Act.None) {
  // --- Current performance ---
    b.actT++;
    switch (b.act) {
      case Act.Morph:
        held = true;
        if (b.actT >= MORPH_TICKS) { b.sp = b.morphTo; b.mud = 0; b.swim = !!SPEC[b.sp].swims && inWater(b.x, b.z); if (!(CARRIES & (1 << b.sp))) b.mouth = 0; begin(b, Act.Emerge); out.morphDone = true; }
        break;
      case Act.Emerge: if (b.actT >= EMERGE_TICKS) begin(b, Act.None); break;
      case Act.Startle: held = true; if (b.actT >= STARTLE_TICKS) { begin(b, Act.None); held = false; } break;
      case Act.Stare: held = true; if (b.actT >= STARE_TICKS) begin(b, Act.None); break;
      case Act.Rest:
        if (want || inp.act1 || inp.act2 || (inp.use && workAt(b, env))) { begin(b, Act.None); b.lock = 5; held = true; b.then = want || inp.use ? 0 : inp.act1 ? 1 : 2; }
        break;
      case Act.Burrow: {
        held = true;
        if (b.actT < BURROW_IN) { const k = b.actT / BURROW_IN; b.x = lerp(b.hx, b.tx, k); b.z = lerp(b.hz, b.tz, k); b.y = -0.7 * k * k; }
        else if (b.actT < BURROW_OUT) {
          b.y = -0.7;
          // The long way goes unseen.
          if (b.actT === (BURROW_IN + BURROW_OUT) >> 1) { const h = env.props.holes[b.ty]; if (h) { b.x = b.hx = h.x; b.z = b.hz = h.z; b.yaw = h.yaw; } }
        } else {
          const k = (b.actT - BURROW_OUT) / (BURROW_TICKS - BURROW_OUT);
          b.y = -0.7 * (1 - k); b.x = b.hx + Math.sin(b.yaw) * 0.8 * k; b.z = b.hz + Math.cos(b.yaw) * 0.8 * k;
          if (b.actT >= BURROW_TICKS) { b.y = b.vy = 0; begin(b, Act.None); b.lock = 2; }
        }
        break;
      }
      case Act.Sit: case Act.Gnaw: case Act.Heave: case Act.Dive: case Act.Guard: {
        held = true;
        const at = inp.use ? workAt(b, env) : null;
        // Letting go loses what has been done so far.
        if (!at || at.id !== b.work) { begin(b, Act.None); b.lock = 4; break; }
        const w = WORK[at.kind]!;
        [b.workT, b.pulled] = toil(w, at.id, b.sp, b.workT, b.pulled, inp.pull);
        if (b.workT >= w.ticks) { out.worked = at.id; begin(b, Act.None); b.lock = 6; }
        break;
      }
      case Act.Hop: {
        held = true;
        const k = clamp((b.actT - HOP_WIND) / (HOP_TICKS - HOP_WIND), 0, 1);
        b.x = lerp(b.hx, b.tx, k); b.z = lerp(b.hz, b.tz, k);
        b.y = lerp(b.hy, b.ty, k) + Math.sin(k * Math.PI) * 0.55;
        if (b.actT >= HOP_TICKS) { b.y = b.ty; b.vy = 0; begin(b, Act.None); b.lock = 2; }
        break;
      }
      case Act.Act1: case Act.Act2: {
        held = true;
        const a = b.act === Act.Act1 ? s.act1 : s.act2, which = b.act === Act.Act1 ? 1 : 2;
        if (want && inp.run) { begin(b, Act.Startle); break; }
        if (b.actT === a.peak) {
          out.peak = which;
          if (which === 2 && WALLOWS & (1 << b.sp) && inMud(b.x, b.z)) b.mud = MUD_TICKS;
        }
        if (b.actT >= a.dur || (want && b.actT >= a.free)) {
          if (b.actT >= a.peak) out.finished = which;
          begin(b, Act.None); held = false;
        }
        break;
      }
    }
  }

  // --- New intentions ---
  const at = inp.use && b.act === Act.None && !held ? workAt(b, env) : null;
  if (at) {
    // Stand still first. The keys that walk are the keys that pull now.
    held = true; b.then = 0;
    if (b.speed < 0.25) { begin(b, WORK[at.kind]!.act); b.work = at.id; }
  } else if (b.act === Act.None && !held) {
    if (want && inp.run) b.then = 0;
    else if (inp.act1) b.then = 1;
    else if (inp.act2) b.then = 2;
    // Nobody pecks at walking pace: brake first, perform once still.
    const act = b.speed < 0.25 ? b.then : 0;
    if (act) b.then = 0; else if (b.then) held = true;
    if (want && inp.run && b.speed < 0.3 && b.idle > 12) {
      // Nobody goes from statue to sprint without flinching first.
      begin(b, Act.Startle); held = true;
    } else if (act === 1) { begin(b, Act.Act1); held = true; }
    else if (act === 2) {
      const p = s.climbs ? perchAhead(env.map, b.x, b.z, b.yaw, b.y, HOP_REACH, s.climbs) : null, hole = b.sp === RABBIT ? holeAt(b, env.props.holes) : null;
      if (hole) { begin(b, Act.Burrow); b.hx = b.x; b.hz = b.z; b.tx = hole.x; b.tz = hole.z; b.ty = hole.to; b.speed = b.vx = b.vz = 0; }
      else if (p) { begin(b, Act.Hop); b.hx = b.x; b.hy = b.y; b.hz = b.z; b.tx = p.x; b.ty = p.h; b.tz = p.z; b.speed = b.vx = b.vz = 0; }
      else begin(b, Act.Act2);
      held = true;
    }
  }
  if (inp.call && b.call === 0 && b.act !== Act.Morph && b.act !== Act.Hop && b.act !== Act.Burrow) { b.call = s.callTicks; out.called = true; }

  // --- Locomotion: walk where the nose points ---
  if (b.act !== Act.Hop && b.act !== Act.Burrow) {
    let target = 0;
    const moving = want && !held;
    if (moving) {
      const diff = wrap(Math.atan2(inp.mx, inp.mz) - b.yaw);
      const rate = lerp(s.turn, s.turnRun, clamp((b.speed - s.walk) / (s.run - s.walk), 0, 1)) * DT;
      b.yaw = wrap(b.yaw + clamp(diff, -rate, rate));
      const align = Math.cos(diff);
      const top = b.swim ? s.swim * (inp.run ? 1.15 : 1) : inp.run ? s.run : s.walk;
      target = top * (align > 0.1 ? align : 0.1);
    }
    const ramp = (target > b.speed ? s.accel : s.decel) * DT;
    b.speed += clamp(target - b.speed, -ramp, ramp);
    const fx = Math.sin(b.yaw) * b.speed, fz = Math.cos(b.yaw) * b.speed;
    b.vx += (fx - b.vx) * s.grip; b.vz += (fz - b.vz) * s.grip;
    if (b.speed === 0 && Math.hypot(b.vx, b.vz) < 0.04) b.vx = b.vz = 0;

    const p = { x: b.x + b.vx * DT, z: b.z + b.vz * DT };
    for (const o of env.others) {
      if (o.id === env.selfId || Math.abs(o.y - b.y) > 0.5) continue;
      const dx = p.x - o.x, dz = p.z - o.z, rr = s.radius + o.r, d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-3, push = Math.min((rr - d) * 0.35, 0.12) * Math.min(1.5, (2 * o.r) / rr); // the lighter one gives way
      p.x += (dx / d) * push; p.z += (dz / d) * push;
    }
    const ix = p.x - b.x, iz = p.z - b.z;
    const hit = resolveMove(env.map, p, s.radius, b.y, !!SPEC[b.sp].swims, false, env.solids);
    if (hit && b.speed > 0.2) {
      const wanted = Math.hypot(ix, iz), got = Math.hypot(p.x - b.x, p.z - b.z);
      if (got < wanted * 0.6) { b.speed = Math.max(got / DT, b.speed * 0.7); b.vx = (p.x - b.x) / DT; b.vz = (p.z - b.z) / DT; }
    }
    b.x = p.x; b.z = p.z;

    b.swim = !!SPEC[b.sp].swims && (inWater(b.x, b.z, -0.15) || (b.swim && byStream(b.x) && onBridge(b.x, b.z) && streamAt(b.x, b.z).d < STREAM_HW - 0.15));
    // A floating duck sits in the water, not on it; sight and photos use the same height.
    const g = b.swim ? FLOAT_Y : groundAt(env.map, b.x, b.z, Math.max(0, b.y));
    if (b.y > g) { b.vy -= 15 * DT; b.y = Math.max(g, b.y + b.vy * DT); if (b.y === g) b.vy = 0; } else { b.y = b.y < 0 ? Math.min(g, b.y + 0.06) : g; b.vy = 0; } // wading out takes a few steps

    if (moving || b.speed > 0.05 || isWork(b.act)) b.idle = 0; else b.idle++;
    if (b.act === Act.None && b.idle >= REST_TICKS) begin(b, Act.Rest);
  }
  return out;
}

// --- Farmer -----------------------------------------------------------------
export interface FarmerBody {
  x: number; z: number; vx: number; vz: number; yaw: number; pitch: number; aim: boolean;
  /** In the saddle. */
  ride: boolean;
  /** The key is still down from last time. */
  held: boolean;
  /** Metres up the watchtower, and which way it is going. */
  up: number; climb: number;
}
export const makeFarmer = (x: number, z: number, yaw: number): FarmerBody => ({ x, z, vx: 0, vz: 0, yaw, pitch: -0.1, aim: false, ride: false, held: false, up: 0, climb: 0 });
export interface FarmerInput { mx: number; mz: number; run: boolean; aim: boolean; yaw: number; pitch: number; use: boolean }

export type Handle = 'off' | 'down' | 'fix' | 'bike' | 'up' | null;
const LADDER = 1.5;
/** What the hands would do now. */
export function handle(b: FarmerBody, env: StepEnv): Handle {
  if (b.ride) return 'off';
  if (b.up > 0) return b.up >= FARMER.deck ? 'down' : null;
  if (env.map.traps.some((t, i) => env.props.askew[i] && dist(t.x, t.z, b.x, b.z) < USE_REACH)) return 'fix';
  if (dist(env.props.bike.x, env.props.bike.z, b.x, b.z) < USE_REACH) return 'bike';
  const t = env.map.tower;
  return dist(t.x + rotX(0, LADDER, t.yaw), t.z + rotZ(0, LADDER, t.yaw), b.x, b.z) < USE_REACH ? 'up' : null;
}

/** Returns what the hands have just done. */
export function stepFarmer(b: FarmerBody, inp: FarmerInput, env: StepEnv): Handle {
  const did = inp.use && !b.held ? handle(b, env) : null;
  b.held = inp.use;
  if (did === 'bike') b.ride = true; else if (did === 'off') b.ride = false; else if (did === 'up') { b.climb = 1; b.up = 0.01; } else if (did === 'down') b.climb = -1;
  b.yaw = wrap(inp.yaw); b.pitch = clamp(inp.pitch, -1.45, 1.45); b.aim = inp.aim && !b.ride && !b.climb;
  if (b.up > 0) {
    const t = env.map.tower;
    b.up = clamp(b.up + b.climb * FARMER.climb * DT, 0, FARMER.deck); b.vx = b.vz = 0;
    if (b.up === 0 || b.up === FARMER.deck) b.climb = 0;
    const r = LADDER * (1 - b.up / FARMER.deck);
    b.x = t.x + rotX(0, r, t.yaw); b.z = t.z + rotZ(0, r, t.yaw);
    return did;
  }
  const want = inp.mx !== 0 || inp.mz !== 0;
  let top: number = b.ride ? FARMER.ride : inp.run && !inp.aim ? FARMER.run : FARMER.walk;
  if (b.aim) top *= FARMER.aimSlow;
  if (inWater(b.x, b.z, -0.2)) top *= FARMER.waterSlow;
  const len = Math.hypot(inp.mx, inp.mz) || 1;
  const tx = want ? (inp.mx / len) * top : 0, tz = want ? (inp.mz / len) * top : 0;
  const ramp = (b.ride ? (want ? FARMER.rideAccel : FARMER.rideDecel) : want ? FARMER.accel : FARMER.decel) * DT;
  const dx = tx - b.vx, dz = tz - b.vz, d = Math.hypot(dx, dz);
  if (d <= ramp) { b.vx = tx; b.vz = tz; } else { b.vx += (dx / d) * ramp; b.vz += (dz / d) * ramp; }
  const p = { x: b.x + b.vx * DT, z: b.z + b.vz * DT };
  resolveMove(env.map, p, b.ride ? FARMER.rideRadius : FARMER.radius, 0, false, true, env.solids);
  b.vx = (p.x - b.x) / DT; b.vz = (p.z - b.z) / DT;
  b.x = p.x; b.z = p.z;
  return did;
}

// --- Ghost ------------------------------------------------------------------
/** Somebody who has been photographed: unseen, in nobody's way, and still of some use. */
export interface GhostBody { x: number; z: number; yaw: number; work: number; workT: number; pulled: number }
export const GHOST = { speed: 7, fast: 12, reach: 2.2, eye: 2.1 } as const;
export function stepGhost(b: GhostBody, mx: number, mz: number, fast: boolean, yaw: number, map: FarmMap): void {
  const v = (fast ? GHOST.fast : GHOST.speed) * DT, r = map.bounds;
  b.yaw = wrap(yaw);
  if (b.work) return;
  b.x = clamp(b.x + mx * v, r.x0, r.x1); b.z = clamp(b.z + mz * v, r.z0, r.z1);
}

/** World-space direction for camera-relative stick input. `f` forward, `r` right. */
export function moveDir(f: number, r: number, camYaw: number): { mx: number; mz: number } {
  if (!f && !r) return { mx: 0, mz: 0 };
  const s = Math.sin(camYaw), c = Math.cos(camYaw), l = Math.hypot(f, r);
  // Right of a viewer looking along (sin, cos) is (-cos, sin).
  return { mx: (s * f - c * r) / l, mz: (c * f + s * r) / l };
}
