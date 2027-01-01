// What has been moved, gnawed, dug up or laid. Server and client keep the same book from the same messages.
import { CART_SHIFT, WAGON_TICKS } from './constants.ts';
import { cartCollider, cartPose, newCart } from './collide.ts';
import { makeCollider, WAGON, type Burrow, type Collider, type FarmMap, type Post } from './map.ts';
import { dist, lerp, smooth } from './math.ts';

export type TraceKind = 'egg' | 'hole' | 'rope' | 'post' | 'key' | 'latch' | 'bubbles' | 'heap' | 'wagon' | 'bell' | 'trap' | 'bike';
/** Says what happened where. Never who did it: nobody can tell, and nobody is told. */
export interface Trace { k: TraceKind; /** spot; for a trap its number */ id: number; /** how often, or which state */ n: number; /** when */ t: number; x: number; z: number; yaw: number }

export class Props {
  /** Holes of this farm, dug ones at the end. */
  readonly holes: Burrow[];
  readonly askew: boolean[];
  bike: Post;
  wagonAt: 0 | 1 = 0;
  wagonT = -1e9;
  /** The last word on every thing, in the order in which it was said. */
  private readonly book = new Map<string, Trace>();
  private readonly solid: Collider[];

  constructor(readonly map: FarmMap) {
    this.holes = [...map.burrows]; this.askew = map.traps.map(() => false); this.bike = map.bike;
    this.solid = [...map.routes.map(() => newCart()), ...(map.wagon ? [makeCollider(0, 0, 0, WAGON.hw * 2, WAGON.hd * 2, WAGON.h, { sight: true })] : [])];
  }

  /** How often has this happened here? */
  count(k: TraceKind, id: number): number { return this.book.get(k + id)?.n ?? 0; }
  at(k: TraceKind, id: number): Trace | undefined { return this.book.get(k + id); }
  *all(): Iterable<Trace> { yield* this.book.values(); }
  apply(e: Trace): void {
    const key = e.k + e.id;
    this.book.delete(key); this.book.set(key, e);
    if (e.k === 'wagon') { this.wagonAt = e.n ? 1 : 0; this.wagonT = e.t; }
    else if (e.k === 'trap') this.askew[e.id] = e.n > 0;
    else if (e.k === 'bike') this.bike = { x: e.x, z: e.z, yaw: e.yaw };
    else if (e.k === 'heap' && e.n >= 2 && this.map.burrows.length && !this.holes.some((h) => h.x === e.x && h.z === e.z)) {
      // A new hole finds its way to the far end of the nearest tunnel.
      const near = this.map.burrows.reduce((a, b) => (dist(b.x, b.z, e.x, e.z) < dist(a.x, a.z, e.x, e.z) ? b : a));
      this.holes.push({ x: e.x, z: e.z, yaw: e.yaw, to: near.to });
    }
  }

  wagon(tick: number): (Post & { moving: boolean; k: number }) | null {
    const w = this.map.wagon;
    if (!w) return null;
    const a = w[this.wagonAt ? 0 : 1], b = w[this.wagonAt], k = Math.min(1, Math.max(0, (tick - this.wagonT) / WAGON_TICKS)), e = smooth(k);
    return { x: lerp(a.x, b.x, e), z: lerp(a.z, b.z, e), yaw: b.yaw, moving: k < 1, k };
  }
  /** Everything big that moves, where it is at this tick. The list belongs to this book and is filled anew by the next call. */
  solids(tick: number, epoch: number, into: Collider[] = this.solid): readonly Collider[] {
    const n = this.map.routes.length;
    for (let i = 0; i < n; i++) cartCollider(this.cart(i, tick, epoch), into[i]);
    const w = this.wagon(tick);
    if (w) { const c = into[n]; c.x = w.x; c.z = w.z; c.cos = Math.cos(w.yaw); c.sin = Math.sin(w.yaw); }
    return into;
  }
  /** A second list for somebody who looks at the past while the present is in use. */
  spare(): Collider[] { return this.solid.map((c) => ({ ...c })); }
  cart(i: number, tick: number, epoch: number): ReturnType<typeof cartPose> { return cartPose(this.map.routes[i], cartTime(i, tick, epoch)); }
}
/** The clock of one cart; negative = it has not set out yet. */
export const cartTime = (i: number, tick: number, epoch: number): number => (Number.isFinite(epoch) && epoch >= 0 ? tick - epoch - i * CART_SHIFT : -1);
