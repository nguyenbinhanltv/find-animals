// How evenly the herd is spread over the yard: the share of the animals in every area, divided by its share of the ground.
// Usage: npx tsx scripts/spread.ts [yard 0-2|all] [rounds] [seconds] [season] [first seed]
// An area is the ground that is nearer to one zone than to any other. 1.0 = as many animals as its size would suggest.
import { sizeRule, T } from '../src/shared/constants.ts';
import { getMap, YARDS, type Yard } from '../src/shared/map.ts';
import { RULES, type Season } from '../src/shared/season.ts';
import { spread } from '../src/shared/spread.ts';
import { World } from '../src/shared/world.ts';

const [which = 'all', rounds = '6', secs = '150', season = 'summer', first = '1'] = process.argv.slice(2);
for (const yard of which === 'all' ? YARDS : [Number(which) as Yard]) {
  const map = getMap(yard, RULES[season as Season].piles), sum = new Map<string, number>(), n = sizeRule([2, 5, 8][yard]).npcs; let crowd = 0, looks = 0;
  for (let seed = Number(first); seed < Number(first) + Number(rounds); seed++) {
    const w = new World(map, seed * 31, season as Season, RULES[season as Season]); w.populate(n); w.startHunt(T(Number(secs) + 60), []);
    for (let t = 1; t <= T(Number(secs)); t++) {
      w.step(); if (t % T(10)) continue;
      looks++; for (const [q, v] of spread(map, w.animals.map((a) => a.b))) sum.set(q.key, (sum.get(q.key) ?? 0) + v);
      crowd += Math.max(...w.animals.map((a) => w.animals.filter((o) => Math.hypot(o.b.x - a.b.x, o.b.z - a.b.z) < 5).length));
    }
  }
  console.log(`yard ${yard}, ${n} animals, ${season}: thickest crowd within 5 m ${(crowd / looks).toFixed(1)}`);
  console.log([...sum].map(([k, v]) => [k, v / looks] as const).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '));
}
