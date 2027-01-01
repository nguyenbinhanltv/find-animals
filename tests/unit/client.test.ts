import { describe, expect, it } from 'vitest';
import { Predictor } from '../../src/client/predict.ts';
import { Timeline } from '../../src/client/timeline.ts';
import { PREP_TICKS } from '../../src/shared/constants.ts';
import { getMap } from '../../src/shared/map.ts';
import { Rng } from '../../src/shared/math.ts';
import { B, decodeSnapshot, encodeSnapshot, type InputMsg, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { Room, type Link } from '../../src/shared/room.ts';

/** A player whose packets take `lag` ticks each way. */
function table(lag: number, drop = 0): { r: Room; frames: (n: number, drive: (s: number) => Partial<InputMsg>) => number[]; me: Predictor; tl: Timeline; snaps: Snapshot[] } {
  const r = new Room('T', 11), down: { at: number; f: () => void }[] = [], up: { at: number; f: () => void }[] = [], me = new Predictor(), tl = new Timeline(), snaps: Snapshot[] = [], errs: number[] = [], rng = new Rng(3); let t = 0;
  const other: Link = { send: () => {}, snap: () => {} };
  const on = (m: ServerMsg): void => { if (m.t === 'phase') { if (m.phase === 'loading') { me.reset(getMap(m.small)); tl.reset(); } me.epoch = m.epoch; me.freeMorph = m.phase === 'lobby'; } };
  const link: Link = { send: (m) => { const c = structuredClone(m); down.push({ at: t + lag, f: () => on(c) }); }, snap: (b) => { const s = decodeSnapshot(b.slice()); down.push({ at: t + lag, f: () => { snaps.push(s); tl.push(s, t * 50); me.error = 0; me.reconcile(s, tl.server(t * 50)); errs.push(me.error); } }); } };
  const p = r.join('Me', link), q = r.join('You', other); if (typeof p === 'string' || typeof q === 'string') throw new Error('join');
  (r as unknown as { lastFarmer: string }).lastFarmer = p.id; r.start(); r.handle(p, { t: 'loaded' }); r.handle(q, { t: 'loaded' });
  const frames = (n: number, drive: (s: number) => Partial<InputMsg>): number[] => {
    errs.length = 0;
    for (let i = 0; i < n; i++) {
      t++; for (const box of [up, down]) while (box.length && box[0].at <= t) box.shift()!.f();
      tl.advance(t * 50); const list = tl.animals([]); me.setNeighbors(list, r.world.actors.get(p.id)?.animal?.id ?? 0, tl.farmer());
      me.update(0.05, tl.server(t * 50), tl.view, (s, v) => ({ t: 'i', s, b: 0, m: 0, y: 0, p: 0, v, k: -1, ...drive(s) }), (m) => { const late = rng.chance(drop) ? 3 : 0; up.push({ at: Math.max(up.at(-1)?.at ?? 0, t + lag + late), f: () => r.handle(p, m) }); }, { animals: list, clouds: [] });
      r.tick();
      if (r.phase === 'prep' && r.role(p) === 'hider') r.handle(p, { t: 'pick', sp: 3 });
    }
    return errs.slice();
  };
  return { r, frames, me, tl, snaps };
}

describe('snapshots', () => {
  it('survive the wire and stay small', () => {
    const { r, frames } = table(0); frames(PREP_TICKS + 20, () => ({})); expect(r.phase).toBe('hunt');
    for (const pid of r.world.actors.keys()) { const s = r.world.snapshotFor(pid, false), b = encodeSnapshot(s), d = decodeSnapshot(b.slice()); expect(b.length).toBeLessThan(700); expect(d.animals.length).toBe(s.animals.length); s.animals.forEach((a, i) => { const q = d.animals[i]; expect(q.id).toBe(a.id); expect(Math.hypot(q.x - a.x, q.z - a.z)).toBeLessThan(0.01); expect(Math.abs(Math.sin(q.yaw - a.yaw))).toBeLessThan(0.03); expect([q.sp, q.act, q.swim, q.mud, q.coat]).toEqual([a.sp, a.act, a.swim, a.mud, a.coat]); }); if (s.selfAnimal) expect(d.selfAnimal).toMatchObject({ act: s.selfAnimal.act, then: s.selfAnimal.then, morphCd: s.selfAnimal.morphCd }); }
  });
});

describe('prediction', () => {
  it('agrees with the server while walking, running, acting and changing', () => {
    const { r, frames, me } = table(3); frames(PREP_TICKS + 40, () => ({})); expect(r.phase).toBe('hunt'); expect(me.animal).not.toBeNull();
    const rng = new Rng(9); let m = 0, b = 0, k = -1;
    const errs = frames(500, (s) => { k = -1; if (s % 23 === 0) { m += rng.range(-0.8, 0.8); b = rng.pick([0, B.move, B.move, B.move | B.run, B.act1, B.act2]); } if (s % 260 === 0) k = rng.int(4); return { b, m, k }; }).sort((x, y) => x - y);
    expect(errs[Math.floor(errs.length * 0.9)]).toBeLessThan(0.02); expect(errs.at(-1)!).toBeLessThan(0.5);
  });
  it('recovers quietly from late packets', () => { const { frames } = table(2, 0.05); frames(PREP_TICKS + 40, () => ({})); const errs = frames(400, (s) => ({ b: B.move, m: Math.floor(s / 40) * 0.5 })).sort((x, y) => x - y); expect(errs[Math.floor(errs.length * 0.9)]).toBeLessThan(0.12); });
});

describe('timeline', () => {
  it('never runs backwards and never jumps while packets arrive in clumps', () => {
    const { snaps, frames } = table(0); frames(PREP_TICKS + 200, () => ({})); const tl = new Timeline(), rng = new Rng(4), list = snaps.slice(-200).map((s, i) => ({ s, at: i * 50 + 40 + rng.range(0, 60) })); for (let i = 1; i < list.length; i++) list[i].at = Math.max(list[i].at, list[i - 1].at);
    let i = 0, last = -Infinity, pos = new Map<number, [number, number]>(), worst = 0;
    for (let now = 0; now < 200 * 50; now += 16.7) { while (i < list.length && list[i].at <= now) tl.push(list[i].s, list[i++].at); tl.advance(now); if (!i) continue; expect(tl.view).toBeGreaterThanOrEqual(last); last = tl.view; const next = new Map<number, [number, number]>(); for (const a of tl.animals([])) { const o = pos.get(a.id); if (o && now > 1500) worst = Math.max(worst, Math.hypot(a.x - o[0], a.z - o[1])); next.set(a.id, [a.x, a.z]); } pos = next; }
    expect(worst).toBeLessThan(0.16);
  });
});
