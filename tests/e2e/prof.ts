// CPU profile of the busiest scene in practice mode. Usage: node --import tsx tests/e2e/prof.ts <out.cpuprofile> [quality]
import { writeFileSync } from 'node:fs';
import { act, launch, seat, serve, sleep, until } from './lib.ts';
const srv = await serve(8922), b = await launch(), s = await seat(b, srv.url, 'P', { width: 1920, height: 1080 }); await act(s, 'practice', 'P', 'hider'); await until(s, "d.phase?.phase==='prep'"); await act(s, 'pick', 3); await until(s, "d.phase.phase==='hunt'", 30_000);
await s.page.evaluate(`(() => { const g = window.game; g.p.ui.settings.quality = '${process.argv[3] ?? 'high'}'; g.applyQuality('${process.argv[3] ?? 'high'}'); const w = g.conn.room.world, a = [...w.actors.values()].find((x) => !x.bot), b = a.animal.b; b.x = 0; b.z = 14; g.look(Math.PI, -0.12); })()`); await sleep(1200);
const c = await s.ctx.newCDPSession(s.page); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start'); await sleep(5000); const { profile } = await c.send('Profiler.stop'); writeFileSync(process.argv[2], JSON.stringify(profile));
console.log(await s.page.evaluate('JSON.stringify([game.stats, game.debug.animals.length])')); await b.close(); srv.stop(); process.exit(0);
