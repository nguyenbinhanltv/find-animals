// Eight people who hit every key there is, lose their lines, go home and come back, for a whole evening in which
// everything happens that can. Nothing breaks, nobody ends up nowhere, and every round comes to an end.
import { describe, expect, it } from 'vitest';
import { EYE, sizeRule, T } from '../../src/shared/constants.ts';
import { HAPS, UFO_OVER, type HapKind } from '../../src/shared/happenings.ts';
import { dist, Rng, yawTo } from '../../src/shared/math.ts';
import { B, INPUT_BITS, type ClientMsg } from '../../src/shared/protocol.ts';
import { huntFor } from '../../src/shared/season.ts';
import { ALL_SPECIES, SPEC } from '../../src/shared/species.ts';
import { Guest, NAMES, SHAPES, Table } from './kit.ts';

const ODD: unknown[] = [NaN, Infinity, -Infinity, -1, 0, 1, 1.5, 1e9, 2 ** 53, 1e308, '', '7', 'x'.repeat(3000), null, undefined, true, [], [1], {}, { valueOf: 1 }, '__proto__'];
/** Not drawn by lot, so that the evening stays the one it was before there was any weather. */
const WEATHER = ['winter', 7, null, 'turn', 'monsoon', 'autumn', {}, 'spring']; let letters = 0;
// Whoever goes home or starts a round does so on purpose further down.
const TYPES = ['i', 'loaded', 'pick', 'card', 'grain', 'react', 'name', 'board', 'keep', 'prank', 'ping', 'swap', 'nonsense', ''], KEYS = ['s', 'b', 'm', 'y', 'p', 'v', 'k', 'sp', 'x', 'z', 'r', 'name', 'i', 'c', 'ms'];

/** Every number on the farm is one, and everybody is on the farm. */
const healthy = (t: Table, when: string): void => {
  const w = t.r.world, r = w.map.bounds, bad: string[] = [], num = (o: object, who: string): void => { for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${who}.${k}`); };
  for (const a of w.animals) { num(a.b, `animal ${a.id}`); num({ ate: a.ate, growl: a.growl, hush: a.hush }, `animal ${a.id}`); if (a.b.x < r.x0 - 0.5 || a.b.x > r.x1 + 0.5 || a.b.z < r.z0 - 0.5 || a.b.z > r.z1 + 0.5 || a.b.y < -1 || a.b.y > 4) bad.push(`animal ${a.id} at ${a.b.x},${a.b.y},${a.b.z}`); }
  if (w.farmer) { num(w.farmer.b, 'farmer'); num({ film: w.farmer.film, jam: w.farmer.jamUntil }, 'farmer'); } for (const q of w.actors.values()) if (q.ghost) num(q.ghost, 'ghost'); const h = w.show.now; if (h) { num(h, h.k); for (const v of h.path) if (!Number.isFinite(v)) bad.push(h.k + '.path'); }
  expect(bad, when).toEqual([]);
};

describe('an evening of nonsense', () => {
  for (const [seed, yard, rounds] of [[1, 2, 5], [2, 0, 2]] as const) it(`comes to an end ${rounds} times, yard ${yard}`, () => {
    const rng = new Rng(seed * 77), t = new Table(NAMES, seed, { yard, npcs: 26 }), { r } = t, seen = new Map<HapKind, number>(), ends: string[] = []; let todo: HapKind[] = [], joined = 0, back = 0, paused = 0, pranks = 0; const gone = new Map<Guest, number>();
    /** Long letters are cut off at the door, so they are no longer than this in here. */
    const mail = (g: Guest): void => { const m: Record<string, unknown> = { t: rng.pick(TYPES) }; if (rng.chance(0.4)) Object.assign(m, { sp: rng.int(11), i: rng.int(3), x: rng.range(-50, 50), z: rng.range(-50, 50), r: rng.int(9), b: { events: rng.chance(0.9), cards: rng.chance(0.8), fill: rng.pick(ODD), season: WEATHER[letters++ % WEATHER.length] } }); else for (let i = rng.int(5); i > 0; i--) m[rng.pick(KEYS)] = rng.pick(ODD); r.handle(g.p, m as unknown as ClientMsg); };
    const keys = new Map<Guest, { n: number; b: number; m: number }>(), play = (g: Guest): void => {
      let q = keys.get(g); if (!q || --q.n < 0) keys.set(g, (q = { n: 3 + rng.int(40), b: rng.chance(0.6) ? rng.pick([0, B.move, B.move | B.run, B.use, B.act1, B.act2, B.call]) : rng.int(INPUT_BITS), m: rng.range(-4, 4) })); const f = r.world.farmer, me = r.role(g.p) === 'farmer' && f ? f.b : null;
      // The one with the camera aims at whoever is nearest, or he would never hit anything in his life.
      const near = me && rng.chance(0.85) ? r.world.animals.filter((a) => a.caughtAt < 0).reduce<{ d: number; x: number; y: number; z: number } | null>((n, a) => { const d = dist(a.b.x, a.b.z, me.x, me.z); return d > 1 && (!n || d < n.d) ? { d, x: a.b.x, y: a.b.y + SPEC[a.b.sp].hit[1][1], z: a.b.z } : n; }, null) : null;
      if (near && rng.chance(0.6)) t.press(g, { b: B.aim | (rng.chance(0.06) ? B.shoot : 0) | (rng.chance(0.01) ? B.call : 0), y: yawTo(me!.x, me!.z, near.x, near.z), p: Math.atan2(near.y - EYE, near.d) }); else t.press(g, { b: q.b, m: q.m, y: rng.chance(0.1) ? rng.range(-9, 9) : q.m, p: rng.range(-2, 2), k: rng.chance(0.006) ? rng.int(ALL_SPECIES.length + 1) : -1, v: r.world.tick - rng.int(60) });
    };
    const tick = (): void => {
      for (const g of t.gs) { if (gone.has(g)) continue; play(g); if (rng.chance(0.05)) play(g); if (rng.chance(0.12)) mail(g); if (rng.chance(0.004)) r.handle(g.p, { t: 'card', x: r.world.farmer?.b.x, z: 5 }); if (r.world.actors.get(g.id)?.prank && rng.chance(0.02)) { pranks++; r.handle(g.p, { t: 'prank', i: rng.int(2) }); } }
      // Lines that break, the Farmer's among them, and somebody who has had enough, and somebody new in the chair.
      const g = rng.pick(t.gs); if (!gone.has(g) && rng.chance(0.006)) { r.detach(g.p, g); gone.set(g, r.clock + 5 + rng.int(160)); }
      for (const [q, at] of gone) if (r.clock >= at) { gone.delete(q); if (r.players.includes(q.p)) { expect(r.resume(q.token, q)).toBe(q.p); back++; } }
      if (r.phase === 'hunt' && rng.chance(0.0007)) { const h = t.gs.find((q) => r.role(q.p) === 'hider' && !gone.has(q)); if (h && t.gs.length > 5) { r.handle(h.p, { t: 'leave' }); t.gs.splice(t.gs.indexOf(h), 1); } }
      if (t.gs.length < 8 && rng.chance(0.004)) { t.sit('New ' + ++joined); }
      const w = r.world; if (r.phase === 'hunt' && !r.paused && !w.show.now && rng.chance(0.05)) { if (!todo.length) todo = rng.shuffle([...HAPS]); const k = todo.pop()!; if (!w.show.play(k)) todo.unshift(k); }
      const h = w.show.now; if (h) { if (h.t === w.tick - 1 || !seen.has(h.k)) seen.set(h.k, (seen.get(h.k) ?? 0) + 1); const a = w.herd().find((q) => w.byId(q.id)?.owner); if (h.k === 'ufo' && w.tick - h.t < UFO_OVER && a) { h.x = a.x; h.z = a.z; } }
      // Nobody who bangs on the keys ever finishes a job, so now and then one is finished for them.
      if (r.phase === 'hunt' && rng.chance(0.006)) { const a = rng.pick([...w.actors.values()]), j = a.jobs.find((q) => !q.done && q.k !== 'bells'); if (j && a.animal && !a.ghost) (w as unknown as { tick_(a: unknown, j: unknown, id: number): void }).tick_(a, j, j.at[0]); }
      if (r.paused) paused++; r.tick();
    };
    for (let round = 1; round <= rounds; round++) {
      // Somebody starts it, sooner or later: whoever is at the head of the table and still has a line.
      for (let i = 0; i < T(60) && (r.phase === 'lobby' || r.phase === 'results'); i++) { tick(); if (i > T(10)) { const host = t.gs.find((g) => g.p === r.host); if (host && !gone.has(host)) r.handle(host.p, { t: r.phase === 'lobby' ? 'start' : rng.chance(0.3) ? 'lobby' : 'rematch' }); } } expect(r.running, `round ${round} starts`).toBe(true);
      for (let i = 0; i < T(60) && r.phase !== 'hunt'; i++) tick(); expect(r.phase, `round ${round} is on`).toBe('hunt'); const w = r.world, from = w.tick; let n = 0; const held = paused;
      while ((r.phase as string) === 'hunt') { tick(); if (++n % 40 === 0) healthy(t, `round ${round}, ${w.show.now?.k}, ${n}`); expect(n - (paused - held), `round ${round} ends`).toBeLessThanOrEqual(huntFor(sizeRule(8).huntTicks, w.rules) + 5); }
      ends.push(`${r.phase} after ${((w.tick - from) / T(1)).toFixed(0)} s`); for (let i = 0; i < T(12); i++) tick(); healthy(t, `after round ${round}`);
    }
    // All of that has happened, or this proves nothing.
    expect(ends).toHaveLength(rounds); expect([...seen.keys()].filter((k) => k !== 'snow').sort()).toEqual([...HAPS].sort()); expect(back).toBeGreaterThan(10); expect(paused).toBeGreaterThan(10); expect(joined).toBeGreaterThan(0); if (rounds > 2) expect(pranks).toBeGreaterThan(0);
    for (const g of t.gs) { expect(g.last).not.toBeNull(); for (const a of g.last!.animals) for (const v of Object.values(a)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true); for (const m of g.msgs) { expect(JSON.stringify(m)).not.toMatch(/:null,"(x|z|until|t)"|NaN/); if (m.t === 'ev') for (const e of m.list) expect(Object.keys(e).sort().join(), e.e).toBe(SHAPES[e.e]); } }
  }, 110_000);
});
