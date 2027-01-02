// Things that move, holes that lead somewhere, and the book that everybody keeps about it.
import { beforeEach, describe, expect, it } from 'vitest';
import { buried } from '../../src/shared/body.ts';
import { fits, groundAt } from '../../src/shared/collide.ts';
import { HUNGER_GROWL, MUD_TICKS, T, WAGON_TICKS } from '../../src/shared/constants.ts';
import { getMap, WAGON, type Burrow } from '../../src/shared/map.ts';
import { dist } from '../../src/shared/math.ts';
import { Props, type Trace } from '../../src/shared/props.ts';
import { B } from '../../src/shared/protocol.ts';
import { Act, ALL_SPECIES, BUFFALO, BURROW_TICKS, CAT, CHICKEN, GOAT, PIG, RABBIT, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { Guest, NAMES, Stage, Table } from './kit.ts';

let s: Stage;
beforeEach(() => { s = new Stage(2); });
/** One press of 2, then nothing. */
const press2 = (pid: string, n: number, each?: () => void): void => { s.send(pid, { b: B.act2 }); s.tick(); for (let i = 1; i < n; i++) { s.send(pid, {}); s.tick(); each?.(); } };
const mouthOf = (h: Burrow): { x: number; z: number } => ({ x: h.x + Math.sin(h.yaw) * 0.75, z: h.z + Math.cos(h.yaw) * 0.75 });

describe('burrows', () => {
  it('a rabbit goes down one end and comes out of the other, unseen in between', () => {
    s.w.map.burrows.forEach((h, i) => {
      const pid = 'r' + i, a = s.hider(pid, RABBIT, 0, 0); if (!i) s.w.startHunt(); Object.assign(a.b, mouthOf(h)); s.tick(2); let gone = 0;
      press2(pid, BURROW_TICKS + 2, () => { const seen = (s.w as unknown as { frames: { list: { id: number }[] }[] }).frames.at(-1)!.list.some((q) => q.id === a.id), near = (s.w as unknown as { near: { id: number }[] }).near.some((q) => q.id === a.id); if (!seen) gone++; expect(seen).toBe(!buried(a.b.act, a.b.actT)); if (gone > 1 && !seen) expect(near).toBe(false); });
      const out = s.w.map.burrows[h.to]; expect(dist(a.b.x, a.b.z, out.x, out.z), `${h.x},${h.z}`).toBeLessThan(1.1); expect(a.b.y).toBe(0); expect(a.b.act).not.toBe(Act.Burrow); expect(gone).toBeGreaterThan(T(1)); expect(gone).toBeLessThan(T(1.4)); expect(fits(s.w.map, a.b.x, a.b.z, SPEC[RABBIT].radius, 0, false, false, [])).toBe(true);
    });
  });
  it('nobody else fits in', () => {
    const h = s.w.map.burrows[0]; for (const sp of ALL_SPECIES) { if (sp === RABBIT) continue; s = new Stage(2); const a = s.hider('a', sp, 0, 0); s.w.startHunt(); Object.assign(a.b, mouthOf(h)); s.tick(3); let down = false; press2('a', 60, () => { if (a.b.act === Act.Burrow || a.b.y < 0) down = true; }); expect(down, SPECIES_KEYS[sp]).toBe(false); expect(dist(a.b.x, a.b.z, h.x, h.z)).toBeLessThan(3); }
  });
  it('there is no changing, calling or being photographed down there', () => {
    const h = s.w.map.burrows[0], a = s.hider('a', RABBIT, 0, 0); s.w.startHunt(); Object.assign(a.b, mouthOf(h)); s.tick(2); press2('a', T(0.8)); expect(a.b.y).toBeLessThan(-0.6); s.send('a', { k: PIG, b: B.call }); s.tick(); expect(a.b.act).toBe(Act.Burrow); expect(a.b.sp).toBe(RABBIT); expect(a.b.call).toBe(0);
    s.place(h.x, h.z + 4); s.shoot(a); expect(s.shots()).toHaveLength(0);
  });
  it('a hole that was dug twice leads to the far end of the nearest tunnel', () => {
    const p = s.spots('dig')[0], a = s.hider('a', RABBIT, 0, 0), j = s.list('a', 'dig', [p.id, p.id]); s.w.startHunt(); s.stand(a, p, 0.5); s.tick(3); expect(s.work('a', () => j.at.length === 1)).toBeGreaterThan(0); expect(s.w.props.holes.length).toBe(8); s.stand(a, p, 0.5); s.tick(3); press2('a', 50); expect(dist(a.b.x, a.b.z, p.x, p.z)).toBeLessThan(2);
    expect(s.work('a', () => j.done)).toBeGreaterThan(0); expect(s.w.props.holes.length).toBe(9); const near = s.w.map.burrows.reduce((m, h) => (dist(h.x, h.z, p.x, p.z) < dist(m.x, m.z, p.x, p.z) ? h : m)), far = s.w.map.burrows[near.to]; s.stand(a, p, 0.5); s.tick(3); press2('a', BURROW_TICKS + 2); expect(dist(a.b.x, a.b.z, far.x, far.z)).toBeLessThan(1.1);
    // Digging on does not make a second hole out of it.
    s.stand(a, p, 0.5); s.w.actors.get('a')!.jobs = []; s.tick(3); expect(s.work('a', () => s.w.props.count('heap', p.id) === 3)).toBeGreaterThan(0); expect(s.w.props.holes.length).toBe(9);
  });
});

describe('climbing', () => {
  const hop = (sp: Species, kind: string, x = 0, z = 1.4): number => { s = new Stage(2); const o = s.w.map.objects.filter((q) => q.kind === kind && q.x > -40 && q.x < 40).find((q) => fits(s.w.map, q.x + x, q.z + z, 0.4, 0, false, false, []))!, a = s.hider('a', sp, 0, 0); s.w.startHunt(); Object.assign(a.b, { x: o.x + x, z: o.z + z, yaw: Math.PI }); s.tick(2); press2('a', 40); return a.b.y; };
  it('cats get up nearly everything, goats only on low things, nobody else anywhere', () => {
    for (const k of ['bale', 'tyres', 'crates', 'woodpile', 'baleStack']) expect(hop(CAT, k), `cat on ${k}`).toBeGreaterThan(0.5); for (const k of ['bale', 'tyres']) expect(hop(GOAT, k), `goat on ${k}`).toBeGreaterThan(0.5); for (const k of ['crates', 'woodpile', 'baleStack']) expect(hop(GOAT, k), `goat on ${k}`).toBe(0);
    for (const sp of ALL_SPECIES) if (sp !== CAT && sp !== GOAT) expect(hop(sp, 'bale'), SPECIES_KEYS[sp]).toBeLessThan(0.1);
  });
  it('up there one may only become what could have climbed there', () => {
    hop(CAT, 'crates'); const a = s.w.actors.get('a')!.animal!, can = (): string[] => ALL_SPECIES.filter((sp) => s.w.canMorph(a, sp)).map((sp) => SPECIES_KEYS[sp]); expect(a.b.y).toBeGreaterThan(1.1); expect(can()).toEqual([]); hop(CAT, 'bale'); const b = s.w.actors.get('a')!.animal!; expect(ALL_SPECIES.filter((sp) => s.w.canMorph(b, sp))).toEqual([GOAT]);
  });
  it('a cat hops down again and stands on the ground', () => { expect(hop(CAT, 'crates')).toBeGreaterThan(1); const a = s.w.actors.get('a')!.animal!; s.tick(60, () => s.send('a', { b: B.move, m: 0 })); expect(a.b.y).toBe(0); expect(groundAt(s.w.map, a.b.x, a.b.z, 0)).toBe(0); });
});

describe('the hay wagon', () => {
  it('rolls over to its other place, pushes aside whoever stands there, and blocks the way', () => {
    const [p, q] = s.w.map.wagon!, id = s.spots('wagon')[0].id, a = s.hider('a', BUFFALO, 0, 0), b = s.hider('b', PIG, q.x - 0.4, q.z), j = s.list('a', 'wagon', [id]); s.w.startHunt(); s.stand(a, p, 0); a.b.z = p.z + 1.6; a.b.yaw = Math.PI; s.tick(3); expect(s.work('a', () => j.done)).toBeGreaterThan(0);
    const t = s.w.props.wagonT; expect(s.w.props.wagon(t + WAGON_TICKS / 2)!.moving).toBe(true); s.tick(WAGON_TICKS + 2, () => { s.send('b', {}); expect(Number.isFinite(b.b.x + b.b.z)).toBe(true); }); const w = s.w.props.wagon(s.w.tick)!; expect(w).toMatchObject({ moving: false }); expect(w.x).toBeCloseTo(q.x, 5);
    const c = Math.cos(w.yaw), n = Math.sin(w.yaw), lx = (b.b.x - w.x) * c - (b.b.z - w.z) * n, lz = (b.b.x - w.x) * n + (b.b.z - w.z) * c; expect(Math.abs(lx) > WAGON.hw + 0.3 || Math.abs(lz) > WAGON.hd + 0.3).toBe(true);
    // Nobody walks through it.
    Object.assign(b.b, { x: w.x, z: w.z + 2.5, yaw: Math.PI, speed: 0, vx: 0, vz: 0 }); s.tick(80, () => s.send('b', { b: B.move, m: Math.PI })); expect(b.b.z).toBeGreaterThan(w.z + WAGON.hw);
    // And back again, from where it stands now.
    const k = s.list('a', 'wagon', [id]); s.stand(a, w, 0); a.b.z = w.z + 1.6; s.tick(3); expect(s.work('a', () => k.done)).toBeGreaterThan(0); s.tick(WAGON_TICKS + 2); expect(s.w.props.wagon(s.w.tick)!.x).toBeCloseTo(p.x, 5); expect(s.traces('wagon').map((e) => e.n)).toEqual([1, 0]);
  });
});

describe('the book of traces', () => {
  const state = (p: Props, tick: number): unknown => ({ holes: p.holes.map((h) => `${h.x},${h.z}>${h.to}`).sort(), askew: p.askew, bike: p.bike, wagonAt: p.wagonAt, wagonT: p.wagonT, solids: p.solids(tick).map((c) => [c.x, c.z, c.cos, c.sin]), book: [...p.all()].filter((e) => e.k !== 'bubbles' && e.k !== 'bell').map((e) => JSON.stringify([e.k, e.id, e.n, e.t, e.x, e.z])).sort() });
  const read = (p: Props, g: Guest): Props => { for (const m of g.get('ev')) for (const e of m.list) if (e.e === 'trace') p.apply(e as Trace); return p; };
  it('reads the same for those who were there, those who came back and those who come late', () => {
    const t = new Table(NAMES.slice(0, 5), 21, { yard: 2, npcs: 60 }), { f, hs } = t.hunt(() => PIG), w = t.r.world, mark = (k: string, id: number, n: number, x: number, z: number, yaw = 0): void => (w as unknown as { mark(...q: unknown[]): void }).mark(k, id, n, x, z, yaw); w.errands.length = 0;
    // A wild evening: real animals at their errands, and the Farmer's things on the move.
    const digs = w.map.spots.filter((q) => q.kind === 'dig'); let n = 0;
    t.run(1600, (i) => { if (i % 15 === 0) w.errands.push((['dig', 'nest', 'bed', 'rope', 'post', 'deep'] as const)[(i / 15) % 6]); if (i % 97 === 0) { const d = digs[(i / 97) % digs.length | 0]; mark('heap', d.id, Math.min(3, w.props.count('heap', d.id) + 1), d.x, d.z, i % 3); } if (i % 211 === 0) mark('wagon', w.map.spots.find((q) => q.kind === 'wagon')!.id, n++ % 2 ? 0 : 1, 0, 0); if (i % 170 === 0) mark('trap', i % 2, (i / 170) % 3 ? 1 : 0, w.map.traps[i % 2].x, w.map.traps[i % 2].z); if (i % 333 === 0) mark('bike', 0, 1, i / 100, 5, 1); if (i === 700) mark('heap', digs[0].id, 3, digs[0].x, digs[0].z, 2); });
    const truth = state(w.props, w.tick), kinds = new Set([...w.props.all()].map((e) => e.k)); expect(kinds.size).toBeGreaterThan(5); expect(w.props.holes.length).toBeGreaterThan(8);
    expect(state(read(new Props(w.map), f), w.tick)).toEqual(truth); expect(state(read(new Props(w.map), hs[0]), w.tick)).toEqual(truth);
    // The same seat on a new line, with an empty book.
    for (const g of [hs[1], f]) { const again = new Guest(); t.r.detach(g.p, g); t.r.resume(g.token, again); expect(state(read(new Props(w.map), again), w.tick)).toEqual(truth); }
  });
  it('starts empty in every round', () => { const a = new Props(getMap(2)); a.apply({ k: 'trap', id: 0, n: 1, t: 3, x: 0, z: 0, yaw: 0 }); const b = new Props(getMap(2)); expect(b.askew).toEqual([false, false]); expect([...b.all()]).toHaveLength(0); expect(b.holes).toHaveLength(8); expect(getMap(2).burrows).toHaveLength(8); });
  it('has no wagon in the small yard, and nothing else that moves about in any', () => { const p = new Props(getMap(0)); expect(p.wagon(100)).toBeNull(); expect(p.solids(500)).toHaveLength(0); for (const y of [1, 2] as const) expect(new Props(getMap(y)).solids(500)).toHaveLength(1); });
});

describe('mud and stomach', () => {
  it('a buffalo gets muddy like a pig, a chicken does not', () => { const m = { x: 31, z: -13.5 }; for (const [sp, dirty] of [[PIG, true], [BUFFALO, true], [CHICKEN, false]] as const) { s = new Stage(1); const a = s.hider('a', sp, m.x, m.z); s.w.startHunt(); s.tick(2); press2('a', SPEC[sp].act2.peak + 3); expect(a.b.mud > MUD_TICKS - 20, SPECIES_KEYS[sp]).toBe(dirty); } });
  it('a buffalo stays full half as long again', () => { const growl = (sp: Species): number => { s = new Stage(1); s.hider('a', sp, 0, 2); s.w.startHunt(); for (let i = 1; i < 2 * HUNGER_GROWL; i++) { s.tick(); if (s.log.some((e) => e.e === 'growl')) return i; } return -1; }; const a = growl(PIG), b = growl(BUFFALO); expect(b / a).toBeCloseTo(1.5, 2); });
});
