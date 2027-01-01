// Shared helpers for browser play-tests: a real server, real Chromium windows.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

export const OUT = 'tests/e2e/out';
mkdirSync(OUT, { recursive: true });
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function serve(port: number): Promise<{ url: string; stop: () => void }> {
  const p: ChildProcess = spawn(process.execPath, ['dist/server.mjs'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((ok, bad) => { p.stdout!.on('data', (d) => { if (String(d).includes('http')) ok(); }); p.on('exit', (c) => bad(new Error(`server exited ${c}`))); });
  return { url: `http://127.0.0.1:${port}`, stop: () => { p.removeAllListeners('exit'); p.stdout!.destroy(); p.kill(); p.unref(); } };
}
export const launch = (): Promise<Browser> => chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });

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
export const until = (s: Seat, f: string, timeout = 30_000): Promise<unknown> => s.page.waitForFunction(`(() => { const d = window.game.debug; return ${f}; })()`, null, { timeout, polling: 50 });
export const act = (s: Seat, name: string, ...a: unknown[]): Promise<void> => s.page.evaluate(([n, x]) => { (window as any).game.actions[n as string](...(x as unknown[])); }, [name, a] as const);
export const shot = (s: Seat, file: string): Promise<Buffer> => s.page.screenshot({ path: `${OUT}/${file}.png` });
