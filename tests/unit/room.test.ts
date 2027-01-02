import { beforeEach, describe, expect, it } from 'vitest';
import { AWAY_TICKS, JAM_TICKS, PREP_TICKS, RECONNECT_MS, RESUME_TICKS, sizeRule, T } from '../../src/shared/constants.ts';
import { B, decodeSnapshot, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { cleanName, Room, type Link, type Player, type RoundReport } from '../../src/shared/room.ts';
import { huntFor, RULES } from '../../src/shared/season.ts';
import { Act, ALL_SPECIES, GOAT, PIG } from '../../src/shared/species.ts';

class Guest implements Link {
  msgs: ServerMsg[] = []; last: Snapshot | null = null; p!: Player; id = ''; token = ''; bytes = 0; snaps = 0; herd = new Set<number>();
  send(m: ServerMsg): void { this.msgs.push(structuredClone(m)); if (m.t === 'welcome') { this.id = m.id; this.token = m.token; } }
  snap(b: Uint8Array): void { this.bytes += b.length; this.snaps++; this.last = decodeSnapshot(b.slice()); for (const a of this.last.animals) this.herd.add(a.id); }
  get<K extends ServerMsg['t']>(t: K): Extract<ServerMsg, { t: K }>[] { return this.msgs.filter((m) => m.t === t) as never; }
  now<K extends ServerMsg['t']>(t: K): Extract<ServerMsg, { t: K }> { return this.get(t).at(-1)!; }
}
let r: Room;
const sit = (name: string): Guest => { const g = new Guest(), p = r.join(name, g); if (typeof p === 'string') throw new Error(p); g.p = p; return g; };
const run = (n: number, each?: () => void): void => { for (let i = 0; i < n; i++) { each?.(); r.tick(); } };
/** Start and get everybody into the hunt. */
const hunt = (gs: Guest[]): { f: Guest; hs: Guest[] } => {
  expect(r.start()).toBe(true); for (const g of gs) r.handle(g.p, { t: 'loaded' });
  run(2); for (const g of gs) r.handle(g.p, { t: 'pick', sp: GOAT }); run(PREP_TICKS + 2); expect(r.phase).toBe('hunt');
  return { f: gs.find((g) => r.role(g.p) === 'farmer')!, hs: gs.filter((g) => r.role(g.p) === 'hider') };
};
const nab = (pid: string): void => { const w = r.world as unknown as { capture(a: unknown, t: number): void }, a = r.world.actors.get(pid)!; w.capture(a, r.world.tick); r.world.onCaught(a); };
/** As many as it takes. */
const catchAll = (): void => { for (const a of [...r.world.actors.values()]) if (r.phase === 'hunt' && a.role === 'hider' && a.caughtAt < 0) nab(a.pid); };
const miss = (): void => { const f = r.world.farmer!; f.misses++; f.film--; r.world.onMiss(); };
let seed = 1;
/** `npcs`: a small herd where the herd is not the point. Whole hunts take time. */
const open = (npcs = 0): void => { r = new Room('TEST', seed++, null, (() => { let n = 0; return () => `tok${seed}-${++n}`; })(), npcs ? { npcs } : undefined); };
beforeEach(() => open());

describe('rounds', () => {
  it('runs lobby, loading, prep, hunt, results with the right sizes', () => {
    const all = [2, 3, 4, 5, 6, 7, 8].map(sizeRule); expect(all.map((q) => q.yard)).toEqual([0, 1, 1, 1, 2, 2, 2]); expect([all[0].npcs, all[6].npcs]).toEqual([50, 90]); expect(all.map((q) => q.huntTicks / T(60))).toEqual([6, 7, 7, 8, 9, 9, 10]); expect(all.map((q) => q.chores)).toEqual([5, 7, 7, 7, 8, 8, 8]); for (let i = 1; i < 7; i++) { expect(all[i].npcs).toBeGreaterThan(all[i - 1].npcs); expect(all[i].huntTicks).toBeGreaterThanOrEqual(all[i - 1].huntTicks); }
    const gs = ['An', 'Bình', 'Chi'].map(sit), rule = sizeRule(3); hunt(gs); expect(r.world.animals.length).toBe(rule.npcs + 2); expect(gs[0].now('phase')).toMatchObject({ yard: 1, done: 0, total: r.world.bar().total });
    for (const sp of ALL_SPECIES) expect(r.world.animals.filter((a) => a.b.sp === sp && !a.owner).length, String(sp)).toBeGreaterThanOrEqual(2);
    run(rule.huntTicks - 5); expect(r.phase).toBe('hunt'); run(6); expect(r.phase).toBe('results'); expect(gs[0].now('result')).toMatchObject({ winner: 'farmer', why: 'time' }); expect(gs[0].now('result').free).toHaveLength(2);
  });
  it('the farmer sees and hears nothing during prep', () => {
    const gs = ['An', 'Bình', 'Chi'].map(sit); r.start(); gs.forEach((g) => r.handle(g.p, { t: 'loaded' })); run(3);
    const f = gs.find((g) => r.role(g.p) === 'farmer')!, h = gs.find((g) => r.role(g.p) === 'hider')!, from = f.msgs.length;
    r.handle(h.p, { t: 'pick', sp: PIG }); run(100); expect(f.last).toMatchObject({ animals: [], farmer: null }); expect(f.msgs.slice(from).some((m) => m.t === 'ev')).toBe(false); expect(h.herd.size).toBeGreaterThan(20);
  });
  it('assigns an animal to whoever misses the deadline', () => {
    const gs = ['An', 'Bình'].map(sit); r.start(); gs.forEach((g) => r.handle(g.p, { t: 'loaded' })); run(T(15) + 5);
    const h = gs.find((g) => r.role(g.p) === 'hider')!; expect(r.phase).toBe('hunt'); expect(h.now('me').animal).toBeGreaterThan(0); expect(h.get('toast').some((t) => t.key === 'autoPick')).toBe(true);
  });
  it('everyone farms once before anyone farms twice, and never twice in a row', () => {
    open(20);
    const gs = ['A', 'B', 'C', 'D'].map(sit), order: string[] = [];
    for (let i = 0; i < 8; i++) { const { f } = hunt(gs); order.push(f.id); catchAll(); run(T(8) + 1); }
    expect(new Set(order.slice(0, 4)).size).toBe(4); expect(new Set(order.slice(4)).size).toBe(4); for (let i = 1; i < 8; i++) expect(order[i]).not.toBe(order[i - 1]);
  });
  it('three rematches leave one world, one set of bodies, one timer', () => {
    open(20); const gs = ['A', 'B', 'C'].map(sit);
    for (let i = 0; i < 4; i++) {
      hunt(gs); expect(r.world.animals.filter((a) => a.owner).length).toBe(2); expect(r.world.animals.length).toBe(22); expect(r.world.actors.size).toBe(3); expect([...r.world.props.all()]).toHaveLength(0); expect(r.world.piles.length).toBe(0); expect(r.world.clouds.length).toBe(0);
      const t0 = r.world.tick; run(50); expect(r.world.tick).toBe(t0 + 50); for (const g of gs) expect(g.now('me').cardUsed).toBe(false);
      const before = gs[0].get('result').length; run(huntFor(sizeRule(3).huntTicks, RULES[r.world.season])); expect(gs[0].get('result').length).toBe(before + 1); run(T(8) + 1); expect(r.canRematch).toBe(true);
    }
  });
  it('holds rematch until the photo has had its eight seconds', () => {
    const gs = ['A', 'B'].map(sit); hunt(gs); catchAll(); expect(r.phase).toBe('results'); r.handle(gs[0].p, { t: 'rematch' }); expect(r.phase).toBe('results'); run(T(8) + 1); r.handle(gs[0].p, { t: 'rematch' }); expect(r.phase).toBe('loading');
  });
});

describe('what it takes to win', () => {
  const names = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
  it('asks for more photos the more people hide, and leaves room for mistakes', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((n) => [sizeRule(n).need, sizeRule(n).film])).toEqual([[1, 3], [1, 3], [2, 4], [2, 5], [2, 6], [2, 7], [3, 8]]);
  });
  it('enough photos end the round, whoever is still out there', () => {
    const gs = names.slice(0, 6).map(sit), { f, hs } = hunt(gs); expect(f.now('phase')).toMatchObject({ need: 2, got: 0, film: 6, filmMax: 6 });
    nab(hs[0].id); expect(r.phase).toBe('hunt'); expect(hs[1].now('phase').got).toBe(1); nab(hs[1].id); expect(r.phase).toBe('results'); expect(f.now('result')).toMatchObject({ winner: 'farmer', why: 'photos', got: 2, need: 2 }); expect(f.now('result').free).toHaveLength(3);
  });
  it('the last frame spent on a goat ends it for the farmer', () => {
    const gs = names.slice(0, 3).map(sit), { f } = hunt(gs); miss(); miss(); expect(r.phase).toBe('hunt'); expect(f.now('phase').film).toBe(1); miss(); expect(f.now('result')).toMatchObject({ winner: 'hiders', why: 'film' }); expect(JAM_TICKS).toBe(T(6));
  });
  it('never asks for more people than are left, and a deserted yard is no photo', () => {
    const gs = names.slice(0, 5).map(sit), { f, hs } = hunt(gs); nab(hs[0].id); r.leave(hs[1].p); expect(r.phase).toBe('hunt'); expect(f.now('phase').need).toBe(2); r.leave(hs[2].p); r.leave(hs[3].p); expect(f.now('result')).toMatchObject({ winner: 'farmer', why: 'photos', got: 1, need: 1 });
    r = new Room('T', 3); const two = ['A', 'B'].map(sit), x = hunt(two); r.leave(x.hs[0].p); expect(x.f.now('result')).toMatchObject({ why: 'empty', got: 0 });
  });
  it('writes down how a round went, but not who was in it', () => {
    const notes: RoundReport[] = []; r.report = (x) => notes.push(x); const gs = names.slice(0, 5).map(sit), { hs } = hunt(gs); run(40); miss(); nab(hs[0].id); run(40); nab(hs[1].id);
    expect(notes).toHaveLength(1); expect(notes[0]).toMatchObject({ players: 5, farmer: 'won', why: 'photos', got: 2, need: 2, misses: 1, drops: 0 }); const [x, y] = notes[0].caughtAt; expect(y - x).toBeCloseTo(2, 1); expect(JSON.stringify(notes)).not.toMatch(/Alpha|Bravo|Charlie|Delta|Echo"|TEST|tok|"p\d/);
  });
});

describe('two friends', () => {
  beforeEach(() => open(12));
  const play = (gs: Guest[], after: number | null): Guest => { const { f } = hunt(gs); if (after === null) run(sizeRule(2).huntTicks + 1); else { run(after); catchAll(); } expect(r.phase).toBe('results'); run(T(8) + 1); return f; };
  it('one capture wins the pair', () => { const gs = ['A', 'B'].map(sit); const f1 = play(gs, 200); expect(gs[0].now('result').duel).toMatchObject({ done: 1, winner: null }); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 2, winner: f1.id, draw: false }); });
  it('two captures: the faster one wins', () => { const gs = ['A', 'B'].map(sit); play(gs, 900); const f2 = play(gs, 300); expect(gs[0].now('result').duel).toMatchObject({ winner: f2.id }); });
  it('two Farmers with nothing but the clock on their side draw, and the next pair starts clean', () => { const gs = ['A', 'B'].map(sit); play(gs, null); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 2, winner: null, draw: true }); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 1 }); });
});

describe('people coming and going', () => {
  it('a reload in time keeps the same body, card and hunger', () => {
    const gs = ['A', 'B', 'C'].map(sit), { hs: [h] } = hunt(gs), a = r.world.actors.get(h.id)!; a.card = 'hayfever'; r.handle(h.p, { t: 'card' }); run(1); expect(h.now('me').cardUsed).toBe(true);
    const body = a.animal!.id, ate = a.animal!.ate, n = r.world.animals.length; r.detach(h.p, h); run(T(10)); expect(r.role(h.p)).toBe('hider'); expect(a.animal!.caughtAt).toBe(-1);
    const again = new Guest(); expect(r.resume(h.token, again)).toBe(h.p); run(2);
    expect(again.now('me')).toMatchObject({ animal: body, cardUsed: true }); expect(a.animal!.ate).toBeGreaterThanOrEqual(ate); expect(r.world.animals.length).toBe(n); expect(r.players.length).toBe(3); r.handle(h.p, { t: 'card' }); run(1); expect(r.world.clouds.length).toBe(0);
  });
  it('an animal without its owner lives on, and the farmer learns nothing', () => {
    const gs = ['A', 'B', 'C', 'D'].map(sit), { hs: [h], f } = hunt(gs), a = r.world.actors.get(h.id)!.animal!; run(3); const from = f.msgs.length; r.detach(h.p, h);
    let moved = 0, x = a.b.x, z = a.b.z, acts = 0; run(T(25), () => { if (a.b.act) acts++; moved += Math.hypot(a.b.x - x, a.b.z - z); x = a.b.x; z = a.b.z; });
    expect(moved).toBeGreaterThan(1); expect(acts).toBeGreaterThan(20); expect(a.caughtAt).toBe(-1);
    expect(f.msgs.slice(from).filter((m) => m.t === 'players' || m.t === 'toast' || m.t === 'phase')).toHaveLength(0);
    const g = new Guest(); expect(r.resume(h.token, g)).toBe(h.p); expect(a.mind).toBeNull(); expect(f.msgs.slice(from).filter((m) => m.t === 'players' || m.t === 'toast' || m.t === 'phase')).toHaveLength(0);
  });
  it('nobody can let the farm play for them: thirty seconds a round, then it stands', () => {
    const gs = ['A', 'B', 'C', 'D'].map(sit), { hs: [h] } = hunt(gs), act = r.world.actors.get(h.id)!; let link: Guest = h;
    for (let i = 0; i < 3; i++) { r.detach(h.p, link); run(T(12)); link = new Guest(); r.resume(h.token, link); run(5); }
    expect(AWAY_TICKS).toBe(T(30)); expect(act.alone).toBe(0); r.detach(h.p, link); run(30); expect(act.animal!.mind).toBeNull(); expect(act.animal!.b.speed).toBe(0);
  });
  it('a line that has gone quiet counts as gone until it speaks again', () => {
    const gs = ['A', 'B', 'C'].map(sit), { hs: [h] } = hunt(gs), a = r.world.actors.get(h.id)!.animal!; r.silent(h.p, true); expect(a.mind).not.toBeNull(); r.silent(h.p, false); expect(a.mind).toBeNull();
  });
  it('a disconnected body stays photographable, then counts as caught but not as a photo', () => {
    const gs = ['A', 'B', 'C'].map(sit), { hs: [h], f } = hunt(gs); r.world.input(h.id, { t: 'i', s: 1, b: B.move, m: 0, y: 0, p: 0, v: 0, k: -1 }); r.detach(h.p, h); run(20);
    const a = r.world.actors.get(h.id)!.animal!; expect(a.b.act).not.toBe(Act.Caught); expect(r.world.left()).toBe(2); run(T(RECONNECT_MS / 1000)); expect(r.world.left()).toBe(1); expect(f.now('phase')).toMatchObject({ left: 1, got: 0, need: 1 }); expect(r.phase).toBe('hunt'); expect(r.resume(h.token, new Guest())).toBeNull();
  });
  it('the yard waits for its farmer, and goes on where it stopped', () => {
    const gs = ['A', 'B', 'C'].map(sit), { f, hs } = hunt(gs), ends = r.ends, tick = r.world.tick, h = hs[0]; r.detach(f.p, f); run(T(10));
    expect(r.world.tick).toBe(tick); expect(h.now('phase').pause).toBeGreaterThan(20); expect(h.now('phase').pause).toBeLessThanOrEqual(30);
    r.handle(h.p, { t: 'i', s: 99, b: B.move, m: 0, y: 0, p: 0, v: 0, k: -1 }); expect(r.world.actors.get(h.id)!.queue).toHaveLength(0);
    expect(h.now('phase').done).toBe(0); const again = new Guest(); r.resume(f.token, again); expect(again.now('phase').pause).toBeGreaterThan(0); run(RESUME_TICKS + 2); expect(h.now('phase').pause).toBe(0); expect(r.world.tick).toBeGreaterThan(tick); expect(r.ends).toBe(ends);
    // The second time there is only what the first one left.
    f.p.link = again; r.detach(f.p, again); run(T(21)); expect(r.phase).toBe('lobby'); expect(h.get('toast').at(-1)!.key).toBe('voidFarmer');
  });
  it('a farmer who keeps dropping out cannot keep the yard standing', () => {
    const gs = ['A', 'B', 'C'].map(sit), { f } = hunt(gs), from = r.world.tick, t0 = r.clock; let link: Guest = f;
    for (let i = 0; i < 60 && r.phase === 'hunt'; i++) { r.detach(f.p, link); run(10); link = new Guest(); if (!r.resume(f.token, link)) break; r.resume(f.token, (link = new Guest())); run(20); }
    expect(r.phase).toBe('hunt'); expect(r.clock - t0 - (r.world.tick - from)).toBeLessThanOrEqual(T(30) + 1); expect(r.clock - t0).toBe(1800);
  });
  it('losing the farmer for good voids the round and returns everybody to the lobby', () => {
    const gs = ['A', 'B', 'C'].map(sit), { f, hs } = hunt(gs); r.detach(f.p, f); run(T(RECONNECT_MS / 1000) + 1); expect(r.phase).toBe('lobby'); expect(hs[0].get('result')).toHaveLength(0); expect(hs[0].get('toast').at(-1)!.key).toBe('voidFarmer'); expect(r.players.length).toBe(2); run(1); expect(hs[0].now('me').animal).toBeGreaterThan(0);
  });
  it('late arrivals wait without seeing the yard and join the next round', () => {
    const gs = ['A', 'B'].map(sit); hunt(gs); const c = sit('C'); run(5); expect(r.role(c.p)).toBe('waiting'); expect(c.last).toMatchObject({ animals: [], farmer: null }); expect(c.get('ev')).toHaveLength(0);
    catchAll(); run(T(8) + 1); expect(r.start()).toBe(true); expect(r.role(c.p)).not.toBe('waiting');
  });
  it('a second tab with the same seat takes over instead of doubling', () => { const gs = ['A', 'B'].map(sit), n = r.world.animals.length, g = new Guest(); r.resume(gs[0].token, g); run(2); expect(r.world.animals.length).toBe(n); expect(gs[0].now('err').key).toBe('kicked'); });
  it('names are cleaned, kept apart, and capped at eight seats', () => {
    expect(cleanName('  Út\u202e  Rơm\u200b\n ')).toBe('Út Rơm'); expect(cleanName('<b>x</b>')).toBe('<b>x</b>'); const a = sit('An'), b = sit('an'); expect(a.p.name).not.toBe(b.p.name); for (let i = 0; i < 6; i++) sit(`x${i}`); expect(r.join('no', new Guest())).toBe('full'); expect(cleanName(4)).toBe('');
  });
});

describe('ping', () => {
  it('everybody sees everybody in the lobby, nobody in a round', () => {
    const gs = ['A', 'B'].map(sit); r.handle(gs[0].p, { t: 'ping', c: 5, ms: 40 }); expect(gs[0].now('pong').c).toBe(5); run(T(2)); expect(gs[1].now('pings').list).toEqual([[gs[0].id, 40]]);
    hunt(gs); const n = gs[1].get('pings').length; r.handle(gs[0].p, { t: 'ping', c: 6, ms: 900 }); run(T(5)); expect(gs[1].get('pings')).toHaveLength(n); r.handle(gs[0].p, { t: 'ping', c: NaN, ms: 'x' } as never);
  });
});

describe('secrets', () => {
  it('nobody is told who is who until the round is over', () => {
    const gs = ['Alpha', 'Bravo', 'Charlie', 'Delta'].map(sit), { f, hs } = hunt(gs), owned = new Map(hs.map((h) => [h.id, r.world.actors.get(h.id)!.animal!.id])); run(200);
    for (const g of gs) for (const m of g.msgs) { if (m.t === 'tags') { expect(r.round).toBe(1); continue; } if (m.t === 'me') { const mine = owned.get(g.id) ?? 0; if (mine === 0) expect([...owned.values()]).not.toContain(m.animal); } expect(m.t).not.toBe('result'); }
    // Tags are for the lobby only: no message after the start may carry them.
    for (const g of gs) { const at = g.msgs.findIndex((m) => m.t === 'phase' && m.phase === 'loading'); expect(g.msgs.slice(at).some((m) => m.t === 'tags')).toBe(false); }
    expect(JSON.stringify(f.msgs.filter((m) => m.t === 'ev'))).not.toMatch(/Alpha|Bravo|Charlie|Delta/);
    expect(hs[0].last!.selfFarmer ?? null).toBeNull();
  });
  it('only caught players see reactions', () => {
    const gs = ['A', 'B', 'C', 'D'].map(sit), { hs, f } = hunt(gs); r.handle(hs[0].p, { t: 'react', r: 1 }); expect(gs.flatMap((g) => g.get('react'))).toHaveLength(0);
    nab(hs[0].id); run(1); r.handle(hs[0].p, { t: 'react', r: 1 }); expect(hs[0].get('react')).toHaveLength(1); expect(f.get('react')).toHaveLength(0); expect(hs[1].get('react')).toHaveLength(0);
  });
  it('bad input is ignored', () => {
    const gs = ['A', 'B'].map(sit), { hs: [h], f } = hunt(gs), a = r.world.actors.get(h.id)!.animal!.b;
    for (const bad of [{ m: NaN }, { m: Infinity }, { y: 'x' }, { b: -1 }, { k: 99 }, { v: 1e99 }, { s: -5 }, { b: 1e9 }]) r.handle(h.p, { t: 'i', s: 1, b: B.move, m: 0, y: 0, p: 0, v: 0, k: -1, ...bad } as never);
    for (const g of [NaN, Infinity, '1', null]) r.handle(f.p, { t: 'grain', x: g, z: 0 } as never); r.handle(h.p, { t: 'pick', sp: 77 } as never); run(5); expect(Number.isFinite(a.x + a.z + a.yaw)).toBe(true); expect(r.world.piles.length).toBe(0);
  });
});

describe('practice', () => { it('fills the yard with bots, swaps roles, cleans up', () => {
  for (const role of ['hider', 'farmer'] as const) { r = new Room('SOLO', 5, role); const g = sit('Solo'); r.handle(g.p, { t: 'start' }); expect(r.players.length).toBe(4); expect(r.role(g.p)).toBe(role); r.handle(g.p, { t: 'loaded' }); run(PREP_TICKS + 5); expect(r.phase).toBe('hunt'); catchAll(); r.handle(g.p, { t: 'swap' }); expect(r.role(g.p)).toBe(role === 'hider' ? 'farmer' : 'hider'); expect(r.players.length).toBe(4); }
}); });
