// The woods of the wide map: oaks, maples and birches that lose their leaves, and what grows beyond the fence.
// The tree of the orchard has a file of its own, and so many habits that it needs one.
import * as THREE from 'three';
import { SEASONS, type Season } from '../../shared/season.ts';
import type { Part, PartName } from './farm-kit.ts';
import { add, around, BARK, bark, branches, BUSH, CHERRY, COATS, GREEN, Grower, len, mix, ramp, recolour, rgb, sub, TREE, Trees, unit, WEED, type Coat, type Leafage, type Ramp, type RGB, type Room, type V3 } from './farm-trees.ts';

// ------------------------------------------------------------------ what the wide map grows besides
/** Blue and purple: the heads of hydrangeas and lavender. */
const blue = (r: number, g: number, b: number): boolean => b > g * 1.06 && b > r * 1.02;
const faded = (k: number, to: RGB): NonNullable<Coat['petal']> => (r, g, b) => { if (!blue(r, g, b)) return null; const v = (r + g + b) / 1.7; return mix([r, g, b], [to[0] * v, to[1] * v, to[2] * v], k); };
const ROSE = (r: number, g: number, b: number): boolean => r > g * 1.3 && b > g * 0.85;
Object.assign(COATS, {
  spruce: { summer: { leaf: ramp('#2E4638', '#48654C', '#75926A'), all: 1.15 }, autumn: { leaf: ramp('#344834', '#516A48', '#7F9566'), all: 1.15 }, winter: { leaf: ramp('#33473E', '#4C6357', '#748C80'), all: 1.15 }, spring: { leaf: ramp('#3C5A3C', '#5D7F4E', '#96B46E'), all: 1.15 } },
  // The yellow twigs of a weeping willow stay on all winter, and so does whoever stands behind them.
  willow: { summer: { leaf: ramp('#435E36', '#6D8A44', '#A5B866'), all: 1.12 }, autumn: { leaf: ramp('#8A7630', '#C3A945', '#E6D27C'), all: 1.12 }, winter: { leaf: ramp('#7C6434', '#AE924F', '#CDB67C'), all: 1.12 }, spring: { leaf: ramp('#7B9A42', '#AEC65A', '#DBE392'), all: 1.12 } },
  // A poplar without leaves is a broom that somebody has stood up, and hides as much as one. In the morning it is white from head to foot.
  poplar: { summer: { leaf: ramp('#36502C', '#56743A', '#88A254'), all: 1.1 }, autumn: { leaf: ramp('#9A7A26', '#D6AE3A', '#F2D873'), all: 1.1 }, winter: { leaf: ramp('#85858A', '#A5ABB3', '#BDC8D4'), all: 1.1 }, spring: { leaf: ramp('#688A3E', '#9ABA54', '#CCD984'), all: 1.1 } },
  hydrangea: { summer: BUSH.summer, autumn: { ...BUSH.autumn, petal: faded(0.75, [1.02, 0.86, 0.78]) }, winter: { leaf: ramp('#5A4C38', '#7C6C50', '#A09072'), petal: faded(0.92, [1, 0.87, 0.68]) }, spring: { ...BUSH.spring, petal: faded(0.9, [0.92, 1.05, 0.62]) } },
  lavender: { summer: { leaf: ramp('#48583E', '#6C7C56', '#98A67C') }, autumn: { leaf: ramp('#5A6044', '#80845E', '#A8A680'), petal: faded(0.7, [0.98, 0.9, 0.82]) }, winter: { leaf: ramp('#5A6250', '#80887A', '#A4AC9E'), petal: faded(0.85, [0.96, 0.92, 0.84]) }, spring: { leaf: ramp('#5C7048', '#849A64', '#B2C08A'), petal: faded(0.62, [0.86, 0.98, 0.78]) } },
  // Sown in the autumn, green in the spring, gold when it is hot.
  wheat: { summer: { leaf: BUSH.summer.leaf }, autumn: { leaf: ramp('#8A6A36', '#B8934E', '#DDBE7C'), all: 9 }, winter: { leaf: ramp('#85754F', '#AC9C74', '#CBBF9C'), all: 9 }, spring: { leaf: ramp('#5E8038', '#8FB04C', '#C6D67E'), all: 9 } },
  ranchGate: { summer: WEED.summer, autumn: WEED.autumn, winter: { ...WEED.winter, petal: (r: number, g: number, b: number) => (ROSE(r, g, b) ? [r * 0.66, g * 0.86, b * 0.62] as RGB : null) }, spring: { ...WEED.spring, petal: (r: number, g: number, b: number) => (ROSE(r, g, b) ? [g * 0.92, g * 1.2, b * 0.74] as RGB : null) } },
} satisfies Partial<Record<PartName, Record<Season, Coat>>>);

// ------------------------------------------------------------------ oaks, maples, birches
/** The same wood without its leaves: where a bough of the model ends, smaller ones go on. */
function barren(wood: Leafage, seed: number, [n, low, l, r, depth]: Barren, colour: RGB): Leafage {
  const g = new Grower(seed), rng = g.rng, paint = bark(colour), P = wood.P, at: V3[] = [], tips: V3[] = [];
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] > low) at.push([P[i], P[i + 1], P[i + 2]]);
  // The corners that are farthest from each other, and from the stem: the ends.
  let best = at.reduce((a, b) => (b[1] > a[1] ? b : a), at[0]);
  for (let i = 0; i < n && best; i++) {
    tips.push(best); let far = -1;
    for (const p of at) { const d = Math.min(...tips.map((t) => len(sub(t, p)))) * (0.35 + Math.hypot(p[0], p[2])); if (d > far) { far = d; best = p; } }
  }
  for (const [i, p] of tips.entries()) { const out = Math.hypot(p[0], p[2]); branches(g, add(p, [0, -0.04, 0]), i && out > 0.12 ? unit([p[0] / out, rng.range(0.55, 1), p[2] / out]) : around(seed + i, 2), l * rng.range(0.85, 1.15), r, depth, paint, () => undefined, 0.9, 0.08); }
  return g.done();
}
/** How many boughs go on, from what height, how long, how thick, and how often they fork. */
type Barren = readonly [n: number, low: number, l: number, r: number, depth: number];
/** The big woods of the wide map. One coat or several for a season; none means: as it was painted. */
interface Grove { bark: RGB; bare: Barren; coats: Record<Exclude<Season, 'winter'>, readonly (Coat | null)[]> }
const whole = (a: Ramp, b?: Ramp): Coat => ({ leaf: a, all: Infinity, ...(b ? { also: b } : {}) });
const GROVE: Partial<Record<PartName, Grove>> = {
  oak: { bark: BARK, bare: [8, 3, 1.25, 0.12, 3], coats: {
    summer: [whole(ramp('#2F4727', '#4D6B37', '#809A52'))], autumn: [whole(ramp('#743F20', '#AE6A34', '#D79C57'), ramp('#82391E', '#B9582E', '#DE8C4E'))], spring: [whole(ramp('#627E3A', '#96B052', '#CBD57E'))] } },
  maple: { bark: BARK, bare: [10, 2.2, 0.85, 0.065, 2], coats: {
    summer: [whole(ramp('#314B29', '#527039', '#86A052'))],
    // Sugar maples do not agree on a colour. That is what people come for.
    autumn: [null, whole(ramp('#8E2F1E', '#CC4A28', '#EE8442'), ramp('#9A3A20', '#D8602E', '#F29A50')), whole(ramp('#B9741F', '#EBA733', '#FBD36C'), ramp('#B5601F', '#E68A30', '#F7BC5A'))],
    spring: [whole(ramp('#6E8A3A', '#A4BC50', '#D6DB80'), ramp('#86843A', '#BCAE52', '#DFCC82'))] } },
  birch: { bark: rgb('#8A7C70'), bare: [8, 2.9, 0.8, 0.045, 2], coats: {
    summer: [whole(ramp('#44602F', '#708E43', '#A8BB66'))], autumn: [whole(ramp('#B5822A', '#EAB63F', '#FFE28C'), ramp('#A98A30', '#DEC04A', '#F7E690'))], spring: [whole(ramp('#719644', '#A6C45C', '#D6E090'))] } },
};

// ------------------------------------------------------------------ beyond the fence
/** From so far away a tree without leaves is a grey brush. What blossoms, does it at the edge of the fields. */
const BRUSH: Coat = { leaf: ramp('#574B45', '#7A6D65', '#9A8F88') };
const FAR_TREE: Record<Season, readonly Coat[]> = {
  summer: [{ leaf: GREEN.summer }, { leaf: ramp('#34502B', '#577A3A', '#8BA654') }], autumn: [TREE.orange!, TREE.rust!, TREE.yellow!, { leaf: ramp('#7D7A30', '#A9A043', '#D3C767') }],
  winter: [BRUSH], spring: [{ leaf: GREEN.spring }, { leaf: ramp('#6C8F42', '#9CBB58', '#CDDB86') }, { leaf: CHERRY }],
};
const mapleLeaf = (r: number, g: number, b: number): boolean => b < g * 0.69 || r > g * 1.55, asLeaf = (c: Coat): Coat => ({ leaf: c.leaf, also: c.also, leafy: mapleLeaf });
const FAR: Partial<Record<PartName, Record<Season, readonly (Coat | null)[]>>> = {
  tree: FAR_TREE, hillTree: FAR_TREE, spruce: { summer: [COATS.spruce!.summer], autumn: [COATS.spruce!.autumn], winter: [COATS.spruce!.winter], spring: [COATS.spruce!.spring] },
  maple: { ...(Object.fromEntries(Object.entries(GROVE.maple!.coats).map(([s, l]) => [s, l.map((c) => c && asLeaf(c))])) as Record<Exclude<Season, 'winter'>, (Coat | null)[]>), winter: [asLeaf(BRUSH)] },
};
/** The standing crops round about: sown in the autumn, green in the spring. */
export const CROPS: Record<Season, Coat | null> = { summer: null, autumn: null, winter: { leaf: ramp('#8A7C5C', '#AFA283', '#CBC2A6'), all: 9 }, spring: { leaf: ramp('#61843A', '#92B14E', '#C4D57C'), all: 9 } };
/** Colours of something that grows far away, or null if it looks the same all year. `v`: which one of its kind it is, 0..1. */
export function farCoat(name: PartName, part: Part, s: Season, v: number): ArrayLike<number> | null {
  const list = FAR[name]?.[s]; if (!list || !part.real) return null;
  const a = part.geo.attributes, c = list[Math.floor(((v * 13.7) % 1) * list.length)];
  return c ? recolour(a.position.array, a.normal.array, a.color.array, c) : a.color.array;
}

/** One kind of tree, taken apart: what stays all year, and the crowns that do not. */
interface Stem { trunk: Part; old: Leafage; crown(s: Season, v: number, star: boolean): Leafage; room(v: number, star: boolean): Room }
/** Some of the triangles of a part, as a leafage of their own. */
function pick(part: Part, list: readonly number[]): Leafage {
  const a = part.geo.attributes, at = new Map<number, number>(), id = list.map((v) => { let k = at.get(v); if (k === undefined) at.set(v, k = at.size); return k; });
  const take = (src: ArrayLike<number>): Float32Array => { const o = new Float32Array(at.size * 3); for (const [v, k] of at) for (let j = 0; j < 3; j++) o[k * 3 + j] = src[v * 3 + j]; return o; };
  return { P: take(a.position.array), N: take(a.normal.array), K: take(a.color.array), I: new Uint32Array(id) };
}
/** Sorts the triangles of a tree into wood and leaves. */
function split(tree: Part, leaf: (low: number, r: number, g: number, b: number) => boolean): { trunk: Part; wood: Leafage; old: Leafage } {
  const a = tree.geo.attributes, P = a.position.array, K = a.color.array, I = tree.geo.index!.array, wood: number[] = [], crown: number[] = [];
  for (let i = 0; i < I.length; i += 3) {
    let r = 0, g = 0, b = 0, low = 9; for (let k = 0; k < 3; k++) { const v = I[i + k] * 3; r += K[v]; g += K[v + 1]; b += K[v + 2]; low = Math.min(low, P[v + 1]); }
    (leaf(low, r, g, b) ? crown : wood).push(I[i], I[i + 1], I[i + 2]);
  }
  const w = pick(tree, wood), geo = new THREE.BufferGeometry();
  for (const [n, src] of [['position', w.P], ['normal', w.N], ['color', w.K]] as const) geo.setAttribute(n, new THREE.BufferAttribute(src, 3));
  geo.setIndex(new THREE.BufferAttribute(w.I, 1)); geo.computeBoundingBox();
  return { trunk: { geo, tris: wood.length / 3, box: geo.boundingBox!, real: tree.real }, wood: w, old: pick(tree, crown) };
}
const roomy = (old: Leafage, crown: Stem['crown']): Stem['room'] => (v, star) => { const all = [old, ...SEASONS.map((s) => crown(s, v, star))]; return { verts: Math.max(...all.map((c) => c.P.length / 3)), index: Math.max(...all.map((c) => c.I.length)) }; };

/** Every tree that looks different in winter. */
export class Woods {
  private readonly stems = new Map<string, Stem>();

  /** `big`: the models of GROVE, as far as they have arrived. */
  constructor(tree: Part, big: Partial<Record<PartName, Part>> = {}) {
    const own = new Trees(tree);
    this.stems.set('tree', { trunk: own.trunk, old: own.old, crown: (s, v, star) => own.crown(s, v, star), room: (v, star) => own.room(v, star) });
    for (const [name, grove] of Object.entries(GROVE) as [PartName, Grove][]) {
      const part = big[name]; if (!part?.real) continue;
      // Here a maple may be as red as it likes: no bark has so little blue in it. And nothing that anybody could stand behind counts as a crown.
      const { trunk, wood, old } = split(part, (low, r, g, b) => low > 1.95 && (b < g * 0.47 || r > g * 2.4));
      const made = new Map<Season, Leafage[]>([['winter', [0, 1].map((i) => barren(wood, 31 + i * 16, grove.bare, grove.bark))]]);
      for (const [s, coats] of Object.entries(grove.coats) as [Season, readonly (Coat | null)[]][]) made.set(s, coats.map((c) => (c ? { ...old, K: recolour(old.P, old.N, old.K, c) } : old)));
      const crown: Stem['crown'] = (s, v) => { const list = made.get(s)!; return list[Math.floor(((v * 13.7) % 1) * list.length)]; };
      this.stems.set(name, { trunk, old, crown, room: roomy(old, crown) });
    }
  }
  /** Which trees the woods are made of. */
  static readonly GROVE = Object.keys(GROVE) as readonly PartName[];
  of(name: string): Stem | undefined { return this.stems.get(name); }
}
