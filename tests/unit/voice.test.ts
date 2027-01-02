// Who hears whom, and whether the arithmetic of talking holds.
import { beforeEach, describe, expect, it } from 'vitest';
import { Framer, Jitter, loudness, Speech } from '../../src/client/talk/signal.ts';
import { CHAT_EVERY, PREP_TICKS } from '../../src/shared/constants.ts';
import { getMap } from '../../src/shared/map.ts';
import { Rng } from '../../src/shared/math.ts';
import { decodeSnapshot, type Phase, type Role, type ServerMsg, type Snapshot } from '../../src/shared/protocol.ts';
import { Room, type Link, type Player } from '../../src/shared/room.ts';
import { CH, channel, FRAME, packUp, relay, SOUND_MAX, unpack } from '../../src/shared/voice.ts';
import { World } from '../../src/shared/world.ts';

const ROLES: Role[] = ['hider', 'farmer', 'spectator', 'waiting'];

describe('who hears whom', () => {
  it('everybody, as long as nobody is playing', () => {
    for (const p of ['lobby', 'loading', 'results'] as Phase[]) for (const a of ROLES) for (const b of ROLES) for (const pair of [false, true]) expect(channel(p, pair, a, b)).toBe(CH.open);
  });
  it('the whole table of a round, spelled out', () => {
    const want: Record<Role, Record<Role, number>> = {
      hider: { hider: CH.team, farmer: CH.none, spectator: CH.team, waiting: CH.none },
      farmer: { hider: CH.horn, farmer: CH.horn, spectator: CH.horn, waiting: CH.horn },
      spectator: { hider: CH.none, farmer: CH.none, spectator: CH.ghost, waiting: CH.none },
      waiting: { hider: CH.none, farmer: CH.none, spectator: CH.none, waiting: CH.open },
    };
    for (const p of ['prep', 'hunt'] as Phase[]) for (const a of ROLES) for (const b of ROLES) expect([p, a, b, channel(p, false, a, b)]).toEqual([p, a, b, want[a][b]]);
  });
  it('two alone hear each other, and still nobody who waits', () => {
    expect(channel('hunt', true, 'hider', 'farmer')).toBe(CH.open); expect(channel('hunt', true, 'farmer', 'hider')).toBe(CH.horn);
    expect(channel('hunt', true, 'hider', 'waiting')).toBe(CH.none); expect(channel('hunt', true, 'waiting', 'farmer')).toBe(CH.none);
  });
});

class Guest implements Link { p!: Player; msgs: ServerMsg[] = []; last: Snapshot | null = null; send(m: ServerMsg): void { this.msgs.push(m); } snap(b: Uint8Array): void { this.last = decodeSnapshot(b.slice()); } }
let r: Room;
const sit = (name: string): Guest => { const g = new Guest(), p = r.join(name, g); if (typeof p === 'string') throw new Error(p); g.p = p; return g; };
const run = (n: number): void => { for (let i = 0; i < n; i++) r.tick(); };
beforeEach(() => { r = new Room('TEST', 11); });
const hunt = (gs: Guest[]): { f: Guest; hs: Guest[] } => { r.start(); for (const g of gs) r.handle(g.p, { t: 'loaded' }); run(3 + PREP_TICKS + 2); expect(r.phase).toBe('hunt'); const f = gs.find((g) => r.role(g.p) === 'farmer')!; return { f, hs: gs.filter((g) => g !== f) }; };

describe('a room full of voices', () => {
  it('follows people from the lobby into the yard, the grave and back', () => {
    const gs = ['A', 'B', 'C', 'D', 'E'].map(sit); expect(r.hears(gs[0].p, gs[1].p)).toBe(CH.open); expect(r.hears(gs[0].p, gs[0].p)).toBe(CH.none);
    const { f, hs } = hunt(gs), late = sit('Late'); expect(r.hears(hs[0].p, hs[1].p)).toBe(CH.team); expect(r.hears(hs[0].p, f.p)).toBe(CH.none); expect(r.hears(f.p, hs[0].p)).toBe(CH.horn); expect(r.hears(hs[0].p, late.p)).toBe(CH.none);
    const a = r.world.actors.get(hs[0].p.id)!; a.caughtAt = r.world.tick; a.animal!.caughtAt = r.world.tick;
    expect(r.hears(hs[0].p, hs[1].p)).toBe(CH.none); expect(r.hears(hs[1].p, hs[0].p)).toBe(CH.team); expect(r.hears(hs[0].p, f.p)).toBe(CH.none);
    r.toLobby(); expect(r.hears(hs[0].p, f.p)).toBe(CH.open); expect(r.hears(late.p, f.p)).toBe(CH.open);
  });
  it('a round for three stays a round for three when one of them goes home', () => {
    const { f, hs } = hunt(['A', 'B', 'C'].map(sit)); expect(r.hears(hs[0].p, f.p)).toBe(CH.none); r.leave(hs[1].p); expect(r.phase).toBe('hunt'); expect(r.hears(hs[0].p, f.p)).toBe(CH.none); expect(r.hears(f.p, hs[0].p)).toBe(CH.horn);
  });
  it('two alone may always talk', () => { const { f, hs } = hunt(['A', 'B'].map(sit)); expect(r.hears(hs[0].p, f.p)).toBe(CH.open); expect(r.hears(hs[0].p, sit('Late').p)).toBe(CH.none); });
  it('only the host closes it, and never in the middle of a round', () => {
    const gs = ['A', 'B', 'C'].map(sit), host = gs.find((g) => g.p === r.host)!, guest = gs.find((g) => g !== host)!, said = (g: Guest): boolean => (g.msgs.findLast((m) => m.t === 'players') as Extract<ServerMsg, { t: 'players' }>).board.voice, chalk = (g: Guest, voice: boolean): void => r.handle(g.p, { t: 'board', b: { voice } });
    chalk(guest, false); expect(r.voice).toBe(true); chalk(host, false); expect(r.voice).toBe(false); expect(said(guest)).toBe(false); expect(r.hears(gs[0].p, gs[1].p)).toBe(CH.none);
    chalk(host, true); hunt(gs); chalk(gs.find((g) => g.p === r.host)!, false); expect(r.voice).toBe(true);
  });
  it('seat numbers stay with people and are used again after they leave', () => {
    const gs = ['A', 'B', 'C'].map(sit); expect(gs.map((g) => g.p.n)).toEqual([0, 1, 2]); r.leave(gs[1].p); expect(sit('D').p.n).toBe(1); expect(gs[2].p.n).toBe(2);
  });
  it('talking moves the mouth of your animal, and that is all the Farmer ever gets', () => {
    const gs = ['A', 'B', 'C', 'D'].map(sit), { f, hs } = hunt(gs), me = hs[0], a = r.world.actors.get(me.p.id)!.animal!; for (const o of r.world.animals) { o.mood = Infinity; o.chat = o.hush = 0; } run(20);
    const n = f.msgs.length; let open = 0; for (let i = 0; i < 100; i++) { r.speaks(me.p); run(1); if (a.hush > 0) open++; }
    expect(open).toBeGreaterThan(60); expect(f.msgs.slice(n).filter((m) => m.t !== 'me' && m.t !== 'ev')).toHaveLength(0); expect(JSON.stringify(f.msgs.slice(n))).not.toContain(me.p.name + '"');
    run(40); expect(a.hush).toBe(0);
  });
});

describe('muttering', () => {
  it('everybody does it, people who say nothing included, so it proves nothing', () => {
    const w = new World(getMap(1), 9); w.populate(40); const me = w.addActor('p', 'P', 'hider', false), mine = w.spawn(me, 2), spells = new Map<number, number>(); w.startHunt(); let on = 0, last = new Map<number, number>();
    const ticks = CHAT_EVERY * 30; for (let i = 0; i < ticks; i++) { w.step(); w.drain(); for (const a of w.animals) { if (a.hush > 0) on++; if (a.hush > 0 && !(last.get(a.id)! > 0)) spells.set(a.id, (spells.get(a.id) ?? 0) + 1); last.set(a.id, a.hush); } }
    const others = w.animals.filter((a) => a !== mine).map((a) => spells.get(a.id) ?? 0), mean = others.reduce((x, y) => x + y, 0) / others.length;
    expect(Math.min(...others)).toBeGreaterThan(mean * 0.55); expect(spells.get(mine.id)).toBeGreaterThan(mean * 0.55); expect(spells.get(mine.id)).toBeLessThan(mean * 1.4); expect(on / ticks / 41).toBeGreaterThan(0.04); expect(on / ticks / 41).toBeLessThan(0.2);
  });
});

describe('packets', () => {
  it('survive the trip, and say where they come from', () => {
    const sound = Uint8Array.from({ length: 60 }, (_, i) => i * 3), b = relay(packUp(70_000 & 0xffff, true, sound), 5, CH.ghost)!; expect(unpack(b.buffer)).toEqual({ seat: 5, ch: CH.ghost, start: true, seq: 70_000 & 0xffff, sound });
  });
  it('are refused when they are too short or too long to be a voice', () => {
    expect(relay(new Uint8Array(0), 0, 1)).toBeNull(); expect(relay(new Uint8Array(3), 0, 1)).toBeNull(); expect(relay(new Uint8Array(4 + SOUND_MAX), 0, 1)).toBeNull(); expect(unpack(new ArrayBuffer(2))).toBeNull();
  });
});

const tone = (n: number, amp: number, rate = 48_000, hz = 300): Float32Array => Float32Array.from({ length: n }, (_, i) => Math.sin((i / rate) * hz * 2 * Math.PI) * amp);
describe('the arithmetic of talking', () => {
  it('cuts any sound into frames of 20 ms at 48 kHz', () => {
    for (const rate of [48_000, 44_100, 16_000]) {
      const out: Float32Array[] = [], f = new Framer(rate, (x) => out.push(x)), src = tone(rate, 0.5, rate); for (let i = 0; i < src.length; i += 128) f.push(src.subarray(i, i + 128));
      expect(Math.abs(out.length - 50)).toBeLessThanOrEqual(1); for (const x of out) expect(x.length).toBe(FRAME); const flat = out.flatMap((x) => [...x]), want = tone(flat.length, 0.5); let worst = 0; for (let i = 200; i < flat.length - 200; i++) worst = Math.max(worst, Math.min(Math.abs(flat[i] - want[i]), Math.abs(flat[i] - want[i - 1]), Math.abs(flat[i] - want[i + 1]), Math.abs(flat[i] - want[i - 2]), Math.abs(flat[i] - want[i - 3]))); expect(worst).toBeLessThan(0.03);
    }
  });
  it('hears speech over a quiet room and over a noisy one, but not a click', () => {
    for (const noise of [0.0005, 0.01]) {
      const s = new Speech(), rng = new Rng(1), room = (): Float32Array => Float32Array.from({ length: FRAME }, () => rng.range(-noise, noise)); let early = 0; for (let i = 0; i < 300; i++) if (s.hear(loudness(room())) && i > 200) early++; expect(early).toBe(0);
      expect(s.hear(-15)).toBe(false); for (let i = 0; i < 5; i++) expect(s.hear(loudness(room()))).toBe(false);
      s.hear(-18); expect(s.hear(-18)).toBe(true); for (let i = 0; i < 500; i++) expect(s.hear(i % 9 < 7 ? -20 : loudness(room()))).toBe(true); for (let i = 0; i < 300; i++) expect(s.hear(-20)).toBe(true); let tail = 0; while (s.hear(loudness(room()))) tail++; expect(tail).toBeLessThan(25);
    }
  });
  /** A line in simulated time: 20 ms frames, in order, with whatever delay. */
  const line = (secs: number, delay: (i: number) => number): { gaps: number; late: number; j: Jitter; lag: number } => {
    const j = new Jitter(); let free = 0, end = 0, gaps = 0, lag = 0, n = 0;
    for (let i = 0; i < secs * 50; i++) { const said = i * 0.02; free = Math.max(free, said + delay(i)); const at = j.take(free, i & 0xffff, i === 0); if (at === null) continue; expect(at).toBeGreaterThanOrEqual(free); if (end && at > end + 0.001) gaps++; end = at + 0.02; lag += at - said; n++; }
    return { gaps, late: j.ran, j, lag: lag / n };
  };
  it('plays a good line without holes, a tenth of a second behind', () => { const rng = new Rng(4), q = line(60, () => 0.02 + rng.range(0, 0.012)); expect(q.gaps).toBe(0); expect(q.lag).toBeLessThan(0.1); });
  it('learns to wait on a shaky line, and never falls further behind', () => {
    const rng = new Rng(4), q = line(120, () => 0.05 + rng.range(0, 0.09)); expect(q.gaps).toBeLessThan(12); expect(q.j.want).toBeLessThanOrEqual(0.2); expect(q.lag).toBeLessThan(0.35);
    const jam = line(120, (i) => 0.04 + (i % 400 < 30 ? 0.6 - (i % 400) * 0.02 : 0)); expect(jam.j.skipped).toBeGreaterThan(0); expect(jam.lag).toBeLessThan(0.45);
  });
});
