// The farm at every time of the year, from a tripod. For eyes, not for asserting: look at the pictures.
// Usage (needs `npm run build`): node --import tsx tests/e2e/year.ts [seasons|all] [views|all] [out folder] [yard 0-2] [quality]
//   e.g. node --import tsx tests/e2e/year.ts winter,spring gate,lake tests/e2e/out/year 2 high
// Extra switches: RAIN=1 (spring, in the middle of a shower), HAP=snow|dark|… (that event, 4 s in), PORT, UI=1 (leave the interface on).
import { mkdirSync } from 'node:fs';
import { act, launch, seat, serve, sleep, until } from './lib.ts';
import { SEASONS } from '../../src/shared/season.ts';

/** x, y, z, yaw (0 looks along +z), pitch, field of view. */
export const VIEWS: Record<string, [number, number, number, number, number, number]> = {
  gate: [0, 1.7, 22.5, Math.PI, -0.02, 60], yard: [0, 1.6, 12.6, Math.PI, -0.06, 66], barn: [-7, 1.6, 1.5, -1.75, 0, 66], inside: [-15.2, 1.6, -2, -1.57, -0.08, 70], fence: [-44.2, 1.62, 6.9, -1.45, -0.06, 66], embers: [-6.6, 1.5, -0.6, -2.14, -0.22, 60],
  hay: [-1.6, 1.6, -4, Math.PI, -0.08, 66], lake: [9.6, 1.9, 9.5, 2.05, -0.12, 66], shore: [31.6, 1.6, 8.6, -2.1, -0.16, 66], mud: [25.8, 1.7, -8.6, 2.2, -0.14, 66], orchard: [26.2, 1.7, 13.4, 0.7, -0.02, 66],
  garden: [-12.4, 1.7, 9, -1.15, -0.08, 66], corn: [9, 1.7, 21, -0.75, -0.04, 66], coop: [-17.2, 1.7, -11.4, -2.2, -0.08, 66], lane: [-29.4, 1.7, 9.6, -2.6, -0.03, 66], market: [-36.6, 1.7, 10.6, -1.35, -0.05, 66],
  machines: [-35.6, 1.7, -18.2, -2.2, -0.05, 66], mill: [34.6, 1.7, 3.4, 1.75, 0.06, 66], pasture: [34.6, 1.7, -14.8, 2.5, -0.05, 66], grass: [-15.6, 0.5, 23.6, -2.2, -0.12, 60], eaves: [-13.6, 1.5, -6.6, -2.4, 0.16, 66], above: [-34, 30, 40, 2.5, -0.62, 60],
  star: [-10.5, 1.7, 28, 2.66, 0.14, 60], rows: [-20.6, 1.2, 21.4, -2.45, -0.24, 60], lilies: [22.4, 0.9, 9.6, 3.5, -0.2, 60],
  // Where the season's own things are: the gate from inside, the tower, the gable of the barn, the market, and the western fence of each yard.
  back: [0, 1.62, 7, 0, 0.1, 66], tower: [7.6, 1.62, 6.4, 0.65, 0.12, 60], gable: [-5.5, 1.62, -1, -1.5, 0.22, 66], stalls: [-38.4, 1.62, 3.2, -1.45, 0, 66], fair: [-37.6, 1.62, 8.6, -1.57, 0, 66], west: [-31.4, 1.62, 8.4, -1.57, -0.02, 66], plot: [-8.6, 1.62, 7, -1.57, -0.03, 66], north: [-1, 1.62, 8.4, Math.PI, -0.1, 66],
};
if (process.argv[1]?.replace(/\\/g, '/').endsWith('year.ts')) {
  const [ss = 'all', vs = 'all', out = 'tests/e2e/out/year', yard = '2', quality = 'high'] = process.argv.slice(2), hap = process.env.HAP ?? (process.env.RAIN ? 'rain' : ''); mkdirSync(out, { recursive: true });
  const srv = await serve(Number(process.env.PORT ?? 8931)), b = await launch();
  for (const s of ss === 'all' ? SEASONS : ss.split(',')) {
    const g = await seat(b, srv.url, 'Year', { width: 1280, height: 720 }, `&season=${s}`);
    await g.page.evaluate(`window.game.applyQuality('${quality}')`);
    await act(g, 'practice', 'Year', 'hider'); await until(g, "d.phase.phase==='prep'", 60_000);
    // In practice the room is right here in the page, so it can be told how much of the farm to open.
    await g.page.evaluate(`(() => { const r = window.game.conn.room; r.phase = 'results'; r.forced = { yard: ${yard}, npcs: ${[50, 80, 100][Number(yard)]} }; r.start(); })()`);
    await until(g, `d.phase.phase==='prep' && d.phase.yard===${yard}`, 60_000); await act(g, 'pick', 3); await sleep(300); await g.page.evaluate('(() => { const r = window.game.conn.room; r.ends = r.world.tick + 1; })()'); await until(g, "d.phase.phase==='hunt'", 60_000);
    if (!process.env.UI) await g.page.addStyleTag({ content: '#ui,#tags{display:none!important}' });
    await sleep(Number(process.env.WAIT ?? 1500));
    if (hap === 'rain') await g.page.evaluate(`(() => { const w = window.game.conn.room.world, t = w.tick + 2; w.rain = { t, until: t + 4000 }; w.emit({ e: 'rain', ...w.rain }); })()`);
    else if (hap) await g.page.evaluate(`window.game.conn.room.world.show.play('${hap}')`);
    if (hap) await sleep(4000);
    for (const v of vs === 'all' ? Object.keys(VIEWS) : vs.split(',')) {
      const [x, y, z, yaw, pitch, fov] = VIEWS[v]; await g.page.evaluate(`window.game.pose = ${JSON.stringify({ x, y, z, yaw, pitch, fov })}`);
      await sleep(350); await g.page.screenshot({ path: `${out}/${s}-${v}.png` });
    }
    if (g.errors.length) { console.log(s, g.errors.slice(0, 3)); process.exitCode = 1; }
    await g.ctx.close();
  }
  await b.close(); srv.stop(); console.log(out); process.exit();
}
