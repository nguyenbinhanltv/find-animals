// Four friends with microphones, a round, and a Farmer who must not overhear anything.
// The browsers get a recording instead of a microphone: somebody humming words, with breaths.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, dbg, launch, OUT, seat, serve, shot, sleep, until, type Seat } from './lib.ts';

process.on('uncaughtException', (e) => { console.log(String(e.stack ?? e).slice(0, 900)); process.exit(1); });
const t0 = Date.now(), log = (s: string): void => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`);
const RATE = 48_000, SECS = 6, pcm = Buffer.alloc(44 + RATE * SECS * 2), wav = resolve(OUT, 'voice.wav');
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + RATE * SECS * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(RATE * SECS * 2, 40);
for (let i = 0, ph = 0; i < RATE * SECS; i++) { const t = i / RATE, f = 130 + 30 * Math.sin(t * 5) + 15 * Math.sin(t * 17), word = Math.max(0, Math.sin(t * Math.PI * 3)) ** 0.5 * (t % 3 < 2.2 ? 1 : 0); ph += f / RATE; let v = 0; for (let h = 1; h < 14; h++) v += Math.sin(ph * h * 2 * Math.PI) / h * (h > 2 && h < 7 ? 1.6 : 0.8); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * word * 0.16 + (Math.random() - 0.5) * 0.002)) * 32000), 44 + i * 2); }
writeFileSync(wav, pcm);

const srv = await serve(8921), media = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`], talkers = await launch(...media), deaf = await launch('--use-fake-device-for-media-stream', '--deny-permission-prompts');
const a = await seat(talkers, srv.url, 'An'); await act(a, 'host', 'An'); await until(a, "d.mode==='room' && d.me?.animal"); const code = new URL(a.page.url()).searchParams.get('room')!;
const join = async (n: string, b = talkers): Promise<Seat> => { const s = await seat(b, srv.url, n); await act(s, 'join', n, code); await until(s, "d.mode==='room' && d.talk.up"); return s; };
const all = [a, ...(await Promise.all([join('Bình'), join('Chi'), join('Dũng', deaf)]))], [, b, , d] = all;
const played = (s: Seat): Promise<number> => dbg(s, (q) => q.talk.played), mouths = (s: Seat): Promise<string[]> => dbg(s, (q) => q.talk.state.speaking.map((x: any) => x.name + ':' + x.ch));
/** How many frames somebody heard in the next `ms`, and how long that really was: a busy machine takes its time. */
let took = 0; const hears = async (ms: number): Promise<number[]> => { const t = Date.now(), x = await Promise.all(all.map(played)); await sleep(ms); const y = await Promise.all(all.map(played)); took = Date.now() - t; return y.map((v, i) => v - x[i]); };
for (const s of all) s.page.setDefaultTimeout(6000);
await until(a, 'd.players.length===4');

// ------------------------------------------------ the lobby
assert.deepEqual(await hears(1500), [0, 0, 0, 0]); log('nobody is heard before they ask for it');
await a.page.locator('.talkbox label', { hasText: /Mở luôn/ }).click(); await until(a, "d.talk.state.live", 8000); let n = await hears(3000); assert.equal(n[0], 0); assert.ok(n[1] > 60 && n[2] > 60 && n[3] > 60, `heard ${n}`); log(`An opens the mic by mouse, everybody hears An: ${n} frames in 3 s`);
assert.ok(n[1] < (took / 20) * 0.93, `pauses are not sent: ${n[1]} frames in ${took} ms`); await until(b, "d.talk.state.speaking.some((s) => s.name==='An' && s.ch===1)", 4000); await shot(b, 't1-lobby');
await d.page.locator('.talkbox label', { hasText: /Giữ V/ }).click(); await until(d, "d.talk.state.trouble==='denied'", 5000); await shot(d, 't2-denied'); log('a refused microphone says so, and one still hears');
// Turned down by one person, for that person only.
await b.page.locator('.talkbox summary').click(); await b.page.locator('.talkbox input[type=range]').first().focus(); await b.page.keyboard.press('Home'); await sleep(300); assert.equal(await dbg(b, () => (window as any).game.actions.hearLevelOf('An')), 0); assert.ok(!(await mouths(b)).length); await shot(b, 't3-faders'); await b.page.keyboard.press('End'); await act(b, 'hearLevel', 'An', 1);
await a.page.locator('#ld-b-voice').click({ force: true }); await until(b, '!d.talk.state.allowed', 3000); n = await hears(1000); assert.deepEqual(n, [0, 0, 0, 0]); await shot(b, 't4-closed'); await a.page.locator('#ld-b-voice').click({ force: true }); await until(b, 'd.talk.up', 5000); await until(a, 'd.talk.up', 5000); log('the host closes and opens the room for voices');

// ------------------------------------------------ the round
await act(a, 'mic', 'open'); await act(b, 'mic', 'open'); await act(all[2], 'mic', 'open'); await act(a, 'start'); for (const s of all) await until(s, "d.phase.phase==='prep'");
const roles = await Promise.all(all.map((s) => dbg(s, (q) => q.phase.role))), f = all[roles.indexOf('farmer')], hiders = all.filter((s) => s !== f), fi = all.indexOf(f); log(`${f.name} is the Farmer`);
await sleep(600); n = await hears(2500); assert.equal(n[fi], 0, 'the Farmer heard something'); for (const [i, x] of n.entries()) if (i !== fi) assert.ok(x > 30, `${all[i].name} heard ${x}`);
for (const [i, h] of hiders.entries()) await act(h, 'pick', i); await until(f, "d.phase.phase==='hunt'", 20_000); await sleep(500);
const chatty = hiders.find((h) => h !== d)!; await until(chatty, "d.talk.state.live", 5000); await sleep(200); await shot(chatty, 't5-hider');
n = await hears(3000); assert.equal(n[fi], 0, 'the Farmer heard something in the hunt'); assert.deepEqual(await mouths(f), []); log(`hunt: hiders hear each other, the Farmer hears nothing: ${n}`);
const id = await dbg(chatty, (q) => q.me.animal); let open = 0; for (let i = 0; i < 40; i++) { if (await dbg(f, (q) => q.animals.filter((x: any) => x.hush > 0).map((x: any) => x.id)).then((l) => l.includes(id))) open++; await sleep(60); } log(`the Farmer could see that mouth move in ${open} of 40 looks (only when it is near enough to be sent)`);
await shot(f, 't6-farmer');
if (f !== d) {
  await act(f, 'mic', 'hold'); await sleep(300); n = await hears(1000); const before = n; await f.page.keyboard.down('KeyV'); await until(f, 'd.talk.state.live', 5000); await until(chatty, "d.talk.state.speaking.some((s) => s.ch===4)", 5000); await shot(chatty, 't7-horn-heard'); await shot(f, 't8-horn'); await f.page.keyboard.up('KeyV'); await sleep(600); assert.ok(!(await dbg(f, (q) => q.talk.state.live))); log(`the megaphone works while V is down (${before})`);
}
// The dead speak with the dead.
await act(a, 'toLobby'); await sleep(300);
const bad = all.flatMap((s) => s.errors).filter((e) => !/favicon/.test(e)); if (bad.length) console.log(bad.slice(0, 5).join('\n'));
log(bad.length ? 'errors in the page' : 'four friends talked'); srv.stop(); void talkers.close(); void deaf.close(); setTimeout(() => process.exit(bad.length ? 1 : 0), 800);
