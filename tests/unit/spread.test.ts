// Nobody finds the whole farm standing in the middle of the yard: every corner holds about as many animals as it has room for.
import { describe, expect, it } from 'vitest';
import { sizeRule, T } from '../../src/shared/constants.ts';
import { bridgeEnd, BRIDGES, getMap, type Yard } from '../../src/shared/map.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { Mind, type Task } from '../../src/shared/npc.ts';
import { RULES, SEASONS } from '../../src/shared/season.ts';
import { ALL_SPECIES, DUCK, SHEEP } from '../../src/shared/species.ts';
import { areaOf, ground, roomiest, spread } from '../../src/shared/spread.ts';
import { World, type Animal } from '../../src/shared/world.ts';

const PLAYERS = [2, 5, 8] as const;
/** Three rounds in every season, a minute and a quarter each, looked at every five seconds after the first quarter of a minute. One round alone is a matter of luck. */
const year = (yard: Yard): { full: Map<string, number>; crowd: number } => {
  const full = new Map<string, number>(); let looks = 0, crowd = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = SEASONS[seed % 4], map = getMap(yard, RULES[s].piles), w = new World(map, seed * 31, s, RULES[s]); w.populate(sizeRule(PLAYERS[yard]).npcs); w.startHunt(T(200), []);
    for (let t = 1; t <= T(75); t++) { w.step(); w.drain(); if (t < T(15) || t % T(5)) continue; looks++; for (const [q, n] of spread(map, w.animals.map((a) => a.b))) full.set(q.key, (full.get(q.key) ?? 0) + n); crowd += Math.max(...w.animals.map((a) => w.animals.filter((o) => Math.hypot(o.b.x - a.b.x, o.b.z - a.b.z) < 5).length)); }
  }
  if (process.env.SHOW) console.log([...full].map(([k, n]) => `${k} ${(n / looks).toFixed(2)}`).join('  '), crowd / looks);
  for (const [k, n] of full) full.set(k, n / looks); return { full, crowd: crowd / looks };
};

describe('the herd over the yard', () => {
  it.each([1, 2] as const)('holds no more than half as many again in any area of yard %i as its share of the ground', (yard) => {
    const { full, crowd } = year(yard); expect(full.size).toBe(getMap(yard).zones.length);
    // One animal more or less is nothing to be seen, but in a small area it is a third of everybody who is there.
    const g = ground(getMap(yard)), all = [...g.values()].reduce((p, q) => p + q, 0), herd = sizeRule(PLAYERS[yard]).npcs;
    for (const [q, m] of g) { const room = herd * m / all, n = full.get(q.key)!; expect(n * room, q.key).toBeLessThanOrEqual(Math.max(1.5 * room, room + 1.5)); expect(n, q.key).toBeGreaterThan(0.3); }
    // Before the herd was spread out, and with carts that came to the middle of the yard, this was 23 to 26.
    expect(crowd).toBeLessThan(9);
  });
  it('divides all the ground there is, and leaves no area without', () => {
    for (const yard of [0, 1, 2] as const) { const m = getMap(yard), g = ground(m), b = m.bounds, all = [...g.values()].reduce((p, q) => p + q, 0); for (const [q, n] of g) { expect(n, q.key).toBeGreaterThan(60); expect(areaOf(m, q.x, q.z)).toBe(q); } expect(all).toBeGreaterThan((b.x1 - b.x0) * (b.z1 - b.z0) * 0.6); expect(all).toBeLessThan((b.x1 - b.x0) * (b.z1 - b.z0)); }
  });
  it('comes to one when everybody is where there is room, and to nothing where nobody is', () => {
    const m = getMap(1), q = m.zones[0], g = ground(m), all = [...g.values()].reduce((a, b) => a + b, 0), s = spread(m, [{ x: q.x, z: q.z }]); expect(s.get(q)).toBeCloseTo(all / g.get(q)!, 6); expect(s.get(m.zones[1])).toBe(0); expect([...spread(m, []).values()].every((n) => n === 0)).toBe(true);
  });
  it('sends the next ones where the fewest live, mostly', () => {
    const m = getMap(2), g = ground(m), rng = new Rng(3), homes = m.zones.filter((q) => q.who & 1), living = new Map(homes.map((q, i) => [q, i ? g.get(q)! * 0.05 : 0])); let n = 0;
    for (let i = 0; i < 200; i++) if (roomiest(m, rng, homes, (q) => living.get(q)!, 2) === homes[0]) n++; expect(n).toBeGreaterThan(150);
  });
  it('gives every kind more than one place to live in, in every yard with more than a handful of them', () => { for (const yard of [1, 2] as const) for (const sp of ALL_SPECIES) expect(getMap(yard).zones.filter((q) => q.who & (1 << sp)).length, `${sp}`).toBeGreaterThan(2); });
  it('fills up before anybody is asked, and is never as good as empty', () => {
    const w = new World(getMap(1), 5); w.populate(70); const all = getMap(1).zones.map((q) => w.crush(q.x, q.z)); expect(Math.min(...all)).toBeGreaterThan(0.2); expect(Math.max(...all)).toBeLessThan(5.3); expect(new Set(all).size).toBeGreaterThan(4);
  });
});

describe('on their way', () => {
  it('a duck on the planks of a bridge gets down to the water instead of pushing at the railing', () => {
    for (const q of BRIDGES) for (const [dx, dz] of [[0, 0], [0.4, 0.9], [-0.5, -0.8]] as const) {
      const w = new World(getMap(2), 3), mind = new Mind(7), a = (w as unknown as { add(sp: number, x: number, z: number, m: Mind, o: null): Animal }).add(DUCK, q.x + dx, q.z + dz, mind, null), to = { x: q.x, z: q.z + (q.z > 0 ? -4 : 4) }; w.startHunt(T(60), []);
      expect(bridgeEnd(a.b.x, a.b.z, to.x, to.z)).not.toBeNull(); (mind as unknown as { q: Task[] }).q = [{ k: 'go', x: to.x, z: to.z, run: false, stop: 0.3, i: 0, stuck: 0, t: 0 }]; let near = 99;
      for (let i = 0; i < T(16); i++) { w.step(); w.drain(); near = Math.min(near, dist(a.b.x, a.b.z, to.x, to.z)); } expect(near, `${q.x}, ${q.z}`).toBeLessThan(0.8);
    }
    expect(bridgeEnd(0, 0, 5, 5)).toBeNull();
  });
  it('sheep stay a flock nearly all the time, wherever the rest may go', () => {
    for (const yard of [0, 1, 2] as const) {
      let yes = 0, looks = 0;
      for (const seed of [2, 3, 4]) { const s = SEASONS[seed % 4], w = new World(getMap(yard), seed * 13, s, RULES[s]); w.populate(sizeRule(PLAYERS[yard]).npcs); w.startHunt(T(200), []); for (let t = 0; t < T(70); t++) { w.step(); w.drain(); if (t % 40 || t < T(10)) continue; looks++; const all = w.animals.filter((a) => a.b.sp === SHEEP); if (all.some((a) => all.filter((o) => o !== a && dist(o.b.x, o.b.z, a.b.x, a.b.z) < 9).length >= 3)) yes++; } }
      expect(yes / looks, `yard ${yard}`).toBeGreaterThan(0.75);
    }
  });
});
