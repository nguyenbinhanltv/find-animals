// Strategy tournament. Plays headless rounds with the real rules and compares
//   hiders: still (freeze in place) vs perform (act like an animal and work through the list of chores) vs heap (lie in the leaves all round)
//   farmer: spray (photograph whatever is nearest) vs observe (wait for evidence) vs track (follow any fresh marks, photograph whoever is at the end)
//           vs hound (the same, but only marks that begin where something has just happened)
// Bots are not people: this catches degenerate strategies, it does not prove the game is fun.
//   npm run balance -- [rounds per cell] [seconds per worker and cell] [players, e.g. 4,7] [hiders: still,perform] [farmer: spray,observe]
// and, anywhere among them or as environment variables:
//   season=winter              the rules of that season. Without it: summer as it was before there were seasons
//   rules=off                  the season without its rules, for the base to compare with; or a list of those that count: rules=habits,frost
//   ignore=farmer|hiders|both  who has not noticed what time of year it is
//   knobs=morph:5,late:180     other values for WISE in src/shared/bots.ts, to try them without touching the file (times in ticks, 20 to the second)
//   workers=4                  how many at once (10 if there are that many cores)
//   npm run balance -- 100 season=winter        one to five minutes, depending on who else is using the machine
// A hundred rounds are good for 5 points either way, so two seasons can be 10 apart by luck alone. To turn a knob take 400.
//   from=200                    other rounds than the first 200, to add to an earlier run
//   npm run balance -- g8 | g9                  what has to hold before a rule may stay (docs/UPGRADE_PLAN.en.md, section 8)
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { WISE, type FarmerStyle, type HiderStyle } from '../src/shared/bots.ts';
import { TICK_RATE } from '../src/shared/constants.ts';
import { NO_RULES, RULES, SEASONS, type Season, type SeasonRules } from '../src/shared/season.ts';
import { NONE, round, type Cell, type Stat } from './round.ts';

const words = process.argv.slice(2), arg = words.filter((v) => !v.includes('=') && !/^g\d$/.test(v));
const opt = (k: string): string => words.find((v) => v.toLowerCase().startsWith(k + '='))?.slice(k.length + 1) ?? process.env[k.toUpperCase()] ?? '';
if (arg[0] === '--cell') {
  // A walking map is made once and not charged to the first round. Seeds belong to rounds, so it does not matter who plays them.
  const c = JSON.parse(arg[1]) as Cell, s: Stat = { ...NONE }, from = Number(arg[5] ?? 0);
  const until = Date.now() + Number(arg[4] ?? 20) * 1000;
  for (let i = from; i < from + Number(arg[2]) && Date.now() < until; i++) round(c, Number(arg[3]) + i * 7919, s);
  console.log(JSON.stringify(s));
} else {
  const test = words.find((v) => /^g\d$/.test(v)), rounds = Number(arg[0] ?? (test ? 100 : 24)), cells: Cell[] = [];
  const season = (opt('season') || (test === 'g8' ? 'winter' : test === 'g9' ? 'autumn' : 'summer')) as Season, off = opt('rules'), named = !!opt('season') || !!test;
  if (!SEASONS.includes(season)) throw new Error(`no such season: ${season}`);
  const rules: SeasonRules = !named || off === 'off' ? NO_RULES : off ? { ...NO_RULES, ...Object.fromEntries(off.split(',').map((k) => { if (!(k in NO_RULES)) throw new Error(`no such rule: ${k}`); return [k, true]; })) } : RULES[season];
  const knobs = Object.fromEntries(opt('knobs').split(',').filter(Boolean).map((k) => { const [n, v] = k.split(':'); if (!(n in WISE) || !Number.isFinite(Number(v))) throw new Error(`no such knob: ${k}. There are: ${Object.keys(WISE).join(', ')}`); return [n, Number(v)]; }));
  const hiders = arg[3] ?? (test === 'g8' ? 'perform' : test === 'g9' ? 'heap' : 'still,perform'), farmers = arg[4] ?? (test === 'g8' ? 'track' : test === 'g9' ? 'observe' : 'spray,observe');
  for (const players of (arg[2] ?? '2,4,7').split(',').map(Number)) for (const hider of hiders.split(',') as HiderStyle[]) for (const farmer of farmers.split(',') as FarmerStyle[]) cells.push({ players, hider, farmer, season, rules, ignore: opt('ignore') as Cell['ignore'], knobs });
  const self = fileURLToPath(import.meta.url), isBundle = self.endsWith('.mjs'), sums = cells.map((): Stat => ({ ...NONE }));
  // Leave cores for whatever else the machine is doing.
  const workers = Number(opt('workers')) || Math.max(2, Math.min(10, availableParallelism() - 2)), each = Math.max(4, Math.ceil((cells.length * rounds) / (workers * 3)));
  const first = Number(opt('from')) || 0, jobs = cells.flatMap((c, i) => Array.from({ length: Math.ceil(rounds / each) }, (_, k) => ({ c, i, from: first + k * each, n: Math.min(each, rounds - k * each) }))).sort((a, b) => b.c.players - a.c.players);
  const one = ({ c, i, from, n }: (typeof jobs)[number]): Promise<void> => new Promise((done, bad) => {
    const p = spawn(process.execPath, [...(isBundle ? [] : ['--import', 'tsx']), self, '--cell', JSON.stringify(c), String(n), String(1000 + i * 100003), arg[1] ?? '120', String(from)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => { if (code) { bad(new Error(`cell ${i} failed`)); return; } const s = JSON.parse(out) as Stat; for (const k of Object.keys(s) as (keyof Stat)[]) sums[i][k] += s[k]; done(); });
  });
  const began = Date.now();
  await Promise.all(Array.from({ length: workers }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await one(j); }));
  const pct = (a: number, b: number): string => `${Math.round((100 * a) / Math.max(1, b))}%`;
  const rows = cells.map((c, i) => { const s = sums[i]; return [String(c.players), c.hider, c.farmer, String(s.rounds), pct(s.farmerWins, s.rounds), pct(s.photos, s.rounds), pct(s.full, s.rounds), pct(s.dry, s.rounds), pct(s.done, s.jobs), pct(s.traces - s.theirs, s.traces), pct(s.caught, s.hiders), (s.shots / s.rounds).toFixed(1), s.shots ? pct(s.shots - s.misses, s.shots) : '-', s.firsts ? `${Math.round(s.firstMs / s.firsts / 1000)}s` : '-', (s.growls / (s.ticks / TICK_RATE / 60)).toFixed(1)]; });
  const head = ['players', 'hiders', 'farmer', 'rounds', 'farmer wins', 'by photos', 'chores full', 'out of film', 'chores done', 'innocent traces', 'hiders caught', 'shots/round', 'accuracy', 'first catch', 'growls/min'];
  const wd = head.map((h, k) => Math.max(h.length, ...rows.map((r) => r[k].length)));
  console.log(`${season}, rules: ${Object.entries(rules).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'}${opt('ignore') ? `, ignored by: ${opt('ignore')}` : ''}${opt('knobs') ? `, ${opt('knobs')}` : ''}. ${Math.round((Date.now() - began) / 1000)} s with ${workers} workers`);
  for (const r of [head, wd.map((n) => '-'.repeat(n)), ...rows]) console.log('| ' + r.map((v, k) => v.padEnd(wd[k])).join(' | ') + ' |');
  // What the plan asks for: whoever believes in marks and nothing else loses more often than not, and so does whoever spends the day in the leaves.
  if (test) { const ok = sums.map((s) => (test === 'g8' ? s.farmerWins / s.rounds < 0.5 : 1 - s.farmerWins / s.rounds < 0.1)); console.log(`${test.toUpperCase()}: ${test === 'g8' ? 'the Farmer who only follows marks wins less than half' : 'hiders who lie in a heap all round win less than one in ten'}: ${cells.map((c, i) => `${c.players} players ${ok[i] ? 'yes' : 'NO'}`).join(', ')}`); if (ok.includes(false)) process.exitCode = 1; }
}
