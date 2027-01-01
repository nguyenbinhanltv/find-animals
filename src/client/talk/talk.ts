// Talking with each other: the second socket, the microphone, and who is allowed to open it.
import type { Phase, PlayerInfo, Role } from '../../shared/protocol.ts';
import { packUp, unpack, type Channel } from '../../shared/voice.ts';
import type { MicMode, VoiceState } from '../contracts.ts';
import { socketUrl } from '../net.ts';
import { canListen, Ears } from './ears.ts';
import { canTalk, Mic } from './mic.ts';

/** A voice older than this is not worth sending any more (bytes waiting in the socket). */
const STALE = 8000;
const RETRY = [500, 1500, 4000, 8000];

export class Talk {
  private seat: { code: string; token: string } | null = null;
  private ws: WebSocket | null = null; private up = false; private tries = 0; private retry = 0;
  private ears: Ears | null = null; private mic: Mic | null = null;
  private seq = 0; private key = false;
  /** Off in every new room, whatever it was in the last one. */
  private mode: MicMode = 'off'; private asking = false; private trouble: VoiceState['trouble'] = '';
  private role: Role = 'hider'; private phase: Phase = 'lobby'; private pair = false;
  private allowed = true; private volume = 1;
  private people: readonly PlayerInfo[] = []; private me = '';
  /** By name, since that is who one wants to turn down. Forgotten when the page closes. */
  private readonly levels = new Map<string, number>();

  constructor(private readonly changed: () => void) {}

  /** Seated in a real room. */
  enter(code: string, token: string): void { if (this.seat?.token === token && this.ws) return; this.hangUp(); this.seat = { code, token }; this.tries = 0; this.dial(); }
  leave(): void { this.seat = null; this.hangUp(); this.mic?.close(); this.mic = null; this.mode = 'off'; this.trouble = ''; this.key = false; this.ears?.close(); this.ears = null; this.changed(); }

  private dial(): void {
    if (!this.seat || this.ws || !this.allowed || this.volume <= 0 || !canListen()) return;
    const ws = (this.ws = new WebSocket(socketUrl('voice'))), seat = this.seat; ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(JSON.stringify(seat));
    ws.onmessage = (e) => {
      if (this.ws !== ws) return;
      if (typeof e.data === 'string') { this.up = true; this.tries = 0; this.changed(); return; }
      const s = unpack(e.data as ArrayBuffer), who = s && this.people.find((p) => p.n === s.seat);
      if (s && who) (this.ears ??= new Ears(this.volume)).hear(s, this.levelOf(who.name), performance.now());
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null; this.up = false; this.changed();
      // Our own seat in another window: let it have the word.
      if (e.code !== 4001 && this.seat) this.retry = performance.now() + RETRY[Math.min(this.tries++, RETRY.length - 1)];
    };
  }
  private hangUp(): void { const w = this.ws; this.ws = null; this.up = false; this.retry = 0; w?.close(); }

  /** Every frame. */
  pump(now: number): void { if (this.retry && now >= this.retry) { this.retry = 0; this.dial(); } }

  settings(volume: number): void {
    if (volume === this.volume) return;
    const was = this.volume; this.volume = volume; this.ears?.volume(volume);
    // At zero nothing is fetched either.
    if (volume <= 0) this.hangUp(); else if (was <= 0) this.dial();
  }
  /** Talking is calling, unless the host has said otherwise. */
  private calling = true;
  roster(list: readonly PlayerInfo[], me: string, allowed: boolean, calling = true): void {
    this.calling = calling;
    this.people = list; this.me = me; this.ears?.forget(new Set(list.map((p) => p.n)));
    if (allowed === this.allowed) return;
    this.allowed = allowed; if (allowed) this.dial(); else { this.hangUp(); this.setMode('off'); }
    this.changed();
  }
  part(role: Role, phase: Phase, pair: boolean): void { this.role = role; this.phase = phase; this.pair = pair; }

  // ---------------------------------------------------------------- speaking
  /** In the middle of a round the Farmer has a megaphone, and a megaphone has a button. */
  private get horn(): boolean { return this.role === 'farmer' && (this.phase === 'prep' || this.phase === 'hunt'); }
  private get reach(): VoiceState['reach'] {
    if (this.phase !== 'prep' && this.phase !== 'hunt') return 'all';
    return this.role === 'farmer' ? 'farm' : this.role === 'waiting' ? 'bench' : this.pair ? 'pair' : this.role === 'hider' ? (this.calling ? 'team' : 'quiet') : 'ghosts';
  }
  private gate(): 'on' | 'auto' | 'off' {
    if (!this.up || this.mode === 'off') return 'off';
    return this.key ? 'on' : this.mode === 'open' && !this.horn ? 'auto' : 'off';
  }
  press(down: boolean): void {
    if (down && this.mode === 'off' && this.seat && this.allowed && !this.asking) this.setMode('hold');
    this.key = down;
  }
  setMode(m: MicMode): void {
    if (m === 'off') { this.mode = 'off'; this.mic?.close(); this.mic = null; this.changed(); return; }
    if (!canTalk()) { this.trouble = window.isSecureContext ? 'browser' : 'http'; this.changed(); return; }
    this.mode = m; this.trouble = ''; this.changed();
    if (this.mic || this.asking) return;
    const mic = new Mic(() => this.gate(), (sound, start) => this.say(sound, start), () => { this.trouble = 'gone'; this.setMode('off'); });
    this.asking = true;
    mic.open().then(() => { this.asking = false; if (this.mode === 'off' || !this.seat) mic.close(); else this.mic = mic; this.changed(); },
      (e: DOMException) => { this.asking = false; mic.close(); this.mode = 'off'; this.trouble = e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'denied' : 'none'; this.changed(); });
  }
  private say(sound: Uint8Array, start: boolean): void { const w = this.ws; if (w && this.up && w.readyState === WebSocket.OPEN && w.bufferedAmount < STALE) w.send(packUp(this.seq = (this.seq + 1) & 0xffff, start, sound)); }

  // ---------------------------------------------------------------- what the screen shows
  levelOf(name: string): number { return this.levels.get(name) ?? 1; }
  setLevel(name: string, v: number): void { this.levels.set(name, v); const p = this.people.find((q) => q.name === name); if (p) this.ears?.level(p.n, v); this.changed(); }
  get state(): VoiceState {
    const now = performance.now(), heard = this.ears?.speaking(now) ?? new Map<number, Channel>(), live = !!this.mic?.live && this.gate() !== 'off';
    return {
      allowed: this.allowed, up: this.up, mode: this.mode, asking: this.asking, trouble: this.trouble, live, level: this.mic?.level ?? 0, horn: this.horn, reach: this.reach,
      speaking: this.people.filter((p) => (p.id === this.me ? live : heard.has(p.n) && this.levelOf(p.name) > 0)).map((p) => ({ id: p.id, name: p.name, ch: heard.get(p.n) ?? 0 })),
    };
  }
  /** For the tests. */
  get probe(): object { return { up: this.up, played: this.ears?.played ?? 0, state: this.state }; }
}
