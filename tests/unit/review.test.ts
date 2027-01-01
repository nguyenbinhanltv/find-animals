// One test per fault the review found, so that none of them comes back.
import { beforeEach, describe, expect, it } from 'vitest';
import { Timeline } from '../../src/client/timeline.ts';
import { BotFarmer } from '../../src/shared/bots.ts';
import { fits, NO_SOLIDS, perchAhead } from '../../src/shared/collide.ts';
import { INPUT_BUFFER_MAX, MORPH_TICKS, PREP_TICKS, sizeRule, T } from '../../src/shared/constants.ts';
import { getMap, POND, YARDS } from '../../src/shared/map.ts';
import { getNav, NAV_CLASSES } from '../../src/shared/nav.ts';
import { B, decodeSnapshot, encodeSnapshot, type InputMsg, type MeMsg, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { Room, type Link, type Player } from '../../src/shared/room.ts';
import { Act, CHICKEN, DUCK, GOAT, HOP_REACH, PIG, type Species } from '../../src/shared/species.ts';
import { World, type Animal } from '../../src/shared/world.ts';

const input = (s: number, p: Partial<InputMsg> = {}): InputMsg => ({ t: 'i', s, b: 0, m: 0, y: 0, p: 0, v: 0, k: -1, ...p });

describe('bodies', () => {
  let w: World, n = 0;
  beforeEach(() => { w = new World(getMap(1), 1); w.addActor('f', 'F', 'farmer', false); n = 0; });
  const hider = (sp: Species, x: number, z: number, yaw = 0): Animal => { const a = w.spawn(w.addActor('h', 'H', 'hider', false), sp); Object.assign(a.b, { x, z, yaw }); a.size = 1; w.startHunt(); return a; };
  const go = (ticks: number, p: Partial<InputMsg> = {}): void => { for (let i = 0; i < ticks; i++) { w.input('h', input(++n, { v: w.tick, ...p })); w.step(); w.drain(); } };

  it('a swimming duck has the same height on the wire as on the server', () => {
    const d = hider(DUCK, POND.x, POND.z); go(40); expect(d.b.swim).toBe(true); expect(d.b.y).toBeLessThan(-0.1);
    const q = decodeSnapshot(encodeSnapshot(w.snapshotFor('f', false)).slice()).animals.find((a) => a.id === d.id)!; expect(q.y).toBeCloseTo(d.b.y, 1);
  });
  it('transforming plants the feet, even out of a full run', () => {
    for (const sp of [PIG, GOAT, DUCK, CHICKEN] as Species[]) {
      w = new World(getMap(1), 1); w.addActor('f', 'F', 'farmer', false); n = 0; const a = hider(sp, 0, 10, Math.PI);
      go(30, { b: B.move | B.run, m: Math.PI }); expect(a.b.speed).toBeGreaterThan(2); go(1, { k: (sp === PIG ? GOAT : PIG) as Species }); expect(a.b.act).toBe(Act.Morph);
      const { x, z } = a.b; go(MORPH_TICKS, { b: B.move | B.run, m: Math.PI }); expect(Math.hypot(a.b.x - x, a.b.z - z), String(sp)).toBeLessThan(0.15);
    }
  });
  it('a verb pressed on the move brakes first and starts standing', () => {
    const a = hider(PIG, 0, 10, Math.PI); go(25, { b: B.move, m: Math.PI }); go(1, { b: B.act1 }); expect(a.b.act).not.toBe(Act.Act1);
    let at = -1; for (let i = 0; i < 40 && at < 0; i++) { go(1); if (a.b.act === Act.Act1) at = a.b.speed; } expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThan(0.3);
  });
  it('mud does not survive a transformation', () => { const a = hider(PIG, 0, 4); a.b.mud = 400; go(1, { k: CHICKEN }); go(MORPH_TICKS + 2); expect(a.b.sp).toBe(CHICKEN); expect(a.b.mud).toBe(0); });
  it('only goats fit on a bale', () => { const a = hider(GOAT, 0, 4); a.b.y = 1; const s = a.b.sp; w.input('h', input(++n, { k: PIG, v: w.tick })); w.step(); expect(a.b.act).not.toBe(Act.Morph); expect(a.b.sp).toBe(s); });
  it('a hiccup that delivers many inputs at once keeps the key presses', () => {
    const a = hider(PIG, 0, 4); for (let i = 0; i < INPUT_BUFFER_MAX + 5; i++) w.input('h', input(++n, { v: w.tick, k: i === 1 ? GOAT : -1 })); w.step(); w.step(); expect(a.b.act).toBe(Act.Morph);
  });
});

describe('the yard', () => {
  it('no goat can hop through a wall', () => {
    for (const yard of YARDS) {
      const map = getMap(yard); let hops = 0;
      for (let x = map.bounds.x0; x <= map.bounds.x1; x += 0.5) for (let z = map.bounds.z0; z <= map.bounds.z1; z += 0.5) {
        if (!fits(map, x, z, 0.3, 0, false, false, NO_SOLIDS)) continue;
        for (let k = 0; k < 8; k++) { const p = perchAhead(map, x, z, (k * Math.PI) / 4, 0, HOP_REACH, 2); if (!p) continue; hops++; for (let i = 1; i < 8; i++) { const px = x + ((p.x - x) * i) / 8, pz = z + ((p.z - z) * i) / 8; const wall = map.colliders.find((c) => c.h > p.h + 0.3 && Math.abs(px - c.x) < 0.05 && Math.abs(pz - c.z) < 0.05); expect(wall).toBeUndefined(); } }
      }
      expect(hops).toBeGreaterThan(10);
    }
  });
  it('the track between the two hedges is open to everybody', () => {
    for (const yard of [1, 2] as const) { const map = getMap(yard); for (const cls of NAV_CLASSES) { const nav = getNav(map, cls), s = map.farmerStart, p = nav.path(s.x, s.z, 9, -25.4); expect(p, cls).not.toBeNull(); expect(Math.hypot(p!.at(-1)!.x - 9, p!.at(-1)!.z + 25.4), cls).toBeLessThan(0.01); } }
  });
  it('every chicken hole leads somewhere', () => {
    for (const yard of YARDS) {
      const map = getMap(yard), { x0, x1, z0, z1 } = map.bounds;
      for (const g of map.objects.filter((o) => o.kind === 'fenceGap' && o.x > x0 - 0.3 && o.x < x1 + 0.3 && o.z > z0 - 0.3 && o.z < z1 + 0.3)) { const edge = Math.min(Math.abs(g.x - x0), Math.abs(g.x - x1), Math.abs(g.z - z0), Math.abs(g.z - z1)); expect(edge, `${yard}: ${g.x},${g.z}`).toBeGreaterThan(0.5); }
    }
  });
});

describe('the room', () => {
  class Guest implements Link { msgs: ServerMsg[] = []; p!: Player; send(m: ServerMsg): void { this.msgs.push(structuredClone(m)); } snap(): void {} last<K extends ServerMsg['t']>(t: K): Extract<ServerMsg, { t: K }> { return this.msgs.filter((m) => m.t === t).at(-1) as never; } }
  let r: Room;
  const sit = (name: string): Guest => { const g = new Guest(), p = r.join(name, g); if (typeof p === 'string') throw new Error(p); g.p = p; return g; };
  const run = (n: number): void => { for (let i = 0; i < n; i++) r.tick(); };
  const hunt = (gs: Guest[]): { f: Guest; hs: Guest[] } => { r.start(); for (const g of gs) r.handle(g.p, { t: 'loaded' }); run(2); for (const g of gs) r.handle(g.p, { t: 'pick', sp: GOAT }); run(PREP_TICKS + 2); return { f: gs.find((g) => r.role(g.p) === 'farmer')!, hs: gs.filter((g) => r.role(g.p) === 'hider') }; };
  beforeEach(() => { r = new Room('TEST', 5); });

  it('the farmer cannot tell when a hider drops or returns, not even from the silence', () => {
    const gs = ['A', 'B', 'C'].map(sit), { f, hs } = hunt(gs), h = hs.find((q) => r.host === q.p) ?? hs[0], n = f.msgs.length;
    r.detach(h.p, h); expect(f.msgs.length).toBe(n); expect(hs.find((q) => q !== h)!.last('toast').key).toBe('dropped'); r.resume(h.p.token, h); expect(f.msgs.length).toBe(n);
    // Somebody who really left is public knowledge.
    r.leave(h.p); expect(f.last('players').list).toHaveLength(2);
  });
  it('after the round the farmer gets the true list again', () => { const gs = ['A', 'B', 'C'].map(sit), { f, hs } = hunt(gs); r.detach(hs[0].p, hs[0]); const w = r.world as unknown as { capture(a: unknown, t: number): void }; for (const h of hs) { const a = r.world.actors.get(h.p.id)!; w.capture(a, r.world.tick); r.world.onCaught(a); } expect(r.phase).toBe('results'); expect(f.last('players').list.some((p) => !p.connected)).toBe(true); });
  it('a duel gives both friends the camera once', () => {
    for (let k = 0; k < 5; k++) { r = new Room('TEST', 50 + k, null, undefined, { npcs: 10 }); const gs = ['A', 'B'].map(sit), a = hunt(gs).f; run(sizeRule(2).huntTicks + 1); expect(r.phase).toBe('results'); run(T(8) + 2); const b = hunt(gs).f; expect(b).not.toBe(a); }
  });
});

describe('the practice farmer', () => {
  it('forgets where you are once you are out of sight', () => {
    // A duck in plain view, then hidden: the bot may walk to the last place it saw, and no further.
    const map = getMap(1), bot = new BotFarmer(3, 'spray'), me = { t: 'me', jamUntil: 0, shotAt: 0, grainAt: 0, card: null, cardUsed: true } as unknown as MeMsg;
    const stack = map.objects.find((o) => o.kind.startsWith('haystack')) ?? map.objects.find((o) => /hay|bale/i.test(o.kind))!;
    const snap = (tick: number, x: number, z: number): Snapshot => ({ tick, ack: 0, selfAnimal: null, selfFarmer: { x: stack.x, z: stack.z + 5, vx: 0, vz: 0, yaw: Math.PI, pitch: 0, aim: false }, farmer: null, animals: [{ id: 7, sp: DUCK, coat: 0, size: 1, x, y: 0, z, yaw: 0, speed: 0, act: Act.None, actT: 0, call: 0, mud: false, swim: false }] }) as unknown as Snapshot;
    let t = 1; for (; t < 200; t++) bot.think(map, -1, snap(t, stack.x + 2.5, stack.z + 2), [], me);
    const yaws = new Set<string>(); for (let i = 0; i < 200; i++, t++) { const hid = i % 2 ? -0.8 : 0.8; yaws.add(bot.think(map, -1, snap(t, stack.x + hid, stack.z - 2.6), [], me).msg.b & B.shoot ? 'shot' : ''); }
    expect(yaws.has('shot')).toBe(false);
  });
});

describe('the clock', () => {
  const s = (tick: number): Snapshot => ({ tick, ack: 0, selfAnimal: null, selfFarmer: null, farmer: null, animals: [] }) as unknown as Snapshot;
  it('a practice yard that stood still in a hidden tab carries on where it was', () => {
    const tl = new Timeline(); let now = 1000, tick = 0; for (let i = 0; i < 100; i++, now += 50) { tl.push(s(++tick), now); tl.advance(now); }
    now += 60_000; tl.push(s(++tick), now); tl.advance(now); expect(Math.abs(tl.server(now) - tick)).toBeLessThan(1); expect(Math.abs(tl.view - tick)).toBeLessThan(4);
  });
  it('a server that stalled is followed within a few seconds, a stalled line is not', () => {
    const tl = new Timeline(); let now = 1000, tick = 0; const frames = (ms: number): void => { for (let i = 0; i < ms; i += 10) { now += 10; tl.advance(now); } };
    for (let i = 0; i < 100; i++) { tl.push(s(++tick), now); frames(50); }
    // Line stalls for 800 ms, then everything arrives together: the clock never doubted itself.
    frames(800); tick += 16; for (let k = 15; k >= 0; k--) tl.push(s(tick - k), now); expect(Math.abs(tl.server(now) - tick)).toBeLessThan(1.5);
    for (let i = 0; i < 60; i++) { tl.push(s(++tick), now); frames(50); }
    frames(3000); for (let i = 0; i < 60; i++) { tl.push(s(++tick), now); frames(50); } expect(Math.abs(tl.server(now) - tick)).toBeLessThan(2);
  });
});

