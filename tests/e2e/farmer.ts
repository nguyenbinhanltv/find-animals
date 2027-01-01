// The farmer seen by an animal: standing, walking, aiming, jammed, throwing; then the camera in first person.
import { act, launch, seat, serve, sleep, until } from './lib.ts';
const srv = await serve(8917), b = await launch();
const hider = async (): Promise<void> => {
  const s = await seat(b, srv.url, 'H', { width: 640, height: 480 }); await act(s, 'practice', 'H', 'hider'); await until(s, "d.phase?.phase==='prep'"); await act(s, 'pick', 3); await until(s, "d.phase.phase==='hunt'", 30_000);
  const js = (f: string): Promise<unknown> => s.page.evaluate(`(() => { const g = window.game, r = g.conn.room, w = r.world, a = [...w.actors.values()].find(x => !x.bot), b = a.animal.b, F = w.farmer; ${f} })()`), pic = (n: string): Promise<Buffer> => s.page.screenshot({ path: `tests/e2e/out/f-${n}.png` });
  // A puppet instead of the bot: the page decides what the farmer presses.
  await js(`document.querySelector('#ui').style.display = 'none'; r.botFarmer = null; let n = 1e6; window.pup = { b: 0, m: 0 }; setInterval(() => { const y = Math.atan2(b.x - F.b.x, b.z - F.b.z); w.input(F.actor.pid, { t: 'i', s: ++n, b: pup.b, m: y + pup.m, y, p: -0.25, v: w.tick, k: -1 }); g.look(y + Math.PI, 0.04); }, 50); b.x = 1; b.z = 8; F.b.x = 1.2; F.b.z = 3.6;`);
  await sleep(700); await pic('stand'); await js('pup.b = 64; pup.m = 1.57'); await sleep(450); await pic('walk'); await js('pup.b = 65; pup.m = -1.57'); await sleep(600); await pic('run'); await js('pup.b = 16; F.shotAt = w.tick + 999'); await sleep(700); await pic('aim'); await js('pup.b = 0; F.jamUntil = w.tick + 200'); await sleep(900); await pic('jam'); await js('F.jamUntil = 0; w.grain(F.actor.pid, b.x + 1, b.z)'); await sleep(250); await pic('throw'); if (s.errors.length) console.log(s.errors.slice(0, 3));
};
const first = async (): Promise<void> => {
  const s = await seat(b, srv.url, 'F', { width: 1280, height: 720 }); await act(s, 'practice', 'F', 'farmer'); await until(s, "d.phase?.phase==='hunt'", 40_000); await sleep(800); await s.page.screenshot({ path: 'tests/e2e/out/f-view.png' });
  await s.page.mouse.move(640, 300); await s.page.mouse.down({ button: 'right' }); await sleep(600); await s.page.screenshot({ path: 'tests/e2e/out/f-view-aim.png' }); await s.page.mouse.up({ button: 'right' });
};
await Promise.all(process.argv[2] === "first" ? [first()] : [hider(), first()]); await b.close(); srv.stop(); process.exit(0);
