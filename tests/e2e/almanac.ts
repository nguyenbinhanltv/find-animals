// What a season does to the rules, seen from inside a real page: leaves that hide, rain that says when to run, trails that
// survive a broken line, a practice that goes on through the year, and no hitch when the year turns.
// Needs `npm run build` (or DIST=<folder>). About two minutes; names of parts (leaves rain year frost) run only those.
import { act, dbg, launch, OUT, seat, serve, shot, sleep, until, type Seat } from './lib.ts';

const t0 = Date.now(), fails: string[] = [], ok = (c: unknown, what: string): void => { console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(3)}s ${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) fails.push(what); };
const srv = await serve(Number(process.env.PORT ?? 5410)), b = await launch(), stop = (): void => { srv.stop(); void b.close(); setTimeout(() => process.exit(fails.length ? 1 : 0), 800); };
process.on('uncaughtException', (e) => { console.log(String(e.stack ?? e).slice(0, 900)); fails.push('crash'); stop(); });
const js = <T = unknown>(s: Seat, code: string): Promise<T> => s.page.evaluate(`(() => { const g = window.game, r = g.conn.room, w = r?.world; ${code} })()`) as Promise<T>;

/** A practice round in the yard of one's choice; the room is right here in the page. */
async function practice(role: 'hider' | 'farmer', season: string, yard = 2): Promise<Seat> {
  const s = await seat(b, srv.url, season, { width: 1280, height: 720 }, season ? `&season=${season}` : ''); await act(s, 'practice', 'Út', role); await until(s, "d.phase.phase==='prep'", 60_000);
  await js(s, `r.phase = 'results'; r.forced = { yard: ${yard}, npcs: 60 }; r.start();`); await until(s, `d.phase.phase==='prep' && d.phase.yard===${yard}`, 60_000);
  if (role === 'hider') await act(s, 'pick', 0); await sleep(250); await js(s, 'r.ends = w.tick + 1;'); await until(s, "d.phase.phase==='hunt'", 60_000); return s;
}

// ------------------------------------------------------------------ leaves, through the lens of the Farmer
const leaves = async (): Promise<void> => {
  const s = await practice('farmer', 'autumn');
  const heaps = await js<{ drawn: number; rules: number }>(s, `let m; g.p.scene.traverse((o) => { if (o.name === 'leaf heaps') m = o; }); return { drawn: m?.visible ? m.count : 0, rules: w.map.leaves.length };`); ok(heaps.rules > 0 && heaps.drawn === heaps.rules, `leaves: every heap that hides somebody can be seen (${heaps.drawn} of ${heaps.rules})`);
  // A hen in the middle of a heap, from every side that is open; she stands still, and so does everybody else.
  const lock = async (sp: number, d: number): Promise<{ id: number; sides: number; seen: number }> => {
    const plan = await js<{ id: number; x: number; z: number; at: [number, number][] }>(s, `
      const l = w.map.leaves[1], o = w.animals.find((a) => !a.owner && a.b.sp === ${sp}); for (const a of w.animals) { a.mind = { nook: null, think: () => ({ mx: 0, mz: 0, run: false, act1: false, act2: false, call: false, morph: -1, use: false, pull: 0 }), notice() {}, interrupt() {}, tail() {}, happen() {}, land() {}, settle() {} }; if (Math.hypot(a.b.x - l.x, a.b.z - l.z) < 12) a.b.x += 30; }
      Object.assign(o.b, { x: l.x, z: l.z, y: 0, yaw: 1, vx: 0, vz: 0, speed: 0, act: 0, actT: 0, lock: 0 }); o.size = 1;
      return { id: o.id, x: l.x, z: l.z, at: Array.from({ length: 8 }, (_, i) => [l.x + Math.sin(i * 0.785) * ${d}, l.z + Math.cos(i * 0.785) * ${d}]) };`);
    let sides = 0, seen = 0; await s.page.mouse.move(640, 300); await s.page.mouse.down({ button: 'right' });
    for (const [i, [x, z]] of plan.at.entries()) {
      await js(s, `Object.assign(w.farmer.b, { x: ${x}, z: ${z}, vx: 0, vz: 0 });`); await sleep(260); const me = await dbg(s, (q) => ({ x: q.farmer.x as number, z: q.farmer.z as number })); if (Math.hypot(me.x - x, me.z - z) > 0.4) continue;
      sides++; let hit = false; for (const h of [0.15, 0.3, 0.45]) { await s.page.evaluate(([y, p]) => { (window as any).game.look(y, p); }, [Math.atan2(plan.x - me.x, plan.z - me.z), Math.atan2(h - 1.62, d)] as const); await sleep(130); if ((await dbg(s, (q) => q.focus[0] as number)) === plan.id) hit = true; }
      if (hit) seen++; if (i === 0) await shot(s, `almanac-heap-${sp}-${d}m`);
    }
    await s.page.mouse.up({ button: 'right' }); return { id: plan.id, sides, seen };
  };
  for (const [sp, name] of [[0, 'hen'], [1, 'duck'], [8, 'cat'], [9, 'rabbit']] as const) { const far = await lock(sp, 6), near = await lock(sp, 1.5); ok(far.sides >= 3 && far.seen === 0, `leaves: a ${name} in the middle cannot be focused from six metres (${far.seen} of ${far.sides} sides)`); ok(near.sides >= 3 && near.seen === near.sides, `leaves: and always from one and a half (${near.seen} of ${near.sides})`); }
  ok(!s.errors.length, `leaves: no errors ${s.errors[0] ?? ''}`); await s.ctx.close();
};

// ------------------------------------------------------------------ rain, for somebody who hates it
const rain = async (): Promise<void> => {
  const s = await practice('hider', 'spring'), said = (): Promise<string> => s.page.locator('.rainy').innerText().catch(() => '');
  await js(s, `const t = w.tick + 62; w.show.nextAt = Infinity; w.rain = { t, until: t + 360 }; w.emit({ e: 'rain', ...w.rain }); const a = [...w.actors.values()].find((q) => q.role === 'hider').animal; Object.assign(a.b, { x: 0, z: 16, y: 0 });`);
  await s.page.waitForSelector('.rainy:not([hidden])', { timeout: 4000 }); await sleep(300); const thunder = await said(); await shot(s, 'almanac-thunder'); ok(/Khoan chạy|Do not run yet/.test(thunder), `rain: nobody is sent running while it only thunders (${thunder.replace(/\s+/g, ' ')})`);
  await until(s, 'true'); await s.page.waitForFunction("/Chạy vô mái|Run for a roof/.test(document.querySelector('.rainy')?.textContent ?? '')", null, { timeout: 6000 }).then(() => ok(true, 'rain: but as soon as it pours'), () => ok(false, 'rain: but as soon as it pours'));
  await js(s, `const a = [...w.actors.values()].find((q) => q.role === 'hider').animal, t = w.map.objects.find((o) => o.kind === 'barn'); Object.assign(a.b, { x: t.x, z: t.z, y: 0 });`);
  await s.page.waitForFunction("/Có chỗ trú rồi|You are under cover/.test(document.querySelector('.rainy')?.textContent ?? '')", null, { timeout: 4000 }).then(() => ok(true, 'rain: and whoever is dry is told to stay'), () => ok(false, 'rain: and whoever is dry is told to stay')); await shot(s, 'almanac-dry');
  ok(!s.errors.length, `rain: no errors ${s.errors[0] ?? ''}`); await s.ctx.close();
};

// ------------------------------------------------------------------ geese, and the year of somebody who practises alone
const year = async (): Promise<void> => {
  const s = await seat(b, srv.url, 'Út'), seasons: string[] = [], programs: number[] = [];
  for (let i = 0; i < 5; i++) {
    await act(s, 'practice', 'Út', 'hider'); await until(s, "d.phase.phase==='prep'", 30_000); await act(s, 'pick', 3); await sleep(200); await js(s, 'r.ends = w.tick + 1;'); await until(s, "d.phase.phase==='hunt'", 30_000); await sleep(1500);
    seasons.push(await dbg(s, (d) => d.phase.season as string)); programs.push(await s.page.evaluate('window.game.p.renderer.info.programs.length') as number);
    if (seasons.at(-1) === 'autumn') { await js(s, "w.show.now = null; w.show.call('geese');"); const cue = await s.page.waitForFunction("/ngỗng trời|wild geese/i.test(document.body.innerText)", null, { timeout: 4000 }).then(() => true, () => false); ok(cue || !(await s.page.evaluate('window.game.p.ui.settings.cues')), 'geese: whoever reads the noises reads this one'); await shot(s, 'almanac-geese'); }
    await act(s, 'toLobby'); await sleep(300);
  }
  ok(seasons.join() === 'summer,autumn,winter,spring,summer', `practice goes through the year (${seasons.join(', ')})`);
  ok(programs.every((n) => n <= programs[0]), `nothing new has to be compiled when the year turns (${programs.join(', ')} programs)`); ok(!s.errors.length, `year: no errors ${s.errors[0] ?? ''}`); await s.ctx.close();
};

// ------------------------------------------------------------------ frost, and a line that breaks
const frost = async (): Promise<void> => {
  const [f, h] = await Promise.all(['Một', 'Hai'].map((n) => seat(b, srv.url, n))); await act(f, 'host', f.name); await until(f, "d.mode==='room' && d.me?.animal"); await act(h, 'join', h.name, new URL(f.page.url()).searchParams.get('room')!); await until(h, 'd.players.length===2');
  await f.page.locator('label[for=ld-season-winter], label:has(#ld-season-winter)').first().click(); ok(await until(h, "d.board.season==='winter'", 3000).then(() => true, () => false), 'frost: the host picks the winter, and the guest sees it');
  await act(f, 'start'); await until(f, "d.phase.phase==='prep'"); await sleep(400); for (const s of [f, h]) if ((await dbg(s, (d) => d.phase.role)) === 'hider') await act(s, 'pick', 3); await until(f, "d.phase.phase==='hunt'", 60_000); await sleep(14_000);
  const marks = (s: Seat): Promise<number[]> => s.page.evaluate("window.game.tracks.marks.filter((m) => m.t >= 0).map((m) => m.t)") as Promise<number[]>, s = h, was = await marks(s), tick = Math.max(...was); ok(was.length >= 8, `frost: there are trails on the lawn of the small yard (${was.length})`); await shot(s, 'almanac-frost');
  await s.page.evaluate('window.game.conn.ws.close()'); await until(s, 'd.lost', 5000).catch(() => {}); await until(s, "!d.lost && d.phase?.phase==='hunt' && d.me", 15_000); await sleep(1200);
  const now = await marks(s), old = now.filter((t) => t <= tick).length, due = was.filter((t) => t > Math.max(...now) - 400).length; ok(old >= due * 0.9, `frost: and after the line was down they are still there (${old} of ${due})`);
  for (const q of [f, h]) { const bad = q.errors.filter((e) => !/WebSocket/.test(e)); ok(!bad.length, `frost: no errors ${bad[0] ?? ''}`); await q.ctx.close(); }
};

const PARTS = { leaves, rain, year, frost }, only = process.argv.slice(2) as (keyof typeof PARTS)[], run = (...k: (keyof typeof PARTS)[]): Promise<unknown> => Promise.all(k.filter((p) => !only.length || only.includes(p)).map((p) => PARTS[p]()));
await run('leaves', 'rain'); await run('year', 'frost');
console.log(fails.length ? `\n${fails.length} failed` : `\nall good in ${((Date.now() - t0) / 1000).toFixed(0)} s, pictures in ${OUT}`); stop();
