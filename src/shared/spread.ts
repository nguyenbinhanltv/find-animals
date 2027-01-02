// Who lives where, in numbers: every yard is divided among its zones, and each of them should hold as many animals as it has room for.
import type { FarmMap, Zone } from './map.ts';
import type { Rng } from './math.ts';
import { getNav } from './nav.ts';

/** The ground that is nearer to this zone than to any other. */
export function areaOf(map: FarmMap, x: number, z: number): Zone {
  let best = map.zones[0], near = Infinity;
  for (const q of map.zones) { const d = Math.hypot(q.x - x, q.z - z) - q.r; if (d < near) { near = d; best = q; } }
  return best;
}
const books = new WeakMap<FarmMap, Map<Zone, number>>();
/** Square metres of every area that somebody can stand on or swim in. */
export function ground(map: FarmMap): ReadonlyMap<Zone, number> {
  let m = books.get(map); if (m) return m;
  books.set(map, (m = new Map(map.zones.map((q) => [q, 0])))); const b = map.bounds, feet = getNav(map, 'small'), fins = getNav(map, 'duck');
  for (let x = b.x0 + 0.5; x < b.x1; x++) for (let z = b.z0 + 0.5; z < b.z1; z++) if (feet.open(x, z) || fins.open(x, z)) { const q = areaOf(map, x, z); m.set(q, m.get(q)! + 1); }
  return m;
}
/** A home for a few more of them: usually where the most room is left, and never quite as one would have worked it out. */
export function roomiest(map: FarmMap, rng: Rng, homes: readonly Zone[], living: (q: Zone) => number, more: number): Zone {
  const g = ground(map); let best = homes[0], least = Infinity;
  for (const q of homes) { const full = (living(q) + more) / Math.max(1, g.get(q)!) * (q.draw ?? 1) * rng.range(0.8, 1.25); if (full < least) { least = full; best = q; } }
  return best;
}
/** For every area the share of these animals that is in it, divided by its share of the ground: 1 = as many as its size would suggest. */
export function spread(map: FarmMap, at: readonly { x: number; z: number }[]): Map<Zone, number> {
  const g = ground(map), all = [...g.values()].reduce((p, q) => p + q, 0), n = new Map<Zone, number>();
  for (const p of at) { const q = areaOf(map, p.x, p.z); n.set(q, (n.get(q) ?? 0) + 1); }
  return new Map([...g].map(([q, m]) => [q, ((n.get(q) ?? 0) / Math.max(1, at.length)) / (m / all)]));
}
