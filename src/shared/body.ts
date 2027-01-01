// How bodies move. The same function drives humans, NPCs, bots and client prediction,
// so nothing about motion can tell a person from an animal.
import {
  DT, EMERGE_TICKS, MORPH_COOLDOWN, MORPH_TICKS, MUD_TICKS, REST_TICKS, STARE_TICKS, STARTLE_TICKS,
} from './constants.ts';
import { fits, groundAt, perchAhead, resolveMove } from './collide.ts';
import { inMud, inPond, type Collider, type FarmMap } from './map.ts';
import { clamp, lerp, wrap } from './math.ts';
import { Act, CHICKEN, DUCK, FARMER, GOAT, HOP_REACH, HOP_TICKS, HOP_WIND, PIG, SPEC, type ActId, type Species } from './species.ts';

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
  /** Hop arc. */
  hx: number; hy: number; hz: number; tx: number; ty: number; tz: number;
}

export interface AnimalInput {
  /** World-space direction; zero vector = stand still. */
  mx: number; mz: number;
  run: boolean; act1: boolean; act2: boolean; call: boolean;
  /** -1 or the species to become. */
  morph: number;
}
export const NO_INPUT: AnimalInput = { mx: 0, mz: 0, run: false, act1: false, act2: false, call: false, morph: -1 };

export interface Neighbor { id: number; x: number; z: number; r: number; y: number }
export interface StepEnv {
  map: FarmMap;
  cart: Collider | null;
  others: readonly Neighbor[];
  selfId: number;
  /** Lobby: morph as often as you like. */
  freeMorph: boolean;
}

/** What one step did, for sounds and bookkeeping. */
export interface StepOut { morphStart: boolean; morphDone: boolean; finished: 0 | 1 | 2; peak: 0 | 1 | 2; called: boolean }
const out: StepOut = { morphStart: false, morphDone: false, finished: 0, peak: 0, called: false };

export function makeBody(sp: Species, x: number, z: number, yaw: number): AnimalBody {
  return {
    sp, x, y: 0, z, yaw, speed: 0, vx: 0, vz: 0, vy: 0, act: Act.None, actT: 0, call: 0, idle: 0, lock: 0, then: 0,
    morphCd: 0, morphTo: sp, mud: 0, swim: false, hx: 0, hy: 0, hz: 0, tx: 0, ty: 0, tz: 0,
  };
}

export type MorphBlock = '' | 'same' | 'cooldown' | 'busy' | 'fit' | 'water';
/** Why a morph would be refused right now. Shared so the wheel can warn before committing. */
export function morphBlock(b: AnimalBody, to: Species, env: StepEnv): MorphBlock {
  if (to === b.sp) return 'same';
  if (b.morphCd > 0 && !env.freeMorph) return 'cooldown';
  if (b.act === Act.Morph || b.act === Act.Caught || b.act === Act.Hop || b.act === Act.Stare) return 'busy';
  if (to !== DUCK && inPond(b.x, b.z, SPEC[to].radius * 0.5)) return 'water';
  // Only goats know how to be on top of things.
  if (b.y > 0.1 && to !== GOAT) return 'fit';
  if (!fits(env.map, b.x, b.z, SPEC[to].radius, b.y, to === DUCK, false, env.cart)) return 'fit';
  return '';
}

/** Height of a swimming duck's feet. */
export const FLOAT_Y = -0.24;

function begin(b: AnimalBody, act: ActId): void { b.act = act; b.actT = 0; b.idle = 0; }

export function stepAnimal(b: AnimalBody, inp: AnimalInput, env: StepEnv): StepOut {
  out.morphStart = out.morphDone = out.called = false; out.finished = out.peak = 0;
  if (b.act === Act.Caught) { b.actT++; b.speed = b.vx = b.vz = 0; return out; }

  if (b.morphCd > 0) b.morphCd--;
  if (b.mud > 0) b.mud--;
  if (b.call > 0) b.call--;
  if (b.lock > 0) b.lock--;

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
        if (b.actT >= MORPH_TICKS) { b.sp = b.morphTo; b.mud = 0; b.swim = b.sp === DUCK && inPond(b.x, b.z); begin(b, Act.Emerge); out.morphDone = true; }
        break;
      case Act.Emerge: if (b.actT >= EMERGE_TICKS) begin(b, Act.None); break;
      case Act.Startle: held = true; if (b.actT >= STARTLE_TICKS) { begin(b, Act.None); held = false; } break;
      case Act.Stare: held = true; if (b.actT >= STARE_TICKS) begin(b, Act.None); break;
      case Act.Rest:
        if (want || inp.act1 || inp.act2) { begin(b, Act.None); b.lock = 5; held = true; b.then = want ? 0 : inp.act1 ? 1 : 2; }
        break;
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
          if (b.sp === PIG && which === 2 && inMud(b.x, b.z)) b.mud = MUD_TICKS;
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
  if (b.act === Act.None && !held) {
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
      const p = b.sp === GOAT ? perchAhead(env.map, b.x, b.z, b.yaw, b.y, HOP_REACH) : null;
      if (p) { begin(b, Act.Hop); b.hx = b.x; b.hy = b.y; b.hz = b.z; b.tx = p.x; b.ty = p.h; b.tz = p.z; b.speed = b.vx = b.vz = 0; }
      else begin(b, Act.Act2);
      held = true;
    }
  }
  if (inp.call && b.call === 0 && b.act !== Act.Morph && b.act !== Act.Hop) { b.call = s.callTicks; out.called = true; }

  // --- Locomotion: walk where the nose points ---
  if (b.act !== Act.Hop) {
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
      const d = Math.sqrt(d2) || 1e-3, push = Math.min((rr - d) * 0.35, 0.12);
      p.x += (dx / d) * push; p.z += (dz / d) * push;
    }
    const ix = p.x - b.x, iz = p.z - b.z;
    const hit = resolveMove(env.map, p, s.radius, b.y, b.sp === DUCK, false, env.cart);
    if (hit && b.speed > 0.2) {
      const wanted = Math.hypot(ix, iz), got = Math.hypot(p.x - b.x, p.z - b.z);
      if (got < wanted * 0.6) { b.speed = Math.max(got / DT, b.speed * 0.7); b.vx = (p.x - b.x) / DT; b.vz = (p.z - b.z) / DT; }
    }
    b.x = p.x; b.z = p.z;

    b.swim = b.sp === DUCK && inPond(b.x, b.z, -0.15);
    // A floating duck sits in the water, not on it; sight and photos use the same height.
    const g = b.swim ? FLOAT_Y : groundAt(env.map, b.x, b.z, Math.max(0, b.y));
    if (b.y > g) { b.vy -= 15 * DT; b.y = Math.max(g, b.y + b.vy * DT); if (b.y === g) b.vy = 0; } else { b.y = b.y < 0 ? Math.min(g, b.y + 0.06) : g; b.vy = 0; } // wading out takes a few steps

    if (moving || b.speed > 0.05) b.idle = 0; else b.idle++;
    if (b.act === Act.None && b.idle >= REST_TICKS) begin(b, Act.Rest);
  }
  return out;
}

// --- Farmer -----------------------------------------------------------------
export interface FarmerBody { x: number; z: number; vx: number; vz: number; yaw: number; pitch: number; aim: boolean }
export interface FarmerInput { mx: number; mz: number; run: boolean; aim: boolean; yaw: number; pitch: number }

export function stepFarmer(b: FarmerBody, inp: FarmerInput, env: StepEnv): void {
  b.yaw = wrap(inp.yaw); b.pitch = clamp(inp.pitch, -1.45, 1.45); b.aim = inp.aim;
  const want = inp.mx !== 0 || inp.mz !== 0;
  let top: number = inp.run && !inp.aim ? FARMER.run : FARMER.walk;
  if (inp.aim) top *= FARMER.aimSlow;
  if (inPond(b.x, b.z, -0.2)) top *= FARMER.waterSlow;
  const len = Math.hypot(inp.mx, inp.mz) || 1;
  const tx = want ? (inp.mx / len) * top : 0, tz = want ? (inp.mz / len) * top : 0;
  const ramp = (want ? FARMER.accel : FARMER.decel) * DT;
  const dx = tx - b.vx, dz = tz - b.vz, d = Math.hypot(dx, dz);
  if (d <= ramp) { b.vx = tx; b.vz = tz; } else { b.vx += (dx / d) * ramp; b.vz += (dz / d) * ramp; }
  const p = { x: b.x + b.vx * DT, z: b.z + b.vz * DT };
  resolveMove(env.map, p, FARMER.radius, 0, false, true, env.cart);
  b.vx = (p.x - b.x) / DT; b.vz = (p.z - b.z) / DT;
  b.x = p.x; b.z = p.z;
}

/** World-space direction for camera-relative stick input. `f` forward, `r` right. */
export function moveDir(f: number, r: number, camYaw: number): { mx: number; mz: number } {
  if (!f && !r) return { mx: 0, mz: 0 };
  const s = Math.sin(camYaw), c = Math.cos(camYaw), l = Math.hypot(f, r);
  // Right of a viewer looking along (sin, cos) is (-cos, sin).
  return { mx: (s * f - c * r) / l, mz: (c * f + s * r) / l };
}
export { CHICKEN };
