// Strategy tournament. Plays headless rounds with the real rules and compares
//   hiders: still (freeze in place) vs perform (work the herd)
//   farmer: spray (photograph whatever is nearest) vs observe (wait for evidence)
// Bots are not people: this catches degenerate strategies, it does not prove the game is fun.
//   npm run balance -- [rounds per cell] [seconds per cell] [players, e.g. 4,7]
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { BotFarmer, HiderMind, type FarmerStyle, type HiderStyle } from '../src/shared/bots.ts';
import { PREP_TICKS, sizeRule, TICK_RATE } from '../src/shared/constants.ts';
import { getMap } from '../src/shared/map.ts';
import { Rng } from '../src/shared/math.ts';
import { FARMER_CARDS, HIDER_CARDS } from '../src/shared/protocol.ts';
import type { Species } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

interface Cell { players: number; hider: HiderStyle; farmer: FarmerStyle }
interface Stat { rounds: number; farmerWins: number; dry: number; caught: number; hiders: number; shots: number; misses: number; firstMs: number; firsts: number; growls: number; ticks: number }

function round(c: Cell, seed: number, s: Stat): void {
  const rng = new Rng(seed), rule = sizeRule(c.players), w = new World(getMap(rule.small), rng.int(1e9));
  w.populate(rule.npcs);
  const f = w.addActor('f', 'F', 'farmer', true, rule.film); f.card = rng.pick(FARMER_CARDS);
  const hs = Array.from({ length: c.players - 1 }, (_, i) => { const a = w.addActor('h' + i, 'H' + i, 'hider', true); a.card = rng.pick(HIDER_CARDS); return a; });
  for (const a of hs) { const m = new HiderMind(rng.int(1e9), c.hider); m.useCard = (x, z) => w.useCard(a.pid, x, z); w.spawn(a, rng.int(4) as Species, undefined, m); }
  for (let i = 0; i < PREP_TICKS; i++) { w.step(); w.drain(); }
  w.startHunt();
  const bot = new BotFarmer(rng.int(1e9), c.farmer, rule.huntTicks, rule.film);
  const from = w.tick; let evs: ReturnType<World['drain']> = [];
  const need = Math.min(rule.need, hs.length);
  while (w.tick - from < rule.huntTicks && w.got() < need && w.farmer!.film > 0) {
    const a = bot.think(w.map, w.epoch, w.snapshotFor('f', false), w.eventsFor('f', evs), w.meFor('f', 'farmer'));
    w.input('f', a.msg); if (a.card) w.useCard('f'); if (a.grain) w.grain('f', a.grain.x, a.grain.z);
    w.step(); evs = w.drain();
    for (const e of evs) if (e.ev.e === 'growl') s.growls++;
  }
  const got = hs.filter((h) => h.caughtAt >= 0);
  s.rounds++; s.hiders += hs.length; s.caught += got.length; s.shots += w.farmer!.shots; s.misses += w.farmer!.misses; s.ticks += w.tick - from;
  if (w.got() >= need) s.farmerWins++; else if (w.farmer!.film <= 0) s.dry++;
  if (got.length) { s.firsts++; s.firstMs += ((Math.min(...got.map((g) => g.caughtAt)) - from) / TICK_RATE) * 1000; }
}

const arg = process.argv.slice(2);
if (arg[0] === '--cell') {
  const c = JSON.parse(arg[1]) as Cell, s: Stat = { rounds: 0, farmerWins: 0, dry: 0, caught: 0, hiders: 0, shots: 0, misses: 0, firstMs: 0, firsts: 0, growls: 0, ticks: 0 };
  const until = Date.now() + Number(arg[4] ?? 20) * 1000;
  for (let i = 0; i < Number(arg[2]) && Date.now() < until; i++) round(c, Number(arg[3]) + i * 7919, s);
  console.log(JSON.stringify(s));
} else {
  const rounds = Number(arg[0] ?? 24), cells: Cell[] = [];
  for (const players of (arg[2] ?? '2,4,7').split(',').map(Number)) for (const hider of ['still', 'perform'] as const) for (const farmer of ['spray', 'observe'] as const) cells.push({ players, hider, farmer });
  const self = fileURLToPath(import.meta.url), jobs = cells.map((c, i) => ({ c, i })), rows: string[][] = [];
  const isBundle = self.endsWith('.mjs');
  const one = (c: Cell, i: number): Promise<void> => new Promise((done, bad) => {
    const p = spawn(process.execPath, [...(isBundle ? [] : ['--import', 'tsx']), self, '--cell', JSON.stringify(c), String(rounds), String(1000 + i * 100003), arg[1] ?? '20'], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = ''; p.stdout.on('data', (d) => { out += d; });
    p.on('close', (code) => {
      if (code) { bad(new Error(`cell ${i} failed`)); return; }
      const s = JSON.parse(out) as Stat;
      rows[i] = [String(c.players), c.hider, c.farmer, String(s.rounds), `${Math.round((100 * s.farmerWins) / s.rounds)}%`, `${Math.round((100 * s.dry) / s.rounds)}%`, `${Math.round((100 * s.caught) / s.hiders)}%`, (s.shots / s.rounds).toFixed(1), s.shots ? `${Math.round((100 * (s.shots - s.misses)) / s.shots)}%` : '-', s.firsts ? `${Math.round(s.firstMs / s.firsts / 1000)}s` : '-', (s.growls / (s.ticks / TICK_RATE / 60)).toFixed(1)];
      done();
    });
  });
  // Leave cores for whatever else the machine is doing.
  await Promise.all(Array.from({ length: Math.max(2, Math.min(5, availableParallelism() - 4)) }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await one(j.c, j.i); }));
  const head = ['players', 'hiders', 'farmer', 'rounds', 'farmer wins', 'out of film', 'hiders caught', 'shots/round', 'accuracy', 'first catch', 'growls/min'];
  const wd = head.map((h, k) => Math.max(h.length, ...rows.map((r) => r[k].length)));
  for (const r of [head, wd.map((n) => '-'.repeat(n)), ...rows]) console.log('| ' + r.map((v, k) => v.padEnd(wd[k])).join(' | ') + ' |');
}
