// HTTP for the built client, WebSockets for the rooms. One process, no database.
import { isIP } from 'node:net';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zc } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { frostMask } from '../shared/frost.ts';
import { PROTOCOL, type ClientMsg, type ErrKey, type ServerMsg } from '../shared/protocol.ts';
import { getMap, YARDS } from '../shared/map.ts';
import { getNav, NAV_CLASSES } from '../shared/nav.ts';
import { Room, type Link, type Player } from '../shared/room.ts';
import { HEAD_UP, SOUND_MAX } from '../shared/voice.ts';
import { dice } from './dice.ts';
import { VoiceRelay } from './voice.ts';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 200);
/** Comma-separated list of allowed page origins; empty = same host only. */
const ORIGINS = (process.env.ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const MSG_PER_SECOND = 90;
/** Behind a reverse proxy, set TRUST_PROXY=1 so limits apply per visitor and not to the proxy. */
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
/** With several proxies in a row, the header in which the outermost one names the visitor, e.g. CF-Connecting-IP. Needs TRUST_PROXY. */
const ADDRESS_HEADER = TRUST_PROXY ? (process.env.ADDRESS_HEADER ?? '').trim().toLowerCase() : '';
/** Wrong codes one address may try per minute. Codes are short because people read them aloud. */
const MISSES_PER_MINUTE = 10, ROOMS_PER_MINUTE = 20, SOCKETS_PER_IP = 64;
/** Rooms one address may have open at once, so that nobody can take them all. */
const ROOMS_PER_IP = Math.max(3, Math.ceil(MAX_ROOMS / 10));
/** Nothing at all from a client for this long: its animal is on its own, and after the second figure so is its seat. */
const SILENT_MS = 2500, DEAD_MS = 9000, BEAT_MS = 1000;
/** A server that is being replaced lets the rounds on it finish, but not forever: the longest one takes ten and a half minutes, and something before and after. Kubernetes waits a little longer than this (k8s/deployment.yaml). */
const DRAIN_MS = Number(process.env.DRAIN_MS ?? 720_000);
/** A table at which one person has sat alone in the lobby for this long is given away. */
const LONELY_MS = 30 * 60_000;
/** A socket this far behind is dead weight. */
const SEND_LIMIT = 256 * 1024;
const TICK_MS = 50;
/** For load tests: this many animals in every round, whatever the rules say. */
const HERD = Number(process.env.HERD ?? 0);

// ------------------------------------------------------------ static files
const here = dirname(fileURLToPath(import.meta.url));
const root = [join(here, 'public'), join(here, '../../dist/public')].find((d) => existsSync(d)) ?? '';
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
interface File { raw: Buffer; br: Buffer | null; type: string; immutable: boolean }
const files = new Map<string, File>();
function load(dir: string): void {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { load(p); continue; }
    const ext = extname(f), raw = readFileSync(p), url = '/' + relative(root, p).split(sep).join('/');
    const squeeze = raw.length > 1024 && ['.html', '.js', '.css', '.json', '.svg', '.glb'].includes(ext);
    files.set(url, { raw, br: squeeze ? brotliCompressSync(raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 5 } }) : null, type: MIME[ext] ?? 'application/octet-stream', immutable: url.startsWith('/assets/') });
  }
}
if (root) load(root);

function serve(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let path = '/';
  try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (path === '/health') { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.humans.length, 0), load: Math.round(load1 * 100) / 100, frozenMs: Math.round(frozen), draining: !!draining, voices: voices.size })); return; }
  const f = files.get(path === '/' ? '/index.html' : path);
  if (!f) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end(root ? 'Not found' : 'Client is not built yet. Run: npm run build'); return; }
  res.setHeader('Content-Type', f.type);
  res.setHeader('Cache-Control', f.immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
  res.setHeader('Vary', 'Accept-Encoding');
  const br = f.br && /\bbr\b/.test(String(req.headers['accept-encoding'] ?? ''));
  if (br) res.setHeader('Content-Encoding', 'br');
  const body = br ? f.br! : f.raw;
  res.setHeader('Content-Length', body.length);
  res.end(req.method === 'HEAD' ? undefined : body);
}

// ------------------------------------------------------------ rooms
const rooms = new Map<string, Room>();
const owners = new Map<Room, { ip: string; lonelySince: number }>();
const ALPHABET = 'BCDGHKLMNPRTVX';                    // no vowels, no look-alikes, no accidental words
function freshCode(): string {
  for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += ALPHABET[randomInt(ALPHABET.length)]; if (!rooms.has(c)) return c; }
}
const CODE = new RegExp(`^[${ALPHABET}]{4}$`);
const token = (): string => randomBytes(18).toString('base64url');

// Per-address counters, wiped every minute.
const misses = new Map<string, number>(), births = new Map<string, number>(), sockets = new Map<string, number>();
const bump = (m: Map<string, number>, ip: string, by = 1): number => { const n = (m.get(ip) ?? 0) + by; if (n > 0) m.set(ip, n); else m.delete(ip); return n; };
setInterval(() => { misses.clear(); births.clear(); }, 60_000).unref();
function address(req: IncomingMessage): string {
  const named = ADDRESS_HEADER ? String(req.headers[ADDRESS_HEADER] ?? '').trim() : '';
  const via = isIP(named) ? named : TRUST_PROXY ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : '';
  const ip = (via || req.socket.remoteAddress || '?').replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '');
  if (isIP(ip) !== 6) return ip;
  // One household owns a whole IPv6 /64, so that is what gets counted.
  const [head, tail = ''] = ip.toLowerCase().split('::'), h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
  const all = ip.includes('::') ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return all.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}

const http = createServer(serve);
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
const voiceWss = new WebSocketServer({ noServer: true, maxPayload: HEAD_UP + SOUND_MAX, perMessageDeflate: false });
const voices = new VoiceRelay((code, token) => { const room = rooms.get(code), p = room?.humans.find((q) => q.token === token); return room && p ? { room, p } : null; });
voiceWss.on('connection', (ws: WebSocket, req) => { const ip = address(req); bump(sockets, ip); ws.on('close', () => bump(sockets, ip, -1)); voices.accept(ws); });
http.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
  socket.on('error', () => socket.destroy());
  const path = (req.url ?? '').split('?')[0], to = path === '/ws' ? wss : path === '/voice' ? voiceWss : null;
  const no = !to ? '404 Not Found' : !originOk(req) ? '401 Unauthorized' : (sockets.get(address(req)) ?? 0) >= SOCKETS_PER_IP ? '429 Too Many Requests' : '';
  if (!to || no) {
    // Said no, and hung up: whoever keeps their end open must not keep ours.
    setTimeout(() => socket.destroy(), 2000).unref();
    socket.end(`HTTP/1.1 ${no}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy()); return;
  }
  to.handleUpgrade(req, socket, head, (ws) => to.emit('connection', ws, req));
});

function originOk(req: IncomingMessage): boolean {
  const o = req.headers.origin;
  if (!o) return true;                                 // non-browser clients (tests, bots)
  try { const h = new URL(o); return ORIGINS.includes(o) || h.host === req.headers.host || ['localhost', '127.0.0.1', '[::1]'].includes(h.hostname); } catch { return false; }
}

wss.on('connection', (ws: WebSocket, req) => {
  ws.on('error', () => ws.terminate());
  const ip = address(req); bump(sockets, ip);
  let room: Room | null = null, me: Player | null = null, heard = performance.now(), silent = false, budget = MSG_PER_SECOND * 2;
  const link: Link = {
    send: (m: ServerMsg) => {
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > SEND_LIMIT) { ws.terminate(); return; }
      ws.send(JSON.stringify(m));
    },
    // A client that cannot keep up skips frames instead of falling behind.
    snap: (b) => { const ok = ws.readyState === ws.OPEN && ws.bufferedAmount < 48_000; if (ok) ws.send(b); return ok; },
  };
  const fail = (key: ErrKey): void => link.send({ t: 'err', key });
  const refill = setInterval(() => { budget = Math.min(MSG_PER_SECOND * 2, budget + MSG_PER_SECOND); }, 1000);
  // Browsers answer pings by themselves, hidden tabs included, so silence really is a dead line.
  const hear = (): void => { heard = performance.now(); if (silent) { silent = false; if (room && me?.link === link) room.silent(me, false); } };
  const beat = setInterval(() => {
    const quiet = performance.now() - heard;
    if (quiet > DEAD_MS) { ws.terminate(); return; }
    if (quiet > SILENT_MS && !silent && room && me?.link === link) { silent = true; room.silent(me, true); }
    if (ws.readyState === ws.OPEN) ws.ping();
  }, BEAT_MS);
  ws.on('pong', hear);
  ws.on('close', () => { clearInterval(refill); clearInterval(beat); bump(sockets, ip, -1); if (room && me) room.detach(me, link); });
  ws.on('message', (data, binary) => {
    hear();
    if (--budget < 0) { ws.terminate(); return; }
    if (binary) return;
    // Whatever one socket sends, only that socket can pay for it.
    try { receive(String(data)); } catch (e) { console.error('bad message', e); ws.terminate(); }
  });
  const miss = (key: ErrKey): void => { fail(key); if (bump(misses, ip) > MISSES_PER_MINUTE) ws.close(1008, 'slow down'); };
  function receive(text: string): void {
    let m: ClientMsg;
    try { m = JSON.parse(text) as ClientMsg; } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (room && me) {
      // A seat that was given away or resumed elsewhere no longer speaks.
      if (me.link !== link) { return; }
      room.handle(me, m);
      if (m.t === 'leave') { room = null; me = null; }
      return;
    }
    if (m.t !== 'create' && m.t !== 'join' && m.t !== 'resume') return;
    if (m.v !== PROTOCOL) { fail('version'); return; }
    // The first one of a moved table to arrive sets it up again under the code everybody knows.
    const again = m.t === 'join' && m.make === true && typeof m.code === 'string' && CODE.test(m.code) && !rooms.has(m.code) ? m.code : '';
    // It is still a code nobody had: it counts as a guess, or this would be the way to try them all.
    if (again && ((misses.get(ip) ?? 0) >= MISSES_PER_MINUTE || bump(misses, ip) > MISSES_PER_MINUTE)) { miss('noRoom'); return; }
    if (m.t === 'create' || (again && m.t === 'join')) {
      if (rooms.size >= MAX_ROOMS || bump(births, ip) > ROOMS_PER_MINUTE || [...owners.values()].filter((o) => o.ip === ip).length >= ROOMS_PER_IP) { fail('busy'); return; }
      const r = new Room(again || freshCode(), dice, null, token, HERD ? { npcs: HERD } : undefined);
      r.report = (x) => console.log(JSON.stringify({ log: 'round', at: new Date().toISOString(), ...x }));
      const p = r.join(m.name, link);
      if (typeof p === 'string') { fail(p); return; }
      rooms.set(r.code, r); owners.set(r, { ip, lonelySince: Date.now() }); room = r; me = p;
      return;
    }
    const lost: ErrKey = m.t === 'resume' ? 'expired' : 'noRoom';
    if (typeof m.code !== 'string' || (m.t === 'resume' && typeof m.token !== 'string') || (misses.get(ip) ?? 0) > MISSES_PER_MINUTE) { miss(lost); return; }
    const r = rooms.get(m.code.toUpperCase().trim());
    if (!r) { miss(lost); return; }
    const p = m.t === 'resume' ? r.resume(m.token, link) : r.join(m.name, link);
    if (!p) { miss('expired'); return; }
    if (typeof p === 'string') { fail(p); return; }
    room = r; me = p;
  }
});

// ------------------------------------------------------------ warm-up
// Walking maps take a few hundred milliseconds to build. Done on demand, the first table would freeze everybody else's.
for (const y of YARDS) for (const cls of NAV_CLASSES) getNav(getMap(y), cls);
{ const r = new Room('WARM', 1, null); r.join('warm', { send: () => {}, snap: () => {} }); for (let i = 0; i < 100; i++) r.tick(); }

// ------------------------------------------------------------ clock
function shut(code: string, r: Room): void { for (const p of r.humans) p.link?.send({ t: 'err', key: 'expired' }); rooms.delete(code); owners.delete(r); }
setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) { const o = owners.get(r)!; if (r.running || r.humans.length > 1) o.lonelySince = now; else if (now - o.lonelySince > LONELY_MS) shut(code, r); }
}, 60_000).unref();
/** Milliseconds all rounds stood still because this process did not get to run. */
let frozen = 0;
let next = performance.now(), load1 = 0;
function loop(): void {
  const now = performance.now();
  // After a long stall (laptop lid), skip ahead rather than fast-forwarding everyone.
  if (now - next > 500) { frozen += now - next; next = now; }
  while (next <= now) {
    const t0 = performance.now();
    for (const [code, r] of rooms) {
      try { r.tick(); } catch (e) { console.error(`room ${code} crashed`, e); shut(code, r); continue; }
      if (r.empty) shut(code, r);
    }
    load1 = load1 * 0.95 + ((performance.now() - t0) / TICK_MS) * 0.05;
    next += TICK_MS;
  }
  setTimeout(loop, Math.max(1, next - performance.now()));
}
loop();

// Where the frost lies takes a tenth of a second to find out. Nobody is playing yet.
frostMask();
http.listen(PORT, HOST, () => console.log(`Lộ Đuôi! → http://localhost:${PORT}${root ? '' : '  (client not built; use npm run dev)'}`));

// ------------------------------------------------------------ goodbye
/** When this process was told to go; 0 = it stays. */
let draining = 0;
function exit(): void { for (const c of [...wss.clients, ...voiceWss.clients]) c.close(1001); http.close(); setTimeout(() => process.exit(0), 200); }
/** Tables between rounds move at once, the others when their round is over and the photo has been admired. */
function drain(): void {
  if (draining) return;
  draining = performance.now();
  for (const r of rooms.values()) r.announce('moving');
  const step = (): void => {
    const late = performance.now() - draining > DRAIN_MS;
    for (const [code, r] of rooms) if (late || r.movable) { for (const p of r.humans) p.link?.send({ t: 'move' }); rooms.delete(code); owners.delete(r); }
    if (!rooms.size) exit(); else setTimeout(step, 250);
  };
  step();
}
process.on('SIGTERM', drain);
process.on('SIGINT', exit);
// Windows has no SIGTERM; tests ask over the pipe.
process.on('message', (m) => { if (m === 'drain') drain(); });
