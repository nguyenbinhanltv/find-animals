import { describe, expect, it } from 'vitest';
import { getMap, LEAF, LEAVES, YARDS } from '../../src/shared/map.ts';
import type { Board } from '../../src/shared/protocol.ts';
import { Room, type RoundReport } from '../../src/shared/room.ts';
import { isPick, NO_RULES, SEASONS, seasonAt, type Season } from '../../src/shared/season.ts';
import { EYE, T } from '../../src/shared/constants.ts';
import { clearLine } from '../../src/shared/collide.ts';
import { frosty, frostMask } from '../../src/shared/frost.ts';
import { shore, wear } from '../../src/shared/soil.ts';
import { World } from '../../src/shared/world.ts';
import { Table } from './kit.ts';

/** Plays a round to its end: everybody gets photographed. */
const play = (t: Table): Season => { const { hs } = t.hunt(), s = t.r.world.season; for (const h of hs) t.nab(h.id); expect(t.r.phase).toBe('results'); t.run(T(9)); return s; };

describe('the year on the farm', () => {
  it('turns by one season a round, from summer on', () => {
    const t = new Table(['A', 'B', 'C', 'D']), log: RoundReport[] = [], seen: Season[] = []; t.r.report = (r) => log.push(r);
    for (let i = 0; i < 5; i++) { expect(t.r.next).toBe(seasonAt(i)); seen.push(play(t)); expect(t.gs[0].now('players').next).toBe(seasonAt(i + 1)); }
    expect(seen).toEqual(['summer', 'autumn', 'winter', 'spring', 'summer']); expect(log.map((r) => r.season)).toEqual(seen);
  });
  it('stands still when the host says so, and nonsense is no season', () => {
    const t = new Table(['A', 'B', 'C']), chalk = (season: unknown): void => t.r.handle(t.gs[0].p, { t: 'board', b: { season } as Partial<Board> });
    chalk('winter'); expect(t.gs[1].now('players').next).toBe('winter'); expect([play(t), play(t)]).toEqual(['winter', 'winter']);
    for (const x of ['monsoon', 7, null, {}, ['winter']]) { chalk(x); expect(t.r.board.season).toBe('winter'); expect(isPick(x)).toBe(false); }
    // Not during a round, and not by just anybody.
    t.hunt(); chalk('spring'); expect(t.r.board.season).toBe('winter'); t.r.toLobby(); t.r.handle(t.gs[1].p, { t: 'board', b: { season: 'spring' } }); expect(t.r.board.season).toBe('winter');
    // Back to the turn: what has been skipped has not been missed.
    chalk('turn'); expect(t.r.next).toBe('summer');
  });
  it('is the same for both legs of a duel', () => {
    const t = new Table(['A', 'B']); expect([play(t), play(t), play(t), play(t), play(t)]).toEqual(['summer', 'summer', 'autumn', 'autumn', 'winter']);
  });
  it('comes again when a round is called off', () => {
    const t = new Table(['A', 'B', 'C', 'D']); play(t); const { f } = t.hunt(); expect(t.r.world.season).toBe('autumn');
    t.r.handle(f.p, { t: 'leave' }); expect(t.r.phase).toBe('lobby'); expect(t.r.next).toBe('autumn'); expect(t.gs.find((g) => g !== f)!.now('phase').season).toBe('autumn');
  });
  it('is known to whoever comes late, and to nobody in the room next door', () => {
    const a = new Table(['A', 'B', 'C'], 3), b = new Table(['A', 'B', 'C'], 3); a.r.handle(a.gs[0].p, { t: 'board', b: { season: 'winter' } }); b.r.handle(b.gs[0].p, { t: 'board', b: { season: 'spring' } });
    a.hunt(); b.hunt(); a.run(40); b.run(40);
    const la = a.sit('Late'), lb = b.sit('Late'); expect([la.now('phase').season, lb.now('phase').season]).toEqual(['winter', 'spring']);
    expect([a.r.world.season, b.r.world.season]).toEqual(['winter', 'spring']); for (const g of a.gs) for (const m of g.get('phase').slice(1)) expect(m.season).toBe('winter');
  });
  it('changes nothing about a round as long as its rules are off', () => {
    const day = (s: Season): string => { const t = new Table(['A', 'B', 'C', 'D', 'E'], 12, { season: s, rules: NO_RULES }); t.hunt((i) => (i % 10) as never); let out = ''; t.run(T(70), (i) => { if (i % 50 === 0) out += JSON.stringify([t.gs[1].last!.animals, t.gs[1].get('ev').length]); }); return out; };
    const all = SEASONS.map(day); for (const d of all) expect(d).toBe(all[0]);
  });
  it('is remembered by the world, summer unless told otherwise', () => { expect(new World(getMap(0), 1).season).toBe('summer'); const r = new Room('SOLO', 4, 'hider'); expect(r.next).toBe('summer'); });
});

describe('frost', () => {
  it('lies on the meadow, and neither under a roof nor on the road nor on the water', () => {
    expect(frosty(-38.2, 30.8)).toBeGreaterThan(0.9);
    for (const [x, z] of [[-20, -2], [-26.4, -19.6], [-34, 3.4], [0, 2], [0, 17], [20, 3], [31, -13.5], [24.6, 16.4], [5.3, -10.4], [900, 2]]) expect(frosty(x, z), `${x}, ${z}`).toBeLessThan(0.05);
    const m = frostMask(); let n = 0; for (const v of m) if (v > 127) n++; expect(n / m.length).toBeGreaterThan(0.35); expect(n / m.length).toBeLessThan(0.75);
  });
});

describe('heaps of leaves', () => {
  it('lie in autumn only, and the farm is otherwise the same', () => {
    expect(LEAVES).toHaveLength(14);
    for (const y of YARDS) { const plain = getMap(y), full = getMap(y, true); expect(plain.leaves).toHaveLength(0); expect(full.leaves).toHaveLength([5, 9, 14][y]); expect(full.objects).toBe(plain.objects); expect(full.colliders).toBe(plain.colliders); expect(getMap(y, true)).toBe(full); for (const l of full.leaves) { expect(l.soft).toBe(true); expect(l.r).toBe(LEAF.r); } }
  });
});
describe('a heap', () => {
  const m = getMap(2, true), clear = (x: number, z: number): number => m.colliders.reduce((b, c) => Math.min(b, Math.hypot(c.x - x, c.z - z) - c.br), 99);
  it('is never in the way of a job, of a path, or of the water', () => {
    for (const [x, z] of LEAVES) { for (const s of m.spots) expect(Math.hypot(s.x - x, s.z - z), `${x}, ${z}: ${s.kind}`).toBeGreaterThan(2.8); expect(clear(x, z)).toBeGreaterThan(0.3); expect(wear(x, z)).toBeLessThan(0.4); expect(shore(x, z)).toBeGreaterThan(LEAF.r); }
  });
  it('hides what lies in it from six metres, but not from one and a half', () => {
    const open = getMap(2), share = (map: typeof m, d: number): number => { let n = 0, k = 0; for (const [x, z] of LEAVES) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, ox = x + Math.sin(a) * d, oz = z + Math.cos(a) * d; if (!clearLine(open, [], [], 0, ox, EYE, oz, x, 0.3, z)) continue; n++; if (clearLine(map, [], [], 0, ox, EYE, oz, x, 0.3, z)) k++; } expect(n).toBeGreaterThan(100); return k / n; };
    expect(share(m, 1.5)).toBe(1); expect(share(m, 6)).toBe(0); expect(share(m, 3)).toBe(0); expect(share(open, 6)).toBe(1);
    // A buffalo in a heap is a buffalo in a heap.
    const [x, z] = LEAVES[3]; expect(clearLine(m, [], [], 0, x - 5, EYE, z, x, 1.2, z)).toBe(true);
  });
});
