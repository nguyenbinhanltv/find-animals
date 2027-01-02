// How the herd lives through the year: where each kind likes to be when it has nothing to do, and what it does there. One table.
// No season knows a trick that a person with the same few keys does not have, and one in five animals has never heard of seasons:
// whoever does something else is odd, and that is all it says.
import type { Collider, FarmMap, Kind, MapObject } from './map.ts';
import { inPond, PONDS, rotX, rotZ } from './map.ts';
import type { Season } from './season.ts';
import { SPEC, type Species } from './species.ts';

/** When it looks for a place to lie down, this often it is one of the season's. Never more of the herd at once than this; and this many of each kind could not care less. */
export const SEASONAL = 0.7, LAZY = 0.4, CROWD = 0.44, DEAF = [0.2, 0.32] as const;
/** As far as anybody walks for a better place (m). */
export const FAR = 24;

export type Where =
  /** Under a crown or a roof on posts; under a bush, for those who fit. */
  | 'shade' | 'bush'
  | 'mud' | 'lake' | 'shore' | 'barn'
  /** At the foot of a haystack. */
  | 'hay'
  /** On top of something. */
  | 'ledge'
  | 'stone' | 'sun' | 'eaves' | 'heap' | 'hole' | 'earth' | 'green' | 'beds' | 'nest' | 'open' | 'corner'
  /** Round a ring of stones with embers in it. */
  | 'embers';
/** One thing after the other, all of it on the keys that a person has: the two acts, calling, lying, standing about, going round in circles, getting up on something or down a hole, falling in behind the one in front. */
export type Deed = 'lie' | 'stand' | 'one' | 'two' | 'call' | 'lap' | 'up' | 'down' | 'file';
export interface Habit {
  at: Where;
  /** The more, the farther it is worth walking. */
  p: number;
  do: readonly Deed[];
  /** How much longer than usual it stays. */
  long?: number;
  /** Where others of its kind are already; or on the contrary. */
  mates?: 1 | -1;
}
const h = (at: Where, p: number, deeds: string, more: Pick<Habit, 'long' | 'mates'> = {}): Habit => ({ at, p, do: deeds.split(' ') as Deed[], ...more });
const near = { mates: 1 } as const, apart = { mates: -1 } as const;

/** In the order of the species: chicken, duck, pig, goat, goose, sheep, buffalo, dog, cat, rabbit. */
export const HABITS: Record<Season, readonly (readonly Habit[])[]> = {
  summer: [
    [h('shade', 1.3, 'two two lie'), h('bush', 1, 'two lie two'), h('barn', 0.7, 'two lie')],
    [h('lake', 1.6, 'stand lie one'), h('shore', 0.7, 'one lie')],
    [h('mud', 1.6, 'two lie two'), h('shade', 1, 'lie'), h('barn', 0.7, 'lie')],
    [h('ledge', 1, 'up lie'), h('shade', 0.5, 'lie')],
    [h('shore', 1.2, 'stand one lie', near), h('lake', 0.7, 'stand lie')],
    [h('shade', 1.2, 'lie', near), h('barn', 0.6, 'lie', near)],
    [h('mud', 2, 'two lie two', { long: 1.5 }), h('shade', 1, 'lie', { long: 1.3 }), h('shore', 0.9, 'lie', { long: 1.3 })],
    [h('shade', 1.2, 'lie'), h('barn', 0.6, 'lie'), h('bush', 0.5, 'lie')],
    [h('stone', 1.3, 'two lie'), h('shade', 0.9, 'lie two'), h('barn', 0.7, 'lie two'), h('ledge', 0.5, 'up lie')],
    [h('hole', 1.4, 'lie down lie'), h('bush', 1, 'lie'), h('shade', 0.7, 'lie')],
  ],
  autumn: [
    [h('hay', 1.1, 'two one two one lie'), h('heap', 1.2, 'two lie')],
    [h('hay', 0.8, 'file two two stand'), h('heap', 1.2, 'lie'), h('shore', 0.7, 'one lie')],
    [h('shade', 1.2, 'one one two lie'), h('heap', 0.9, 'one two lie')],
    [h('heap', 1.5, 'one one stand one'), h('ledge', 0.5, 'up lie')],
    [h('open', 1, 'stand call stand lie', near), h('heap', 0.7, 'lie')],
    [h('green', 1.2, 'one stand one lie', apart)],
    [h('hay', 1.3, 'one lie one', { long: 1.3 })],
    [h('heap', 1.4, 'two two lie'), h('shade', 0.8, 'lie')],
    [h('sun', 1.2, 'lie two'), h('heap', 1, 'two lie'), h('ledge', 0.5, 'up lie')],
    [h('beds', 1.1, 'one two one lie'), h('heap', 1.3, 'lie')],
  ],
  winter: [
    [h('barn', 0.8, 'lie', near), h('hay', 1.1, 'lie', near), h('embers', 0.8, 'lie', near)],
    [h('lake', 1.4, 'lap stand lap stand'), h('shore', 0.8, 'lie', near)],
    [h('barn', 0.7, 'lie', near), h('hay', 1, 'lie', near), h('embers', 1, 'lie', near)],
    [h('ledge', 1.2, 'up lie'), h('hay', 0.5, 'lie', near)],
    [h('shore', 1.2, 'stand call lie', near)],
    [h('hay', 1.3, 'lie', near), h('corner', 0.8, 'lie', near)],
    [h('embers', 1.6, 'lie one', { long: 1.5 }), h('hay', 1, 'one lie', { long: 1.5 })],
    [h('open', 1, 'lap two lap lie'), h('embers', 0.6, 'lie')],
    [h('embers', 1.4, 'two lie'), h('barn', 0.7, 'lie')],
    [h('hay', 1, 'two one two stand'), h('green', 1, 'two one stand two')],
  ],
  spring: [
    [h('earth', 1.2, 'two one two one stand')],
    [h('shore', 1.2, 'one one lie'), h('lake', 0.8, 'one stand one')],
    [h('earth', 1.3, 'one one two lie'), h('mud', 0.8, 'two lie')],
    [h('eaves', 0.9, 'lie'), h('shade', 1.1, 'one lie')],
    [h('nest', 1.2, 'stand one lie'), h('shore', 0.7, 'lie', near)],
    [h('shade', 1.2, 'lie', near), h('eaves', 0.5, 'lie', near)],
    [h('green', 1.2, 'one lie', { long: 1.3 }), h('mud', 0.9, 'two lie', { long: 1.3 })],
    [h('open', 1, 'lap two lap two lie'), h('earth', 0.6, 'two lie')],
    [h('eaves', 1, 'two lie'), h('barn', 0.5, 'lie'), h('shade', 0.8, 'lie')],
    [h('green', 1.3, 'one one two lie'), h('beds', 0.7, 'one two lie')],
  ],
};

/** Winter: where people let a small fire burn down. Bare ground with room round it, two of them in the smallest yard. */
export const EMBERS: readonly (readonly [number, number])[] = [[-10, -2.8], [8.4, 12.8], [-21.2, -11.2], [-31.6, 8.8], [28.4, 16], [-38.6, -2.4], [39.6, -15.2]];

/** A place for somebody. `a`: how much of the middle is taken by the thing itself, `b`: how far out it reaches, `n`: how much room there is, in sheep. */
export interface Nook { x: number; z: number; a: number; b: number; n: number; /** ledge: how well one has to climb */ up: number; /** hole: which one */ hole: number }
const nook = (x: number, z: number, a: number, b: number, n: number, up = 0, hole = -1): Nook => ({ x, z, a, b, n, up, hole });
/** Close to the wall all round something square. `out`: how far from the wall; `door`: not here. */
function rim(o: MapObject, w: number, d: number, out = 0.42, door: (x: number, z: number) => boolean = () => false): Nook[] {
  const list: Nook[] = [], put = (x: number, z: number): void => { if (!door(x, z)) list.push(nook(o.x + rotX(x, z, o.rot), o.z + rotZ(x, z, o.rot), 0, 0.3, 1)); };
  for (let i = 0, n = Math.max(1, Math.floor(w / 1.1)); i < n; i++) for (const s of [-1, 1]) put(((i + 0.5) / n - 0.5) * w, s * (d / 2 + out));
  for (let i = 0, n = Math.max(1, Math.floor(d / 1.1)); i < n; i++) for (const s of [-1, 1]) put(s * (w / 2 + out), ((i + 0.5) / n - 0.5) * d);
  return list;
}
/** In the barn: in the stalls and in the corners, and never on the way from one door to the other. */
const STALLS: readonly (readonly [number, number, number, number])[] = [[-1.5, 2.4, 1.3, 4], [2.5, 2, 0.7, 2], [3.4, -3.2, 1.2, 4], [-2.3, -3.1, 1, 3], [-4.6, 0.5, 0.8, 2]];

/** What one can lie under: the trunk, the crown, and how many sheep. Spruces and poplars begin at the ground, so there is nothing under them. */
const CROWN: Partial<Record<Kind, readonly [number, number, number]>> = { tree: [0.34, 2.1, 7], oak: [0.95, 4, 12], maple: [0.34, 2, 6], willow: [0.5, 2, 6], birch: [0.25, 1.1, 2] };
function find(map: FarmMap, at: Where): Nook[] {
  const of = (...kinds: string[]): MapObject[] => map.objects.filter((o) => kinds.includes(o.kind)), flat = (c: Collider): boolean => c.perch > 0;
  const free = (x: number, z: number, m: number): boolean => !map.colliders.some((c) => !c.over && !c.soft && (c.box ? Math.abs((x - c.x) * c.cos - (z - c.z) * c.sin) < c.hw + m && Math.abs((x - c.x) * c.sin + (z - c.z) * c.cos) < c.hd + m : Math.hypot(x - c.x, z - c.z) < c.r + m));
  const lake = (r: number, n: number, f: (x: number, z: number) => Nook): Nook[] => PONDS.flatMap((p, k) => { const m = k ? Math.ceil(n * 0.6) : n; return Array.from({ length: m }, (_, i) => f(p.x + Math.sin((i / m) * Math.PI * 2) * (p.rx + r), p.z + Math.cos((i / m) * Math.PI * 2) * (p.rz + r))); });
  switch (at) {
    case 'shade': return [...map.objects.flatMap((o) => { const c = CROWN[o.kind]; return c ? [nook(o.x, o.z, c[0], c[1], c[2])] : []; }), ...of('watchtower').map((o) => nook(o.x, o.z, 0, 0.85, 3))];
    case 'bush': return of('bush').map((o) => nook(o.x, o.z, 0.62, 1.3, 2));
    case 'mud': return map.spots.filter((s) => s.kind === 'wallow').map((s) => nook(s.x, s.z, 0, 2.3, 6));
    // Not where somebody may want to dive.
    case 'lake': return [...lake(-2, 10, (x, z) => nook(x, z, 0, 1, 2)), ...lake(-4.4, 5, (x, z) => nook(x, z, 0, 1, 2))].filter((q) => inPond(q.x, q.z, -0.6) && !map.spots.some((s) => s.kind === 'deep' && Math.hypot(s.x - q.x, s.z - q.z) < 1.3));
    case 'shore': return lake(1.5, 14, (x, z) => nook(x, z, 0, 0.8, 3)).filter((q) => free(q.x, q.z, 0.5));
    case 'barn': return of('barn').flatMap((o) => STALLS.map(([x, z, r, n]) => nook(o.x + x, o.z + z, 0, r, n)));
    case 'hay': return of('haystack').map((o) => nook(o.x, o.z, 1.65, 2.8, 7));
    case 'ledge': return map.colliders.filter(flat).map((c) => nook(c.x, c.z, 0, 0.5, 1, c.perch));
    case 'stone': return [...of('well').map((o) => nook(o.x, o.z, 0.85, 1.6, 2)), ...of('windmill').map((o) => nook(o.x, o.z, 2.1, 2.8, 4))];
    case 'sun': return [...of('cushion').map((o) => nook(o.x, o.z, 0, 0.4, 0.7)), ...of('coopTray').map((o) => nook(o.x, o.z, 0.4, 1.1, 1.5))];
    case 'eaves': return [
      ...of('barn').flatMap((o) => rim(o, 12, 10, 0.42, (x, z) => (x > 5.9 && Math.abs(z) < 2.8) || (z < -4.9 && Math.abs(x) < 2.5))), ...of('coop').flatMap((o) => rim(o, 3.2, 2.4)),
      ...of('shed').flatMap((o) => rim(o, 3.2, 2.1, 0.42, (_, z) => z > 1)), ...of('stallRed', 'stallBlue').flatMap((o) => rim(o, 3, 1.1)), ...of('windmill').map((o) => nook(o.x, o.z, 2.1, 2.75, 5)),
      // On the porch, out of the way of whoever comes for the keys; and hard against the glass and the logs.
      ...of('house').flatMap((o) => [-3, -1.2, 1.2, 3].map((x) => nook(o.x + rotX(x, 2, o.rot), o.z + rotZ(x, 2, o.rot), 0, 0.5, 1.5))).filter((q) => free(q.x, q.z, 0.3)), ...of('greenhouse', 'logShed').flatMap((o) => rim(o, 5.2, 3.8)).filter((q) => free(q.x, q.z, 0.25)),
    ];
    case 'heap': return map.leaves.map((c) => nook(c.x, c.z, 0, 0.7, 1.5));
    case 'hole': return map.burrows.map((o, i) => nook(o.x + Math.sin(o.yaw) * 0.75, o.z + Math.cos(o.yaw) * 0.75, 0, 0.9, 1.5, 0, i));
    case 'earth': case 'green': return map.food.filter((f) => f.kind === (at === 'earth' ? 'dirt' : 'grass')).map((f) => nook(f.x, f.z, 0, f.r, 3));
    case 'beds': return [...of('carrotBed').map((o) => nook(o.x, o.z, 1.4, 2.5, 2)), ...of('pumpkin').map((o) => nook(o.x, o.z, 0.3, 1.1, 1))];
    case 'nest': return map.spots.filter((s) => s.kind === 'nest').map((s) => nook(s.x, s.z, 1, 2.2, 1.5));
    case 'open': return map.rests.map((p) => nook(p.x, p.z, 0, 1.8, 4));
    case 'corner': { const b = map.bounds; return [nook(b.x0 + 1.5, b.z0 + 1.5, 0, 1.2, 4), nook(b.x1 - 1.5, b.z0 + 1.5, 0, 1.2, 4), nook(b.x0 + 1.5, b.z1 - 1.5, 0, 1.2, 4), nook(b.x1 - 1.5, b.z1 - 1.5, 0, 1.2, 4), nook(35.2, -8.4, 0, 1, 3), nook(35.2, -18.6, 0, 1, 3)]; }
    case 'embers': return EMBERS.map(([x, z]) => nook(x, z, 0.8, 2, 5));
  }
}
const books = new WeakMap<FarmMap, Map<Where, Nook[]>>();
/** All places of one sort in the open part of the farm. */
export function nooks(map: FarmMap, at: Where): readonly Nook[] {
  let b = books.get(map); if (!b) books.set(map, (b = new Map()));
  let l = b.get(at); if (!l) { const r = map.bounds; b.set(at, (l = find(map, at).filter((q) => q.x > r.x0 + 0.5 && q.x < r.x1 - 0.5 && q.z > r.z0 + 0.5 && q.z < r.z1 - 0.5))); }
  return l;
}

// ------------------------------------------------------------------ showers
/** What keeps the rain off. A haystack or a bush will do where there is nothing better. */
const ROOFS: readonly (readonly [Where, number])[] = [['barn', 0], ['shade', 0], ['eaves', 1], ['hay', 5], ['bush', 5]];
const SNUG = 0.24;
type Roof = readonly [Nook, number];
const tiles = new WeakMap<FarmMap, readonly [Roof[], Roof[]]>();
/** With how many metres each of them has to make up for not being a proper one. */
export function roofs(map: FarmMap, sp: Species): readonly Roof[] {
  let t = tiles.get(map); if (!t) { const all = (bush: boolean): Roof[] => ROOFS.flatMap(([at, far]) => (at === 'bush' && !bush ? [] : nooks(map, at).map((q): Roof => [q, far]))); tiles.set(map, (t = [all(false), all(true)])); }
  return t[SPEC[sp].radius > SNUG ? 0 : 1];
}
/** The roof over this head, if there is one. */
export const roofOver = (map: FarmMap, sp: Species, x: number, z: number): Nook | null => roofs(map, sp).find(([q]) => Math.hypot(q.x - x, q.z - z) < q.b + 0.15)?.[0] ?? null;
/** The same for somebody who only looks: half width and half depth of a building, or how far a crown reaches. */
const COVER: Partial<Record<Kind, readonly [number, number] | number>> = { barn: [6.2, 5.2], shed: [1.9, 2], coop: [2, 1.6], stallRed: [1.8, 1.3], stallBlue: [1.8, 1.3], tree: 2.1, oak: 4.2, maple: 2.1, willow: 2.2, birch: 1.2, watchtower: 1.5, house: [4.6, 3.1], greenhouse: [3, 2.3], logShed: [3, 2.3] };
export function dry(map: FarmMap, sp: Species, x: number, z: number): boolean {
  for (const o of map.objects) { const r = COVER[o.kind], dx = x - o.x, dz = z - o.z; if (r && (typeof r === 'number' ? dx * dx + dz * dz < r * r : Math.abs(rotX(dx, dz, -o.rot)) < r[0] && Math.abs(rotZ(dx, dz, -o.rot)) < r[1])) return true; }
  return roofOver(map, sp, x, z) !== null;
}

// ------------------------------------------------------------------ manners
const ELBOW: Readonly<Record<string, number>> = { nest: 0.75, rope: 0.9, post: 0.9, porch: 1, latch: 1, dig: 0.9, bell: 1, trap: 0.9, wagon: 2.4 };
/** The two doors of a barn: where they are, and how far round them has to stay clear. */
const DOORS: readonly (readonly [number, number, number, number])[] = [[5.85, 0, 1, 1.4], [0, -4.85, 1.2, 0.9]];
export const inDoor = (map: FarmMap, x: number, z: number): boolean => map.objects.some((o) => o.kind === 'barn' && DOORS.some(([dx, dz, w, d]) => { const px = x - o.x, pz = z - o.z; return Math.abs(rotX(px, pz, -o.rot) - dx) < w && Math.abs(rotZ(px, pz, -o.rot) - dz) < d; }));
/** Nobody settles down where somebody has to work, or where everybody has to get through. */
export const inTheWay = (map: FarmMap, x: number, z: number, r: number): boolean => inDoor(map, x, z) || map.spots.some((s) => s.kind in ELBOW && Math.hypot(s.x - x, s.z - z) < ELBOW[s.kind] + r);
