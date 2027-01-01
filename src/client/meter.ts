// How the line and the machine are doing. Measures; decides nothing.
import { clamp } from '../shared/math.ts';
import type { NetInfo } from './contracts.ts';

const PING_EVERY = 2000, WINDOW = 10_000;
/** Nothing from the server for this long: the line is dead, whatever the socket claims. */
export const DEAD_LINE_MS = 4000;
/** ms, ms, share of late packets, FPS. */
const SLOW = { ping: 200, gap: 600, late: 0.15, fps: 28 };
/** Trouble has to last this long before it is worth a word. */
const PATIENCE = 3000;

export class Meter {
  private rtt: { at: number; ms: number }[] = [];
  private gaps: { at: number; late: boolean }[] = [];
  private asked = 0; private lastSnap = 0; private netSince = 0; private gpuSince = 0;
  fps = 0;
  reset(now: number): void { this.rtt = []; this.gaps = []; this.asked = 0; this.lastSnap = now; this.netSince = this.gpuSince = 0; }

  /** A packet came in. `steady`: they are supposed to come twenty times a second right now. */
  packet(now: number, steady: boolean): void {
    if (this.lastSnap && steady) this.gaps.push({ at: now, late: now - this.lastSnap > 110 });
    this.lastSnap = now;
    while (this.gaps.length && now - this.gaps[0].at > WINDOW) this.gaps.shift();
  }
  pong(now: number, sent: number): void { this.rtt.push({ at: now, ms: clamp(now - sent, 0, 9999) }); if (this.rtt.length > 8) this.rtt.shift(); }
  /** True when it is time to ask again. */
  due(now: number): boolean { if (now - this.asked < PING_EVERY) return false; this.asked = now; return true; }
  silence(now: number): number { return this.lastSnap ? now - this.lastSnap : 0; }

  get ping(): number | null { if (!this.rtt.length) return null; const s = this.rtt.map((r) => r.ms).sort((a, b) => a - b); return Math.round(s[s.length >> 1]); }
  private get jitter(): number { let sum = 0; for (let i = 1; i < this.rtt.length; i++) sum += Math.abs(this.rtt[i].ms - this.rtt[i - 1].ms); return this.rtt.length > 1 ? Math.round(sum / (this.rtt.length - 1)) : 0; }

  read(now: number, local: boolean, lowest: boolean): NetInfo {
    const late = this.gaps.length > 40 ? this.gaps.filter((g) => g.late).length / this.gaps.length : 0, ping = local ? null : this.ping;
    const net = !local && ((ping ?? 0) > SLOW.ping || late > SLOW.late || this.silence(now) > SLOW.gap), gpu = this.fps > 0 && this.fps < SLOW.fps;
    this.netSince = net ? this.netSince || now : 0; this.gpuSince = gpu ? this.gpuSince || now : 0;
    return { local, ping, jitter: this.jitter, late: Math.round(late * 100), fps: Math.round(this.fps), trouble: this.netSince && now - this.netSince > PATIENCE ? 'net' : this.gpuSince && now - this.gpuSince > PATIENCE ? (lowest ? 'gpuMin' : 'gpu') : '' };
  }
}
