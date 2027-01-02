// Two ways to sit at a table: a WebSocket to the server, or a Room running right here.
import { Room, type Link, type Player } from '../shared/room.ts';
import { decodeSnapshot, PROTOCOL, type ClientMsg, type ServerMsg, type Snapshot } from '../shared/protocol.ts';
import { TICK_RATE } from '../shared/constants.ts';
import { isPick, SEASONS, type Season } from '../shared/season.ts';

export interface ConnEvents { msg(m: ServerMsg): void; snap(s: Snapshot): void; lost(): void }
export interface Conn { readonly local: boolean; send(m: ClientMsg): void; /** Called every frame. */ pump(now: number): void; close(): void }

/** The season of the last practice. The next one goes on from there, so that nobody meets the frost for the first time in front of friends. */
const LAST = 'lo-duoi-practice';

export class LocalConn implements Conn {
  readonly local = true;
  private room: Room;
  private me: Player | null = null;
  private next = 0;
  private inbox: (() => void)[] = [];
  constructor(name: string, practice: 'hider' | 'farmer' | null, private ev: ConnEvents) {
    this.room = new Room('SOLO', (Math.random() * 2 ** 31) | 0, practice ?? 'hider');
    // ?season=winter: for whoever wants to look at one of them in peace.
    const s = new URLSearchParams(location.search).get('season'); if (isPick(s)) this.room.board.season = s; else this.room.from(SEASONS.indexOf(localStorage.getItem(LAST) as Season) + 1);
    const link: Link = {
      send: (m) => { const c = structuredClone(m); if (c.t === 'phase' && c.phase === 'hunt' && !isPick(s)) try { localStorage.setItem(LAST, c.season); } catch { /* then the year starts over next time */ } this.inbox.push(() => this.ev.msg(c)); },
      snap: (b) => { const s = decodeSnapshot(b); this.inbox.push(() => this.ev.snap(s)); },
    };
    const p = this.room.join(name, link);
    if (typeof p !== 'string') this.me = p;
  }
  send(m: ClientMsg): void { if (this.me) this.room.handle(this.me, m); }
  pump(now: number): void {
    // A hidden tab pauses practice instead of fast-forwarding it.
    if (!this.next || now - this.next > 250) this.next = now;
    while (this.next <= now) { this.room.tick(); this.next += 1000 / TICK_RATE; }
    const box = this.inbox; this.inbox = [];
    for (const f of box) f();
  }
  close(): void { this.me = null; this.inbox = []; }
}

export function socketUrl(path: 'ws' | 'voice' = 'ws'): string {
  const u = new URL(path, document.baseURI);
  u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = ''; u.hash = '';
  return u.href;
}

export class SocketConn implements Conn {
  readonly local = false;
  private ws: WebSocket;
  private done = false;
  constructor(hello: ClientMsg, private ev: ConnEvents) {
    this.ws = new WebSocket(socketUrl());
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => this.ws.send(JSON.stringify(hello));
    this.ws.onmessage = (e) => {
      if (this.done) return;
      if (typeof e.data === 'string') this.ev.msg(JSON.parse(e.data) as ServerMsg); else this.ev.snap(decodeSnapshot(e.data as ArrayBuffer));
    };
    this.ws.onclose = () => { if (!this.done) { this.done = true; this.ev.lost(); } };
  }
  send(m: ClientMsg): void { if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  pump(): void {}
  close(): void { this.done = true; this.ws.close(); }
}
export const hello = { create: (name: string): ClientMsg => ({ t: 'create', name, v: PROTOCOL }), join: (code: string, name: string, make?: boolean): ClientMsg => ({ t: 'join', code, name, v: PROTOCOL, ...(make ? { make } : {}) }), resume: (code: string, token: string): ClientMsg => ({ t: 'resume', code, token, v: PROTOCOL }) };
