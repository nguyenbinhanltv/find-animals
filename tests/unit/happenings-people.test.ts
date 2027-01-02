// The day and the people in it: whoever does what is asked has nothing to fear from the rules, and nothing that somebody
// happens to be in the middle of brings either of them to a halt.
import { describe, expect, it } from 'vitest';
import { BotFarmer } from '../../src/shared/bots.ts';
import { fits, NO_SOLIDS } from '../../src/shared/collide.ts';
import { HUNGER_GROWL, MORPH_TICKS, T } from '../../src/shared/constants.ts';
import { BAR, BURNT, DRY, EASY_HAPS, EXPOSE, FIRST_HAP, HAPS, SPRAY, STROKES, UFO_LIFT, UFO_OVER, WET, type Hap, type HapKind } from '../../src/shared/happenings.ts';
import { clearLine } from '../../src/shared/collide.ts';
import { getMap } from '../../src/shared/map.ts';
import { dist, yawTo } from '../../src/shared/math.ts';
import { B, type InputMsg, type WorldEvent } from '../../src/shared/protocol.ts';
import { Act, ALL_SPECIES, BUFFALO, BURROW_TICKS, CAT, CHICKEN, DUCK, FARMER, GOAT, GOOSE, PIG, RABBIT, SHEEP, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { World, type Animal } from '../../src/shared/world.ts';
import { Guest, NAMES, settle, Stage, Table } from './kit.ts';

type Keys = Partial<InputMsg>;
type Up = Extract<WorldEvent, { e: 'upshot' }>;
const stage = (yard: 0 | 1 | 2 = 1, seed = 3): Stage => { const s = new Stage(yard, seed); s.w.startHunt(T(400), []); return s; };
const ups = (s: Stage, k: HapKind): Up[] => s.log.filter((e) => e.e === 'upshot' && e.k === k) as never;
/** The real animals, without whom some things do not happen. */
const extras = (s: Stage, sp: Species, n: number, x: number, z: number): void => { for (let i = 0; i < n; i++) s.npc(sp, x + (i % 3) * 1.1, z + Math.floor(i / 3) * 1.1); };
/** Sets it off, and keeps at it until it does happen. */
const begin = (w: World, k: HapKind): Hap => { for (let i = 0; i < 30; i++) { const h = w.show.play(k); if (h) return h; } throw new Error(`no ${k}`); };

describe('whoever does what is asked', () => {
  it('roll call: is counted as there after running over, and as missing after staying away', () => {
    for (const goes of [true, false]) {
      const s = stage(); extras(s, DUCK, 4, 8, 5); const a = s.hider('a', DUCK, -2, 2), h = begin(s.w, 'roll'), end = h.until; expect(h.v).toBe(DUCK);
      if (goes) expect(s.walk('a', { x: h.x, z: h.z }, 2.5)).toBe(true); expect(s.w.tick).toBeLessThan(end); s.tick(end - s.w.tick + 1, () => s.send('a', {})); expect(ups(s, 'roll')).toEqual([{ e: 'upshot', k: 'roll', ids: [], n: goes ? 0 : 1, of: 5 }]); void a;
    }
  });
  it('roll call: nobody is called to a place that is out of reach', () => {
    for (const yard of [0, 1, 2] as const) for (let seed = 1; seed <= 4; seed++) {
      const w = new World(getMap(yard), seed); w.populate([50, 80, 100][yard]); w.startHunt(T(400), []); const h = w.show.play('roll')!; let far = 0, all = 0;
      // A run in a straight line to the edge of the crowd, after three seconds of thinking, with a third on top for the detours.
      for (const a of w.animals) if (a.b.sp === h.v) { all++; if (((dist(a.b.x, a.b.z, h.x, h.z) - 6) * 1.33) / SPEC[a.b.sp].run > (h.until - h.t) / T(1) - 3) far++; }
      expect(far / all, `yard ${yard}, ${SPECIES_KEYS[h.v]}`).toBeLessThanOrEqual(0.2);
    }
  });
  it("three o'clock: is sharp after letting go of everything at the third stroke, at a walk, at a run and at work", () => {
    for (const sp of ALL_SPECIES) for (const b of [B.move, B.move | B.run, B.use]) {
      const s = stage(2), a = s.hider('a', sp, 0, 5), t0 = s.w.tick; if (b === B.use) { const nest = s.spots('nest')[1]; s.stand(a, nest, 0.3); } begin(s.w, 'three');
      s.tick(EXPOSE[1] + 2, () => s.send('a', s.w.tick - t0 < STROKES[2] ? { b, m: s.w.tick / 20 } : {})); expect(ups(s, 'three')[0].ids, `${SPECIES_KEYS[sp]} ${b}`).toEqual([]);
    }
  });
  // Regression: a buffalo takes 2.6 seconds over a mud bath, so that whoever had begun one before the third stroke and then
  // touched nothing was a blur all the same.
  it("three o'clock: may finish what it began before the third stroke, and may not begin anything after it", () => {
    for (const sp of ALL_SPECIES) for (const b of [B.act1, B.act2]) for (const at of [-20, -8, -1, 20]) {
      const s = stage(), a = s.hider('a', sp, 0, 5), t0 = s.w.tick; let busy = false; begin(s.w, 'three'); s.tick(EXPOSE[1] + 2, () => { s.send('a', s.w.tick - t0 === STROKES[2] + at ? { b } : {}); const t = s.w.tick - t0; if (t > EXPOSE[0] && t < EXPOSE[1] && (a.b.act === Act.Act1 || a.b.act === Act.Act2)) busy = true; });
      expect(ups(s, 'three')[0].ids, `${SPECIES_KEYS[sp]} ${b} ${at}`).toEqual(at > 0 && busy ? [a.id] : []);
    }
  });
  it("three o'clock: whoever keeps the key down is a blur", () => { for (const sp of [PIG, GOAT, SHEEP, BUFFALO] as const) { const s = stage(), a = s.hider('a', sp, 0, 5); begin(s.w, 'three'); s.tick(EXPOSE[1] + 2, () => s.send('a', { b: B.act1 })); expect(ups(s, 'three')[0].ids, SPECIES_KEYS[sp]).toEqual([a.id]); } });
  it("three o'clock: who walks on is a blur, whatever it is", () => { for (const sp of ALL_SPECIES) { const s = stage(), a = s.hider('a', sp, 0, 5); begin(s.w, 'three'); s.tick(EXPOSE[1] + 2, () => s.send('a', { b: B.move, m: s.w.tick / 30 })); expect(ups(s, 'three')[0].ids).toEqual([a.id]); } });
  it('burnt rice: no stomach growls that got something in time, and every other one does', () => {
    for (const sp of ALL_SPECIES) {
      const s = stage(1, 20 + sp), dish = s.w.map.food.find((f) => f.mask & (1 << sp) && f.kind !== 'water')!, eat = SPEC[sp].eat === 1 ? B.act1 : B.act2, a = s.hider('a', sp, dish.x + 0.9, dish.z), b = s.hider('b', sp, 0, -2);
      // Full to the brim a moment ago, and from this very dish. That was before.
      for (let i = 0; i < 90; i++) s.tick(1, () => s.send('a', { b: i < 3 ? eat : 0 })); const before = a.ate; begin(s.w, 'burnt'); s.log.length = 0; expect(s.w.meFor('a', 'hider').hunger).toBe(s.w.meFor('b', 'hider').hunger);
      s.tick(BURNT + T(3), () => s.send('a', { b: s.w.tick % 60 === 0 ? eat : 0 })); const loud = s.log.filter((e) => e.e === 'growl') as Extract<WorldEvent, { e: 'growl' }>[];
      expect(a.ate, SPECIES_KEYS[sp]).toBeGreaterThan(before); expect(loud.length, SPECIES_KEYS[sp]).toBe(1); expect(dist(loud[0].x, loud[0].z, b.b.x, b.b.z)).toBeLessThan(0.5);
      // And it lasts as long as any other meal.
      expect(a.ate + HUNGER_GROWL * (SPEC[sp].full ?? 1)).toBeGreaterThan(s.w.tick + T(20));
    }
  });

  /** How a Farmer with open eyes judges somebody who does this while it happens. He stands close by and looks at nobody else. */
  const judged = (k: HapKind, sp: Species, keys: (s: Stage, a: Animal, h: Hap, t: number) => Keys | void, seed = 9): number => {
    const s = stage(1, seed); if (k === 'roll') extras(s, sp, 3, 20, 20); if (k === 'fox') extras(s, CHICKEN, 2, -20, 20); const a = s.hider('a', sp, 2, 5), h = begin(s.w, k), bot = new BotFarmer(4), eye = bot as unknown as { yaw: number; mem: Map<number, { sus: number }>; judged: Set<number>; target: number }; let evs: WorldEvent[] = [], was = 0, said = 0;
    if (k === 'fox') { h.path = [-8, 5, 14, 5]; h.until = h.t + T(4); } if (k === 'heap') { h.x = 4; h.z = 6; } if (k === 'sprinkler') h.path = [4, 6, 30, 30, -30, 30];
    for (let t = 0; t <= h.until - h.t; t++) {
      const q = keys(s, a, h, t); s.send('a', q ?? {}); s.w.step(); evs = s.w.drain().map((e) => e.ev);
      const f = s.w.farmer!.b, spot = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: a.b.x + Math.sin(i * 0.8) * 5, z: a.b.z + Math.cos(i * 0.8) * 5 })).find((p) => fits(s.w.map, p.x, p.z, 0.3, 0, true, true, NO_SOLIDS) && clearLine(s.w.map, s.w.props.solids(s.w.tick), [], 2, p.x, 1.62, p.z, a.b.x, a.b.y + 0.45, a.b.z)); if (spot) s.place(spot.x, spot.z);
      eye.yaw = yawTo(f.x, f.z, a.b.x, a.b.z); eye.target = 0; was = eye.mem.get(a.id)?.sus ?? was; const n = eye.judged.has(a.id); bot.think(s.w.map, s.w.snapshotFor('f', false), evs, s.w.meFor('f', 'farmer')); if (!n && eye.judged.has(a.id)) said = eye.mem.get(a.id)!.sus - was;
    }
    return said;
  };
  const here = (x: number, z: number, yaw?: number): ((s: Stage, a: Animal, h: Hap, t: number) => void) => (_, a, __, t) => { if (t === 0) settle(a, { x, z }, 0); if (yaw !== undefined && t === 0) a.b.yaw = yaw; };
  it('earns the trust of whoever watches, and the one who does the opposite loses it', () => {
    const pairs: [string, number, number][] = [
      ['roll call', judged('roll', GOOSE, (_, a, h, t) => { if (t === 200) settle(a, { x: h.x + 1.5, z: h.z - 2 }, 0); }), judged('roll', GOOSE, here(2, 5))],
      ['in the dark', judged('dark', PIG, here(2, 5)), judged('dark', PIG, (_, __, ___, t) => ({ b: B.move, m: t / 30 }))],
      ['radio', judged('radio', GOAT, (_, __, h, t) => ({ b: t > BAR && (t - BAR) % BAR === 1 ? B.act2 : 0, v: h.t })), judged('radio', GOAT, (_, __, ___, t) => ({ b: t > BAR && (t - BAR) % BAR === 26 ? B.act2 : 0 }))],
      ['gust', judged('gust', SHEEP, (s, a, h, t) => { if (t === 0) settle(a, { x: 2, z: 5 }, 0); if (t === 60) a.b.yaw = h.v; void s; }), judged('gust', SHEEP, (s, a, h, t) => { if (t === 0) settle(a, { x: 2, z: 5 }, 0); if (t === 60) a.b.yaw = h.v + Math.PI; void s; })],
      ['sprinkler, a pig', judged('sprinkler', PIG, here(4.8, 6)), judged('sprinkler', PIG, here(-2, 6))],
      ['fox', judged('fox', CHICKEN, (_, __, ___, t) => (t > 20 ? { b: B.move | B.run, m: 0 } : {})), judged('fox', CHICKEN, here(2, 4.5))],
    ];
    for (const [what, right, wrong] of pairs) { expect(right, `${what}, as asked`).toBeLessThanOrEqual(0); expect(wrong, `${what}, the opposite`).toBeGreaterThan(2); }
    // There is not room for everybody at the heap: to eat there is a good sign, to stay away says nothing.
    expect(judged('heap', CHICKEN, here(5.2, 6))).toBeLessThan(0); expect(judged('heap', CHICKEN, here(-4, 2))).toBe(0);
    // Nobody gets a medal for not standing in the rain. A wet cat is another matter.
    expect(judged('sprinkler', CAT, here(-2, 6))).toBe(0); expect(judged('sprinkler', CAT, here(4.8, 6))).toBeGreaterThan(2);
  });
  it('is not alone: most real animals do the same, and some never do', () => {
    const share = (k: HapKind, at: (h: Hap) => number, who: (a: Animal, h: Hap) => boolean, ok: (a: Animal, h: Hap) => boolean): number => {
      let good = 0, all = 0; for (let seed = 1; seed <= 4; seed++) { const w = new World(getMap(1), 50 + seed); w.populate(70); w.startHunt(T(400), []); for (let i = 0; i < T(25); i++) { w.step(); w.drain(); }
        // There is not always somebody near one of them, so somebody is put there.
        if (k === 'sprinkler') { const ps = w.map.objects.filter((o) => o.kind === 'sprinkler'), some = (m: number): Animal[] => w.animals.filter((a) => m & (1 << a.b.sp)); ps.forEach((p, i) => { some(DRY).slice(i * 3, i * 3 + 3).forEach((a, n) => settle(a, { x: p.x + Math.sin(n * 2) * 2.4, z: p.z + Math.cos(n * 2) * 2.4 }, 0)); some(WET).slice(i * 2, i * 2 + 2).forEach((a, n) => settle(a, { x: p.x + Math.sin(n * 3) * 6, z: p.z + Math.cos(n * 3) * 6 }, 0)); }); }
        const h = begin(w, k), mine = w.animals.filter((a) => who(a, h)); for (let i = at(h); i > 0; i--) { w.step(); w.drain(); } all += mine.length; good += mine.filter((a) => ok(a, h)).length; } expect(all, k).toBeGreaterThan(15); return good / all; };
    const near = (a: Animal, h: Hap): number => { let d = Infinity; for (let i = 0; i < h.path.length; i += 2) d = Math.min(d, dist(a.b.x, a.b.z, h.path[i], h.path[i + 1])); return d; }, still = (a: Animal): boolean => a.b.speed < 0.3 && [Act.None, Act.Rest].includes(a.b.act as never);
    const all: [string, number][] = [
      ['three', share('three', () => EXPOSE[0] + 5, () => true, still)], ['roll', share('roll', (h) => h.until - h.t - 5, (a, h) => a.b.sp === h.v, (a, h) => dist(a.b.x, a.b.z, h.x, h.z) < 6)], ['dark', share('dark', () => T(14), (a) => a.b.sp !== CAT && a.b.sp !== 7, still)],
      ['gust', share('gust', () => T(8), (a) => !a.b.swim && a.b.y < 0.1, (a, h) => Math.cos(a.b.yaw - h.v) > 0.7)], ['dry', share('sprinkler', () => T(7), (a, h) => !!(DRY & (1 << a.b.sp)) && near(a, h) < SPRAY - 1, (a, h) => near(a, h) > SPRAY - 0.5)], ['wet', share('sprinkler', () => T(10), (a, h) => !!(WET & (1 << a.b.sp)) && near(a, h) < 9, (a, h) => near(a, h) < SPRAY + 1)],
    ];
    for (const [k, v] of all) { expect(v, k).toBeGreaterThan(0.5); expect(v, k).toBeLessThan(1); }
  }, 60_000);
});

// ------------------------------------------------------------------ at a bad moment
/** What somebody can be in the middle of, and how long before the moment it has to begin. */
const BUSY: Record<string, { sp: Species; act: number; lead: number; at?: (s: Stage, a: Animal) => void; keys: (s: Stage, n: number) => Keys; /** the saucer leaves it alone */ spared?: boolean }> = {
  'changing costume': { sp: GOAT, act: Act.Morph, lead: 8, keys: (_, n) => (n === 0 ? { k: PIG } : {}), spared: true },
  'just out of the smoke': { sp: GOAT, act: Act.Emerge, lead: MORPH_TICKS + 4, keys: (_, n) => (n === 0 ? { k: PIG } : {}) },
  'hopping onto a bale': { sp: GOAT, act: Act.Hop, lead: 7, at: (s, a) => { const c = s.w.map.colliders.find((q) => q.perch === 1)!; settle(a, c, 1.5); }, keys: (_, n) => (n === 0 ? { b: B.act2 } : {}), spared: true },
  'on top of a bale': { sp: GOAT, act: Act.Guard, lead: 30, at: (s, a) => { const p = s.spots('high').find((q) => q.lvl === 1)!, c = s.w.map.colliders.find((q) => q.perch && dist(q.x, q.z, p.x, p.z) < 0.3)!; settle(a, c, 0, c.h); }, keys: () => ({ b: B.use }) },
  'under the earth': { sp: RABBIT, act: Act.Burrow, lead: BURROW_TICKS / 2, at: (s, a) => { const h = s.w.map.burrows[0]; settle(a, { x: h.x + Math.sin(h.yaw) * 0.7, z: h.z + Math.cos(h.yaw) * 0.7 }, 0); }, keys: (_, n) => (n === 0 ? { b: B.act2 } : {}), spared: true },
  'on the nest': { sp: CHICKEN, act: Act.Sit, lead: 30, at: (s, a) => s.stand(a, s.spots('nest')[0], 0.3), keys: () => ({ b: B.use }) },
  'under water': { sp: DUCK, act: Act.Dive, lead: 20, at: (s, a) => s.stand(a, s.spots('deep')[0], 0, -0.24), keys: () => ({ b: B.use }) },
  'afloat': { sp: DUCK, act: Act.None, lead: 20, at: (_, a) => settle(a, { x: 20, z: 3 }, 0, -0.24), keys: () => ({}) },
  'asleep': { sp: BUFFALO, act: Act.Rest, lead: 79, at: (_, a) => { a.b.idle = 200; }, keys: () => ({}) },
  'with its mouth full': { sp: SHEEP, act: Act.Act1, lead: 20, keys: (_, n) => (n === 0 ? { b: B.act1 } : {}) },
};
/** Somebody who is all right: on the ground, in the yard, in nothing solid, and able to go somewhere. */
const sound = (s: Stage, pid: string, what: string): void => {
  const a = s.w.actors.get(pid)!.animal!, b = a.b, r = s.w.map.bounds; for (const [k, v] of Object.entries(b)) if (typeof v === 'number') expect(Number.isFinite(v), `${what}: ${k}`).toBe(true);
  expect([Act.None, Act.Rest], `${what}: ends up doing ${b.act}`).toContain(b.act as never); expect(b.x > r.x0 && b.x < r.x1 && b.z > r.z0 && b.z < r.z1, `${what}: in the yard`).toBe(true); if (b.y < 0.1) { expect(b.y, what).toBeGreaterThan(-0.3); expect(fits(s.w.map, b.x, b.z, SPEC[b.sp].radius * 0.9, b.y, !!SPEC[b.sp].swims, false, NO_SOLIDS), `${what}: inside something at ${b.x},${b.z}`).toBe(true); }
  let most = 0; for (let m = 0; m < 4 && most < 0.8; m++) { const { x, z } = b; s.tick(30, () => s.send(pid, { b: B.move, m: (m * Math.PI) / 2 })); most = Math.max(most, dist(x, z, b.x, b.z)); } expect(most, `${what}: gets away`).toBeGreaterThan(0.5);
};

describe('at a bad moment', () => {
  for (const [name, q] of Object.entries(BUSY)) it(`the saucer finds somebody ${name}`, () => {
    const s = stage(2, 5), a = s.hider('a', q.sp, 2, 5); q.at?.(s, a); s.tick(3, () => s.send('a', {})); s.npc(GOAT, -9, 5); const h = begin(s.w, 'ufo'), from = UFO_OVER - q.lead; let act = -1, y = 0;
    for (let t = 1; t <= h.until - h.t + 5; t++) { if (t < UFO_OVER) { h.x = a.b.x; h.z = a.b.z; } if (t === from && q.at && q.sp !== BUFFALO) q.at(s, a); s.send('a', t >= from && t < UFO_OVER ? q.keys(s, t - from) : {}); s.tick(); if (t === UFO_OVER - 1) act = a.b.act; y = Math.max(y, a.b.y); }
    expect(act, 'was in the middle of it').toBe(q.act); expect(ups(s, 'ufo')).toHaveLength(1); if (q.spared) expect(ups(s, 'ufo')[0].ids).not.toContain(a.id); else expect(ups(s, 'ufo')[0].ids).toEqual([a.id]); if (!q.spared) { expect(y).toBeGreaterThan(2); expect(dist(a.b.x, a.b.z, h.path[0], h.path[1])).toBeLessThan(1.5); } else expect(y).toBeLessThan(2); if (name === 'changing costume') expect(a.b.sp).toBe(PIG); sound(s, 'a', name);
  });
  it('anything can happen to anybody, whatever they are doing', () => {
    for (const k of HAPS) for (const [name, q] of Object.entries(BUSY)) {
      const s = stage(2, 6), a = s.hider('a', q.sp, 2, 5), what = `${k}, ${name}`; extras(s, q.sp, 3, 6, 4); extras(s, CHICKEN, 2, -3, 3); q.at?.(s, a); s.tick(2, () => s.send('a', {})); const h = begin(s.w, k); if (k === 'fox') { h.path = [a.b.x - 6, a.b.z, a.b.x + 6, a.b.z]; h.until = h.t + T(2.3); } if (k === 'ufo') { h.x = a.b.x; h.z = a.b.z; }
      // Over and over again, so that it is in the middle of it at every moment that matters.
      for (let t = 0, n = 0; t <= h.until - h.t + 5; t++, n++) { if (n > 90) { n = 0; if (a.b.act !== Act.Float && a.b.act !== Act.Burrow && a.b.act !== Act.Hop) q.at?.(s, a); } s.send('a', q.keys(s, n)); s.tick(); } s.tick(50, () => s.send('a', {})); sound(s, 'a', what); expect(s.w.show.now, what).toBeNull();
    }
  }, 60_000);
  it('a photograph of somebody in the beam brings them down, and the saucer leaves without them', () => {
    const s = stage(1, 7), a = s.hider('a', SHEEP, 0, 5); s.hider('b', GOAT, -6, 5); const h = begin(s.w, 'ufo'); h.x = 0; h.z = 5; h.path = [12, 6]; s.place(0, 11); s.tick(UFO_OVER + 15, () => s.send('a', {})); expect(a.b.act).toBe(Act.Float); expect(a.b.y).toBeGreaterThan(0.3);
    for (let i = 0; i < 60 && !s.caught.length; i++) { const f = s.w.farmer!.b; s.place(a.b.x, a.b.z + 6); void f; s.aimAt(a, i % 3 === 2 ? B.shoot : 0); s.tick(); } expect(s.caught).toEqual(['a']); expect(s.shots()[0]).toMatchObject({ ok: true, id: a.id });
    s.tick(2); expect(a.b.y).toBe(0); expect(a.b.act).toBe(Act.Caught); expect(s.w.actors.get('a')!.ghost).not.toBeNull(); const { x, z } = a.b; s.tick(20); expect([a.b.x, a.b.z]).toEqual([x, z]); s.tick(h.until - s.w.tick + 2); expect(s.w.show.now).toBeNull(); expect(begin(s.w, 'ufo')).toBeTruthy(); s.tick(T(15));
  });
  it('a wrong photograph of somebody else in the beam costs a frame and changes nothing else', () => {
    const s = stage(1, 7), n = s.npc(GOAT, 0, 5); s.hider('b', GOAT, -6, 5); s.w.farmer!.film = 3; const h = begin(s.w, 'ufo'); h.x = 0; h.z = 5; h.path = [9, 4.5]; s.tick(UFO_OVER + 15);
    for (let i = 0; i < 60 && !s.shots().length; i++) { s.place(n.b.x, n.b.z + 6); s.aimAt(n, i % 3 === 2 ? B.shoot : 0); s.tick(); } expect(s.shots()[0]).toMatchObject({ ok: false, id: n.id }); expect(s.w.farmer!.film).toBe(2); s.tick(2); expect(n.b.act).toBe(Act.Float); s.tick(h.until - s.w.tick + 20); expect(n.b.act).not.toBe(Act.Float); expect(n.b.y).toBe(0); expect(dist(n.b.x, n.b.z, 9, 4.5)).toBeLessThan(1.5);
  });
  it('the Farmer sits on the tower or on his bicycle when the lights go out, and is still there when they come back', () => {
    for (const ride of [false, true]) {
      const s = stage(1, 8), f = s.w.farmer!; s.hider('a', GOAT, 0, 5); if (ride) { s.place(s.w.map.bike.x, s.w.map.bike.z); } else { f.b.up = FARMER.deck; } f.b.ride = ride; const h = begin(s.w, 'dark'), px: number[] = [];
      s.tick(h.until - h.t + 5, () => { s.send('f', { b: B.aim | B.shoot | B.call | (ride ? B.move : 0), m: s.w.tick / 30, y: s.w.tick / 30, p: -0.2, v: s.w.tick }); px.push(f.b.x); }); expect(f.b.ride).toBe(ride); expect(f.b.up).toBe(ride ? 0 : FARMER.deck); expect(px.every(Number.isFinite)).toBe(true); expect(new Set(px.map((x) => x.toFixed(1))).size > 3).toBe(ride);
      // Neither from up there nor from the saddle is there a photograph, in the dark as little as by day.
      expect(s.shots()).toHaveLength(0); expect(s.w.groupShots).toHaveLength(0); s.send('f', { b: 0 }); s.tick(); s.send('f', { b: B.use }); s.tick(60); expect(f.b.ride).toBe(false); expect(f.b.up).toBe(0);
    }
  });
});

// ------------------------------------------------------------------ at a table
describe('people come and go in the middle of it', () => {
  const table = (n: number, seed: number, events = false): { t: Table; f: Guest; hs: Guest[]; w: World } => { const t = new Table(NAMES.slice(0, n), seed, { npcs: 30 }); t.r.handle(t.gs[0].p, { t: 'board', b: { events } }); const { f, hs } = t.hunt(() => SHEEP); return { t, f, hs, w: t.r.world }; };
  const haps = (g: Guest, from = 0): Hap[] => g.msgs.flatMap((m, i) => (i >= from && m.t === 'ev' ? m.list.flatMap((e) => (e.e === 'hap' ? [e.h] : [])) : []));
  /** Gets somebody into the beam. */
  const lift = (t: Table, w: World, a: Animal): Hap => { const h = begin(w, 'ufo'); t.run(UFO_LIFT + 20, () => { if (w.tick - h.t < UFO_OVER) { h.x = a.b.x; h.z = a.b.z; } }); expect(a.b.act).toBe(Act.Float); expect(a.b.y).toBeGreaterThan(2); return h; };
  // Regression: nothing ran after the last picture, and whoever was in the beam hung in the air behind the results.
  it('the round ends while somebody is in the beam, and they are put down', () => {
    for (const how of ['others', 'time', 'picture'] as const) {
      const { t, f, hs, w } = table(how === 'picture' ? 2 : 3, 20), a = t.actor(hs[0]).animal!; lift(t, w, a); if (how === 'others') { t.r.leave(hs[1].p); t.nab(hs[0].id); } else if (how === 'picture') t.nab(hs[0].id); else { (t.r as unknown as { ends: number }).ends = w.tick + 1; t.run(1); }
      expect(t.r.phase).toBe('results'); expect(f.get('result')).toHaveLength(1); t.run(30); expect(a.b.y).toBe(0); expect(a.b.act).not.toBe(Act.Float); expect(w.show.now).toBeNull(); const n = f.msgs.length; t.run(T(20)); expect(f.msgs.slice(n).some((m) => m.t === 'ev' && m.list.some((e) => e.e === 'hap' || e.e === 'upshot'))).toBe(false);
    }
  });
  it('somebody goes home from inside the beam, and the round goes on', () => { const { t, hs, w } = table(4, 21), a = t.actor(hs[0]).animal!, h = lift(t, w, a); t.r.leave(hs[0].p); t.run(h.until - w.tick + 30); expect(t.r.phase).toBe('hunt'); expect(a.b.y).toBe(0); expect(w.show.now).toBeNull(); expect(t.r.players).toHaveLength(3); });
  it('somebody loses the line in the beam, comes back, and is told what is going on, once', () => {
    const { t, f, hs: [h, o], w } = table(3, 22), a = t.actor(h).animal!, hap = lift(t, w, a), n = f.msgs.length; t.r.detach(h.p, h); t.run(15); expect(a.b.act).toBe(Act.Float); expect(a.mind).not.toBeNull();
    const g = new Guest(); g.p = t.r.resume(h.token, g)!; expect(g.now('me').animal).toBe(a.id); expect(haps(g)).toEqual([w.show.now]); expect(haps(g)[0].t).toBe(hap.t); expect(haps(g)[0].t).toBeLessThan(w.tick); expect({ ...haps(g)[0], v: 0, x: 0, z: 0 }).toEqual({ ...haps(o)[0], v: 0, x: 0, z: 0 }); expect(a.mind).toBeNull();
    t.run(hap.until - w.tick + 5); expect(haps(g)).toHaveLength(1); const { x, z } = a.b; let s = 0; t.run(40, () => t.r.handle(g.p, { t: 'i', s: ++s, b: B.move, m: 1, y: 0, p: 0, v: w.tick, k: -1 })); expect(dist(x, z, a.b.x, a.b.z)).toBeGreaterThan(0.8);
    // The Farmer learns nothing of it.
    expect(f.msgs.slice(n).filter((m) => m.t !== 'ev' && m.t !== 'trap').map((m) => m.t)).toEqual([]);
  });
  it('the Farmer comes back in the middle of it and is told as well', () => {
    const { t, f, w } = table(3, 23), h = begin(w, 'gust'); t.run(60); t.r.detach(f.p, f); t.run(10); const g = new Guest(); g.p = t.r.resume(f.token, g)!; expect(haps(g)).toEqual([h]); expect(w.tick - h.t).toBeLessThan(63);
  });
  it('the clock of it stands still as long as the Farmer is away', () => {
    const { t, f, hs: [h], w } = table(3, 24), dish = w.map.food.find((q) => q.kind === 'trough')!, a = t.actor(h).animal!; settle(a, dish, 1); const hap = begin(w, 'burnt'); t.run(BURNT - T(3)); const at = w.tick, left = hap.until - at, n = h.msgs.length; t.r.detach(f.p, f); t.run(T(12)); expect(w.tick).toBe(at); expect(t.r.paused).toBe(true); expect(h.last!.tick).toBe(at); expect(h.msgs.slice(n).some((m) => m.t === 'ev')).toBe(false); expect(h.now('me').hunger).toBeLessThan(2);
    const g = new Guest(); g.p = t.r.resume(f.token, g)!; t.run(T(2)); expect(t.r.paused).toBe(false); expect(hap.until - w.tick).toBeGreaterThan(left - T(1));
    // Three seconds were left of it, and three seconds it is.
    settle(a, dish, 1); const ate = a.ate; t.run(T(2.2), (i) => t.press(h, { b: i < 3 ? B.act1 : 0 })); expect(a.ate).toBeGreaterThan(ate); expect(w.tick).toBeLessThanOrEqual(hap.until + 2); t.run(T(4)); expect(h.now('me').hunger).toBe(0); expect(a.growl).toBe(0);
  });
  it('whoever waits hears nothing of it, and gets the next one like everybody else', () => {
    const { t, w } = table(3, 25); const h = begin(w, 'dark'); t.run(40); const g = t.sit('Late'); expect(t.r.role(g.p)).toBe('waiting'); t.run(h.until - w.tick + 5); expect(haps(g)).toHaveLength(0); for (const a of [...w.actors.values()]) if (a.role === 'hider' && t.r.phase === 'hunt') t.nab(a.pid);
    t.run(T(8) + 5); const { hs, f } = t.hunt(() => GOAT), n = g.msgs.length; begin(t.r.world, 'heap'); t.run(3); expect([...hs, f]).toContain(g); expect(haps(g, n)).toHaveLength(1);
  });
  it('a rematch in the middle of it starts with a clean slate', () => {
    for (const k of HAPS) {
      const { t, f, w } = table(3, 26, true); begin(w, k); t.run(50); for (const a of [...w.actors.values()]) if (a.role === 'hider' && t.r.phase === 'hunt') t.nab(a.pid); expect(t.r.phase).toBe('results'); t.run(T(8) + 2); const n = t.gs.map((g) => g.msgs.length); t.hunt(() => GOAT); const q = t.r.world; expect(q).not.toBe(w); expect(q.show.now).toBeNull();
      t.run(T(1)); for (const g of t.gs) expect(g.last!.animals.every((a) => a.act !== Act.Float)).toBe(true); t.gs.forEach((g, i) => expect(haps(g, n[i]), k).toHaveLength(0)); for (const a of q.actors.values()) expect(a.prank).toBeNull(); t.run(T(FIRST_HAP[1]) + 5); t.gs.forEach((g, i) => { expect(haps(g, n[i])).toHaveLength(1); expect(haps(g, n[i])[0].t - q.epoch).toBeGreaterThanOrEqual(T(FIRST_HAP[0]) - 1); }); void f;
    }
  }, 60_000);
  it('a prank whose author has gone home is played all the same', () => {
    const { t, f, hs, w } = table(5, 27, true), a = t.actor(hs[0]); w.share = 0.24; for (const h of hs) t.actor(h).jobs = [0, 1, 2].map(() => ({ k: 'egg' as const, at: [1], all: [1], done: false })); (w as unknown as { tick_(...q: unknown[]): void }).tick_(a, a.jobs[0], 1); expect(a.prank).not.toBeNull(); const two = [a.prank!.a, a.prank!.b]; t.r.leave(hs[0].p); t.run(T(13)); expect(a.prank).toBeNull(); t.run(T(FIRST_HAP[1] - 12)); expect(two).toContain(haps(f)[0].k);
  });
  // Regression: with one card left in the deck it was shuffled anew between the two, and both could be the same.
  it('there are always two different pranks to choose from, and both are allowed today', () => {
    for (const kinds of [EASY_HAPS, HAPS]) for (let seed = 1; seed <= 120; seed++) { const w = new World(getMap(0), seed), d = w.show as unknown as { draw(): HapKind; last: HapKind; wished: HapKind[] }; w.show.begin(T(240), kinds); for (let i = 0; i < 12; i++) { if ((seed + i) % 3) d.last = d.draw(); const [a, b] = w.show.offer()!; expect(a).not.toBe(b); expect(kinds).toContain(a); expect(kinds).toContain(b); w.show.wish(a, b); d.wished.length = 0; } }
  });
});

