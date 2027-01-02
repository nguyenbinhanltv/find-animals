// Photographed, and still of some use.
import { beforeEach, describe, expect, it } from 'vitest';
import { GHOST } from '../../src/shared/body.ts';
import { HAUNT, HERD_SPOT, WORK } from '../../src/shared/chores.ts';
import { CAUGHT_LINGER, DT, GHOST_SLOW, T } from '../../src/shared/constants.ts';
import { B, decodeSnapshot, encodeSnapshot } from '../../src/shared/protocol.ts';
import { GOAT, PIG, SHEEP } from '../../src/shared/species.ts';
import { NAMES, Stage, Table } from './kit.ts';

let s: Stage;
beforeEach(() => { s = new Stage(2); });
const ghost = (pid: string): NonNullable<ReturnType<Stage['w']['actors']['get']>>['ghost'] & object => s.w.actors.get(pid)!.ghost!;
const put = (pid: string, p: { x: number; z: number }, off = 1): void => { Object.assign(ghost(pid), { x: p.x + off, z: p.z }); };

describe('a ghost', () => {
  it('flies over everything, and not out of the yard', () => {
    s.hider('a', PIG, 0, 2); s.w.startHunt(); s.nab('a'); const g = ghost('a'); expect([g.x, g.z]).toEqual([0, 2]); s.tick(20, () => s.send('a', { b: B.move, m: Math.PI, y: Math.PI })); expect(2 - g.z).toBeCloseTo(GHOST.speed * 20 * DT, 5); s.tick(20, () => s.send('a', { b: B.move | B.run, m: Math.PI, y: 0 })); expect(2 - g.z).toBeCloseTo((GHOST.speed + GHOST.fast) * 20 * DT, 5);
    s.tick(400, () => s.send('a', { b: B.move | B.run, m: Math.PI / 2 })); expect(g.x).toBe(s.w.map.bounds.x1);
  });
  it('is in nobody\'s picture but its own, and in nobody\'s way', () => {
    const a = s.hider('a', PIG, 0, 2); const b = s.hider('b', GOAT, 3, 2); s.w.startHunt(); s.nab('a'); s.tick(CAUGHT_LINGER + 3); expect(s.w.herd().some((q) => q.id === a.id)).toBe(false); expect(s.w.herd()).toHaveLength(1); put('a', { x: 3, z: 3 }, 0);
    const far = b.b.z; s.tick(5, () => s.send('b', {})); expect(b.b.z).toBe(far); s.tick(40, () => s.send('b', { b: B.move, m: 0 })); expect(b.b.z).toBeGreaterThan(4);
    for (const pid of ['f', 'b', 'a']) { const q = decodeSnapshot(encodeSnapshot(s.w.snapshotFor(pid, false)).slice()); expect(!!q.selfGhost).toBe(pid === 'a'); expect(q.animals).toHaveLength(1); expect(!!q.selfAnimal).toBe(pid === 'b'); } expect(s.w.meFor('a', 'spectator').animal).toBe(0);
  });
  it('takes twice as long, over its own list only, whatever it was wearing', () => {
    for (const [k, kind] of [['egg', 'nest'], ['rope', 'rope'], ['post', 'post'], ['dig', 'dig'], ['guard', 'high']] as const) {
      s = new Stage(2); s.hider('a', PIG, 0, 2); const [p, other] = s.spots(kind), j = s.list('a', k, [p.id]), w = WORK[kind]!; s.w.startHunt(); s.nab('a'); put('a', other); s.tick(2); expect(s.work('a', () => j.done, 60), 'somebody else\'s ' + k).toBe(-1);
      put('a', p); s.tick(2); const t = s.work('a', () => j.done, 900); expect(t, k).toBeGreaterThanOrEqual(w.ticks * GHOST_SLOW - 2); expect(t).toBeLessThan((w.ticks + w.hitches * 6) * GHOST_SLOW + 6); expect(s.w.bar()).toEqual({ done: 1, total: 1 }); expect(s.traces()).toHaveLength(kind === 'high' ? 0 : 1);
    }
  });
  it('has to stay with it', () => { s.hider('a', PIG, 0, 2); const p = s.spots('nest')[0], j = s.list('a', 'egg', [p.id]); s.w.startHunt(); s.nab('a'); put('a', p); s.tick(60, () => s.toil('a')); expect(ghost('a').workT).toBeGreaterThan(20); const { x } = ghost('a'); expect(x).toBe(p.x + 1); s.send('a', {}); s.tick(); expect(ghost('a').workT).toBe(0); expect(j.done).toBe(false); });
  it('carries on with a key, prints and a flock from where a body would have had to begin', () => {
    s = new Stage(1); s.hider('a', PIG, 0, 2); const porch = s.spots('porch')[0], latch = s.spots('latch')[0]; let j = s.list('a', 'key', [porch.id, latch.id]); s.w.startHunt(); s.nab('a'); put('a', latch); s.tick(2); expect(s.work('a', () => j.done, 100)).toBe(-1); put('a', porch); expect(s.work('a', () => j.at.length === 1)).toBeGreaterThan(0); put('a', latch); expect(s.work('a', () => j.done)).toBeGreaterThan(0);
    s = new Stage(1); s.hider('b', PIG, 0, 2); const [hole] = s.spots('wallow'), prints = s.spots('print').slice(0, 3); j = s.list('b', 'mud', [hole.id, ...prints.map((p) => p.id)]); s.w.startHunt(); s.nab('b'); expect(j.at).toHaveLength(3); for (const p of [prints[2], prints[0], prints[1]]) { put('b', p); const n = j.at.length, t = s.work('b', () => j.at.length < n || j.done); expect(t).toBeGreaterThanOrEqual(HAUNT.ticks * GHOST_SLOW - 2); } expect(j.done).toBe(true); expect(s.w.actors.get('b')!.animal!.b.mud).toBe(0);
    s = new Stage(1); s.hider('c', SHEEP, 0, 2); const meet = s.spots('meet')[0]; j = s.list('c', 'flock', [HERD_SPOT.id, meet.id]); s.w.startHunt(); s.nab('c'); expect(j.at).toEqual([meet.id]); put('c', meet); expect(s.work('c', () => j.done)).toBeGreaterThan(0);
  });
  it('finds the wagon where it stands now', () => { s.hider('a', PIG, 0, 2); const id = s.spots('wagon')[0].id, j = s.list('a', 'wagon', [id]), [p, q] = s.w.map.wagon!; s.w.startHunt(); s.w.props.apply({ k: 'wagon', id, n: 1, t: -1000, x: 0, z: 0, yaw: 0 }); s.nab('a'); put('a', p); s.tick(2); expect(s.work('a', () => j.done, 60)).toBe(-1); put('a', q); expect(s.work('a', () => j.done, 900)).toBeGreaterThan(0); });
  it('can pull one of the two bells', () => {
    const [p, q] = s.spots('bell'); s.hider('a', PIG, 0, 2); const b = s.hider('b', GOAT, 0, 0), x = s.list('a', 'bells', [p.id]), y = s.list('b', 'bells', [q.id]); s.w.startHunt(); s.nab('a'); put('a', p); s.stand(b, q, 0.8); s.tick(3); s.tick(80, () => { s.send('a', { b: B.use }); s.send('b', { b: B.use }); }); expect([x.done, y.done]).toEqual([true, true]);
  });
  it('does not exist for somebody who went home', () => { s.hider('a', PIG, 0, 2); s.list('a', 'egg', [1]); s.w.startHunt(); s.w.forfeit('a'); expect(s.w.actors.get('a')!.ghost).toBeNull(); s.hider('b', PIG, 2, 2); s.w.startHunt(); s.nab('b'); expect(ghost('b')).toBeTruthy(); s.w.forfeit('b'); expect(s.w.actors.get('b')!.ghost).toBeNull(); s.tick(5); });
  it('can win the round for the others', () => {
    const t = new Table(NAMES.slice(0, 5), 5, { npcs: 12 }), { f, hs } = t.hunt(); t.nab(hs[0].id); expect(t.r.phase).toBe('hunt'); expect(t.r.role(hs[0].p)).toBe('spectator'); for (const h of hs) for (const j of t.actor(h).jobs) if (j.k !== 'egg') { j.done = true; } const w = t.r.world, j = t.actor(hs[0]).jobs[0]; const nest = w.map.spots.find((q) => q.kind === 'nest')!; for (const h of hs) t.actor(h).jobs.forEach((q) => (q.done = true)); Object.assign(j, { k: 'egg', at: [nest.id], all: [nest.id], done: false });
    // Everything that is asked for but this one.
    const total = hs.length * t.actor(hs[0]).jobs.length; let open = total - Math.ceil(total * w.share); for (const h of hs.slice(1)) for (const q of t.actor(h).jobs) if (open-- > 0) q.done = false; expect(w.bar().done).toBe(w.bar().total - 1); Object.assign(t.actor(hs[0]).ghost!, { x: nest.x, z: nest.z + 1 }); let n = 0;
    t.run(700, () => { const g = t.actor(hs[0]).ghost; if (!g || t.r.phase !== 'hunt') return; const way = g.workT; n++; t.r.handle(hs[0].p, { t: 'i', s: n, b: B.use | B.move, m: (n >> 4) % 2 ? Math.PI / 2 : -Math.PI / 2, y: 0, p: 0, v: 0, k: -1 }); expect(way).toBeLessThanOrEqual(T(5)); }); expect(f.now('result')).toMatchObject({ winner: 'hiders', why: 'chores' }); expect(f.now('result').done).toBe(f.now('result').total);
  });
  it('of a bot gets its list done as well, without hurry', () => { const a = s.w.addActor('a', 'A', 'hider', true); s.w.spawn(a, PIG, { x: 0, z: 2, yaw: 0 }, { think: () => ({ mx: 0, mz: 0 }), notice() {} } as never); const p = s.spots('nest')[0], j = s.list('a', 'egg', [p.id]); s.w.startHunt(); s.nab('a'); const { x, z } = a.ghost!; s.tick(T(15)); expect(j.done).toBe(false); s.tick(T(25)); expect(j.done).toBe(true); expect([a.ghost!.x, a.ghost!.z]).toEqual([x, z]); });
});
