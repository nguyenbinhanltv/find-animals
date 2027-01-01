// The Farmer's equipment: none of it takes a photograph by itself, and all of it can be put out of order.
import { beforeEach, describe, expect, it } from 'vitest';
import { handle, type StepEnv } from '../../src/shared/body.ts';
import { FOCUS_TICKS, T, TRAP_EVERY, TRAP_FIRST, TRAP_RANGE } from '../../src/shared/constants.ts';
import { dist } from '../../src/shared/math.ts';
import { B, type InputMsg } from '../../src/shared/protocol.ts';
import { ALL_SPECIES, CHICKEN, FARMER, PIG, SPECIES_KEYS } from '../../src/shared/species.ts';
import { Stage } from './kit.ts';

let s: Stage;
beforeEach(() => { s = new Stage(2); });
const hand = (): ReturnType<typeof handle> => handle(s.w.farmer!.b, (s.w as unknown as { env: StepEnv }).env);
/** One press of R; holding it does nothing more. */
const press = (p: Partial<InputMsg> = {}): void => { s.send('f', { b: B.use, ...p }); s.tick(); s.send('f', { ...p }); s.tick(); };
const mount = (): void => { const b = s.w.props.bike; s.place(b.x + 0.5, b.z); s.tick(); expect(hand()).toBe('bike'); press(); expect(s.w.farmer!.b.ride).toBe(true); };

describe('the bicycle', () => {
  it('is fast, and stays where it was left', () => {
    s.w.startHunt(); mount(); const f = s.w.farmer!.b; s.place(0, -24); Object.assign(f, { x: -20, z: -25 }); let top = 0; s.tick(60, () => { s.send('f', { b: B.move | B.run, m: Math.PI / 2, y: Math.PI / 2 }); top = Math.max(top, Math.hypot(f.vx, f.vz)); }); expect(top).toBeGreaterThan(FARMER.run * 1.4); expect(top).toBeLessThanOrEqual(FARMER.ride + 1e-6);
    s.tick(20, () => s.send('f', {})); expect(hand()).toBe('off'); press(); expect(f.ride).toBe(false); expect(s.traces('bike')).toHaveLength(1); expect(dist(s.w.props.bike.x, s.w.props.bike.z, f.x, f.z)).toBeLessThan(0.3); expect(hand()).toBe('bike');
  });
  it('one press is one press', () => { s.w.startHunt(); mount(); press(); expect(s.w.farmer!.b.ride).toBe(false); s.tick(30, () => s.send('f', { b: B.use })); expect(s.w.farmer!.b.ride).toBe(true); });
  it('there is no photo from the saddle, and no handful of grain', () => {
    s.w.startHunt(); mount(); s.place(0, 0); const a = s.hider('a', PIG, 0, 4); s.tick(FOCUS_TICKS * 2, () => s.aimAt(a, B.shoot)); expect(s.w.farmer!.b.aim).toBe(false); expect(s.w.farmer!.focusT).toBe(0); expect(s.shots()).toHaveLength(0); expect(s.w.grain('f', 0, 3)).toBe(false);
    press(); s.shoot(a); expect(s.caught).toEqual(['a']);
  });
});

describe('the watchtower', () => {
  const climb = (): void => { const t = s.w.map.tower; s.place(t.x + Math.sin(t.yaw) * 1.5, t.z + Math.cos(t.yaw) * 1.5); s.tick(); expect(hand()).toBe('up'); press(); s.tick(T(FARMER.deck / FARMER.climb) + 2, () => s.send('f', { b: B.move, m: 1 })); expect(s.w.farmer!.b.up).toBe(FARMER.deck); };
  it('goes up and down again, and nobody walks off it', () => {
    s.w.startHunt(); climb(); const f = s.w.farmer!.b, { x, z } = f; expect(dist(x, z, s.w.map.tower.x, s.w.map.tower.z)).toBeLessThan(0.1); s.tick(40, () => s.send('f', { b: B.move | B.run, m: 2 })); expect([f.x, f.z]).toEqual([x, z]); expect(hand()).toBe('down'); press(); s.tick(T(FARMER.deck / FARMER.climb) + 3); expect(f.up).toBe(0); expect(f.climb).toBe(0); s.tick(20, () => s.send('f', { b: B.move, m: Math.PI })); expect(dist(f.x, f.z, x, z)).toBeGreaterThan(1.5);
  });
  it('sees everything and proves nothing', () => {
    s.w.startHunt(); climb(); const t = s.w.map.tower, a = s.hider('a', PIG, t.x, t.z + 3); s.tick(FOCUS_TICKS * 2, () => s.aimAt(a, B.shoot)); expect(s.w.farmer!.focusId).toBe(0); expect(s.shots()).toHaveLength(0); expect(s.w.grain('f', t.x, t.z + 4)).toBe(false); expect(s.w.snapshotFor('a', false).farmer!.up).toBe(FARMER.deck);
  });
  it('is out of the way of whoever walks below', () => { s.w.startHunt(); climb(); s.tick(); expect((s.w as unknown as { near: { id: number }[] }).near.some((n) => n.id === 0)).toBe(false); });
});

describe('trap cameras', () => {
  /** Runs until a camera fires and says what it saw. */
  const wait = (i: number, n = TRAP_EVERY + TRAP_FIRST + 5): ReturnType<Stage['w']['trapShots']['at']> => { for (let k = 0; k < n; k++) { s.w.trapShots.length = 0; s.tick(); const q = s.w.trapShots.find((x) => x.i === i); if (q) return q; } return undefined; };
  it('fire on time, one after the other, and everybody nearby sees the flash', () => {
    s.w.startHunt(); const at: [number, number][] = []; s.tick(TRAP_FIRST + TRAP_EVERY * 2 + 1, () => { for (const q of s.w.trapShots) at.push([q.i, s.w.tick - s.w.epoch]); s.w.trapShots.length = 0; }); expect(at).toEqual([[0, TRAP_FIRST], [1, TRAP_FIRST + TRAP_EVERY / 2], [0, TRAP_FIRST + TRAP_EVERY], [1, TRAP_FIRST + TRAP_EVERY * 1.5], [0, TRAP_FIRST + TRAP_EVERY * 2]]); expect(s.log.filter((e) => e.e === 'flash')).toHaveLength(5);
  });
  it('see what stands before them and nothing else, and name nobody', () => {
    const c = s.w.map.traps[0], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), a = s.hider('a', PIG, c.x + fx * 5, c.z + fz * 5), n = s.npc(PIG, c.x + fx * 7 + fz * 1.5, c.z + fz * 7 - fx * 1.5), behind = s.npc(PIG, c.x - fx * 4, c.z - fz * 4), far = s.npc(PIG, c.x + fx * (TRAP_RANGE + 3), c.z + fz * (TRAP_RANGE + 3)); s.w.startHunt(); const p = wait(0)!.photo!;
    const ids = p.animals.map((q) => q.id); expect(ids).toContain(a.id); expect(ids).toContain(n.id); expect(ids).not.toContain(behind.id); expect(ids).not.toContain(far.id); expect(p).toMatchObject({ kind: 'trap', labels: [], subject: 0 }); expect(Object.keys(p.animals[0]).sort()).toEqual(Object.keys(p.animals[1]).sort()); expect(s.w.photos).toHaveLength(0); expect(a.caughtAt).toBe(-1);
  });
  it('look at the sky once somebody has turned them, until the Farmer puts them right', () => {
    const c = s.w.map.traps[0], a = s.hider('a', CHICKEN, 0, 0), id = s.spots('trap').find((q) => q.x === c.x)!.id; s.w.startHunt(); s.stand(a, c, 0.6); s.tick(3); s.place(c.x - 1, c.z); expect(hand()).not.toBe('fix'); expect(s.work('a', () => s.w.props.askew[0])).toBeGreaterThan(0); expect(s.traces('trap').at(-1)).toMatchObject({ id: 0, n: 1 }); expect(id).toBeGreaterThan(0);
    expect(wait(0)).toMatchObject({ i: 0, photo: null }); expect(wait(1)!.photo).not.toBeNull(); s.place(c.x - 1, c.z); s.tick(); expect(hand()).toBe('fix'); press(); expect(s.w.props.askew).toEqual([false, false]); expect(s.traces('trap').at(-1)).toMatchObject({ id: 0, n: 0 }); expect(wait(0)!.photo).not.toBeNull();
  });
  it('can be turned by every species', () => { for (const sp of ALL_SPECIES) { s = new Stage(1); const c = s.w.map.traps[1], a = s.hider('a', sp, 0, 0); s.w.startHunt(); s.stand(a, c, 0.9); s.tick(3); expect(s.work('a', () => s.w.props.askew[1], 60), SPECIES_KEYS[sp]).toBeGreaterThan(0); } });
});
