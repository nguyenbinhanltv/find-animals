// Strategy tournament. Plays headless rounds with the real rules and compares
//   hiders: still (freeze in place) vs perform (act like an animal and work through the list of chores)
//   farmer: spray (photograph whatever is nearest) vs observe (wait for evidence)
// Bots are not people: this catches degenerate strategies, it does not prove the game is fun.
//   npm run balance -- [rounds per cell] [seconds per cell] [players, e.g. 4,7] [hiders: still,perform] [farmer: spray,observe]
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { BotFarmer, HiderMind, type FarmerStyle, type HiderStyle } from '../src/shared/bots.ts';
import { PREP_TICKS, sizeRule, TICK_RATE } from '../src/shared/constants.ts';
import { getMap } from '../src/shared/map.ts';
import { HAPS } from '../src/shared/happenings.ts';
import { Rng } from '../src/shared/math.ts';
import { FARMER_CARDS, HIDER_CARDS } from '../src/shared/protocol.ts';
import { CHORE_WHO } from '../src/shared/chores.ts';
import { ALL_SPECIES, type Species } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

interface Cell { players: number; hider: HiderStyle; farmer: FarmerStyle }
interface Stat { rounds: number; farmerWins: number; photos: number; dry: number; full: number; done: number; jobs: number; traces: number; theirs: number; caught: number; hiders: number; shots: number; misses: number; firstMs: number; firsts: number; growls: number; ticks: number }

function round(c: Cell, seed: number, s: Stat): void {
  const rng = new Rng(seed), rule = sizeRule(c.players), w = new World(getMap(rule.yard), rng.int(1e9));
  w.populate(rule.npcs);
  const f = w.addActor('f', 'F', 'farmer', true, rule.film); f.card = rng.pick(FARMER_CARDS);
  const hs = Array.from({ length: c.players - 1 }, (_, i) => { const a = w.addActor('h' + i, 'H' + i, 'hider', true); a.card = rng.pick(HIDER_CARDS); return a; });
  const haps = process.env.HAPS === '0' ? [] : HAPS;
  w.share = haps.length ? rule.busy : rule.calm; w.deal(rule.chores);
  const suits = (k: keyof typeof CHORE_WHO): Species => rng.pick(ALL_SPECIES.filter((sp) => CHORE_WHO[k] & (1 << sp)));
  for (const a of hs) { const m = new HiderMind(rng.int(1e9), c.hider); m.useCard = (x, z) => w.useCard(a.pid, x, z); w.spawn(a, suits((a.jobs.find((j) => j.k !== 'bells') ?? a.jobs[0]).k), undefined, m); }
  for (let i = 0; i < PREP_TICKS; i++) { w.step(); w.drain(); }
  w.startHunt(rule.huntTicks, haps);
  const bot = new BotFarmer(rng.int(1e9), c.farmer, rule.huntTicks, rule.film);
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

const arg = process.argv.slice(2);
if (arg[0] === '--cell') {
  // A walking map is made once and not charged to the first round.
  const c = JSON.parse(arg[1]) as Cell, s: Stat = { rounds: 0, farmerWins: 0, photos: 0, dry: 0, full: 0, done: 0, jobs: 0, traces: 0, theirs: 0, caught: 0, hiders: 0, shots: 0, misses: 0, firstMs: 0, firsts: 0, growls: 0, ticks: 0 };
  const until = Date.now() + Number(arg[4] ?? 20) * 1000;
  for (let i = 0; i < Number(arg[2]) && Date.now() < until; i++) round(c, Number(arg[3]) + i * 7919, s);
  console.log(JSON.stringify(s));
} else {
  const rounds = Number(arg[0] ?? 24), cells: Cell[] = [];
  for (const players of (arg[2] ?? '2,4,7').split(',').map(Number)) for (const hider of (arg[3] ?? 'still,perform').split(',') as HiderStyle[]) for (const farmer of (arg[4] ?? 'spray,observe').split(',') as FarmerStyle[]) cells.push({ players, hider, farmer });
  const self = fileURLToPath(import.meta.url), jobs = cells.map((c, i) => ({ c, i })), rows: string[][] = [];
  const isBundle = self.endsWith('.mjs');
  const one = (c: Cell, i: number): Promise<void> => new Promise((done, bad) => {
    const p = spawn(process.execPath, [...(isBundle ? [] : ['--import', 'tsx']), self, '--cell', JSON.stringify(c), String(rounds), String(1000 + i * 100003), arg[1] ?? '20'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      if (code) { bad(new Error(`cell ${i} failed`)); return; }
      const s = JSON.parse(out) as Stat;
      rows[i] = [String(c.players), c.hider, c.farmer, String(s.rounds), `${Math.round((100 * s.farmerWins) / s.rounds)}%`, `${Math.round((100 * s.photos) / s.rounds)}%`, `${Math.round((100 * s.full) / s.rounds)}%`, `${Math.round((100 * s.dry) / s.rounds)}%`, `${Math.round((100 * s.done) / s.jobs)}%`, `${Math.round((100 * (s.traces - s.theirs)) / Math.max(1, s.traces))}%`, `${Math.round((100 * s.caught) / s.hiders)}%`, (s.shots / s.rounds).toFixed(1), s.shots ? `${Math.round((100 * (s.shots - s.misses)) / s.shots)}%` : '-', s.firsts ? `${Math.round(s.firstMs / s.firsts / 1000)}s` : '-', (s.growls / (s.ticks / TICK_RATE / 60)).toFixed(1)];
      done();
    });
  });
  // Leave cores for whatever else the machine is doing.
  await Promise.all(Array.from({ length: Math.max(2, Math.min(5, availableParallelism() - 4)) }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await one(j.c, j.i); }));
  const head = ['players', 'hiders', 'farmer', 'rounds', 'farmer wins', 'by photos', 'chores full', 'out of film', 'chores done', 'innocent traces', 'hiders caught', 'shots/round', 'accuracy', 'first catch', 'growls/min'];
  const wd = head.map((h, k) => Math.max(h.length, ...rows.map((r) => r[k].length)));
  for (const r of [head, wd.map((n) => '-'.repeat(n)), ...rows]) console.log('| ' + r.map((v, k) => v.padEnd(wd[k])).join(' | ') + ' |');
}
