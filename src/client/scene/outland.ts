// Beyond the fence: standing crops in the nearer fields, the farms next door, rows of spruce, and a power line.
// Nobody ever gets there. It is the reason why the farm feels like a place and not like a plate.
import * as THREE from 'three';
import { clamp, Rng, smooth, TAU } from '../../shared/math.ts';
import { noise2, shore } from '../../shared/soil.ts';
import type { Season } from '../../shared/season.ts';
import type { Kit, Part, PartName } from './farm-kit.ts';
import { recolour } from './farm-trees.ts';
import { CROPS, farCoat } from './woods.ts';
import { groundY } from './ground.ts';
import { along, beyond, fieldAt, lineOf, neighbours, ROADS, roadside, type Crop, type Far } from './land.ts';
import { paintMaterial } from './paint.ts';

/** Pieces of the ring round the farm, so that whoever looks one way does not pay for the others. */
const SECTORS = 8, MID = { x: -2, z: -8 } as const;
const sector = (x: number, z: number): number => Math.floor(((Math.atan2(x - MID.x, z - MID.z) / TAU + 1) % 1) * SECTORS);
/** How much wind a vertex at height y catches. */
const SWAY: Partial<Record<Far, (y: number) => number>> = { spruce: (y) => smooth((y - 1) / 6) * 0.4, maple: (y) => smooth((y - 1) / 4) * 0.3, hillTree: (y) => smooth(y) * 0.1, tree: (y) => smooth((y - 1) / 4) * 0.3 };

/** Houses stand on slopes: half their width, so that no corner hangs in the air. */
const WIDE: Partial<Record<Far, number>> = { farmhouse: 2.6, barn: 4, church: 4, townHouse1: 2.8, townHouse2: 2.8 };
const lie = (x: number, z: number, r: number): number => (r ? Math.min(groundY(x - r, z - r), groundY(x + r, z - r), groundY(x - r, z + r), groundY(x + r, z + r)) : groundY(x, z));

/** Grows as it is filled. */
class Heap {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly idx: number[] = [];
  get n(): number { return this.pos.length / 3; }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color, k: number, sway: number): number { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.col.push(c.r * k, c.g * k, c.b * k, sway); return this.n - 1; }
  part(geo: THREE.BufferGeometry, m: THREE.Matrix4, tone: readonly [number, number, number], sway?: (y: number) => number): void {
    const P = geo.attributes.position, N = geo.attributes.normal, K = geo.attributes.color, v0 = this.n, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i); v.fromBufferAttribute(P, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      this.col.push(K.getX(i) * tone[0], K.getY(i) * tone[1], K.getZ(i) * tone[2], sway ? clamp(sway(y), 0, 1) : 0);
    }
    for (let i = 0; i < geo.index!.count; i++) this.idx.push(geo.index!.getX(i) + v0);
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}

/** Height, colour at the foot, colour at the top, and metres between the rows. */
interface Stalks { h: number; foot: string; top: string; row: number }
const STALKS: Partial<Record<Crop, Stalks>> = {
  wheat: { h: 0.85, foot: '#a98f4c', top: '#e6c874', row: 1.15 }, barley: { h: 0.7, foot: '#98935a', top: '#d3cb8c', row: 1.05 }, rape: { h: 0.9, foot: '#84924a', top: '#ecca4b', row: 1.25 },
  maize: { h: 1.7, foot: '#55622f', top: '#a3aa5c', row: 1.6 },
};
/** So far from the fence one can still tell a stalk from a stroke of the brush. */
const REACH = 46;

export class Outland {
  readonly group = new THREE.Group();
  private readonly trash: { dispose(): void }[] = [];
  private readonly crops: THREE.Mesh[] = [];
  /** Every tree, where its colours begin in which sector, and what it was mixed with. */
  private readonly trees: { name: PartName; part: Part; at: number; v0: number; v: number; tone: readonly [number, number, number]; geo: THREE.BufferGeometry | null }[] = [];
  /** The crops as they were sown. */
  private readonly ripe: Float32Array[] = [];
  private season: Season | null = null;
  tris = 0;

  constructor(kit: Kit) {
    this.group.name = 'outland';
    this.build(kit); this.sow(); this.wire();
  }

  private add(h: Heap, mat: THREE.Material, name: string): THREE.Mesh {
    const g = h.done(), m = new THREE.Mesh(g, mat);
    m.name = name; m.matrixAutoUpdate = false; this.group.add(m); this.trash.push(g); this.tris += h.idx.length / 3;
    return m;
  }

  private build(kit: Kit): void {
    const heaps = Array.from({ length: SECTORS }, () => new Heap()), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const o of neighbours()) {
      // Two of them came without a size of their own.
      const k = o.part === 'hillTree' || o.part === 'farmhouse' ? o.s / kit.get(o.part).box.max.y : o.s, low = o.part === 'bridge' ? 0.05 : lie(o.x, o.z, WIDE[o.part] ?? 0) - (o.part === 'farmhouse' ? 0.25 : 0.06), tone = 0.92 + o.v * 0.14, warm = (((o.v * 7) % 1) - 0.5) * 0.08;
      m.compose(at.set(o.x, low, o.z), q.setFromAxisAngle(up, o.rot), sc.setScalar(k));
      const name = o.part as PartName, part = kit.get(name), i = sector(o.x, o.z), mix = [tone * (1 + warm), tone, tone * (1 - warm)] as const;
      if (farCoat(name, part, 'summer', o.v)) this.trees.push({ name, part, at: i, v0: heaps[i].n, v: o.v, tone: mix, geo: null });
      heaps[i].part(part.geo, m, mix, SWAY[o.part]);
    }
    // Trees bring the colours of every season along, and nobody repaints the shutters for the spring.
    const mat = paintMaterial({ scale: 0.7, sway: 'attr', brush: 0.7, season: false });
    for (const [i, h] of heaps.entries()) if (h.idx.length) { const g = this.add(h, mat, 'neighbours').geometry; for (const t of this.trees) if (t.at === i) t.geo = g; }
  }

  /** Another time of the year. Between two rounds, so it may take a few milliseconds. */
  dress(s: Season): void {
    if (s === this.season) return;
    this.season = s; const pots = new Map<string, ArrayLike<number>>();
    for (const t of this.trees) {
      const key = `${t.name} ${Math.floor(((t.v * 13.7) % 1) * 12)}`; let K = pots.get(key); if (!K) pots.set(key, K = farCoat(t.name, t.part, s, t.v)!);
      const c = t.geo!.attributes.color, a = c.array as Float32Array;
      for (let i = 0, o = t.v0 * 4; i < K.length; i += 3, o += 4) { a[o] = K[i] * t.tone[0]; a[o + 1] = K[i + 1] * t.tone[1]; a[o + 2] = K[i + 2] * t.tone[2]; }
      c.needsUpdate = true;
    }
    for (const [i, m] of this.crops.entries()) {
      const { position, normal, color } = m.geometry.attributes, a = color.array as Float32Array, old = this.ripe[i], coat = CROPS[s], K = coat ? recolour(position.array, normal.array, old, coat) : old;
      for (let k = 0, o = 0; k < K.length; k += 3, o += 4) { a[o] = K[k]; a[o + 1] = K[k + 1]; a[o + 2] = K[k + 2]; }
      color.needsUpdate = true;
    }
  }

  /** Rows of standing crop, each a torn strip of paper set on edge. */
  private sow(): void {
    const heaps = Array.from({ length: SECTORS }, () => new Heap()), rng = new Rng(909), foot = new THREE.Color(), top = new THREE.Color(), STEP = 1.5;
    // Walked in the frame of the fields: b counts rows, a goes along them.
    for (let b = -130; b < 120; b += 0.5) for (let a = -140; a < 130; a += STEP) {
      const x = a * 0.94 - b * 0.34, z = a * 0.34 + b * 0.94, norm = 0.94 * 0.94 + 0.34 * 0.34, px = x / norm, pz = z / norm, far = beyond(px, pz);
      if (far < 6 || far > REACH) continue;
      const f = fieldAt(px, pz), s = STALKS[f.crop];
      if (!s || f.edge < 1.3) continue;
      const row = along(px, pz), n = Math.round(row / s.row); if (Math.abs(row - n * s.row) > 0.25) continue;
      // Further out every other row will do.
      if (far > 22 && n % 2) continue;
      if (shore(px, pz) < 2 || roadside(px, pz) < 1) continue;
      const thin = noise2(px * 0.3 + 11, pz * 0.3); if (thin < 0.2) continue;
      const h = heaps[sector(px, pz)], tall = s.h * (0.86 + thin * 0.24), y = groundY(px, pz) - 0.03, tone = 0.88 + rng.next() * 0.2, lean = rng.range(-0.1, 0.1);
      foot.set(s.foot); top.set(s.top);
      // Along the row, and close to the fence also across it: seen from the end a row is nothing but an edge.
      for (const [half, cos, sin] of far < 24 ? [[STEP / 2 + 0.06, 0.94, 0.34], [s.row * 0.46, -0.34, 0.94]] as const : [[STEP / 2 + 0.06, 0.94, 0.34]] as const) {
        const ux = cos * half, uz = sin * half, n1 = (far < 20 && half > 0.6 ? 7 : 5) + (f.crop === 'maize' && far < 24 ? 6 : 0);
        const p = h.vertex(px - ux, y, pz - uz, 0, 1, 0, foot, tone * 0.8, 0), r = h.vertex(px + ux, y, pz + uz, 0, 1, 0, foot, tone * 0.8, 0), teeth: number[] = [];
        for (let i = 0; i < n1; i++) { const t = i / (n1 - 1) * 2 - 1, up = i % 2 ? 1 : f.crop === 'maize' ? 0.42 : 0.66, nod = lean + rng.range(-0.09, 0.09); teeth.push(h.vertex(px + ux * t + nod, y + tall * up * rng.range(0.84, 1.12), pz + uz * t - nod, 0, 1, 0, top, tone * (i % 2 ? 1.06 : 0.9), Math.min(1, tall * up * 0.5))); }
        const mid = (n1 - 1) / 2; h.idx.push(p, r, teeth[mid]);
        for (let i = 0; i < mid; i++) h.idx.push(p, teeth[i + 1], teeth[i], r, teeth[mid + i + 1], teeth[mid + i]);
      }
    }
    const mat = paintMaterial({ scale: 1.1, sway: 'attr', brush: 0.6, side: THREE.DoubleSide, upright: true, season: false });
    for (const h of heaps) if (h.idx.length) { this.crops.push(this.add(h, mat, 'crops')); this.ripe.push(Float32Array.from({ length: h.n * 3 }, (_, i) => h.col[Math.floor(i / 3) * 4 + i % 3])); }
  }

  /** Two wires from pole to pole, and they hang as wires do. */
  private wire(): void {
    const p: number[] = [];
    for (const r of [ROADS[0], ROADS[1]]) {
      const poles = lineOf(r);
      for (let i = 1; i < poles.length; i++) for (const side of [-0.6, 0.6]) {
        const [ax, az, ar] = poles[i - 1], [bx, bz, br] = poles[i], x0 = ax + Math.cos(ar) * side, z0 = az - Math.sin(ar) * side, x1 = bx + Math.cos(br) * side, z1 = bz - Math.sin(br) * side, y0 = groundY(ax, az) + 6.35, y1 = groundY(bx, bz) + 6.35;
        for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) p.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * t * (1 - t) * 0.9, z0 + (z1 - z0) * t);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const mat = new THREE.LineBasicMaterial({ color: '#4a4238', transparent: true, opacity: 0.55 }), l = new THREE.LineSegments(g, mat);
    l.name = 'wires'; l.matrixAutoUpdate = false; this.group.add(l); this.trash.push(g, mat);
  }

  /** Low quality does without the standing crops: the picture on the ground has their rows anyway. */
  setLush(on: boolean): void { for (const c of this.crops) c.visible = on; }
  dispose(): void { for (const t of this.trash) t.dispose(); this.group.removeFromParent(); }
}
