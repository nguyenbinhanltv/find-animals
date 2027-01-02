// How crowded a day on the farm is: does anything come together, how long is it quiet in between, and how thick does the herd stand?
//   node --import tsx scripts/day.ts <rounds> [players] [seconds of a round] [first seed]
// With players = 0 only the calendar is looked at, in a yard where time passes and nobody moves: a thousand rounds of that take a minute.
import { HiderMind } from '../src/shared/bots.ts';
import { sizeRule, T } from '../src/shared/constants.ts';
import { GEESE_LAST, HAPS, LEFTOVERS } from '../src/shared/happenings.ts';
import { getMap } from '../src/shared/map.ts';
import { dist, Rng } from '../src/shared/math.ts';
import { RULES, SEASONS, THUNDER } from '../src/shared/season.ts';
import { ALL_SPECIES } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

const [rounds = 40, players = 0, secs = 480, first = 1] = process.argv.slice(2).map(Number);
let things = 0, together = 0, least = Infinity, most = 0, crowd = 0, thick = 0, looks = 0;
for (let seed = first; seed < first + rounds; seed++) {
  const rng = new Rng(seed), season = SEASONS[seed % 4], size = sizeRule(players || 2), w = new World(getMap(players ? size.yard : 0, RULES[season].piles), rng.int(1e9), season, RULES[season]);
  w.populate(players ? size.npcs : 10);
  if (players) { w.addActor('f', 'F', 'farmer', true, 9); const hs = Array.from({ length: players - 1 }, (_, i) => w.addActor('h' + i, 'H', 'hider', true)); w.share = size.busy; w.deal(size.chores); for (const a of hs) { const m = new HiderMind(rng.int(1e9), 'perform', true); m.useCard = () => false; w.spawn(a, rng.pick(ALL_SPECIES), undefined, m); } }
  w.startHunt(T(secs), HAPS); let free = -Infinity;
  for (let i = 0; i < T(secs); i++) {
    if (players) w.step(); else w.show.step(++w.tick);
    for (const { ev } of w.drain()) {
      const [from, to] = ev.e === 'hap' ? [ev.h.t, ev.h.until + (ev.h.k === 'heap' ? LEFTOVERS : 0)] : ev.e === 'rain' ? [ev.t - THUNDER, ev.until] : ev.e === 'geese' ? [w.tick, w.tick + GEESE_LAST] : [0, 0];
      if (!to) continue;
      things++; if (from <= free) together++; if (Number.isFinite(free)) { least = Math.min(least, from - free); most = Math.max(most, from - free); } free = to;
    }
    for (const a of w.actors.values()) a.news.length = a.notes.length = 0;
    if (!players || i % T(5) || i < T(20)) continue;
    const l = w.animals.filter((a) => a.caughtAt < 0); let top = 0; for (const a of l) { let n = 0; for (const b of l) if (dist(a.b.x, a.b.z, b.b.x, b.b.z) < 5) n++; top = Math.max(top, n); }
    looks++; crowd += top; if (top >= 15) thick++;
  }
}
console.log(`${rounds} rounds of ${secs} s: ${(things / rounds).toFixed(1)} things each, ${together} came together, ${(least / T(1)).toFixed(1)} to ${(most / T(1)).toFixed(1)} s of peace in between${looks ? ` | ${players} players: ${(crowd / looks).toFixed(1)} animals in the thickest crowd within 5 m, 15 or more ${Math.round((thick / looks) * 100)} % of the time` : ''}`);
