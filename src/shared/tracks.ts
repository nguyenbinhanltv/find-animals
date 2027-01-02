// Scuffs in the frost. Whoever crosses white grass leaves the same mark at the same spacing, a hen like a pair of boots: what a trail
// says is that somebody went there, never who. All of it follows from what is on everybody's screen anyway, so nobody sends it,
// and no mark knows whose it is.
import { T } from './constants.ts';
import { frosty } from './frost.ts';
import { Act } from './species.ts';

/** How long a scuff can be seen, how far apart they are, and how many there can be at once. */
export const MARK_LIFE = T(20), MARK_STEP = 0.55, MARK_ROOM = 4096;
/** So much ground stays clean around a change of costume and around whoever has been lying there for a while. */
export const MARK_CLEAN = 1.5, SETTLED = T(4);

export interface Mark { x: number; z: number; /** which way it went, without saying forwards or backwards */ yaw: number; /** tick at which it was made; -1 = gone */ t: number }
/** Somebody on the screen. `key` is forgotten as soon as the step is over: it only tells one pair of feet from the next. */
export interface Walker { key: number; x: number; z: number; y: number; swim: boolean; act: number }
interface Feet { x: number; z: number; /** where the last mark was due */ mx: number; mz: number; /** has not left this place since */ sx: number; sz: number; since: number; /** nothing is left behind until it is this far away from here */ cx: number; cz: number; clean: boolean; seen: number }

export class Tracks {
  /** A ring: the oldest ones are written over. */
  readonly marks: Mark[] = [];
  /** Where the next one goes. */
  head = 0;
  /** Counts up with every change, so that a picture of it knows when to be painted again. */
  version = 0;
  private readonly feet = new Map<number, Feet>();
  private spots: { x: number; z: number; until: number }[] = [];

  clear(): void { this.marks.length = 0; this.head = 0; this.feet.clear(); this.spots = []; this.version++; }
  /** Fresh snow. */
  cover(): void { for (const m of this.marks) m.t = -1; this.version++; }
  private wipe(x: number, z: number, r: number): void { for (const m of this.marks) if (m.t >= 0 && (m.x - x) ** 2 + (m.z - z) ** 2 < r * r) { m.t = -1; this.version++; } }
  private put(x: number, z: number, yaw: number, t: number): void {
    if (frosty(x, z) < 0.5) return;
    for (const s of this.spots) if ((s.x - x) ** 2 + (s.z - z) ** 2 < MARK_CLEAN * MARK_CLEAN) return;
    const m: Mark = { x, z, yaw, t };
    if (this.marks.length < MARK_ROOM) this.marks.push(m); else this.marks[this.head] = m;
    this.head = (this.head + 1) % MARK_ROOM; this.version++;
  }

  /** Once per tick of news. Steps may be missing; whoever was carried off in between has not walked. */
  step(t: number, list: Iterable<Walker>): void {
    this.spots = this.spots.filter((s) => s.until > t);
    for (const w of list) {
      let f = this.feet.get(w.key);
      const air = w.y > 0.06 || w.y < -0.05 || w.swim || w.act === Act.Float || w.act === Act.Burrow;
      if (!f) { this.feet.set(w.key, { x: w.x, z: w.z, mx: w.x, mz: w.z, sx: w.x, sz: w.z, since: t, cx: w.x, cz: w.z, clean: false, seen: t }); continue; }
      const gap = Math.hypot(w.x - f.x, w.z - f.z), late = t - f.seen;
      f.seen = t;
      if (air || gap > 1.2 + late * 0.45) { f.x = f.mx = f.sx = w.x; f.z = f.mz = f.sz = w.z; f.since = t; f.clean = false; continue; }
      if ((w.x - f.sx) ** 2 + (w.z - f.sz) ** 2 > 0.09) { f.sx = w.x; f.sz = w.z; f.since = t; }
      // Where somebody changed, or has settled, there is nothing to read any more.
      if (w.act === Act.Morph || t - f.since >= SETTLED) {
        const s = this.spots.find((q) => (q.x - w.x) ** 2 + (q.z - w.z) ** 2 < 0.04), until = t + (w.act === Act.Morph ? MARK_LIFE : T(1));
        if (s) s.until = Math.max(s.until, until); else { this.spots.push({ x: w.x, z: w.z, until }); this.wipe(w.x, w.z, MARK_CLEAN); }
        f.clean = true; f.cx = w.x; f.cz = w.z;
      }
      f.x = w.x; f.z = w.z;
      if (f.clean) { if ((w.x - f.cx) ** 2 + (w.z - f.cz) ** 2 < MARK_CLEAN * MARK_CLEAN) { f.mx = w.x; f.mz = w.z; continue; } f.clean = false; }
      for (let d = Math.hypot(w.x - f.mx, w.z - f.mz); d >= MARK_STEP; d -= MARK_STEP) {
        const k = MARK_STEP / d, nx = f.mx + (w.x - f.mx) * k, nz = f.mz + (w.z - f.mz) * k;
        this.put(nx, nz, Math.atan2(nx - f.mx, nz - f.mz), t); f.mx = nx; f.mz = nz;
      }
    }
    if (this.feet.size > 300) for (const [k, f] of this.feet) if (t - f.seen > T(5)) this.feet.delete(k);
  }
}
