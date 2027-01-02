// The awkward moments: double clicks, arriving mid-round, being photographed with the wheel open, slow clicks,
// a mouse that is needed for the costume rack, dying with the wheel open, a dropped line and a server that never comes back.
import assert from 'node:assert/strict';
import { dbg, launch, seat, serve, shot, sleep, until, type Seat } from './lib.ts';

const t0 = Date.now(), log = (s: string): void => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`);
const srv = await serve(8918), b1 = await launch(), b2 = await launch(), seats: Seat[] = [];
const open = async (b: typeof b1, n: string, q = ''): Promise<Seat> => { const s = await seat(b, srv.url, n, { width: 1280, height: 720 }, q); seats.push(s); return s; };
const seen = (s: Seat, css: string): Promise<boolean> => s.page.locator(css).first().isVisible();

async function friends(): Promise<void> {
  const a = await open(b1, 'An'), b = await open(b1, 'Bình'), c = await open(b1, 'Chi');
  await a.page.fill('#ld-name', 'An'); await a.page.getByRole('button', { name: /Mở sân/ }).dblclick(); await until(a, "d.mode==='room' && d.me?.animal"); const code = new URL(a.page.url()).searchParams.get('room')!;
  await b.page.fill('#ld-name', 'Bình'); await b.page.fill('#ld-code', code); await b.page.getByRole('button', { name: /^Vào$/ }).dblclick(); await until(b, "d.mode==='room' && d.me?.animal");
  await sleep(1200); assert.equal(await dbg(a, (d) => d.players.length), 2, 'double clicks must not seat ghosts'); log('double click on Host and Join: one seat each');
  assert.ok(await seen(a, '.hud .tools.hider'), 'the lobby should show what the keys do'); assert.ok(await seen(a, '.hint .walk')); await shot(a, 'u1-lobby');
  assert.ok(await seen(a, '#ld-b-match')); assert.ok(!(await seen(b, '#ld-b-match')), 'a guest can only read the board');
  const rule = (s: Seat): Promise<string> => s.page.locator('.board li:has(#ld-b-match) em').innerText(), before = await rule(b); await a.page.locator('label[for=ld-b-match]').click(); await sleep(700); assert.notEqual(await rule(b), before, 'what the host writes, the others read'); await a.page.locator('label[for=ld-b-match]').click(); await sleep(500); assert.equal(await rule(b), before); log('the board: the host writes, the guest reads');
  // Line drops for a moment.
  await b.page.evaluate('window.game.conn.ws.close()'); await b.page.waitForSelector('.offline:not([hidden])', { timeout: 3000 }); await shot(b, 'u2-offline'); await b.page.waitForSelector('.offline', { state: 'hidden', timeout: 8000 }); await sleep(2500);
  assert.equal(await dbg(a, (d) => d.players.length), 2); assert.ok(await dbg(b, (d) => d.mode === 'room' && !!d.me?.animal)); log('a dropped line comes back to the same seat, banner gone');
  await a.page.getByRole('button', { name: /Bắt đầu/ }).click(); await until(a, "d.phase?.phase==='prep'");
  await c.page.fill('#ld-name', 'Chi'); await c.page.fill('#ld-code', code); await c.page.getByRole('button', { name: /^Vào$/ }).click(); await until(c, "d.mode==='room' && d.phase?.role==='waiting'"); await sleep(500);
  assert.ok(!(await c.page.getByRole('button', { name: /Mở sân/ }).isVisible()), 'no title buttons while waiting'); assert.ok(await c.page.getByRole('button', { name: /Rời sân/ }).isVisible()); assert.ok(await c.page.getByRole('button', { name: /Cài đặt/ }).isVisible()); assert.ok(await seen(c, '.waiting')); await shot(c, 'u3-waiting'); log('a late friend sees the roster, a clock and the way out');
  const h = (await dbg(a, (d) => d.phase.role)) === 'hider' ? a : b, f = h === a ? b : a; for (const s of [f, h]) { const pair = s === f ? '.dark' : '.brief'; if (s === h) { await s.page.locator('.disguise').first().click(); await s.page.waitForSelector('.brief .kard.kept'); } assert.equal(await s.page.locator(`${pair} .kard:visible`).count(), 2); const kept = (): Promise<string> => s.page.locator(`${pair} .kard.kept`).innerText(), was = await kept(); await s.page.keyboard.press('KeyF'); await sleep(600); assert.notEqual(await kept(), was, 'F keeps the other card'); } log('two cards, and F swaps them'); await until(h, "d.phase.phase==='hunt'", 20_000); await sleep(700); assert.ok(await seen(h, '.cardnote'), 'the card explains itself at the start of the hunt'); await shot(h, 'u4-card');
  srv.stop(); await until(b, "d.mode==='title'", 45_000); await sleep(300); assert.ok(!(await seen(b, '.offline')), 'the banner must not outlive the room'); await shot(b, 'u5-gone'); log('server gone: back to the sign-post, no banner left behind');
  await b.page.getByRole('button', { name: /Mở sân/ }).click(); await b.page.locator('.err', { hasText: /máy chủ/ }).waitFor({ timeout: 12_000 }); log('and hosting says why it fails');
}

async function alone(): Promise<void> {
  const ctx = await b2.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(), errors: string[] = [], s: Seat = { page, ctx, errors, name: 'solo' }; seats.push(s); page.on('pageerror', (e) => errors.push(e.message));
  const locked = (): Promise<boolean> => page.evaluate(() => !!document.pointerLockElement), js = (f: string): Promise<unknown> => page.evaluate(`(() => { const g = window.game, w = g.conn.room.world, a = [...w.actors.values()].find(x => !x.bot); ${f} })()`);
  await page.goto(`${srv.url}/?debug`); await until(s, 'd.me?.animal', 60_000); await page.getByRole('button', { name: /Kẻ Trốn/ }).click(); await page.waitForSelector('.picker:not([hidden])', { timeout: 8000 });
  await sleep(300); assert.ok(!(await locked()), 'the costume rack needs the mouse'); assert.equal(await page.locator('.disguise').count(), 10); assert.ok(await seen(s, '.brief .jobs li'), 'which costume depends on the list, so the list is there'); await shot(s, 'u6-picker'); await page.locator('.disguise').nth(3).click(); await until(s, 'd.me.picked'); await sleep(400); assert.ok(await locked(), 'after choosing, the mouse turns the head'); log('rack by mouse, then the mouse is yours');
  await until(s, "d.phase.phase==='hunt'", 25_000); await sleep(300);
  // The loudspeaker: what it says and what to do now, then one line about how it went.
  await js("w.show.play('three')"); await page.waitForSelector('.happen:not([hidden]) .now', { timeout: 3000 }); await sleep(400); assert.ok((await page.locator('.happen .now').innerText()).length > 8); await shot(s, 'u6b-event'); await page.waitForSelector('.happen.upshot', { timeout: 20_000 }); log('the loudspeaker speaks, and says how it went');
  // Pictures may be taken while the wheel is open.
  await page.keyboard.down('KeyQ'); await page.waitForSelector('.wheel:not([hidden])'); await js('g.conn.room.rule = { ...g.conn.room.rule, need: 3 }; w.capture(a, w.tick); w.onCaught(a);'); await until(s, "d.phase.role==='spectator'"); await sleep(300); assert.ok(!(await seen(s, '.wheel')), 'the wheel must not stay over a ghost'); await page.keyboard.up('KeyQ'); assert.ok(await locked(), 'a ghost turns its head with the mouse'); assert.ok(await seen(s, '.errands.haunts li'), 'a ghost takes its list along');
  await sleep(2500); await shot(s, 'u7-ghost'); await page.keyboard.press('Digit3'); await page.waitForSelector('.heckle', { timeout: 3000 });
  // Everything that needs a mouse is behind the curtain.
  await page.evaluate(() => document.exitPointerLock()); await page.waitForSelector('.paused:not([hidden])'); await page.locator('.paused .corner .chip').nth(1).click(); assert.ok(await seen(s, 'dialog[open]')); await page.locator('dialog .tabs label').nth(1).click(); assert.equal(await page.locator('dialog .almanac li').count(), 11); await page.locator('dialog .tabs label').nth(2).click(); assert.equal(await page.locator('dialog .almanac li').count(), 12); await shot(s, 'u8-help'); await page.keyboard.press('Escape');
  await page.waitForSelector('dialog[open]', { state: 'hidden' }); await page.locator('.paused .corner .chip').nth(0).waitFor({ timeout: 3000 }); await sleep(1300); await page.locator('.paused .veil').click(); await page.waitForSelector('.paused', { state: 'hidden' }); log('ghost: no wheel, its own list, help and the door behind the curtain');
  await js('const pic = w.finalPhoto(); w.photos.push(pic, { ...pic }); for (const q of w.actors.values()) if (q.role === "hider" && q.caughtAt < 0) { w.capture(q, w.tick); w.onCaught(q); }'); await until(s, "d.phase.phase==='results'"); await page.waitForSelector('.acts .plank.red', { timeout: 15_000 }); await sleep(600); await shot(s, 'u9-results');
  const got = await page.locator('.strip li').count(); assert.ok(got >= 2); await page.waitForSelector('.strip li.got .mini', { timeout: 8000 }); await page.locator('.strip .mini').first().click(); assert.ok(await seen(s, '.bigview')); await shot(s, 'u9b-big'); await page.keyboard.press('Escape'); await sleep(300); assert.ok(!(await seen(s, '.bigview')), 'Esc puts the picture back'); log(`the strip: ${got} small prints`);
  // People press buttons slowly, across several refreshes of the ready list.
  const box = (await page.locator('.acts .plank.red').boundingBox())!; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await sleep(1100); await page.mouse.up(); await until(s, "d.phase.phase!=='results'", 3000); log('a slow click on Play again counts');
}
const done = await Promise.allSettled([friends(), alone()]); let bad = 0;
for (const [i, d] of done.entries()) if (d.status === 'rejected') { bad++; console.error(`${['friends', 'alone'][i]} FAILED:`, d.reason); }
for (const s of seats) { const e = s.errors.filter((x) => !/ERR_CONNECTION|WebSocket/.test(x)); if (e.length) { bad++; console.error(e.slice(0, 3).join('\n')); } if (bad) await shot(s, `fail-${s.name}`).catch(() => {}); }
srv.stop(); log(bad ? `${bad} problem(s)` : 'every awkward moment handled'); void b1.close(); void b2.close(); setTimeout(() => process.exit(bad ? 1 : 0), 1000);

