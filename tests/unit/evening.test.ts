import { describe, expect, it } from 'vitest';
import { BOW_TICKS, GROUP_EVERY, PREP_TICKS, sizeRule, T } from '../../src/shared/constants.ts';
import { B, type ServerMsg } from '../../src/shared/protocol.ts';
import { CHICKEN, GOAT, PIG, RABBIT } from '../../src/shared/species.ts';
import { NAMES, settle, Stage, Table } from './kit.ts';

const end = (t: Table): void => { const w = t.r.world; for (const a of [...w.actors.values()]) if (t.r.phase === 'hunt' && a.role === 'hider' && a.caughtAt < 0) t.nab(a.pid); t.run(3); expect(t.r.phase).toBe('results'); };
const again = (t: Table): void => { t.run(T(8) + 2); };

describe('the board by the gate', () => {
  it('only the host writes on it, only between rounds, and only what makes sense', () => {
    const t = new Table(NAMES.slice(0, 3), 1, { npcs: 12 }), [a, b] = t.gs;
    t.r.handle(b.p, { t: 'board', b: { voice: false } }); expect(t.r.board.voice).toBe(true);
    t.r.handle(a.p, { t: 'board', b: { voice: false, calling: false, fill: 5 as never, cards: 'no' as never } }); expect(t.r.board).toMatchObject({ voice: false, calling: false, fill: 0, cards: true });
    expect(b.now('players').board).toMatchObject({ voice: false, calling: false });
    t.r.handle(a.p, { t: 'board', b: null as never }); t.r.handle(a.p, { t: 'board' } as never);
    t.hunt(); t.r.handle(a.p, { t: 'board', b: { voice: true } }); expect(t.r.board.voice).toBe(false);
  });
  it('without cards nobody has one, without events nothing happens', () => {
    const t = new Table(NAMES.slice(0, 2), 2, { npcs: 12 }); t.r.handle(t.gs[0].p, { t: 'board', b: { cards: false, events: false } }); t.hunt();
    for (const g of t.gs) { expect(g.now('me').card).toBeNull(); expect(g.now('me').hand).toBeNull(); }
    t.run(T(70)); expect(t.gs.some((g) => g.get('ev').some((m) => m.list.some((e) => e.e === 'hap')))).toBe(false);
  });
  it('the first round of a table has only what explains itself', () => {
    const t = new Table(NAMES.slice(0, 2), 3, { npcs: 30 }), { f } = t.hunt(); t.run(T(200));
    const kinds = f.get('ev').flatMap((m) => m.list.flatMap((e) => (e.e === 'hap' ? [e.h.k] : []))); expect(kinds.length).toBeGreaterThan(2); for (const k of kinds) expect(['burnt', 'heap', 'sprinkler', 'ufo', 'gust']).toContain(k);
  });
  it('bots take the empty chairs, hide, and get up for people', () => {
    const t = new Table(['Alpha', 'Bravo'], 4, { npcs: 12 }); t.r.handle(t.gs[0].p, { t: 'board', b: { fill: 4 } });
    const { f } = t.hunt(); expect(t.r.players).toHaveLength(4); expect(f).toBeDefined(); expect([...t.r.world.actors.values()].filter((a) => a.bot).every((a) => a.role === 'hider')).toBe(true); expect(t.gs[0].now('phase').hiders).toBe(3);
    end(t); t.sit('Charlie'); again(t); t.hunt(); expect(t.r.players.filter((p) => p.bot)).toHaveLength(1); expect(t.r.players).toHaveLength(4);
    end(t); t.r.toLobby(); expect(t.r.players.some((p) => p.bot)).toBe(false);
  });
  it('somebody alone with bots can play, and farms only every other time', () => {
    const t = new Table(['Alpha'], 5, { npcs: 12 }), g = t.gs[0]; expect(t.r.start()).toBe(false); t.r.handle(g.p, { t: 'board', b: { fill: 4 } });
    const roles: string[] = [];
    for (let i = 0; i < 4; i++) { expect(t.r.start()).toBe(true); t.r.handle(g.p, { t: 'loaded' }); t.run(PREP_TICKS + 4); expect(t.r.phase).toBe('hunt'); roles.push(t.r.role(g.p)); end(t); again(t); }
    for (let i = 1; i < 4; i++) expect(roles[i]).not.toBe(roles[i - 1]);
  });
});

describe('two cards, one pocket', () => {
  it('both are offered to their owner alone, one is kept, and after the start it is too late', () => {
    const t = new Table(NAMES.slice(0, 3), 6, { npcs: 12 }); t.r.start(); for (const g of t.gs) t.r.handle(g.p, { t: 'loaded' }); t.run(5);
    for (const g of t.gs) { const m = g.now('me'); expect(m.hand).toHaveLength(2); expect(m.hand![0]).not.toBe(m.hand![1]); expect(m.card).toBe(m.hand![0]); t.r.handle(g.p, { t: 'keep', i: 1 }); t.r.handle(g.p, { t: 'keep', i: 7 }); }
    t.run(3); const kept = t.gs.map((g) => g.now('me')); for (const m of kept) expect(m.card).toBe(m.hand![1]);
    for (const g of t.gs) t.r.handle(g.p, { t: 'pick', sp: GOAT }); t.run(PREP_TICKS); expect(t.r.phase).toBe('hunt');
    t.gs.forEach((g, i) => { t.r.handle(g.p, { t: 'keep', i: 0 }); t.run(2); expect(g.now('me').hand).toBeNull(); expect(g.now('me').card).toBe(kept[i].card); });
  });
  it('the ribbon goes to the one in front of the nose, everybody sees it, and a change of costume drops it', () => {
    const s = new Stage(1, 7); s.w.startHunt(T(240), []); const a = s.hider('a', GOAT, 6, 9), f = s.w.actors.get('f')!; f.card = 'bow'; s.place(6, 4); s.tick(2, () => s.send('f', { y: 0, p: -0.1 }));
    expect(s.w.useCard('f')).toBe(true); s.tick(); expect(s.log.find((e) => e.e === 'bow')).toMatchObject({ id: a.id }); expect(f.cardUsed).toBe(true); expect(s.w.useCard('f')).toBe(false);
    s.send('a', { k: PIG }); s.tick(30); const off = s.log.filter((e) => e.e === 'bow').at(-1)!; expect(off).toMatchObject({ id: 0, until: 0 }); expect(Math.hypot((off as { x: number }).x - a.b.x, (off as { z: number }).z - a.b.z)).toBeLessThan(0.5);
  });
  it('the ribbon comes off by itself after a minute, and is not used up on nobody', () => {
    const s = new Stage(1, 8); s.w.startHunt(T(240), []); const f = s.w.actors.get('f')!; f.card = 'bow'; s.place(6, 4); s.tick(2, () => s.send('f', { y: 0, p: -0.1 }));
    expect(s.w.useCard('f')).toBe(false); expect(f.cardUsed).toBe(false); expect(f.notes).toContain('noBow');
    s.hider('a', GOAT, 6, 9); s.tick(2); expect(s.w.useCard('f')).toBe(true); s.tick(BOW_TICKS + 2); expect(s.w.bow).toBeNull(); expect(s.log.filter((e) => e.e === 'bow').at(-1)).toMatchObject({ id: 0, x: 0, z: 0 });
  });
  it('an entourage of strangers is better than none, and it stays for a while', () => {
    const s = new Stage(1, 9), p = s.w; p.startHunt(T(240), []); const a = s.hider('a', CHICKEN, 6, 6); p.actors.get('a')!.card = 'entourage'; const led: number[] = [];
    for (let i = 0; i < 3; i++) { const n = s.npc(RABBIT, 8 + i, 6); (n.mind as unknown as { tail: (id: number, t: number) => void }).tail = (id, t) => { expect(id).toBe(a.id); led.push(t); }; }
    expect(p.useCard('a')).toBe(true); expect(led.length).toBeGreaterThanOrEqual(1); for (const t of led) expect(t).toBeGreaterThanOrEqual(T(10));
  });
});

describe('group portrait', () => {
  const line = (s: Stage, n: number): void => { for (let i = 0; i < n; i++) s.npc(GOAT, 3.5 + i * 1.6, 10); };
  const click = (s: Stage): void => { s.tick(3, () => s.send('f', { y: 0, p: -0.12, b: B.aim })); s.send('f', { y: 0, p: -0.12, b: B.aim | B.call }); s.tick(2); };
  it('tells the Farmer how many are people, and nobody which', () => {
    const s = new Stage(1, 10); s.w.startHunt(T(240), []); s.w.farmer!.film = 4; line(s, 3); const a = s.hider('a', GOAT, 5, 11.5); s.place(5, 4); click(s);
    expect(s.w.groupShots).toHaveLength(1); const g = s.w.groupShots[0]; expect(g).toMatchObject({ of: 4, n: 1 }); expect(g.photo.labels).toEqual([]); expect(s.w.farmer!.film).toBe(3); expect(s.w.farmer!.groupAt).toBeGreaterThan(s.w.tick + GROUP_EVERY - 10);
    expect(JSON.stringify(s.log.filter((e) => e.e === 'group'))).not.toContain(String(a.id)); click(s); expect(s.w.groupShots).toHaveLength(1);
  });
  it('needs four sitters and a spare frame', () => {
    const s = new Stage(1, 11), f = s.w.actors.get('f')!; s.w.startHunt(T(240), []); s.w.farmer!.film = 4; line(s, 2); s.place(5, 4); click(s); expect(f.notes).toContain('fewSitters'); expect(s.w.farmer!.film).toBe(4);
    line(s, 4); s.w.farmer!.film = 1; s.tick(T(1.5)); click(s); expect(f.notes).toContain('lastFrame'); expect(s.w.groupShots).toHaveLength(0);
  });
});

describe('once around the farm', () => {
  it('everybody farms once, points add up, and the last round hands out the prizes', () => {
    const t = new Table(NAMES.slice(0, 3), 12, { npcs: 12 }), farmers: string[] = [], sums = new Map<string, number>();
    for (let i = 1; i <= 3; i++) {
      const { f } = t.hunt(); farmers.push(f.id); expect(f.now('phase').match).toEqual({ n: i, of: 3 }); t.run(T(12)); end(t);
      const r = f.now('result'); expect(r.final).toBe(i === 3); for (const q of r.scores) { sums.set(q.id, (sums.get(q.id) ?? 0) + q.add); expect(q.total).toBe(sums.get(q.id)); }
      const farmer = r.scores.find((q) => q.id === f.id)!; expect(farmer.add).toBeGreaterThan(0); expect(r.prizes.length).toBeLessThanOrEqual(3); expect(new Set(r.prizes.map((p) => p.name)).size).toBe(r.prizes.length); again(t);
    }
    expect(new Set(farmers).size).toBe(3); const { f } = t.hunt(); expect(f.now('phase').match).toEqual({ n: 1, of: 3 }); end(t); for (const q of f.now('result').scores) expect(q.total).toBe(q.add);
  });
  it('a round that is called off is played again, and nobody loses points', () => {
    const t = new Table(NAMES.slice(0, 4), 21, { npcs: 12 }), first = t.hunt(); t.run(T(8)); end(t); const had = new Map(first.f.now('result').scores.map((q) => [q.id, q.total])); again(t);
    const second = t.hunt(); expect(second.f.now('phase').match).toEqual({ n: 2, of: 4 }); t.r.leave(second.f.p); t.run(3); expect(t.r.phase).toBe('lobby'); expect(t.gs[0].now('phase').match).toBeNull(); t.gs = t.gs.filter((g) => g !== second.f);
    const third = t.hunt(); expect(third.f.now('phase').match).toEqual({ n: 2, of: 3 }); expect(third.f.id).not.toBe(first.f.id); end(t); const r = third.f.now('result'); expect(r.final).toBe(false); for (const q of r.scores) expect(q.total).toBe(had.get(q.id)! + q.add);
  });
  it('is over when everybody at the table has farmed, newcomers and the last two included', () => {
    const t = new Table(NAMES.slice(0, 3), 22, { npcs: 12 }), who = new Set<string>(); who.add(t.hunt().f.id); const late = t.sit('Delta'); end(t); expect(late.now('result').final).toBe(false); again(t);
    for (let n = 2; n <= 4; n++) { const { f } = t.hunt(); expect(f.now('phase').match).toEqual({ n, of: 4 }); expect(who.has(f.id)).toBe(false); who.add(f.id); end(t); expect(f.now('result').final).toBe(n === 4); again(t); }
    expect(who.size).toBe(4); const one = t.hunt(); expect(one.f.now('phase').match).toEqual({ n: 1, of: 4 }); end(t); again(t);
    // Two go home. The others are not made to start a duel: they finish what they have begun.
    const out = t.gs.filter((g) => g !== one.f).slice(0, 2); for (const g of out) t.r.leave(g.p); t.gs = t.gs.filter((g) => !out.includes(g));
    const two = t.hunt(); expect(two.f.id).not.toBe(one.f.id); expect(two.f.now('phase').match).toEqual({ n: 2, of: 2 }); end(t); const r = two.f.now('result'); expect(r.final).toBe(true); expect(r.duel).toBeNull(); expect(r.scores).toHaveLength(2);
    for (const p of r.prizes) expect(t.gs.map((g) => g.p.name)).toContain(p.name); again(t); t.hunt(); expect(t.gs[0].now('phase').match).toBeNull(); end(t); expect(t.gs[0].now('result').duel).not.toBeNull();
  });
  it('a dropped line at the wrong moment costs nobody the turn or the points', () => {
    // On the way back when the last round that was planned ends: the walk goes on instead of starting anew.
    const t = new Table(NAMES.slice(0, 3), 24, { npcs: 12 }), done = new Set([t.hunt().f.id]); end(t); again(t); done.add(t.hunt().f.id); const c = t.gs.find((g) => !done.has(g.id))!; t.r.detach(c.p, c); t.run(20); end(t); t.run(20); t.r.resume(c.token, c); t.run(3); const had = new Map(c.now('result').scores.map((q) => [q.id, q.total])); again(t);
    const n = t.hunt(); expect(n.f).toBe(c); expect(c.now('phase').match).toEqual({ n: 3, of: 3 }); end(t); expect(c.now('result').final).toBe(true); for (const q of c.now('result').scores) expect(q.total).toBe((had.get(q.id) ?? 0) + q.add); again(t); expect(t.hunt().f.now('phase').match).toEqual({ n: 1, of: 3 });
    // Away while the host presses on: back to the lobby, but with the points.
    for (const fill of [0, 4] as const) {
      const u = new Table(NAMES.slice(0, 3), 25, { npcs: 12 }); u.r.handle(u.gs[0].p, { t: 'board', b: { fill } }); const one = u.hunt(); end(u); const was = new Map(one.f.now('result').scores.map((q) => [q.id, q.total])); again(u);
      const host = u.gs.find((g) => g.p === u.r.host)!, out = u.gs.find((g) => g !== host && g !== one.f)!; u.r.leave(out.p); u.gs = u.gs.filter((g) => g !== out); const other = u.gs.find((g) => g !== host)!;
      u.r.detach(other.p, other); u.run(5); u.r.handle(host.p, { t: 'rematch' }); u.run(20); u.r.resume(other.token, other); u.run(3); if (u.r.phase === 'lobby') u.hunt(); else { u.r.handle(host.p, { t: 'loaded' }); u.run(PREP_TICKS + 40); } expect(u.r.phase, String(fill)).toBe('hunt'); end(u);
      const r = host.now('result'); expect(r.duel).toBeNull(); const mine = r.scores.find((q) => q.id === host.id)!; expect(mine.total, String(fill)).toBe(was.get(host.id)! + mine.add);
    }
  });
  it('a first round that is called off is still the first round', () => {
    const t = new Table(NAMES.slice(0, 4), 26, { npcs: 12 }), { f } = t.hunt(); t.r.leave(f.p); t.gs = t.gs.filter((g) => g !== f); t.run(2); t.hunt(); expect((t.r.world.show as unknown as { kinds: unknown[] }).kinds).toHaveLength(5); expect(t.gs[0].now('phase').match).toEqual({ n: 1, of: 3 });
  });
  it('bots keep their names and points when a round is called off', () => {
    const t = new Table(NAMES.slice(0, 3), 27, { npcs: 12 }); t.r.handle(t.gs[0].p, { t: 'board', b: { fill: 6 } }); const one = t.hunt(); t.run(T(40)); end(t); const was = new Map(one.f.now('result').scores.map((q) => [q.name, q])); again(t);
    const two = t.hunt(); t.r.leave(two.f.p); t.gs = t.gs.filter((g) => g !== two.f); t.run(3); expect(t.r.players.some((p) => p.bot)).toBe(false); const three = t.hunt(); end(t); const bots = three.f.now('result').scores.filter((q) => q.bot); expect(bots).toHaveLength(4);
    expect(bots.filter((q) => was.has(q.name))).toHaveLength(3); for (const q of bots) expect(q.total).toBe((was.get(q.name)?.total ?? 0) + q.add); expect(new Set(t.r.players.map((p) => p.n)).size).toBe(t.r.players.length);
  });
  it('whoever joins while bots are hiding gets in line with the people, not behind the bots', () => {
    const t = new Table(['Alpha'], 23, { npcs: 12 }), g = t.gs[0]; t.r.handle(g.p, { t: 'board', b: { fill: 4 } });
    for (let i = 0; i < 4; i++) { expect(t.r.start()).toBe(true); t.r.handle(g.p, { t: 'loaded' }); t.run(PREP_TICKS + 4); end(t); again(t); }
    expect(g.p.farmed).toBe(2); expect(t.r.players.some((p) => p.bot && p.farmed < 2)).toBe(true); expect(t.sit('Bravo').p.farmed).toBe(2);
  });
  it('the lobby ends it, and the host can do without', () => {
    const t = new Table(NAMES.slice(0, 3), 13, { npcs: 12 }); t.hunt(); end(t); t.r.toLobby(); t.hunt(); expect(t.gs[0].now('phase').match).toEqual({ n: 1, of: 3 }); end(t); t.r.toLobby();
    t.r.handle(t.gs[0].p, { t: 'board', b: { match: false } }); t.hunt(); expect(t.gs[0].now('phase').match).toBeNull(); end(t); expect(t.gs[0].now('result').final).toBe(false);
  });
});

describe('the strip', () => {
  it('shows at most six pictures in order, names those who were in them, and comes only with the result', () => {
    const t = new Table(NAMES.slice(0, 4), 14, { npcs: 40 }), { f, hs } = t.hunt(), traps = t.r.world.map.traps;
    // Two of them walk into the boxes on the posts, whenever one goes off.
    t.run(T(100), () => traps.forEach((p, i) => settle(t.actor(hs[i]).animal!, { x: p.x + Math.sin(p.yaw) * 4, z: p.z + Math.cos(p.yaw) * 4 }, 0))); expect(JSON.stringify(f.msgs)).not.toContain('"strip"');
    expect(f.get('trap').length).toBeGreaterThan(6); for (const m of f.get('trap')) expect(m.photo?.labels ?? []).toEqual([]);
    end(t); const r = f.now('result'); expect(r.strip).toHaveLength(6); expect(new Set(r.strip.flatMap((p) => p.labels.map((l) => l.name)))).toEqual(new Set([hs[0].p.name, hs[1].p.name])); for (let i = 1; i < r.strip.length; i++) expect(r.strip[i].tick).toBeGreaterThanOrEqual(r.strip[i - 1].tick);
    for (const p of r.strip) for (const l of p.labels) expect(p.animals.some((a) => a.id === l.id)).toBe(true); expect(JSON.stringify(r).length).toBeLessThan(60_000);
  });
});

describe('nothing new says who is a person', () => {
  it('pranks, cards and lists reach only their owner', () => {
    const t = new Table(NAMES.slice(0, 4), 15, { npcs: 40 }), { f, hs } = t.hunt(), w = t.r.world; const who = t.actor(hs[0]);
    w.share = 1; for (const h of hs) for (const j of t.actor(h).jobs) j.done = h === hs[0]; (w as unknown as { earn(a: unknown): void }).earn(who); t.run(5);
    expect(hs[0].now('me').prank).not.toBeNull(); for (const g of [f, hs[1], hs[2]]) expect(g.now('me').prank ?? null).toBeNull(); expect(f.now('me').jobs).toEqual([]);
  });
  it('the Farmer never gets a name or a seat together with an animal before the end', () => {
    const t = new Table(NAMES.slice(0, 4), 16, { npcs: 50 }), { f, hs } = t.hunt(), from = f.msgs.length; t.run(T(120)); expect(t.r.phase).toBe('hunt');
    const said = f.msgs.slice(from).filter((m: ServerMsg) => m.t !== 'players' && m.t !== 'phase'); expect(said.length).toBeGreaterThan(5);
    for (const m of said) { const s = JSON.stringify(m); for (const h of hs) { expect(s).not.toContain(`"${h.id}"`); expect(s).not.toContain(h.p.name); } expect(s).not.toContain('owner'); }
  });
  it('a picture of a yard full of bots looks the same as one of a yard full of people', () => {
    const keys = (n: string[]): string => { const t = new Table(n, 17, { npcs: 30 }); if (n.length < 4) t.r.handle(t.gs[0].p, { t: 'board', b: { fill: 4 } }); const { f } = t.hunt(); t.run(T(60)); return [...new Set(f.msgs.flatMap((m) => (m.t === 'ev' ? m.list.map((e) => `${e.e}:${Object.keys(e).sort().join()}`) : [])))].filter((k) => /hap|upshot|trace|bow|group/.test(k)).sort().join('|'); };
    for (const k of keys(['Alpha', 'Bravo']).split('|')) expect(k).not.toMatch(/bot|pid|name/);
  });
});
void sizeRule;
