// The big farm, played with real keys in practice mode: a chore from the list, the bicycle, the tower, a trap camera, and life as a ghost.
//   node --import tsx tests/e2e/farm.ts [url]      without a url it starts the built server itself
import { CHORE_WHO, hitch, WORK, type ChoreKind } from '../../src/shared/chores.ts';
import { getMap, type Spot } from '../../src/shared/map.ts';
import { getNav, navClass } from '../../src/shared/nav.ts';
import { ALL_SPECIES, type Species } from '../../src/shared/species.ts';
import { act, dbg, launch, look, seat, serve, shot, sleep, until, type Seat } from './lib.ts';

const own = process.argv[2] ? null : await serve(8797), url = process.argv[2] ?? own!.url, b = await launch();
const t0 = Date.now(), say = (s: string): void => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}  ${s}`);
let bad = 0; const check = (ok: boolean, what: string): void => { say(`${ok ? 'ok ' : 'BAD'} ${what}`); if (!ok) bad++; };
type At = { x: number; z: number };
const me = (s: Seat): Promise<(At & { speed: number }) | null> => dbg(s, (d) => { const p = d.farmer ?? d.ghost ?? d.body; return p ? { x: p.x, z: p.z, speed: p.speed ?? 0 } : null; });

/** On foot, along the shared grid. `cls` null: as the crow flies, for those who can. */
async function go(s: Seat, to: At, stop: number, cls: Parameters<typeof getNav>[1] | null, run = true, ms = 40_000): Promise<boolean> {
  const yard = await dbg(s, (d) => d.phase.yard), nav = cls && getNav(getMap(yard), cls), end = Date.now() + ms; let down = false;
  if (run) await s.page.keyboard.down('ShiftLeft');
  try {
    while (Date.now() < end) {
      const p = await me(s); if (!p) return false;
      if (Math.hypot(to.x - p.x, to.z - p.z) < stop) return true;
      const q = nav?.path(p.x, p.z, to.x, to.z)?.find((c) => Math.hypot(c.x - p.x, c.z - p.z) > 0.5) ?? to;
      await look(s, Math.atan2(q.x - p.x, q.z - p.z)); if (!down) { await s.page.keyboard.down('KeyW'); down = true; } await sleep(50);
    }
    return false;
  } finally { await s.page.keyboard.up('KeyW'); if (run) await s.page.keyboard.up('ShiftLeft'); await sleep(250); }
}
/** Holds E and pulls whichever way it is stuck, as the screen says. */
async function toil(s: Seat, done: () => Promise<boolean>, ms = 30_000): Promise<boolean> {
  const map = getMap(await dbg(s, (d) => d.phase.yard)), end = Date.now() + ms; let key = '';
  await s.page.keyboard.down('KeyE');
  try {
    while (Date.now() < end) {
      if (await done()) return true;
      const w = await dbg(s, (d) => { const p = d.ghost ?? d.body; return p ? { id: p.work, t: p.workT, sp: d.ghost ? 0 : p.sp } : null; }), at = w && map.spots.find((q) => q.id === w.id), def = at && WORK[at.kind];
      const way = w && def ? hitch(def, w.id, w.sp as Species, w.t) : 0, want = way < 0 ? 'KeyA' : way > 0 ? 'KeyD' : '';
      if (want !== key) { if (key) await s.page.keyboard.up(key); if (want) await s.page.keyboard.down(want); key = want; }
      await sleep(25);
    }
    return false;
  } finally { if (key) await s.page.keyboard.up(key); await s.page.keyboard.up('KeyE'); }
}
const jobs = (s: Seat): Promise<{ k: ChoreKind; at: number[]; left: number; done: boolean }[]> => dbg(s, (d) => d.me?.jobs ?? []);
/** Jobs that take one place and no climbing. */
const PLAIN: ChoreKind[] = ['egg', 'rope', 'post', 'carrots', 'dig', 'wagon'];

// ------------------------------------------------------------ a chore
if (process.env.ONLY !== 'farmer') {
  let s = await seat(b, url, 'Lan'), pick: { k: ChoreKind; at: number[] } | undefined;
  for (let i = 0; i < 6 && !pick; i++) {
    await act(s, 'practice', 'Lan', 'hider'); await until(s, `d.phase.phase === 'prep' && d.me.jobs.length`); pick = (await jobs(s)).find((j) => PLAIN.includes(j.k));
    if (!pick) { void s.ctx.close(); s = await seat(b, url, 'Lan'); }
  }
  check(!!pick, `a plain job on the list: ${pick?.k}`);
  const sp = ALL_SPECIES.find((q) => CHORE_WHO[pick!.k] & (1 << q))!; await act(s, 'pick', sp); await sleep(600);
  await until(s, `d.phase.phase === 'hunt'`, 40_000); await sleep(400); await shot(s, 'farm-1-hunt');
  const map = getMap(await dbg(s, (d) => d.phase.yard)); let first = true;
  for (let guard = 0; guard < 4; guard++) {
    const j = (await jobs(s)).find((q) => q.k === pick!.k)!; if (!j || j.done) break;
    const p = (await me(s))!, spot = j.at.map((id) => map.spots.find((q) => q.id === id)!).sort((a: Spot, c: Spot) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0], left = j.left;
    // Inside the ring on the ground, as the screen asks. The last metres on foot: a pig at a run slides straight through.
    await go(s, spot, 2.8, navClass(sp)); await go(s, spot, Math.max(0.3, spot.r - 0.4), navClass(sp), false, 6000); const now = (await me(s))!, there = Math.hypot(now.x - spot.x, now.z - spot.z) <= spot.r; if (!there) { check(false, `walked to ${spot.kind} at ${spot.x}, ${spot.z}`); break; }
    const use = await dbg(s, (d) => (window as any).game.me$.stepEnv && d.body.work); void use;
    const work = toil(s, async () => { const q = (await jobs(s)).find((c) => c.k === pick!.k); return !q || q.done || q.left < left; }); await sleep(900); if (first) await shot(s, 'farm-2-work'); first = false;
    check(await work, `worked at ${spot.kind}, ${left - 1} to go`);
  }
  check((await jobs(s)).some((j) => j.k === pick!.k && j.done), `${pick!.k} is ticked off`); check((await dbg(s, (d) => d.phase.done)) >= 1, 'the bar has moved'); await shot(s, 'farm-3-done');

  // Photographed: the bot does it sooner or later, but not on demand, so ask the world in this very page.
  await s.page.evaluate(() => { const g = (window as any).game, r = g.conn.room, w = r.world; r.rule = { ...r.rule, need: 2 }; const  a = [...w.actors.values()].find((q: any) => !q.bot); w.capture(a, w.tick); w.onCaught(a); });
  const ph = await dbg(s, (d) => d.phase.phase); say(`after the photo: ${ph}`);
  if (ph === 'hunt') { await until(s, `d.ghost`, 15_000); await sleep(4500); const g0 = (await me(s))!; await s.page.keyboard.down('KeyW'); await sleep(1500); await s.page.keyboard.up('KeyW'); const g1 = (await me(s))!; check(Math.hypot(g1.x - g0.x, g1.z - g0.z) > 3, 'a ghost flies'); await shot(s, 'farm-4-ghost'); }
  check(!s.errors.length, `no errors in the page${s.errors.length ? ': ' + s.errors[0].slice(0, 300) : ''}`); await s.ctx.close();
}
// ------------------------------------------------------------ the Farmer's equipment
if (process.env.ONLY !== 'hider') {
  const s = await seat(b, url, 'Nam'); await act(s, 'practice', 'Nam', 'farmer'); await until(s, `d.phase.phase === 'hunt'`, 60_000); await sleep(500); await shot(s, 'farm-5-farmer');
  const map = getMap(await dbg(s, (d) => d.phase.yard)), bike = map.bike!, tower = map.tower!, tap = async (k: string, ms = 120): Promise<void> => { await s.page.keyboard.down(k); await sleep(ms); await s.page.keyboard.up(k); };
  check(await go(s, bike, 1.3, 'farmer'), 'walked to the bicycle'); await tap('KeyR'); await sleep(500); check(await dbg(s, (d) => !!d.farmer.ride), 'in the saddle');
  let top = 0; const ride = go(s, { x: 0, z: 2 }, 2.5, 'farmer', false, 15_000), watch = setInterval(() => { void dbg(s, (d) => Math.hypot(d.farmer.vx, d.farmer.vz)).then((v) => { top = Math.max(top, v); }, () => {}); }, 60); await sleep(900); await shot(s, 'farm-6-bike'); await ride; clearInterval(watch);
  check(top > 5, `rode at ${top.toFixed(1)} m/s`); await tap('KeyR'); await sleep(600); check(await dbg(s, (d) => !d.farmer.ride), 'got off');
  const foot = { x: tower.x + Math.sin(tower.yaw) * 2.2, z: tower.z + Math.cos(tower.yaw) * 2.2 }; await go(s, foot, 0.7, 'farmer'); await look(s, Math.atan2(tower.x - foot.x, tower.z - foot.z)); await s.page.keyboard.down('KeyR'); await sleep(2600); await s.page.keyboard.up('KeyR');
  const up = await dbg(s, (d) => d.farmer.up); check(up > 2, `up on the tower: ${up.toFixed(1)} m`); await look(s, Math.atan2(-tower.x, -tower.z), -0.16); await sleep(500); await shot(s, 'farm-7-tower');
  await s.page.mouse.move(640, 360); await s.page.mouse.down({ button: 'right' }); await sleep(900); await shot(s, 'farm-8-glasses'); await s.page.mouse.up({ button: 'right' }); await s.page.keyboard.down('KeyR'); await sleep(2600); await s.page.keyboard.up('KeyR'); check((await dbg(s, (d) => d.farmer.up)) < 0.5, 'down again');
  check(!s.errors.length, `no errors in the page${s.errors.length ? ': ' + s.errors[0].slice(0, 300) : ''}`); await s.ctx.close();
}
say(bad ? `${bad} BAD` : 'all good'); own?.stop(); void b.close(); setTimeout(() => process.exit(bad ? 1 : 0), 800);
