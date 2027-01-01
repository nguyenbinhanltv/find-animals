// HTTP for the built client, WebSockets for the rooms. One process, no database.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants as zc } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL, type ClientMsg, type ErrKey, type ServerMsg } from '../shared/protocol.ts';
import { Room, type Link, type Player } from '../shared/room.ts';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 200);
/** Comma-separated list of allowed page origins; empty = same host only. */
const ORIGINS = (process.env.ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const MSG_PER_SECOND = 90;
const TICK_MS = 50;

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
  if (path === '/health') { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.humans.length, 0), load: Math.round(load1 * 100) / 100 })); return; }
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
const ALPHABET = 'BCDGHKLMNPRTVX';                    // no vowels, no look-alikes, no accidental words
function freshCode(): string {
  for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += ALPHABET[randomInt(ALPHABET.length)]; if (!rooms.has(c)) return c; }
}
const token = (): string => randomBytes(18).toString('base64url');

const http = createServer(serve);
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 2048, perMessageDeflate: false });

function originOk(req: IncomingMessage): boolean {
  const o = req.headers.origin;
  if (!o) return true;                                 // non-browser clients (tests, bots)
  try { const h = new URL(o); return ORIGINS.includes(o) || h.host === req.headers.host || ['localhost', '127.0.0.1', '[::1]'].includes(h.hostname); } catch { return false; }
}

wss.on('connection', (ws: WebSocket, req) => {
  if (!originOk(req)) { ws.close(1008, 'origin'); return; }
  let room: Room | null = null, me: Player | null = null, alive = true, budget = MSG_PER_SECOND * 2;
  const link: Link = {
    send: (m: ServerMsg) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); },
    // A client that cannot keep up skips frames instead of falling behind.
    snap: (b) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 48_000) ws.send(b); },
  };
  const fail = (key: ErrKey): void => link.send({ t: 'err', key });
  const refill = setInterval(() => { budget = Math.min(MSG_PER_SECOND * 2, budget + MSG_PER_SECOND); }, 1000);
  const beat = setInterval(() => { if (!alive) { ws.terminate(); return; } alive = false; ws.ping(); }, 5000);
  ws.on('pong', () => { alive = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => { clearInterval(refill); clearInterval(beat); if (room && me) room.detach(me, link); });
  ws.on('message', (data, binary) => {
    alive = true;
    if (--budget < 0) { ws.close(1008, 'rate'); return; }
    if (binary) return;
    let m: ClientMsg;
    try { m = JSON.parse(String(data)) as ClientMsg; } catch { return; }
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
    if (m.t === 'create') {
      if (rooms.size >= MAX_ROOMS) { fail('busy'); return; }
      const r = new Room(freshCode(), randomInt(2 ** 31), null, token);
      const p = r.join(m.name, link);
      if (typeof p === 'string') { fail(p); return; }
      rooms.set(r.code, r); room = r; me = p;
      return;
    }
    const r = rooms.get(String(m.code ?? '').toUpperCase().trim());
    if (!r) { fail(m.t === 'resume' ? 'expired' : 'noRoom'); return; }
    const p = m.t === 'resume' ? r.resume(String(m.token ?? ''), link) : r.join(m.name, link);
    if (!p) { fail('expired'); return; }
    if (typeof p === 'string') { fail(p); return; }
    room = r; me = p;
  });
});

// ------------------------------------------------------------ clock
let next = performance.now(), load1 = 0;
function loop(): void {
  const now = performance.now();
  // After a long stall (laptop lid), skip ahead rather than fast-forwarding everyone.
  if (now - next > 500) next = now;
  while (next <= now) {
    const t0 = performance.now();
    for (const [code, r] of rooms) {
      try { r.tick(); } catch (e) { console.error(`room ${code} crashed`, e); for (const p of r.humans) p.link?.send({ t: 'err', key: 'expired' }); rooms.delete(code); continue; }
      if (r.empty) rooms.delete(code);
    }
    load1 = load1 * 0.95 + ((performance.now() - t0) / TICK_MS) * 0.05;
    next += TICK_MS;
  }
  setTimeout(loop, Math.max(1, next - performance.now()));
}
loop();

http.listen(PORT, HOST, () => console.log(`Lộ Đuôi! → http://localhost:${PORT}${root ? '' : '  (client not built; use npm run dev)'}`));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { for (const c of wss.clients) c.close(1001); http.close(); setTimeout(() => process.exit(0), 200); });
