// Grid navigation for everything that is not a human.
import { fits, NO_SOLIDS } from './collide.ts';
import { byStream, inWater, onBridge, streamAt, STREAM_HW, type FarmMap } from './map.ts';
import { clamp } from './math.ts';
import { SPEC, type NavClass, type Species } from './species.ts';

export type { NavClass };
export const NAV_CLASSES: readonly NavClass[] = ['small', 'duck', 'big', 'huge', 'farmer'];
export const navClass = (sp: Species): NavClass => SPEC[sp].nav;
const RADIUS: Record<NavClass, number> = { small: 0.2, duck: 0.27, big: 0.43, huge: 0.66, farmer: 0.38 };
const CELL = 0.5;

export interface P2 { x: number; z: number }

export class Nav {
  readonly w: number; readonly h: number;
  private readonly x0: number; private readonly z0: number;
  private readonly cost: Float32Array;            // 0 = blocked
  private readonly comp: Int16Array;
  /** Something thin stands between this cell and the one to the right (1), the one below (2). */
  private readonly shut: Uint8Array;
  private readonly g: Float64Array; private readonly from: Int32Array; private readonly mark: Int32Array;
  private stamp = 0;
  private main = 1;

  constructor(readonly map: FarmMap, readonly cls: NavClass) {
    const b = map.bounds;
    this.x0 = b.x0; this.z0 = b.z0;
    this.w = Math.ceil((b.x1 - b.x0) / CELL); this.h = Math.ceil((b.z1 - b.z0) / CELL);
    const n = this.w * this.h, r = RADIUS[cls];
    this.cost = new Float32Array(n); this.comp = new Int16Array(n); this.shut = new Uint8Array(n);
    this.g = new Float64Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.cx(i), z = this.cz(j);
      // Below the planks of a bridge there is water for those who swim.
      const duck = cls === 'duck', y = duck && byStream(x) && streamAt(x, z).d < STREAM_HW - 0.3 ? -0.2 : 0;
      if (!fits(map, x, z, r, y, duck, cls === 'farmer', NO_SOLIDS)) continue;
      // Ducks like water; the farmer hates wet boots; nobody hugs walls by choice.
      let c = fits(map, x, z, r + 0.3, y, duck, cls === 'farmer', NO_SOLIDS) ? 1 : 1.7;
      if (inWater(x, z)) c *= duck ? 0.7 : 2.4;
      this.cost[j * this.w + i] = c;
    }
    // The smallest fit beside a fence on both sides of it, so a fence between two rows of cells blocks neither.
    if (r < CELL / 2) for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const c = j * this.w + i, x = this.cx(i), z = this.cz(j), h = CELL / 2; if (!this.cost[c]) continue;
      if (i + 1 < this.w && this.cost[c + 1] && !fits(map, x + h, z, 0.15, 0, true, true, NO_SOLIDS)) this.shut[c] |= 1;
      if (j + 1 < this.h && this.cost[c + this.w] && !fits(map, x, z + h, 0.15, 0, true, true, NO_SOLIDS)) this.shut[c] |= 2;
    }
    // A bridge has two floors, and this map has one: below the planks somebody swims, beside that they stand on them. No stairs in between.
    if (cls === 'duck') {
      const floor = (i: number, j: number): number => { const x = this.cx(i), z = this.cz(j); return !onBridge(x, z) ? 0 : byStream(x) && streamAt(x, z).d < STREAM_HW - 0.3 ? 2 : 1; };
      for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
        const c = j * this.w + i, here = floor(i, j); if (!here || !this.cost[c]) continue;
        if (i + 1 < this.w && here + floor(i + 1, j) === 3) this.shut[c] |= 1;
        if (j + 1 < this.h && here + floor(i, j + 1) === 3) this.shut[c] |= 2;
      }
    }
    this.label();
  }
  /** From one open cell to the one beside it. */
  private way(a: number, b: number): boolean { return !(this.shut[Math.min(a, b)] & (Math.abs(a - b) === 1 ? 1 : 2)); }
  /** The same, slantwise as well: corners are not cut. A slanting fence is a row of cells that touch at theirs, and that is no gap. */
  private next(c: number, k: number): boolean {
    const w = this.w, di = (k % w) - (c % w), dj = k - c - di;
    if (!di || !dj) return this.way(c, k);
    const h = c + di, v = c + dj;
    return !!this.cost[h] && !!this.cost[v] && this.way(c, h) && this.way(h, k) && this.way(c, v) && this.way(v, k);
  }

  private cx(i: number): number { return this.x0 + (i + 0.5) * CELL; }
  private cz(j: number): number { return this.z0 + (j + 0.5) * CELL; }
  private cell(x: number, z: number): number {
    return clamp(Math.floor((z - this.z0) / CELL), 0, this.h - 1) * this.w + clamp(Math.floor((x - this.x0) / CELL), 0, this.w - 1);
  }

  /** Flood-fill so unreachable pockets are never chosen as destinations. */
  private label(): void {
    let id = 0, best = 0;
    const stack: number[] = [];
    for (let s = 0; s < this.cost.length; s++) {
      if (!this.cost[s] || this.comp[s]) continue;
      id++; let n = 0;
      stack.push(s); this.comp[s] = id;
      while (stack.length) {
        const c = stack.pop()!; n++;
        const i = c % this.w, j = (c / this.w) | 0;
        if (i > 0) this.visit(c, c - 1, id, stack); if (i < this.w - 1) this.visit(c, c + 1, id, stack);
        if (j > 0) this.visit(c, c - this.w, id, stack); if (j < this.h - 1) this.visit(c, c + this.w, id, stack);
      }
      if (n > best) { best = n; this.main = id; }
    }
  }
  private visit(from: number, c: number, id: number, stack: number[]): void { if (this.cost[c] && !this.comp[c] && this.way(from, c)) { this.comp[c] = id; stack.push(c); } }

  /** Walkable and connected to the rest of the farm. */
  open(x: number, z: number): boolean { const b = this.map.bounds; return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && this.comp[this.cell(x, z)] === this.main; }

  private nearest(x: number, z: number): number {
    const c = this.cell(x, z);
    if (this.comp[c] === this.main) return c;
    const ci = c % this.w, cj = (c / this.w) | 0;
    for (let r = 1; r < 8; r++) {
      let best = -1, bd = Infinity;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h || Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        const k = j * this.w + i;
        if (this.comp[k] !== this.main) continue;
        const d = (this.cx(i) - x) ** 2 + (this.cz(j) - z) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** Straight walk without touching a blocked cell. */
  private straight(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.2); let was = this.cell(ax, az);
    for (let i = 1; i <= n; i++) {
      const t = i / n, c = this.cell(ax + (bx - ax) * t, az + (bz - az) * t);
      if ((i < n && !this.cost[c]) || (c !== was && !this.next(was, c))) return false;
      was = c;
    }
    return true;
  }

  /** Waypoints from a to b (excluding a), or null. */
  path(ax: number, az: number, bx: number, bz: number): P2[] | null {
    const s = this.nearest(ax, az), e = this.nearest(bx, bz);
    if (s < 0 || e < 0) return null;
    const end = this.open(bx, bz) ? { x: bx, z: bz } : { x: this.cx(e % this.w), z: this.cz((e / this.w) | 0) };
    if (this.straight(ax, az, end.x, end.z)) return [end];
    const w = this.w, ei = e % w, ej = (e / w) | 0;
    const st = ++this.stamp;
    const heapK: number[] = [], heapF: number[] = [];
    const push = (k: number, f: number): void => {
      let i = heapK.length; heapK.push(k); heapF.push(f);
      while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapK[i] = heapK[p]; heapF[i] = heapF[p]; i = p; }
      heapK[i] = k; heapF[i] = f;
    };
    const pop = (): number => {
      const top = heapK[0], k = heapK.pop()!, f = heapF.pop()!;
      const n = heapK.length;
      if (n) {
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapK[i] = heapK[c]; heapF[i] = heapF[c]; i = c; }
        heapK[i] = k; heapF[i] = f;
      }
      return top;
    };
    this.g[s] = 0; this.from[s] = -1; this.mark[s] = st;
    push(s, 0);
    let found = false;
    while (heapK.length) {
      const c = pop();
      if (c === e) { found = true; break; }
      const i = c % w, j = (c / w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= w || nj >= this.h) continue;
        const k = nj * w + ni;
        if (!this.cost[k] || !this.next(c, k)) continue;
        const ng = this.g[c] + (di && dj ? 1.414 : 1) * this.cost[k];
        if (this.mark[k] === st && ng >= this.g[k] - 1e-9) continue;
        this.mark[k] = st; this.g[k] = ng; this.from[k] = c;
        const hx = Math.abs(ni - ei), hz = Math.abs(nj - ej);
        push(k, ng + 0.7 * (Math.max(hx, hz) + 0.414 * Math.min(hx, hz)));
      }
    }
    if (!found) return null;
    const raw: P2[] = [end];
    for (let c = this.from[e]; c >= 0 && c !== s; c = this.from[c]) raw.push({ x: this.cx(c % w), z: this.cz((c / w) | 0) });
    raw.reverse();
    // String pulling.
    const out: P2[] = [];
    let px = ax, pz = az, i = 0;
    while (i < raw.length) {
      let j = Math.min(raw.length - 1, i + 24);
      while (j > i && !this.straight(px, pz, raw[j].x, raw[j].z)) j--;
      out.push(raw[j]); px = raw[j].x; pz = raw[j].z; i = j + 1;
    }
    return out;
  }
}

const cache = new Map<string, Nav>();
export function getNav(map: FarmMap, cls: NavClass): Nav {
  const k = cls + map.yard;
  let n = cache.get(k);
  if (!n) cache.set(k, (n = new Nav(map, cls)));
  return n;
}
