// npm run loadtest: one full room (8 people, 100 NPCs) over real sockets with simulated lag.
// Half the table has a good line, half has bad Wi-Fi. Takes about a minute.
//   npm run loadtest -- [seconds] [NPCs instead of the usual 100, 0 = usual] [how many talk without ever stopping]   (SEASON=winter in front for another season than summer)
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import WebSocket from 'ws';
import { Predictor } from '../src/client/predict.ts';
import { Timeline, type RenderAnimal } from '../src/client/timeline.ts';
import { getMap } from '../src/shared/map.ts';
import { Rng } from '../src/shared/math.ts';
import { Props, type Trace } from '../src/shared/props.ts';
import { B, decodeSnapshot, PROTOCOL, type InputMsg, type MeMsg, type PhaseMsg, type ServerMsg, type Snapshot } from '../src/shared/protocol.ts';
import { Act, ALL_SPECIES, SPEC } from '../src/shared/species.ts';
import { packUp } from '../src/shared/voice.ts';

const PORT = Number(process.env.PORT ?? 8955), SECONDS = Number(process.argv[2] ?? 35), TALKERS = Number(process.argv[4] ?? 0);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
interface Line { name: string; base: number; jitter: number; stallEvery: number; stall: number }
const GOOD: Line = { name: 'fibre 15±4 ms', base: 15, jitter: 4, stallEvery: 0, stall: 0 }, BAD: Line = { name: 'wifi 60±35 ms + stalls', base: 60, jitter: 35, stallEvery: 6000, stall: 220 };

/** In-order delivery with jitter, like TCP. */
class Pipe { private free = 0; private nextStall: number; constructor(private l: Line, private r: Rng) { this.nextStall = performance.now() + l.stallEvery; }
  push(f: () => void): void { const now = performance.now(); let at = now + this.l.base + this.r.range(-1, 1) * this.l.jitter; if (this.l.stallEvery && now > this.nextStall) { at += this.l.stall; this.nextStall = now + this.l.stallEvery * this.r.range(0.6, 1.4); } this.free = Math.max(this.free, at); setTimeout(f, this.free - now); } }

class Fake {
  ws: WebSocket; tl = new Timeline(); props = new Props(getMap(1)); me$ = new Predictor(this.props); rng: Rng; code = ''; ph: PhaseMsg | null = null; me: MeMsg | null = null; list: RenderAnimal[] = [];
  up: Pipe; down: Pipe; bytes = 0; text = 0; haps: string[] = []; gaps: number[] = []; errs: number[] = []; jumps = 0; frames = 0; queue: number[] = []; private lastAt = 0; private heading = 0; private gait = 1; private until = 0; private act = 0; private old = new Map<number, { x: number; z: number; act: number }>();
  constructor(hello: object, readonly line: Line, private readonly n: number) {
    this.rng = new Rng(n * 977 + 5); this.up = new Pipe(line, this.rng); this.down = new Pipe(line, this.rng);
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); this.ws.binaryType = 'arraybuffer'; this.ws.on('open', () => this.ws.send(JSON.stringify({ v: PROTOCOL, ...hello })));
    this.ws.on('message', (d, bin) => { const u = new Uint8Array(d as ArrayBuffer); if (bin) this.bytes += u.length; else this.text += u.length; this.down.push(() => { if (bin) this.snap(decodeSnapshot(u)); else this.msg(JSON.parse(Buffer.from(u).toString())); }); });
  }
  send(m: object): void { const s = JSON.stringify(m); this.up.push(() => { if (this.ws.readyState === 1) this.ws.send(s); }); }
  /** Everybody listens, some never shut up: 20 ms of Opus at 24 kbit/s are 60 bytes. */
  heard = 0; voice(code: string, token: string): void { const v = new WebSocket(`ws://127.0.0.1:${PORT}/voice`); v.on('open', () => v.send(JSON.stringify({ code, token }))); v.on('message', (d, bin) => { if (bin) this.heard += (d as Buffer).length; }); if (this.n > TALKERS) return; let seq = 0, due = performance.now(); setInterval(() => { for (const now = performance.now(); due < now; due += 20) if (v.readyState === 1) v.send(packUp(seq = (seq + 1) & 0xffff, false, new Uint8Array(60))); }, 20).unref(); }
  msg(m: ServerMsg): void {
    if (m.t === 'welcome') { this.code = m.code; if (TALKERS) this.voice(m.code, m.token); } if (m.t === 'me') this.me = m;
    if (m.t === 'phase') { if (m.phase === 'loading' && this.ph?.phase !== 'loading') { this.tl.reset(); this.me$.reset((this.props = new Props(getMap(m.yard)))); this.send({ t: 'loaded' }); } if (m.phase === 'prep' && m.role === 'hider') this.send({ t: 'pick', sp: this.rng.pick(ALL_SPECIES) }); this.ph = m; this.me$.epoch = m.epoch; this.me$.stepEnv.work = m.phase === 'hunt' || m.phase === 'lobby'; }
    if (m.t === 'ev') for (const e of m.list) if (e.e === 'trace') this.props.apply(e as Trace); else if (e.e === 'hap') this.haps.push(e.h.k);
  }
  snap(s: Snapshot): void { const now = performance.now(); if (this.lastAt) this.gaps.push(now - this.lastAt); this.lastAt = now; this.tl.push(s, now); const b = this.me$.error; this.me$.error = 0; this.me$.reconcile(s, this.tl.server(now)); if (this.ph?.phase === 'hunt') { if (this.me$.animal) this.errs.push(this.me$.error); this.queue.push(s.queue); } this.me$.error = Math.max(b, this.me$.error); }
  frame(dt: number): void {
    const now = performance.now(); this.tl.advance(now); this.list = this.tl.animals(this.list); this.me$.setNeighbors(this.list, this.me?.animal ?? 0, this.tl.farmer());
    if (now > this.until) { const r = this.rng.next(); this.gait = r < 0.35 ? 0 : r < 0.9 ? 1 : 2; this.act = this.gait === 0 && this.rng.chance(0.5) ? this.rng.pick([B.act1, B.act2, B.use, B.use]) : 0; this.heading += this.rng.range(-0.5, 0.5); this.until = now + this.rng.range(900, 3500); }
    if (this.ph?.phase !== 'hunt' && this.ph?.phase !== 'prep') return;
    this.me$.update(dt, this.tl.server(now), this.tl.view, (s, v): InputMsg => ({ t: 'i', s, b: (this.gait ? B.move : 0) | (this.gait === 2 ? B.run : 0) | this.act, m: this.heading, y: this.heading, p: 0, v, k: -1 }), (m) => this.send(m), { animals: this.list, clouds: [] });
    if (this.ph.phase !== 'hunt') return;
    this.frames++;
    for (const a of this.list) { const o = this.old.get(a.id); if (o && o.act === a.act && a.act !== Act.Hop && a.act !== Act.Burrow && Math.hypot(a.x - o.x, a.z - o.z) > SPEC[a.sp].run * 1.35 * dt + 0.06) this.jumps++; this.old.set(a.id, { x: a.x, z: a.z, act: a.act }); }
  }
}
const pct = (a: number[], q: number): number => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0; };
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

const srv = spawn(process.execPath, [`${process.env.DIST ?? 'dist'}/server.mjs`], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', HERD: process.argv[3] ?? '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise<void>((ok) => srv.stdout!.on('data', (d) => String(d).includes('http') && ok()));
const host = new Fake({ t: 'create', name: 'P1' }, GOOD, 1); while (!host.code) await sleep(20);
const all = [host]; for (let i = 2; i <= 8; i++) all.push(new Fake({ t: 'join', code: host.code, name: `P${i}` }, i % 2 ? GOOD : BAD, i));
// A bystander on loopback records what the server itself says every tick.
const truth: Snapshot[] = []; const SEASON = process.env.SEASON ?? 'summer'; await sleep(600); host.send({ t: 'board', b: { season: SEASON } }); host.send({ t: 'start' });
let last = performance.now(), stop = false; (function spin() { const n = performance.now(), dt = (n - last) / 1000; last = n; for (const f of all) f.frame(dt); if (!stop) setTimeout(spin, 14); })();
const seer = all.find((f) => f.line === GOOD)!; const orig = seer.snap.bind(seer), known = new Map<number, Snapshot['animals'][number]>();
// A snapshot only mentions news, so put it on top of what was known.
seer.snap = (s) => { if (seer.ph?.phase === 'hunt') { for (const a of s.animals) known.set(a.id, a); truth.push({ ...s, animals: [...known.values()] }); } orig(s); };
while (host.ph?.phase !== 'hunt') await sleep(50);
for (const f of all) { f.bytes = f.text = f.heard = 0; f.gaps = []; f.errs = []; } const t0 = performance.now(); let peak = 0;
for (let i = 0; i < SECONDS; i++) { await sleep(1000); const h = await (await fetch(`http://127.0.0.1:${PORT}/health`)).json() as { load: number }; peak = Math.max(peak, h.load); }
const secs = (performance.now() - t0) / 1000;

// Hesitation: speed more than halves and recovers within a quarter second. That would be a tell.
const owners = new Map(all.filter((f) => f.me?.animal).map((f) => [f.me!.animal, f.line] as const)), group = (id: number): string => owners.get(id)?.name ?? 'NPC', hes = new Map<string, number>(), walk = new Map<string, number>();
for (let i = 5; i < truth.length; i++) for (const a of truth[i].animals) { const s = [0, 1, 2, 3, 4, 5].map((k) => truth[i - k].animals.find((o) => o.id === a.id)?.speed ?? -1), g = group(a.id); if (s.some((v) => v < 0)) continue; if (s[0] > 0.3) walk.set(g, (walk.get(g) ?? 0) + 0.05); if (s[5] > 0.5 && s[0] > s[5] * 0.8 && Math.min(...s.slice(1, 5)) < s[5] * 0.5) hes.set(g, (hes.get(g) ?? 0) + 1); }

console.log(`# Load test: ${all.length} players, ${(truth.at(-1)?.animals.length ?? 0) - owners.size} NPCs, ${secs.toFixed(0)} s\nCPU ${cpus()[0].model.trim()}, Node ${process.version}\n\nserver tick load ${(peak * 100).toFixed(1)} % of one core's 50 ms budget (peak)\nseason: ${host.ph?.season}\nmeanwhile: ${host.haps.join(', ') || 'nothing, the first event comes after about 25 s'}\n`);
console.log('| line | down KB/s | snapshot gap p50/p95/max ms | correction p50/p95/max cm | server queue mean | visible jumps/min |\n|---|---|---|---|---|---|');
for (const l of [GOOD, BAD]) { const g = all.filter((f) => f.line === l), gaps = g.flatMap((f) => f.gaps), errs = g.flatMap((f) => f.errs).map((e) => e * 100); console.log(`| ${l.name} | ${(mean(g.map((f) => f.bytes + f.text)) / secs / 1024).toFixed(1)} | ${[pct(gaps, 0.5), pct(gaps, 0.95), Math.max(...gaps)].map((v) => v.toFixed(0)).join(' / ')} | ${[pct(errs, 0.5), pct(errs, 0.95), Math.max(...errs)].map((v) => v.toFixed(1)).join(' / ')} | ${mean(g.flatMap((f) => f.queue)).toFixed(2)} | ${(g.reduce((n, f) => n + f.jumps, 0) / g.length / secs * 60).toFixed(1)} |`); }
console.log('\n| who | hesitations per minute of walking |\n|---|---|'); for (const [g, w] of walk) console.log(`| ${g} | ${((hes.get(g) ?? 0) / w * 60).toFixed(2)} |`);
if (TALKERS) { const kb = all.map((f) => f.heard / secs / 1024); console.log(`\n${TALKERS} talking at once: ${mean(kb).toFixed(1)} KB/s of voices per listener on average, ${Math.max(...kb).toFixed(1)} at most, ${kb.reduce((x, y) => x + y, 0).toFixed(0)} KB/s for the table`); }
stop = true; for (const f of all) f.ws.close(); srv.stdout!.destroy(); srv.kill(); setTimeout(() => process.exit(0), 200);
