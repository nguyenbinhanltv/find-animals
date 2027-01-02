import { beforeEach, describe, expect, it } from 'vitest';
import { sizeRule, T } from '../../src/shared/constants.ts';
import { BURNT, EASY_HAPS, EXPOSE, FIRST_HAP, foxPose, HAPS, onBar, BAR, QUIET, UFO_DROP, UFO_LIFT, UFO_OVER, ufoPose, type Hap, type HapKind } from '../../src/shared/happenings.ts';
import { dist } from '../../src/shared/math.ts';
import { B, type WorldEvent } from '../../src/shared/protocol.ts';
import { Act, CAT, CHICKEN, DUCK, GOAT, PIG, SHEEP } from '../../src/shared/species.ts';
import { getMap } from '../../src/shared/map.ts';
import { World } from '../../src/shared/world.ts';
import { Stage } from './kit.ts';

let s: Stage;
beforeEach(() => { s = new Stage(1, 3); });
const ups = (k: HapKind): Extract<WorldEvent, { e: 'upshot' }>[] => s.log.filter((e) => e.e === 'upshot' && e.k === k) as never;
/** The hunt is on, but nothing comes of its own accord. */
const begin = (): void => { s.w.startHunt(T(240), []); };

describe('what the day brings', () => {
  it('comes after about 40 seconds, leaves three quarters of a minute of peace after each, everything once before anything twice', () => {
    const w = new World(getMap(1), 5), seen: Hap[] = []; w.populate(20); w.startHunt(T(900), HAPS);
    for (let i = 0; i < T(890); i++) { w.step(); for (const e of w.drain()) if (e.ev.e === 'hap') seen.push(structuredClone(e.ev.h)); }
    expect(seen[0].t).toBeGreaterThanOrEqual(T(FIRST_HAP[0]) - 1); expect(seen[0].t).toBeLessThanOrEqual(T(FIRST_HAP[1]) + 1);
    for (let i = 1; i < seen.length; i++) { const gap = (seen[i].t - seen[i - 1].until) / T(1); expect(gap).toBeGreaterThanOrEqual(QUIET[0] - 0.1); expect(gap).toBeLessThan(QUIET[1] + 6.2); }
    const first = seen.slice(0, 8).map((h) => h.k); expect(new Set(first).size).toBe(first.length);
    // Nothing begins that would not get an end.
    expect(seen.at(-1)!.t).toBeLessThan(T(900 - 12));
  });
  it("three o'clock: whoever moves while the plate is exposed is a blur, whoever stands or lies is not", () => {
    begin(); const a = s.hider('a', GOAT, 0, 5), b = s.hider('b', PIG, 4, 5); s.w.show.play('three');
    s.tick(EXPOSE[1] + 2, () => { s.send('a', { b: B.move, m: 0 }); s.send('b', {}); });
    expect(ups('three')).toHaveLength(1); expect(ups('three')[0].ids).toContain(a.id); expect(ups('three')[0].ids).not.toContain(b.id);
  });
  it('the saucer takes the one under it, carries it off and sets it down able to walk', () => {
    begin(); const a = s.hider('a', SHEEP, 0, 5); const h = s.w.show.play('ufo')!; h.x = 0; h.z = 5; expect(dist(h.path[0], h.path[1], 0, 5)).toBeGreaterThan(1);
    s.tick(UFO_OVER + 2); expect(ups('ufo')[0].ids).toEqual([a.id]); expect(a.b.act).toBe(Act.Float);
    // Keys are no use up there.
    s.tick(UFO_LIFT - UFO_OVER, () => s.send('a', { b: B.move, m: 0 })); const p = ufoPose(h, s.w.tick); expect(dist(a.b.x, a.b.z, p.x, p.z)).toBeLessThan(0.6); expect(a.b.y).toBeGreaterThan(1.5);
    s.tick(UFO_DROP - UFO_LIFT + 40); expect(a.b.y).toBeLessThan(0.1); expect(dist(a.b.x, a.b.z, h.path[0], h.path[1])).toBeLessThan(1.5); expect(a.b.act).not.toBe(Act.Float);
    const x = a.b.x, z = a.b.z; s.tick(40, () => s.send('a', { b: B.move, m: 1 })); expect(dist(a.b.x, a.b.z, x, z)).toBeGreaterThan(0.8);
  });
  it('burnt rice makes everybody hungry, and a meal within the time keeps the stomach quiet', () => {
    begin(); const dish = s.w.map.food.find((f) => f.kind === 'trough')!, a = s.hider('a', GOAT, dish.x, dish.z), b = s.hider('b', GOAT, -20, 3); s.tick(5); s.log.length = 0;
    s.w.show.play('burnt'); s.tick(BURNT + 30, () => s.send('a', { b: B.act1 }));
    const growls = s.log.filter((e) => e.e === 'growl'); expect(growls.length).toBeGreaterThan(0);
    expect(growls.every((g) => g.e === 'growl' && dist(g.x, g.z, b.b.x, b.b.z) < 2)).toBe(true); void a;
  });
  it('the fox ruffles small ones that stay, and leaves the rest alone', () => {
    begin(); const c = s.hider('c', CHICKEN, 6, 4), g = s.hider('g', GOAT, 6, 6.2); let h: Hap | null = null;
    for (let i = 0; i < 20 && !h; i++) h = s.w.show.play('fox'); expect(h).not.toBeNull(); h!.path = [c.b.x - 10, c.b.z, c.b.x + 10, c.b.z]; h!.until = s.w.tick + T(6);
    expect(foxPose(h!, h!.t + T(1))!.x).toBeCloseTo(c.b.x - 10 + 5.4, 1);
    s.tick(T(4)); expect(ups('fox').map((e) => e.ids[0])).toEqual([c.id]); expect(ups('fox').some((e) => e.ids.includes(g.id))).toBe(false);
  });
  it('a roll call says how many stayed away, not who', () => {
    begin(); for (let i = 0; i < 4; i++) s.npc(DUCK, 3 + i, 4); const h = s.w.show.play('roll'); expect(h).not.toBeNull(); expect(h!.v).toBe(DUCK);
    s.tick(h!.until - h!.t + 2); expect(ups('roll')).toHaveLength(1); expect(ups('roll')[0]).toMatchObject({ ids: [], of: 4 });
  });
  it('the radio keeps time: four beats to the bar, the first bar is only for listening', () => {
    const h: Hap = { k: 'radio', t: 100, until: 100 + BAR * 7, x: 0, z: 0, v: 0, path: [] };
    expect(onBar(h, 100)).toBeLessThan(0); expect(onBar(h, 100 + BAR)).toBe(0); expect(onBar(h, 100 + BAR * 3 + 5)).toBe(5);
  });
  it('every event runs to its end in every yard without harm to anybody', () => {
    for (const yard of [0, 1, 2] as const) {
      const w = new World(getMap(yard), 11 + yard); w.populate(40); w.startHunt(T(400), []); const b = w.map.bounds;
      for (const k of HAPS) {
        const h = w.show.play(k); if (!h) continue;
        for (let i = 0; i <= h.until - h.t + 20; i++) { w.step(); w.drain(); }
        for (const a of w.animals) { expect(Number.isFinite(a.b.x + a.b.z + a.b.y + a.b.yaw), k).toBe(true); expect(a.b.act, k).not.toBe(Act.Float); expect(a.b.x > b.x0 - 1 && a.b.x < b.x1 + 1 && a.b.z > b.z0 - 1 && a.b.z < b.z1 + 1, k).toBe(true); }
      }
    }
  }, 120_000);
  it('real animals do what is asked, but not all of them', () => {
    const w = new World(getMap(1), 21); w.populate(70); w.startHunt(T(400), []); for (let i = 0; i < 100; i++) { w.step(); w.drain(); }
    let blurs = 0; w.show.play('three'); for (let i = 0; i < EXPOSE[1] + 3; i++) { w.step(); for (const e of w.drain()) if (e.ev.e === 'upshot') blurs = e.ev.n; }
    expect(blurs).toBeGreaterThan(0); expect(blurs).toBeLessThan(35);
  });
});

describe('pranks', () => {
  it('whoever fills a third of the bar chooses one of two, and it comes when something was due anyway', () => {
    const w = s.w; for (const p of ['a', 'b']) s.hider(p, GOAT, 0, 5); w.share = 1; w.startHunt(T(400), HAPS);
    const job = (p: string): void => { const j = { k: 'rope' as const, at: [] as number[], all: [0], done: true }; w.actors.get(p)!.jobs.push(j); };
    w.actors.get('a')!.jobs = [0, 1].map(() => ({ k: 'rope' as const, at: [1], all: [1], done: false })); w.actors.get('b')!.jobs = [{ k: 'rope' as const, at: [1], all: [1], done: false }]; void job;
    w.actors.get('a')!.jobs[0].done = true; (w as unknown as { earn(a: unknown): void }).earn(w.actors.get('a'));
    const o = w.actors.get('a')!.prank!; expect(o).not.toBeNull(); expect(o.a).not.toBe(o.b); expect(w.actors.get('b')!.prank).toBeNull(); expect(w.meFor('b', 'hider')?.prank ?? null).toBeNull();
    // Something out of turn would tell the Farmer that a job has just been finished.
    const haps = (): Hap[] => s.log.flatMap((e) => (e.e === 'hap' ? [e.h] : []));
    w.prank('a', 1); expect(w.actors.get('a')!.prank).toBeNull(); s.tick(T(FIRST_HAP[0] - 1)); expect(haps()).toHaveLength(0); s.tick(T(FIRST_HAP[1] - FIRST_HAP[0] + 2)); expect(haps().map((h) => h.k)).toEqual([o.b]);
    const end = haps()[0].until - w.tick; s.tick(end + T(QUIET[0] - 1)); expect(haps()).toHaveLength(1); s.tick(T(QUIET[1] - QUIET[0] + 8)); expect(haps()).toHaveLength(2);
  });
  it('says nothing about when it was ordered: the second event keeps its distance from the first', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const w = new World(getMap(1), seed), at: number[] = [], end: number[] = []; w.populate(12); w.startHunt(T(400), HAPS); let told = false;
      for (let i = 0; i < T(190); i++) { w.step(); for (const e of w.drain()) if (e.ev.e === 'hap') { at.push(w.tick); end.push(e.ev.h.until); } if (at.length === 1 && !told && w.tick > at[0] + T(1 + (seed % 20))) { told = true; const two = w.show.offer()!; w.show.wish(two[0], two[1]); } }
      expect(told).toBe(true); expect(at.length).toBeGreaterThanOrEqual(2); for (let i = 1; i < at.length; i++) { expect((at[i] - end[i - 1]) / T(1)).toBeGreaterThanOrEqual(QUIET[0] - 0.1); expect((at[i] - end[i - 1]) / T(1)).toBeLessThan(QUIET[1] + 6.2); }
    }
  });
  it('two at once late in the day: what is promised comes', () => {
    let two = 0; const late = (at: number, seed: number): void => {
      const w = new World(getMap(1), seed), came: HapKind[] = [], asked: HapKind[] = []; w.populate(12); w.startHunt(T(480), HAPS);
      for (let i = 0; i < T(480); i++) { w.step(); for (const e of w.drain()) if (e.ev.e === 'hap' && i > at) came.push(e.ev.h.k); if (i === at || i === at + 5) { const o = w.show.offer(); if (o) { asked.push(o[0]); w.show.wish(o[0], o[1]); } } }
      if (asked.length > 1) two++; for (const k of asked) expect(came, `${seed} at ${at / T(1)}`).toContain(k);
    };
    for (let seed = 1; seed <= 12; seed++) late(T(200 + seed * 12), seed); expect(two).toBeGreaterThan(0);
  });
  it('nothing comes twice in a row, whatever is chosen', () => {
    for (const kinds of [EASY_HAPS, HAPS]) for (let seed = 1; seed <= 12; seed++) { const w = new World(getMap(1), seed), came: HapKind[] = []; w.populate(12); w.startHunt(T(600), kinds); for (let i = 0; i < T(600); i++) { w.step(); for (const e of w.drain()) if (e.ev.e === 'hap') came.push(e.ev.h.k); if (i % T(80) === T(10)) { const o = w.show.offer(); if (o) w.show.wish(o[seed % 2], o[1 - (seed % 2)]); } } for (let i = 1; i < came.length; i++) expect(came[i], `${seed}: ${came}`).not.toBe(came[i - 1]); }
  }, 60_000);
  it('is not promised to anybody when there is no time left for it', () => {
    const w = new World(getMap(1), 9); w.populate(12); w.startHunt(T(480), HAPS); let last = 0, offered = 0;
    for (let i = 0; i < T(480); i++) { w.step(); w.drain(); if (i % 20) continue; const two = w.show.offer(); if (two) { offered = i; w.show.wish(two[1], two[0]); (w.show as unknown as { wished: HapKind[] }).wished.length = 0; } else if (!last) last = i; }
    expect(offered).toBeGreaterThan(T(300)); expect(last).toBeGreaterThan(T(300)); expect(offered).toBeLessThan(T(468));
  });
});

it('a busy day never asks for more work, nor for more than there is', () => { for (let n = 2; n <= 8; n++) { const r = sizeRule(n); expect(r.busy).toBeLessThanOrEqual(r.calm); expect(r.calm).toBeLessThanOrEqual(1); expect(r.busy).toBeGreaterThan(0.6); } });
void CAT;
