import { beforeEach, describe, expect, it } from 'vitest';
import { PREP_TICKS, RECONNECT_MS, sizeRule, T } from '../../src/shared/constants.ts';
import { B, decodeSnapshot, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { cleanName, Room, type Link, type Player } from '../../src/shared/room.ts';
import { Act, GOAT, PIG } from '../../src/shared/species.ts';

class Guest implements Link {
  msgs: ServerMsg[] = []; last: Snapshot | null = null; p!: Player; id = ''; token = ''; bytes = 0; snaps = 0;
  send(m: ServerMsg): void { this.msgs.push(structuredClone(m)); if (m.t === 'welcome') { this.id = m.id; this.token = m.token; } }
  snap(b: Uint8Array): void { this.bytes += b.length; this.snaps++; this.last = decodeSnapshot(b.slice()); }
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
const catchAll = (): void => { for (const a of [...r.world.actors.values()]) if (a.role === 'hider' && a.caughtAt < 0) nab(a.pid); };
let seed = 1;
beforeEach(() => { r = new Room('TEST', seed++, null, (() => { let n = 0; return () => `tok${seed}-${++n}`; })()); });

describe('rounds', () => {
  it('runs lobby, loading, prep, hunt, results with the right sizes', () => {
    for (const [n, npcs, secs] of [[2, 16, 90], [3, 24, 135], [5, 24, 135], [6, 32, 180], [8, 32, 180]] as const) expect(sizeRule(n)).toMatchObject({ npcs, huntTicks: T(secs) });
    const gs = ['An', 'Bình', 'Chi'].map(sit); hunt(gs); expect(r.world.animals.length).toBe(24 + 2);
    for (let sp = 0; sp < 4; sp++) expect(r.world.animals.some((a) => a.b.sp === sp && !a.owner)).toBe(true);
    run(T(135) + 1); expect(r.phase).toBe('results'); expect(gs[0].now('result')).toMatchObject({ winner: 'hiders' }); expect(gs[0].now('result').free).toHaveLength(2);
  });
  it('the farmer sees and hears nothing during prep', () => {
    const gs = ['An', 'Bình', 'Chi'].map(sit); r.start(); gs.forEach((g) => r.handle(g.p, { t: 'loaded' })); run(3);
    const f = gs.find((g) => r.role(g.p) === 'farmer')!, h = gs.find((g) => r.role(g.p) === 'hider')!, from = f.msgs.length;
    r.handle(h.p, { t: 'pick', sp: PIG }); run(100); expect(f.last).toMatchObject({ animals: [], farmer: null }); expect(f.msgs.slice(from).some((m) => m.t === 'ev')).toBe(false); expect(h.last!.animals.length).toBeGreaterThan(20);
  });
  it('assigns an animal to whoever misses the deadline', () => {
    const gs = ['An', 'Bình'].map(sit); r.start(); gs.forEach((g) => r.handle(g.p, { t: 'loaded' })); run(T(15) + 5);
    const h = gs.find((g) => r.role(g.p) === 'hider')!; expect(r.phase).toBe('hunt'); expect(h.now('me').animal).toBeGreaterThan(0); expect(h.get('toast').some((t) => t.key === 'autoPick')).toBe(true);
  });
  it('everyone farms once before anyone farms twice, and never twice in a row', () => {
    const gs = ['A', 'B', 'C', 'D'].map(sit), order: string[] = [];
    for (let i = 0; i < 8; i++) { const { f } = hunt(gs); order.push(f.id); catchAll(); run(T(8) + 1); }
    expect(new Set(order.slice(0, 4)).size).toBe(4); expect(new Set(order.slice(4)).size).toBe(4); for (let i = 1; i < 8; i++) expect(order[i]).not.toBe(order[i - 1]);
  });
  it('three rematches leave one world, one set of bodies, one timer', () => {
    const gs = ['A', 'B', 'C'].map(sit);
    for (let i = 0; i < 4; i++) {
      hunt(gs); expect(r.world.animals.filter((a) => a.owner).length).toBe(2); expect(r.world.animals.length).toBe(26); expect(r.world.actors.size).toBe(3); expect(r.world.piles.length).toBe(0); expect(r.world.clouds.length).toBe(0);
      const t0 = r.world.tick; run(50); expect(r.world.tick).toBe(t0 + 50); for (const g of gs) expect(g.now('me').cardUsed).toBe(false);
      const before = gs[0].get('result').length; run(T(135)); expect(gs[0].get('result').length).toBe(before + 1); run(T(8) + 1); expect(r.canRematch).toBe(true);
    }
  });
  it('holds rematch until the photo has had its eight seconds', () => {
    const gs = ['A', 'B'].map(sit); hunt(gs); catchAll(); expect(r.phase).toBe('results'); r.handle(gs[0].p, { t: 'rematch' }); expect(r.phase).toBe('results'); run(T(8) + 1); r.handle(gs[0].p, { t: 'rematch' }); expect(r.phase).toBe('loading');
  });
});

describe('two friends', () => {
  const play = (gs: Guest[], after: number | null): Guest => { const { f } = hunt(gs); if (after === null) run(T(90) + 1); else { run(after); catchAll(); } expect(r.phase).toBe('results'); run(T(8) + 1); return f; };
  it('one capture wins the pair', () => { const gs = ['A', 'B'].map(sit); const f1 = play(gs, 200); expect(gs[0].now('result').duel).toMatchObject({ done: 1, winner: null }); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 2, winner: f1.id, draw: false }); });
  it('two captures: the faster one wins', () => { const gs = ['A', 'B'].map(sit); play(gs, 900); const f2 = play(gs, 300); expect(gs[0].now('result').duel).toMatchObject({ winner: f2.id }); });
  it('two escapes are a draw, and the next pair starts clean', () => { const gs = ['A', 'B'].map(sit); play(gs, null); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 2, winner: null, draw: true }); play(gs, null); expect(gs[0].now('result').duel).toMatchObject({ done: 1 }); });
});

describe('people coming and going', () => {
  it('a reload inside 15 s keeps the same body, card and hunger', () => {
    const gs = ['A', 'B', 'C'].map(sit), { hs: [h] } = hunt(gs), a = r.world.actors.get(h.id)!; a.card = 'hayfever'; r.handle(h.p, { t: 'card' }); run(1); expect(h.now('me').cardUsed).toBe(true);
    const body = a.animal!.id, ate = a.animal!.ate, n = r.world.animals.length; r.detach(h.p, h); run(T(10)); expect(r.role(h.p)).toBe('hider'); expect(a.animal!.caughtAt).toBe(-1);
    const again = new Guest(); expect(r.resume(h.token, again)).toBe(h.p); run(2);
    expect(again.now('me')).toMatchObject({ animal: body, cardUsed: true }); expect(a.animal!.ate).toBe(ate); expect(r.world.animals.length).toBe(n); expect(r.players.length).toBe(3); r.handle(h.p, { t: 'card' }); run(1); expect(r.world.clouds.length).toBe(0);
  });
  it('a disconnected body stands still, stays photographable, then counts as caught', () => {
    const gs = ['A', 'B', 'C'].map(sit), { hs: [h], f } = hunt(gs); r.world.input(h.id, { t: 'i', s: 1, b: B.move, m: 0, y: 0, p: 0, v: 0, k: -1 }); r.detach(h.p, h); run(20);
    const a = r.world.actors.get(h.id)!.animal!; expect(a.b.speed).toBe(0); expect(a.b.act).not.toBe(Act.Caught); expect(r.world.left()).toBe(2); run(T(RECONNECT_MS / 1000)); expect(r.world.left()).toBe(1); expect(f.now('phase').left).toBe(1); expect(r.phase).toBe('hunt'); expect(r.resume(h.token, new Guest())).toBeNull();
  });
  it('losing the farmer voids the round and returns everybody to the lobby', () => {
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
