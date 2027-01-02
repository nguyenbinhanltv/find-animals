// What a frame costs at each time of the year, from the same tripods: the whole frame, and then the graphics card made to
// finish it (a pixel is read back). All pages stay open and stand still, and take turns in short goes, each time in another
// order. The fastest quarter of the frames counts, so that a busy minute of the computer does not hit one season only.
// Usage (needs `npm run build`; two minutes): node --import tsx tests/e2e/cost.ts [dist folder of an older build to compare with]
import { spawn } from 'node:child_process';
import { act, launch, seat, sleep, until, type Seat } from './lib.ts';
import { SEASONS } from '../../src/shared/season.ts';
import { VIEWS } from './year.ts';

const old = process.argv[2], LOOK = ['yard', 'orchard', 'lake', 'above'], RES = { width: 1920, height: 1080 }, TURNS = 6, GO = 450;
const serve = (dir: string, port: number): Promise<{ url: string; stop(): void }> => new Promise((done) => { const p = spawn(process.execPath, [`${dir}/server.mjs`], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout!.once('data', () => done({ url: `http://127.0.0.1:${port}`, stop: () => p.kill() })); });
const now = await serve('dist', 8941), then = old ? await serve(old, 8942) : null, b = await launch(), cells = [...(then ? ['before'] : []), ...SEASONS, 'shower'];
const cost = new Map<string, number[][]>(cells.map((c) => [c, LOOK.map(() => [])])), seen = new Map<string, string>(), pages = new Map<string, Seat>();

for (const c of cells) {
  const s = await seat(b, (c === 'before' ? then! : now).url, 'Cost', RES, c === 'before' ? '' : `&season=${c === 'shower' ? 'spring' : c}`); pages.set(c, s);
  await s.page.evaluate("window.game.applyQuality('high')"); await act(s, 'practice', 'Cost', 'hider'); await until(s, "d.phase.phase==='prep'", 60_000);
  await s.page.evaluate('(() => { const r = window.game.conn.room; r.phase = "results"; r.forced = { yard: 2, npcs: 100 }; r.start(); })()'); await until(s, "d.phase.phase==='prep' && d.phase.yard===2", 60_000); await act(s, 'pick', 3); await sleep(200);
  await s.page.evaluate('(() => { const r = window.game.conn.room; r.ends = r.world.tick + 1; })()'); await until(s, "d.phase.phase==='hunt'", 60_000);
  if (c === 'shower') await s.page.evaluate('(() => { const w = window.game.conn.room.world, t = w.tick + 2; w.rain = { t, until: t + 4000 }; w.emit({ e: "rain", ...w.rain }); })()');
  await sleep(1500); await s.page.evaluate('(() => { const g = window.game; g.whole = g.frame.bind(g); g.frame = () => {}; })()');
}
for (let turn = 0; turn < TURNS; turn++) for (let k = 0; k < cells.length; k++) {
  const c = cells[(k * (turn % 2 ? cells.length - 1 : 1) + turn) % cells.length];
  for (const [i, v] of LOOK.entries()) {
    const r = await pages.get(c)!.page.evaluate(async ([x, y, z, yaw, pitch, fov, ms]) => {
      const g = (window as any).game, cam = g.p.camera ?? g.camera, gl = g.p.renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), t: number[] = [];
      // Works in old builds as well, which have no tripod.
      g.moveCamera = (): void => { cam.position.set(x, y, z); cam.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ'); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
      g.frame = (n: number): void => { const a = performance.now(); g.whole(n); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); };
      await new Promise((done) => setTimeout(done, ms)); g.frame = (): void => {}; delete g.moveCamera;
      return { ms: t.slice(6), info: `${g.debug.stats.calls} calls, ${Math.round(g.debug.stats.tris / 1000)}k` };
    }, [...VIEWS[v], GO] as [number, number, number, number, number, number, number]);
    cost.get(c)![i].push(...r.ms); seen.set(`${c} ${v}`, r.info);
  }
}
for (const [c, s] of pages) if (s.errors.length) { console.log(c, s.errors[0]); process.exitCode = 1; }
const at = (a: number[], q: number): number => [...a].sort((p, r) => p - r)[Math.floor(a.length * q)] ?? NaN, mean = (a: number[]): number => a.reduce((p, q) => p + q, 0) / a.length, all = (c: string, q: number): number => mean(cost.get(c)!.map((l) => at(l, q)));
console.log(`Whole frame with the graphics card, in ms: fastest quarter / median of about ${Math.round(mean([...cost.values()].flat().map((l) => l.length)))} frames, high, ${RES.width}x${RES.height}, large farm\n| | ${LOOK.join(' | ')} | mean | against ${cells[0]} |\n|${'---|'.repeat(LOOK.length + 3)}`);
for (const c of cells) console.log(`| ${c} | ${LOOK.map((v, i) => `${at(cost.get(c)![i], 0.25).toFixed(1)} / ${at(cost.get(c)![i], 0.5).toFixed(1)} (${seen.get(`${c} ${v}`)})`).join(' | ')} | ${all(c, 0.25).toFixed(2)} / ${all(c, 0.5).toFixed(2)} | ${((all(c, 0.25) / all(cells[0], 0.25) - 1) * 100).toFixed(1)} % / ${((all(c, 0.5) / all(cells[0], 0.5) - 1) * 100).toFixed(1)} % |`);
await b.close(); now.stop(); then?.stop(); process.exit();
