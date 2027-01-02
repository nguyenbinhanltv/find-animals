// Who is an animal and who only plays one is the whole game. The same evening is played twice with one secret
// changed, and everybody who must not know has to receive the same bytes at the same moments.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { dice } from '../../src/server/dice.ts';
import { HERD_SPOT, WORK, type ChoreKind, type Job } from '../../src/shared/chores.ts';
import { BAR_EVERY, EYE, T } from '../../src/shared/constants.ts';
import { getMap, type Spot, type SpotKind } from '../../src/shared/map.ts';
import { Rng } from '../../src/shared/math.ts';
import { B, decodeSnapshot, encodeSnapshot, pullOf, type InputMsg, type ServerMsg, type WorldEvent } from '../../src/shared/protocol.ts';
import { Room, type Player } from '../../src/shared/room.ts';
import { Act, ALL_SPECIES, BUFFALO, CAT, CHICKEN, DOG, DUCK, GOAT, isWork, PIG, RABBIT, SHEEP, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';
import { busy, Guest, NAMES, settle, SHAPES, Table } from './kit.ts';

/** One errand of the script: who, as what, at which kind of place, and what it is on the list as. */
type Turn = [who: number, sp: Species, k: ChoreKind, kind: SpotKind, at: number];
const SCRIPT: Turn[] = [[0, CHICKEN, 'egg', 'nest', 20], [1, GOAT, 'rope', 'rope', 60], [2, CAT, 'guard', 'high', 90], [3, PIG, 'post', 'post', 210], [4, GOAT, 'guard', 'high', 330], [5, BUFFALO, 'wagon', 'wagon', 410], [0, RABBIT, 'dig', 'dig', 640], [1, DUCK, 'dive', 'deep', 660]];
const LENGTH = 1500, NABBED = 760;
interface Secrets { /** The same work, but on nobody's list. */ idle?: boolean; /** What the ghost of number 0 does with its keys. */ ghost?: 'still' | 'flies' | 'works'; /** Nobody is photographed. */ safe?: boolean; /** Somebody's line breaks. */ cut?: boolean }

class Evening extends Table {
  f: Guest; hs: Guest[]; w: World; from: number; late!: Guest; done: { clock: number; who: number; k: ChoreKind }[] = [];
  constructor(secret: Secrets = {}) {
    super(NAMES.slice(0, 7), 31, { yard: 2, npcs: 60 });
    // A third of the bar wins its author a say in what comes next, and the two worlds part. What the day brings has its own secrets: happenings-leaks.test.ts.
    this.r.handle(this.gs[0].p, { t: 'board', b: { events: false } });
    for (const g of this.gs) g.full = true;
    const { f, hs } = this.hunt(() => PIG); this.f = f; this.hs = hs; this.w = this.r.world; this.from = this.r.clock - (this.w.tick - this.w.epoch);
    const spots = (k: SpotKind): Spot[] => this.w.map.spots.filter((s) => s.kind === k && (k !== 'high' || s.lvl === 1)), rng = new Rng(77), used = new Map<SpotKind, number>();
    const turns = SCRIPT.map(([who, sp, k, kind, at]) => { const n = used.get(kind) ?? 0; used.set(kind, n + 1); return { who, sp, k, kind, at, s: spots(kind)[n] }; });
    // Three jobs each, and all of them are asked for, so that the evening is not over early. Those that are not in the script stay open.
    this.w.share = 1;
    hs.forEach((h, i) => { const mine: Job[] = turns.filter((t) => t.who === i && !secret.idle).map((t) => ({ k: t.k, at: [t.s.id], all: [t.s.id], done: false })); while (mine.length < 3) mine.push({ k: 'egg', at: [spots('nest')[7 - (i % 2)].id], all: [spots('nest')[7 - (i % 2)].id], done: false }); this.actor(h).jobs = mine; });
    const wander = hs.map(() => ({ m: 0, b: 0, n: 0 })), busyWith: (typeof turns[number] | null)[] = hs.map(() => null), target = [...this.w.animals].find((a) => !a.owner)!;
    for (let i = 0; i < LENGTH && this.r.phase === 'hunt'; i++) {
      if (i === 200) { this.late = new Guest(); this.late.full = true; this.late.clock = () => this.r.clock; this.late.p = this.r.join(NAMES[7], this.late) as never; }
      if (i === NABBED && !secret.safe) this.nab(hs[0].id);
      if (secret.cut && i === 900) this.r.detach(hs[3].p, hs[3]); if (secret.cut && i === 1000) this.r.resume(hs[3].token, hs[3]);
      for (const t of turns) if (t.at === i && (t.who || i < NABBED)) { const a = this.actor(hs[t.who]).animal!; a.b.sp = t.sp; settle(a, t.kind === 'wagon' ? { x: t.s.x, z: t.s.z + 1.5 } : t.s, t.kind === 'high' || t.kind === 'deep' || t.kind === 'wagon' ? 0 : 0.5, t.kind === 'high' ? this.w.map.colliders.reduce((y, c) => (c.perch && Math.hypot(c.x - t.s.x, c.z - t.s.z) < 0.2 ? c.perch : y), 0.6) : 0); if (t.kind === 'wagon') a.b.yaw = Math.PI; busyWith[t.who] = t; }
      hs.forEach((h, n) => {
        const me = this.actor(h), t = busyWith[n], w = wander[n]; if (--w.n < 0) { w.n = 10 + rng.int(40); w.m = rng.range(-3, 3); w.b = rng.pick([0, 0, B.move, B.move, B.act1, B.call, B.move | B.run]); }
        if (me.ghost) { const g = me.ghost; if (secret.ghost === 'works' && i > NABBED + 60) { const j = me.jobs.find((q) => !q.done); if (j) { const s = this.w.map.spots.find((q) => q.id === j.at[0])!; Object.assign(g, { x: s.x + 1, z: s.z }); this.press(h, busy(this.w, h.id)); return; } } this.press(h, secret.ghost === 'flies' ? { b: B.move | (n & 1 ? B.run : 0) | (i % 50 < 25 ? B.use : B.act1 | B.call), m: i / 40, y: i / 40, k: i % 9 } : {}); return; }
        // Everybody works for the same time, whether it is good for anything or not.
        if (t && i < t.at + 175 && !(i > t.at + 20 && !isWork(me.animal!.b.act))) this.press(h, busy(this.w, h.id)); else { busyWith[n] = null; this.press(h, w); }
      });
      // The Farmer has a look round, and a photograph of somebody who really is a pig.
      // Both are put where nothing stands between them: what the herd has been up to must not decide whether there is a picture.
      const fb = this.w.farmer!.b; if (i >= 300 && i < 345) { Object.assign(fb, { x: 0, z: 13.4, vx: 0, vz: 0 }); if (target.b.act !== Act.Stare) Object.assign(target.b, { x: 0, z: 10.9, y: 0 }); }
      if (i > 300 && i < 345) this.press(f, { b: B.aim | (i > 335 ? B.shoot : 0), y: Math.PI, p: Math.atan2(SPEC[target.b.sp].hit[1][1] - EYE, 2.5), v: this.w.tick + 1 }); else this.press(f, { b: i % 90 < 50 ? B.move : 0, m: i / 60, y: i / 60 });
      const open = hs.map((h) => this.actor(h).jobs.map((j) => j.done)); this.r.tick();
      hs.forEach((h, n) => this.actor(h)?.jobs.forEach((j, q) => { if (j.done && !open[n][q]) this.done.push({ clock: this.r.clock, who: n, k: j.k }); }));
    }
  }
  /** Everything one person got, letter by letter with the time it came. */
  post(g: Guest, edit: (m: ServerMsg) => unknown = (m) => m): string[] { return g.msgs.flatMap((m, i) => { const e = g.at[i] > this.from ? edit(m) : null; return e ? [`${g.at[i]} ${JSON.stringify(e)}`] : []; }); }
  bytes(g: Guest): string[] { return g.raw.map((r) => r.tick + ' ' + Buffer.from(r.bytes).toString('base64')); }
}
const noBar = (m: ServerMsg): unknown => (m.t === 'phase' ? null : m);
const bar = (e: Evening, g: Guest): [number, number, number][] => g.msgs.flatMap((m, i): [number, number, number][] => (m.t === 'phase' && m.phase === 'hunt' && g.at[i] > e.from ? [[g.at[i] - e.from, m.done, m.total]] : []));
/** The line has to be the same, and where it is not, this says where. */
const same = (a: string[], b: string[], what: string): void => { const i = a.findIndex((x, n) => x !== b[n]); expect(i < 0 ? [] : [i, a[i]?.slice(0, 300), b[i]?.slice(0, 300)], what).toEqual([]); expect(b.length, what).toBe(a.length); };

let e: Evening;
beforeAll(() => { e = new Evening({ ghost: 'works', cut: true }); }, 60000);

describe('a whole hunt with seven people and one who waits', () => {
  it('has something in it worth hiding', () => {
    expect(e.r.phase).toBe('hunt'); expect([...new Set(e.done.map((d) => d.k))].sort()).toEqual(['dig', 'dive', 'egg', 'guard', 'post', 'rope', 'wagon']); expect(e.done.length).toBeGreaterThanOrEqual(8); expect(e.done.some((d) => d.who === 0 && d.clock > e.from + NABBED)).toBe(true);
    expect(e.f.get('ev').flatMap((m) => m.list).some((v) => v.e === 'shot' && !v.ok)).toBe(true); expect(e.r.role(e.late.p)).toBe('waiting'); expect(e.r.role(e.hs[0].p)).toBe('spectator');
  });
  it('sends nobody a kind of letter that is not for them', () => {
    const kinds = (g: Guest): string[] => [...new Set(g.msgs.filter((_, i) => g.at[i] > e.from).map((m) => m.t))].sort();
    expect(kinds(e.f)).toEqual(['ev', 'me', 'phase', 'players', 'toast', 'trap']); expect(kinds(e.late)).toEqual(['me', 'phase', 'players', 'toast', 'welcome']);
    for (const h of e.hs) { const k = kinds(h); expect(['trap', 'tags', 'result', 'react', 'picked', 'pings'].filter((q) => k.includes(q as never))).toEqual([]); }
    // To the Farmer: that somebody has come in. Not that somebody's line is down.
    expect(e.f.msgs.flatMap((m, i) => (m.t === 'toast' && e.f.at[i] > e.from ? [m.key] : []))).toEqual(['joined']); expect(e.hs[1].get('toast').map((m) => m.key)).toEqual(expect.arrayContaining(['dropped', 'back'])); expect(e.f.get('players').at(-1)!.list.every((p) => p.connected)).toBe(true);
  });
  it('puts nothing into an event but what, where and when', () => {
    const places = new Set(e.w.map.spots.map((s) => s.id)); let n = 0;
    for (const g of [...e.gs, e.late]) for (const m of g.get('ev')) for (const v of m.list) {
      n++; expect(Object.keys(v).sort().join(), v.e).toBe(SHAPES[v.e]); if (v.e === 'trace') expect(v.k === 'trap' || v.k === 'bike' || places.has(v.id)).toBe(true);
      // A photograph of a real pig with people behind it: nobody hears about them before the end.
      if (v.e === 'shot' && !v.ok) expect(v.name).toBe('');
    }
    expect(n).toBeGreaterThan(100); for (const m of e.f.get('trap')) if (m.photo) { expect(m.photo.labels).toEqual([]); expect(m.photo.subject).toBe(0); expect(new Set(m.photo.animals.map((a) => Object.keys(a).sort().join())).size).toBeLessThanOrEqual(1); }
  });
  it('mentions people by name only on the list of guests and under their own photograph', () => {
    for (const g of [e.f, e.late, ...e.hs]) for (const [i, m] of g.msgs.entries()) if (g.at[i] > e.from && m.t !== 'players' && m.t !== 'toast') for (const h of e.hs) if (JSON.stringify(m.t === 'phase' ? { ...m, farmerName: '' } : m).includes(h.p.name)) expect(m.t === 'ev' && m.list.every((v) => v.e !== 'shot' || v.ok)).toBe(true);
  });
  it('tells everybody about their own animal and their own list, and nobody about another', () => {
    for (const h of e.hs) { const a = e.actor(h); for (const m of h.get('me').slice(1)) { if (m.animal) expect(e.hs.filter((o) => o !== h).some((o) => e.actor(o).animal?.id === m.animal)).toBe(false); } expect(h.now('me').jobs.map((j) => j.k)).toEqual(a.jobs.map((j) => j.k)); expect(h.now('me').jobs.map((j) => j.done)).toEqual(a.jobs.map((j) => j.done)); }
    for (const g of [e.f, e.late]) for (const [i, m] of g.msgs.entries()) if (m.t === 'me' && g.at[i] > e.from) expect(m).toMatchObject({ animal: 0, jobs: [], hunger: 0, food: 0, entourage: 0 });
    for (const [n, h] of e.hs.entries()) expect(h.get('chore').filter((m) => m.done).map((m) => m.k)).toEqual(e.done.filter((d) => d.who === n).map((d) => d.k));
  });
  it('shows the bar to the Farmer and to whoever waits at fixed times only, and to both the same', () => {
    const f = bar(e, e.f), w = bar(e, e.late); let was = [0, f[0]?.[2] ?? 0]; expect(f.length).toBeGreaterThan(3);
    for (const [t, d, total] of f) { if (d !== was[0]) expect(t % BAR_EVERY, `moved at ${t}`).toBe(0); was = [d, total]; }
    expect(w.filter(([t]) => t % BAR_EVERY === 0)).toEqual(f.filter(([t]) => t > 200 && t % BAR_EVERY === 0)); expect(new Set(f.map((q) => q[1])).size).toBeGreaterThan(3);
    // It was right at the time, and the people whose bar it is see theirs at once.
    for (const [t, d] of f.filter((q) => q[0] % BAR_EVERY === 0)) expect(d).toBe(e.done.filter((q) => q.clock - e.from <= t).length);
    for (const q of e.done) expect(bar(e, e.hs[1]).some(([t]) => t === q.clock - e.from), q.k).toBe(true);
    // No letter without a reason that everybody may see: even an empty one has a postmark.
    for (const g of [e.f, e.late]) { const l = g.msgs.flatMap((m, i) => (m.t === 'phase' && m.phase === 'hunt' ? [{ at: g.at[i] - e.from, m }] : [])); l.slice(1).forEach((q, i) => expect(JSON.stringify({ ...q.m, tick: 0 }), `at ${q.at}`).not.toBe(JSON.stringify({ ...l[i].m, tick: 0 }))); }
  });
  it('fills a picture with the same animals for everybody, and adds only what is one\'s own', () => {
    const at = (g: Guest, t: number): Uint8Array | undefined => g.raw.find((r) => r.tick === t)?.bytes; let both = 0;
    for (const g of e.gs) for (const r of g.raw) { const s = decodeSnapshot(r.bytes); if (r.tick <= e.w.epoch) continue; expect(!!s.selfFarmer).toBe(g === e.f); if (s.selfGhost) expect(g).toBe(e.hs[0]); if (s.selfAnimal) { expect(g).not.toBe(e.f); expect(s.selfGhost).toBeNull(); } }
    for (const r of e.late.raw) { expect(r.bytes.length).toBe(e.late.raw[0].bytes.length); expect(decodeSnapshot(r.bytes)).toMatchObject({ farmer: null, animals: [], selfAnimal: null, selfGhost: null }); }
    for (let t = e.w.epoch + 1; t < e.w.tick; t += 7) { const all = e.gs.map((g) => at(g, t)).filter(Boolean).map((b) => decodeSnapshot(b!)), seen = new Map<number, string>(); for (const s of all) { const ids = s.animals.map((a) => a.id); expect([...ids].sort((a, b) => a - b)).toEqual(ids); for (const a of s.animals) { const j = JSON.stringify(a), o = seen.get(a.id); if (o) { both++; expect(j).toBe(o); } seen.set(a.id, j); } } }
    expect(both).toBeGreaterThan(5000); expect(new Set(e.w.herd().map((a) => Object.keys(a).join())).size).toBe(1);
  });
});

describe('the same hunt with a secret changed', () => {
  it('work that is on a list and work that is for nothing look the same', () => {
    const a = new Evening({ ghost: 'still' }), b = new Evening({ ghost: 'still', idle: true }); expect(a.done.length).toBeGreaterThanOrEqual(6); expect(b.done).toHaveLength(0);
    for (const n of [0, 1, 2, 3, 4, 5]) same(a.bytes(a.hs[n]), b.bytes(b.hs[n]), 'pictures of ' + n);
    same(a.bytes(a.f), b.bytes(b.f), 'pictures of the Farmer'); same(a.post(a.f, noBar), b.post(b.f, noBar), 'letters to the Farmer'); same(a.post(a.late, noBar), b.post(b.late, noBar), 'letters to whoever waits');
    // To friends only that the bar has moved. Not who it was, nor what.
    const other = (m: ServerMsg): unknown => (m.t === 'phase' || m.t === 'me' || m.t === 'chore' ? null : m); for (const n of [0, 1, 2, 3, 4, 5]) same(a.post(a.hs[n], other), b.post(b.hs[n], other), 'letters to ' + n);
    // And the Farmer's extra letters are those of the clock.
    const t = (q: Evening): string[] => bar(q, q.f).map((x) => String(x[0])), plus = t(a).filter((x) => !t(b).includes(x)); expect(plus.length).toBeGreaterThan(2); for (const x of plus) expect(Number(x) % BAR_EVERY).toBe(0);
  }, 180_000);
  it('nobody feels a ghost, whatever it does with its keys', () => {
    const a = new Evening({ ghost: 'still' }), b = new Evening({ ghost: 'flies' }); expect(b.actor(b.hs[0]).ghost!.x).not.toBe(a.actor(a.hs[0]).ghost!.x);
    for (const g of a.gs) { const n = a.gs.indexOf(g), o = b.gs[n]; if (g === a.hs[0]) continue; /* it hears what is where it is */ same(a.post(g), b.post(o), 'letters to ' + n); same(a.bytes(g), b.bytes(o), 'pictures of ' + n); } same(a.post(a.late), b.post(b.late), 'whoever waits');
  }, 180_000);
  it('the Farmer does not learn that somebody\'s line is down', () => {
    // The animal minds itself meanwhile, so it does move differently. What is written about it must not differ.
    const a = new Evening({ ghost: 'still', cut: true }); const l = a.f.msgs.filter((_, i) => a.f.at[i] > a.from + 890 && a.f.at[i] < a.from + 1010).map((m) => m.t); expect(l.filter((t) => t !== 'ev' && t !== 'trap' && t !== 'me' && t !== 'phase')).toEqual([]); expect(bar(a, a.f).filter(([t]) => t > 890 && t < 1010 && t % BAR_EVERY)).toEqual([]);
  }, 180_000);
});

describe('a real animal with the same habits as a person', () => {
  /** A minute in the life of somebody, on keys; `real`: the same from a mind of its own. */
  const film = (real: boolean): { pics: string[]; evs: string[]; traps: string[]; acts: Set<number> } => {
    const w = new World(getMap(2), 12); w.populate(50); w.addActor('f', 'F', 'farmer', false); const p = w.addActor('a', 'A', 'hider', false), a = w.spawn(p, CHICKEN), spot = (k: SpotKind, i = 0): Spot => w.map.spots.filter((s) => s.kind === k)[i], acts = new Set<number>(); w.startHunt();
    let now: InputMsg = { t: 'i', s: 0, b: 0, m: 0, y: 0, p: 0, v: 0, k: -1 }; const keys = (b: number, m = 0, k = -1): void => { now = { t: 'i', s: now.s + 1, b, m, y: 0, p: 0, v: 0, k }; };
    if (real) { a.owner = null; p.animal = null; a.mind = { think: () => ({ mx: now.b & B.move ? Math.sin(now.m) : 0, mz: now.b & B.move ? Math.cos(now.m) : 0, run: !!(now.b & B.run), act1: !!(now.b & B.act1), act2: !!(now.b & B.act2), call: !!(now.b & B.call), morph: now.k, use: !!(now.b & B.use), pull: now.b & B.use ? pullOf(now) : 0 }), notice() {}, interrupt() {}, tail() {} } as never; }
    const hole = w.map.burrows[0], toil = (): void => { p.animal = a; const q = busy(w, 'a'); keys(q.b, q.m); if (real) p.animal = null; };
    const plan: [number, () => void][] = [
      [60, () => keys(B.move, 1)], [20, () => keys(B.move | B.run, 2)], [30, () => keys(B.act1)], [10, () => keys(B.call)], [30, () => keys(B.act2)], [0, () => settle(a, spot('nest'), 0.3)], [140, toil], [50, () => keys(0, 0, GOAT)], [0, () => settle(a, spot('rope'), 0.6)], [170, toil], [0, () => settle(a, w.map.traps[0], 0.7)], [60, toil],
      [50, () => keys(0, 0, PIG)], [0, () => settle(a, spot('dig'), 0.4)], [140, toil], [140, toil], [50, () => keys(0, 0, RABBIT)], [0, () => settle(a, { x: hole.x + Math.sin(hole.yaw) * 0.75, z: hole.z + Math.cos(hole.yaw) * 0.75 }, 0)], [1, () => keys(B.act2)], [90, () => keys(0)], [60, () => keys(0, 0, DUCK)], [0, () => settle(a, spot('deep'), 0)], [100, toil],
      [0, () => settle(a, w.map.traps[0], 1.6)], [50, () => keys(0, 0, BUFFALO)], [0, () => { settle(a, { x: spot('wagon').x, z: spot('wagon').z + 1.6 }, 0); a.b.yaw = Math.PI; }], [190, toil], [90, () => keys(B.move | B.run, 3)],
    ];
    const pics: string[] = [], evs: string[] = [], traps: string[] = [];
    for (const [n, f] of plan) { if (!n) f(); for (let i = 0; i < n; i++) { f(); if (!real) w.input('a', now); w.step(); const ev = w.drain(); Object.assign(w.farmer!.b, { x: a.b.x + 9, z: a.b.z }); acts.add(a.b.act); pics.push(Buffer.from(encodeSnapshot({ ...w.snapshotFor('f', false), ack: 0 })).toString('base64')); evs.push(JSON.stringify(w.eventsFor('f', ev))); if (w.trapShots.length) traps.push(JSON.stringify(w.trapShots.splice(0))); } }
    return { pics, evs, traps, acts };
  };
  it('cannot be told from one, in any picture, event or trap', () => {
    const a = film(false), b = film(true); same(a.pics, b.pics, 'pictures'); same(a.evs, b.evs, 'events'); same(a.traps, b.traps, 'traps'); expect(a.traps.length).toBeGreaterThan(3); for (const k of [Act.Act1, Act.Act2, Act.Morph, Act.Sit, Act.Gnaw, Act.Heave, Act.Dive, Act.Burrow]) expect(a.acts.has(k), String(k)).toBe(true);
    const ev = a.evs.flatMap((s) => JSON.parse(s) as WorldEvent[]); for (const k of ['egg', 'rope', 'trap', 'heap', 'bubbles', 'wagon']) expect(ev.some((v) => v.e === 'trace' && v.k === k), k).toBe(true);
  }, 30000);
});

describe('whatever people have to do', () => {
  it('some animal does as well, for no reason at all', () => {
    const seen = new Map<SpotKind, Set<string>>(), all: SpotKind[] = ['nest', 'bed', 'rope', 'post', 'porch', 'latch', 'deep', 'dig', 'wagon', 'high', 'herd', 'bell', 'trap'];
    for (let seed = 1; seed <= 3; seed++) {
      const w = new World(getMap(2), seed); w.populate(90); w.startHunt(); const key = new Map<number, number>();
      for (let i = 0; i < 2400; i++) { if (i % 100 === 0) { w.errands.length = 0; w.errands.push(...all); } w.step(); w.drain(); for (const a of w.animals) { const was = key.get(a.id) ?? 0; if (a.b.work && !was) { const k = a.b.work === HERD_SPOT.id ? 'herd' : w.map.spots.find((s) => s.id === a.b.work)!.kind; seen.set(k, (seen.get(k) ?? new Set()).add(SPECIES_KEYS[a.b.sp])); } key.set(a.id, a.b.work); } }
    }
    for (const k of all) expect(seen.get(k)?.size ?? 0, k).toBeGreaterThan(0); expect(Object.keys(WORK).filter((k) => !all.includes(k as SpotKind))).toEqual(['stick']); expect([...seen.get('herd')!]).toEqual([SPECIES_KEYS[SHEEP]]); expect(seen.get('porch')!.has(SPECIES_KEYS[DOG]) || seen.get('porch')!.has(SPECIES_KEYS[CAT])).toBe(true);
  }, 180_000);
  it('comes up by itself in an ordinary round, from lists that belong to nobody', () => {
    const kinds = new Set<SpotKind>(); for (let seed = 1; seed <= 20; seed++) { const w = new World(getMap(2), seed); for (let i = 0; i < 7; i++) w.addActor('h' + i, 'H', 'hider', true); w.deal(3); w.startHunt(T(240)); for (let i = 0; i < T(240); i += 1) { (w as unknown as { tick: number }).tick++; const q = w as unknown as { errandAt: number; errandEvery: number; idle: SpotKind[] }; if (w.tick >= q.errandAt) { kinds.add(w.rng.pick(q.idle)); q.errandAt += q.errandEvery; } } }
    expect([...kinds].sort()).toEqual(['bed', 'bell', 'deep', 'dig', 'herd', 'high', 'latch', 'nest', 'porch', 'post', 'rope', 'trap', 'wagon']);
  });
  it('is numbered and sorted without regard to who is who', () => {
    // Somebody who counts the animals in the order they arrive must not find the people at either end.
    let sum = 0, n = 0; for (let seed = 1; seed <= 60; seed++) { const w = new World(getMap(0), seed); w.populate(30); for (let i = 0; i < 3; i++) w.spawn(w.addActor('h' + i, 'H', 'hider', false), ALL_SPECIES[(seed + i) % 10]); w.herd().forEach((a, i, l) => { if (w.byId(a.id)!.owner) { sum += i / (l.length - 1); n++; } }); } expect(n).toBe(180); expect(Math.abs(sum / n - 0.5)).toBeLessThan(0.07);
  });
  it('cannot be worked out backwards from the numbers on the animals', () => {
    // With a seed somebody could try all of them until the herd fits, and would know who was added last. Real rooms throw dice, and so does everybody in them.
    const roll = (): number => dice(), thrower = (o: unknown): unknown => (o as { rng: { dice: unknown } }).rng.dice, r = new Room('DICE', roll, null), g = [0, 1, 2, 3].map((i) => r.join(NAMES[i], { send: () => {}, snap: () => {} })) as Player[];
    r.start(); for (const p of g) r.handle(p, { t: 'loaded' }); for (let i = 0; i < 20; i++) r.tick();
    expect(thrower(r)).toBe(roll); expect(thrower(r.world)).toBe(roll); const minds = r.world.animals.filter((a) => a.mind); expect(minds.length).toBeGreaterThan(40); for (const a of minds) expect(thrower(a.mind)).toBe(roll);
    const many = Array.from({ length: 5000 }, dice); expect(Math.min(...many)).toBeGreaterThanOrEqual(0); expect(Math.max(...many)).toBeLessThan(1); expect(new Set(many).size).toBeGreaterThan(4990);
    expect(readFileSync('src/server/index.ts', 'utf8')).toMatch(/new Room\(again \|\| freshCode\(\), dice,/);
  });
});
