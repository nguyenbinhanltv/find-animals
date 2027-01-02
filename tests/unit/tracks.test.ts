// Marks in the frost: everybody leaves the same ones, and nothing about them says who it was, what it was, or that it was a person.
import { beforeAll, describe, expect, it } from 'vitest';
import { Timeline } from '../../src/client/timeline.ts';
import { HiderMind } from '../../src/shared/bots.ts';
import { HAPS } from '../../src/shared/happenings.ts';
import { MORPH_TICKS, PREP_TICKS, sizeRule, T, TICK_RATE } from '../../src/shared/constants.ts';
import { frosty } from '../../src/shared/frost.ts';
import { Gate } from '../../src/shared/gate.ts';
import { getMap } from '../../src/shared/map.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { getNav, navClass, type P2 } from '../../src/shared/nav.ts';
import { B } from '../../src/shared/protocol.ts';
import { RULES } from '../../src/shared/season.ts';
import { Act, ALL_SPECIES, CHICKEN, GOAT, PIG, RABBIT, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { MARK_CLEAN, MARK_LIFE, MARK_ROOM, MARK_STEP, SETTLED, Tracks, type Mark, type Walker } from '../../src/shared/tracks.ts';
import { World } from '../../src/shared/world.ts';
import { Stage } from './kit.ts';

/** A straight walk over nothing but white grass, along +X, with room for a buffalo. */
const lawn = (long: number): P2 => {
  const map = getMap(2), nav = [getNav(map, 'huge'), getNav(map, 'farmer')], b = map.bounds;
  for (let z = b.z0 + 1.5; z < b.z1 - 1; z += 0.5) for (let x = b.x0 + 3; x < b.x1 - long - 3; x += 1) { let ok = true; for (let d = -2; d <= long + 2 && ok; d += 0.25) ok = nav.every((n) => n.open(x + d, z)) && [-1.6, 0, 1.6].every((o) => frosty(x + d, z + o) > 0.6); if (ok) return { x, z }; }
  throw new Error('no lawn');
};
const EAST = Math.PI / 2;
/** What a screen sees of a stage. */
function* seen(w: World, boots = true): Iterable<Walker> { for (const a of w.herd()) if (a.act !== Act.Caught) yield { key: a.id, x: a.x, z: a.z, y: a.y, swim: a.swim, act: a.act }; if (boots && w.farmer) yield { key: 0, x: w.farmer.b.x, z: w.farmer.b.z, y: w.farmer.b.up, swim: false, act: 0 }; }
const live = (tr: Tracks, t: number): Mark[] => tr.marks.filter((m) => m.t >= 0 && t - m.t < MARK_LIFE);
const where = (tr: Tracks): [number, number, number][] => tr.marks.filter((m) => m.t >= 0).map((m) => [m.x, m.z, m.yaw]);
/** Somebody made of nothing who is now here, now there. */
const walk = (tr: Tracks, from: number, pts: readonly P2[], key = 1, act: number = Act.None): number => { let t = from; for (const p of pts) tr.step(t++, [{ key, x: p.x, z: p.z, y: 0, swim: false, act }]); return t; };
const line = (a: P2, dx: number, dz: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + dx * i, z: a.z + dz * i }));

describe('a mark', () => {
  const at = lawn(14);
  it('is the same for all ten species and for a pair of boots', () => {
    const trail = (sp: Species | -1): [number, number, number][] => {
      const s = new Stage(2), tr = new Tracks(); s.w.startHunt();
      if (sp === -1) s.place(at.x + MARK_CLEAN, at.z); else { s.place(40, 30); s.hider('a', sp, at.x, at.z, EAST); }
      for (let i = 0; i < 24; i++) { s.tick(); tr.step(s.w.tick, seen(s.w, sp < 0)); }
      const b = sp < 0 ? s.w.farmer!.b : s.w.actors.get('a')!.animal!.b;
      for (let i = 0; i < 400 && b.x < at.x + 12; i++) { s.tick(1, () => s.send(sp < 0 ? 'f' : 'a', { b: B.move | (i > 60 ? B.run : 0), m: EAST, y: EAST })); tr.step(s.w.tick, seen(s.w, sp < 0)); }
      return where(tr);
    };
    const boots = trail(-1), n = Math.floor((12 - MARK_CLEAN) / MARK_STEP) - 1; expect(boots.length).toBeGreaterThanOrEqual(n);
    for (let i = 0; i < n; i++) { expect(boots[i][0]).toBeCloseTo(at.x + MARK_CLEAN + MARK_STEP * (i + 1), 6); expect(boots[i][2]).toBeCloseTo(EAST, 6); }
    for (const sp of ALL_SPECIES) { const m = trail(sp); expect(m.length, SPECIES_KEYS[sp]).toBeGreaterThanOrEqual(n); m.slice(0, n).forEach((q, i) => q.forEach((v, k) => expect(v, `${SPECIES_KEYS[sp]}, mark ${i}`).toBeCloseTo(boots[i][k], 6))); }
  });
  it('has a place, an age and a line through it, and no arrow on the line', () => {
    const there = new Tracks(), back = new Tracks(), way = line(at, 0.1, 0.07, 80); walk(there, 1, way); walk(back, 1, [...way].reverse());
    expect(there.marks.length).toBeGreaterThan(12); for (const m of [...there.marks, ...back.marks]) { expect(Object.keys(m).sort()).toEqual(['t', 'x', 'yaw', 'z']); expect(m.yaw).toBeCloseTo(Math.atan2(0.1, 0.07), 6); }
    for (let a = 0; a < 6.28; a += 0.1) { const tr = new Tracks(); walk(tr, 1, line({ x: at.x + 6, z: at.z }, Math.sin(a) * 0.2, Math.cos(a) * 0.2, 7)); for (const m of tr.marks) { expect(m.yaw).toBeGreaterThanOrEqual(0); expect(m.yaw).toBeLessThan(Math.PI); } }
  });
  it('is left on white ground only, and by nobody who swims, flies, digs or sits on a bale', () => {
    const tr = new Tracks(); walk(tr, 1, line({ x: -6, z: 2 }, 0.2, 0, 60)); expect(tr.marks).toHaveLength(0);
    for (const o of [{ y: 0.6 }, { y: -0.24, swim: true }, { act: Act.Float }, { act: Act.Burrow }]) { const q = new Tracks(); line(at, 0.1, 0, 100).forEach((p, i) => q.step(i + 1, [{ key: 3, x: p.x, z: p.z, y: 0, swim: false, act: Act.None, ...o }])); expect(q.marks).toHaveLength(0); }
  });
  it('comes at the same places however often somebody looks', () => {
    const r = new Rng(5), way: P2[] = [at]; let h = 1.5; for (let i = 0; i < 160; i++) { h += r.range(-0.12, 0.12); const p = way[i]; way.push({ x: p.x + Math.sin(h) * 0.075, z: p.z + Math.cos(h) * 0.075 }); }
    const all = new Tracks(), half = new Tracks(), third = new Tracks(); way.forEach((p, i) => { const w = [{ key: 1, ...p, y: 0, swim: false, act: 0 }]; all.step(i + 1, w); if (i % 2 === 0) half.step(i + 1, w); if (i % 3 === 0) third.step(i + 1, w); });
    for (const q of [half, third]) { expect(Math.abs(q.marks.length - all.marks.length)).toBeLessThanOrEqual(1); q.marks.forEach((m, i) => { if (all.marks[i]) expect(dist(m.x, m.z, all.marks[i].x, all.marks[i].z)).toBeLessThan(0.05); }); }
  });
});

describe('a person and a real animal', () => {
  const at = lawn(14);
  /** The same keys, once from a person and once from a mind of its own. `turn`: the person changes where the other one only stands. */
  const both = (real: boolean, keys: (i: number) => { m: number; go: boolean; run: boolean } | null, n: number, turn: { at: number; to: Species } | null = null): string[] => {
    const s = new Stage(2, 3), tr = new Tracks(); s.w.startHunt(); s.place(40, 30); let i = 0; const k = (): ReturnType<typeof keys> => keys(i);
    if (real) s.npc(GOAT, at.x, at.z, EAST, () => { const q = k(); return q?.go ? { mx: Math.sin(q.m), mz: Math.cos(q.m), run: q.run } : {}; }); else s.hider('a', GOAT, at.x, at.z, EAST);
    const out: string[] = []; for (; i < n; i++) { const q = k(); if (!real) s.send('a', { b: q?.go ? B.move | (q.run ? B.run : 0) : 0, m: q?.m ?? 0, k: turn && i === turn.at ? turn.to : -1 }); s.tick(); tr.step(s.w.tick, seen(s.w, false)); out.push(JSON.stringify([tr.head, tr.marks])); }
    return out;
  };
  it('leave marks that are equal to the last bit on the same walk', () => {
    const r = new Rng(8), heads = Array.from({ length: 12 }, () => r.range(0.8, 2.3)), keys = (i: number): { m: number; go: boolean; run: boolean } => ({ m: heads[Math.floor(i / 30)], go: i % 90 < 70, run: i % 120 > 80 });
    const a = both(false, keys, 330), b = both(true, keys, 330); expect(JSON.parse(a[329])[1].length).toBeGreaterThan(12); expect(a).toEqual(b);
  });
  it('leave the same when the person has changed on the way and the animal has only had a rest', () => {
    // Stops after four seconds, is a chicken in the one case, and goes on. Equal to the last bit as long as both stand, and at the same places ever after: a chicken is only later.
    const keys = (i: number): { m: number; go: boolean; run: boolean } => ({ m: EAST, go: i < 80 || i >= 106, run: false }), a = both(false, keys, 300, { at: 90, to: CHICKEN }), b = both(true, keys, 300);
    expect(a.slice(0, 106)).toEqual(b.slice(0, 106)); const p = (JSON.parse(a[299])[1] as Mark[]).filter((m) => m.t >= 0), q = (JSON.parse(b[299])[1] as Mark[]).filter((m) => m.t >= 0), n = Math.min(p.length, q.length); expect(n).toBeGreaterThan(8);
    for (let i = 0; i < n; i++) for (const k of ['x', 'z', 'yaw'] as const) expect(p[i][k], `${k} of ${i}`).toBeCloseTo(q[i][k], 6);
  });
  it('and nothing in here knows what a change is', () => {
    // A long way with two changes in it, and the same with the change struck out of the record.
    const way: { p: P2; act: number }[] = []; let x = at.x; for (let i = 0; i < 260; i++) { const turn = (i >= 60 && i < 84) || (i >= 170 && i < 194); if (!turn) x += 0.07; way.push({ p: { x, z: at.z }, act: turn ? (i % 110 < 76 ? Act.Morph : Act.Emerge) : Act.None }); }
    const film = (hide: boolean): string => { const tr = new Tracks(); let out = ''; way.forEach((q, i) => { tr.step(i + 1, [{ key: 4, ...q.p, y: 0, swim: false, act: hide ? Act.None : q.act }]); out += JSON.stringify(tr.marks) + tr.version; }); return out; };
    expect(film(false)).toBe(film(true));
    // A change takes longer than it takes to melt the frost, even on a screen that gets every other picture.
    expect(SETTLED + 2).toBeLessThanOrEqual(MORPH_TICKS);
  });
});

describe('clean ground', () => {
  const at = lawn(14), mid = { x: at.x + 6, z: at.z };
  it('is a metre and a half around a change, before and after, and no longer than somebody stands there', () => {
    const s = new Stage(2), tr = new Tracks(); s.w.startHunt(); s.place(40, 30); const look = (): void => tr.step(s.w.tick, seen(s.w, false));
    // A pig has crossed the place a moment ago.
    let pig = true; const p = s.npc(PIG, mid.x, mid.z - 1, 0, () => (pig ? { mx: 0, mz: 1 } : {})); for (let i = 0; i < 30; i++) { s.tick(); look(); } pig = false; Object.assign(p.b, { x: 0, z: 2, speed: 0, vx: 0, vz: 0 }); s.tick(); look(); expect(tr.marks.some((m) => m.t >= 0 && dist(m.x, m.z, mid.x, mid.z) < 0.6)).toBe(true); expect(dist(p.b.x, p.b.z, mid.x, mid.z)).toBeGreaterThan(20);
    const a = s.hider('a', GOAT, mid.x - 4, mid.z, EAST); while (a.b.x < mid.x) { s.send('a', { b: B.move, m: EAST }); s.tick(); look(); }
    s.send('a', {}); s.tick(8); look(); s.send('a', { k: RABBIT }); for (let i = 0; i < 24; i++) { s.tick(); look(); s.send('a', {}); } expect(a.b.sp).toBe(RABBIT); const c = { x: a.b.x, z: a.b.z };
    expect(live(tr, s.w.tick).length).toBeGreaterThan(2); for (const m of live(tr, s.w.tick)) expect(dist(m.x, m.z, c.x, c.z)).toBeGreaterThan(MARK_CLEAN - 0.05);
    const t = s.w.tick; while (a.b.x < c.x + 5) { s.send('a', { b: B.move, m: EAST }); s.tick(); look(); } for (const m of live(tr, s.w.tick)) if (m.t > t) expect(dist(m.x, m.z, c.x, c.z)).toBeGreaterThan(MARK_CLEAN);
    expect(live(tr, s.w.tick).filter((m) => m.t > t).length).toBeGreaterThan(4);
    // Nobody is there any more: the next one who comes along leaves marks as everywhere. A hole that stays open for 20 s with nobody in it would be a signature.
    const u = s.w.tick; walk(tr, u + 1, line({ x: c.x, z: c.z - 3 }, 0, 0.1, 60), 250); expect(tr.marks.some((m) => m.t > u && dist(m.x, m.z, c.x, c.z) < 0.6)).toBe(true);
  });
  it('lies around whoever has been resting, and others leave nothing in it', () => {
    const tr = new Tracks(); let t = walk(tr, 1, line({ x: mid.x, z: mid.z - 3 }, 0, 0.1, 60), 9); const n = tr.marks.filter((m) => m.t >= 0).length; expect(n).toBeGreaterThan(8);
    const rest = { key: 2, x: mid.x, z: mid.z, y: 0, swim: false, act: Act.Rest }; for (let i = 0; i < SETTLED; i++) tr.step(t++, [rest]); expect(tr.marks.filter((m) => m.t >= 0)).toHaveLength(n);
    tr.step(t++, [rest]); expect(tr.marks.filter((m) => m.t >= 0).length).toBeLessThan(n - 3);
    for (const p of line({ x: mid.x - 4, z: mid.z + 0.3 }, 0.1, 0, 80)) tr.step(t++, [rest, { key: 9, ...p, y: 0, swim: false, act: 0 }]); for (const m of tr.marks) if (m.t >= 0) expect(dist(m.x, m.z, mid.x, mid.z)).toBeGreaterThanOrEqual(MARK_CLEAN - 1e-9);
    expect(tr.marks.filter((m) => m.t > 90).length).toBeGreaterThan(5);
  });
  it('does not melt under boots: somebody who stops to read a trail would put it out', () => {
    const tr = new Tracks(); const t = walk(tr, 1, line(at, 0.1, 0, 60), 7), n = tr.marks.length; walk(tr, t, line({ x: at.x + 3, z: at.z }, 0, 0, 60), 0); expect(tr.marks.filter((m) => m.t >= 0)).toHaveLength(n);
  });
  it('covers everything after fresh snow, and before the hunt', () => {
    const tr = new Tracks(); let t = walk(tr, 1, line(at, 0.1, 0, 60)); expect(live(tr, t).length).toBeGreaterThan(8); let v = tr.version; tr.cover(); expect(live(tr, t)).toHaveLength(0); expect(tr.version).toBeGreaterThan(v);
    v = tr.version; tr.cover(); expect(tr.version).toBe(v); // nothing to paint again
    t = walk(tr, t, line({ x: at.x + 6, z: at.z }, 0.1, 0, 30)); expect(live(tr, t).length).toBeGreaterThan(3); tr.clear(); expect(tr.marks).toHaveLength(0); expect(tr.head).toBe(0);
    // The clock goes back: a new yard in which number 1 is somebody else.
    walk(tr, 5000, line(at, 0.1, 0, 60)); tr.step(3, [{ key: 1, ...at, y: 0, swim: false, act: 0 }]); expect(tr.marks).toHaveLength(0);
  });
});

describe('a gap in the news', () => {
  const at = lawn(14);
  it('is a gap in the trail, even if somebody has run across the lawn meanwhile', () => {
    for (const v of [0.07, 0.15, 0.28]) { const tr = new Tracks(), way = line(at, v, 0, 120), lost = [30, 70]; way.forEach((p, i) => { if (i < lost[0] || i >= lost[1]) tr.step(i + 1, [{ key: 1, ...p, y: 0, swim: false, act: 0 }]); }); for (const m of tr.marks) expect(m.x < way[lost[0]].x || m.x > way[lost[1]].x, `${m.x}`).toBe(true); expect(tr.marks.some((m) => m.x > way[lost[1]].x)).toBe(true); }
  });
  it('is none for a hiccup, and whoever was carried off has not walked', () => {
    const tr = new Tracks(), way = line(at, 0.15, 0, 60); way.forEach((p, i) => { if (i < 30 || i > 36) tr.step(i + 1, [{ key: 1, ...p, y: 0, swim: false, act: 0 }]); }); expect(tr.marks.length).toBeGreaterThanOrEqual(Math.floor(9 / MARK_STEP) - 1);
    const q = new Tracks(); walk(q, 1, [...line(at, 0, 0, 5), ...line({ x: at.x + 9, z: at.z }, 0, 0, 5)]); expect(q.marks).toHaveLength(0);
  });
});

describe('a whole round with a hundred animals, seven people and a Farmer on the run', () => {
  const all = new Tracks(), half = new Tracks(), torn = new Tracks(), screen = new Tracks(); let w: World, worst = 0, most = 0, same = 0, of = 0, wrong = 0, took = 0, ticks = 0, tornOf = 0, tornOff = 0, scr = 0, scrOf = 0, inside = 0, stood = 0; const stops: number[] = [], puts: number[] = [], bare: Mark[] = [];
  beforeAll(() => {
    const rule = sizeRule(8), rng = new Rng(4); w = new World(getMap(2), 4, 'winter', RULES.winter); w.populate(rule.npcs); w.addActor('f', 'F', 'farmer', true); const hs = Array.from({ length: 7 }, (_, i) => w.addActor('h' + i, 'H', 'hider', true)); w.deal(rule.chores); hs.forEach((h, i) => w.spawn(h, (i % 10) as Species, undefined, new HiderMind(i + 1)));
    for (let i = 0; i < PREP_TICKS; i++) { w.step(); w.drain(); } w.startHunt(rule.huntTicks, HAPS);
    const tl = new Timeline(), gate = new Gate(), nav = getNav(w.map, navClass(PIG)), still = new Map<number, { x: number; z: number; t: number }>(), pinned = new Map<number, { x: number; z: number; t: number }>(), been: string[] = []; let path: P2[] = [], head = 0, seq = 0;
    const near = (a: Mark[], b: Mark[], r: number, dt: number): number => a.filter((m) => b.some((q) => Math.abs(q.t - m.t) <= dt && (q.x - m.x) ** 2 + (q.z - m.z) ** 2 < r * r)).length;
    for (let i = 0; i < rule.huntTicks; i++) {
      // The Farmer runs from one end to the other, which frightens everybody: more walking than any real one would cause.
      const f = w.farmer!.b; if (!path.length) { const z = rng.pick(w.map.zones); path = nav.path(f.x, f.z, z.x, z.z) ?? []; } if (path[0] && dist(f.x, f.z, path[0].x, path[0].z) < 0.7) path.shift();
      w.input('f', { t: 'i', s: ++seq, b: B.move | B.run, m: path[0] ? Math.atan2(path[0].x - f.x, path[0].z - f.z) : 0, y: 0, p: 0, v: w.tick, k: -1 }); w.step(); w.drain(); const t = w.tick, now = [...seen(w)], h = w.show.now, snow = h?.k === 'snow' && t > h.t + 7 && t < h.until - 10;
      for (const a of now) { const o = still.get(a.key); if (!o || dist(a.x, a.z, o.x, o.z) > 0.3) { if (o && a.key && t - o.t >= SETTLED) stops.push(t - o.t); still.set(a.key, { x: a.x, z: a.z, t }); }
        const p = pinned.get(a.key); if (!p || a.act === Act.Burrow || a.act === Act.Float || dist(a.x, a.z, p.x, p.z) > 1e-3) pinned.set(a.key, { x: a.x, z: a.z, t }); }
      const from = performance.now(); if (snow) all.cover(); all.step(t, now); took += performance.now() - from; ticks++;
      if (t % 2 === 0) { if (snow) half.cover(); half.step(t, now); }
      // Every half minute this line is dead for two seconds. Cells of the lawn on which somebody was seen: only there may a mark be.
      if (i % 600 < 560) { if (snow) torn.cover(); torn.step(t, now); if (i % 600 > 2) for (const a of now) been.push(`${Math.round(a.x * 2)},${Math.round(a.z * 2)}`); }
      // And this is what a browser draws: thinned out by the server, guessed in between by the client, at 50 ms a frame.
      const s = w.snapshotFor('f', false); s.animals = gate.pick(s.animals, t, f); tl.push(s, t * 50 + (t % 3) * 4); tl.advance(t * 50 + 12); const v = Math.floor(tl.view), b = tl.farmer(); if (snow) screen.cover(); if (v > 0) screen.step(v, [...tl.animals([]).map((a) => ({ key: a.id, x: a.x, z: a.z, y: a.y, swim: a.swim, act: a.act })), ...(b ? [{ key: 0, x: b.x, z: b.z, y: b.up, swim: false, act: 0 }] : [])]);
      puts.push((all.head - head + MARK_ROOM) % MARK_ROOM); head = all.head; worst = Math.max(worst, puts.slice(-MARK_LIFE).reduce((p, q) => p + q, 0));
      if (i % 40 !== 39) continue;
      const a = live(all, t), b2 = live(half, t); most = Math.max(most, a.length); of += a.length + b2.length; same += near(a, b2, 0.3, 3) + near(b2, a, 0.3, 3); for (const m of a) if (frosty(m.x, m.z) < 0.5) bare.push(m);
      const c = live(screen, t).filter((m) => m.t < v - 6); scrOf += c.length; scr += near(c, a, 0.45, 5);
      // Whoever has not moved a hair for that long, as everybody who changes, stands in a clean patch. They may have shifted 0.3 m either way before, so its middle is never more than 0.6 m from where they are now.
      for (const n of now) if (n.key && t - pinned.get(n.key)!.t > SETTLED + 2) { stood++; inside += a.filter((m) => dist(m.x, m.z, n.x, n.z) < MARK_CLEAN - 0.61).length; }
      if (i % 600 < 560) { const set = new Set(been); for (const m of live(torn, t)) { tornOf++; const x = Math.round(m.x * 2), z = Math.round(m.z * 2); let ok = false; for (let k = -1; k < 2; k++) for (let l = -1; l < 2; l++) ok ||= set.has(`${x + k},${z + l}`); if (!ok) tornOff++; } } wrong += a.filter((m) => m.yaw < 0 || m.yaw >= Math.PI).length;
    }
    console.log(`marks at once: ${most}, made within 20 s: ${worst} of ${MARK_ROOM}; ${((took / ticks) * 1000).toFixed(0)} us per tick; every other picture: ${((same / of) * 100).toFixed(1)} % the same; on a screen: ${((scr / scrOf) * 100).toFixed(1)} %; stops under 1.5 s: ${((stops.filter((n) => n < T(1.5)).length / stops.length) * 100).toFixed(0)} % of ${stops.length}`);
  }, 120_000);
  it('never fills the ring, so that no mark is gone before its time', () => { expect(most).toBeGreaterThan(300); expect(worst).toBeLessThan(MARK_ROOM / 2); });
  it('costs next to nothing', () => expect(took / ticks).toBeLessThan(1.5));
  it('looks nearly the same with every other picture, and on a screen that gets only what is new', () => { expect(same / of).toBeGreaterThan(0.93); expect(scrOf).toBeGreaterThan(5000); expect(scr / scrOf).toBeGreaterThan(0.9); });
  it('has marks on white ground only, and never where somebody has been standing', () => { expect(bare).toEqual([]); expect(stood).toBeGreaterThan(5000); expect(inside).toBe(0); expect(wrong).toBe(0); });
  it('shows no mark where nobody was seen, although the line was dead every half minute', () => { expect(tornOf).toBeGreaterThan(5000); expect(tornOff / tornOf).toBeLessThan(0.005); });
  it('is full of animals that stop for no longer than a change takes', () => { expect(stops.length).toBeGreaterThan(1000); const brief = stops.filter((n) => n < T(1.5)).length; expect(brief / stops.length).toBeGreaterThan(0.1); /* Ten and more for every change that seven people make in a round. */ expect(brief).toBeGreaterThan(150); expect(MARK_LIFE).toBe(20 * TICK_RATE); });
});
