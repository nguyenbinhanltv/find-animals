// What the day brings, in two browsers at once: a host and a guest, a saucer, a clock, a power cut and a radio, and the
// pictures afterwards. Needs `npm run build:client` (or DIST=<folder with public/ in it>). About a minute and a quarter.
import { act, dbg, launch, look, OUT, seat, shot, sleep, strung, until, type Seat } from './lib.ts';

const t0 = Date.now(), fails: string[] = [], ok = (c: unknown, what: string): void => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s ${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) fails.push(what); };
const PORT = Number(process.env.PORT ?? 5405);

const srv = await strung(PORT), b = await launch(), pull = srv.pull, stop = (): void => { srv.stop(); void b.close(); setTimeout(() => process.exit(fails.length ? 1 : 0), 800); };
process.on('uncaughtException', (e) => { console.log(String(e.stack ?? e).slice(0, 900)); fails.push('crash'); stop(); });

const [host, guest] = await Promise.all(['Út Rơm', 'Bảy Cám'].map((n) => seat(b, srv.url, n))), both = [host, guest]; for (const s of both) s.page.setDefaultTimeout(8000);
await act(host, 'host', host.name); await until(host, "d.mode==='room' && d.me?.animal"); await act(guest, 'join', guest.name, new URL(host.page.url()).searchParams.get('room')!); await until(guest, 'd.players.length===2');
// The board by the gate. What the host writes, the guest reads. Nothing comes by itself from now on.
await host.page.locator('#ld-b-events').click(); ok(await until(guest, 'd.board.events===false', 3000).then(() => true, () => false), 'the host rubs the events off the board, and the guest sees it'); ok(await guest.page.locator('#ld-b-events').isHidden(), 'the guest has nothing to switch'); await sleep(300); await Promise.all([shot(host, 'events-board-host'), shot(guest, 'events-board-guest')]);
await act(host, 'start'); await until(host, "d.phase.phase==='prep'"); await sleep(500); const roles = await Promise.all(both.map((s) => dbg(s, (d) => d.phase.role as string))), f = both[roles.indexOf('farmer')], h = both[1 - roles.indexOf('farmer')]; await act(h, 'pick', 3); await until(h, "d.phase.phase==='hunt' && d.body", 30_000); await until(f, "d.phase.phase==='hunt' && d.farmer", 5000); await sleep(600);

interface Seen { k: string; t: number; until: number } const hapOf = (s: Seat): Promise<Seen | null> => dbg(s, (d) => d.hap && { k: d.hap.k, t: d.hap.t, until: d.hap.until }), note = (s: Seat): Promise<string> => s.page.locator('.happen').first().innerText().catch(() => '');
/** It begins for both at the same tick, and both have something to read about it. */
const starts = async (k: 'three' | 'ufo' | 'dark' | 'radio'): Promise<void> => {
  const { t } = await pull({ play: k }); await Promise.all(both.map((s) => until(s, `d.hap?.k==='${k}'`, 4000).catch(() => {}))); const [x, y] = await Promise.all(both.map(hapOf)); ok(x && y && x.k === k && x.t === t && x.t === y.t && x.until === y.until, `${k}: both see the same one, from the same tick on`);
  await sleep(700); const [p, q] = await Promise.all([note(f), note(h)]); ok(p.trim().length > 8 && q.trim().length > 8 && !/hap\./.test(p + q), `${k}: and both are told what it is (${p.replace(/\s+/g, ' ').slice(0, 60)})`);
};
const over = (k: string, ms: number): Promise<void> => Promise.all(both.map((s) => until(s, '!d.hap', ms))).then(() => ok(true, `${k}: over for both`), () => ok(false, `${k}: over for both`));

// Three o'clock. One of them walks on.
await h.page.keyboard.down('KeyW'); await starts('three'); await sleep(3900); await Promise.all([shot(f, 'events-three-farmer'), shot(h, 'events-three-hider')]); await h.page.keyboard.up('KeyW'); await over('three', 6000);
// The saucer takes the person along. Both see the same animal in the air, and it is put down for both.
await starts('ufo'); const up = "d.animals.find((a) => a.act===16 && a.y>1.2)"; await Promise.all(both.map((s) => until(s, `!!${up}`, 11_000).catch(() => {}))); const ids = await Promise.all(both.map((s) => dbg(s, (d) => d.animals.filter((a: any) => a.act === 16).map((a: any) => a.id).join()))), mine = await dbg(h, (d) => d.me.animal as number);
ok(ids[0] === ids[1] && ids[0] === String(mine), `ufo: both see number ${ids.join(' and ')} in the air`); const at = await dbg(h, (d) => ({ x: d.body.x, z: d.body.z })), me = await dbg(f, (d) => ({ x: d.farmer.x, z: d.farmer.z })); await look(f, Math.atan2(at.x - me.x, at.z - me.z), 0.05); await sleep(900); await Promise.all([shot(f, 'events-ufo-farmer'), shot(h, 'events-ufo-hider')]);
await over('ufo', 12_000); await sleep(400); ok((await dbg(h, (d) => d.body.y as number)) < 0.1, 'ufo: and it is on the ground again'); // It may have been put down with its back to a haystack.
let went = 0; for (const key of ['KeyS', 'KeyA', 'KeyD', 'KeyW']) { const p0 = await dbg(h, (d) => ({ x: d.body.x, z: d.body.z })); await h.page.keyboard.down(key); await sleep(700); await h.page.keyboard.up(key); const p1 = await dbg(h, (d) => ({ x: d.body.x, z: d.body.z })); went = Math.hypot(p1.x - p0.x, p1.z - p0.z); if (went > 0.2) break; }
ok(went > 0.2, `ufo: and can walk (${went.toFixed(2)} m)`);
await starts('dark'); await sleep(1800); await Promise.all([shot(f, 'events-dark-farmer'), shot(h, 'events-dark-hider')]);
await starts('radio'); await sleep(1800); await Promise.all([shot(f, 'events-radio-farmer'), shot(h, 'events-radio-hider')]);

// A group portrait with the person in it, and then the picture that ends the round.
await pull({ group: 1 }); await sleep(250); await look(f, Math.PI, -0.14); await sleep(350); await f.page.keyboard.down('KeyG'); await sleep(900); await f.page.keyboard.up('KeyG'); ok(await until(f, 'd.phase.film===2', 3000).then(() => true, () => false), 'a group portrait costs a frame'); await sleep(500); await shot(f, 'events-group'); ok(!(await f.page.locator('.layer, #ui, body').first().innerText()).includes(h.name), 'and no name is on it');
await sleep(4200); await pull({ face: 1 }); await sleep(300); await f.page.mouse.move(640, 300); await f.page.mouse.down({ button: 'right' });
for (const end = Date.now() + 9000; Date.now() < end && (await dbg(f, (d) => d.phase.phase)) === 'hunt'; await sleep(40)) {
  const q = await dbg(f, (d) => { const a = d.animals.find((o: any) => o.id === d.focus[0]), m = d.farmer; return { m: { x: m.x, z: m.z }, focus: d.focus, near: !!a }; }), a = await dbg(h, (d) => ({ x: d.body.x, y: d.body.y, z: d.body.z }));
  await look(f, Math.atan2(a.x - q.m.x, a.z - q.m.z), Math.atan2(a.y + 0.45 - 1.62, Math.hypot(a.x - q.m.x, a.z - q.m.z))); if (q.focus[0] === mine && q.focus[1] >= 9) { await f.page.mouse.down(); await f.page.mouse.up(); await sleep(300); }
}
await f.page.mouse.up({ button: 'right' }); await Promise.all(both.map((s) => until(s, "d.phase.phase==='results' && !!d.result", 5000).catch(() => {})));

interface Res { why: string; strip: { kind: string; names: string[] }[] } const res = await Promise.all(both.map((s) => dbg<Res | null>(s, (d) => d.result && { why: d.result.why, strip: d.result.strip.map((p: any) => ({ kind: p.kind, names: p.labels.map((l: any) => l.name) })) })));
ok(res[0]?.why === 'photos', `the round ends with a photograph (${res[0]?.why})`); ok(JSON.stringify(res[0]) === JSON.stringify(res[1]), 'both get the same result'); ok(res[0]?.strip.some((p) => p.kind === 'group' && p.names.includes(h.name)), `now the portrait has the name on it (${res[0]?.strip.map((p) => p.kind + ':' + p.names.join('+')).join(', ')})`);
await Promise.all(both.map((s) => s.page.waitForFunction((n) => document.querySelectorAll('ol.strip li.got').length === n, res[0]?.strip.length ?? 1, { timeout: 15_000 }).then(() => ok(true, `${s.name} has the whole strip`), () => ok(false, `${s.name} has the whole strip`)))); await sleep(500); await Promise.all([shot(f, 'events-results-farmer'), shot(h, 'events-results-hider')]);
for (const s of both) ok(!s.errors.length, `no errors at ${s.name}${s.errors.length ? `: ${s.errors[0]}` : ''}`);
console.log(fails.length ? `\n${fails.length} failed` : `\nall good in ${((Date.now() - t0) / 1000).toFixed(0)} s, pictures in ${OUT}`); stop();
