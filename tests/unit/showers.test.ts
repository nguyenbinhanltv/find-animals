// Spring: it rains twice or so in a round, whoever is out there, and never when somebody has to listen.
import { describe, expect, it } from 'vitest';
import { sizeRule, T } from '../../src/shared/constants.ts';
import { roofOver } from '../../src/shared/habits.ts';
import { EARS, HAPS, HUSH, LASTS, SHOWER_FIRST, SHOWER_GAP, WET, type HapKind } from '../../src/shared/happenings.ts';
import { getMap, type Yard } from '../../src/shared/map.ts';
import { RULES, SEASONS, SHOWER, THUNDER } from '../../src/shared/season.ts';
import { DUCK, SHEEP, SPEC } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';
import { Guest, NAMES, SHAPES, Table } from './kit.ts';

interface Sky { rain: { at: number; t: number; until: number }[]; haps: { k: HapKind; t: number }[]; w: World }
const day = (seed: number, secs: number, npcs = 0, each: (w: World, i: number) => void = () => {}, yard: Yard = 0): Sky => {
  const w = new World(getMap(yard), seed, 'spring', RULES.spring), s: Sky = { rain: [], haps: [], w }; w.populate(npcs); w.startHunt(T(secs), HAPS);
  for (let i = 0; i < T(secs); i++) { each(w, i); w.step(); for (const { ev, r } of w.drain()) { if (ev.e === 'rain') { expect(r).toBe(0); expect(Object.keys(ev).sort().join()).toBe(SHAPES.rain); s.rain.push({ at: w.tick, t: ev.t, until: ev.until }); } if (ev.e === 'hap') s.haps.push({ k: ev.h.k, t: ev.h.t }); } }
  return s;
};

describe('a shower', () => {
  it('comes again and again, with thunder three seconds ahead, and lasts for fourteen', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { rain } = day(seed, 300); expect(rain.length).toBeGreaterThanOrEqual(3);
      expect(rain[0].t).toBeGreaterThanOrEqual(T(SHOWER_FIRST[0]) - 1); expect(rain[0].t).toBeLessThanOrEqual(T(SHOWER_FIRST[1]) + 1);
      for (const [i, r] of rain.entries()) { expect(r.until - r.t).toBe(SHOWER); expect(Math.abs(r.t - r.at - THUNDER)).toBeLessThanOrEqual(1); if (i) { expect(r.t - rain[i - 1].t).toBeGreaterThanOrEqual(T(SHOWER_GAP[0]) - 1); expect(r.t - rain[i - 1].t).toBeLessThanOrEqual(T(SHOWER_GAP[1]) + 1); } }
    }
    expect(new Set(Array.from({ length: 12 }, (_, i) => day(i + 1, 50).rain[0].t)).size).toBeGreaterThan(8);
  });
  it('is over when it is over, and it is only wet while it rains', () => {
    const wet: number[] = [], on: number[] = []; const { rain } = day(3, 120, 0, (w) => { if (w.wet) wet.push(w.tick); if (w.rain) on.push(w.tick); });
    expect(wet.length).toBe(rain.length * SHOWER); expect(wet[0]).toBe(rain[0].t); for (const t of on) expect(rain.some((r) => t >= r.at && t < r.until)).toBe(true); expect(on.length).toBeGreaterThan(wet.length);
  });
  it('makes the round twelve seconds longer, and no other season does', () => {
    for (const season of SEASONS) {
      const t = new Table(NAMES.slice(0, 3), 5, { yard: 0, npcs: 10, season, rules: RULES[season] }); t.hunt(() => DUCK); const from = t.r.world.tick, long = sizeRule(3).huntTicks + (season === 'spring' ? T(12) : 0);
      t.run(long - 5); expect(t.r.phase, season).toBe('hunt'); t.run(6); expect(t.r.phase, season).toBe('results'); expect(t.r.world.tick - from).toBeGreaterThan(long - 5);
    }
  });
  it('comes in no other season', () => { for (const s of ['summer', 'autumn', 'winter'] as const) { const w = new World(getMap(0), 3, s, RULES[s]); w.startHunt(T(120), HAPS); for (let i = 0; i < T(120); i++) { w.step(); expect(w.rain).toBeNull(); } } });
  it('leaves four seconds between the first drops and anything that one has to hear, wishes included', () => {
    let heard = 0, other = 0;
    for (let seed = 1; seed <= 14; seed++) {
      const { rain, haps } = day(seed, 400, 16, (w, i) => { if (i % 600 === 300) w.show.wish(EARS[(i / 600 + seed | 0) % EARS.length], 'dark'); });
      for (const h of haps) { expect(h.k).not.toBe('sprinkler'); if (!EARS.includes(h.k)) { other++; continue; } heard++; for (const r of rain) expect(r.t < h.t - HUSH + 1 || r.t > h.t + LASTS[h.k] + HUSH - 1, `seed ${seed}: ${h.k} at ${h.t}, rain at ${r.t}`).toBe(true); }
      // The day goes on at its usual pace: a gap would say that somebody has wished for something.
      for (let i = 1; i < haps.length; i++) expect(haps[i].t - haps[i - 1].t).toBeLessThan(T(37));
    }
    expect(heard).toBeGreaterThan(40); expect(other).toBeGreaterThan(40);
  }, 110_000);
  it('does not care who does what, or whether anybody is there at all', () => {
    const a = day(7, 200), b = day(7, 200, 50, (w, i) => { if (i % 40 === 0) w.stir('bell', i % 9, i % 7, 20); }); expect(b.rain).toEqual(a.rain);
  });
  it('is kept out of the next round, and told to whoever comes back in the middle of it', () => {
    const t = new Table(NAMES.slice(0, 4), 5, { yard: 0, npcs: 20, season: 'spring', rules: RULES.spring }), { hs } = t.hunt(() => DUCK); let n = 0; while (!t.r.world.wet && n++ < T(60)) t.run(1); expect(t.r.world.wet).toBe(true);
    const back = new Guest(); expect(t.r.resume(hs[0].token, back)).toBe(hs[0].p); const ev = back.get('ev').flatMap((m) => m.list).find((e) => e.e === 'rain'); expect(ev).toEqual({ e: 'rain', ...t.r.world.rain! });
    const old = t.r.world; for (const h of hs) t.nab(h.id); t.run(2); expect(t.r.phase).toBe('results'); expect(t.r.world.rain).not.toBeNull();
    t.run(T(9)); t.hunt(() => DUCK); expect(t.r.world).not.toBe(old); expect(t.r.world.rain).toBeNull(); expect(t.r.world.wet).toBe(false);
  });
});

describe('when it rains', () => {
  // Everybody in yard 2, three showers of it.
  const log: { dry: number[]; run: number[]; lovers: number[]; out: number[]; first: number[] }[] = [];
  const w = new World(getMap(2), 11, 'spring', RULES.spring); w.populate(100); w.startHunt(T(340)); const shy = w.animals.filter((a) => !(WET & (1 << a.b.sp))), love = w.animals.filter((a) => WET & (1 << a.b.sp));
  const dry = (l = shy): number => l.filter((a) => roofOver(w.map, a.b.sp, a.b.x, a.b.z)).length / l.length, fast = (a: (typeof shy)[0]): boolean => a.b.speed > SPEC[a.b.sp].walk * 1.2, runs = (l: typeof shy): number => l.filter(fast).length / l.length;
  let now: (typeof log)[0] | null = null, was = -1, left = new Map<number, number>(), under = new Set<number>(); const fair: number[] = [];
  for (let i = 0; i < T(280) || w.tick < was + SHOWER + T(15); i++) {
    w.step(); w.drain(); const r = w.rain; if (r && r.t !== was) { was = r.t; log.push((now = { dry: [], run: [], lovers: [], out: [], first: [] })); left = new Map(); under = new Set(); for (const a of shy) if (roofOver(w.map, a.b.sp, a.b.x, a.b.z)) under.add(a.id); }
    if (!w.rain && w.tick > T(5) && (!now || w.tick - was > SHOWER + T(14))) fair.push(runs(love));
    if (!now) continue; const t = w.tick - was;
    if (t >= 0 && t < SHOWER + T(14)) { now.dry.push(dry()); now.run.push(runs(shy)); now.lovers.push(runs(love)); }
    if (t > 0 && t < T(8)) for (const a of shy) if (!under.has(a.id) && fast(a)) { under.add(a.id); now.first.push(t); }
    if (t === SHOWER) left = new Map(shy.filter((a) => roofOver(w.map, a.b.sp, a.b.x, a.b.z)).map((a) => [a.id, a.b.x * 1000 + a.b.z])); if (t > SHOWER) for (const a of shy) if (left.has(a.id) && !roofOver(w.map, a.b.sp, a.b.x, a.b.z)) { left.delete(a.id); now.out.push(t - SHOWER); }
  }
  it('most of those who mind it run for a roof within a few seconds, one after the other, and not everybody makes it', () => {
    expect(log.length).toBeGreaterThanOrEqual(3);
    for (const l of log) {
      expect(l.dry[0]).toBeLessThan(0.45); const top = Math.max(...l.dry.slice(0, T(10))); expect(top).toBeGreaterThan(0.5); expect(top).toBeLessThan(0.95); expect(Math.max(...l.run.slice(0, T(5)))).toBeGreaterThan(0.25);
      // Not all in the same breath.
      const per = new Map<number, number>(); for (const t of l.first) per.set(t >> 2, (per.get(t >> 2) ?? 0) + 1); expect(Math.max(...per.values()) / l.first.length).toBeLessThan(0.3);
    }
  });
  it('the few who do not mind it are the same ones every time, and a person who stays out twice is one of them', () => {
    const w = new World(getMap(2), 21, 'spring', RULES.spring); w.populate(100); w.startHunt(T(560)); const stayed = new Map<number, number[]>(), mine = w.animals.filter((a) => !(WET & (1 << a.b.sp))); let n = 0, was = -1;
    for (let i = 0; i < T(560) && n < 5; i++) { w.step(); w.drain(); if (w.rain && w.rain.t !== was && w.tick === w.rain.until - 1) { was = w.rain.t; n++; for (const a of mine) if (!roofOver(w.map, a.b.sp, a.b.x, a.b.z)) stayed.set(a.id, [...(stayed.get(a.id) ?? []), n]); } }
    expect(n).toBe(5); const often = [...stayed.values()].filter((l) => l.length >= 4).length; expect(often).toBeGreaterThan(mine.length * 0.06);
  });
  it('whoever takes over an animal while it rains is in no hurry, and does not get up at once', () => {
    let moved = 0, of = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const t = new Table(NAMES.slice(0, 4), seed, { yard: 0, npcs: 10, season: 'spring', rules: RULES.spring }), { hs } = t.hunt(() => SHEEP); let n = 0; while (!t.r.world.wet && n++ < T(60)) t.run(1); t.run(30);
      for (const h of hs) { const a = t.r.world.actors.get(h.id)!; if (!a.animal || roofOver(t.r.world.map, SHEEP, a.animal.b.x, a.animal.b.z)) continue; t.r.world.away(h.id, true); if (!a.animal.mind) continue; of++; t.run(9); if (a.animal.b.speed > 0.1) moved++; }
    }
    expect(of).toBeGreaterThan(8); expect(moved).toBe(0);
  });
  it('ducks, geese, pigs and buffaloes carry on as in fair weather', () => { const mean = (l: number[]): number => l.reduce((p, q) => p + q, 0) / l.length, usual = mean(fair); for (const l of log) { const k = mean(l.lovers); expect(k, `${k.toFixed(3)} against ${usual.toFixed(3)}`).toBeLessThan(usual + 0.05); } });
  it('they come out again one by one', () => { for (const l of log) { expect(l.out.length).toBeGreaterThan(5); const s = l.out.sort((a, b) => a - b); expect(s.at(-1)! - s[0]).toBeGreaterThan(T(4)); const per = new Map<number, number>(); for (const t of s) per.set(Math.floor(t / 10), (per.get(Math.floor(t / 10)) ?? 0) + 1); expect(Math.max(...per.values()) / s.length).toBeLessThan(0.45); } });
  it('nobody is left standing about for the rest of the day', () => { expect(w.rain).toBeNull(); expect(shy.filter((a) => a.b.speed > 0.1).length / shy.length).toBeGreaterThan(0.2); });
});
