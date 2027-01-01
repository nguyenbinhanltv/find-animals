// Shared helpers for browser play-tests: a real server, real Chromium windows.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import type { HapKind } from '../../src/shared/happenings.ts';
import { getNav } from '../../src/shared/nav.ts';
import { getMap } from '../../src/shared/map.ts';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

export const OUT = 'tests/e2e/out';
/** Where the build is. Another folder when somebody else is using that one. */
export const DIST = process.env.DIST ?? 'dist';
mkdirSync(OUT, { recursive: true });
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function serve(port: number, env: Record<string, string> = {}): Promise<{ url: string; stop: () => void }> {
  const p: ChildProcess = spawn(process.execPath, [`${DIST}/server.mjs`], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((ok, bad) => { p.stdout!.on('data', (d) => { if (String(d).includes('http')) ok(); }); p.on('exit', (c) => bad(new Error(`server exited ${c}`))); });
  return { url: `http://127.0.0.1:${port}`, stop: () => { p.removeAllListeners('exit'); p.stdout!.destroy(); p.kill(); p.unref(); } };
}
/**
 * The real server, with a string through the wall: what happens in the yard, and who stands where. The string is tied on
 * here, so that nobody can find one on the server that people play on.
 */
const STRING = `
  import { Director } from './src/shared/happenings.ts';
  import './src/server/index.ts';
  let d = null; const begin = Director.prototype.begin; Director.prototype.begin = function (...q) { d = this; return begin.apply(this, q); };
  process.on('message', (m) => {
    if (!d || !m || typeof m !== 'object') return;
    const w = d.w, me = [...w.actors.values()].find((a) => a.role === 'hider').animal, f = w.farmer.b;
    if (m.play) { const h = d.play(m.play); if (h && m.play === 'ufo') { h.x = me.b.x; h.z = me.b.z; } process.send({ play: m.play, t: h?.t }); }
    // Everybody in a row, the Farmer in front of them.
    if (m.group) { const x = 0, z = 4, real = w.animals.filter((a) => !a.owner && a.b.y < 0.1).slice(0, 5); [me, ...real].forEach((a, i) => { Object.assign(a.b, { x: x - 3 + i * 1.2, z, y: 0, vx: 0, vz: 0, speed: 0, act: 0, actT: 0, lock: 0 }); }); Object.assign(f, { x, z: z + 7.5, vx: 0, vz: 0 }); process.send({ group: me.id }); }
    if (m.face) { Object.assign(f, { x: me.b.x, z: me.b.z + 5, vx: 0, vz: 0 }); process.send({ face: me.id }); }
  });`;
export type Pull = (m: { play?: HapKind; group?: 1; face?: 1 }) => Promise<{ t?: number }>;
export async function strung(port: number, env: Record<string, string> = {}): Promise<{ url: string; stop: () => void; pull: Pull }> {
  const outfile = `${DIST}/strung-${port}.mjs`; await build({ stdin: { contents: STRING, resolveDir: process.cwd(), loader: 'js' }, bundle: true, platform: 'node', format: 'esm', target: 'node20', external: ['ws'], outfile, logLevel: 'warning' });
  const p = spawn(process.execPath, [outfile], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ...env }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] });
  await new Promise<void>((ok, bad) => { p.stdout!.on('data', (d) => { if (String(d).includes('http')) ok(); }); p.on('exit', (c) => bad(new Error(`server exited ${c}`))); });
  return { url: `http://127.0.0.1:${port}`, stop: () => { p.removeAllListeners('exit'); p.stdout!.destroy(); p.kill(); p.unref(); rmSync(outfile, { force: true }); }, pull: (m) => new Promise((ok) => { p.once('message', (a) => ok(a as never)); p.send(m); }) };
}
export const launch = (...more: string[]): Promise<Browser> => chromium.launch({ channel: 'chromium', args: [...more, '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });

export interface Seat { page: Page; ctx: BrowserContext; errors: string[]; name: string }
export async function seat(b: Browser, url: string, name: string, size = { width: 1280, height: 720 }, query = ''): Promise<Seat> {
  const ctx = await b.newContext({ viewport: size }), page = await ctx.newPage(), errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}\n${e.stack ?? ''}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  await page.goto(`${url}/?debug=nolock${query}`);
  await page.waitForFunction(() => !!(window as any).game?.debug?.me?.animal, null, { timeout: 60_000 });
  return { page, ctx, errors, name };
}
export const dbg = <T>(s: Seat, f: (d: any) => T): Promise<T> => s.page.evaluate(`(${f.toString()})(window.game.debug)`) as Promise<T>;
export const until = (s: Seat, f: string, timeout = 30_000): Promise<unknown> => s.page.waitForFunction(`(() => { const d = window.game?.debug; return !!d && (${f}); })()`, null, { timeout, polling: 50 });
export const act = (s: Seat, name: string, ...a: unknown[]): Promise<void> => s.page.evaluate(([n, x]) => { (window as any).game.actions[n as string](...(x as unknown[])); }, [name, a] as const);
export const shot = (s: Seat, file: string): Promise<Buffer> => s.page.screenshot({ path: `${OUT}/${file}.png` });

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const look = (s: Seat, yaw: number, pitch = -0.1): Promise<void> => s.page.evaluate(([y, p]) => { (window as any).game.look(y, p); }, [yaw, pitch] as const);
/** Walks somebody with real keys along the shared nav grid. `at` may move. */
export async function walk(s: Seat, at: () => Promise<{ x: number; z: number }>, stop: number, run = false, ms = 25_000): Promise<boolean> {
  const info = await dbg(s, (d) => ({ yard: d.phase.yard, role: d.phase.role })), nav = getNav(getMap(info.yard), info.role === 'farmer' ? 'farmer' : 'big');
  const end = Date.now() + ms; let down = false; if (run) await s.page.keyboard.down('ShiftLeft');
  try {
    while (Date.now() < end) {
      const me = await dbg(s, (d) => { const b = d.farmer ?? d.body; return b && { x: b.x, z: b.z }; }), to = await at(); if (!me) return false;
      if (Math.hypot(to.x - me.x, to.z - me.z) < stop) return true;
      const path = nav.path(me.x, me.z, to.x, to.z), p = path?.find((q) => Math.hypot(q.x - me.x, q.z - me.z) > 0.5) ?? to;
      await look(s, Math.atan2(p.x - me.x, p.z - me.z)); if (!down) { await s.page.keyboard.down('KeyW'); down = true; } await sleep(60);
    }
    return false;
  } finally { await s.page.keyboard.up('KeyW'); if (run) await s.page.keyboard.up('ShiftLeft'); }
}
export const bodyOf = (s: Seat): Promise<{ x: number; z: number; y: number; id: number }> => dbg(s, (d) => ({ x: d.body?.x ?? 0, y: d.body?.y ?? 0, z: d.body?.z ?? 0, id: d.me?.animal ?? 0 }));
/** Aim with the right button until focus is full on `id`, then take the picture. */
export async function snapAt(f: Seat, target: () => Promise<{ x: number; z: number; y: number; id: number }>, h = 0.35, before?: () => Promise<void>, ms = 9000): Promise<boolean> {
  await f.page.mouse.move(640, 300); await f.page.mouse.down({ button: 'right' });
  try {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) {
      const t = await target(), me = await dbg(f, (d) => d.farmer && { x: d.farmer.x, z: d.farmer.z }); if (!me) return false;
      await look(f, Math.atan2(t.x - me.x, t.z - me.z), Math.atan2(t.y + h - 1.62, Math.hypot(t.x - me.x, t.z - me.z)));
      const [id, n] = await dbg(f, (d) => d.focus); if (id === t.id && n >= 9) { await before?.(); await f.page.mouse.down(); await f.page.mouse.up(); return true; }
    }
    return false;
  } finally { await f.page.mouse.up({ button: 'right' }); }
}
export { wrap };
