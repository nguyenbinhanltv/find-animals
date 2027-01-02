// npm run test:e2e — two people in two separate browsers, three stories at once.
//   A: host, join by link, catch, results, role rotation, second catch, duel verdict.
//   B: wrong photo, reload mid-hunt, the clock runs out on unfinished chores, the farmer wins. This one takes a whole hunt.
//   C: farmer vanishes, round is void; practice alone in both roles.
// Needs `npm run build` first. Screenshots land in tests/e2e/out.
import assert from 'node:assert/strict';
import { sizeRule, TICK_RATE } from '../../src/shared/constants.ts';
import { act, bodyOf, dbg, launch, seat, serve, shot, sleep, snapAt, until, walk, type Seat } from './lib.ts';

const TWO = sizeRule(2), ALL = TWO.npcs + 1, HUNT = TWO.huntTicks / TICK_RATE;
const t0 = Date.now(), log = (s: string): void => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`);
const srv = await serve(8911), one = await launch(), two = await launch();          // two separate browser processes
const seats: Seat[] = []; const sit = async (b: typeof one, name: string, q = ''): Promise<Seat> => { const s = await seat(b, srv.url, name, { width: 1280, height: 720 }, q); seats.push(s); return s; };
const phase = (s: Seat, p: string, ms = 30_000): Promise<unknown> => until(s, `d.phase?.phase==='${p}'`, ms);

async function pair(a: string, b: string): Promise<[Seat, Seat]> {
  const h = await sit(one, a); await h.page.fill('input', a); await h.page.getByRole('button', { name: /Mở sân/ }).click();
  await until(h, "d.mode==='room' && d.me?.animal"); const code = new URL(h.page.url()).searchParams.get('room')!; assert.match(code, /^[A-Z]{4}$/);
  const g = await sit(two, b, `&room=${code}`); await g.page.fill('input', b); await g.page.getByRole('button', { name: /^Vào$/ }).click();
  await until(g, "d.mode==='room' && d.me?.animal"); await until(h, 'd.players.length===2'); return [h, g];
}
const roles = async (a: Seat, b: Seat): Promise<{ f: Seat; h: Seat }> => (await dbg(a, (d) => d.phase.role)) === 'farmer' ? { f: a, h: b } : { f: b, h: a };
async function toHunt(a: Seat, b: Seat, sp: number): Promise<{ f: Seat; h: Seat }> {
  await phase(a, 'prep'); await phase(b, 'prep'); const r = await roles(a, b); await sleep(300); await r.h.page.keyboard.press(`Digit${sp + 1}`); await until(r.h, 'd.me.picked');
  assert.equal(await dbg(r.f, (d) => d.animals.length), 0, 'the darkroom must be dark'); await phase(r.f, 'hunt', 20_000); await until(r.f, 'd.farmer && d.animals.length>10'); return r;
}
async function capture(f: Seat, h: Seat): Promise<void> {
  assert.ok(await walk(f, () => bodyOf(h), 5.5, true), 'farmer could not reach the hider');
  for (let i = 0; i < 6; i++) { if (await snapAt(f, () => bodyOf(h), 0.35, undefined, 4000)) break; await walk(f, () => bodyOf(h), 3.2 - i * 0.2, false, 5000); }
  await phase(f, 'results', 12_000);
}

async function storyA(): Promise<void> {
  const [a, b] = await pair('An', 'Bình'); await a.page.keyboard.down('KeyD'); await sleep(700); await a.page.keyboard.up('KeyD'); await shot(a, 'a1-lobby'); log('A lobby ready');
  await a.page.getByRole('button', { name: /Bắt đầu|Vào việc|Bắt đầu chơi/ }).first().click();
  let { f, h } = await toHunt(a, b, 2); log('A hunt'); await shot(f, 'a2-farmer'); await shot(h, 'a2-hider'); await h.page.keyboard.press('Digit1'); await sleep(500); await shot(h, 'a3-act');
  const first = f.name; await capture(f, h); log('A caught'); await until(h, "d.phase.role==='spectator'"); await sleep(700); await shot(f, 'a4-caught'); await sleep(2800); await shot(f, 'a5-results'); await shot(h, 'a5-results-hider');
  assert.equal(await dbg(f, (d) => d.result.winner), 'farmer'); await sleep(5200); await shot(a, 'a6-rematch'); await act(a, 'rematch');
  ({ f, h } = await toHunt(a, b, 3)); assert.notEqual(f.name, first, 'the farmer must rotate'); log('A roles switched');
  const n = await dbg(h, (d) => d.animals.length); assert.equal(n, ALL, `expected ${TWO.npcs} NPCs + 1 hider, got ${n}`); await capture(f, h); const duel = await dbg(f, (d) => d.result.duel); assert.equal(duel.done, 2); assert.ok(duel.winner || duel.draw); log(`A duel decided: ${JSON.stringify(duel.runs.map((r: any) => r.ms))}`); await sleep(3500); await shot(f, 'a7-duel');
}
/** Time the computer, not the game, added to the round. */
const frozen = async (): Promise<number> => ((await (await fetch(`${srv.url}/health`)).json()) as { frozenMs: number }).frozenMs;
async function storyB(): Promise<void> {
  const [a, b] = await pair('Chi', 'Dũng'); await act(a, 'start'); const { f, h } = await toHunt(a, b, 0); const t = Date.now(), froze0 = await frozen();
  // A wrong picture on the nearest NPC.
  const near = async () => { const id = (await bodyOf(h)).id; return dbg(f, new Function('d', `const m=d.farmer; return d.animals.filter(a=>a.id!==${id}).map(a=>({x:a.x,y:a.y,z:a.z,id:a.id,k:Math.hypot(a.x-m.x,a.z-m.z)})).sort((p,q)=>p.k-q.k)[0]`) as never) as Promise<{ x: number; y: number; z: number; id: number }>; };
  for (let i = 0; i < 6; i++) { await walk(f, near, 4.5, false, 6000); if (await snapAt(f, near, 0.3, undefined, 3000)) { const jammed = await until(f, 'd.me.jamUntil>d.server', 2500).then(() => true, () => false); if (jammed) break; log(`B that shot did not count: ${JSON.stringify(await dbg(f, (d) => [d.focus, d.me.shotAt - d.server, d.stats.fps, d.stats.error]))}`); } } await until(f, 'd.me.jamUntil>d.server', 1000); await sleep(900); await shot(f, 'b1-jam'); await shot(h, 'b1-hider-print'); log('B wrong photo jams the camera');
  const body = await bodyOf(h); await h.page.reload(); await until(h, "d.mode==='room' && d.phase?.phase==='hunt' && d.me?.animal", 15_000); assert.equal((await bodyOf(h)).id, body.id); assert.equal(await dbg(h, (d) => d.animals.length), ALL); log('B reload keeps the same body');
  await h.page.keyboard.press('Digit3'); await h.page.keyboard.down('KeyQ'); await sleep(250); await h.page.mouse.move(600, 300); await shot(h, 'b2-wheel'); await h.page.keyboard.up('KeyQ');
  // Whoever is about to lose on time is told so, twice, and the Farmer is not told how much is missing.
  for (const [left, word] of [[118, 'Còn 2 phút'], [58, 'Còn 1 phút'], [20, 'Sắp hết giờ']] as const) {
    await until(h, `d.phase.ends - d.server < ${left * TICK_RATE}`, (HUNT + 60) * 1000); await sleep(300); const line = h.page.locator('.chorebar .hurry'); assert.ok(await line.isVisible(), word); assert.equal(await line.innerText(), `${word}, thiếu ${TWO.chores} việc`); assert.equal(await f.page.locator('.chorebar .hurry').isVisible(), false, 'the Farmer reads how much is missing');
    await shot(h, `b3-${left}s`); if (left === 20) { await shot(f, 'b3-farmer'); for (const s of [f, h]) assert.ok(await s.page.locator('.clock.late').isVisible(), 'the clock is red'); }
  }
  await phase(f, 'results', 90_000); const froze = (await frozen() - froze0) / 1000, secs = (Date.now() - t) / 1000; assert.ok(secs - froze > HUNT - 5 && secs - froze < HUNT + 6, `hunt lasted ${secs}, of which the server stood still for ${froze}`); assert.deepEqual(await dbg(f, (d) => [d.result.winner, d.result.why]), ['farmer', 'time']); await until(h, `document.querySelector('.verdict')?.textContent.includes('còn thiếu ${TWO.chores}/${TWO.chores} việc')`, 20_000); await sleep(500); await shot(h, 'b3-time'); log(`B time ran out after ${secs.toFixed(1)} s, the farmer wins; this machine froze the server for ${froze.toFixed(1)} s of it`);
}
async function storyC(): Promise<void> {
  const [a, b] = await pair('Giang', 'Huy'); await act(a, 'start'); const { f, h } = await toHunt(a, b, 1); await f.page.close(); await phase(h, 'lobby', 45_000); assert.equal(await dbg(h, (d) => d.result), null); await shot(h, 'c1-void'); log('C farmer gone: round void, back in the lobby');
  await act(h, 'leave'); await until(h, "d.mode==='title'"); await h.page.getByRole('button', { name: /Kẻ Trốn/ }).click(); await phase(h, 'hunt', 25_000); assert.equal(await dbg(h, (d) => d.phase.role), 'hider'); await sleep(1500); await shot(h, 'c2-practice-hider');
  await act(h, 'leave'); await until(h, "d.mode==='title'"); await h.page.getByRole('button', { name: /Nông Dân/ }).click(); await phase(h, 'hunt', 25_000); await sleep(1500); await shot(h, 'c3-practice-farmer'); log('C practice works in both roles');
}
// `npm run test:e2e -- B` runs a single story.
const only = process.argv[2]?.toUpperCase() ?? 'ABC', done = await Promise.allSettled([only.includes('A') && storyA(), only.includes('B') && storyB(), only.includes('C') && storyC()]);
let bad = 0;
for (const [i, d] of done.entries()) if (d.status === 'rejected') { bad++; console.error(`story ${'ABC'[i]} FAILED:`, d.reason); }
for (const s of seats) if (s.errors.length) { bad++; console.error(s.errors.slice(0, 4).join('\n')); }
if (bad) for (const s of seats) if (!s.page.isClosed()) await shot(s, `fail-${s.name}`).catch(() => {});
await Promise.all([one.close(), two.close()]); srv.stop(); log(bad ? `${bad} problem(s)` : 'all three stories passed'); process.exit(bad ? 1 : 0);
