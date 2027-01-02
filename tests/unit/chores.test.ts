// Twelve jobs, from the list to the trace they leave. All of it on keys that a player has.
import { beforeEach, describe, expect, it } from 'vitest';
import { workAt, type StepEnv } from '../../src/shared/body.ts';
import { assign, CHORE_KINDS, CHORE_WHO, HERD_SPOT, hitch, hitchAt, hitchWay, WORK, type ChoreKind, type Job } from '../../src/shared/chores.ts';
import { BELL_TICKS, FLOCK_TICKS, MORPH_TICKS, MUD_TICKS, PULL_TICKS, sizeRule, T } from '../../src/shared/constants.ts';
import { getMap, YARDS, type Spot, type SpotKind } from '../../src/shared/map.ts';
import { dist, Rng } from '../../src/shared/math.ts';
import { getNav } from '../../src/shared/nav.ts';
import { Mind } from '../../src/shared/npc.ts';
import { B } from '../../src/shared/protocol.ts';
import { Act, ALL_MASK, ALL_SPECIES, BUFFALO, CAT, CHICKEN, DOG, DUCK, GOAT, GOOSE, isWork, PIG, RABBIT, SHEEP, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import type { Animal } from '../../src/shared/world.ts';
import { pulling, Stage } from './kit.ts';

let s: Stage;
beforeEach(() => { s = new Stage(2); });
const envOf = (q: Stage, a?: Animal): StepEnv => { const e = (q.w as unknown as { env: StepEnv }).env; if (a) e.selfId = a.id; return e; };

describe('the lists', () => {
  /** Small things that two people must not be sent to. */
  const ALONE: readonly ChoreKind[] = ['egg', 'carrots', 'rope', 'post', 'dive', 'guard', 'dig'];
  const KIND: Partial<Record<ChoreKind, SpotKind[]>> = { egg: ['nest'], carrots: ['bed', 'bed', 'bed'], rope: ['rope'], post: ['post'], key: ['porch', 'latch'], dive: ['deep', 'deep', 'deep'], mud: ['wallow', 'print', 'print', 'print'], guard: ['high'], flock: ['herd', 'meet'], dig: ['dig', 'dig'], wagon: ['wagon'], bells: ['bell'] };
  it('are possible, different and fair for every number of players in their yard and the larger ones, three hundred times over', () => {
    const given = new Map<ChoreKind, number>();
    for (const yard of YARDS) for (let players = 2; players <= 8; players++) if (sizeRule(players).yard <= yard) {
      const map = getMap(yard), rng = new Rng(yard * 100 + players), each = sizeRule(players).chores, spot = (id: number): Spot | undefined => (id === HERD_SPOT.id ? HERD_SPOT : map.spots.find((q) => q.id === id));
      for (let n = 0; n < 300; n++) {
        const lists = assign(map, rng, players - 1, each), used: number[] = [], tag = `yard ${yard}, ${players} players, ${n}`; expect(lists.length).toBe(players - 1);
        for (const l of lists) {
          expect(l.length, tag).toBe(each); expect(new Set(l.map((j) => j.k)).size, tag).toBe(each);
          // No list can be worked off in one costume.
          expect(l.reduce((m, j) => m & CHORE_WHO[j.k], ALL_MASK), tag + ' ' + l.map((j) => j.k)).toBe(0);
          for (const j of l) {
            given.set(j.k, (given.get(j.k) ?? 0) + 1); expect(j.done).toBe(false); expect(j.at).toEqual(j.all); expect(j.at.map((id) => spot(id)?.kind), `${tag} ${j.k}`).toEqual(KIND[j.k]);
            if (j.k === 'guard') expect(spot(j.at[0])!.lvl).toBeLessThan(2); if (j.k === 'carrots' || j.k === 'dive') expect(new Set(j.at).size).toBe(3);
            if (ALONE.includes(j.k)) used.push(...new Set(j.at));
          }
        }
        expect(new Set(used).size, tag + ': a place given twice').toBe(used.length);
        const bells = lists.flat().filter((j) => j.k === 'bells'); expect([0, 2], tag).toContain(bells.length); if (bells.length) { expect(players).toBeGreaterThan(2); expect(bells[0].at[0]).not.toBe(bells[1].at[0]); }
      }
    }
    for (const k of CHORE_KINDS) expect(given.get(k) ?? 0, k).toBeGreaterThan(100);
  });
  it('mostly give everybody something else', () => { const rng = new Rng(3); let same = 0, all = 0; for (let n = 0; n < 200; n++) { const k = assign(getMap(1), rng, 2, 3).flat().map((j) => j.k).filter((q) => q !== 'bells'); all += k.length; same += k.length - new Set(k).size; } expect(same / all).toBeLessThan(0.1); });
  it('leave enough time for what dries and what runs away', () => {
    const metres = (cls: 'big' | 'huge', a: { x: number; z: number }, b: { x: number; z: number }, yard: 0 | 1 | 2): number => { let x = a.x, z = a.z, d = 0; for (const p of getNav(getMap(yard), cls).path(x, z, b.x, b.z)!) { d += dist(x, z, p.x, p.z); x = p.x; z = p.z; } return d; };
    for (const yard of YARDS) {
      const map = getMap(yard), rng = new Rng(8), spot = (id: number): Spot => map.spots.find((q) => q.id === id)!; let n = 0;
      while (n < 5) for (const j of assign(map, rng, 1, 3)[0]) if (j.k === 'mud') { n++; const [a, b, c, d] = j.all.map(spot); for (const [cls, sp] of [['big', PIG], ['huge', BUFFALO]] as const) { const way = Math.min(...[[b, c, d], [b, d, c], [c, b, d], [c, d, b], [d, b, c], [d, c, b]].map(([p, q, r]) => metres(cls, a, p, yard) + metres(cls, p, q, yard) + metres(cls, q, r, yard))); expect(way / SPEC[sp].walk, `yard ${yard}: ${SPECIES_KEYS[sp]}, ${way.toFixed(0)} m`).toBeLessThan((MUD_TICKS / 20) * 0.8); } }
      // Some place where sheep live is near enough to every sign to drive a flock there at a walk.
      for (const m of map.spots.filter((q) => q.kind === 'meet')) expect(Math.min(...map.zones.filter((z) => z.who & (1 << SHEEP)).map((z) => metres('big', z, m, yard))) / SPEC[SHEEP].walk, `${m.x},${m.z}`).toBeLessThan((FLOCK_TICKS / 20) * 0.8);
    }
  });
});

describe('each of the twelve, from the first key to the tick on the list', () => {
  const at = (k: SpotKind, i = 0): Spot => s.spots(k)[i];
  /** One place after the other, all at work. */
  const rounds = (a: Animal, j: Job, places: Spot[]): number[] => places.map((p) => { const n = j.at.length, was = j.done; s.stand(a, p, p.kind === 'deep' ? 0 : SPEC[a.b.sp].radius + 0.3); s.tick(3); const t = s.work(a.owner!.pid, () => j.done !== was || j.at.length !== n); expect(t, p.kind).toBeGreaterThan(0); return t; });
  const simple: [ChoreKind, SpotKind, number, Species[], string][] = [
    ['egg', 'nest', 1, [CHICKEN, DUCK, GOOSE], 'egg'], ['carrots', 'bed', 3, [RABBIT, PIG, GOAT], 'hole'], ['rope', 'rope', 1, [GOAT, RABBIT], 'rope'], ['post', 'post', 1, [BUFFALO, GOAT, PIG], 'post'],
    ['dive', 'deep', 3, [DUCK, GOOSE], 'bubbles'], ['wagon', 'wagon', 1, [BUFFALO], 'wagon'],
  ];
  for (const [k, kind, n, who, trace] of simple) it(`${k}: ${who.map((q) => SPECIES_KEYS[q]).join(', ')}`, () => {
    for (const sp of who) {
      s = new Stage(2); const places = s.spots(kind).slice(0, n), a = s.hider('a', sp, 0, 0), j = s.list('a', k, places.map((p) => p.id)); s.w.startHunt();
      const t = rounds(a, j, kind === 'wagon' ? [{ ...places[0], ...s.w.map.wagon![0] }] : places), w = WORK[kind]!;
      expect(j.done).toBe(true); expect(s.traces(trace).map((e) => e.id)).toEqual(places.map((p) => p.id)); expect(s.w.bar()).toEqual({ done: 1, total: 1 }); expect(a.b.act).toBe(Act.None);
      for (const x of t) { expect(x).toBeGreaterThanOrEqual(w.ticks + w.hitches * (PULL_TICKS - 1)); expect(x).toBeLessThan(w.ticks + w.hitches * PULL_TICKS + 8); }
      expect(s.w.actors.get('a')!.news.at(-1)).toEqual({ k, done: true }); expect(s.w.actors.get('a')!.news).toHaveLength(n);
    }
  });
  it('dig: twice at the same place, and then there is a hole for rabbits', () => {
    for (const sp of [RABBIT, DOG, PIG] as Species[]) { s = new Stage(2); const p = at('dig', 1), a = s.hider('a', sp, 0, 0), j = s.list('a', 'dig', [p.id, p.id]), holes = s.w.props.holes.length; s.w.startHunt(); rounds(a, j, [p]); expect(j).toMatchObject({ done: false, at: [p.id] }); expect(s.w.props.holes.length).toBe(holes); rounds(a, j, [p]); expect(j.done).toBe(true); expect(s.w.props.holes.length).toBe(holes + 1); expect(s.traces('heap').map((e) => e.n)).toEqual([1, 2]); }
  });
  it('key: from the porch to the gate, in the teeth, all the way on foot', () => {
    for (const sp of [DOG, CAT] as Species[]) {
      s = new Stage(1); const [porch, latch] = [s.spots('porch')[0], s.spots('latch')[0]], a = s.hider('a', sp, 0, 0), j = s.list('a', 'key', [porch.id, latch.id]); s.w.startHunt();
      // The gate does not open without it.
      s.stand(a, latch, 0.6); s.tick(3); expect(workAt(a.b, envOf(s))?.kind).not.toBe('latch');
      rounds(a, j, [porch]); expect(a.b.mouth).toBe(2); expect(j.at).toEqual([latch.id]); expect(s.w.herd().find((q) => q.id === a.id)!.mouth).toBe(2);
      expect(s.walk('a', latch, 1.1)).toBe(true); expect(a.b.mouth).toBe(2); expect(s.work('a', () => j.done)).toBeGreaterThan(0); expect(a.b.mouth).toBe(0); expect(s.traces('key')).toHaveLength(1); expect(s.traces('latch')).toHaveLength(1);
    }
  });
  it('mud: wallow, then three places before it dries', () => {
    for (const sp of [PIG, BUFFALO] as Species[]) {
      s = new Stage(1); const rng = new Rng(4); let list: Job | undefined; while (!list) list = assign(s.w.map, rng, 1, 3)[0].find((q) => q.k === 'mud');
      const places = list.all.map((id) => s.spot(id)), a = s.hider('a', sp, places[0].x, places[0].z), j = s.list('a', 'mud', list.all); s.w.startHunt(); s.tick(5); expect(j.at).toHaveLength(4);
      s.send('a', { b: B.act2 }); s.tick(); s.send('a', {}); s.tick(SPEC[sp].act2.dur + 2); expect(a.b.mud).toBeGreaterThan(0); expect(j.at).toEqual(list.all.slice(1)); expect(s.w.herd().find((q) => q.id === a.id)!.mud).toBe(true);
      for (const p of places.slice(1)) expect(s.walk('a', p, 1.3), `${p.x},${p.z}`).toBe(true); expect(j.done).toBe(true); expect(s.w.actors.get('a')!.news.map((n) => n.done)).toEqual([false, false, false, true]);
    }
  });
  it('guard: eight seconds on top of something, got up there by oneself', () => {
    for (const sp of [CAT, GOAT] as Species[]) {
      s = new Stage(2); const p = s.w.map.spots.filter((q) => q.kind === 'high' && q.lvl === 1)[0], other = s.w.map.spots.filter((q) => q.kind === 'high' && q.lvl === 1)[1], a = s.hider('a', sp, 0, 0), j = s.list('a', 'guard', [other.id]); s.w.startHunt();
      const nav = getNav(s.w.map, sp === CAT ? 'small' : 'big'); let from = { x: 0, z: 0 }; for (let i = 0; i < 24; i++) { const x = p.x + Math.sin(i * 0.26) * 1.5, z = p.z + Math.cos(i * 0.26) * 1.5; if (nav.open(x, z)) { from = { x, z }; break; } }
      s.stand(a, from, 0); a.b.yaw = Math.atan2(p.x - from.x, p.z - from.z); s.tick(2); expect(workAt(a.b, envOf(s))).toBeNull(); s.send('a', { b: B.act2 }); s.tick(); s.send('a', {}); s.tick(25); expect(a.b.y).toBeGreaterThan(0.5);
      // Any high place will do. It is the watching that counts.
      const t = s.work('a', () => j.done); expect(t).toBeGreaterThanOrEqual(T(8)); expect(t).toBeLessThan(T(8) + 6); expect(s.traces()).toHaveLength(0);
    }
  });
  it('flock: real sheep fall in behind and come along to the sign', () => {
    s = new Stage(1, 3); const meet = s.spots('meet').find((m) => m.x > 0 && m.z > 20)!, a = s.hider('a', SHEEP, 22.4, 24.6), add = (s.w as unknown as { add(...q: unknown[]): Animal }).add.bind(s.w); a.b.x = 9; a.b.z = 19.4;
    for (let i = 0; i < 4; i++) add(SHEEP, 8 + i * 1.1, 21 + (i % 2), new Mind(50 + i), null);
    const j = s.list('a', 'flock', [HERD_SPOT.id, meet.id]); s.w.startHunt(); s.tick(2); expect(s.work('a', () => j.at.length === 1)).toBeGreaterThan(0); expect(s.w.actors.get('a')!.flock).toHaveLength(4);
    expect(s.walk('a', meet, 1.5, false, FLOCK_TICKS)).toBe(true); s.tick(60, () => s.send('a', {})); expect(j.done).toBe(true);
  });
  it('flock: nobody follows a pig, and two sheep are no flock', () => {
    const a = s.hider('a', SHEEP, 0, 2), b = s.hider('b', PIG, 1, 4); s.npc(SHEEP, 2, 2); s.npc(SHEEP, -2, 2); s.w.startHunt(); s.tick(2); expect(workAt(a.b, envOf(s, a))).toBeNull(); expect(workAt(b.b, envOf(s, b))).toBeNull(); s.npc(SHEEP, 0, 4); s.tick(); expect(workAt(a.b, envOf(s, a))?.kind).toBe('herd'); expect(workAt(b.b, envOf(s, b))).toBeNull();
  });
  it('bells: two people at two ends, not three seconds apart', () => {
    const [p, q] = s.spots('bell'), a = s.hider('a', GOAT, 0, 0), b = s.hider('b', CHICKEN, 0, 0), x = s.list('a', 'bells', [p.id]), y = s.list('b', 'bells', [q.id]); s.w.startHunt(); s.stand(a, p, 0.8); s.stand(b, q, 0.8); s.tick(3);
    const both = (gap: number): void => { const w = WORK.bell!.ticks + 12; /* somebody who has lain down gets up first */ s.tick(w, () => s.send('a', { b: B.use })); s.tick(gap, () => s.send('a', {})); s.tick(w, () => { s.send('a', {}); s.send('b', { b: B.use }); }); s.tick(12, () => { s.send('a', {}); s.send('b', {}); }); };
    both(BELL_TICKS + 5); expect([x.done, y.done]).toEqual([false, false]); expect(s.traces('bell')).toHaveLength(2); s.tick(BELL_TICKS); both(4); expect([x.done, y.done]).toEqual([true, true]); expect(s.traces('bell').map((e) => e.n)).toEqual([1, 1, 2, 2]);
  });
  it('bells: both lists are done before anybody asks whether that was all', () => {
    const [p, q] = s.spots('bell'), a = s.hider('a', GOAT, 0, 0), b = s.hider('b', CHICKEN, 0, 0), x = s.list('a', 'bells', [p.id]), y = s.list('b', 'bells', [q.id]), seen: boolean[][] = []; s.w.onChore = () => seen.push([x.done, y.done]); s.w.startHunt(T(240), []); s.stand(a, p, 0.8); s.stand(b, q, 0.8); s.tick(3);
    for (let i = 0; i < 200 && !seen.length; i++) { s.send('a', { b: B.use }); s.send('b', { b: B.use }); s.tick(); }
    expect(seen).toEqual([[true, true]]); for (const n of ['a', 'b']) expect(s.w.actors.get(n)!.news).toEqual([{ k: 'bells', done: true }]);
  });
  it('bells: one alone is enough once nobody else is there to ring', () => {
    const [p, q] = s.spots('bell'), a = s.hider('a', GOAT, 0, 0), x = s.list('a', 'bells', [p.id]); s.hider('b', CHICKEN, 0, 0); s.list('b', 'bells', [q.id]); s.w.startHunt(); s.stand(a, p, 0.8); s.tick(3);
    expect(s.work('a', () => x.done, 60)).toBe(-1); s.send('a', {}); s.tick(9); s.w.forfeit('b'); expect(s.work('a', () => x.done, 60)).toBeGreaterThan(0);
  });
});

describe('hitches', () => {
  it('come where they are announced and want one direction, not always the same', () => {
    const ways = new Set<number>(); for (const w of Object.values(WORK)) for (let i = 0; i < w.hitches; i++) { expect(hitchAt(w, i)).toBeGreaterThan(0); expect(hitchAt(w, i)).toBeLessThan(w.ticks); if (i) expect(hitchAt(w, i)).toBeGreaterThan(hitchAt(w, i - 1)); }
    let left = 0, n = 0; for (const p of getMap(2).spots) { const w = WORK[p.kind]; if (w) for (const sp of ALL_SPECIES) if (w.who & (1 << sp)) for (let i = 0; i < w.hitches; i++) { const h = hitchWay(p.id, sp, i); ways.add(h); n++; if (h < 0) left++; expect(hitch(w, p.id, sp, hitchAt(w, i))).toBe(h); } } expect([...ways].sort()).toEqual([-1, 1]); expect(left / n).toBeGreaterThan(0.3); expect(left / n).toBeLessThan(0.7);
  });
  it('hold the work up until somebody pulls the right way for long enough', () => {
    const p = s.spots('rope')[0], a = s.hider('a', GOAT, 0, 0), j = s.list('a', 'rope', [p.id]), w = WORK.rope!; s.w.startHunt(); s.stand(a, p, 0.7); s.tick(3); const { x: x0, z: z0 } = a.b, hold = (pull: number): void => { const k = pulling(pull); s.send('a', { b: B.use | k.mv, m: k.m, y: k.y }); s.tick(); };
    for (let i = 0; i < hitchAt(w, 0) + 30; i++) hold(0); expect(a.b.workT).toBe(hitchAt(w, 0)); const way = hitchWay(p.id, GOAT, 0);
    for (let i = 0; i < 30; i++) hold(-way); expect(a.b.workT).toBe(hitchAt(w, 0)); for (let i = 0; i < PULL_TICKS - 1; i++) hold(way); expect(a.b.workT).toBe(hitchAt(w, 0)); hold(0); expect(a.b.pulled).toBe(0);
    for (let i = 0; i < PULL_TICKS; i++) hold(way); expect(a.b.workT).toBe(hitchAt(w, 0) + 1); expect(j.done).toBe(false); expect(a.b.act).toBe(Act.Gnaw);
    // The keys that walk are the keys that pull. Nobody walks off meanwhile.
    expect(dist(a.b.x, a.b.z, x0, z0)).toBeLessThan(0.01);
  });
});

describe('what is begun and not finished', () => {
  it('letting go costs all of it, and so does a change of costume', () => {
    const p = s.spots('nest')[0], a = s.hider('a', CHICKEN, 0, 0), j = s.list('a', 'egg', [p.id]); s.w.startHunt(); s.stand(a, p, 0.3); s.tick(3); s.tick(hitchAt(WORK.nest!, 0) - 4, () => s.toil('a')); expect(a.b.workT).toBeGreaterThan(20); s.send('a', {}); s.tick(); expect(a.b).toMatchObject({ act: Act.None, work: 0, workT: 0, pulled: 0 });
    s.tick(10); s.toil('a'); s.toil('a'); expect(a.b.workT).toBeLessThan(4); s.tick(20, () => s.toil('a')); s.send('a', { b: B.use, k: GOAT }); s.tick(); expect(a.b.act).toBe(Act.Morph); s.tick(MORPH_TICKS + 12, () => s.send('a', { b: B.use })); expect(a.b.sp).toBe(GOAT); expect(a.b.work).toBe(0); expect(j).toMatchObject({ done: false, at: [p.id] }); expect(s.traces('egg')).toHaveLength(0);
  });
  it('mud that has dried begins again from the mud hole', () => {
    const rng = new Rng(4); let l: Job | undefined; while (!l) l = assign(s.w.map, rng, 1, 3)[0].find((q) => q.k === 'mud'); const a = s.hider('a', PIG, s.spot(l.all[0]).x, s.spot(l.all[0]).z), j = s.list('a', 'mud', l.all); s.w.startHunt(); s.tick(3); s.send('a', { b: B.act2 }); s.tick(); s.send('a', {}); s.tick(40);
    s.stand(a, s.spot(l.all[1]), 0); s.tick(3); expect(j.at).toEqual(l.all.slice(2)); s.tick(MUD_TICKS, () => s.send('a', {})); expect(a.b.mud).toBe(0); expect(j.at).toEqual(l.all); expect(j.done).toBe(false);
  });
  it('mud from before the list counts for nothing, and becoming something else washes it off', () => {
    const rng = new Rng(4); let l: Job | undefined; while (!l) l = assign(s.w.map, rng, 1, 3)[0].find((q) => q.k === 'mud'); const a = s.hider('a', PIG, s.spot(l.all[1]).x, s.spot(l.all[1]).z), j = s.list('a', 'mud', l.all); s.w.startHunt(); a.b.mud = 300; s.tick(10); expect(j.at).toEqual(l.all);
    s.stand(a, s.spot(l.all[0]), 0); s.send('a', { b: B.act2 }); s.tick(); s.send('a', {}); s.tick(45); expect(j.at).toHaveLength(3); s.send('a', { k: GOAT }); s.tick(MORPH_TICKS + 3); expect(j.at).toEqual(l.all);
  });
  it('a key that is dropped hangs on its hook again', () => {
    s = new Stage(1); const a = s.hider('a', DOG, 0, 0), p = s.spots('porch')[0], q = s.spots('latch')[0], j = s.list('a', 'key', [p.id, q.id]); s.w.startHunt(); s.stand(a, p, 0.5); s.tick(3); expect(s.work('a', () => j.at.length === 1)).toBeGreaterThan(0); s.tick(T(70)); expect(a.b.mouth).toBe(2);
    s.send('a', { k: PIG }); s.tick(MORPH_TICKS + 3); expect(a.b.mouth).toBe(0); expect(j.at).toEqual([p.id, q.id]); expect(s.w.meFor('a', 'hider').jobs[0]).toMatchObject({ at: [p.id], left: 2, of: 2 });
  });
  it('a dog without the job finds a stick there, and a stick does not open the gate', () => {
    s = new Stage(1); const a = s.hider('a', DOG, 0, 0), p = s.spots('porch')[0], q = s.spots('latch')[0], j = s.list('a', 'rope', [s.spots('rope')[0].id]); s.w.startHunt(); s.stand(a, p, 0.5); s.tick(3); expect(s.work('a', () => a.b.mouth > 0)).toBeGreaterThan(0); expect(a.b.mouth).toBe(1); expect(s.traces('key')).toHaveLength(0);
    s.stand(a, q, 0.6); s.tick(3); expect(s.work('a', () => a.b.mouth === 0, 90)).toBeGreaterThan(0); expect(s.traces('latch')).toHaveLength(0); expect(j.done).toBe(false);
  });
  // Regression: every other sheep left as soon as a bell rang, and the job was luck.
  it('a flock on the move lets the bell ring, and still comes for what the Farmer throws', () => {
    const w = s.w as unknown as { stir(what: string, x: number, z: number, r: number): void; gather(a: Animal, t: number): boolean }, a = s.hider('a', SHEEP, 0, 2), pals = Array.from({ length: 4 }, (_, i) => s.npc(SHEEP, -2 + i * 1.3, 4)), led = (): number => pals.filter((o) => (o.mind as unknown as { q: { k: string }[] }).q.some((t) => t.k === 'follow')).length;
    pals.forEach((o, i) => { o.mind = new Mind(i + 1); }); s.w.startHunt(); s.tick(2); expect(w.gather(a, s.w.tick)).toBe(true);
    for (let i = 0; i < 10; i++) { w.stir('bell', 3, 4, 16); s.tick(5); } s.tick(T(3)); expect(led()).toBe(4);
    for (let i = 0; i < 10; i++) { w.stir('grain', 0, 6, 9); s.tick(5); } s.tick(T(2)); expect(led()).toBeLessThan(4);
  });
  it('a flock that was left standing has to be called again', () => {
    const meet = s.spots('meet')[0], a = s.hider('a', SHEEP, 0, 2), j = s.list('a', 'flock', [HERD_SPOT.id, meet.id]); for (let i = 0; i < 4; i++) s.npc(SHEEP, -2 + i * 1.3, 4); s.w.startHunt(); s.tick(2); expect(s.work('a', () => j.at.length === 1)).toBeGreaterThan(0);
    // There without them: nothing.
    s.stand(a, meet, 0); s.tick(20, () => s.send('a', {})); expect(j.done).toBe(false); s.tick(FLOCK_TICKS, () => s.send('a', {})); expect(j.at).toEqual([HERD_SPOT.id, meet.id]);
  });
});

describe('who can do what, when', () => {
  it('only the right species, only on the ground or only from above, only in the hunt', () => {
    for (const p of s.w.map.spots) { const w = WORK[p.kind]; if (!w || p.kind === 'wagon' || p.kind === 'high') continue; for (const sp of ALL_SPECIES) { const a = s.w.actors.get('x')?.animal ?? s.hider('x', sp, p.x, p.z); a.b.sp = sp; Object.assign(a.b, { x: p.x, z: p.z, y: 0, mouth: p.kind === 'latch' ? 1 : 0 }); s.w.hunting = true; envOf(s).work = true; const at = workAt(a.b, envOf(s)); if (w.who & (1 << sp)) expect(at?.id, `${SPECIES_KEYS[sp]} ${p.kind}`).toBe(p.id); else if (at) expect(WORK[at.kind]!.who & (1 << sp)).toBeTruthy(); a.b.y = 1; expect(workAt(a.b, envOf(s))?.kind ?? 'high').toBe('high'); } }
    envOf(s).work = false; expect(workAt(s.w.actors.get('x')!.animal!.b, envOf(s))).toBeNull();
  });
  it('a walking animal stops first, and somebody lying down gets up for it', () => {
    const p = s.spots('nest')[0], a = s.hider('a', CHICKEN, p.x - 2, p.z), j = s.list('a', 'egg', [p.id]); s.w.startHunt(); s.tick(20, () => s.send('a', { b: B.move, m: Math.PI / 2 })); expect(a.b.speed).toBeGreaterThan(1); let at = -1; for (let i = 0; i < 40 && at < 0; i++) { s.send('a', { b: B.move | (dist(a.b.x, a.b.z, p.x, p.z) < 0.5 ? B.use : 0), m: Math.PI / 2 }); s.tick(); if (isWork(a.b.act)) at = a.b.speed; } expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThan(0.3);
    s.send('a', {}); s.tick(8); s.stand(a, p, 0.3); s.tick(T(8) + 4, () => s.send('a', {})); expect(a.b.act).toBe(Act.Rest); expect(s.work('a', () => j.done)).toBeGreaterThan(0);
  });
  it('nothing works in the darkroom, and a job done there would not count', () => { const p = s.spots('nest')[0], a = s.hider('a', CHICKEN, 0, 0), j = s.list('a', 'egg', [p.id]); s.stand(a, p, 0.3); s.tick(3); expect(s.work('a', () => j.done, 200)).toBe(-1); expect(s.traces()).toHaveLength(0); });
  it('somebody else may do it, but it only comes off the list of whoever did', () => { const p = s.spots('nest')[0], a = s.hider('a', CHICKEN, 0, 0), b = s.hider('b', CHICKEN, 5, 5), x = s.list('a', 'egg', [p.id]), y = s.list('b', 'egg', [s.spots('nest')[1].id]); s.w.startHunt(); s.stand(b, p, 0.3); s.tick(3); expect(s.work('b', () => s.traces('egg').length > 0)).toBeGreaterThan(0); expect([x.done, y.done]).toEqual([false, false]); expect(a.caughtAt).toBe(-1); });
});

describe('the bar', () => {
  it('is full at three quarters, and what somebody took home does not count', () => {
    for (const p of ['a', 'b', 'c', 'd']) { s.hider(p, GOAT, 0, 2); s.w.actors.get(p)!.jobs = [0, 1, 2].map(() => ({ k: 'egg', at: [1], all: [1], done: false })); }
    const all = (p: string): Job[] => s.w.actors.get(p)!.jobs; s.w.share = 0.75; expect(s.w.bar()).toEqual({ done: 0, total: 9 }); all('a')[0].done = all('b')[0].done = true; expect(s.w.bar()).toEqual({ done: 2, total: 9 });
    // Of b's three only the finished one still counts: 10 jobs, 8 of them are enough.
    s.w.forfeit('b'); expect(s.w.bar()).toEqual({ done: 2, total: 8 }); for (const p of ['a', 'c', 'd']) for (const j of all(p)) j.done = true; expect(s.w.bar()).toEqual({ done: 8, total: 8 });
  });
  it('asks for at least one job whenever there is a list', () => { s.hider('a', GOAT, 0, 2); s.list('a', 'egg', [1]); expect(s.w.bar()).toEqual({ done: 0, total: 1 }); s.w.forfeit('a'); expect(s.w.bar().total === 0).toBe(true); });
});
