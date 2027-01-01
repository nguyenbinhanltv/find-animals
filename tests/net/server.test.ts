// The real server process over real sockets.
import { spawn, type ChildProcess } from 'node:child_process';
import { connect } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { CH, packUp, unpack, type Spoken } from '../../src/shared/voice.ts';
import { decodeSnapshot, PROTOCOL, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';

const PORT = 8931; let proc: ChildProcess;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** As soon as it is so, or after three seconds anyway: a busy machine is no bug. */
const soon = async (ok: () => unknown): Promise<void> => { for (let i = 0; i < 300 && !ok(); i++) await sleep(10); };
class Peer {
  ws: WebSocket; msgs: ServerMsg[] = []; snaps: Snapshot[] = []; at: number[] = []; closed = false;
  constructor(hello: object, opts?: object, port = PORT) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, opts); this.ws.binaryType = 'arraybuffer';
    this.ws.on('open', () => this.send({ v: PROTOCOL, ...hello })); this.ws.on('close', () => { this.closed = true; }); this.ws.on('error', () => {});
    this.ws.on('message', (d, bin) => { if (bin) { this.snaps.push(decodeSnapshot(new Uint8Array(d as ArrayBuffer))); this.at.push(performance.now()); } else this.msgs.push(JSON.parse(Buffer.from(d as ArrayBuffer).toString())); });
  }
  send(m: object): void { this.ws.send(JSON.stringify(m)); }
  async until<K extends ServerMsg['t']>(t: K, ok: (m: Extract<ServerMsg, { t: K }>) => boolean = () => true, ms = 5000): Promise<Extract<ServerMsg, { t: K }>> {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(10)) { const m = this.msgs.findLast((q) => q.t === t && ok(q as never)); if (m) return m as never; }
    throw new Error(`no ${t}; got ${this.msgs.map((m) => m.t).slice(-12).join(' ')}`);
  }
}
beforeAll(async () => {
  proc = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((ok) => proc.stdout!.on('data', (d) => String(d).includes('http') && ok()));
}, 90_000);
afterAll(() => { proc.kill(); });

/** A second socket for the voice of somebody who already sits at a table. */
class Mouth {
  ws: WebSocket; got: Spoken[] = []; ok = false; code = 0; private seq = 0;
  constructor(code: string, token: string, opts?: object) { this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/voice`, opts); this.ws.binaryType = 'arraybuffer'; this.ws.on('open', () => this.ws.send(JSON.stringify({ code, token }))); this.ws.on('error', () => {}); this.ws.on('close', (c) => { this.code = c; }); this.ws.on('message', (d, bin) => { if (bin) this.got.push(unpack((d as ArrayBuffer).slice(0))!); else this.ok = true; }); }
  say(n = 1, size = 60): void { for (let i = 0; i < n; i++) this.ws.send(packUp(this.seq = (this.seq + 1) & 0xffff, i === 0, new Uint8Array(size).fill(7))); }
  async ready(): Promise<this> { for (let i = 0; i < 300 && !this.ok; i++) await sleep(10); expect(this.ok).toBe(true); return this; }
}

describe('voices', () => {
  it.concurrent('reach the friends and never the Farmer', async () => {
    const ps = [new Peer({ t: 'create', name: 'Anna' })], w = await ps[0].until('welcome'); for (const n of ['Bert', 'Cleo', 'Dora']) { ps.push(new Peer({ t: 'join', code: w.code, name: n })); await ps.at(-1)!.until('welcome'); }
    const seats = await Promise.all(ps.map((p) => p.until('welcome'))), ms = await Promise.all(seats.map((s) => new Mouth(w.code, s.token).ready())); await ps[0].until('players', (m) => m.list.length === 4);
    ms[0].say(3); await soon(() => ms.slice(1).every((m) => m.got.length > 2)); await sleep(50); for (const m of ms.slice(1)) { expect(m.got).toHaveLength(3); expect(m.got[0]).toMatchObject({ seat: 0, ch: CH.open, start: true }); } expect(ms[0].got).toHaveLength(0);
    ps[0].send({ t: 'start' }); await Promise.all(ps.map((p) => p.until('phase', (m) => m.phase === 'loading'))); for (const p of ps) p.send({ t: 'loaded' }); await Promise.all(ps.map((p) => p.until('phase', (m) => m.phase === 'prep')));
    const f = ps.findIndex((p) => (p.msgs.findLast((m) => m.t === 'phase') as { role: string }).role === 'farmer'), hs = [0, 1, 2, 3].filter((i) => i !== f);
    const quiet = async (): Promise<void> => { for (const m of ms) m.got.length = 0; const n = ps[f].msgs.length; for (const h of hs) ms[h].say(20); await soon(() => hs.every((h) => ms[h].got.length > 39)); await sleep(150); expect(ms[f].got).toHaveLength(0); for (const h of hs) { expect(ms[h].got).toHaveLength(40); expect(ms[h].got.every((x) => x.ch === CH.team)).toBe(true); } expect(ps[f].msgs.slice(n).filter((m) => m.t !== 'me' && m.t !== 'ev' && m.t !== 'phase')).toHaveLength(0); };
    await quiet(); await ps[f].until('phase', (m) => m.phase === 'hunt', 20_000); await quiet();
    for (const m of ms) m.got.length = 0; ms[f].say(5); await soon(() => hs.every((h) => ms[h].got.length > 4)); for (const h of hs) { expect(ms[h].got).toHaveLength(5); expect(ms[h].got[0].ch).toBe(CH.horn); }
    for (const m of ms) m.ws.close(); for (const p of ps) p.ws.close();
  }, 40_000);
  it.concurrent('need a seat, take turns with a newer window, and end with the seat', async () => {
    const a = new Peer({ t: 'create', name: 'A' }), w = await a.until('welcome'), b = new Peer({ t: 'join', code: w.code, name: 'B' }), wb = await b.until('welcome');
    const stranger = new Mouth(w.code, 'nope'), loud = new Mouth('ZZZZ', w.token); await soon(() => stranger.code && loud.code); expect([stranger.code, loud.code]).toEqual([4003, 4003]);
    const one = await new Mouth(w.code, w.token).ready(), two = await new Mouth(w.code, w.token).ready(), other = await new Mouth(w.code, wb.token).ready(); await soon(() => one.code); expect(one.code).toBe(4001);
    other.say(2); await soon(() => two.got.length > 1); expect(two.got).toHaveLength(2); expect(one.got).toHaveLength(0);
    b.send({ t: 'leave' }); await a.until('players', (m) => m.list.length === 1); two.got.length = 0; other.say(1); await soon(() => other.code); await sleep(50); expect(two.got).toHaveLength(0); expect(other.code).toBe(4003);
    a.ws.close(); b.ws.close(); two.ws.close();
  });
  it.concurrent('cannot be used to flood anybody, and the host can close them', async () => {
    const a = new Peer({ t: 'create', name: 'A' }), w = await a.until('welcome'), b = new Peer({ t: 'join', code: w.code, name: 'B' }), wb = await b.until('welcome'), ma = await new Mouth(w.code, w.token).ready(), mb = await new Mouth(w.code, wb.token).ready();
    mb.say(1000); await sleep(500); expect(ma.got.length).toBeGreaterThan(100); expect(ma.got.length).toBeLessThan(220);
    // A new socket is not a new budget, and the old one has nothing more to say.
    ma.got.length = 0; const redial = await new Mouth(w.code, wb.token).ready(); redial.say(500); if (mb.ws.readyState === WebSocket.OPEN) mb.say(500); await sleep(300); expect(ma.got.length).toBeLessThan(90);
    const big = await new Mouth(w.code, wb.token).ready(); big.say(1, 2000); await soon(() => big.code); expect(big.code).not.toBe(0); expect(b.closed).toBe(false);
    a.send({ t: 'board', b: { voice: false } }); await b.until('players', (m) => !m.board.voice); ma.got.length = 0; const again = await new Mouth(w.code, wb.token).ready(); again.say(5); await sleep(200); expect(ma.got).toHaveLength(0);
    for (const m of [ma, mb, big, again]) m.ws.close(); a.ws.close(); b.ws.close();
  });
  it.concurrent('are hung up on when refused, even if the other end holds on', async () => {
    const s = connect({ port: PORT, host: '127.0.0.1', allowHalfOpen: true }); let closed = false; s.on('error', () => { closed = true; }); s.on('close', () => { closed = true; }); s.on('data', () => {});
    s.write('GET /nowhere HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\nSec-WebSocket-Version: 13\r\n\r\n');
    await sleep(600); s.write('still here'); await sleep(200); s.write('hello?'); await sleep(300); expect(closed).toBe(true); s.destroy();
  });
  it.concurrent('are refused to pages from elsewhere', async () => { const p = new WebSocket(`ws://127.0.0.1:${PORT}/voice`, { headers: { Origin: 'https://evil.example' } }); expect(await new Promise((ok) => { p.on('error', () => ok('no')); p.on('open', () => ok('yes')); })).toBe('no'); });
});

describe('server', () => {
  it.concurrent('makes rooms, joins by code in any case, and keeps the tick at 20 Hz', async () => {
    const a = new Peer({ t: 'create', name: 'An' }), w = await a.until('welcome'); expect(w.code).toMatch(/^[BCDGHKLMNPRTVX]{4}$/);
    const b = new Peer({ t: 'join', code: w.code.toLowerCase(), name: 'Bình' }); await b.until('welcome'); await a.until('players', (m) => m.list.length === 2);
    await sleep(2000); const gaps = a.at.slice(1).map((t, i) => t - a.at[i]), mean = gaps.reduce((x, y) => x + y, 0) / gaps.length; expect(mean).toBeGreaterThan(45); expect(mean).toBeLessThan(55);
    a.ws.close(); b.ws.close();
  });
  it.concurrent('refuses what it should', async () => {
    const cases: [object, string][] = [[{ t: 'join', code: 'ZZZZ', name: 'x' }, 'noRoom'], [{ t: 'create', name: '   ' }, 'badName'], [{ t: 'create', name: 'x', v: 999 }, 'version'], [{ t: 'resume', code: 'BBBB', token: 'nope' }, 'expired']];
    await Promise.all(cases.map(async ([h, key]) => { const p = new Peer(h); expect((await p.until('err')).key).toBe(key); p.ws.close(); }));
  });
  it.concurrent('survives garbage and drops floods without hurting others', async () => {
    const good = new Peer({ t: 'create', name: 'Good' }), w = await good.until('welcome'), bad = new Peer({ t: 'join', code: w.code, name: 'Bad' }); await bad.until('welcome');
    for (const g of ['{', 'null', '[]', '{"t":"i"}', '{"t":"__proto__"}', '"x"', '{"t":"react","r":"1"}']) bad.ws.send(g); bad.ws.send(Buffer.alloc(64)); await sleep(150); const n = good.snaps.length;
    for (let i = 0; i < 3000; i++) bad.ws.readyState === 1 && bad.ws.send('{"t":"ping","c":1}'); await sleep(900); expect(good.snaps.length).toBeGreaterThan(n + 12); expect(good.closed).toBe(false); good.ws.close(); bad.ws.close();
  });
  it.concurrent('a cut connection comes back to the same seat; a second server-side body never appears', async () => {
    const a = new Peer({ t: 'create', name: 'A' }), w = await a.until('welcome'), b = new Peer({ t: 'join', code: w.code, name: 'B' }), wb = await b.until('welcome'), body = (await b.until('me', (m) => m.animal > 0)).animal;
    b.ws.terminate(); await a.until('players', (m) => m.list.some((p) => !p.connected)); const c = new Peer({ t: 'resume', code: w.code, token: wb.token }); const wc = await c.until('welcome'); expect(wc.id).toBe(wb.id); expect((await c.until('me', (m) => m.animal > 0)).animal).toBe(body);
    expect(a.msgs.findLast((m) => m.t === 'players')!).toMatchObject({ list: [{}, {}] }); a.ws.close(); c.ws.close();
  });
  it.concurrent('a seat that was given up is gone, and so is an empty room', async () => {
    const a = new Peer({ t: 'create', name: 'A' }), w = await a.until('welcome'), b = new Peer({ t: 'join', code: w.code, name: 'B' }), wb = await b.until('welcome'); b.send({ t: 'leave' });
    await a.until('players', (m) => m.list.length === 1); const c = new Peer({ t: 'resume', code: w.code, token: wb.token }); expect((await c.until('err')).key).toBe('expired');
    a.send({ t: 'leave' }); await sleep(300); const d = new Peer({ t: 'join', code: w.code, name: 'D' }); expect((await d.until('err')).key).toBe('noRoom'); a.ws.close(); c.ws.close(); d.ws.close();
  });
  it.concurrent('a server that has to go lets the round finish, moves the idle table, and the table meets again next door', async () => {
    const start = async (port: number): Promise<ChildProcess> => { const p = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit', 'ipc'] }); await new Promise<void>((ok) => p.stdout!.on('data', (d) => String(d).includes('http') && ok())); return p; };
    const [old, next] = await Promise.all([start(PORT + 1), start(PORT + 2)]);
    try {
      const idle = new Peer({ t: 'create', name: 'Idle' }, undefined, PORT + 1), code = (await idle.until('welcome')).code, a = new Peer({ t: 'create', name: 'A' }, undefined, PORT + 1), w = await a.until('welcome'), b = new Peer({ t: 'join', code: w.code, name: 'B' }, undefined, PORT + 1); await b.until('welcome');
      a.send({ t: 'start' }); await b.until('phase', (m) => m.phase === 'loading'); a.send({ t: 'loaded' }); b.send({ t: 'loaded' }); await a.until('phase', (m) => m.phase === 'prep');
      old.send('drain'); await idle.until('move'); expect((await a.until('toast', (m) => m.key === 'moving')).key).toBe('moving'); await sleep(600); expect(a.msgs.some((m) => m.t === 'move')).toBe(false); expect(a.closed).toBe(false);
      const gone = new Promise<number | null>((ok) => old.on('exit', ok)); a.send({ t: 'leave' }); b.send({ t: 'leave' }); expect(await gone).toBe(0);
      const back = [new Peer({ t: 'join', code, name: 'Idle', make: true }, undefined, PORT + 2), new Peer({ t: 'join', code, name: 'Friend', make: true }, undefined, PORT + 2)]; for (const p of back) expect((await p.until('welcome')).code).toBe(code); await back[0].until('players', (m) => m.list.length === 2);
      const bad = new Peer({ t: 'join', code: 'AEIO', name: 'x', make: true }, undefined, PORT + 2); expect((await bad.until('err')).key).toBe('noRoom'); for (const p of [...back, bad]) p.ws.close();
      // Asking for codes nobody has is guessing, whatever it is called.
      const made = new Set<string>(); for (const c of ['BBBB', 'CCCC', 'DDDD', 'GGGG', 'HHHH', 'KKKK', 'LLLL', 'MMMM', 'NNNN', 'PPPP', 'RRRR', 'TTTT']) { const p = new Peer({ t: 'join', code: c, name: 'x', make: true }, undefined, PORT + 2); const m = await Promise.race([p.until('welcome').then(() => 'in', () => 'no'), p.until('err').then((e) => e.key, () => 'no')]); if (m === 'in') { made.add(c); p.send({ t: 'leave' }); } await sleep(20); p.ws.close(); } expect(made.size).toBeLessThanOrEqual(10); expect(made.size).toBeGreaterThan(4);
    } finally { old.kill(); next.kill(); }
  }, 30_000);
  it.concurrent('objects posing as strings hurt nobody, and foreign pages are turned away', async () => {
    const a = new Peer({ t: 'create', name: 'A' }); await a.until('welcome');
    for (const h of [{ t: 'join', code: { toString: 1 }, name: 'x' }, { t: 'resume', code: ['a'], token: { toString: null } }, { t: 'join', code: 'BBBB', name: { normalize: 1 } }]) { const p = new Peer(h); await p.until('err'); p.ws.close(); }
    const evil = new Peer({ t: 'create', name: 'E' }, { origin: 'https://evil.example' }); await soon(() => evil.closed); expect(evil.closed).toBe(true); expect(evil.msgs).toHaveLength(0);
    const n = a.snaps.length; await sleep(300); expect(a.snaps.length).toBeGreaterThan(n); a.ws.close();
  });
  it.concurrent('reports health and refuses path tricks', async () => {
    const h = await fetch(`http://127.0.0.1:${PORT}/health`); expect(h.ok).toBe(true); for (const p of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/%2e%2e/package.json', '/%00', '/%']) { const r = await fetch(`http://127.0.0.1:${PORT}${p}`); expect(await r.text()).not.toContain('"scripts"'); }
  });
});
describe('guessing codes', () => {
  it('stops listening after a handful of wrong codes', async () => {
    const own = new Peer({ t: 'create', name: 'Own' }), code = (await own.until('welcome')).code; let cut = false;
    for (let i = 0; i < 24 && !cut; i++) { const p = new Peer({ t: 'join', code: 'ZZZZ', name: 'x' }); await p.until('err'); await sleep(30); cut = p.closed; p.ws.close(); }
    expect(cut).toBe(true); const late = new Peer({ t: 'join', code, name: 'x' }); expect((await late.until('err')).key).toBe('noRoom'); expect(own.closed).toBe(false); own.ws.close(); late.ws.close();
  });
});

describe('behind a tunnel', () => {
  it('counts visitors by the header the outermost proxy writes', async () => {
    const port = PORT + 1, p = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', TRUST_PROXY: '1', ADDRESS_HEADER: 'CF-Connecting-IP', MAX_ROOMS: '20' }, stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise<void>((ok) => p.stdout!.on('data', (d) => String(d).includes('http') && ok()));
      const from = (ip: string): object => ({ headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': '10.0.0.1' } });
      const host = new Peer({ t: 'create', name: 'An' }, from('203.0.113.9'), port), { code } = await host.until('welcome');
      for (let i = 0; i < 11; i++) { const g = new Peer({ t: 'join', code: 'ZZZZ', name: 'x' }, from('203.0.113.7'), port); await g.until('err'); g.ws.close(); }
      const guesser = new Peer({ t: 'join', code, name: 'x' }, from('203.0.113.7'), port); expect((await guesser.until('err')).key).toBe('noRoom');
      const friend = new Peer({ t: 'join', code, name: 'Bình' }, from('203.0.113.8'), port); await friend.until('welcome');
      // Twenty rooms in all, so three for one address. Leaving one frees it again.
      const open = (): Peer => new Peer({ t: 'create', name: 'x' }, from('203.0.113.20'), port), mine = [open(), open(), open()]; for (const q of mine) await q.until('welcome');
      const fourth = open(); expect((await fourth.until('err')).key).toBe('busy'); mine[0].send({ t: 'leave' }); await sleep(400); const again = open(); await again.until('welcome');
      for (const q of [host, guesser, friend, fourth, again, ...mine]) q.ws.close();
    } finally { p.kill(); }
  }, 30_000);
});
