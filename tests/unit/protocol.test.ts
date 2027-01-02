// What goes over the line: nothing gets lost on the way out, and nothing that comes in can do any harm.
import { describe, expect, it } from 'vitest';
import { makeBody, makeFarmer } from '../../src/shared/body.ts';
import { getMap, YARDS } from '../../src/shared/map.ts';
import { Rng, wrap } from '../../src/shared/math.ts';
import { B, decodeSnapshot, encodeSnapshot, INPUT_BITS, pullOf, type ClientMsg, type SnapAnimal, type Snapshot } from '../../src/shared/protocol.ts';
import { Act, ALL_SPECIES, CAT, COATS, FARMER, hushTicks, PIG, RABBIT, SPEC } from '../../src/shared/species.ts';
import { NAMES, Table } from './kit.ts';
import { PICKS } from '../../src/shared/season.ts';

const beast = (p: Partial<SnapAnimal> = {}): SnapAnimal => ({ id: 7, sp: PIG, coat: 1, size: 1, x: 1.5, y: 0, z: -2.25, yaw: 1, speed: 1.2, act: 0, actT: 0, call: 0, hush: 0, mud: false, swim: false, mouth: 0, ...p });
const blank = (p: Partial<Snapshot> = {}): Snapshot => ({ tick: 1000, ack: 55, queue: 2, farmer: null, animals: [], selfAnimal: null, selfFarmer: null, selfGhost: null, focusId: 0, focusT: 0, ...p });
const trip = (s: Snapshot): Snapshot => decodeSnapshot(encodeSnapshot(s).slice());

describe('pictures', () => {
  it('keep every field of an animal, at the edge of what there is', () => {
    const b = getMap(2).bounds, acts = Object.values(Act), rng = new Rng(3);
    for (let i = 0; i < 3000; i++) {
      const sp = rng.pick(ALL_SPECIES), call = rng.chance(0.3) ? 1 + rng.int(SPEC[sp].callTicks) : 0, a = beast({ id: 1 + rng.int(250), sp, coat: rng.int(COATS), size: rng.range(0.93, 1.08), x: rng.range(b.x0, b.x1), z: rng.range(b.z0, b.z1), y: rng.range(-0.75, 3), yaw: rng.range(-Math.PI, Math.PI), speed: rng.range(0, SPEC[sp].run), act: rng.pick(acts), actT: rng.int(256), call, hush: call ? 0 : rng.int(hushTicks(sp) + 1), mud: rng.chance(0.5), swim: rng.chance(0.5), mouth: rng.int(3) });
      const [c] = trip(blank({ animals: [a] })).animals; for (const k of ['id', 'sp', 'coat', 'act', 'actT', 'call', 'hush', 'mud', 'swim', 'mouth'] as const) expect(c[k], k).toBe(a[k]);
      expect(Math.abs(c.x - a.x)).toBeLessThan(0.001); expect(Math.abs(c.z - a.z)).toBeLessThan(0.001); expect(Math.abs(c.y - a.y)).toBeLessThan(0.009); expect(Math.abs(wrap(c.yaw - a.yaw))).toBeLessThan(0.0001); expect(Math.abs(c.speed - a.speed)).toBeLessThan(0.013); expect(Math.abs(c.size - a.size)).toBeLessThan(0.0011); expect(c.speed === 0).toBe(a.speed < 0.0125);
    }
  });
  it('have room for everybody, in all three yards', () => {
    const all = Array.from({ length: 130 }, (_, i) => beast({ id: i + 1, x: i / 3 }));
    const s = trip(blank({ animals: all, farmer: { x: 1, z: 2, yaw: 0, pitch: 0, speed: 0, aim: false, jam: false, throwT: 0, ride: false, up: 0 }, selfFarmer: makeFarmer(0, 0, 0), selfAnimal: makeBody(PIG, 0, 0, 0), selfGhost: { x: 1, z: 1, yaw: 0, work: 0, workT: 0, pulled: 0 } })); expect(s.animals).toHaveLength(130); expect(s.animals[129].id).toBe(130);
    for (const y of YARDS) for (const k of ['x0', 'x1', 'z0', 'z1'] as const) expect(Math.abs(getMap(y).bounds[k]) * 500).toBeLessThan(32767);
  });
  it('carry the Farmer on foot, on the bicycle and up the tower', () => {
    for (const f of [{ speed: FARMER.run, ride: false, up: 0 }, { speed: FARMER.ride, ride: true, up: 0 }, { speed: 0, ride: false, up: FARMER.deck }, { speed: 0, ride: false, up: 1.3 }]) for (const [aim, jam] of [[true, false], [false, true]]) { const c = trip(blank({ farmer: { x: -40.5, z: 33.25, yaw: -3, pitch: -0.4, aim, jam, throwT: 12, ...f } })).farmer!; expect(c).toMatchObject({ aim, jam, ride: f.ride, throwT: 12 }); expect(Math.abs(c.speed - f.speed)).toBeLessThan(0.02); expect(Math.abs(c.up - f.up)).toBeLessThan(0.01); expect(c.pitch).toBeCloseTo(-0.4, 3); expect(c.x).toBeCloseTo(-40.5, 2); }
  });
  it('give a person back their own body to the last digit', () => {
    const b = makeBody(RABBIT, 1.23456789, -9.87654321, 2.2); let n = 1; for (const k of Object.keys(b) as (keyof typeof b)[]) if (typeof b[k] === 'number') (b[k] as number) = ['x', 'y', 'z', 'yaw', 'speed', 'vx', 'vz', 'vy', 'hx', 'hy', 'hz', 'tx', 'ty', 'tz'].includes(k) ? Math.sin(n++) * 20 : k === 'sp' ? CAT : 10 + n++; b.swim = true; b.work = 999; b.mud = 899; expect(trip(blank({ selfAnimal: b })).selfAnimal).toEqual(b);
    for (let i = 0; i < 16; i++) { const f = { ...makeFarmer(1.1, 2.2, 3), vx: 7.9, vz: -0.123456, pitch: -0.7, up: 1.234, aim: !!(i & 1), ride: !!(i & 2), held: !!(i & 4), climb: (i % 3) - 1 }; const s = trip(blank({ selfFarmer: f, focusId: 250, focusT: 30 })); expect(s.selfFarmer).toEqual(f); expect([s.focusId, s.focusT]).toEqual([250, 30]); }
    const g = { x: 12.345678, z: -3.21, yaw: 2.5, work: 999, workT: 160, pulled: 3 }; expect(trip(blank({ selfGhost: g })).selfGhost).toEqual(g); expect(trip(blank())).toEqual(blank());
  });
});

describe('letters that no client would write', () => {
  const ODD: unknown[] = [NaN, Infinity, -Infinity, -1, 0, 1, 1.5, 255, 256, 1e9, 2 ** 53, 1e308, -1e308, '', '7', 'x'.repeat(5000), null, undefined, true, [], [1], {}, { valueOf: 1 }, '\u202eevil', '__proto__'];
  const TYPES = ['i', 'start', 'loaded', 'rematch', 'swap', 'lobby', 'pick', 'card', 'grain', 'react', 'name', 'board', 'keep', 'prank', 'voice', 'ping', 'create', 'join', 'resume', 'nonsense', '', 'constructor'], KEYS = ['s', 'b', 'm', 'y', 'p', 'v', 'k', 'sp', 'x', 'z', 'r', 'name', 'i', 'c', 'ms', 'code', 'token', 'make'];
  const healthy = (t: Table): void => { const w = t.r.world; for (const a of w.animals) for (const [k, v] of Object.entries(a.b)) if (typeof v === 'number') expect(Number.isFinite(v), `${k} of ${a.id}`).toBe(true); if (w.farmer) for (const [k, v] of Object.entries(w.farmer.b)) if (typeof v === 'number') expect(Number.isFinite(v), k).toBe(true); for (const q of w.actors.values()) if (q.ghost) for (const v of Object.values(q.ghost)) expect(Number.isFinite(v)).toBe(true); const b = w.map.bounds; for (const a of w.animals) { expect(a.b.x).toBeGreaterThan(b.x0 - 0.5); expect(a.b.x).toBeLessThan(b.x1 + 0.5); expect(a.b.z).toBeGreaterThan(b.z0 - 0.5); expect(a.b.z).toBeLessThan(b.z1 + 0.5); } };
  it('break nothing, whoever sends them and whenever', () => {
    const rng = new Rng(4), phases = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const t = new Table(NAMES.slice(0, 4), seed, { yard: (seed % 3) as 0 | 1 | 2, npcs: 20 }), { r, gs } = t; let n = 0;
      const mail = (): void => { const g = rng.pick(gs), m: Record<string, unknown> = { t: rng.pick(TYPES) }; if (m.t === 'i' && rng.chance(0.7)) Object.assign(m, { s: ++n, b: rng.int(INPUT_BITS), m: rng.range(-9, 9), y: rng.range(-9, 9), p: 0, v: r.world.tick, k: rng.int(11) - 1 }); for (let i = rng.int(5); i > 0; i--) m[rng.pick(KEYS)] = rng.pick(ODD); if (['start', 'rematch', 'lobby', 'swap'].includes(m.t as string) && rng.chance(0.9)) return; r.handle(g.p, m as unknown as ClientMsg); };
      const spell = (ticks: number): void => t.run(ticks, () => { phases.add(r.phase); for (let i = 0; i < 6; i++) mail(); });
      spell(40); if (r.phase === 'lobby') r.start(); spell(20); for (const g of gs) r.handle(g.p, { t: 'loaded' }); spell(330); healthy(t); spell(200);
      const h = gs.find((g) => r.role(g.p) === 'hider'); if (h && r.phase === 'hunt') t.nab(h.id); spell(200); healthy(t); expect(r.players).toHaveLength(4); for (const g of gs) { expect(g.last).not.toBeNull(); expect(g.p.name.length).toBeLessThanOrEqual(20); }
      // Nonsense on the board rubs nothing out and writes nothing new.
      expect(Object.entries(r.board).map(([k, v]) => `${k}:${typeof v}`).join()).toBe('cards:boolean,events:boolean,voice:boolean,calling:boolean,match:boolean,fill:number,season:string'); expect([0, 4, 6, 8]).toContain(r.board.fill); expect(PICKS).toContain(r.board.season);
    }
    expect([...phases]).toEqual(expect.arrayContaining(['lobby', 'loading', 'prep', 'hunt']));
  }, 60000);
  it('do not count as input', () => {
    const t = new Table(NAMES.slice(0, 2), 3, { npcs: 10 }), { hs: [h] } = t.hunt(), a = t.actor(h), ok = { t: 'i', s: 100, b: B.move, m: 1, y: 0, p: 0, v: 5, k: -1 } as const;
    for (const bad of [{ b: 256 }, { b: -1 }, { b: 1.5 }, { b: '1' }, { s: 0 }, { s: NaN }, { s: '9' }, { m: NaN }, { m: null }, { y: Infinity }, { p: '0' }, { v: undefined }, { k: 10 }, { k: -2 }, { k: 0.5 }]) { t.r.handle(h.p, { ...ok, ...bad } as never); expect(a.queue, JSON.stringify(bad)).toHaveLength(0); } t.r.handle(h.p, ok); expect(a.queue).toHaveLength(1); t.r.handle(h.p, { ...ok, s: 99 }); expect(a.queue).toHaveLength(1);
  });
  it('ask for both paws and get one: pulling both ways at once is no pull at all', () => {
    for (let i = 0; i < 64; i++) { const m = (i / 64) * Math.PI * 2, p = pullOf({ t: 'i', s: 1, b: B.move, m, y: 0, p: 0, v: 0, k: -1 }); expect([-1, 0, 1]).toContain(p); expect(p).toBe(Math.sin(m) < -0.5 ? 1 : Math.sin(m) > 0.5 ? -1 : 0); expect(pullOf({ t: 'i', s: 1, b: B.use, m, y: 0, p: 0, v: 0, k: -1 })).toBe(0); }
    // Turning on the spot faster than a camera can does not shake anything loose any sooner than the right key does.
    expect(pullOf({ t: 'i', s: 1, b: B.move, m: 1e308, y: -1e308, p: 0, v: 0, k: -1 })).not.toBeNaN();
  });
});
