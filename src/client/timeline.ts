// Server clock estimate and interpolation of everything that is not you.
import { INTERP_TICKS, TICK_RATE } from '../shared/constants.ts';
import { clamp, lerp, lerpAngle } from '../shared/math.ts';
import type { SnapAnimal, SnapFarmer, Snapshot } from '../shared/protocol.ts';

export interface RenderAnimal extends SnapAnimal { /** fractional */ actF: number }

/** Longest coasting, in ticks. */
const COAST = 5;
/** Clock error, in ticks, that is no longer jitter. */
const SNAP = 5;

export class Timeline {
  readonly buf: Snapshot[] = [];
  private samples: { at: number; off: number }[] = [];
  private offset = 0; private ready = false;
  private delay = INTERP_TICKS;
  /** Tick being drawn. Monotonic within a world. */
  view = 0;
  private lastNow = 0; private lastPush = 0;

  reset(): void { this.buf.length = 0; this.samples.length = 0; this.ready = false; this.view = 0; this.delay = INTERP_TICKS; }

  push(s: Snapshot, now: number): void {
    const last = this.buf[this.buf.length - 1];
    if (last && s.tick <= last.tick) { if (last.tick - s.tick > 40) this.reset(); else return; }
    this.buf.push(s);
    if (this.buf.length > 40) this.buf.shift();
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
    else if (Math.abs(best - this.offset) > SNAP) this.offset = best;
    else this.offset += clamp(best - this.offset, -0.05, 0.2);
  }

  /** Estimated server tick at this instant (as far as packets have told us). */
  server(now: number): number { return (now / 1000) * TICK_RATE + this.offset; }

  advance(now: number): void {
    if (!this.ready) return;
    const want = this.server(now) - this.delay, step = ((now - this.lastNow) / 1000) * TICK_RATE;
    this.lastNow = now;
    const err = want - this.view - step;
    // Gentle slew; jump only when hopelessly off.
    this.view += Math.abs(err) > 8 ? step + err : step * (1 + clamp(err * 0.15, -0.12, 0.12));
  }

  private pair(t: number): [Snapshot, Snapshot, number] | null {
    const b = this.buf;
    if (!b.length) return null;
    let i = b.length - 1;
    while (i > 0 && b[i - 1].tick >= t) i--;
    const hi = b[i], lo = b[Math.max(0, i - 1)];
    return [lo, hi, hi === lo ? 1 : clamp((t - lo.tick) / (hi.tick - lo.tick), 0, 1)];
  }

  animals(out: RenderAnimal[], t = this.view): RenderAnimal[] {
    out.length = 0;
    const p = this.pair(t);
    if (!p) return out;
    const [lo, hi, k] = p;
    // Packets late: let everyone coast a moment along their nose instead of freezing and hopping.
    const over = clamp(t - hi.tick, 0, COAST) / TICK_RATE;
    const old = new Map<number, SnapAnimal>();
    if (lo !== hi) for (const a of lo.animals) old.set(a.id, a);
    for (const b of hi.animals) {
      const a = old.get(b.id);
      if (!a || lo === hi) { if (lo === hi || k > 0.5) out.push({ ...b, actF: b.actT }); continue; }
      const q = k < 0.5 ? a : b;
      out.push({
        id: b.id, sp: q.sp, coat: b.coat, size: b.size, mud: q.mud, swim: q.swim, act: q.act, actT: q.actT, call: q.call,
        actF: a.act === b.act && b.actT >= a.actT ? lerp(a.actT, b.actT, k) : q.actT,
        x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: lerpAngle(a.yaw, b.yaw, k), speed: lerp(a.speed, b.speed, k),
      });
    }
    if (over > 0) for (const a of out) { a.x += Math.sin(a.yaw) * a.speed * over; a.z += Math.cos(a.yaw) * a.speed * over; a.actF += over * TICK_RATE; }
    return out;
  }

  farmer(): SnapFarmer | null {
    const p = this.pair(this.view);
    if (!p) return null;
    const [{ farmer: a }, { farmer: b }, k] = p;
    if (!a || !b) return b ?? null;
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), yaw: lerpAngle(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), speed: lerp(a.speed, b.speed, k), aim: k < 0.5 ? a.aim : b.aim, jam: b.jam, throwT: b.throwT };
  }
  get latest(): Snapshot | undefined { return this.buf[this.buf.length - 1]; }
}
