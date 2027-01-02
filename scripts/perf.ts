// Frame cost of the busiest scene: 8 players, 100 NPCs, whole yard in view, 1920x1080, and then what the events add to
// it. About a minute and a half.
// Usage: node --import tsx scripts/perf.ts [NPCs instead of the usual 100]   (needs `npm run build`; SEASON=winter in front for another season than summer)
import { cpus } from 'node:os';
import WebSocket from 'ws';
import { PROTOCOL } from '../src/shared/protocol.ts';
import { HAPS, type HapKind } from '../src/shared/happenings.ts';
import { act, dbg, launch, look, seat, shot, sleep, strung, until } from '../tests/e2e/lib.ts';

const srv = await strung(8921, { HERD: process.argv[2] ?? '0' }), b = await launch();
const s = await seat(b, srv.url, 'Perf', { width: 1920, height: 1080 });
const cdp = await s.ctx.newCDPSession(s.page);
// tsx names the arrow functions it ships into the page with a helper the page does not have.
await s.page.evaluate('globalThis.__name = (f) => f');
const load = await s.page.evaluate(() => { const r = performance.getEntriesByType('resource') as PerformanceResourceTiming[], n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming; return { kb: (r.reduce((x, e) => x + e.encodedBodySize, 0) + n.encodedBodySize) / 1024, n: r.length + 1, top: r.sort((x, y) => y.encodedBodySize - x.encodedBodySize).slice(0, 6).map((e) => `${e.name.split('/').pop()} ${(e.encodedBodySize / 1024).toFixed(0)}`) }; });
const gpu = await s.page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2')!, e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) as string : '?'; });
await act(s, 'host', 'Perf'); await until(s, "d.mode==='room' && d.me?.animal"); const code = new URL(s.page.url()).searchParams.get('room');
for (let i = 0; i < 7; i++) { const ws = new WebSocket(`${srv.url.replace('http', 'ws')}/ws`); let q = 0, h = i, mv = 0; ws.on('open', () => ws.send(JSON.stringify({ t: 'join', code, name: `Bot ${i}`, v: PROTOCOL }))); ws.on('message', (d, bin) => { if (bin) { if (++q % 40 === 0) { h += Math.random() * 2 - 1; mv = Math.random() < 0.6 ? 64 : 2; } ws.send(JSON.stringify({ t: 'i', s: q, b: mv, m: h, y: 0, p: 0, v: 0, k: -1 })); return; } const m = JSON.parse(String(d)); if (m.t === 'phase' && m.phase === 'loading') ws.send('{"t":"loaded"}'); if (m.t === 'phase' && m.phase === 'prep') ws.send(JSON.stringify({ t: 'pick', sp: i % 10 })); }); }
// Nothing may happen in between: the rows would not be comparable.
const season = process.env.SEASON ?? 'summer'; await act(s, 'board', { events: false, match: false, season }); await until(s, `d.players.length===8 && !d.board.events && d.board.season==='${season}'`); await act(s, 'start'); await until(s, "d.phase.phase==='prep'"); await act(s, 'pick', 3); await until(s, "d.phase.phase==='hunt'", 25_000); await sleep(1000);
const role = await dbg(s, (d) => d.phase.role); await look(s, role === 'farmer' ? Math.PI : Math.PI, -0.12);

interface Row { quality: string; cpu: string; fps: number; p95: number; work: number; workP95: number; calls: number; tris: number; animals: number }
const rows: Row[] = [];
const set = async (quality: string, rate: number): Promise<void> => { await cdp.send('Emulation.setCPUThrottlingRate', { rate }); await s.page.evaluate((q) => { const g = (window as any).game; g.p.ui.settings.quality = q; g.applyQuality(q); }, quality); await sleep(900); };
const measure = (quality: string, rate: number, ms: number): Promise<Row> => s.page.evaluate(async ([quality, rate, ms]) => {
    const g = (window as any).game, o = g.frame.bind(g), work: number[] = [], gaps: number[] = []; let last = 0;
    g.frame = (t: number) => { if (last) gaps.push(t - last); last = t; const a = performance.now(); o(t); work.push(performance.now() - a); };
    await new Promise((r) => setTimeout(r, ms)); g.frame = o; const q = (a: number[], p: number) => a.sort((x, y) => x - y)[Math.floor(a.length * p)];
    return { quality, cpu: rate === 1 ? 'full' : `${rate}x slower`, fps: 1000 / (gaps.reduce((x, y) => x + y, 0) / gaps.length), p95: q(gaps, 0.95), work: q(work, 0.5), workP95: q(work, 0.95), calls: g.debug.stats.calls, tris: g.debug.stats.tris, animals: g.debug.animals.length };
  }, [quality, rate, ms] as const);
for (const rate of [1, 4]) for (const quality of ['high', 'medium', 'low']) { await set(quality, rate); rows.push(await measure(quality, rate, 4000)); if (rate === 1) await shot(s, `perf-${quality}`); }
// When each of them is at its busiest, and for how long it is looked at.
const PEAK: Partial<Record<HapKind, [number, number]>> = { three: [3600, 2200], ufo: [6500, 4000] }, more: (Row & { k: string })[] = []; await set('high', 1);
for (const k of HAPS) { await srv.pull({ play: k }); const [wait, ms] = PEAK[k] ?? [1500, 2500]; await sleep(wait); more.push({ k, ...await measure('high', 1, ms) }); if (k === 'ufo') await sleep(5000); }
console.log(`Device: ${cpus()[0].model.trim()}, ${gpu}\nScene: ${season}, ${rows[0].animals} animals, role ${role}, 1920x1080\nInitial load: ${(load.kb / 1024).toFixed(2)} MB over the wire in ${load.n} requests (${load.top.join(', ')} KB)\n`);
console.log('| quality | CPU | FPS | frame gap p95 ms | JS per frame p50 / p95 ms | draw calls | triangles |\n|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.quality} | ${r.cpu} | ${r.fps.toFixed(0)} | ${r.p95.toFixed(1)} | ${r.work.toFixed(1)} / ${r.workP95.toFixed(1)} | ${r.calls} | ${(r.tris / 1000).toFixed(0)}k |`);
console.log('\n| high, full CPU, during | FPS | frame gap p95 ms | JS per frame p50 / p95 ms | draw calls | triangles |\n|---|---|---|---|---|---|');
for (const r of [{ k: 'nothing', ...rows[0] }, ...more]) console.log(`| ${r.k} | ${r.fps.toFixed(0)} | ${r.p95.toFixed(1)} | ${r.work.toFixed(1)} / ${r.workP95.toFixed(1)} | ${r.calls} | ${(r.tris / 1000).toFixed(0)}k |`);
if (s.errors.length) console.log(s.errors.slice(0, 3).join('\n'));
await b.close(); srv.stop(); process.exit(0);
