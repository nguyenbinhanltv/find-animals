// Lines that break, film that runs out. Needs `npm run build`. About a minute.
import { act, dbg, launch, OUT, seat, serve, shot, sleep, snapAt, until, walk, type Seat } from './lib.ts';

const fails: string[] = [], ok = (c: unknown, what: string): void => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) fails.push(what); };
const srv = await serve(8931), b = await launch(), gs: Seat[] = await Promise.all(['Út Rơm', 'Bảy Cám', 'Tư Thóc'].map((n) => seat(b, srv.url, n)));
await act(gs[0], 'host', 'Út Rơm'); await until(gs[0], "d.mode==='room' && d.me?.animal"); const code = new URL(gs[0].page.url()).searchParams.get('room')!;
await Promise.all(gs.slice(1).map((g) => act(g, 'join', g.name, code))); await until(gs[0], 'd.players.length===3'); await sleep(5200); await shot(gs[0], 'line-lobby');
ok((await gs[1].page.locator('.roster .ms').allTextContents()).filter((t) => /^\d+ ms$/.test(t)).length === 3, 'everybody sees three pings in the lobby');
await act(gs[0], 'start'); await until(gs[0], "d.phase.phase==='prep'"); await sleep(700);
for (const g of gs) await act(g, 'pick', 3);
const roles = await Promise.all(gs.map((g) => dbg(g, (d) => d.phase.role as string))), f = gs[roles.indexOf('farmer')], [h, h2] = gs.filter((g) => g !== f); await shot(f, 'line-dark'); await shot(h, 'line-brief');
await until(h, "d.phase.phase==='hunt'", 30_000); await sleep(1500); await shot(h, 'line-hider'); await shot(f, 'line-farmer');
await f.page.keyboard.down('Tab'); await sleep(700); await shot(f, 'line-tab'); ok(await f.page.locator('.netmore').isVisible(), 'Tab opens the connection sheet'); await f.page.keyboard.up('Tab'); await sleep(200); ok(!(await f.page.locator('.netmore').isVisible()), 'letting go closes it');

// The Farmer's line breaks. The yard waits, the other one is told, and the round goes on.
const cut = (g: Seat): Promise<unknown> => g.page.evaluate('(() => { const g = window.game; g.conn.ws.close(); g.conn.done = true; g.onLost(); g.retryAt = performance.now() + 4000; })()');
const at = await dbg(h, (d) => d.view as number); await cut(f); await until(h, 'd.phase.pause>0', 5000); await sleep(1500); await shot(h, 'line-hold'); await shot(f, 'line-lost'); const held = await dbg(h, (d) => d.view as number); await sleep(1000);
ok(Math.abs((await dbg(h, (d) => d.view as number)) - held) < 0.5, 'nothing moves while the Farmer is away'); ok(held - at < 30, 'and the clock stopped at once');
await until(f, "!d.lost && d.phase.pause===0 && d.phase.phase==='hunt' && !!d.farmer", 12_000); await until(h, 'd.phase.pause===0', 4000); await sleep(1200); ok((await dbg(h, (d) => d.view as number)) > held + 5, 'the yard goes on'); ok(await h.page.locator('.hold').isHidden(), 'the banner is gone');
// A hider's line breaks. The Farmer notices nothing, and the animal is taken back.
const before = await f.page.locator('.slips.news .slip').count(); await cut(h2); await sleep(2500); ok((await dbg(f, (d) => d.phase.pause as number)) === 0, 'a lost hider stops nobody'); ok((await f.page.locator('.slips.news .slip').count()) <= before, 'and the Farmer hears nothing of it');
await until(h2, '!d.lost && d.body && d.me.animal', 12_000); await sleep(400); const p0 = await dbg(h2, (d) => ({ x: d.body.x, z: d.body.z })); await h2.page.keyboard.down('KeyW'); await sleep(1200); await h2.page.keyboard.up('KeyW'); const p1 = await dbg(h2, (d) => ({ x: d.body.x, z: d.body.z })); ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.3, 'the returned hider drives again');
// A socket that stays open but says nothing.
await h2.page.evaluate('(() => { const w = window.game.conn.ws; w.onmessage = null; })()'); ok(await until(h2, 'd.lost', 7000).then(() => until(h2, '!d.lost && !!d.body', 8000)).then(() => true, () => false), 'a mute line is noticed and replaced');

// Three photos of the scenery's inhabitants: the film is gone.
for (let i = 0; i < 3; i++) { await f.page.evaluate('window.game.debug'); await shootAny(f); if (i === 0) { await sleep(900); await shot(f, 'line-film'); } await until(f, `d.phase.film===${2 - i} || d.phase.phase==='results'`, 15_000).catch(() => ok(false, `frame ${i + 1} was used`)); if (i === 1) { await sleep(300); await shot(h, 'line-last'); } if (i < 2) await sleep(6300); }
async function shootAny(s: Seat): Promise<void> {
  const mine = new Set(await Promise.all([h, h2].map((g) => dbg(g, (d) => d.me.animal as number))));
  const near = async (): Promise<{ x: number; y: number; z: number; id: number }> => { const t = await dbg(s, (d) => { const f = d.farmer; return d.animals.map((a: any) => ({ id: a.id, x: a.x, y: a.y, z: a.z, d: Math.hypot(a.x - f.x, a.z - f.z) })).sort((p: any, q: any) => p.d - q.d); }) as { x: number; y: number; z: number; id: number; d: number }[]; return t.find((a) => !mine.has(a.id) && a.d > 1.5)!; };
  for (let n = 0; n < 4; n++) { await walk(s, near, 5, true, 9000); const t = await near(); if (await snapAt(s, async () => await dbg(s, `(d) => { const a = d.animals.find((q) => q.id === ${t.id}); return a && { x: a.x, y: a.y, z: a.z, id: a.id }; }` as never) ?? t, 0.3, undefined, 4000)) return; }
}
await until(h, "d.phase.phase==='results'", 8000).catch(() => {}); ok((await dbg(h, (d) => d.result?.why)) === 'film', 'no film left: the hiders win'); await sleep(9500); await shot(f, 'line-results');
for (const g of gs) ok(!g.errors.length, `no errors at ${g.name}${g.errors.length ? `: ${g.errors[0]}` : ''}`);
srv.stop(); void b.close(); console.log(fails.length ? `\n${fails.length} failed` : `\nall good, pictures in ${OUT}`); setTimeout(() => process.exit(fails.length ? 1 : 0), 1000);
