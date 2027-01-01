// Three rematches in one room, in two separate browsers. Looks for anything that piles up from round to round:
// bodies (seen or not), scene objects, GPU memory, page elements, listeners, game loops, clocks.
// Usage: npm run test:rematch -- [rounds, default 4]   (needs `npm run build`, about 40 seconds a round)
import assert from 'node:assert/strict';
import { sizeRule } from '../../src/shared/constants.ts';
import { act, bodyOf, dbg, launch, seat, serve, sleep, snapAt, until, walk, type Seat } from './lib.ts';

const ALL = sizeRule(2).npcs + 1, srv = await serve(8917), one = await launch(), two = await launch();
const a = await seat(one, srv.url, 'An'), b = await (async () => { await act(a, 'host', 'An'); await until(a, "d.mode==='room' && d.me?.animal"); const s = await seat(two, srv.url, 'Bình', undefined, `&room=${new URL(a.page.url()).searchParams.get('room')}`); await act(s, 'join', 'Bình', new URL(a.page.url()).searchParams.get('room')); return s; })();
await until(a, 'd.players.length===2'); await act(a, 'start');

interface Count { role: string; animals: number; ids: number; bodies: number; objects: number; geometries: number; textures: number; bones: number; dom: number; listeners: number; loops: number; clock: number; heapMB: number }
const cdp = new Map<Seat, Awaited<ReturnType<Seat['ctx']['newCDPSession']>>>();
for (const s of [a, b]) { const c = await s.ctx.newCDPSession(s.page); await c.send('Performance.enable'); cdp.set(s, c); }
async function count(s: Seat): Promise<Count> {
  await cdp.get(s)!.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.get(s)!.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const r = await s.page.evaluate(`(async () => {
    const g = window.game, d = g.debug, o = g.frame; let objects = 0, bodies = 0, frames = 0, rafs = 0, on = true;
    const rigs = new Set(); g.p.scene.traverse((x) => { objects++; if (x.isSkinnedMesh) { bodies++; if (x.skeleton.boneTexture) rigs.add(x.skeleton.boneTexture); } });
    g.frame = function (t) { frames++; return o.call(this, t); }; const tick = () => { rafs++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const t0 = performance.now(), s0 = d.server; await new Promise((r) => setTimeout(r, 2000)); on = false; g.frame = o;
    return { role: d.phase.role, animals: d.animals.length, ids: new Set(d.animals.map((x) => x.id)).size, bodies, objects, geometries: g.p.renderer.info.memory.geometries, textures: g.p.renderer.info.memory.textures, bones: rigs.size,
      dom: document.querySelectorAll('*').length, loops: +(frames / rafs).toFixed(2), clock: +((g.debug.server - s0) / 20 / ((performance.now() - t0) / 1000)).toFixed(2) };
  })()`) as Omit<Count, 'listeners' | 'heapMB'>;
  return { ...r, listeners: m.JSEventListeners, heapMB: Math.round(m.JSHeapUsedSize / 1e5) / 10 };
}

const ROUNDS = Number(process.argv[2] ?? 4);
const seen: { a: Count[]; b: Count[] } = { a: [], b: [] }, farmers: string[] = [];
for (let round = 0; round < ROUNDS; round++) {
  // The real button, as soon as it is offered. The guest first: the host's click starts the round.
  if (round) for (const s of [b, a]) await s.page.locator('.acts [data-keep=main]').click({ timeout: 20_000 });
  await until(a, "d.phase.phase==='prep'"); await until(b, "d.phase.phase==='prep'");
  const f = (await dbg(a, (d) => d.phase.role)) === 'farmer' ? a : b, h = f === a ? b : a; farmers.push(f.name);
  await sleep(300); await act(h, 'pick', round % 4); await until(f, "d.phase.phase==='hunt'", 20_000); await until(f, `d.farmer && d.animals.length===${ALL}`); await until(h, `d.animals.length===${ALL}`); await sleep(300);
  const [ca, cb] = await Promise.all([count(a), count(b)]); seen.a.push(ca); seen.b.push(cb);
  assert.ok(await walk(f, () => bodyOf(h), 5.5, true), 'farmer could not reach the hider');
  for (let i = 0; i < 12 && (await dbg(a, (d) => d.phase.phase)) === 'hunt'; i++) { if (await snapAt(f, () => bodyOf(h), 0.35, undefined, 4000)) await sleep(900); else await walk(f, () => bodyOf(h), Math.max(1.6, 3.2 - i * 0.2), false, 5000); }
  await until(a, "d.phase.phase==='results'", 15_000); await until(b, "d.phase.phase==='results'", 15_000); console.log(`round ${round + 1}: ${f.name} had the camera, ${await dbg(a, (d) => d.result.winner)} won`);
}
console.table([...seen.a.map((c, i) => ({ seat: 'An', round: i + 1, ...c })), ...seen.b.map((c, i) => ({ seat: 'Bình', round: i + 1, ...c }))]);
assert.deepEqual(farmers, farmers.map((_, i) => farmers[i % 2])); assert.notEqual(farmers[0], farmers[1]);
// Roles alternate, so every round is compared with an earlier one in the same role. The first two rounds build things
// that stay, and listeners come and go with the buttons on screen, so those get some room.
const bad: string[] = [];
for (const [who, list] of Object.entries(seen)) for (const [i, c] of list.entries()) {
  if (c.animals !== ALL || c.ids !== ALL) bad.push(`${who} round ${i + 1}: ${c.animals} animals, ${c.ids} ids`);
  if (Math.abs(c.loops - 1) > 0.1) bad.push(`${who} round ${i + 1}: ${c.loops} game loops per screen frame`);
  if (Math.abs(c.clock - 1) > 0.1) bad.push(`${who} round ${i + 1}: the clock runs at ${c.clock}x`);
  const q = list[i - 2]; if (i < 2) continue;
  for (const k of ['bodies', 'objects'] as const) if (c[k] > q[k] + Math.max(3, q[k] * 0.03)) bad.push(`${who} round ${i + 1}: ${k} grew from ${q[k]} to ${c[k]}`);
  // An animal's own texture is made when it is first looked at, so that number goes up and down with the view. Everything else must stay.
  const rest = (x: Count): number => x.textures - x.bones, top = Math.max(...list.slice(0, i).map(rest)); if (rest(c) > top + 3) bad.push(`${who} round ${i + 1}: textures that belong to no animal grew from ${top} to ${rest(c)}`);
  if (i > 3) for (const k of ['geometries', 'dom', 'listeners'] as const) { const most = Math.max(...list.slice(0, i).map((x) => x[k])); if (c[k] > most + Math.max(12, most * 0.04)) bad.push(`${who} round ${i + 1}: ${k} grew from ${most} to ${c[k]}`); }
}
for (const s of [a, b]) bad.push(...s.errors.slice(0, 3));
console.log(bad.length ? bad.join('\n') : 'three rematches, nothing piled up');
await Promise.all([one.close(), two.close()]); srv.stop(); process.exit(bad.length ? 1 : 0);
