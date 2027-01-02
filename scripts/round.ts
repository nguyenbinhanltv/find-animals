// One round without a screen and without people: the real rules, and bots on both sides. For scripts/balance.ts and the tests.
import { BotFarmer, HiderMind, LOW, WISE, type FarmerStyle, type HiderStyle } from '../src/shared/bots.ts';
import { CHORE_WHO } from '../src/shared/chores.ts';
import { PREP_TICKS, sizeRule, TICK_RATE } from '../src/shared/constants.ts';
import { HAPS } from '../src/shared/happenings.ts';
import { getMap } from '../src/shared/map.ts';
import { Rng } from '../src/shared/math.ts';
import { FARMER_CARDS, HIDER_CARDS } from '../src/shared/protocol.ts';
import { huntFor, NO_RULES, type Season, type SeasonRules } from '../src/shared/season.ts';
import { ALL_SPECIES, type Species } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

/** Who plays whom, and when. `ignore`: who has not noticed what time of year it is. */
export interface Cell { players: number; hider: HiderStyle; farmer: FarmerStyle; season: Season; rules: SeasonRules; ignore: '' | 'farmer' | 'hiders' | 'both'; /** other values for WISE, for as long as this process lives */ knobs?: Record<string, number> }
export interface Stat { rounds: number; farmerWins: number; photos: number; dry: number; full: number; done: number; jobs: number; traces: number; theirs: number; caught: number; hiders: number; shots: number; misses: number; firstMs: number; firsts: number; growls: number; ticks: number }

export function round(c: Cell, seed: number, s: Stat): void {
  Object.assign(WISE, c.knobs);
  const rng = new Rng(seed), size = sizeRule(c.players), rule = { ...size, huntTicks: huntFor(size.huntTicks, c.rules) }, w = new World(getMap(rule.yard, c.rules.piles), rng.int(1e9), c.season, c.rules), blind = (who: string): boolean => c.ignore === who || c.ignore === 'both';
  w.populate(rule.npcs);
  const f = w.addActor('f', 'F', 'farmer', true, rule.film); f.card = rng.pick(FARMER_CARDS);
  const hs = Array.from({ length: c.players - 1 }, (_, i) => { const a = w.addActor('h' + i, 'H' + i, 'hider', true); a.card = rng.pick(HIDER_CARDS); return a; });
  const haps = process.env.HAPS === '0' ? [] : HAPS;
  w.share = haps.length ? rule.busy : rule.calm; w.deal(rule.chores);
  const suits = (k: keyof typeof CHORE_WHO): Species => rng.pick(ALL_SPECIES.filter((sp) => CHORE_WHO[k] & (1 << sp)));
  for (const a of hs) { const m = new HiderMind(rng.int(1e9), c.hider, !blind('hiders')); m.useCard = (x, z) => w.useCard(a.pid, x, z); w.spawn(a, c.hider === 'heap' ? rng.pick(ALL_SPECIES.filter((sp) => LOW & (1 << sp))) : suits((a.jobs.find((j) => j.k !== 'bells') ?? a.jobs[0]).k), undefined, m); }
  for (let i = 0; i < PREP_TICKS; i++) { w.step(); w.drain(); }
  w.startHunt(rule.huntTicks, haps);
  const bot = new BotFarmer(rng.int(1e9), c.farmer, rule.huntTicks, rule.film, blind('farmer') ? NO_RULES : c.rules);
  const from = w.tick; let evs: ReturnType<World['drain']> = [];
  const need = Math.min(rule.need, hs.length);
  const full = (): boolean => { const b = w.bar(); return b.done >= b.total; };
  while (w.tick - from < rule.huntTicks && w.got() < need && w.farmer!.film > 0 && !full()) {
    const a = bot.think(w.map, w.epoch, w.snapshotFor('f', false), w.eventsFor('f', evs), w.meFor('f', 'farmer'));
    w.input('f', a.msg); if (a.card) w.useCard('f'); if (a.grain) w.grain('f', a.grain.x, a.grain.z);
    w.step(); evs = w.drain();
    for (const e of evs) if (e.ev.e === 'growl') s.growls++; else if (e.ev.e === 'trace' && e.ev.k !== 'bike') s.traces++;
    for (const h of hs) { for (const n of h.news) if (n.k !== 'guard' && n.k !== 'mud' && n.k !== 'flock') s.theirs++; h.news.length = 0; h.notes.length = 0; }
  }
  const got = hs.filter((h) => h.caughtAt >= 0);
  s.rounds++; s.hiders += hs.length; s.caught += got.length; s.shots += w.farmer!.shots; s.misses += w.farmer!.misses; s.ticks += w.tick - from;
  const b = w.bar(); s.done += b.done; s.jobs += b.total;
  if (w.got() >= need) { s.farmerWins++; s.photos++; } else if (full()) s.full++; else if (w.farmer!.film <= 0) s.dry++; else s.farmerWins++;
  if (got.length) { s.firsts++; s.firstMs += ((Math.min(...got.map((g) => g.caughtAt)) - from) / TICK_RATE) * 1000; }
}

export const NONE: Stat = { rounds: 0, farmerWins: 0, photos: 0, dry: 0, full: 0, done: 0, jobs: 0, traces: 0, theirs: 0, caught: 0, hiders: 0, shots: 0, misses: 0, firstMs: 0, firsts: 0, growls: 0, ticks: 0 };
