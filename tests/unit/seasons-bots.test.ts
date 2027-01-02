// The machine players and the year: they use what they can see of a season, each of them can be told not to, and neither habit wins by itself.
import { describe, expect, it } from 'vitest';
import { NONE, round, type Cell, type Stat } from '../../scripts/round.ts';
import { dry } from '../../src/shared/habits.ts';
import { BotFarmer, HiderMind, LOW, WISE, type FarmerStyle } from '../../src/shared/bots.ts';
import { T } from '../../src/shared/constants.ts';
import { frosty } from '../../src/shared/frost.ts';
import { WET } from '../../src/shared/happenings.ts';
import { getMap, LEAF } from '../../src/shared/map.ts';
import { dist, yawTo } from '../../src/shared/math.ts';
import { getNav } from '../../src/shared/nav.ts';
import type { WorldEvent } from '../../src/shared/protocol.ts';
import { NO_RULES, RULES, type Season } from '../../src/shared/season.ts';
import { ALL_SPECIES, CAT, CHICKEN, DUCK, GOAT, RABBIT, SHEEP, type Species } from '../../src/shared/species.ts';
import { World, type Animal } from '../../src/shared/world.ts';
import { Stage } from './kit.ts';

/** The stage in a season, with the rules of that season. */
const farm = (season: Season, seed = 1): Stage => { const s = new Stage(2, seed), r = RULES[season]; s.w = new World(getMap(2, r.piles), seed, season, r); s.f = s.w.addActor('f', 'Farmer', 'farmer', true); return s; };
/** Lets the bot play the Farmer. `tell`: what it gets to hear besides. */
function hunt(s: Stage, bot: BotFarmer, n: number, each?: (i: number) => void, tell: WorldEvent[] = []): void {
  let evs: ReturnType<World['drain']> = [];
  for (let i = 0; i < n; i++) { each?.(i); const a = bot.think(s.w.map, s.w.epoch, s.w.snapshotFor('f', false), [...tell.splice(0), ...s.w.eventsFor('f', evs)], s.w.meFor('f', 'farmer')); s.w.input('f', a.msg); s.w.step(); evs = s.w.drain(); s.log.push(...evs.map((e) => e.ev)); }
}
/** What it thinks of somebody. */
const sus = (bot: BotFarmer, a: Animal): number => (bot as unknown as { mem: Map<number, { sus: number }> }).mem.get(a.id)?.sus ?? 0;

describe('a Farmer in winter', () => {
  /** A goat crosses the lawn before his eyes and stands still at the other end. Then he may go where he likes. */
  const goat = (style: FarmerStyle, heed: boolean, seed: number): { s: Stage; g: Animal } => {
    const s = farm('winter', seed); s.w.startHunt(); let go = true; const g = s.npc(GOAT, -44, 36, Math.PI / 2, () => (go ? { mx: 1, mz: 0 } : {})); s.place(-46, 33); let i = 0;
    const bot = new BotFarmer(seed, style, T(135), 9, heed ? RULES.winter : NO_RULES); hunt(s, bot, T(18), () => { go = i < T(5); if (i++ < T(5)) { s.place(-46, 33); s.w.farmer!.b.yaw = (bot as unknown as { yaw: number }).yaw = 1.2; } }); return { s, g };
  };
  it('follows fresh marks to whoever is at the end of them, if he believes in marks', () => {
    let hit = 0, blind = 0; for (let seed = 1; seed <= 6; seed++) { const a = goat('track', true, seed); if (a.s.shots().some((e) => e.id === a.g.id)) hit++; blind += goat('track', false, seed).s.shots().length; }
    expect(hit).toBeGreaterThanOrEqual(5); expect(blind).toBe(0); // and it was only a goat
  });
  it('goes to look where somebody has changed, but not at once', () => {
    const near = (heed: boolean): [number, number] => { let soon = 0, later = 0; for (let seed = 1; seed <= 10; seed++) {
      const s = farm('winter', seed); s.w.startHunt(); const at = { x: -32, z: 36 }; s.place(-46, 36); const bot = new BotFarmer(seed, 'observe', T(135), 9, heed ? RULES.winter : NO_RULES); let a = Infinity, b = Infinity;
      hunt(s, bot, WISE.stale, (i) => { const d = dist(s.w.farmer!.b.x, s.w.farmer!.b.z, at.x, at.z); if (i < WISE.late) a = Math.min(a, d); else b = Math.min(b, d); }, [{ e: 'morph', x: at.x, z: at.z, b: RABBIT } as WorldEvent]); if (a < 6) soon++; if (b < 6) later++; } return [soon, later]; };
    const [soon, later] = near(true), [, never] = near(false); expect(later).toBeGreaterThanOrEqual(7); expect(soon).toBeLessThanOrEqual(3); expect(never).toBeLessThan(later - 3);
  });
});

describe('a Farmer in autumn', () => {
  /** How many heaps he has looked into from close by within a minute and a half. */
  const looked = (heed: boolean, seed: number): number => {
    const s = farm('autumn', seed), seen = new Set<number>(), since = new Map<number, number>(); s.w.startHunt(); s.place(0, 10);
    hunt(s, new BotFarmer(seed, 'observe', T(135), 9, heed ? RULES.autumn : NO_RULES), T(90), () => { const f = s.w.farmer!.b; s.w.map.leaves.forEach((l, i) => { if (dist(f.x, f.z, l.x, l.z) < 2.2 && Math.abs(Math.atan2(Math.sin(yawTo(f.x, f.z, l.x, l.z) - f.yaw), Math.cos(yawTo(f.x, f.z, l.x, l.z) - f.yaw))) < 0.4) { since.set(i, (since.get(i) ?? 0) + 1); if (since.get(i)! > T(0.8)) seen.add(i); } }); });
    return seen.size;
  };
  it('looks into heaps from a metre and a half', () => { let a = 0, b = 0; for (let seed = 1; seed <= 5; seed++) { a += looked(true, seed); b += looked(false, seed); } expect(a).toBeGreaterThanOrEqual(8); expect(b).toBeLessThan(a / 2); });
  // Only the head of somebody in the middle sticks out, and that is where he has to point the lens.
  it.each([['hen', CHICKEN], ['duck', DUCK], ['cat', CAT], ['rabbit', RABBIT]] as const)('photographs the %s in a heap that he is sure of', (_, sp) => {
    let n = 0; for (let seed = 1; seed <= 6; seed++) { const s = farm('autumn', seed), l = s.w.map.leaves[seed], nav = getNav(s.w.map, 'farmer'), a = s.npc(sp, l.x, l.z, seed); s.w.startHunt(); const from = Array.from({ length: 16 }, (_, k) => ({ x: l.x + Math.sin(k * 0.4) * 5, z: l.z + Math.cos(k * 0.4) * 5 })).find((q) => nav.open(q.x, q.z))!; s.place(from.x, from.z);
      const bot = new BotFarmer(seed, 'observe', T(135), 9, RULES.autumn), mem = (bot as unknown as { mem: Map<number, { sus: number }> }).mem; hunt(s, bot, T(20), () => { const m = mem.get(a.id); if (m) m.sus = 30; }); if (s.shots().some((e) => e.id === a.id)) n++; }
    expect(n).toBeGreaterThanOrEqual(5);
  });
  it('goes to a heap that growls', () => {
    let n = 0; for (let seed = 1; seed <= 6; seed++) { const s = farm('autumn', seed), l = s.w.map.leaves[seed], nav = getNav(s.w.map, 'farmer'); let d = Infinity; s.w.startHunt(); const from = Array.from({ length: 16 }, (_, k) => ({ x: l.x + Math.sin(k * 0.4) * 9, z: l.z + Math.cos(k * 0.4) * 9 })).find((q) => nav.open(q.x, q.z))!; s.place(from.x, from.z);
      hunt(s, new BotFarmer(seed, 'observe', T(135), 9, RULES.autumn), T(9), () => { d = Math.min(d, dist(s.w.farmer!.b.x, s.w.farmer!.b.z, l.x, l.z)); }, [{ e: 'growl', x: l.x + 0.2, z: l.z } as WorldEvent]); if (d < 2) n++; }
    expect(n).toBeGreaterThanOrEqual(5);
  });
});

describe('a Farmer in the rain', () => {
  const tree = getMap(2).objects.filter((o) => o.kind === 'tree').find((o) => [[0, -1.5], [1.4, -0.6], [-1.4, -0.6], [4.5, -2], [0, -9]].every(([x, z]) => getNav(getMap(2), 'farmer').open(o.x + x, o.z + z)) && !dry(getMap(2), CHICKEN, o.x + 4.5, o.z - 2))!;
  /** Three stand under a tree and a hen does not. He is made to stand there and watch. What does he think of the hen and of the others, compared with a dry day? */
  const watch = (heed: boolean, under: number): { wet: number; dry: number } => {
    const s = farm('spring', 3); s.w.startHunt(); const all = [[0, -1.5], [1.4, -0.6], [-1.4, -0.6]].map(([x, z], i) => s.npc([SHEEP, GOAT, RABBIT][i] as Species, tree.x + x + (i < under ? 0 : 5), tree.z + z)), hen = s.npc(CHICKEN, tree.x + 4.5, tree.z - 2), bot = new BotFarmer(3, 'observe', T(135), 0, heed ? RULES.spring : NO_RULES), eye = { x: tree.x, z: tree.z - 9 };
    s.w.rain = { t: s.w.tick + 1, until: s.w.tick + T(18) }; 
    hunt(s, bot, T(12), () => { s.place(eye.x, eye.z); (bot as unknown as { yaw: number; target: number }).yaw = 0.15; (bot as unknown as { target: number }).target = 0; }, [{ e: 'rain', ...s.w.rain } as WorldEvent]);
    return { wet: sus(bot, hen), dry: Math.max(...all.slice(0, under).map((a) => sus(bot, a)), -99) };
  };
  it('notices who stays out while the others run for cover', () => {
    expect(tree).toBeDefined(); const a = watch(true, 3), b = watch(false, 3); expect(a.wet).toBeGreaterThan(b.wet + 2.5); expect(a.dry).toBeLessThanOrEqual(b.dry);
  });
  it('but thinks nothing of it if nobody has run', () => { expect(watch(true, 0).wet).toBeCloseTo(watch(false, 0).wet, 6); });
});

describe('hiders and the year', () => {
  /** Six friends and nobody else, for a minute of hunt. */
  const party = (season: Season, heed: boolean, seed: number, sp: (i: number) => Species, each: (s: Stage, i: number) => void, n = T(60)): Stage => {
    const s = farm(season, seed); const hs = Array.from({ length: 6 }, (_, i) => s.w.addActor('h' + i, 'H', 'hider', true)); s.w.deal(5); hs.forEach((h, i) => s.w.spawn(h, sp(i), undefined, new HiderMind(seed * 10 + i, 'perform', heed))); s.w.startHunt(); s.place(-46, -44); for (let i = 0; i < n; i++) { s.w.step(); s.w.drain(); each(s, i); } return s;
  };
  it('in winter they would rather walk where nothing stays behind', () => {
    const knobs = WISE as unknown as Record<string, number>, was = knobs.detour;
    const white = (detour: number): number => { knobs.detour = detour; let on = 0, all = 0; for (let seed = 1; seed <= 6; seed++) { const last = new Map<number, { x: number; z: number }>(); party('winter', true, seed, (i) => ((i * 3) % 10) as Species, (s) => { for (const a of s.w.animals) { const o = last.get(a.id); if (o) { const d = dist(o.x, o.z, a.b.x, a.b.z); if (d < 1) { all += d; if (frosty(a.b.x, a.b.z) >= 0.5) on += d; } } last.set(a.id, { x: a.b.x, z: a.b.z }); } }); } expect(all).toBeGreaterThan(400); return on / all; };
    const b = white(0), a = white(was); expect(a, `${a.toFixed(3)} against ${b.toFixed(3)}`).toBeLessThan(b - 0.015);
  });
  it('in autumn the small ones spend some time in the leaves, not all of it', () => {
    const inside = (heed: boolean): number => { let n = 0, all = 0; const low = ALL_SPECIES.filter((q) => LOW & (1 << q)); for (let seed = 1; seed <= 4; seed++) party('autumn', heed, seed, (i) => low[i % low.length]!, (s) => { for (const a of s.w.animals) { if (!(LOW & (1 << a.b.sp))) continue; all++; if (a.b.speed < 0.1 && s.w.map.leaves.some((l) => dist(l.x, l.z, a.b.x, a.b.z) < LEAF.r)) n++; } }); return n / all; };
    const a = inside(true), b = inside(false); expect(a, `${a.toFixed(3)} against ${b.toFixed(3)}`).toBeGreaterThan(b + 0.01); expect(a).toBeLessThan(0.5);
  });
  it('in the rain most of those who hate it run for a roof, and the others could not care less', () => {
    const knobs = WISE as unknown as Record<string, number>, was = knobs.alone;
    const dryOnes = (heed: boolean, alone = 999): number => { knobs.alone = alone; let n = 0, all = 0; for (let seed = 1; seed <= 5; seed++) { const s = party('spring', heed, seed, (i) => [CHICKEN, SHEEP, GOAT, RABBIT, CHICKEN, SHEEP][i] as Species, () => undefined, T(8)); s.w.rain = { t: s.w.tick + 1, until: s.w.tick + T(18) }; for (let i = 0; i < T(13); i++) { s.w.step(); s.w.drain(); } for (const a of s.w.animals) if (!(WET & (1 << a.b.sp))) { all++; if (dry(s.w.map, a.b.sp, a.b.x, a.b.z)) n++; } } knobs.alone = was; return n / all; };
    const a = dryOnes(true), b = dryOnes(false); expect(a, `${a.toFixed(3)} against ${b.toFixed(3)}`).toBeGreaterThan(0.3); expect(a).toBeGreaterThan(b + 0.15);
    // With nobody near who could wonder about it, a list is more important than dry feathers.
    const c = dryOnes(true, 0); expect(c, `${c.toFixed(3)} against ${a.toFixed(3)}`).toBeLessThan(a - 0.05);
  });
});

describe('a friend who would rather be a duck', () => {
  it('waits until it really pours: during the thunder everybody can hear it', () => {
    let soaked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const s = farm('spring', seed), hs = Array.from({ length: 6 }, (_, i) => s.w.addActor('h' + i, 'H', 'hider', true)); s.w.deal(5); hs.forEach((h, i) => s.w.spawn(h, [CHICKEN, SHEEP, GOAT][i % 3] as Species, undefined, new HiderMind(seed * 10 + i, 'perform', true))); s.w.startHunt(T(200)); s.place(-46, -44);
      const soak = (i: number): unknown => (hs[i].animal?.mind as unknown as { soak: unknown } | null)?.soak;
      for (let i = 0; i < T(60); i++) { const was = hs.map((_, k) => soak(k)); s.w.step(); s.w.drain(); hs.forEach((_, k) => { if (was[k] && !soak(k)) { soaked++; expect(s.w.wet).toBe(true); } }); }
    }
    expect(soaked).toBeGreaterThan(0);
  });
});

describe('no habit wins by itself', () => {
  // The small version. The big one with a hundred rounds per table: npm run balance -- g8, npm run balance -- g9.
  const play = (c: Partial<Cell> & Pick<Cell, 'season'>, n: number): Stat => { const s = { ...NONE }; for (let i = 0; i < n; i++) round({ players: 2, hider: 'perform', farmer: 'observe', rules: RULES[c.season], ignore: '', ...c }, 1000 + i * 7919, s); return s; };
  it('a Farmer who believes in marks and nothing else loses more often than not (G8)', () => { const s = play({ season: 'winter', farmer: 'track' }, 10); expect(s.shots).toBeGreaterThan(8); expect(s.farmerWins).toBeLessThan(5); });
  it('and whoever lies in a heap all round is found (G9)', () => { const s = play({ season: 'autumn', hider: 'heap', players: 4 }, 8); expect(s.rounds - s.farmerWins).toBeLessThanOrEqual(1);
    // The clock alone would beat them as well. He has to find some of them.
    expect(s.caught, `${s.caught} of ${s.hiders}`).toBeGreaterThanOrEqual(s.hiders * 0.2); });
});
