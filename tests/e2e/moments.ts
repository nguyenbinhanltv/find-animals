// Frame-by-frame look at the moments that are hard to catch by hand. Practice mode, so the room is right here in the page.
import { act, launch, seat, serve, sleep, until } from './lib.ts';
const srv = await serve(8916), b = await launch(), s = await seat(b, srv.url, 'M', { width: 800, height: 500 }); await act(s, 'practice', 'M', 'hider'); await until(s, "d.phase?.phase==='prep'"); await act(s, 'pick', 1); await until(s, "d.phase.phase==='hunt'", 30_000);
const js = (f: string): Promise<unknown> => s.page.evaluate(`(() => { const g = window.game, w = g.conn.room.world, a = [...w.actors.values()].find(x => !x.bot), b = a.animal.b; ${f} })()`), pic = (n: string): Promise<Buffer> => s.page.screenshot({ path: `tests/e2e/out/m-${n}.png` });
await js("w.farmer.b.x = 10; w.farmer.b.z = 14; document.querySelector('#ui').style.display='none'");
await js('b.x = 9.5; b.z = 3; b.yaw = Math.PI/2; b.act = 0; g.look(2.4, -0.22)'); await s.page.keyboard.down('KeyW'); await sleep(900); await pic('swim'); await s.page.keyboard.up('KeyW'); await js('g.look(b.yaw + 2.2, -0.15)'); await s.page.keyboard.press('Digit2'); await sleep(500); await pic('dip');
await js('b.x = 0; b.z = 6; b.yaw = 1.2; g.look(2.6, -0.2); g.morph = 3'); for (const [i, t] of [250, 300, 260, 130, 130, 200].entries()) { await sleep(t); await pic(`morph${i}`); }
await js("w.farmer.b.x = b.x + 1.2; w.farmer.b.z = b.z + 3.4; g.look(Math.atan2(w.farmer.b.x - b.x, w.farmer.b.z - b.z), -0.02)"); await sleep(350); await pic('farmer');
await js("a.card = 'hayfever'; a.cardUsed = false"); await s.page.keyboard.press('KeyF'); await sleep(900); await pic('dust'); await sleep(2200);
await js('const n = w.animals.filter(q => !q.owner && q.b.sp === 2)[0]; n.b.x = 2.2; n.b.z = 7.5; w.capture(a, w.tick); w.onCaught(a);'); await sleep(450); await pic('caught0'); await sleep(900); await pic('caught1'); await js("document.querySelector('#ui').style.display=''"); await sleep(600); await pic('spectate');
if (s.errors.length) console.log(s.errors.filter((e) => !e.includes('404')).slice(0, 3)); await b.close(); srv.stop(); process.exit(0);
