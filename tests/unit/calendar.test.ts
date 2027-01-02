// One calendar for everything that happens on the farm: one thing at a time, and peace in between.
import { describe, expect, it } from 'vitest';
import { SEATS, T } from '../../src/shared/constants.ts';
import { EASY_HAPS, FIRST_HAP, GEESE_LAST, HAPS, inView, LEFTOVERS, QUIET, type HapKind } from '../../src/shared/happenings.ts';
import { getMap } from '../../src/shared/map.ts';
import { dist } from '../../src/shared/math.ts';
import { Mind } from '../../src/shared/npc.ts';
import { RULES, SEASONS, THUNDER, type Season } from '../../src/shared/season.ts';
import { Act, SHEEP, SPEC } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';
import { Stage } from './kit.ts';

interface Entry { k: HapKind | 'rain' | 'geese'; t: number; until: number }
/** Everything that came in one round, in order, from the first sign of it to the last trace. */
const day = (season: Season, seed: number, secs: number, each: (w: World, i: number) => void = () => {}, kinds: readonly HapKind[] = HAPS): Entry[] => {
  const w = new World(getMap(0), seed, season, RULES[season]), out: Entry[] = []; w.populate(12); w.startHunt(T(secs), kinds);
  for (let i = 0; i < T(secs); i++) { each(w, i); w.step(); for (const { ev } of w.drain()) {
    if (ev.e === 'hap') out.push({ k: ev.h.k, t: ev.h.t, until: ev.h.until + (ev.h.k === 'heap' ? LEFTOVERS : 0) });
    else if (ev.e === 'rain') out.push({ k: 'rain', t: ev.t - THUNDER, until: ev.until }); else if (ev.e === 'geese') out.push({ k: 'geese', t: w.tick, until: w.tick + GEESE_LAST });
  } }
  return out;
};
/** An ordinary round of ten minutes, kept: several of these tests look at the same ones. */
const kept = new Map<string, Entry[]>(), SEEDS = [1, 2, 3, 4, 5, 6];
const plain = (season: Season, seed: number): Entry[] => { const k = season + seed; if (!kept.has(k)) kept.set(k, day(season, seed, 600)); return kept.get(k)!; };
const sky = (e: Entry): boolean => e.k === 'rain' || e.k === 'geese';

describe('the calendar', () => {
  it('never lets two things come together, and leaves three quarters of a minute after each, in every season', () => {
    for (const season of SEASONS) for (const seed of SEEDS) {
      const l = plain(season, seed); expect(l.length, `${season} ${seed}`).toBeGreaterThanOrEqual(7);
      expect(l[0].t).toBeGreaterThanOrEqual(T(FIRST_HAP[0]) - 1); expect(l[0].t).toBeLessThanOrEqual(T(FIRST_HAP[1]) + 1);
      for (let i = 1; i < l.length; i++) { const quiet = l[i].t - l[i - 1].until; expect(quiet, `${season} ${seed}: ${l[i - 1].k}, ${l[i].k}`).toBeGreaterThanOrEqual(T(QUIET[0]) - 1); expect(quiet).toBeLessThanOrEqual(T(QUIET[1]) + 2); }
      expect(l.filter((e) => e.k === 'heap').length).toBeLessThanOrEqual(1);
    }
  }, 60_000);
  it('gives the sky its turns in spring and in autumn, and in no other season', () => {
    for (const season of SEASONS) { let n = 0, of = 0; for (const seed of SEEDS) { const l = plain(season, seed); n += l.filter(sky).length; of += l.length; l.forEach((e, i) => expect(i > 0 && sky(e) && sky(l[i - 1])).toBe(false)); } if (season === 'spring' || season === 'autumn') { expect(n / of).toBeGreaterThan(0.15); expect(n / of).toBeLessThan(0.45); } else expect(n).toBe(0); }
  }, 60_000);
  it('says nothing about wishes: whose turn it is and how long it stays quiet are the same with and without them', () => {
    for (const season of SEASONS) for (const seed of SEEDS.slice(0, 3)) {
      const usual = plain(season, seed), asked = day(season, seed, 420, (w, i) => { if (i % T(50) === T(20)) { const o = w.show.offer(); if (o) w.show.wish(o[1], o[0]); } });
      const shape = (l: Entry[]): string[] => l.slice(0, 5).map((e, i) => `${sky(e) ? e.k : 'hap'} ${i ? e.t - l[i - 1].until : e.t}`); expect(asked.slice(0, 5).some((e, i) => e.k !== usual[i].k) || season === 'spring' || season === 'autumn').toBe(true); expect(shape(asked)).toEqual(shape(usual));
    }
  }, 60_000);
  it('rains no more often when the host has switched the events off', () => { for (const seed of SEEDS) { const l = day('spring', seed, 600, undefined, []); expect(l.every((e) => e.k === 'rain')).toBe(true); expect(l.length).toBeGreaterThanOrEqual(2); expect(l.length).toBeLessThanOrEqual(4); } expect(day('summer', 1, 300, undefined, [])).toHaveLength(0); });
  it('works with the few events of a first evening as well', () => { for (let seed = 1; seed <= 5; seed++) { const l = day('summer', seed, 480, undefined, EASY_HAPS); for (let i = 1; i < l.length; i++) expect(l[i].t - l[i - 1].until).toBeGreaterThanOrEqual(T(QUIET[0]) - 1); } });
});

describe('a heap of food', () => {
  it('falls off the cart where everybody can see it, not in the corn and not under a roof, and not always in the same place', () => {
    expect(inView(getMap(1), 1, 27), 'the middle of the corn').toBeLessThan(6);
    for (const yard of [0, 1, 2] as const) { const at = new Set<string>(); for (let seed = 1; seed <= 25; seed++) { const w = new World(getMap(yard), seed); w.populate(12); w.startHunt(T(240), []); const h = w.show.play('heap')!; expect(inView(w.map, h.x, h.z), `yard ${yard}, seed ${seed}: ${h.x}, ${h.z}`).toBeGreaterThanOrEqual(6); at.add(`${Math.round(h.x / 4)},${Math.round(h.z / 4)}`); } expect(at.size, `yard ${yard}`).toBeGreaterThan(5); }
  });
  it('has room for eight at the most, and not always for the same number', () => {
    const rooms = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) { const w = new World(getMap(1), seed); w.populate(70); w.startHunt(T(240), []); for (let i = 0; i < T(3); i++) { w.step(); w.drain(); } w.heap(0, 5, w.tick + T(30)); rooms.add(w.piles[0].seats); expect(w.piles[0].seats).toBeLessThanOrEqual(SEATS[1]); let n = 0; while (w.seat(0, 5)) n++; expect(n).toBeGreaterThanOrEqual(SEATS[0]); expect(n).toBeLessThanOrEqual(SEATS[1]); expect(w.seat(3, 3)).toBe(true); }
    expect(rooms.size).toBeGreaterThan(1);
  });
  it('calls no more than that from a herd that stands all round it, whoever throws it', () => {
    for (const what of ['grain', 'heap'] as const) for (let seed = 1; seed <= 6; seed++) {
      const s = new Stage(1, seed), w = s.w; for (let i = 0; i < 24; i++) s.npc(SHEEP, Math.sin(i) * (4 + (i % 4)), 5 + Math.cos(i) * (4 + (i % 4))).mind = new Mind(seed * 50 + i); w.startHunt(T(240), []); s.tick(4);
      w.heap(0, 5, w.tick + T(20)); if (what === 'grain') (w as unknown as { stir(k: string, x: number, z: number, r: number): void }).stir('grain', 0, 5, 9); else { const h = { k: 'heap' as const, t: w.tick, until: w.tick + T(20), x: 0, z: 5, v: 0, path: [] }; for (const a of w.animals) a.mind!.happen(w, a, h); }
      expect(w.piles[0].seats).toBeLessThan(SEATS[0]); const before = w.piles[0].seats; expect(before).toBeGreaterThanOrEqual(0); const fed = new Set<number>(), eat = SPEC[SHEEP].eat === 1 ? Act.Act1 : Act.Act2; s.tick(T(12), () => { for (const a of w.animals) if (a.b.act === eat && dist(a.b.x, a.b.z, 0, 5) < 2.9) fed.add(a.id); }); expect(fed.size, `${what} ${seed}`).toBeGreaterThan(2); expect(fed.size, `${what} ${seed}`).toBeLessThanOrEqual(SEATS[1] + 3);
    }
  });
  it('takes no notice of the people who come as well', () => { const s = new Stage(1, 3); s.w.startHunt(T(240), []); s.w.heap(0, 5, T(60)); const n = s.w.piles[0].seats; s.hider('a', SHEEP, 0.4, 5); s.hider('b', SHEEP, -0.4, 5); s.tick(60); expect(s.w.piles[0].seats).toBe(n); });
});

it('a whole round has about as many things in it as it has minutes', () => {
  for (const [secs, lo, hi] of [[360, 4, 6], [600, 7, 10]] as const) for (const season of SEASONS) { let n = 0; for (const seed of SEEDS) n += plain(season, seed).filter((e) => e.t < T(secs - 12)).length / SEEDS.length; expect(n, `${season}, ${secs} s`).toBeGreaterThanOrEqual(lo); expect(n).toBeLessThanOrEqual(hi); }
}, 60_000);
