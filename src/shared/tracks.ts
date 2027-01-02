// Scuffs in the frost. Whoever crosses white grass leaves the same mark at the same spacing, a hen like a pair of boots: what a trail
// says is that somebody went there, never who. All of it follows from what is on everybody's screen anyway, so nobody sends it,
// and no mark knows whose it is.
//
// What a trail does say, on purpose: that somebody went here, when, and by the way it fades which end is the newer one. One mark by itself
// has a place, an age and a line through it, and that line has no arrow on it.
// What it must not say is "this was a person", and there is one thing that only people do: they change. So:
// - Nothing in here asks about Act.Morph. A bare patch that came with a change, and with nothing else, would be a signature on the lawn, for
//   the Farmer out of earshot and behind the haystack, too. Instead everybody who stands on one spot for 0.7 s melts the same 1.5 m clean. A change pins the
//   feet for 0.8 s, so it always gets its patch, at the same moment, of the same size and for as long as everybody else's.
// - The patch goes when its owner does. One that stayed cold for 20 s with nobody in it used to mean: somebody changed here.
// - Real animals do stop for a second only, all the time (four stops in ten are shorter than 1.5 s). How old the marks are on either side
//   of a patch gives away how long somebody stood in it, and that is no news either.
// - Nobody's trail begins or ends out of the blue: it comes out of a patch, a hole or the water, or down from a bale, and real animals do all four.
// - Steps that nobody has seen are not made up. After a gap in the news there is a gap in the trail.
// How fast somebody was can be worked out from the ages, with a ruler. Dogs, cats and rabbits run as fast as boots, and every kind has both gaits.
// The shape of a trail is behaviour, like the walk itself: whoever wants to look like a goat has to walk like one.
import { GONE_AFTER, T } from './constants.ts';
import { frosty } from './frost.ts';
import { Act } from './species.ts';

// The knobs. Longer life and a smaller patch are for the Farmer, the other way round for the hiders.
/** How long a scuff can be seen, how far apart they are, and how many there can be at once. */
export const MARK_LIFE = T(20), MARK_STEP = 0.55, MARK_ROOM = 4096;
/** So much ground is clean around everybody who has been on the same spot for so long. Less than a change takes, see above. */
export const MARK_CLEAN = 1.5, SETTLED = T(0.7);

/** Shifting from one foot to the other is still standing (m). */
const FIDGET = 0.3;
/** Nobody is faster than this, bicycle included (m per tick). */
const FASTEST = 0.5;

export interface Mark { x: number; z: number; /** the line it lies on, 0..PI: that way or the other */ yaw: number; /** tick at which it was made; -1 = gone */ t: number }
/** Somebody on the screen. `key` only tells one pair of feet from the next and stays out of the marks. 0 = the one in boots. */
export interface Walker { key: number; x: number; z: number; y: number; swim: boolean; act: number }
interface Feet {
  x: number; z: number; seen: number;
  /** Where the last mark was due. */
  mx: number; mz: number;
  /** Has not left this place since. */
  sx: number; sz: number; since: number;
  /** Stands in a clean patch around this point, or has not left it yet; and since when it had been standing when that was made. */
  clean: boolean; cx: number; cz: number; patch: number;
}
/** Where on the way from a to b (0..1) the distance from m grows to r. */
function leaves(ax: number, az: number, bx: number, bz: number, mx: number, mz: number, r: number): number {
  const dx = bx - ax, dz = bz - az, px = ax - mx, pz = az - mz, a = dx * dx + dz * dz, b = px * dx + pz * dz, c = px * px + pz * pz - r * r;
  return a < 1e-12 ? 1 : Math.min(1, Math.max(0, (Math.sqrt(Math.max(0, b * b - a * c)) - b) / a));
}

export class Tracks {
  /** A ring: the oldest ones are written over. */
  readonly marks: Mark[] = [];
  /** Where the next one goes. */
  head = 0;
  /** Counts up with every change, so that a picture of it knows when to be painted again. */
  version = 0;
  private readonly feet = new Map<number, Feet>();
  private at = -1;

  /** A new day: nothing has been trodden on, and nobody has been anywhere. */
  clear(): void { this.marks.length = 0; this.head = 0; this.feet.clear(); this.at = -1; this.version++; }
  /** Fresh snow. */
  cover(): void { this.wipe(0, 0, Infinity); }
  private wipe(x: number, z: number, r: number): void { const rr = r * r; let n = 0; for (const m of this.marks) if (m.t >= 0 && (m.x - x) ** 2 + (m.z - z) ** 2 < rr) { m.t = -1; n++; } if (n) this.version++; }
  private put(x: number, z: number, dx: number, dz: number, t: number): void {
    if (frosty(x, z) < 0.5) return;
    for (const f of this.feet.values()) if (f.clean && (f.cx - x) ** 2 + (f.cz - z) ** 2 < MARK_CLEAN * MARK_CLEAN) return;
    const yaw = Math.atan2(dx, dz), m: Mark = { x, z, yaw: yaw < 0 ? yaw + Math.PI : yaw >= Math.PI ? 0 : yaw, t };
    if (this.marks.length < MARK_ROOM) this.marks.push(m); else this.marks[this.head] = m;
    this.head = (this.head + 1) % MARK_ROOM; this.version++;
  }

  /** Once per tick of news. Steps may be missing, and so may some of the animals: whoever has been out of sight for too long has not been walking. */
  step(t: number, list: Iterable<Walker>): void {
    if (t === this.at) return;
    // The clock went back: another yard, in which the same number is another animal.
    if (t < this.at) this.clear();
    this.at = t;
    for (const w of list) {
      const f = this.feet.get(w.key), away = w.act === Act.Burrow || w.act === Act.Float, late = f ? t - f.seen : Infinity;
      if (!f || away || late > GONE_AFTER || (w.x - f.x) ** 2 + (w.z - f.z) ** 2 > (FASTEST * (late + 1)) ** 2) { this.feet.set(w.key, { x: w.x, z: w.z, seen: t, mx: w.x, mz: w.z, sx: w.x, sz: w.z, since: t, clean: false, cx: 0, cz: 0, patch: -1 }); continue; }
      f.seen = t;
      if ((w.x - f.sx) ** 2 + (w.z - f.sz) ** 2 > FIDGET * FIDGET) { f.sx = w.x; f.sz = w.z; f.since = t; }
      // Boots are well insulated: a Farmer who stops to read a trail does not want to melt it, and where he is standing is no secret.
      else if (w.key && t - f.since >= SETTLED && f.patch !== f.since) { f.clean = true; f.cx = w.x; f.cz = w.z; f.patch = f.since; this.wipe(w.x, w.z, MARK_CLEAN); }
      let x = f.x, z = f.z;
      f.x = w.x; f.z = w.z;
      if (f.clean) {
        if ((w.x - f.cx) ** 2 + (w.z - f.cz) ** 2 < MARK_CLEAN * MARK_CLEAN) { f.mx = w.x; f.mz = w.z; continue; }
        const k = leaves(x, z, w.x, w.z, f.cx, f.cz, MARK_CLEAN);
        f.clean = false; f.mx = x += (w.x - x) * k; f.mz = z += (w.z - z) * k;
      }
      // Up on a bale, in the air or in the water: the next one is counted from where it comes down.
      if (w.y > 0.06 || w.y < -0.05 || w.swim) { f.mx = w.x; f.mz = w.z; continue; }
      while ((w.x - f.mx) ** 2 + (w.z - f.mz) ** 2 >= MARK_STEP * MARK_STEP) {
        const k = leaves(x, z, w.x, w.z, f.mx, f.mz, MARK_STEP), ox = f.mx, oz = f.mz;
        f.mx = x += (w.x - x) * k; f.mz = z += (w.z - z) * k;
        this.put(x, z, x - ox, z - oz, t);
      }
    }
    if (t % GONE_AFTER === 0) for (const [k, f] of this.feet) if (t - f.seen > GONE_AFTER) this.feet.delete(k);
  }
}
