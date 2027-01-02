// What everything that can happen costs: time per tick of a full yard, and what one person is sent per second.
//   node --import tsx scripts/ticks.ts [NPCs instead of the usual 100] [days, 2 by default]   (SEASON=winter in front: with that season's rules, and in winter also what the marks in the frost cost a screen)
// Every day is lived through four times over and the quickest time of each tick counts, so that whatever else the machine
// is busy with does not show.
import { cpus } from 'node:os';
import { T, TICK_RATE } from '../src/shared/constants.ts';
import { HAPS, type HapKind } from '../src/shared/happenings.ts';
import { getMap } from '../src/shared/map.ts';
import { Rng } from '../src/shared/math.ts';
import { getNav, NAV_CLASSES } from '../src/shared/nav.ts';
import { B, type ClientMsg, type ServerMsg } from '../src/shared/protocol.ts';
import { Room, type Link, type Player } from '../src/shared/room.ts';
import { SEASONS, type Season } from '../src/shared/season.ts';
import { Act } from '../src/shared/species.ts';
import { MARK_LIFE, MARK_ROOM, Tracks } from '../src/shared/tracks.ts';

const NPCS = Number(process.argv[2] ?? 0) || 100, DAYS = Number(process.argv[3] ?? 2), AGAIN = 4, SEASON = (process.env.SEASON ?? 'summer') as Season; if (!SEASONS.includes(SEASON)) throw new Error(`no such season: ${SEASON}`);
/** What a screen does with its picture in winter: ms per tick, and how many marks there were at once. */
const frost = { took: [] as number[], most: 0 };
/** Somebody at the other end of a good line who only counts. */
class Scale implements Link { snaps = 0; words = 0; top = 0; private one = 0; p!: Player; send(m: ServerMsg): void { const n = Buffer.byteLength(JSON.stringify(m)); this.words += n; this.one += n; } snap(b: Uint8Array): void { this.snaps += b.length; this.one += b.length; } tick(): void { this.top = Math.max(this.top, this.one); this.one = 0; } clear(): void { this.snaps = this.words = this.top = this.one = 0; } }
const pct = (a: number[], q: number): number => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] ?? 0, mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
for (const c of NAV_CLASSES) getNav(getMap(2), c);

interface Row { world: number[]; room: number[]; hider: number[]; farmer: number[]; top: number }
const rows = new Map<HapKind | 'nothing', Row>();
for (let seed = 1; seed <= DAYS; seed++) {
  const best = new Map<string, Row>();
  for (let n = 0; n < AGAIN; n++) for (const [k, q] of day(seed)) { const o = best.get(k); if (!o) { best.set(k, q); continue; } o.world = o.world.map((v, i) => Math.min(v, q.world[i])); o.room = o.room.map((v, i) => Math.min(v, q.room[i])); }
  for (const [k, q] of best as Map<HapKind | 'nothing', Row>) { const o = rows.get(k); if (!o) rows.set(k, q); else { for (const l of ['world', 'room', 'hider', 'farmer'] as const) o[l].push(...q[l]); o.top = Math.max(o.top, q.top); } }
}
function day(seed: number): Map<HapKind | 'nothing', Row> {
  const rows = new Map<HapKind | 'nothing', Row>();
  const r = new Room('TICK', seed, null, (() => { let n = 0; return () => `t${++n}`; })(), { yard: 2, npcs: NPCS }), all: Scale[] = [], rng = new Rng(seed);
  for (let i = 0; i < 8; i++) { const s = new Scale(); s.p = r.join(`P${i}`, s) as Player; all.push(s); }
  r.handle(all[0].p, { t: 'board', b: { events: false, season: SEASON } } as ClientMsg); r.start(); for (const s of all) r.handle(s.p, { t: 'loaded' }); while (r.phase !== 'hunt') r.tick();
  const w = r.world, step = w.step.bind(w), f = all.find((s) => r.role(s.p) === 'farmer')!, h = all.find((s) => r.role(s.p) === 'hider')!, keys = all.map(() => ({ b: 0, m: 0, n: 0 })); let took = 0, s = 0; const marks = new Tracks();
  w.step = () => { const t = performance.now(); step(); took = performance.now() - t; };
  const run = (k: HapKind | 'nothing', ticks: number): void => {
    const row = rows.get(k) ?? { world: [], room: [], hider: [], farmer: [], top: 0 }; rows.set(k, row); h.clear(); f.clear();
    for (let i = 0; i < ticks; i++) {
      s++; all.forEach((a, n) => { const q = keys[n]; if (--q.n < 0) { q.n = 10 + rng.int(50); q.b = rng.pick([0, B.move, B.move, B.move | B.run, B.act1, B.act2]); q.m = rng.range(-3, 3); } r.handle(a.p, { t: 'i', s, b: a === f ? q.b & (B.move | B.run) : q.b, m: q.m, y: q.m, p: 0, v: w.tick, k: -1 }); });
      const t = performance.now(); r.tick(); row.room.push(performance.now() - t); row.world.push(took); h.tick(); f.tick();
      if (!w.rules.frost) continue; const now = [...w.herd()].filter((a) => a.act !== Act.Caught).map((a) => ({ key: a.id, x: a.x, z: a.z, y: a.y, swim: a.swim, act: a.act })), m = performance.now(); marks.step(w.tick, now); frost.took.push(performance.now() - m); if (i % 20 === 0) frost.most = Math.max(frost.most, marks.marks.filter((q) => q.t >= 0 && w.tick - q.t < MARK_LIFE).length);
    }
    row.hider.push((h.snaps + h.words) / (ticks / TICK_RATE)); row.farmer.push((f.snaps + f.words) / (ticks / TICK_RATE)); row.top = Math.max(row.top, h.top, f.top);
  };
  // The very first ticks measure the compiler.
  for (let i = 0; i < T(12); i++) r.tick();
  for (const k of ['nothing', ...rng.shuffle([...HAPS])] as const) {
    if (k === 'nothing') { run(k, T(15)); continue; }
    let q = null; for (let i = 0; i < 20 && !q; i++) q = w.show.play(k); if (!q) { console.log(`no ${k} today`); continue; } run(k, q.until - q.t + 1); for (let i = 0; i < T(3); i++) r.tick();
    // The evening has to be long enough for all of them.
    (r as unknown as { ends: number }).ends = w.tick + T(200);
  }
  return rows;
}
console.log(`${SEASON}, ${NPCS} NPCs and 8 people, ${DAYS} days, ${cpus()[0].model.trim()}, Node ${process.version}. A tick has 50 ms.\n\n| what happens | World.step mean / p50 / p99 / max ms | whole room mean / p99 ms | to one hider KB/s | to the Farmer KB/s | biggest tick KB |\n|---|---|---|---|---|---|`);
for (const [k, q] of rows) console.log(`| ${k} | ${mean(q.world).toFixed(2)} / ${pct(q.world, 0.5).toFixed(2)} / ${pct(q.world, 0.99).toFixed(2)} / ${Math.max(...q.world).toFixed(1)} | ${mean(q.room).toFixed(2)} / ${pct(q.room, 0.99).toFixed(2)} | ${(mean(q.hider) / 1024).toFixed(1)} | ${(mean(q.farmer) / 1024).toFixed(1)} | ${(q.top / 1024).toFixed(1)} |`);
if (frost.took.length) console.log(`\nMarks in the frost, on every screen and not on the server: ${mean(frost.took).toFixed(2)} ms a tick on average, p99 ${pct(frost.took, 0.99).toFixed(2)} ms; at most ${frost.most} at once, room for ${MARK_ROOM}.`);
