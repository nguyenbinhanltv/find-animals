// What the day throws at everybody falls on people and on animals alike. Two things are checked: that nothing anybody is
// told says more than the picture on their screen does, and that nobody can tell from a letter, its words or its
// postmark, whether somebody was hit or something.
import { beforeAll, describe, expect, it } from 'vitest';
import { GROUP_EVERY, T } from '../../src/shared/constants.ts';
import { EXPOSE, foxPose, FOX_V, HAPS, STROKES, UFO_OVER, UFO_REACH, type Hap, type HapKind } from '../../src/shared/happenings.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { B, decodeSnapshot, pullOf, type InputMsg, type ServerMsg, type WorldEvent } from '../../src/shared/protocol.ts';
import { Act, ALL_SPECIES, bit, CAT, CHICKEN, DUCK, GOOSE, RABBIT } from '../../src/shared/species.ts';
import type { Actor, Animal } from '../../src/shared/world.ts';
import { Guest, NAMES, settle, SHAPES, Table } from './kit.ts';

type Ev<K extends WorldEvent['e']> = Extract<WorldEvent, { e: K }>;
const HAP_KEYS = 'k,path,t,until,v,x,z', SMALL = bit(CHICKEN, DUCK, RABBIT, GOOSE, CAT);
/** The line has to be the same, and where it is not, this says where. */
const same = (a: string[], b: string[], what: string): void => { const i = a.findIndex((x, n) => x !== b[n]); expect(i < 0 ? [] : [i, a[i]?.slice(0, 300), b[i]?.slice(0, 300)], what).toEqual([]); expect(b.length, what).toBe(a.length); };
const post = (g: Guest, from = 0, edit: (m: ServerMsg) => unknown = (m) => m): string[] => g.msgs.flatMap((m, i) => { const e = g.at[i] > from ? edit(m) : null; return e ? [`${g.at[i]} ${JSON.stringify(e)}`] : []; });
const bytes = (g: Guest): string[] => g.raw.map((r) => r.tick + ' ' + Buffer.from(r.bytes).toString('base64'));
const evs = (g: Guest): { k: number; v: WorldEvent }[] => g.get('ev').flatMap((m) => m.list.map((v) => ({ k: m.k, v })));
/** Keys of somebody who has no idea what is going on. */
class Whim { private m = 0; private b = 0; private n = 0; private k = -1; constructor(private readonly r: Rng, private readonly morphs = false) {}
  next(): { b: number; m: number; k: number } { const r = this.r; this.k = -1; if (--this.n < 0) { this.n = 8 + r.int(45); this.m = r.range(-3, 3); this.b = r.pick([0, 0, B.move, B.move, B.move | B.run, B.act1, B.act2, B.call, B.use | B.move]); if (this.morphs && r.chance(0.04)) this.k = r.int(ALL_SPECIES.length); } return { b: this.b, m: this.m, k: this.k }; } }

/** A whole round in which everything comes, one after the other. */
class Day extends Table {
  f!: Guest; hs!: Guest[]; late: Guest | null = null; from = 0; haps: Hap[] = [];
  /** What everybody could see of it, written down tick by tick. */
  blurred = new Map<Hap, Set<number>>(); nearest = new Map<Hap, number>(); away = new Map<Hap, [number, number]>(); foxed: { tick: number; id: number }[] = [];
  constructor(people: number, seed: number, npcs: number) {
    super(NAMES.slice(0, people), seed, { yard: 2, npcs }); for (const g of this.gs) g.full = true;
    this.r.handle(this.gs[0].p, { t: 'board', b: { events: false } });
    const { f, hs } = this.hunt((i) => ALL_SPECIES[(i * 3) % 10]), w = this.r.world, rng = new Rng(seed), whims = hs.map((_, i) => new Whim(new Rng(seed * 100 + i), true)), todo = [...HAPS]; this.f = f; this.hs = hs; this.from = this.r.clock;
    if (people < 8) { this.late = new Guest(); this.late.full = true; this.late.clock = () => this.r.clock; this.late.p = this.r.join(NAMES[7], this.late) as never; }
    w.farmer!.film = 99; this.run(20); this.nab(hs[0].id);
    for (let gap = 20; this.r.phase === 'hunt' && (todo.length || w.show.now || gap > 0);) {
      if (!w.show.now && --gap <= 0 && todo.length) { const h = w.show.play(todo[0]); if (h) { todo.shift(); this.haps.push(h); gap = 30; if (h.k === 'ufo') { const a = this.actor(hs[1 + rng.int(hs.length - 1)]).animal!; h.x = a.b.x; h.z = a.b.z; } } }
      hs.forEach((h, i) => this.press(h, whims[i].next())); this.press(f, { b: this.r.clock % 90 < 50 ? B.move : 0, m: this.r.clock / 60, y: this.r.clock / 60 }); this.r.tick(); this.watch(w.show.now);
    }
  }
  private watch(h: Hap | null): void {
    const w = this.r.world; if (!h) return; const t = w.tick - h.t, all = w.herd().filter((a) => a.act !== Act.Caught);
    if (h.k === 'three' && t >= EXPOSE[0] && t <= EXPOSE[1]) { const s = this.blurred.get(h) ?? new Set(); this.blurred.set(h, s); for (const a of all) if (a.speed > 0.3 || (![Act.None, Act.Rest, Act.Stare].includes(a.act as never) && !([Act.Act1, Act.Act2].includes(a.act as never) && a.actT >= t - STROKES[2]))) s.add(a.id); }
    if (h.k === 'ufo' && t === UFO_OVER) { let id = 0, bd = UFO_REACH; for (const a of all) { const d = dist(a.x, a.z, h.x, h.z); if (d < bd && ![Act.Burrow, Act.Hop, Act.Morph].includes(a.act as never)) { bd = d; id = a.id; } } this.nearest.set(h, id); }
    if (h.k === 'roll' && w.tick === h.until) { const of = all.filter((a) => a.sp === h.v); this.away.set(h, [of.filter((a) => dist(a.x, a.z, h.x, h.z) > 6).length, of.length]); }
    const f = h.k === 'fox' ? foxPose(h, w.tick) : null; if (f) for (const a of all) if (SMALL & (1 << a.sp) && !a.swim && a.y <= 0.3 && a.act !== Act.Burrow && dist(a.x, a.z, f.x, f.z) < 0.79) this.foxed.push({ tick: w.tick, id: a.id });
  }
}

let eight: Day, seven: Day;
beforeAll(() => { eight = new Day(8, 41, 90); seven = new Day(7, 42, 60); }, 110_000);

describe('a round in which everything happens', () => {
  it('has all ten of them in it', () => { for (const d of [eight, seven]) { expect(d.r.phase).toBe('hunt'); expect([...new Set(d.haps.map((h) => h.k))].sort()).toEqual([...HAPS].sort()); } });
  it('tells everybody in the yard the same at the same moment, and whoever waits nothing at all', () => {
    for (const d of [eight, seven]) {
      // Feathers are heard, so those carry only so far.
      const big = (g: Guest): string[] => evs(g).filter(({ v }) => v.e === 'hap' || (v.e === 'upshot' && v.k !== 'fox')).map((e) => JSON.stringify(e)), want = big(d.f); expect(want.length).toBeGreaterThanOrEqual(13);
      for (const h of d.hs) expect(big(h)).toEqual(want); expect(d.r.role(d.hs[0].p)).toBe('spectator');
    }
    const l = seven.late!; expect(seven.r.role(l.p)).toBe('waiting'); expect(l.get('ev')).toHaveLength(0); expect(new Set(l.raw.map((r) => r.bytes.length)).size).toBe(1); for (const k of HAPS) expect(JSON.stringify(l.msgs)).not.toContain(`"k":"${k}"`);
  });
  it('puts nothing into it but what, where and when', () => {
    for (const d of [eight, seven]) for (const g of d.gs) for (const { v } of evs(g)) {
      expect(Object.keys(v).sort().join(), v.e).toBe(SHAPES[v.e]); if (v.e !== 'hap') continue;
      expect(Object.keys(v.h).sort().join(), v.h.k).toBe(HAP_KEYS); expect(v.h.path.every(Number.isFinite)).toBe(true);
      // Nobody knows yet whom it will get, least of all from the announcement.
      if (v.h.k !== 'roll' && v.h.k !== 'gust') expect(v.h.v).toBe(0);
    }
  });
  it('says about the outcome what anybody could have counted in the picture, people and animals by the same rule', () => {
    let people = 0, animals = 0;
    for (const d of [eight, seven]) {
      const own = new Set([...d.r.world.actors.values()].flatMap((a) => (a.animal ? [a.animal.id] : []))), up = (k: HapKind): Ev<'upshot'>[] => evs(d.hs[1]).flatMap(({ v }) => (v.e === 'upshot' && v.k === k ? [v] : []));
      const [three] = up('three'), h3 = d.haps.find((h) => h.k === 'three')!, sharp = [...d.blurred.get(h3)!].sort((a, b) => a - b); expect([...three.ids].sort((a, b) => a - b)).toEqual(sharp); expect(three).toMatchObject({ n: sharp.length, of: 0 });
      const [ufo] = up('ufo'), id = d.nearest.get(d.haps.find((h) => h.k === 'ufo')!)!; expect(ufo.ids).toEqual(id ? [id] : []);
      const [roll] = up('roll'), [n, of] = d.away.get(d.haps.find((h) => h.k === 'roll')!)!; expect(roll).toMatchObject({ ids: [], n, of });
      // Whoever it brushed against has lost a feather, whoever that was. Heard by those nearby, and the Farmer is not always.
      const ruffled = new Map<number, number[]>(); for (const g of d.gs) for (const { k, v } of evs(g)) if (v.e === 'upshot' && v.k === 'fox') { expect(v.ids).toHaveLength(1); expect(v).toMatchObject({ n: 1, of: 0 }); ruffled.set(v.ids[0], [...(ruffled.get(v.ids[0]) ?? []), k]); }
      // People may have become something else since then.
      for (const q of ruffled.keys()) if (!own.has(q)) expect(SMALL & (1 << (d.r.world.byId(q)?.b.sp ?? CHICKEN))).toBeTruthy();
      for (const q of d.foxed) expect((ruffled.get(q.id) ?? []).some((k) => k <= q.tick && q.tick - k <= T(3)), `${q.id} at ${q.tick}`).toBe(true);
      for (const q of [...three.ids, ...ufo.ids]) if (own.has(q)) people++; else animals++;
    }
    expect(people).toBeGreaterThan(2); expect(animals).toBeGreaterThan(2);
  });
  it('never mentions a person, a list, a prank or a seat to anybody else', () => {
    for (const d of [eight, seven]) for (const g of [...d.gs, ...(d.late ? [d.late] : [])]) for (const [i, m] of g.msgs.entries()) {
      if (g.at[i] <= d.from || m.t === 'players' || m.t === 'toast' || m.t === 'welcome') continue;
      const s = JSON.stringify(m.t === 'phase' ? { ...m, farmerName: '', farmer: '' } : m); for (const h of d.hs) { expect(s).not.toContain(`"${h.p.name}"`); expect(s).not.toContain(`"${h.id}"`); }
      expect(s).not.toMatch(/"(labels":\[\{|strip|owner|pid|bot)"?/); if (m.t === 'me') { const own = [...d.r.world.actors.values()].filter((a) => a.pid !== g.id && a.animal).map((a) => a.animal!.id); if (m.animal) expect(own).not.toContain(m.animal); if (g === d.f || g === d.late) expect(m).toMatchObject({ animal: 0, jobs: [], hunger: 0, food: 0, prank: null }); }
    }
  });
  it('fills every screen with the same animals, whoever is in the beam or a blur', () => {
    for (const d of [eight, seven]) {
      const w = d.r.world, at = d.gs.map((g) => new Map(g.raw.map((r) => [r.tick, r.bytes]))); let both = 0, lifted = 0;
      for (let t = w.epoch + 1; t < w.tick; t += 9) { const seen = new Map<number, string>(); for (const m of at) { const b = m.get(t); if (!b) continue; for (const a of decodeSnapshot(b).animals) { const j = JSON.stringify(a), o = seen.get(a.id); if (a.act === Act.Float) lifted++; if (o) { both++; expect(j).toBe(o); } seen.set(a.id, j); } } }
      expect(both).toBeGreaterThan(5000); expect(lifted).toBeGreaterThan(10);
    }
  });
  it('sends the Farmer no note of his own about any of it', () => {
    for (const d of [eight, seven]) { const on = (c: number): boolean => d.haps.some((h) => { const t = c - (d.r.clock - d.r.world.tick); return t >= h.t && t <= h.until; }); expect(d.f.msgs.filter((m, i) => on(d.f.at[i]) && m.t !== 'ev' && m.t !== 'trap' && m.t !== 'players' && m.t !== 'toast').map((m) => m.t)).toEqual([]); }
  });
});

// ------------------------------------------------------------------ the same day, with somebody else inside
/** Two chickens do exactly the same in both worlds. In one of them somebody is the first, in the other the second. */
class Twin extends Table {
  f: Guest; hs: Guest[]; late: Guest; from: number; a: Animal; b: Animal; me: Actor; hit = new Map<HapKind, number[]>();
  constructor(turned: boolean) {
    super(NAMES.slice(0, 7), 61, { yard: 2, npcs: 55 }); for (const g of this.gs) g.full = true; this.r.handle(this.gs[0].p, { t: 'board', b: { events: false } });
    const { f, hs } = this.hunt(() => CHICKEN), w = this.r.world; this.f = f; this.hs = hs; this.late = new Guest(); this.late.full = true; this.late.clock = () => this.r.clock; this.late.p = this.r.join(NAMES[7], this.late) as never; this.from = this.r.clock;
    const me = (this.me = this.actor(hs[0])), a = (this.a = me.animal!), b = (this.b = w.animals.find((o) => !o.owner && o.b.sp === CHICKEN)!); me.jobs = []; w.farmer!.film = 9; this.nab(hs[5].id);
    if (turned) { me.animal = b; b.owner = me; b.mind = null; a.owner = null; }
    /** What each of the two is made to do in this tick. */
    const now = new Map<Animal, InputMsg>(), puppet = (o: Animal): void => { o.mind = { think: () => { const m = now.get(o)!, mv = !!(m.b & B.move), use = !!(m.b & B.use); return { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: !!(m.b & B.run), act1: !!(m.b & B.act1), act2: !!(m.b & B.act2), call: !!(m.b & B.call), morph: m.k, use, pull: use ? pullOf(m) : 0 }; }, notice() {}, interrupt() {}, tail() {}, happen() {}, land() {} } as never; };
    puppet(turned ? a : b); const wa = new Whim(new Rng(5), true), wb = new Whim(new Rng(6), true), rest = hs.slice(1).map((_, i) => new Whim(new Rng(70 + i))); w.stir = ((f) => (...q: Parameters<typeof f>) => f.apply(w, q))(w.stir);
    const act = (o: Animal, q: { b: number; m: number; k: number }): void => { now.set(o, { t: 'i', s: 1, y: 0, p: 0, v: 0, ...q }); };
    const tick = (qa = wa.next(), qb = wb.next()): void => { act(a, qa); act(b, qb); this.press(hs[0], me.animal === a ? qa : qb); hs.slice(1).forEach((h, i) => this.press(h, rest[i].next())); this.press(f, this.aim ?? { b: this.r.clock % 90 < 40 ? B.move : 0, m: this.r.clock / 60, y: this.r.clock / 60 }); this.r.tick(); };
    for (let i = 0; i < 40; i++) tick();
    for (const [k, whom] of [['three', null], ['ufo', a], ['roll', null], ['dark', null], ['ufo', b], ['fox', null], ['radio', null], ['gust', null], ['sprinkler', null], ['burnt', null], ['heap', null]] as const) {
      if (k === 'fox') for (const o of [a, b]) Object.assign(o.b, { sp: CHICKEN, act: 0, actT: 0, lock: 0, then: 0 });
      let h: Hap | null = null; for (let i = 0; i < 20 && !h; i++) h = w.show.play(k); expect(h, k).not.toBeNull(); const q = h!;
      if (k === 'fox') { settle(a, { x: 1, z: 4 }, 0); settle(b, { x: 5, z: 4 }, 0); q.path = [-6, 4, 11, 4]; q.until = q.t + Math.ceil((17 / FOX_V) * T(1)); }
      for (let t = 0; t <= q.until - q.t + 12; t++) { if (whom && t < UFO_OVER) { q.x = whom.b.x; q.z = whom.b.z; if (t > UFO_OVER - 40) { tick({ b: 0, m: 0, k: -1 }, { b: 0, m: 0, k: -1 }); continue; } } if (k === 'fox') tick({ b: 0, m: 0, k: -1 }, { b: 0, m: 0, k: -1 }); else tick(); }
    }
    // Everybody into the frame, both of them included.
    const sit = [a, b, ...w.animals.filter((o) => !o.owner && o !== a && o !== b && o.caughtAt < 0).slice(0, 3)]; Object.assign(w.farmer!.b, { x: 5, z: 4, vx: 0, vz: 0 }); this.aim = { b: B.aim, y: 0, p: -0.12 };
    for (let i = 0; i < 12; i++) { sit.forEach((o, n) => settle(o, { x: 2.6 + n * 1.2, z: 10 }, 0)); if (i === 8) this.aim = { b: B.aim | B.call, y: 0, p: -0.12 }; else if (i > 8) this.aim = { b: 0, y: 0, p: 0 }; tick({ b: 0, m: 0, k: -1 }, { b: 0, m: 0, k: -1 }); }
    for (const g of [f]) for (const { v } of evs(g)) if (v.e === 'upshot') this.hit.set(v.k, [...(this.hit.get(v.k) ?? []), ...v.ids]);
  }
  private aim: Partial<InputMsg> | null = null;
}

describe('the same day with somebody else inside', () => {
  let x: Twin, y: Twin; beforeAll(() => { x = new Twin(false); y = new Twin(true); }, 110_000);
  it('falls on both of them, once on a person and once on an animal', () => {
    expect(x.a.id).toBe(y.a.id); expect(x.me.animal!.id).toBe(x.a.id); expect(y.me.animal!.id).toBe(y.b.id);
    for (const t of [x, y]) { expect(t.r.phase).toBe('hunt'); expect(t.hit.get('ufo')).toEqual([t.a.id, t.b.id]); for (const k of ['three', 'fox'] as const) expect(t.hit.get(k), k).toEqual(expect.arrayContaining([t.a.id, t.b.id])); }
  });
  it('brings the Farmer the same letters at the same moments, and the same pictures', () => { same(post(x.f, x.from), post(y.f, y.from), 'letters to the Farmer'); same(bytes(x.f), bytes(y.f), 'pictures of the Farmer'); });
  it('brings friends, ghosts and those who wait the same as well', () => {
    for (let n = 1; n < 6; n++) { same(post(x.hs[n], x.from), post(y.hs[n], y.from), 'letters to ' + n); same(bytes(x.hs[n]), bytes(y.hs[n]), 'pictures of ' + n); } expect(x.r.role(x.hs[5].p)).toBe('spectator');
    same(post(x.late, x.from), post(y.late, y.from), 'whoever waits'); same(bytes(x.late), bytes(y.late), 'whoever waits');
  });
  it('a group portrait is a number, for the Farmer alone, and the same number whoever it is', () => {
    for (const t of [x, y]) {
      const [g, ...more] = t.f.get('group'); expect(more).toHaveLength(0); expect(Object.keys(g).sort()).toEqual(['n', 'of', 'photo', 't']); expect(g.of).toBeGreaterThanOrEqual(5); expect(g.n).toBe(1); expect(g.photo.labels).toEqual([]); expect(g.photo.subject).toBe(0);
      expect(new Set(g.photo.animals.map((a) => Object.keys(a).sort().join())).size).toBe(1); expect(g.photo.animals.map((a) => a.id)).toEqual(expect.arrayContaining([t.a.id, t.b.id])); expect(t.f.now('me').groupAt).toBeGreaterThan(t.r.world.tick + GROUP_EVERY - 20);
      for (const h of [...t.hs, t.late]) expect(h.get('group')).toHaveLength(0); for (const h of t.hs) for (const { v } of evs(h)) if (v.e === 'group') expect(Object.keys(v).sort().join()).toBe(SHAPES.group);
    }
  });
  it('only the strip at the end of the round tells who it was', () => {
    for (const t of [x, y]) {
      const name = t.hs[0].p.name; for (const g of [...t.gs, t.late]) { const before = JSON.stringify(g.msgs.filter((m, i) => g.at[i] > t.from && m.t !== 'players' && m.t !== 'toast' && m.t !== 'phase')); expect(before).not.toContain(`"${name}"`); expect(before).not.toContain('"strip"'); }
      for (const h of t.hs.slice(1, 4)) t.nab(h.id); t.run(2); expect(t.r.phase).toBe('results'); const r = t.f.now('result'), p = r.strip.find((q) => q.kind === 'group')!; expect(p.labels).toContainEqual({ id: t.me.animal!.id, name });
    }
  });
});

// ------------------------------------------------------------------ whose idea was that?
describe('a prank', () => {
  /** Somebody finishes the job that earns a say in it, and uses it. */
  const day = (author: number, pick: 0 | 1 | null): { t: Table; f: Guest; hs: Guest[]; late: Guest; from: number } => {
    const t = new Table(NAMES.slice(0, 7), 77, { yard: 2, npcs: 50 }); for (const g of t.gs) g.full = true;
    const { f, hs } = t.hunt(() => CHICKEN), w = t.r.world, late = new Guest(), from = t.r.clock; late.full = true; late.clock = () => t.r.clock; late.p = t.r.join(NAMES[7], late) as never;
    // Three to do, so one is a third. Everybody has the same on the list, and nothing of it is a matter of walking about.
    w.share = 0.16; for (const h of hs) t.actor(h).jobs = [0, 1, 2].map(() => ({ k: 'egg' as const, at: [1], all: [1], done: false })); expect(w.bar().total).toBe(3);
    const whims = hs.map((_, i) => new Whim(new Rng(300 + i)));
    t.run(T(145), (i) => { hs.forEach((h, n) => t.press(h, { ...whims[n].next(), ...(i < 400 ? {} : { b: 0 }) })); t.press(f, {}); if (i === 100) { const a = t.actor(hs[author]); (w as unknown as { tick_(a: Actor, j: unknown, id: number): void }).tick_(a, a.jobs[0], 1); } if (i === 160 && pick !== null) t.r.handle(hs[author].p, { t: 'prank', i: pick }); });
    return { t, f, hs, late, from };
  };
  const haps = (g: Guest): Hap[] => evs(g).flatMap(({ v }) => (v.e === 'hap' ? [v.h] : []));
  it('is offered to its author alone, comes as chosen, and is signed by nobody', () => {
    const d = day(2, 1), offer = d.hs[2].get('me').find((m) => m.prank)!.prank!; expect(offer.a).not.toBe(offer.b); expect(haps(d.f)[0].k).toBe(offer.b);
    for (const g of [...d.t.gs, d.late]) { if (g !== d.hs[2]) for (const m of g.get('me')) expect(m.prank).toBeNull(); for (const h of haps(g)) expect(Object.keys(h).sort().join()).toBe(HAP_KEYS); expect(g.msgs.some((m, i) => g.at[i] > d.from && m.t !== 'me' && JSON.stringify(m).includes('prank'))).toBe(false); }
  });
  it('looks the same whoever thought of it', () => {
    const a = day(1, 0), b = day(4, 0); expect(haps(a.f).length).toBeGreaterThan(1);
    same(post(a.f, a.from), post(b.f, b.from), 'letters to the Farmer'); same(bytes(a.f), bytes(b.f), 'pictures of the Farmer'); same(post(a.late, a.from), post(b.late, b.from), 'whoever waits'); same(bytes(a.late), bytes(b.late), 'whoever waits');
    for (const n of [0, 2, 3, 5]) { same(post(a.hs[n], a.from), post(b.hs[n], b.from), 'letters to ' + n); same(bytes(a.hs[n]), bytes(b.hs[n]), 'pictures of ' + n); }
  });
  it('nobody else can use, and nobody twice', () => {
    const d = day(3, null), offers = d.hs[3].get('me').filter((m) => m.prank); expect(offers.length).toBeGreaterThan(0); expect(d.hs[3].now('me').prank).toBeNull(); expect(haps(d.f).length).toBeGreaterThan(0); expect([offers[0].prank!.a, offers[0].prank!.b]).toContain(haps(d.f)[0].k);
    const n = haps(d.f).length; for (const h of [...d.hs, d.f, d.late]) for (const i of [0, 1, 7, -1, NaN, '0']) d.t.r.handle(h.p, { t: 'prank', i: i as number }); d.t.run(5); expect(haps(d.f).length).toBe(n);
  });
});

