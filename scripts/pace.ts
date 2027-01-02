// How fast do the hiders get through their lists, and how many chores and how many photos should be enough? One run answers for every number at once:
// the rounds are played on until the time is up, the film is gone or everybody is caught, and only afterwards is it asked who would have won with "enough" at 8, 9, 10...
//   node --import tsx scripts/pace.ts <players> <rounds> [season] [first seed] [chores each] [seconds of a hunt] [animals]
// HAPS=0 in the environment: a day without events.
import { BotFarmer, HiderMind } from '../src/shared/bots.ts';
import { CHORE_WHO } from '../src/shared/chores.ts';
import { PREP_TICKS, sizeRule, T } from '../src/shared/constants.ts';
import { HAPS } from '../src/shared/happenings.ts';
import { getMap } from '../src/shared/map.ts';
import { Rng } from '../src/shared/math.ts';
import { FARMER_CARDS, HIDER_CARDS } from '../src/shared/protocol.ts';
import { huntFor, RULES, type Season } from '../src/shared/season.ts';
import { ALL_SPECIES, type Species } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

const [players, rounds] = process.argv.slice(2).map(Number), season = (process.argv[4] || 'summer') as Season, [first = 1, each = 0, secs = 0, herd = 0] = process.argv.slice(5).map(Number);
const size = sizeRule(players), chores = each || size.chores, ticks = huntFor(secs ? T(secs) : size.huntTicks, RULES[season]), all = chores * (players - 1);
const suits = (rng: Rng, k: keyof typeof CHORE_WHO): Species => rng.pick(ALL_SPECIES.filter((sp) => CHORE_WHO[k] & (1 << sp)));
/** When the n-th chore was done, when the n-th hider was photographed, and when no film was left. */
const rows: { at: number[]; got: number[]; dry: number }[] = []; let caught = 0, growls = 0;
for (let seed = first; seed < first + rounds; seed++) {
  const rng = new Rng(seed), w = new World(getMap(size.yard, RULES[season].piles), rng.int(1e9), season, RULES[season]); w.populate(herd || size.npcs);
  const f = w.addActor('f', 'F', 'farmer', true, size.film); f.card = rng.pick(FARMER_CARDS);
  const hs = Array.from({ length: players - 1 }, (_, i) => { const a = w.addActor('h' + i, 'H' + i, 'hider', true); a.card = rng.pick(HIDER_CARDS); return a; });
  w.share = 1; w.deal(chores);
  for (const a of hs) { const m = new HiderMind(rng.int(1e9), 'perform'); m.useCard = (x, z) => w.useCard(a.pid, x, z); w.spawn(a, suits(rng, (a.jobs.find((j) => j.k !== 'bells') ?? a.jobs[0]).k), undefined, m); }
  for (let i = 0; i < PREP_TICKS; i++) { w.step(); w.drain(); }
  w.startHunt(ticks, process.env.HAPS === '0' ? [] : HAPS); const bot = new BotFarmer(rng.int(1e9), 'observe', ticks, size.film, RULES[season]), from = w.tick, row = { at: [] as number[], got: [] as number[], dry: Infinity }; let evs: ReturnType<World['drain']> = [];
  while (w.tick - from < ticks && row.got.length < hs.length && row.dry === Infinity) {
    const a = bot.think(w.map, w.snapshotFor('f', false), w.eventsFor('f', evs), w.meFor('f', 'farmer')); w.input('f', a.msg); if (a.card) w.useCard('f'); if (a.grain) w.grain('f', a.grain.x, a.grain.z);
    w.step(); evs = w.drain(); const t = w.tick - from; for (const e of evs) if (e.ev.e === 'growl') growls++;
    while (row.at.length < w.bar().done) row.at.push(t);
    while (row.got.length < w.got()) row.got.push(t);
    if (w.farmer!.film <= 0) row.dry = t;
    for (const h of hs) h.news.length = h.notes.length = 0;
  }
  caught += hs.filter((h) => h.caughtAt >= 0).length; rows.push(row);
}
const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length, pct = (n: number): string => `${Math.round(n * 100)}%`.padStart(4);
const wins = (n: number, need: number): number => mean(rows.map((r) => { const shot = r.got[need - 1] ?? Infinity, done = r.at[n - 1] ?? Infinity; return shot < Math.min(done, r.dry) || (shot === Infinity && done === Infinity && r.dry === Infinity) ? 1 : 0; }));
/** How many of them with the camera and not with the clock. */
const shots = (n: number, need: number): number => mean(rows.map((r) => ((r.got[need - 1] ?? Infinity) < Math.min(r.at[n - 1] ?? Infinity, r.dry) ? 1 : 0)));
const cut = [0.25, 0.5, 0.75, 1].map((k) => mean(rows.map((r) => r.at.filter((t) => t <= ticks * k).length)).toFixed(1)).join(' / ');
console.log(`${players} players, ${season}, ${chores} each = ${all}, ${ticks / T(1)} s, ${herd || size.npcs} animals, ${rounds} rounds: done after each quarter ${cut}; ${pct(caught / rounds / (players - 1))} caught, ${(growls / rounds).toFixed(0)} growls, ${pct(mean(rows.map((r) => (r.dry < Infinity ? 1 : 0))))} out of film`);
for (let need = Math.max(1, size.need - 1); need <= Math.min(size.need + 1, players - 1); need++) console.log(`   ${need === size.need ? '*' : ' '} ${need} photos: the Farmer wins (with photos) when enough is  ${Array.from({ length: all }, (_, i) => i + 1).filter((n) => n >= all * 0.6).map((n) => `${n}: ${pct(wins(n, need)).trim()} (${pct(shots(n, need)).trim()})`).join('  ')}`);
