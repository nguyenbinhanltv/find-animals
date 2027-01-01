// Real pointer lock in one window: lock on start, curtain when it is lost, back in on click, settings keep the mouse free.
import assert from 'node:assert/strict';
import { dbg, launch, serve, shot, sleep, until, type Seat } from './lib.ts';
const srv = await serve(8913), b = await launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message)); const s: Seat = { page, ctx, errors, name: 'P' };
const locked = (): Promise<boolean> => page.evaluate(() => !!document.pointerLockElement);
try {
  await page.goto(`${srv.url}/?debug`); await until(s, 'd.me?.animal', 60_000);
  await page.getByRole('button', { name: /Nông Dân/ }).click(); await until(s, "d.phase?.phase==='prep'"); await sleep(600); assert.ok(await locked(), 'starting practice should capture the mouse');
  await until(s, "d.phase.phase==='hunt'", 25_000); const y0 = await dbg(s, (d) => d.yaw); await page.mouse.move(600, 300); await page.mouse.move(700, 300, { steps: 5 }); await sleep(200); assert.notEqual(await dbg(s, (d) => d.yaw), y0, 'the mouse should turn the head');
  await page.evaluate(() => document.exitPointerLock()); await sleep(900); assert.ok(!(await locked())); await shot(s, 'd1-paused'); const t = await dbg(s, (d) => d.yaw); await page.mouse.move(300, 200, { steps: 3 }); await sleep(100); assert.equal(await dbg(s, (d) => d.yaw), t, 'no turning while paused');
  await sleep(1200); await page.mouse.click(640, 360); await sleep(700); if (!(await locked())) { await page.getByRole('button').filter({ hasText: /tiếp|Vào lại|Chơi/i }).first().click(); await sleep(700); } assert.ok(await locked(), 'a click should capture the mouse again');
  for (const [w, h] of [[900, 600], [1600, 900]] as const) { await page.setViewportSize({ width: w, height: h }); await sleep(300); const c = await page.evaluate(() => { const v = document.querySelector('canvas')!; return [v.clientWidth, v.clientHeight]; }); assert.deepEqual(c, [w, h]); }
  assert.deepEqual(errors, []); console.log('pointer lock, pause, resume and resize work');
} catch (e) { await shot(s, 'fail-pointer'); console.error(e); process.exitCode = 1; } finally { await b.close(); srv.stop(); setTimeout(() => process.exit(), 100); }
