// Is this address really serving the game? Files, compression, then two players who start a round.
// Usage: node deploy/check.mjs <http(s) address> [host to send, when asking the ingress directly]
import { readFileSync } from 'node:fs';
import { WebSocket } from 'ws';

const base = process.argv[2]?.replace(/\/$/, ''), t0 = Date.now();
if (!base) { console.error('usage: node deploy/check.mjs <address>'); process.exit(2); }
const src = readFileSync(new URL('../src/shared/protocol.ts', import.meta.url), 'utf8'), PROTOCOL = Number(/PROTOCOL = (\d+)/.exec(src)[1]);
const need = (ok, what) => { if (!ok) { console.error(`FAILED  ${what}`); process.exit(1); } console.log(`ok      ${what}`); };
const get = async (path) => { const r = await fetch(base + path, { headers: { 'accept-encoding': 'br' }, signal: AbortSignal.timeout(15_000) }); return { r, body: Buffer.from(await r.arrayBuffer()) }; };

const health = await get('/health'); need(health.r.ok && JSON.parse(health.body).ok, `/health: ${health.body}`);
const page = await get('/'), html = page.body.toString(); need(page.r.ok && html.includes('type="module"'), 'the page');
const files = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => '/' + m[1]); need(files.length > 0, `${files.length} scripts and styles named in the page`);
for (const f of [...files, ...['chicken', 'duck', 'pig', 'goat', 'goose', 'sheep', 'buffalo', 'dog', 'cat', 'rabbit', 'farmer', 'camera', 'cart', 'kit', 'kit2', 'kit3', 'fox'].map((n) => `/models/${n}.glb`), '/models/anim.json']) { const { r, body } = await get(f); if (!r.ok || !body.length) need(false, `${f}: ${r.status}`); }
need(true, 'scripts, styles and all model files');

class Player {
  msgs = []; frames = 0; wake = [];
  constructor(hello) {
    this.ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws', { origin: base, handshakeTimeout: 15_000 });
    this.ws.on('open', () => this.send({ v: PROTOCOL, ...hello })); this.ws.on('error', (e) => need(false, `socket: ${e.message}`));
    this.ws.on('message', (d, binary) => { if (binary) this.frames++; else this.msgs.push(JSON.parse(String(d))); });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  async until(ok, what, ms = 20_000) { for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 20))) { const m = this.msgs.findLast(ok); if (m) return m; } need(false, `${what}; got ${this.msgs.map((m) => m.t + (m.key ? ':' + m.key : '')).slice(-10).join(' ')}`); }
}
const a = new Player({ t: 'create', name: 'Check A' }), { code } = await a.until((m) => m.t === 'welcome', 'no room');
const b = new Player({ t: 'join', code, name: 'Check B' }); await b.until((m) => m.t === 'welcome', 'cannot join'); await a.until((m) => m.t === 'players' && m.list.length === 2, 'the host does not see the guest');
need(true, `two players in room ${code}`);
// A mouth without a seat is turned away by the game itself, so the path for voices leads to it.
const mute = new WebSocket(base.replace(/^http/, 'ws') + '/voice', { origin: base, handshakeTimeout: 15_000 }); mute.on('error', (e) => need(false, `voice socket: ${e.message}`)); mute.on('open', () => mute.send('{"code":"XXXX","token":"none"}'));
const shut = await Promise.race([new Promise((ok) => mute.on('close', ok)), new Promise((ok) => setTimeout(ok, 15_000, 0))]); need(shut === 4003, `the voice socket answers (${shut})`);
a.frames = 0; const from = Date.now(); await new Promise((r) => setTimeout(r, 3000)); const hz = a.frames / ((Date.now() - from) / 1000); need(hz > 15 && hz < 25, `${hz.toFixed(1)} snapshots a second`);
a.send({ t: 'start' }); await Promise.all([a, b].map((p) => p.until((m) => m.t === 'phase' && m.phase === 'loading', 'nothing happens after start'))); for (const p of [a, b]) p.send({ t: 'loaded' });
const roles = await Promise.all([a, b].map((p) => p.until((m) => m.t === 'phase' && m.phase === 'prep', 'the round does not start')));
need(roles.filter((m) => m.role === 'farmer').length === 1 && roles.filter((m) => m.role === 'hider').length === 1, 'a round starts with one farmer and one hider');
for (const p of [a, b]) { p.send({ t: 'leave' }); p.ws.close(); }
console.log(`all good in ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(0);
