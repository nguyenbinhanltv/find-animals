// Where a frame's time goes, by function, in an online round with a big herd.
//   npx vite build --minify false --outDir dist/prof/public && cp dist/server.mjs dist/prof/ && node --import tsx tests/e2e/hot.ts [NPCs] [quality]
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { PROTOCOL } from '../../src/shared/protocol.ts';
import { act, launch, look, seat, sleep, until } from './lib.ts';

const PORT = 8923, [herd = '99', quality = 'high'] = process.argv.slice(2);
const p = spawn(process.execPath, ['dist/prof/server.mjs'], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', HERD: herd }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise<void>((ok) => p.stdout!.on('data', (d) => String(d).includes('http') && ok()));
const url = `http://127.0.0.1:${PORT}`, b = await launch(), s = await seat(b, url, 'P', { width: 1920, height: 1080 });
await act(s, 'host', 'P'); await until(s, "d.mode==='room' && d.me?.animal"); const code = new URL(s.page.url()).searchParams.get('room');
const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); ws.on('open', () => ws.send(JSON.stringify({ t: 'join', code, name: 'Q', v: PROTOCOL }))); ws.on('message', (d, bin) => { if (!bin && String(d).includes('"loading"')) ws.send('{"t":"loaded"}'); });
await until(s, 'd.players.length===2'); await act(s, 'start'); await until(s, "d.phase.phase==='prep'"); await act(s, 'pick', 3); await until(s, "d.phase.phase==='hunt'", 30_000);
await s.page.evaluate((q) => { const g = (window as any).game; g.p.ui.settings.quality = q; g.applyQuality(q); }, quality); await look(s, Math.PI, -0.12); await sleep(1000);
const c = await s.ctx.newCDPSession(s.page); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start');
const f0 = await s.page.evaluate('game.p.renderer.info.render.frame') as number; await sleep(6000); const f1 = await s.page.evaluate('game.p.renderer.info.render.frame') as number;
const { profile } = await c.send('Profiler.stop'); const nodes = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map<string, number>(), total = new Map<string, number>(), parent = new Map<number, number>();
for (const n of profile.nodes) for (const k of n.children ?? []) parent.set(k, n.id);
profile.samples!.forEach((id, i) => { const dt = profile.timeDeltas![i] / 1000, name = (n: number): string => { const q = nodes.get(n)!.callFrame; return `${q.functionName || '(anon)'}:${q.lineNumber}`; }; self.set(name(id), (self.get(name(id)) ?? 0) + dt); const seen = new Set<string>(); for (let n: number | undefined = id; n !== undefined; n = parent.get(n)) { const k = name(n); if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) ?? 0) + dt); } } });
const frames = f1 - f0, top = (m: Map<string, number>, n: number): string => [...m].filter(([k]) => !/^\((root|program|idle|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / frames).toFixed(3)} ${k}`).join('\n');
console.log(`${frames} frames, ${await s.page.evaluate('game.debug.animals.length')} animals, role ${await s.page.evaluate('game.debug.phase.role')}\n-- self, ms per frame\n${top(self, 22)}\n-- total\n${top(total, 40)}`);
ws.terminate(); p.stdout!.destroy(); p.kill(); void b.close(); setTimeout(() => process.exit(0), 1500);
