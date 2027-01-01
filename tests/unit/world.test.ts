import { beforeEach, describe, expect, it } from 'vitest';
import { EYE, FOCUS_TICKS, GRAIN_COOLDOWN, HUNGER_GROWL, HUNGER_WARN, JAM_TICKS, MORPH_COOLDOWN, MORPH_TICKS, SHOT_COOLDOWN, T } from '../../src/shared/constants.ts';
import { getMap, POND } from '../../src/shared/map.ts';
import { yawTo } from '../../src/shared/math.ts';
import { B, type CardId, type InputMsg, type WorldEvent } from '../../src/shared/protocol.ts';
import { Act, CHICKEN, DUCK, GOAT, PIG, SPEC, type Species } from '../../src/shared/species.ts';
import { World, type Actor, type Animal } from '../../src/shared/world.ts';

/** A tiny scripted stage: one farmer, hand-placed animals, no herd unless asked. */
class Stage {
  w = new World(getMap(false), 1); seq = new Map<string, number>(); log: WorldEvent[] = []; f: Actor; caught: string[] = [];
  constructor() { this.f = this.w.addActor('f', 'Farmer', 'farmer', false); this.w.onCaught = (a) => this.caught.push(a.pid); }
  hider(pid: string, sp: Species, x: number, z: number, yaw = 0): Animal { const a = this.w.addActor(pid, pid, 'hider', false), n = this.w.spawn(a, sp); Object.assign(n.b, { x, z, yaw }); n.size = 1; return n; }
  npc(sp: Species, x: number, z: number, yaw = 0): Animal { this.w.populate(0); const a = (this.w as any).add(sp, x, z, { think: () => ({ mx: 0, mz: 0, run: false, act1: false, act2: false, call: false, morph: -1 }), notice() {}, interrupt() {}, tail() {} }, null) as Animal; a.b.yaw = yaw; a.size = 1; return a; }
  send(pid: string, p: Partial<InputMsg>): void { const s = (this.seq.get(pid) ?? 0) + 1; this.seq.set(pid, s); this.w.input(pid, { t: 'i', s, b: 0, m: 0, y: 0, p: 0, v: this.w.tick, k: -1, ...p }); }
  tick(n = 1, each?: () => void): void { for (let i = 0; i < n; i++) { each?.(); this.w.step(); this.log.push(...this.w.drain().map((e) => e.ev)); } }
  place(x: number, z: number): void { Object.assign(this.w.farmer!.b, { x, z, vx: 0, vz: 0 }); }
  aimAt(a: Animal, extra = 0): void { const f = this.w.farmer!.b, h = SPEC[a.b.sp].hit[1], d = Math.hypot(a.b.x - f.x, a.b.z - f.z); this.send('f', { b: B.aim | extra, y: yawTo(f.x, f.z, a.b.x, a.b.z), p: Math.atan2(a.b.y + h[1] - EYE, d), v: this.w.tick + 1 }); }
  shoot(a: Animal): void { this.tick(FOCUS_TICKS + 1, () => this.aimAt(a)); this.tick(1, () => this.aimAt(a, B.shoot)); }
  shots(): Extract<WorldEvent, { e: 'shot' }>[] { return this.log.filter((e) => e.e === 'shot') as never; }
}
let s: Stage;
beforeEach(() => { s = new Stage(); });

describe('photographs', () => {
  beforeEach(() => s.place(0, 0));
  it('captures the hider under the reticle and nobody in the background', () => {
    const a = s.hider('a', PIG, 0, 4), b = s.hider('b', PIG, 0.1, 7);
    s.w.startHunt(); s.shoot(a);
    expect(s.shots()).toHaveLength(1); expect(s.shots()[0]).toMatchObject({ ok: true, id: a.id, name: 'a', left: 1 });
    expect(s.caught).toEqual(['a']); expect(b.caughtAt).toBe(-1);
    expect(s.w.farmer!.shotAt - s.w.tick).toBe(SHOT_COOLDOWN);
  });
  it('needs a full 0.45 s of focus', () => {
    const a = s.hider('a', PIG, 0, 4); s.w.startHunt();
    s.tick(FOCUS_TICKS - 1, () => s.aimAt(a, B.shoot)); expect(s.shots()).toHaveLength(0);
    s.tick(1, () => s.aimAt(a, B.shoot)); expect(s.shots()).toHaveLength(1);
  });
  it('resets focus when sight is lost', () => {
    const a = s.hider('a', PIG, 0, 4); s.w.startHunt();
    s.tick(FOCUS_TICKS - 2, () => s.aimAt(a)); s.tick(1, () => s.send('f', { b: B.aim, y: 2 })); s.tick(3, () => s.aimAt(a, B.shoot));
    expect(s.shots()).toHaveLength(0);
  });
  it('does not shoot through walls, other animals, or past ten metres', () => {
    const hay = s.w.map.objects.find((o) => o.kind === 'haystack')!;
    s.place(hay.x, hay.z + 3.2); const a = s.hider('a', PIG, hay.x, hay.z - 3); s.w.startHunt(); s.shoot(a); expect(s.shots()).toHaveLength(0);
    const far = s.hider('far', PIG, 0, 1); s.place(0, 12); s.shoot(far); expect(s.shots()).toHaveLength(0);
    s.place(0, 7); const shield = s.npc(PIG, 0, 2.1, Math.PI / 2); s.shoot(far); expect(s.shots()).toHaveLength(1); expect(s.shots()[0]).toMatchObject({ ok: false, id: shield.id });
    expect(far.caughtAt).toBe(-1);
  });
  it('jams on a wrong shot and eats a frame; a good one costs neither', () => {
    const n = s.npc(GOAT, 0, 4), h = s.hider('a', PIG, 3, 4); s.w.startHunt(); s.shoot(n);
    const f = s.w.farmer!; expect(f.jamUntil - s.w.tick).toBe(JAM_TICKS); expect(n.b.act).toBe(Act.Stare);
    s.shoot(h); expect(s.shots()).toHaveLength(1); f.film = 4;
    f.jamUntil = f.shotAt = s.w.tick; s.shoot(n); expect(f.jamUntil - s.w.tick).toBe(JAM_TICKS); expect(f.film).toBe(3);
    f.jamUntil = f.shotAt = s.w.tick; s.shoot(h); expect(h.caughtAt).toBeGreaterThan(0); expect(f.film).toBe(3); expect(f.misses).toBe(2);
  });
  it('can photograph an animal halfway through changing', () => {
    const a = s.hider('a', PIG, 0, 4); s.w.startHunt();
    s.tick(3, () => { s.aimAt(a); }); s.send('a', { k: GOAT }); s.tick(5, () => { s.aimAt(a); }); expect(a.b.act).toBe(Act.Morph);
    s.tick(2, () => s.aimAt(a, B.shoot)); expect(s.caught).toEqual(['a']);
  });
  it('judges what the farmer saw a moment ago, but never further back than 0.4 s', () => {
    const a = s.hider('a', GOAT, 0, 5); s.w.startHunt(); const seen = () => { const f = s.w.farmer!.b; return { b: B.aim, y: yawTo(f.x, f.z, 0, 5), p: -0.2 }; };
    s.tick(10, () => s.send('f', { ...seen(), v: s.w.tick + 1 }));
    // The goat is teleported; a client lagging three ticks still sees it in place.
    Object.assign(a.b, { x: 6 }); const at = s.w.tick; s.tick(1, () => s.send('f', { ...seen(), b: B.aim | B.shoot, v: at - 2 })); expect(s.shots()).toHaveLength(1);
    const t = new Stage(); t.place(0, 0); const b = t.hider('b', GOAT, 0, 5); t.w.startHunt(); t.tick(10, () => t.send('f', { b: B.aim, y: 0, p: -0.2, v: t.w.tick + 1 }));
    Object.assign(b.b, { x: 6 }); t.tick(12); t.tick(1, () => t.send('f', { b: B.aim | B.shoot, y: 0, p: -0.2, v: 1 })); expect(t.shots()).toHaveLength(0);
  });
  it('keeps other hiders in a wrong picture for the end, and prefers that picture', () => {
    const n = s.npc(PIG, 0, 3, Math.PI / 2); s.hider('a', GOAT, 1.5, 7); s.hider('b', GOAT, -1.6, 7.5); s.hider('hidden', PIG, 0, -5);
    s.w.startHunt(); s.shoot(n); const p = s.w.finalPhoto()!;
    expect(p.kind).toBe('wrong'); expect(p.labels.map((l) => l.name).sort()).toEqual(['a', 'b']); expect(p.animals.length).toBe(4);
  });
  it('falls back to the last capture, then to a survivor portrait', () => {
    const a = s.hider('a', PIG, 0, 4); s.hider('b', GOAT, 5, -1); s.w.startHunt(); s.tick(3); expect(s.w.finalPhoto()!.kind).toBe('survivor');
    s.shoot(a); expect(s.w.finalPhoto()).toMatchObject({ kind: 'caught', labels: [{ name: 'a' }] });
  });
});

describe('changing species', () => {
  it('takes 0.8 s on the spot, cools down for 12 s, keeps hunger', () => {
    const a = s.hider('a', PIG, 0, 2); s.w.startHunt(); s.tick(100); const ate = a.ate;
    s.send('a', { k: GOAT, b: B.move, m: 1 }); s.tick(); expect(a.b.act).toBe(Act.Morph); const { x, z } = a.b;
    s.tick(MORPH_TICKS, () => s.send('a', { b: B.move, m: 1 })); expect(a.b.sp).toBe(GOAT); expect(Math.hypot(a.b.x - x, a.b.z - z)).toBeLessThan(0.1);
    expect(a.ate).toBe(ate); expect(a.b.morphCd).toBeGreaterThan(MORPH_COOLDOWN - MORPH_TICKS - 3);
    s.tick(20); s.send('a', { k: PIG }); s.tick(2); expect(a.b.act).not.toBe(Act.Morph);
    expect(s.log.filter((e) => e.e === 'morph')).toHaveLength(1);
  });
  it('refuses bad terrain for free: pond, and bodies that do not fit', () => {
    const d = s.hider('d', DUCK, POND.x, POND.z); s.w.startHunt(); s.tick(2); s.send('d', { k: PIG }); s.tick(2);
    expect(d.b.sp).toBe(DUCK); expect(d.b.act).not.toBe(Act.Morph); expect(d.b.morphCd).toBe(0);
    const g = s.w.map.objects.find((o) => o.kind === 'fenceGap' && Math.abs(o.x) < 13 && Math.abs(o.z) < 15)!, c = s.hider('c', CHICKEN, g.x, g.z);
    s.tick(2); s.send('c', { k: GOAT }); s.tick(2); expect(c.b.sp).toBe(CHICKEN); expect(c.b.act).not.toBe(Act.Morph); expect(c.b.morphCd).toBe(0);
  });
});

describe('lying down', () => {
  it('a quick tap of 1, 2 or the wheel still counts while resting', () => {
    const a = s.hider('a', PIG, 0, 2), b = s.hider('b', GOAT, -4, 2); s.w.startHunt(); s.tick(T(8) + 3); expect(a.b.act).toBe(Act.Rest); expect(b.b.act).toBe(Act.Rest);
    s.send('a', { b: B.act2 }); s.send('b', { k: PIG }); s.tick(); s.send('a', {}); s.send('b', {}); expect(b.b.act).toBe(Act.Morph);
    s.tick(8); expect(a.b.act).toBe(Act.Act2); expect(a.b.then).toBe(0);
  });
});

describe('hunger', () => {
  it('warns at 35 s, growls at 40 s and every 10 s, and is private until it growls', () => {
    s.hider('a', GOAT, 0, 2); s.w.startHunt(); s.tick(HUNGER_WARN + 1); expect(s.w.meFor('a', 'hider').hunger).toBe(1); expect(s.log.some((e) => e.e === 'growl')).toBe(false);
    s.tick(HUNGER_GROWL - HUNGER_WARN); expect(s.log.filter((e) => e.e === 'growl')).toHaveLength(1); s.tick(T(20)); expect(s.log.filter((e) => e.e === 'growl')).toHaveLength(3);
  });
  it('resets only by finishing the right action at a different spot', () => {
    const [p, q] = s.w.map.food.filter((f) => f.kind === 'grass'), a = s.hider('a', GOAT, p.x, p.z); s.w.startHunt(); s.tick(100);
    const bite = (bit: number): void => { s.tick(2, () => s.send('a', { b: bit })); s.tick(60, () => s.send('a', {})); };
    bite(B.act2); expect(a.spot).toBe(0);
    bite(B.act1); expect(a.spot).toBe(p.id); const first = a.ate; bite(B.act1); expect(a.ate).toBe(first); expect(s.w.meFor('a', 'hider').food).toBe(2);
    Object.assign(a.b, { x: q.x, z: q.z }); bite(B.act1); expect(a.ate).toBeGreaterThan(first); expect(a.spot).toBe(q.id);
  });
  it('ducks eat with 2, and every cart spill is its own spot', () => {
    const a = s.hider('a', DUCK, 0, 2); s.w.startHunt(); s.tick(T(8) + T(13) + 5); const spills = s.w.piles; expect(spills.length).toBe(3);
    for (const p of [spills[0], spills[1]]) { Object.assign(a.b, { x: p.x + 0.4, z: p.z }); s.tick(2, () => s.send('a', { b: B.act2 })); s.tick(50, () => s.send('a', {})); expect(a.spot).toBe(p.food.id); }
  });
});

describe('cards', () => {
  const give = (a: Actor, c: CardId): void => { a.card = c; a.cardUsed = false; };
  it('works once, only during the hunt, and survives a species change', () => {
    const a = s.hider('a', PIG, 0, 2), p = a.owner!; give(p, 'hayfever'); expect(s.w.useCard('a')).toBe(false); s.w.startHunt(); s.tick();
    expect(s.w.useCard('a')).toBe(true); expect(s.w.useCard('a')).toBe(false); s.send('a', { k: GOAT }); s.tick(20); expect(p.cardUsed).toBe(true); expect(s.w.clouds.length).toBe(1); s.tick(T(2)); expect(s.w.clouds.length).toBe(0);
  });
  it('dust breaks focus on whoever is inside', () => { s.place(0, 0); const a = s.hider('a', PIG, 0, 6); give(a.owner!, 'hayfever'); s.w.startHunt(); s.tick(6, () => s.aimAt(a)); s.w.useCard('a'); s.tick(6, () => s.aimAt(a, B.shoot)); expect(s.shots()).toHaveLength(0); expect(s.w.farmer!.focusT).toBe(0); });
  it('invalid use is free', () => {
    const a = s.hider('a', PIG, 0, 2), p = a.owner!; s.w.startHunt(); s.tick();
    give(p, 'echo'); expect(s.w.useCard('a', 0, 15)).toBe(false); expect(s.w.useCard('a', NaN, 1)).toBe(false); expect(p.cardUsed).toBe(false); expect(s.w.useCard('a', 4, 4)).toBe(true);
    give(p, 'entourage'); expect(s.w.useCard('a')).toBe(false); expect(p.cardUsed).toBe(false); s.npc(PIG, 3, 2); expect(s.w.useCard('a')).toBe(true);
    give(s.f, 'quickfix'); expect(s.w.useCard('f')).toBe(false); s.w.farmer!.jamUntil = s.w.tick + 50; expect(s.w.useCard('f')).toBe(true); expect(s.w.farmer!.jamUntil).toBe(s.w.tick);
  });
  it('an echo is indistinguishable from the real sound on the wire', () => {
    const a = s.hider('a', PIG, 0, 2); give(a.owner!, 'echo'); s.w.startHunt(); s.tick(); s.w.useCard('a', 4, 4); s.send('a', { k: GOAT }); s.tick(2);
    const m = s.log.filter((e) => e.e === 'morph'); expect(m).toHaveLength(2); expect(Object.keys(m[0]).sort()).toEqual(Object.keys(m[1]).sort());
  });
});

describe('fairness', () => {
  it('snapshots carry no trace of ownership', () => {
    s.hider('a', PIG, 0, 2); s.npc(PIG, 2, 2); s.w.startHunt(); s.tick();
    const list = s.w.snapshotFor('f', false).animals; expect(Object.keys(list[0]).sort()).toEqual(Object.keys(list[1]).sort()); expect(JSON.stringify(list)).not.toMatch(/owner|mind|human|pid|name/);
    expect(s.w.snapshotFor('f', true)).toMatchObject({ animals: [], farmer: null, selfFarmer: null });
  });
  it('a human input and the same NPC input move identically', () => {
    const h = s.hider('a', PIG, -3, 1.5), n = s.npc(PIG, 2.5, 1.5); n.mind = { think: () => ({ mx: Math.sin(0.3), mz: Math.cos(0.3), run: true, act1: false, act2: false, call: false, morph: -1 }), notice() {} } as never;
    s.w.startHunt(); for (let i = 0; i < 12; i++) { s.tick(1, () => s.send('a', { b: B.move | B.run, m: 0.3 })); expect(h.b.speed).toBeCloseTo(n.b.speed, 9); expect(h.b.x + 3).toBeCloseTo(n.b.x - 2.5, 9); }
  });
  it('keeps moving smoothly when packets go missing', () => {
    const h = s.hider('a', GOAT, 0, 8, Math.PI); s.w.startHunt(); s.tick(30, () => s.send('a', { b: B.move, m: Math.PI })); const v = h.b.speed; s.tick(4); expect(h.b.speed).toBeCloseTo(v, 5);
  });
  it('but a hidden tab does not walk forever', () => { const h = s.hider('a', GOAT, 0, 8, Math.PI); s.w.startHunt(); s.tick(10, () => s.send('a', { b: B.move, m: Math.PI })); s.tick(T(1) + 25); expect(h.b.speed).toBe(0); });
  it('grain has range and cooldown', () => { s.place(0, 0); s.w.startHunt(); s.tick(); expect(s.w.grain('f', 0, 30)).toBe(true); expect(s.w.piles[0].z).toBeLessThanOrEqual(8.01); expect(s.w.grain('f', 0, 3)).toBe(false); s.tick(GRAIN_COOLDOWN); expect(s.w.grain('f', 0, 3)).toBe(true); });
});
