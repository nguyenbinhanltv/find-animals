// Every place on the farm can be got to by everybody who has business there, in every yard.
import { describe, expect, it } from 'vitest';
import { WORK } from '../../src/shared/chores.ts';
import { cartPose, fits, NO_SOLIDS, perchAhead, resolveMove } from '../../src/shared/collide.ts';
import { CART_EVERY, CART_FIRST, CART_SPILLS, CART_TRAVEL, LOBBY_NPCS, sizeRule } from '../../src/shared/constants.ts';
import { BOUNDS, CART, cartPoint, getMap, inWater, LOBBY_SPAWN, onBridge, WAGON, YARDS, type FarmMap, type FoodKind, type Kind, type SpotKind } from '../../src/shared/map.ts';
import { dist, lerp, yawTo } from '../../src/shared/math.ts';
import { getNav, NAV_CLASSES, navClass } from '../../src/shared/nav.ts';
import { Props } from '../../src/shared/props.ts';
import { ALL_SPECIES, bit, BUFFALO, CAT, FARMER, HOP_REACH, PIG, RABBIT, SHEEP, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';

interface P { x: number; z: number }
/** Points in and around a circle, the middle included. */
const disc = (c: P, r0: number, r1: number): P[] => { const out: P[] = r0 ? [] : [{ x: c.x, z: c.z }]; for (let d = Math.max(r0, 0.15); d <= r1 + 1e-9; d += 0.15) for (let i = 0; i < 24; i++) out.push({ x: c.x + Math.sin((i * Math.PI) / 12) * d, z: c.z + Math.cos((i * Math.PI) / 12) * d }); return out; };
const gets = (map: FarmMap, sp: Species, c: P, r1: number, r0 = 0): boolean => { const nav = getNav(map, navClass(sp)); return disc(c, r0, r1).some((p) => nav.open(p.x, p.z)); };
const who = (mask: number): Species[] => ALL_SPECIES.filter((s) => mask & (1 << s));
/** What stands where something is done or eaten, and how far from the spot. The rest happens on the ground, in the pond or on top of things. */
const THING: Partial<Record<SpotKind, readonly [Kind, number]>> = { nest: ['nest', 0.1], bed: ['carrotBed', 0.1], rope: ['sideGate', 1.4], post: ['loosePost', 0.1], latch: ['gate', 3], meet: ['meetSign', 0.1], porch: ['shed', 1.6], bell: ['bellPost', 0.1], trap: ['trapcam', 0.1] };
const DISH: Partial<Record<FoodKind, Kind>> = { trough: 'trough', tray: 'coopTray', bed: 'carrotBed', bowl: 'bowl' };
/** Water this small is a bucket. */
const BUCKET = 1.1;
/** Places that are not work but still have to be walked to. */
const WALKS: Partial<Record<SpotKind, number>> = { wallow: bit(PIG, BUFFALO), print: bit(PIG, BUFFALO), meet: bit(SHEEP) };

describe.each(YARDS)('yard %i', (yard) => {
  const map = getMap(yard), props = new Props(map);
  it('feeds everybody at every place that says so', () => {
    for (const f of map.food) for (const sp of who(f.mask)) expect(gets(map, sp, f, f.r), `${SPECIES_KEYS[sp]} at ${f.kind} ${f.x},${f.z}`).toBe(true);
    // Twice as much as one needs, because nobody may eat twice in a row at one place.
    for (const sp of ALL_SPECIES) expect(map.food.filter((f) => f.mask & (1 << sp)).length, SPECIES_KEYS[sp]).toBeGreaterThanOrEqual(4);
  });
  it('lets everybody who can do a job stand where it is done', () => {
    for (const s of map.spots) {
      if (s.kind === 'high') continue;
      const at = s.kind === 'wagon' ? props.wagon(0)! : s, mask = WORK[s.kind]?.who ?? WALKS[s.kind]; expect(mask, s.kind).toBeDefined();
      for (const sp of who(mask!)) expect(gets(map, sp, at, s.r - 0.05), `${SPECIES_KEYS[sp]} at ${s.kind} ${at.x},${at.z}`).toBe(true);
    }
  });
  it('sends nobody to a place where nothing stands', () => {
    const near = (kind: Kind, p: P, r: number): boolean => map.objects.some((o) => o.kind === kind && dist(o.x, o.z, p.x, p.z) < r);
    for (const s of map.spots) { const t = THING[s.kind]; if (t) expect(near(t[0], s, t[1]), `${s.kind} ${s.x},${s.z}`).toBe(true); }
    for (const f of map.food) { const k = DISH[f.kind] ?? (f.kind === 'water' && f.r <= BUCKET ? 'bucket' : undefined); if (k) expect(near(k, f, 0.1), `${f.kind} ${f.x},${f.z}`).toBe(true); }
    for (const h of map.burrows) expect(near('burrow', h, 0.1), `hole ${h.x},${h.z}`).toBe(true);
    // The post of a trap camera is something one can bump into.
    for (const t of map.traps) expect(map.colliders.some((c) => dist(c.x, c.z, t.x, t.z) < 0.1), `trap ${t.x},${t.z}`).toBe(true);
  });
  it('has the wagon within reach at both of its places', () => {
    if (!map.wagon) { expect(yard).toBe(0); expect(map.spots.some((s) => s.kind === 'wagon')).toBe(false); return; }
    const s = map.spots.find((q) => q.kind === 'wagon')!, p = new Props(map);
    for (const n of [0, 1] as const) {
      p.apply({ k: 'wagon', id: s.id, n, t: -1e6, x: s.x, z: s.z, yaw: 0 }); const w = p.wagon(0)!; expect(w.x).toBeCloseTo(map.wagon[n].x, 6);
      // The walking map knows nothing of it, so the place has to be free of the wagon itself as well.
      const nav = getNav(map, 'huge'), ok = disc(w, 1, s.r - 0.05).filter((q) => nav.open(q.x, q.z) && fits(map, q.x, q.z, SPEC[BUFFALO].radius, 0, false, false, p.solids(0, -1))); expect(ok.length).toBeGreaterThan(8);
    }
  });
  it('lets climbers up where they are sent', () => {
    for (const s of map.spots.filter((q) => q.kind === 'high')) for (const sp of who(WORK.high!.who)) {
      if (s.lvl > SPEC[sp].climbs!) continue;
      const nav = getNav(map, navClass(sp)), from = disc(s, 1, HOP_REACH - 0.05).filter((p) => nav.open(p.x, p.z)).find((p) => { const q = perchAhead(map, p.x, p.z, yawTo(p.x, p.z, s.x, s.z), 0, HOP_REACH, SPEC[sp].climbs!); return q && dist(q.x, q.z, s.x, s.z) < s.r; });
      expect(from, `${SPECIES_KEYS[sp]} up ${s.x},${s.z}`).toBeDefined();
    }
  });
  it('has room to lie down and zones to live in', () => {
    for (const p of map.rests) for (const sp of ALL_SPECIES) expect(gets(map, sp, p, 1.8), `${SPECIES_KEYS[sp]} at ${p.x},${p.z}`).toBe(true);
    for (const z of map.zones) for (const sp of who(z.who)) expect(gets(map, sp, z, z.r), `${SPECIES_KEYS[sp]} in ${z.key}`).toBe(true);
    for (const sp of ALL_SPECIES) expect(map.zones.filter((z) => z.who & (1 << sp)).length, SPECIES_KEYS[sp]).toBeGreaterThan(0);
    for (const c of map.objects.filter((o) => o.kind === 'cushion' && o.x > map.bounds.x0 && o.x < map.bounds.x1 && o.z > map.bounds.z0 && o.z < map.bounds.z1)) expect(gets(map, CAT, c, 0.4), `cushion ${c.x},${c.z}`).toBe(true);
  });
  it('has holes in pairs, with room to come out', () => {
    expect(map.burrows.length).toBe([2, 4, 8][yard]);
    map.burrows.forEach((h, i) => {
      expect(map.burrows[h.to].to).toBe(i); expect(dist(h.x, h.z, map.burrows[h.to].x, map.burrows[h.to].z)).toBeGreaterThan(20); expect(gets(map, RABBIT, h, 0.95)).toBe(true);
      const x = h.x + Math.sin(h.yaw) * 0.8, z = h.z + Math.cos(h.yaw) * 0.8; expect(fits(map, x, z, SPEC[RABBIT].radius, 0, false, false, NO_SOLIDS), `${h.x},${h.z}`).toBe(true); expect(getNav(map, 'small').open(x, z), `${h.x},${h.z}`).toBe(true);
    });
  });
  it('keeps everything dry that is not meant to be wet', () => {
    const b = map.bounds, wet = (p: P, what: string, grow = 0): void => expect(inWater(p.x, p.z, grow), `${what} ${p.x},${p.z}`).toBe(false);
    // Hurdles may stand in the stream: that is what a water gate is.
    for (const o of map.objects) if (o.kind !== 'bridge' && o.kind !== 'fence' && o.kind !== 'rowboat') wet(o, o.kind);
    const boats = map.objects.filter((o) => o.kind === 'rowboat');
    for (const c of map.colliders) if (!c.over && !(c.hd === 0.07) && !boats.some((o) => o.x === c.x && o.z === c.z)) for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const lx = c.box ? c.hw * u : c.r * u * 0.7, lz = c.box ? c.hd * v : c.r * v * 0.7, p = { x: c.x + lx * c.cos + lz * c.sin, z: c.z - lx * c.sin + lz * c.cos }; if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) wet(p, `corner of something ${c.h} m high at ${c.x},${c.z}`); }
    for (const f of map.food) if (f.kind !== 'water') wet(f, f.kind);
    for (const s of map.spots) if (s.kind !== 'deep') wet(s, s.kind); else expect(inWater(s.x, s.z, -0.15)).toBe(true);
    for (const p of map.rests) wet(p, 'rest'); for (const p of map.burrows) wet(p, 'burrow', 0.2); for (const p of [...map.traps, map.tower, map.bike, map.farmerStart, ...(map.wagon ?? [])]) wet(p, 'equipment', 0.3);
  });
  it('has the Farmer and his things on free ground', () => {
    const nav = getNav(map, 'farmer'), s = map.farmerStart; expect(nav.open(s.x, s.z)).toBe(true); expect(fits(map, s.x, s.z, FARMER.radius, 0, false, true, NO_SOLIDS)).toBe(true);
    for (const p of [map.bike, map.tower, ...map.traps]) expect(disc(p, 0, 1.6).some((q) => nav.open(q.x, q.z)), `${p.x},${p.z}`).toBe(true);
    // Getting into the saddle makes him wider. That must not push him through anything.
    expect(fits(map, map.bike.x, map.bike.z, FARMER.rideRadius, 0, false, true, NO_SOLIDS)).toBe(true);
    expect(map.traps.length).toBe(2); expect(map.spots.filter((q) => q.kind === 'trap').length).toBe(2);
  });
  it('lets the carts and the wagon roll over nothing but grass', () => {
    const clear = (p: P, hw: number, hd: number, yaw: number, what: string): void => { for (const [u, v] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1], [0, 1], [0, -1]]) { const lx = hw * u, lz = hd * v, x = p.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z = p.z - lx * Math.sin(yaw) + lz * Math.cos(yaw); expect(fits(map, x, z, 0.02, 0, false, false, NO_SOLIDS) || onBridge(x, z), `${what} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(true); } };
    for (const r of map.routes) for (let t = 0; t <= 1; t += 0.01) { const p = cartPoint(r, t); clear(p, CART.hw, CART.hd, p.yaw, 'cart'); expect(p.x > map.bounds.x0 && p.x < map.bounds.x1 && p.z > map.bounds.z0 && p.z < map.bounds.z1).toBe(true); }
    if (map.wagon) for (let t = 0; t <= 1; t += 0.05) clear({ x: lerp(map.wagon[0].x, map.wagon[1].x, t), z: lerp(map.wagon[0].z, map.wagon[1].z, t) }, WAGON.hw, WAGON.hd, map.wagon[0].yaw, 'wagon');
  });
  it('drops feed where the hungry can get at it', () => {
    for (const r of map.routes) for (const back of [0, 1]) for (const f of CART_SPILLS) for (const side of [1, -1]) {
      const q = cartPose(r, CART_FIRST + back * CART_EVERY + Math.round(f * CART_TRAVEL)), p = { x: q.x + Math.cos(q.yaw) * 1.35 * side, z: q.z - Math.sin(q.yaw) * 1.35 * side }; expect(inWater(p.x, p.z)).toBe(false);
      for (const cls of ['small', 'duck', 'big', 'huge'] as const) { const nav = getNav(map, cls), all = disc(p, 0.35, 1.25); expect(all.filter((n) => nav.open(n.x, n.z)).length / all.length, `${cls} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeGreaterThan(0.4); }
    }
  });
  it('moves carts without jumps, there and back', () => {
    for (const r of map.routes) { let o = cartPose(r, CART_FIRST); for (let t = CART_FIRST + 1; t < CART_FIRST + CART_EVERY * 2 + 50; t++) { const p = cartPose(r, t); expect(Math.hypot(p.x - o.x, p.z - o.z), `${t}`).toBeLessThan(0.25); o = p; } }
  });
  it('puts a whole herd on free ground, each where its kind can live', () => {
    const w = new World(map, 77 + yard), n = sizeRule([2, 5, 8][yard]).npcs; w.populate(n); expect(w.animals.length).toBe(n);
    for (const a of w.animals) { const s = SPEC[a.b.sp]; // A cell is half a metre wide: a first nudge of a few centimetres is allowed.
      const p = { x: a.b.x, z: a.b.z }; resolveMove(map, p, s.radius, inWater(p.x, p.z) ? -0.24 : 0, !!s.swims, false, NO_SOLIDS); expect(dist(p.x, p.z, a.b.x, a.b.z), `${SPECIES_KEYS[a.b.sp]} ${a.b.x},${a.b.z}`).toBeLessThan(0.3); expect(getNav(map, navClass(a.b.sp)).open(a.b.x, a.b.z)).toBe(true); }
    for (const sp of ALL_SPECIES) expect(w.animals.filter((a) => a.b.sp === sp).length).toBeGreaterThanOrEqual(2);
    for (const sp of ALL_SPECIES) { const a = w.spawn(w.addActor('h' + sp, 'H', 'hider', false), sp); expect(getNav(map, navClass(sp)).open(a.b.x, a.b.z), SPECIES_KEYS[sp]).toBe(true); }
  });
});

describe('the yards among themselves', () => {
  it('grow from one to the next, and numbers mean the same in each', () => {
    for (const y of [0, 1] as const) { const a = BOUNDS[y], b = BOUNDS[y + 1]; expect(a.x0 >= b.x0 && a.x1 <= b.x1 && a.z0 >= b.z0 && a.z1 <= b.z1).toBe(true); }
    const full = getMap(2);
    for (const y of [0, 1] as const) for (const s of getMap(y).spots) { const t = full.spots.find((q) => q.id === s.id); if (s.kind !== 'high') expect(t, `${s.kind} ${s.id}`).toMatchObject({ kind: s.kind, x: s.x, z: s.z }); }
    for (const y of YARDS) { const m = getMap(y), ids = m.spots.map((s) => s.id); expect(new Set(ids).size).toBe(ids.length); expect(Math.max(...ids)).toBeLessThan(999); expect(new Set(m.food.map((f) => f.id)).size).toBe(m.food.length); expect(Math.max(...m.food.map((f) => f.id))).toBeLessThan(1000); }
  });
  it('has a place at the gate for everybody who walks into the lobby', () => {
    const w = new World(getMap(1), 4); w.freeMorph = true; w.epoch = 0; w.populate(LOBBY_NPCS);
    for (let i = 0; i < 8; i++) { const a = w.spawn(w.addActor('p' + i, 'P', 'hider', false), ALL_SPECIES[(i * 3) % 10], LOBBY_SPAWN); expect(dist(a.b.x, a.b.z, LOBBY_SPAWN.x, LOBBY_SPAWN.z), `${i}`).toBeLessThan(9.1); expect(getNav(w.map, navClass(a.b.sp)).open(a.b.x, a.b.z)).toBe(true); }
  });
  it('is one farm: no class of walkers is cut off from a large part of it', () => {
    for (const yard of YARDS) for (const cls of NAV_CLASSES) {
      const nav = getNav(getMap(yard), cls), b = BOUNDS[yard]; let open = 0, free = 0;
      for (let x = b.x0 + 0.25; x < b.x1; x += 0.5) for (let z = b.z0 + 0.25; z < b.z1; z += 0.5) { if (nav.open(x, z)) { open++; free++; } else if (fits(getMap(yard), x, z, 0.7, 0, cls === 'duck', cls === 'farmer', NO_SOLIDS)) free++; }
      expect(1 - open / free, `${cls} in yard ${yard}`).toBeLessThan(0.02);
    }
  });
});
