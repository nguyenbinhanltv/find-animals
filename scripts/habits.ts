// The herd through the year, without a screen: who is at the places of the season and for how long, whether the work that real
// animals do stays what it was, whether anybody gets stuck, and what becomes of everybody when it rains.
//   node --import tsx scripts/habits.ts [rounds, 4] [yard 0-2, or all] [NPCs, as many as belong there] [season, or all]
// The base is the same round in summer with all rules off.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { sizeRule, T } from '../src/shared/constants.ts';
import { CROWD, nooks, roofOver } from '../src/shared/habits.ts';
import { HAPS, WET } from '../src/shared/happenings.ts';
import { getMap, YARDS, type SpotKind, type Yard } from '../src/shared/map.ts';
import { dist, Rng } from '../src/shared/math.ts';
import { NO_RULES, RULES, SEASONS, type Season } from '../src/shared/season.ts';
import { Act, ALL_SPECIES, SPECIES_KEYS } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

const PLAYERS = [2, 5, 8], KINDS = ['egg', 'hole', 'rope', 'post', 'latch', 'bubbles', 'heap', 'wagon', 'bell', 'trap'] as const;
/** So many times more errands than usual: otherwise it takes a hundred rounds to see anything. */
const BUSY = Number(process.env.BUSY ?? 1);
interface Sum { rounds: number; ticks: number; all: number[]; at: number[]; /** most of the herd at once */ top: number; traces: Record<string, number>; /** errands begun, by kind, and how many there were to do */ jobs: Record<string, number>; asked: number; growls: number; moving: number; rest: number; /** wants to walk and does not, longest (s) */ stuck: number; ms: number; heaps: number; /** dry ones among those who mind the rain: before, after 6 s, after 12 s */ dry: number[]; rains: number; door: number; lone: number; deaf: number }
const none = (): Sum => ({ rounds: 0, ticks: 0, all: ALL_SPECIES.map(() => 0), at: ALL_SPECIES.map(() => 0), top: 0, traces: {}, jobs: {}, asked: 0, growls: 0, moving: 0, rest: 0, stuck: 0, ms: 0, heaps: 0, dry: [0, 0, 0, 0], rains: 0, door: 0, lone: 0, deaf: 0 });
/** In one of the doors of the barn, or right before it. */
const inDoor = (x: number, z: number): boolean => (Math.abs(x + 14.15) < 1 && Math.abs(z + 2) < 1.5) || (Math.abs(x + 20) < 1.2 && Math.abs(z + 6.85) < 1);

export function round(yard: Yard, season: Season | 'base', seed: number, npcs: number, s: Sum): void {
  const rules = season === 'base' ? NO_RULES : RULES[season], size = sizeRule(PLAYERS[yard]), w = new World(getMap(yard, rules.piles), seed, season === 'base' ? 'summer' : season, rules), people = PLAYERS[yard] - 1;
  w.populate(npcs || size.npcs); for (let i = 0; i < people; i++) w.addActor('h' + i, 'H', 'hider', true); w.deal(size.chores); w.startHunt(size.huntTicks, HAPS);
  // The same errands at the same moments in every season. By the dice of the world each year would get others, and that alone is good for thirty per cent.
  type Inner = { errandEvery: number; errandAt: number; idle: SpotKind[] }; const plain = new World(getMap(yard), seed), dice = new Rng(seed), plan = plain as unknown as Inner; for (let i = 0; i < people; i++) plain.addActor('h' + i, 'H', 'hider', true); plain.deal(size.chores); plain.startHunt(size.huntTicks); (w as unknown as Inner).errandAt = Infinity; const every = plan.errandEvery / BUSY; let due = every * dice.range(0.3, 0.9);
  const give = w.errands.push.bind(w.errands), take = w.errands.splice.bind(w.errands); w.errands.push = (...k) => { s.asked += k.length; return give(...k); }; w.errands.splice = ((i: number, n: number) => { const k = take(i, n); for (const e of k) s.jobs[e] = (s.jobs[e] ?? 0) + 1; return k; }) as typeof w.errands.splice;
  for (let i = 0; i < people; i++) w.remove('h' + i);
  const shoves = new Map<number, { x: number; z: number; n: number }>(), t0 = performance.now(); s.rounds++; for (const a of w.animals) if (!a.mind!.cares) s.deaf++;
  for (let i = 0; i < size.huntTicks; i++) {
    if (i >= due) { w.errands.push(dice.pick(plan.idle)); due = i + every * dice.range(0.5, 1.5); } w.step(); s.ticks++;
    for (const e of w.drain()) if (e.ev.e === 'growl') s.growls++; else if (e.ev.e === 'trace') s.traces[e.ev.k] = (s.traces[e.ev.k] ?? 0) + 1;
    if (i % 5) continue;
    let here = 0;
    for (const a of w.animals) {
      const n = a.mind!.nook, b = a.b; s.all[b.sp]++; if (n) here++; if (n && (n.hole >= 0 ? nooks(w.map, 'hole') : [n]).some((q) => dist(q.x, q.z, b.x, b.z) < q.b + 1)) s.at[b.sp]++; if (b.speed > 0.1) s.moving++; if (b.act === Act.Rest) s.rest++;
      // Somebody whose keys say walk, on the same half metre.
      const q = (a.mind as unknown as { q: { k: string }[] }).q[0]?.k, p = shoves.get(a.id); if (q !== 'go' || b.act !== Act.None || !p || dist(p.x, p.z, b.x, b.z) > 0.5) shoves.set(a.id, { x: b.x, z: b.z, n: 0 }); else { p.n += 5; s.stuck = Math.max(s.stuck, p.n / T(1)); }
      if (inDoor(b.x, b.z) && b.speed < 0.1) s.door++;
    }
    s.top = Math.max(s.top, here / w.animals.length); s.heaps += w.map.leaves.length ? w.map.leaves.filter((l) => w.animals.some((a) => dist(a.b.x, a.b.z, l.x, l.z) < l.r)).length / w.map.leaves.length : 0;
    if (w.rain) { const shy = w.animals.filter((a) => !(WET & (1 << a.b.sp))), c = [T(-2), T(6), T(12), T(17)].findIndex((d) => Math.abs(w.tick - w.rain!.t - d) < 3); if (c >= 0) { s.dry[c] += shy.filter((a) => roofOver(w.map, a.b.sp, a.b.x, a.b.z)).length / shy.length; if (c === 1) s.rains++; } }
  }
  s.ms += performance.now() - t0;
}
const add = (a: Sum, b: Sum): void => { a.rounds += b.rounds; a.ticks += b.ticks; b.all.forEach((v, i) => (a.all[i] += v)); b.at.forEach((v, i) => (a.at[i] += v)); a.top = Math.max(a.top, b.top); for (const [k, v] of Object.entries(b.traces)) a.traces[k] = (a.traces[k] ?? 0) + v; for (const [k, v] of Object.entries(b.jobs)) a.jobs[k] = (a.jobs[k] ?? 0) + v; for (const k of ['asked', 'growls', 'moving', 'rest', 'ms', 'heaps', 'rains', 'door', 'deaf'] as const) a[k] += b[k]; a.stuck = Math.max(a.stuck, b.stuck); b.dry.forEach((v, i) => (a.dry[i] += v)); };

if (!isMainThread) {
  const { job, from, n, npcs } = workerData as { job: [Yard, Season | 'base']; from: number; n: number; npcs: number }, s = none(); for (let i = 0; i < n; i++) round(job[0], job[1], from + i * 7919, npcs, s); parentPort!.postMessage(s);
} else {
  const [ROUNDS = '4', YARD = 'all', NPCS = '0', SEASON = 'all'] = process.argv.slice(2), yards = YARD === 'all' ? YARDS : [Number(YARD) as Yard], years = (['base', ...SEASONS] as const).filter((s) => s === 'base' || SEASON === 'all' || s === SEASON);
  const todo = yards.flatMap((y) => years.flatMap((s) => Array.from({ length: Math.ceil(Number(ROUNDS) / 4) }, (_, i) => ({ job: [y, s] as [Yard, Season | 'base'], from: 100 + i * 4, n: Math.min(4, Number(ROUNDS) - i * 4), npcs: Number(NPCS) })))), out = new Map<string, Sum>();
  const one = (): Promise<void> => { const j = todo.shift(); if (!j) return Promise.resolve(); return new Promise<Sum>((ok, no) => new Worker(new URL(import.meta.url), { workerData: j, execArgv: process.execArgv }).on('message', ok).on('error', no)).then((s) => { const k = j.job.join(), o = out.get(k) ?? none(); add(o, s); out.set(k, o); return one(); }); };
  await Promise.all([one(), one(), one(), one()]);
  const pc = (v: number): string => `${Math.round(v * 100)}`;
  for (const y of yards) {
    const base = out.get(`${y},base`)!, per = (s: Sum, k: string): number => (s.traces[k] ?? 0) / s.rounds, kinds = KINDS.filter((k) => base.traces[k]);
    console.log(`\nYard ${y}, ${ROUNDS} rounds each. Most of the herd that may be at seasonal places at once: ${CROWD * 100} %.\n\n| % of its time at seasonal places | ${SPECIES_KEYS.join(' | ')} | all | most at once | never heard of it |\n|---|${SPECIES_KEYS.map(() => '---').join('|')}|---|---|---|`);
    for (const s of years) { const q = out.get(`${y},${s}`)!, n = q.all.reduce((a, b) => a + b, 0); console.log(`| ${s} | ${q.all.map((v, i) => pc(q.at[i] / v)).join(' | ')} | ${pc(q.at.reduce((a, b) => a + b, 0) / n)} | ${pc(q.top)} | ${pc(q.deaf / (n / (q.ticks / q.rounds / 5)))} |`); }
    console.log(`\n| traces of real animals a round, errands × ${BUSY} | ${kinds.join(' | ')} | all | growls/min | moving % | lying % | stuck s | in a barn door | heaps taken % | dry before / 6 s / 12 s / 17 s | ms/tick |\n|---|${kinds.map(() => '---').join('|')}|---|---|---|---|---|---|---|---|---|`);
    for (const s of years) { const q = out.get(`${y},${s}`)!, n = q.all.reduce((a, b) => a + b, 0), sum = (v: Sum): number => kinds.reduce((a, k) => a + per(v, k), 0); console.log(`| ${s} | ${kinds.map((k) => `${per(q, k).toFixed(2)}${s === 'base' ? '' : ` (${per(q, k) >= per(base, k) ? '+' : ''}${Math.round((per(q, k) / per(base, k) - 1) * 100)})`}`).join(' | ')} | ${sum(q).toFixed(1)} | ${(q.growls / (q.ticks / T(60))).toFixed(1)} | ${pc(q.moving / n)} | ${pc(q.rest / n)} | ${q.stuck.toFixed(1)} | ${(q.door / (q.ticks / 5)).toFixed(2)} | ${pc(q.heaps / (q.ticks / 5))} | ${q.rains ? q.dry.map((v) => pc(v / q.rains)).join(' / ') : ''} | ${(q.ms / q.ticks).toFixed(3)} |`); }
    const jobs = Object.keys(base.jobs).sort(), of = (s: Sum, k: string): number => (s.jobs[k] ?? 0) / s.rounds;
    console.log(`\n| errands begun a round | ${jobs.join(' | ')} | all | of those there were |\n|---|${jobs.map(() => '---').join('|')}|---|---|`);
    for (const s of years) { const q = out.get(`${y},${s}`)!, n = jobs.reduce((a, k) => a + of(q, k), 0); console.log(`| ${s} | ${jobs.map((k) => `${of(q, k).toFixed(2)}${s === 'base' ? '' : ` (${of(q, k) >= of(base, k) ? '+' : ''}${Math.round((of(q, k) / of(base, k) - 1) * 100)})`}`).join(' | ')} | ${n.toFixed(1)} | ${pc((n * q.rounds) / q.asked)} % |`); }
  }
}
