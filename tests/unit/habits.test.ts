// The herd through the year: who goes where, that a person could do all of it, and that nobody pays for it.
import { describe, expect, it } from 'vitest';
import { T } from '../../src/shared/constants.ts';
import { CROWD, DEAF, EMBERS, HABITS, inTheWay, nooks, type Deed, type Where } from '../../src/shared/habits.ts';
import { HAPS, QUIET, SKY } from '../../src/shared/happenings.ts';
import { getMap, YARDS, type SpotKind, type Yard } from '../../src/shared/map.ts';
import { dist } from '../../src/shared/math.ts';
import { getNav, navClass } from '../../src/shared/nav.ts';
import { shore, wear } from '../../src/shared/soil.ts';
import { NO_RULES, RULES, SEASONS, type Season } from '../../src/shared/season.ts';
import { Act, ALL_SPECIES, RABBIT, SPEC, SPECIES_KEYS } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';

const all = SEASONS.flatMap((s) => ALL_SPECIES.flatMap((sp) => HABITS[s][sp].map((h) => ({ s, sp, h }))));
const farm = (yard: Yard, season: Season, seed: number, npcs: number, rules = RULES[season]): World => { const w = new World(getMap(yard, rules.piles), seed, season, rules); w.populate(npcs); return w; };
/** On the way through one of the doors of the barn. */
const inDoor = (x: number, z: number): boolean => (Math.abs(x + 14.15) < 0.9 && Math.abs(z + 2) < 1.2) || (Math.abs(x + 20) < 1 && Math.abs(z + 6.85) < 0.8);

describe('the table of the year', () => {
  it('knows every kind in every season, and the seasons differ', () => {
    for (const s of SEASONS) { expect(HABITS[s]).toHaveLength(ALL_SPECIES.length); for (const sp of ALL_SPECIES) { const l = HABITS[s][sp]; expect(l.length, `${s} ${SPECIES_KEYS[sp]}`).toBeGreaterThan(0); for (const h of l) { expect(h.p).toBeGreaterThan(0); expect(h.do.length).toBeGreaterThan(0); } } }
    for (const sp of ALL_SPECIES) expect(new Set(SEASONS.map((s) => JSON.stringify(HABITS[s][sp]))).size, SPECIES_KEYS[sp]).toBe(4);
  });
  it('asks for nothing that a person inside the same animal could not do', () => {
    const keys: readonly Deed[] = ['lie', 'stand', 'one', 'two', 'call', 'lap', 'up', 'down', 'file'];
    for (const { sp, h } of all) { expect(keys).toEqual(expect.arrayContaining([...h.do])); if (h.at === 'ledge') expect(SPEC[sp].climbs ?? 0).toBeGreaterThan(0); if (h.do.includes('up')) expect(h.at).toBe('ledge'); if (h.do.includes('down')) { expect(sp).toBe(RABBIT); expect(h.at).toBe('hole'); } }
  });
  it('has a place for everybody in every yard, with room to stand, out of the way of any work', () => {
    for (const yard of YARDS) for (const s of SEASONS) for (const sp of ALL_SPECIES) {
      const m = getMap(yard, RULES[s].piles), nav = getNav(m, navClass(sp)), size = SPEC[sp].radius;
      const good = HABITS[s][sp].flatMap((h) => nooks(m, h.at)).filter((n) => { if (n.up) return n.up <= (SPEC[sp].climbs ?? 0); for (let i = 0; i < 60; i++) { const a = i * 2.4, d = (n.a ? n.a + size : 0) + (i / 60) * Math.max(0.3, n.b - (n.a ? n.a + size : 0)), x = n.x + Math.sin(a) * d, z = n.z + Math.cos(a) * d; if (nav.open(x, z) && !inTheWay(m, x, z, size)) return true; } return false; });
      expect(good.length, `yard ${yard}, ${s}, ${SPECIES_KEYS[sp]}`).toBeGreaterThan(0);
    }
  });
  it('lets nobody lie in the doors of the barn', () => { const m = getMap(2); for (const at of ['barn', 'eaves', 'shade', 'hay'] as Where[]) for (const n of nooks(m, at)) expect(inDoor(n.x, n.z), `${at} ${n.x}, ${n.z}`).toBe(false); });
  it('puts the fires on bare ground with room round it', () => {
    const m = getMap(2); expect(nooks(getMap(0), 'embers').length).toBeGreaterThanOrEqual(2);
    for (const [x, z] of EMBERS) { expect(Math.min(...m.colliders.map((c) => dist(c.x, c.z, x, z) - c.br)), `${x}, ${z}`).toBeGreaterThan(1); expect(Math.min(...m.spots.map((c) => dist(c.x, c.z, x, z)))).toBeGreaterThan(2.5); expect(shore(x, z)).toBeGreaterThan(2); expect(wear(x, z)).toBeLessThan(0.8); }
  });
});

describe('the herd', () => {
  it('has one in five of every kind that never heard of seasons, and nobody else has when the rules are off', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const w = farm(2, 'winter', seed, 100);
      for (const sp of ALL_SPECIES) { const l = w.animals.filter((a) => a.b.sp === sp), deaf = l.filter((a) => !a.mind!.cares).length; if (!l.length) continue; expect(deaf / l.length, `${SPECIES_KEYS[sp]}, ${l.length}`).toBeGreaterThanOrEqual(0.2); expect(deaf).toBeLessThanOrEqual(Math.ceil(l.length * DEAF[1])); }
      for (const a of farm(2, 'winter', seed, 100, NO_RULES).animals) expect(a.mind!.cares).toBe(false);
    }
  });
  it('is the same herd, whether it cares or not', () => {
    const who = (w: World): string => JSON.stringify(w.animals.map((a) => [a.b.sp, a.size]));
    expect(who(farm(2, 'winter', 9, 60))).toBe(who(farm(2, 'spring', 9, 60)));
  });
});

/** Two hundred seconds with everything that can happen, and what became of everybody. */
interface Life { crowd: number; at: number[]; spin: number; door: number; heaps: number[]; done: Record<string, number>; growls: number }
const life = (yard: Yard, season: Season, rules = RULES[season], seed = 5): Life => {
  const w = farm(yard, season, seed, 100, rules), p = new Map<number, { x: number; z: number; n: number }>(), l: Life = { crowd: 0, at: ALL_SPECIES.map(() => 0), spin: 0, door: 0, heaps: [], done: {}, growls: 0 }, lying = new Map<number, number>(); const seen = ALL_SPECIES.map(() => 0);
  w.addActor('h', 'H', 'hider', true); w.deal(4); w.startHunt(T(200), HAPS); w.remove('h');
  const plain = new World(getMap(yard), seed), plan = plain as unknown as { errandEvery: number; idle: SpotKind[] }; plain.addActor('h', 'H', 'hider', true); plain.deal(4); plain.startHunt(T(200));
  // Four times as many errands as on any other day, or there would not be enough of them to count; and the same ones in every season.
  const every = Math.round(plan.errandEvery / 4), kinds = [...new Set(plan.idle)].sort(), take = w.errands.splice.bind(w.errands); (w as unknown as { errandAt: number }).errandAt = Infinity; w.errands.splice = ((i: number, n: number) => { const k = take(i, n); for (const e of k) l.done[e] = (l.done[e] ?? 0) + 1; return k; }) as typeof w.errands.splice;
  for (let t = 0; t < T(200); t++) {
    if (t % every === 0) w.errands.push(kinds[(t / every) % kinds.length]); w.step(); for (const e of w.drain()) if (e.ev.e === 'growl') l.growls++; if (t % 10) continue;
    let here = 0;
    for (const a of w.animals) {
      const b = a.b, n = a.mind!.nook, q = (a.mind as unknown as { q: { k: string }[] }).q[0]?.k, o = p.get(a.id); seen[b.sp]++; if (n) here++; if (n && dist(n.x, n.z, b.x, b.z) < n.b + 1) l.at[b.sp]++;
      for (const v of [b.x, b.z, b.y, b.yaw, b.speed]) expect(Number.isFinite(v)).toBe(true);
      if (q !== 'go' || b.act !== Act.None || !o || dist(o.x, o.z, b.x, b.z) > 0.5) p.set(a.id, { x: b.x, z: b.z, n: 0 }); else l.spin = Math.max(l.spin, (o.n += 10) / T(1));
      const k = b.speed < 0.1 && inDoor(b.x, b.z) ? (lying.get(a.id) ?? 0) + 10 : 0; lying.set(a.id, k); l.door = Math.max(l.door, k / T(1));
    }
    l.crowd = Math.max(l.crowd, here / w.animals.length); l.heaps.push(w.map.leaves.filter((h) => w.animals.some((a) => dist(a.b.x, a.b.z, h.x, h.z) < h.r)).length);
  }
  l.at = l.at.map((v, i) => v / seen[i]); return l;
};
const sum = (l: Life): number => Object.values(l.done).reduce((a, b) => a + b, 0), mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;

const year: { season: Season; l: Life; base: Life }[] = [];
describe.each(YARDS)('two hundred seconds of a hundred animals in yard %i', (yard) => {
  const base = life(yard, 'summer', NO_RULES);
  it('as it has always been', () => { expect(base.crowd).toBe(0); expect(sum(base)).toBeGreaterThan(15); });
  it.each(SEASONS)('%s: they go where the season is, never too many at once; nobody walks on the spot or lies in a door; and the work gets done', (season) => {
    const l = life(yard, season); expect(l.crowd).toBeLessThanOrEqual(0.45); expect(CROWD).toBeLessThan(0.45); expect(l.crowd).toBeGreaterThan(0.15); expect(mean(l.at)).toBeGreaterThan(0.03);
    expect(l.spin).toBeLessThan(15); expect(l.door).toBeLessThan(25);
    expect(sum(l) / sum(base)).toBeGreaterThan(0.75); expect(sum(l) / sum(base)).toBeLessThan(1.25); year.push({ season, l, base });
    // A heap with somebody in it is not always a person.
    if (season === 'autumn') { expect(mean(l.heaps)).toBeGreaterThan([0.5, 1, 1.5][yard]); expect(Math.max(...l.heaps)).toBeGreaterThanOrEqual([2, 3, 4][yard]); } else expect(Math.max(...l.heaps)).toBe(0);
  }, 60_000);
});

describe('all of them together', () => {
  const kinds = (): string[] => [...new Set(year.flatMap((y) => Object.keys(y.base.done)))];
  it('every kind of work gets done as often as ever: an egg nobody has laid would be the egg of a person', () => {
    expect(year).toHaveLength(12);
    for (const k of kinds()) {
      const now = year.reduce((n, y) => n + (y.l.done[k] ?? 0), 0), was = year.reduce((n, y) => n + (y.base.done[k] ?? 0), 0);
      // A latch takes somebody who is carrying something already. That is rare on any day, too rare to count in one (over eight days: about two thirds).
      if (k === 'latch' || was < 12) continue;
      // A dozen of them can be three more or fewer by chance alone.
      const luck = 0.25 + 0.4 / Math.sqrt(was); expect(now / was, k).toBeGreaterThan(1 - luck); expect(now / was, k).toBeLessThan(1 + luck);
    }
  });
  it('and their stomachs are no louder', () => { const r = year.reduce((n, y) => n + y.l.growls, 0) / year.reduce((n, y) => n + y.base.growls, 0); expect(r).toBeGreaterThan(0.4); expect(r).toBeLessThan(1.1); });
});

describe('wild geese', () => {
  const LONG = 600;
  const flights = (season: Season, seed: number, npcs: number, each: (w: World, heard: boolean) => void = () => {}): number[] => { const w = farm(0, season, seed, npcs), at: number[] = []; w.startHunt(T(LONG), HAPS); for (let i = 0; i < T(LONG); i++) { w.step(); let h = false; for (const { ev, r } of w.drain()) if (ev.e === 'geese') { expect(r).toBe(0); expect(w.show.now).toBeNull(); at.push(w.tick); h = true; } each(w, h); } return at; };
  it('pass in autumn, every fourth time that anything happens, and nobody down here has anything to do with it', () => {
    for (let seed = 1; seed <= 5; seed++) { const at = flights('autumn', seed, 0); expect(at.length).toBeGreaterThanOrEqual(1); expect(at.length).toBeLessThanOrEqual(4); expect(at[0]).toBeLessThan(T(SKY.geese * (QUIET[1] + 36))); for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(T(2 * QUIET[0])); }
    for (const s of ['summer', 'winter', 'spring'] as const) expect(flights(s, 2, 0)).toEqual([]);
  });
  it('and a good part of the herd stands still for it', () => {
    // Each flight against the moment before it was heard: how busy a herd is changes more from round to round than by the geese.
    let calm = 0, before = 0, n = 0; const still = (w: World): number => w.animals.filter((a) => a.b.speed < 0.1).length / 60, run = (w: World, ticks: number): void => { for (let i = 0; i < ticks; i++) { w.step(); w.drain(); } };
    for (let seed = 1; seed <= 5; seed++) { const w = farm(0, 'autumn', seed, 60); w.startHunt(T(300), []); run(w, T(14)); for (let i = 0; i < 4; i++) { w.show.call('geese'); before += still(w); run(w, 41); calm += still(w); n++; run(w, T(25)); } }
    expect(n).toBe(20); expect(calm / n).toBeGreaterThan(before / n + 0.08);
  }, 60_000);
});

describe('snow', () => {
  it('makes them look up for a moment, and then the day goes on; nobody is asked for anything', () => {
    let was = 0, then = 0;
    for (const seed of [3, 4, 5, 6]) {
      const w = farm(1, 'winter', seed, 60); w.startHunt(T(120)); for (let i = 0; i < T(8); i++) { w.step(); w.drain(); }
      const moving = (): number => w.animals.filter((a) => a.b.speed > 0.1).length; let before = 0, least = Infinity, after = 0; for (let i = 0; i < 40; i++) { w.step(); before += moving() / 40; }
      w.drain(); const acts = new Map(w.animals.map((a) => [a.id, a.b.act === Act.Rest])); const h = w.show.play('snow')!; expect(h).not.toBeNull(); let up = 0;
      while (w.show.now) { w.step(); if (w.tick - h.t < T(6)) least = Math.min(least, moving()); for (const e of w.drain()) expect(e.ev.e === 'upshot').toBe(false); } for (const a of w.animals) if (acts.get(a.id) && a.b.act !== Act.Rest) up++;
      for (let i = 0; i < 100; i++) { w.step(); after += moving() / 100; }
      expect(least).toBeLessThan(before * 0.8); expect(up).toBeLessThan(w.animals.length * 0.3); was += before; then += after;
    }
    expect(then).toBeGreaterThan(was * 0.5);
  });
  it('does not shake anybody off a piece of work', () => {
    const w = farm(2, 'winter', 4, 90), busy = (): typeof w.animals => w.animals.filter((a) => a.b.work); w.startHunt(T(120)); let n = 0;
    for (let i = 0; i < T(90) && busy().length < 3; i++) { if (i % 20 === 0) w.errands.push('bed', 'dig', 'rope', 'post'); w.step(); w.drain(); }
    const at = busy(); expect(at.length).toBeGreaterThanOrEqual(3); const was = at.map((a) => (a.mind as unknown as { pending: unknown }).pending); w.show.play('snow'); w.step();
    at.forEach((a, k) => { if ((a.mind as unknown as { pending: unknown }).pending === was[k]) n++; }); expect(n).toBe(at.length);
  });
});
