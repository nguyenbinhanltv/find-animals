// What a frame costs at each time of the year, from the same tripods: the whole frame, and then the graphics card made to
// finish it (a pixel is read back). Every season gets two turns in opposite order, so that a busy minute does not hit one of them only.
// Usage (needs `npm run build`, and a quiet computer; about two minutes): node --import tsx tests/e2e/cost.ts [dist folder of an older build to compare with]
import { spawn } from 'node:child_process';
import { act, launch, seat, sleep, until } from './lib.ts';
import { SEASONS } from '../../src/shared/season.ts';
import { VIEWS } from './year.ts';

const old = process.argv[2], LOOK = ['yard', 'orchard', 'lake', 'above'], RES = { width: 1920, height: 1080 };
const serve = (dir: string, port: number): Promise<{ url: string; stop(): void }> => new Promise((done) => { const p = spawn(process.execPath, [`${dir}/server.mjs`], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout!.once('data', () => done({ url: `http://127.0.0.1:${port}`, stop: () => p.kill() })); });
const now = await serve('dist', 8941), then = old ? await serve(old, 8942) : null, b = await launch(), cells = [...(then ? ['before'] : []), ...SEASONS, 'shower'];
const cost = new Map<string, number[][]>(cells.map((c) => [c, LOOK.map(() => [])])), seen = new Map<string, string>();

for (const c of [...cells, ...[...cells].reverse()]) {
  const s = await seat(b, (c === 'before' ? then! : now).url, 'Cost', RES, c === 'before' ? '' : `&season=${c === 'shower' ? 'spring' : c}`);
  await s.page.evaluate("window.game.applyQuality('high')"); await act(s, 'practice', 'Cost', 'hider'); await until(s, "d.phase.phase==='prep'", 60_000);
  await s.page.evaluate('(() => { const r = window.game.conn.room; r.phase = "results"; r.forced = { yard: 2, npcs: 100 }; r.start(); })()'); await until(s, "d.phase.phase==='prep' && d.phase.yard===2", 60_000); await act(s, 'pick', 3); await sleep(200);
  await s.page.evaluate('(() => { const r = window.game.conn.room; r.ends = r.world.tick + 1; })()'); await until(s, "d.phase.phase==='hunt'", 60_000);
  if (c === 'shower') await s.page.evaluate('(() => { const w = window.game.conn.room.world, t = w.tick + 2; w.rain = { t, until: t + 4000 }; w.emit({ e: "rain", ...w.rain }); })()');
  await sleep(2500);
  for (const [i, v] of LOOK.entries()) {
    const r = await s.page.evaluate(async ([x, y, z, yaw, pitch, fov]) => {
      const g = (window as any).game, cam = g.p.camera ?? g.camera, gl = g.p.renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), o = g.frame.bind(g), t: number[] = [];
      // Works in old builds as well, which have no tripod.
      g.moveCamera = (): void => { cam.position.set(x, y, z); cam.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ'); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
      g.frame = (n: number): void => { const a = performance.now(); o(n); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); };
      await new Promise((done) => setTimeout(done, 1500)); delete g.frame; delete g.moveCamera; t.splice(0, 10); t.sort((p, q) => p - q);
      return { ms: t[t.length >> 1], info: `${g.debug.stats.calls} calls, ${Math.round(g.debug.stats.tris / 1000)}k` };
    }, VIEWS[v] as [number, number, number, number, number, number]);
    cost.get(c)![i].push(r.ms); seen.set(`${c} ${v}`, r.info);
  }
  if (s.errors.length) { console.log(c, s.errors[0]); process.exitCode = 1; } await s.ctx.close();
}
const mean = (a: number[]): number => a.reduce((p, q) => p + q, 0) / a.length, all = (c: string): number => mean(cost.get(c)!.map(mean)), base = all(cells[0]);
console.log(`Whole frame with the graphics card, in ms (median of 1.5 s, mean of two turns), high, ${RES.width}x${RES.height}, large farm\n| | ${LOOK.join(' | ')} | mean | against ${cells[0]} |\n|${'---|'.repeat(LOOK.length + 3)}`);
for (const c of cells) console.log(`| ${c} | ${LOOK.map((v, i) => `${cost.get(c)![i].map((n) => n.toFixed(1)).join(' / ')} (${seen.get(`${c} ${v}`)})`).join(' | ')} | ${all(c).toFixed(2)} | ${((all(c) / base - 1) * 100).toFixed(1)} % |`);
await b.close(); now.stop(); then?.stop(); process.exit();
