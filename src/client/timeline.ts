// Server clock estimate and interpolation of everything that is not you.
// Snapshots mention only animals with news (shared/gate.ts), so every animal has a track of its own.
import { GONE_AFTER, INTERP_TICKS, TICK_RATE } from '../shared/constants.ts';
import { later } from '../shared/gate.ts';
import { clamp, lerp, lerpAngle } from '../shared/math.ts';
import type { SnapAnimal, SnapFarmer, Snapshot } from '../shared/protocol.ts';

export interface RenderAnimal extends SnapAnimal { /** fractional */ actF: number; /** So deep it has sunk into a heap of leaves (m). */ low?: number }
interface Point { tick: number; a: SnapAnimal }

/** Longest coasting, in ticks. */
const COAST = 5;
/** Clock error, in ticks, that is no longer jitter. */
const SNAP = 5;
/** An animal that breaks a silence was at rest until at most this many ticks ago. */
const STIR = 2;
const KEEP = 40;

export class Timeline {
  private readonly buf: Snapshot[] = [];
  private readonly tracks = new Map<number, Point[]>();
  private samples: { at: number; off: number }[] = [];
  private offset = 0; private ready = false;
  private delay = INTERP_TICKS;
  /** Tick being drawn. Monotonic within a world. */
  view = 0;
  private lastNow = 0; private lastPush = 0;
  /** The yard stands still: tick at which it does. */
  private held: number | null = null; private rebase = false;

  reset(): void { this.buf.length = 0; this.tracks.clear(); this.samples.length = 0; this.ready = false; this.view = 0; this.delay = INTERP_TICKS; this.held = null; this.rebase = false; }

  /** The server's clock has stopped, or goes on. */
  hold(on: boolean): void {
    if (on === (this.held !== null)) return;
    if (on) this.held = this.latest?.tick ?? this.view; else { this.held = null; this.samples.length = 0; this.rebase = true; }
  }

  push(s: Snapshot, now: number): void {
    const last = this.latest;
    if (last && s.tick <= last.tick) { if (last.tick - s.tick > KEEP) this.reset(); else return; }
    this.buf.push(s);
    if (this.buf.length > KEEP) this.buf.shift();
    for (const a of s.animals) {
      const t = this.tracks.get(a.id), p = { tick: s.tick, a };
      if (!t) { this.tracks.set(a.id, [p]); continue; }
      t.push(p);
      // The oldest one still needed is the last before the drawn moment.
      while (t.length > 2 && t[1].tick < this.view - 1) t.shift();
    }
    for (const [id, t] of this.tracks) if (s.tick - t[t.length - 1].tick > GONE_AFTER) this.tracks.delete(id);

    const off = s.tick - (now / 1000) * TICK_RATE;
    // No frame and no packet for a while: the yard itself stood still (practice in a hidden tab), so old clock readings are wrong.
    if (now - Math.max(this.lastNow, this.lastPush) > 500) this.samples.length = 0;
    this.lastPush = now;
    this.samples.push({ at: now, off });
    while (this.samples.length > 2 && now - this.samples[0].at > 2500) this.samples.shift();
    // The fastest recent packet is the best guess of the true clock; the rest is jitter.
    let best = -Infinity;
    for (const q of this.samples) if (q.off > best) best = q.off;
    const late = this.samples.map((q) => best - q.off).sort((a, b) => a - b);
    const jitter = late[Math.floor(late.length * 0.95)] ?? 0;
    const want = clamp(INTERP_TICKS + Math.max(0, jitter - 0.6), INTERP_TICKS, 7);
    this.delay += (want - this.delay) * (want > this.delay ? 0.2 : 0.02);
    if (!this.ready) { this.offset = best; this.ready = true; this.view = s.tick - this.delay; this.lastNow = now; }
    // Small errors are nudged. A big one means the clock really moved (server hiccup, long pause): follow it at once.
    else if (this.rebase || Math.abs(best - this.offset) > SNAP) { this.offset = best; this.rebase = false; }
    else this.offset += clamp(best - this.offset, -0.05, 0.2);
  }

  /** Estimated server tick at this instant (as far as packets have told us). */
  server(now: number): number { return this.held ?? (now / 1000) * TICK_RATE + this.offset; }

  advance(now: number): void {
    if (!this.ready) return;
    const step = ((now - this.lastNow) / 1000) * TICK_RATE; this.lastNow = now;
    // Until the first word after a pause the old clock is wrong, so wait for it.
    if (this.rebase) return;
    if (this.held !== null) { this.view = Math.min(this.held, this.view + step); return; }
    const err = this.server(now) - this.delay - this.view - step;
    // Gentle slew; jump only when hopelessly off.
    this.view += Math.abs(err) > 8 ? step + err : step * (1 + clamp(err * 0.15, -0.12, 0.12));
  }

  animals(out: RenderAnimal[], t = this.view): RenderAnimal[] {
    out.length = 0;
    const newest = this.latest?.tick ?? 0;
    for (const tr of this.tracks.values()) {
      let i = 0;
      while (i < tr.length && tr[i].tick < t) i++;
      const hi = tr[i] as Point | undefined, lo = tr[i - 1] as Point | undefined;
      if (!lo) {
        // Not there yet, unless this is the very first thing we heard.
        if (hi && (hi.tick - t < 0.5 || hi.tick === this.buf[0]?.tick)) out.push({ ...hi.a, actF: hi.a.actT });
        continue;
      }
      const a = lo.a;
      if (!hi) {
        // Packets late: everyone coasts a moment along their nose instead of freezing and hopping.
        // Packets on time but silent about this one: it does what it did.
        const silent = newest > lo.tick + 1 || a.speed === 0, over = silent ? 0 : clamp(t - lo.tick, 0, COAST) / TICK_RATE, age = Math.min(t, newest + COAST) - lo.tick;
        const actF = a.speed === 0 ? later(a, age) : a.actT + over * TICK_RATE;
        out.push({ ...a, actT: Math.floor(actF), actF, call: Math.max(0, a.call - Math.floor(age)), hush: Math.max(0, a.hush - Math.floor(age)), x: a.x + Math.sin(a.yaw) * a.speed * over, z: a.z + Math.cos(a.yaw) * a.speed * over });
        continue;
      }
      const b = hi.a, from = Math.max(lo.tick, hi.tick - STIR);
      // Between two words: still, then under way.
      if (t <= from) { const age = t - lo.tick, actF = later(a, age); out.push({ ...a, actT: Math.floor(actF), actF, call: Math.max(0, a.call - Math.floor(age)), hush: Math.max(0, a.hush - Math.floor(age)) }); continue; }
      const k = clamp((t - from) / (hi.tick - from), 0, 1), q = k < 0.5 ? a : b, rest = from - lo.tick, old = later(a, rest);
      out.push({
        id: b.id, sp: q.sp, coat: b.coat, size: b.size, mud: q.mud, swim: q.swim, mouth: q.mouth, act: q.act, actT: k < 0.5 ? old : b.actT, call: k < 0.5 ? Math.max(0, a.call - rest) : b.call, hush: k < 0.5 ? Math.max(0, a.hush - rest) : b.hush,
        actF: a.act === b.act && b.actT >= old ? lerp(old, b.actT, k) : k < 0.5 ? old : b.actT,
        x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: lerpAngle(a.yaw, b.yaw, k), speed: lerp(a.speed, b.speed, k),
      });
    }
    return out;
  }

  farmer(): SnapFarmer | null {
    const b = this.buf, t = this.view;
    if (!b.length) return null;
    let i = b.length - 1;
    while (i > 0 && b[i - 1].tick >= t) i--;
    const hi = b[i], lo = b[Math.max(0, i - 1)], k = hi === lo ? 1 : clamp((t - lo.tick) / (hi.tick - lo.tick), 0, 1), p = lo.farmer, n = hi.farmer;
    if (!p || !n) return n ?? null;
    return { x: lerp(p.x, n.x, k), z: lerp(p.z, n.z, k), yaw: lerpAngle(p.yaw, n.yaw, k), pitch: lerp(p.pitch, n.pitch, k), speed: lerp(p.speed, n.speed, k), aim: k < 0.5 ? p.aim : n.aim, jam: n.jam, throwT: n.throwT, ride: k < 0.5 ? p.ride : n.ride, up: lerp(p.up, n.up, k) };
  }
  get latest(): Snapshot | undefined { return this.buf[this.buf.length - 1]; }
  /** The last word on one animal. */
  last(id: number): SnapAnimal | undefined { return this.tracks.get(id)?.at(-1)?.a; }
}
