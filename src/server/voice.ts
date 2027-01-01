// The voice relay: a second socket per seat, so that a voice stuck on a bad line never holds up the game.
// It knows nothing about sound. It asks the room who may hear whom, and passes on or drops.
import type { WebSocket } from 'ws';
import type { Player, Room } from '../shared/room.ts';
import { CH, relay, type Channel } from '../shared/voice.ts';

/** A seat has this long to say whose it is. */
const HELLO_MS = 5000;
/** 50 frames are a second of speech. More than this is not speech. */
const PER_SECOND = 60, BURST = 150;
/** A listener further behind than this (about three seconds of one voice) misses frames instead of delaying them. */
const BEHIND = 12_000;
const BEAT_MS = 20_000;

interface Line { ws: WebSocket; room: Room; p: Player; alive: boolean }

export class VoiceRelay {
  private readonly lines = new Map<Player, Line>();
  /** For /health and the tests. */
  passed = 0;

  /** `find` answers with the seat a token belongs to. */
  constructor(private readonly find: (code: string, token: string) => { room: Room; p: Player } | null) {
    setInterval(() => this.sweep(), BEAT_MS).unref();
  }
  get size(): number { return this.lines.size; }

  accept(ws: WebSocket): void {
    let line: Line | null = null, budget = BURST, filled = performance.now();
    const late = setTimeout(() => ws.terminate(), HELLO_MS);
    ws.on('error', () => ws.terminate());
    ws.on('close', () => { clearTimeout(late); if (line && this.lines.get(line.p) === line) this.lines.delete(line.p); });
    ws.on('pong', () => { if (line) line.alive = true; });
    ws.on('message', (data, binary) => {
      if (!line) {
        const seat = binary ? null : this.seat(String(data));
        if (!seat) { ws.close(4003, 'no seat'); return; }
        clearTimeout(late);
        line = { ws, ...seat, alive: true };
        // One mouth per seat. The newest socket is the one that is alive.
        this.lines.get(seat.p)?.ws.close(4001, 'elsewhere'); this.lines.set(seat.p, line);
        ws.send('{"ok":1}');
        return;
      }
      if (!binary) return;
      const now = performance.now(); budget = Math.min(BURST, budget + ((now - filled) / 1000) * PER_SECOND); filled = now;
      if (budget < 1) return;
      budget--;
      if (!this.seated(line)) { ws.close(4003, 'no seat'); return; }
      this.pass(line, data as Buffer);
    });
  }
  private seat(text: string): { room: Room; p: Player } | null {
    try { const m = JSON.parse(text) as { code?: unknown; token?: unknown }; return typeof m?.code === 'string' && typeof m.token === 'string' ? this.find(m.code, m.token) : null; } catch { return null; }
  }
  private seated(l: Line): boolean { return l.room.players.includes(l.p); }

  private pass(from: Line, up: Uint8Array): void {
    const { room, p } = from, ready: (Uint8Array | undefined)[] = [];
    if (!room.voice || !relay(up, 0, CH.open)) return;
    room.speaks(p);
    for (const q of room.players) {
      const to = q === p ? undefined : this.lines.get(q);
      if (!to || to.ws.readyState !== to.ws.OPEN) continue;
      const ch: Channel = room.hears(p, q);
      if (ch === CH.none || to.ws.bufferedAmount > BEHIND) continue;
      to.ws.send((ready[ch] ??= relay(up, p.n, ch)!)); this.passed++;
    }
  }

  /** Lines of people who left, and lines that are dead. */
  private sweep(): void {
    for (const l of [...this.lines.values()]) {
      if (!this.seated(l)) { l.ws.close(4003, 'no seat'); continue; }
      if (!l.alive) { l.ws.terminate(); continue; }
      l.alive = false; l.ws.ping();
    }
  }
}
