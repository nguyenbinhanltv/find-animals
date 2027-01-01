import { describe, expect, it } from 'vitest';
import { Predictor } from '../../src/client/predict.ts';
import { Timeline } from '../../src/client/timeline.ts';
import { PREP_TICKS } from '../../src/shared/constants.ts';
import { getMap, type Yard } from '../../src/shared/map.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { Props, type Trace } from '../../src/shared/props.ts';
import { B, decodeSnapshot, encodeSnapshot, type InputMsg, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { Room, type Link, type Player } from '../../src/shared/room.ts';
import { Act, BURROW_IN, BURROW_OUT, CHICKEN, FARMER, GOAT, RABBIT, type Species } from '../../src/shared/species.ts';
import { busy, settle } from './kit.ts';

/** A player whose packets take `lag` ticks each way. */
interface Seat { r: Room; p: Player; frames: (n: number, drive: (s: number) => Partial<InputMsg>) => number[]; me: Predictor; tl: Timeline; snaps: Snapshot[]; props: () => Props }
function table(lag: number, drop = 0, as: { farmer?: boolean; yard?: Yard; sp?: Species } = {}): Seat {
  const r = new Room('T', 11, null, undefined, { yard: as.yard ?? 0, npcs: as.yard ? 40 : 50 }), down: { at: number; f: () => void }[] = [], up: { at: number; f: () => void }[] = [], me = new Predictor(new Props(getMap(1))), tl = new Timeline(), snaps: Snapshot[] = [], errs: number[] = [], rng = new Rng(3); let t = 0, props = new Props(getMap(1)), role = '';
  const other: Link = { send: () => {}, snap: () => {} };
  const on = (m: ServerMsg): void => { if (m.t === 'phase') { if (m.phase === 'loading') { me.reset((props = new Props(getMap(m.yard)))); tl.reset(); } me.epoch = m.epoch; me.freeMorph = m.phase === 'lobby'; me.stepEnv.work = m.phase === 'hunt' || m.phase === 'lobby'; role = m.role; } if (m.t === 'ev') for (const e of m.list) if (e.e === 'trace') props.apply(e as Trace); };
  const link: Link = { send: (m) => { const c = structuredClone(m); down.push({ at: t + lag, f: () => on(c) }); }, snap: (b) => { const s = decodeSnapshot(b.slice()); down.push({ at: t + lag, f: () => { snaps.push(s); tl.push(s, t * 50); me.error = 0; me.reconcile(s, tl.server(t * 50)); errs.push(me.error); } }); } };
  const p = r.join('Me', link), q = r.join('You', other); if (typeof p === 'string' || typeof q === 'string') throw new Error('join');
  (r as unknown as { lastFarmer: string }).lastFarmer = as.farmer ? q.id : p.id; r.start(); r.handle(p, { t: 'loaded' }); r.handle(q, { t: 'loaded' });
  const frames = (n: number, drive: (s: number) => Partial<InputMsg>): number[] => {
    errs.length = 0;
    for (let i = 0; i < n; i++) {
      t++; for (const box of [up, down]) while (box.length && box[0].at <= t) box.shift()!.f();
      tl.advance(t * 50); const list = tl.animals([]), boots = tl.farmer(); me.setNeighbors(list, r.world.actors.get(p.id)?.animal?.id ?? 0, role === 'hider' && boots && boots.up < 1 ? boots : null);
      me.update(0.05, tl.server(t * 50), tl.view, (s, v) => ({ t: 'i', s, b: 0, m: 0, y: 0, p: 0, v, k: -1, ...drive(s) }), (m) => { const late = rng.chance(drop) ? 3 : 0; up.push({ at: Math.max(up.at(-1)?.at ?? 0, t + lag + late), f: () => r.handle(p, m) }); }, { animals: list, clouds: [] });
      r.tick();
      if (r.phase === 'prep' && r.role(p) === 'hider') r.handle(p, { t: 'pick', sp: as.sp ?? GOAT });
    }
    return errs.slice();
  };
  return { r, p, frames, me, tl, snaps, props: () => props };
}

describe('snapshots', () => {
  it('survive the wire and stay small', () => {
    const { r, frames } = table(0); frames(PREP_TICKS + 20, () => ({})); expect(r.phase).toBe('hunt');
    for (const pid of r.world.actors.keys()) { const s = r.world.snapshotFor(pid, false), b = encodeSnapshot(s), d = decodeSnapshot(b.slice()); expect(b.length).toBeLessThan(260 + 14 * s.animals.length); expect(d.animals.length).toBe(s.animals.length); s.animals.forEach((a, i) => { const q = d.animals[i]; expect(q.id).toBe(a.id); expect(Math.hypot(q.x - a.x, q.z - a.z)).toBeLessThan(0.01); expect(Math.abs(Math.sin(q.yaw - a.yaw))).toBeLessThan(0.03); expect([q.sp, q.act, q.swim, q.mud, q.coat]).toEqual([a.sp, a.act, a.swim, a.mud, a.coat]); }); if (s.selfAnimal) expect(d.selfAnimal).toMatchObject({ act: s.selfAnimal.act, then: s.selfAnimal.then, morphCd: s.selfAnimal.morphCd }); }
  });
});

describe('prediction', () => {
  it('agrees with the server while walking, running, acting and changing', () => {
    const { r, frames, me } = table(3); frames(PREP_TICKS + 40, () => ({})); expect(r.phase).toBe('hunt'); expect(me.animal).not.toBeNull();
    const rng = new Rng(9); let m = 0, b = 0, k = -1;
    const errs = frames(500, (s) => { k = -1; if (s % 23 === 0) { m += rng.range(-0.8, 0.8); b = rng.pick([0, B.move, B.move, B.move | B.run, B.act1, B.act2]); } if (s % 260 === 0) k = rng.int(10); return { b, m, k }; }).sort((x, y) => x - y);
    expect(errs[Math.floor(errs.length * 0.9)]).toBeLessThan(0.02); expect(errs[Math.floor(errs.length * 0.98)]).toBeLessThan(0.15);
    // Whoever bumps into an animal learns a moment later where it really was.
    expect(errs.at(-1)!).toBeLessThan(1.5);
  });
  /** Everybody in the hunt, the body put down somewhere, and the client has heard of it. */
  const at = (q: Seat, where: (q: Seat) => void): Seat => { q.frames(PREP_TICKS + 40, () => ({})); expect(q.r.phase).toBe('hunt'); where(q); q.frames(15, () => ({})); return q; };
  const spot = (q: Seat, kind: string): { id: number; x: number; z: number } => q.r.world.map.spots.find((s) => s.kind === kind)!, body = (q: Seat): NonNullable<Predictor['animal']> => q.r.world.actors.get(q.p.id)!.animal!.b;
  it('lets everybody try the jobs in the lobby, and the client knows it', () => {
    const q = table(3); q.frames(10, () => ({})); q.r.toLobby(); q.frames(10, () => ({})); expect(q.r.phase).toBe('lobby');
    const a = q.r.world.actors.get(q.p.id)!.animal!; a.b.sp = CHICKEN; settle(a, spot(q, 'nest'), 0.3); q.frames(15, () => ({}));
    let sat = 0; const errs = q.frames(40, () => { if (q.me.animal!.act === Act.Sit) sat++; return { b: B.use }; });
    expect(body(q).act).toBe(Act.Sit); expect(sat).toBeGreaterThan(20); expect(Math.max(...errs)).toBeLessThan(0.05);
  });
  it('does not bump into a rabbit that is under the ground, and gives a bicycle more room', () => {
    const me = new Predictor(new Props(getMap(1))), one = { id: 7, sp: RABBIT as Species, size: 1, x: 1, y: 0, z: 2, yaw: 0, act: Act.Burrow, actT: 0 };
    const there = (actT: number): boolean => { me.setNeighbors([{ ...one, actT }], 1, null); return me.stepEnv.others.length > 0; };
    expect(there(0)).toBe(true); expect(there(BURROW_IN)).toBe(false); expect(there(BURROW_OUT)).toBe(true);
    const wide = (ride: boolean): number => { me.setNeighbors([], 1, { x: 0, z: 0, ride }); return me.stepEnv.others[0].r; };
    expect(wide(true)).toBeGreaterThan(wide(false));
  });
  it('does a job along with the server, pulls and all', () => {
    const q = at(table(3, 0, { sp: CHICKEN }), (t) => settle(t.r.world.actors.get(t.p.id)!.animal!, spot(t, 'nest'), 0.3)), seen = new Set<number>();
    // What to press comes from the client's own body, as it does for somebody at the screen.
    const mine = { actors: new Map([['me', { animal: { get b() { return q.me.animal!; } } }]]), map: q.r.world.map } as never, errs = q.frames(150, () => { seen.add(q.me.animal!.act); return q.props().count('egg', spot(q, 'nest').id) ? {} : busy(mine, 'me'); });
    expect(seen.has(Act.Sit)).toBe(true); expect(Math.max(...errs)).toBeLessThan(0.05); expect(q.props().count('egg', spot(q, 'nest').id)).toBe(1); expect(q.me.animal!.act).toBe(body(q).act);
  });
  it('goes down a hole and comes up at the same place as on the server', () => {
    const q = at(table(3, 0, { sp: RABBIT }), (t) => { const h = t.r.world.map.burrows[0]; settle(t.r.world.actors.get(t.p.id)!.animal!, { x: h.x + Math.sin(h.yaw) * 0.75, z: h.z + Math.cos(h.yaw) * 0.75 }, 0); }), seen = new Set<number>(); const from = { ...q.me.animal! }, errs = q.frames(70, (s) => { seen.add(q.me.animal!.act); return { b: s % 400 < 399 && !seen.has(Act.Burrow) ? B.act2 : 0 }; });
    expect(seen.has(Act.Burrow)).toBe(true); expect(Math.max(...errs)).toBeLessThan(0.3); expect(dist(from.x, from.z, q.me.animal!.x, q.me.animal!.z)).toBeGreaterThan(5); expect(dist(q.me.animal!.x, q.me.animal!.z, body(q).x, body(q).z)).toBeLessThan(0.05);
  });
  it('rides the bicycle, leaves it, and climbs the tower without a jolt', () => {
    const q = at(table(3, 0, { farmer: true }), (t) => Object.assign(t.r.world.farmer!.b, { x: t.r.world.props.bike.x + 0.5, z: t.r.world.props.bike.z })), f = (): NonNullable<Predictor['farmer']> => q.me.farmer!; let top = 0, n = 0;
    let errs = q.frames(150, () => { n++; top = Math.max(top, Math.hypot(f().vx, f().vz)); return { b: (n === 1 || n === 120 ? B.use : 0) | (n > 5 && n < 100 ? B.move | B.run : 0), m: n / 30, y: n / 30 }; }).sort((x, y) => x - y); expect(top).toBeGreaterThan(FARMER.run * 1.2); expect(f().ride).toBe(false); expect(errs[Math.floor(errs.length * 0.9)]).toBeLessThan(0.05); expect(errs.at(-1)).toBeLessThan(0.5);
    expect([...q.props().all()].some((e) => e.k === 'bike')).toBe(true); expect(dist(q.props().bike.x, q.props().bike.z, q.r.world.props.bike.x, q.r.world.props.bike.z)).toBe(0);
    const t = q.r.world.map.tower; Object.assign(q.r.world.farmer!.b, { x: t.x + Math.sin(t.yaw) * 1.5, z: t.z + Math.cos(t.yaw) * 1.5, vx: 0, vz: 0 }); q.frames(15, () => ({})); n = 0; errs = q.frames(60, () => ({ b: ++n === 1 ? B.use : B.move, m: 1 })); expect(f().up).toBe(FARMER.deck); expect(Math.max(...errs)).toBeLessThan(0.05);
  });
  it('flies on as a ghost, at the keys\' beck and call', () => {
    const q = at(table(4), () => {}), w = q.r.world; (w as unknown as { capture(a: unknown, t: number): void }).capture(w.actors.get(q.p.id)!, w.tick); q.frames(15, () => ({})); expect(q.me.animal).toBeNull(); const from = { ...q.me.ghost! };
    q.frames(40, (s) => ({ b: B.move | B.run, m: s / 50 })); expect(dist(from.x, from.z, q.me.ghost!.x, q.me.ghost!.z)).toBeGreaterThan(3); q.frames(20, () => ({})); const g = w.actors.get(q.p.id)!.ghost!; expect(dist(g.x, g.z, q.me.ghost!.x, q.me.ghost!.z)).toBeLessThan(1e-6);
  });
  it('recovers quietly from late packets', () => { const { frames } = table(2, 0.05); frames(PREP_TICKS + 40, () => ({})); const errs = frames(400, (s) => ({ b: B.move, m: Math.floor(s / 40) * 0.5 })).sort((x, y) => x - y); expect(errs[Math.floor(errs.length * 0.9)]).toBeLessThan(0.12); });
});

describe('timeline', () => {
  it('never runs backwards and never jumps while packets arrive in clumps', () => {
    const { snaps, frames } = table(0); frames(PREP_TICKS + 200, () => ({})); const tl = new Timeline(), rng = new Rng(4), list = snaps.slice(-200).map((s, i) => ({ s, at: i * 50 + 40 + rng.range(0, 60) })); for (let i = 1; i < list.length; i++) list[i].at = Math.max(list[i].at, list[i - 1].at);
    let i = 0, last = -Infinity, pos = new Map<number, [number, number]>(), worst = 0;
    for (let now = 0; now < 200 * 50; now += 16.7) { while (i < list.length && list[i].at <= now) tl.push(list[i].s, list[i++].at); tl.advance(now); if (!i) continue; expect(tl.view).toBeGreaterThanOrEqual(last); last = tl.view; const next = new Map<number, [number, number]>(); for (const a of tl.animals([])) { if (a.y < -0.5) continue; /* down a hole, where nobody sees it get to the other end */ const o = pos.get(a.id); if (o && now > 1500) worst = Math.max(worst, Math.hypot(a.x - o[0], a.z - o[1])); next.set(a.id, [a.x, a.z]); } pos = next; }
    expect(worst).toBeLessThan(0.16);
  });
});
