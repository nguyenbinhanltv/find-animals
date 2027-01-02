// The same evening twice, with one secret changed, in each season that has rules of its own: whoever is not in on it
// gets the same letters and the same pictures, down to the last byte, through rain, snow and heaps of leaves.
import { beforeAll, describe, expect, it } from 'vitest';
import { T } from '../../src/shared/constants.ts';
import { nooks, type Nook } from '../../src/shared/habits.ts';
import type { HapKind } from '../../src/shared/happenings.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { B, pullOf, type InputMsg } from '../../src/shared/protocol.ts';
import { RULES, type Season } from '../../src/shared/season.ts';
import { ALL_SPECIES, CHICKEN } from '../../src/shared/species.ts';
import type { Animal } from '../../src/shared/world.ts';
import { Guest, NAMES, settle, Table } from './kit.ts';

type Keys = Pick<InputMsg, 'b' | 'm' | 'k'>;
const same = (a: string[], b: string[], what: string): void => { const i = a.findIndex((x, n) => x !== b[n]); expect(i < 0 ? [] : [i, a[i]?.slice(0, 300), b[i]?.slice(0, 300)], what).toEqual([]); expect(b.length, what).toBe(a.length); expect(a.length, what).toBeGreaterThan(0); };
/** Keys of somebody who has no idea what is going on. */
class Whim { private q: Keys = { b: 0, m: 0, k: -1 }; private n = 0; constructor(private readonly r: Rng, private readonly morphs = false) {}
  next(): Keys { const r = this.r; if (--this.n < 0) { this.n = 8 + r.int(45); this.q = { m: r.range(-3, 3), b: r.pick([0, 0, 0, B.move, B.move, B.move | B.run, B.act1, B.act2, B.call, B.use | B.move]), k: this.morphs && r.chance(0.06) ? r.int(ALL_SPECIES.length) : -1 }; return this.q; } return { ...this.q, k: -1 }; } }

/** `a`: who is inside the first chicken, `b`: who is inside the second; null = an animal that happens to do the very same. */
interface Secret { a: 0 | 1 | null; b: 0 | 1 | null; /** what the first person has in the pocket */ pocket?: boolean }
class Evening extends Table {
  f: Guest; hs: Guest[]; late: Guest; from: number; seen = { nooks: 0, heaps: 0, wet: 0, crashed: 0 }; private crash = (): void => {};
  constructor(readonly season: Season, who: Secret) {
    super(NAMES.slice(0, 6), 83, { yard: 2, npcs: 50, season, rules: RULES[season] }); for (const g of this.gs) g.full = true; this.r.handle(this.gs[0].p, { t: 'board', b: { events: false } });
    const { f, hs } = this.hunt(() => CHICKEN), w = this.r.world; this.f = f; this.hs = hs; this.late = new Guest(); this.late.full = true; this.late.clock = () => this.r.clock; this.late.p = this.r.join(NAMES[7], this.late) as never; this.from = this.r.clock;
    const one = this.actor(hs[0]), two = this.actor(hs[1]), wild = w.animals.filter((o) => !o.owner && o.b.sp === CHICKEN), a = one.animal!, b = two.animal!, spare = wild[0], now = new Map<Animal, Keys>();
    const puppet = (o: Animal): void => { o.owner = null; o.mind = { think: () => { const m = { t: 'i', s: 1, y: 0, p: 0, v: 0, ...now.get(o)! } as InputMsg, mv = !!(m.b & B.move), use = !!(m.b & B.use); return { mx: mv ? Math.sin(m.m) : 0, mz: mv ? Math.cos(m.m) : 0, run: !!(m.b & B.run), act1: !!(m.b & B.act1), act2: !!(m.b & B.act2), call: !!(m.b & B.call), morph: m.k, use, pull: use ? pullOf(m) : 0 }; }, notice() {}, interrupt() {}, tail() {}, happen() {}, land() {} } as never; };
    // Three bodies: two that are looked at, and a third one for whoever is in neither. That one sits still, whoever it is.
    const into = (p: 0 | 1, o: Animal): void => { const act = p ? two : one; act.animal = o; o.owner = act; o.mind = null; }, sit: Keys = { b: 0, m: 0, k: -1 };
    for (const o of [a, b, spare]) puppet(o); const out = ([0, 1] as const).filter((p) => who.a !== p && who.b !== p); if (who.a !== null) into(who.a, a); if (who.b !== null) into(who.b, b); expect(out.length).toBeLessThanOrEqual(1); if (out.length) into(out[0], spare);
    for (const p of [one, two]) { p.jobs = [{ k: 'egg', at: [1], all: [1], done: false }]; p.hand = null; p.card = null; } if (who.pocket) { one.jobs = [{ k: 'post', at: [2], all: [2], done: false }]; one.card = 'hayfever'; }
    w.farmer!.film = 9; const wa = new Whim(new Rng(5), true), wb = new Whim(new Rng(6), true), rest = hs.slice(2).map((_, i) => new Whim(new Rng(70 + i)));
    const tick = (): void => {
      now.set(a, wa.next()); now.set(b, wb.next()); now.set(spare, sit); const of = (p: 0 | 1): Keys => now.get(p ? two.animal! : one.animal!)!; this.press(hs[0], of(0)); this.press(hs[1], of(1)); hs.slice(2).forEach((h, i) => this.press(h, rest[i].next()));
      this.press(f, { b: this.r.clock % 90 < 40 ? B.move : 0, m: this.r.clock / 60, y: this.r.clock / 60 }); this.r.tick();
      if (this.r.clock % 50 === 0) this.crash(); if (w.wet) this.seen.wet++; if (this.r.clock % 20 === 0) { for (const o of w.animals) if ((o.mind as { nook?: unknown } | null)?.nook) this.seen.nooks++; for (const h of w.map.leaves) if (w.animals.some((o) => o !== a && o !== b && !o.owner && dist(o.b.x, o.b.z, h.x, h.z) < h.r)) this.seen.heaps++; }
    };
    for (let i = 0; i < 40; i++) tick();
    // Both of them keep turning up exactly where somebody else wants to go: that is where it would show if real animals made room for some and not for others.
    this.crash = () => { const to = w.animals.filter((o) => o !== a && o !== b && o !== spare && !o.owner && o.caughtAt < 0).flatMap((o) => { const n = w.rain ? [...nooks(w.map, 'eaves')].sort((p, q) => dist(p.x, p.z, o.b.x, o.b.z) - dist(q.x, q.z, o.b.x, o.b.z))[0] : (o.mind as { nook?: Nook } | null)?.nook; return n && !n.up && dist(n.x, n.z, o.b.x, o.b.z) > 2 ? [n] : []; }); [a, b].forEach((o, i) => { const n = to[(i * 7 + this.r.clock) % Math.max(1, to.length)]; if (n) { settle(o, { x: n.x, z: n.z }, n.a ? n.a + 0.3 : 0); this.seen.crashed++; } }); };
    const day: readonly HapKind[] = season === 'winter' ? ['snow', 'heap', 'snow'] : season === 'spring' ? [] : ['gust', 'burnt'];
    // Into the leaves with both of them, or under the same tree.
    const h = w.map.leaves[0]; if (h) { settle(a, h, 0.2); settle(b, h, -0.3); }
    for (const k of day) { expect(w.show.play(k), k).not.toBeNull(); while (w.show.now) tick(); for (let i = 0; i < 30; i++) tick(); }
    if (season === 'spring') { while (!w.rain) tick(); while (w.rain) tick(); for (let i = 0; i < T(8); i++) tick(); } expect(this.r.phase).toBe('hunt');
  }
  letters(g: Guest): string[] { return g.msgs.flatMap((m, i) => (g.at[i] > this.from ? [`${g.at[i]} ${JSON.stringify(m)}`] : [])); }
  pictures(g: Guest): string[] { return g.raw.map((r) => r.tick + ' ' + Buffer.from(r.bytes).toString('base64')); }
}

describe.each(['spring', 'autumn', 'winter'] as const)('the same evening in %s', (season) => {
  let plain: Evening, beast: Evening, pocket: Evening, ab: Evening, ba: Evening;
  beforeAll(() => { plain = new Evening(season, { a: 0, b: null }); beast = new Evening(season, { a: null, b: 0 }); pocket = new Evening(season, { a: 0, b: null, pocket: true }); ab = new Evening(season, { a: 0, b: 1 }); ba = new Evening(season, { a: 1, b: 0 }); }, 110_000);
  const others = (x: Evening, y: Evening, from: number): void => { const names: [string, Guest, Guest][] = [['the Farmer', x.f, y.f], ['whoever waits', x.late, y.late], ...x.hs.slice(from).map((h, i): [string, Guest, Guest] => [`hider ${i + from}`, h, y.hs[i + from]])]; for (const [n, p, q] of names) { same(x.pictures(p), y.pictures(q), `pictures of ${n}`); if (n !== 'whoever waits' || x.letters(p).length) same(x.letters(p), y.letters(q), `letters to ${n}`); } };
  it('has the season in it', () => {
    for (const e of [plain, ab]) { expect(e.seen.nooks).toBeGreaterThan(20); expect(e.seen.crashed).toBeGreaterThanOrEqual(8); if (season === 'spring') { expect(e.seen.wet).toBeGreaterThanOrEqual(T(14)); for (const g of [e.f, ...e.hs]) expect(g.get('ev').flatMap((m) => m.list).filter((v) => v.e === 'rain')).toHaveLength(1); } if (season === 'autumn') expect(e.seen.heaps).toBeGreaterThan(0); if (season === 'winter') expect(e.f.get('ev').flatMap((m) => m.list).filter((v) => v.e === 'hap' && v.h.k === 'snow')).toHaveLength(2); }
  });
  it('does not tell a person from an animal', () => { others(plain, beast, 1); });
  it('does not tell who it is', () => { others(ab, ba, 2); });
  it('does not tell what they have in their pocket', () => { others(plain, pocket, 1); });
});
