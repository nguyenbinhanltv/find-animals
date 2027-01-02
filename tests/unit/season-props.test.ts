// What people put out for the season is in nobody's way, in nobody's reach and in front of nobody's nose. Measured on the delivered models, corner by corner.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { layout, SeasonProps, type Stand } from '../../src/client/scene/season-props.ts';
import { raycast } from '../../src/shared/collide.ts';
import { EYE, FOCUS_RANGE } from '../../src/shared/constants.ts';
import { EMBERS, nooks } from '../../src/shared/habits.ts';
import { getMap, LOBBY_SPAWN, rotX, rotZ, YARDS, type Collider, type Yard } from '../../src/shared/map.ts';
import { SEASONS, type Season } from '../../src/shared/season.ts';
import { ALL_SPECIES, FARMER, SPEC } from '../../src/shared/species.ts';

const file = (s: Season): Buffer => readFileSync(new URL(`../../public/models/${s}.glb`, import.meta.url));
const parse = (s: Season): Promise<GLTF> => { const b = file(s); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ''); };
const files = Object.fromEntries(await Promise.all(SEASONS.map(async (s) => [s, await parse(s)] as const))) as Record<Season, GLTF>;

/** Every corner of a thing where it stands. */
function corners(season: Season, s: Stand): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  files[season].scene.updateMatrixWorld(true);
  for (const n of [s.node, `${s.node}Lit`]) files[season].scene.getObjectByName(n)?.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const p = (m.geometry as THREE.BufferGeometry).attributes.position;
    for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(s.at));
  });
  return out;
}

const SMALLEST = Math.min(...ALL_SPECIES.map((s) => SPEC[s].radius));
/** The back of an animal at its biggest: nobody is more than 8 % too large. */
const back = (s: number): number => 1.08 * Math.max(...SPEC[s].hit.map(([, y, r]) => y + r)), TALLEST = Math.max(...ALL_SPECIES.map(back));
/** The ears of whoever can sit on top of this. */
const ears = (c: Collider): number => c.h + Math.max(...ALL_SPECIES.filter((s) => (SPEC[s].climbs ?? 0) >= c.perch).map(back));
const FLAT = 0.03, HIGH = 2.2;
const local = (c: Collider, x: number, z: number): [number, number] => [(x - c.x) * c.cos - (z - c.z) * c.sin, (x - c.x) * c.sin + (z - c.z) * c.cos];
/** In something that stops everybody: whoever could touch this corner would already be stuck in that thing. */
const walled = (yard: Yard, p: THREE.Vector3): boolean => getMap(yard).colliders.some((c) => {
  if (c.soft || c.over || c.perch || c.passR >= SMALLEST) return false;
  const [x, z] = local(c, p.x, p.z);
  return c.box ? Math.abs(x) <= c.hw && Math.abs(z) <= c.hd : Math.hypot(x, z) <= c.r;
});
/** Bodies stay inside the fence as a whole, so a hand's breadth outside is enough. We take the smallest animal for a hand. */
const outside = (yard: Yard, p: THREE.Vector3): boolean => { const b = getMap(yard).bounds; return Math.max(b.x0 - p.x, p.x - b.x1, b.z0 - p.z, p.z - b.z1) >= SMALLEST; };

/** The one thing that stands in the yard where everybody walks. It has a test of its own. */
const FIRE = 'fireRing', HAY = 'hayRows', all = SEASONS.flatMap((s) => YARDS.map((y) => [s, y] as const));

describe.each(all)('%s in yard %i', (season, yard) => {
  const map = getMap(yard), put = layout(season, yard), things = put.map((s) => ({ s, at: corners(season, s), name: `${s.node} at ${s.at.elements[12].toFixed(1)},${s.at.elements[14].toFixed(1)}` }));

  it('has everything it puts out', () => { for (const t of things) expect(t.at.length, t.name).toBeGreaterThan(0); });

  it('is in nobody\'s way: outside, flat, in a wall, or over every head', () => {
    for (const t of things) {
      if (t.s.node === FIRE || t.at.every((p) => p.y < FLAT)) continue;
      const bad = t.at.filter((p) => p.y < HIGH && !outside(yard, p) && !walled(yard, p));
      expect(bad.map((p) => p.toArray().map((v) => +v.toFixed(2))).slice(0, 3), t.name).toEqual([]);
    }
  });

  it('has a small low fire wherever the herd lies down round one, and nowhere else', () => {
    const fires = things.filter((t) => t.s.node === FIRE), b = map.bounds, at = (x: number, z: number): string => `${x.toFixed(2)},${z.toFixed(2)}`;
    const open = season === 'winter' ? EMBERS.filter(([x, z]) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1).map(([x, z]) => at(x, z)).sort() : [];
    expect(fires.map((t) => at(t.s.at.elements[12], t.s.at.elements[14])).sort()).toEqual(open);
    if (season === 'winter') { expect(open.length).toBeGreaterThanOrEqual(2); expect(nooks(map, 'embers').map((n) => at(n.x, n.z)).sort()).toEqual(open); }
    for (const t of fires) for (const p of t.at) { expect(p.y, t.name).toBeLessThanOrEqual(0.25); expect(Math.hypot(p.x - t.s.at.elements[12], p.z - t.s.at.elements[14]), t.name).toBeLessThanOrEqual(0.5); }
    // Nobody is so small that there would be nothing of him over the stones.
    expect(Math.min(...ALL_SPECIES.map(back))).toBeGreaterThan(0.25);
  });

  it('hides nobody from the Farmer, on the ground or up in the tower', () => {
    // On the ground: whoever is inside a fence does not see anybody inside it through anything outside of it, and over an eye at 1.62 there is only sky,
    // as long as nobody is higher than what hangs. What stands in a wall is a pole of six centimetres.
    expect(HIGH).toBeGreaterThan(TALLEST); expect(HIGH).toBeGreaterThan(EYE);
    const tops = map.colliders.filter((c) => c.perch);
    for (const t of things) for (const p of t.at) if (p.y >= HIGH && !outside(yard, p)) for (const c of tops) if (ears(c) > p.y && Math.hypot(c.x - p.x, c.z - p.z) < 8) throw new Error(`${t.name} hangs before somebody who sits at ${c.x},${c.z}`);
    for (const t of things) if (t.s.node !== FIRE) {
      const low = t.at.filter((p) => p.y < HIGH && p.y >= FLAT && !outside(yard, p));
      if (low.length) { const b = new THREE.Box3().setFromPoints(low).getSize(new THREE.Vector3()); expect(Math.min(b.x, b.z), t.name).toBeLessThan(0.12); expect(Math.max(b.x, b.z), t.name).toBeLessThan(0.16); }
    }
    // From the tower one looks down on things. Then nothing may hang before anybody who is near enough for a photo, unless the floor is in between anyway.
    const eye = FARMER.deck + EYE, bad: string[] = [];
    for (const t of things) for (const p of t.at) {
      if (p.y < FLAT || p.y >= eye || outside(yard, p)) continue;
      const dx = p.x - map.tower.x, dz = p.z - map.tower.z, far = (eye - TALLEST) / (eye - p.y), deck = EYE / (eye - p.y);
      if (p.y > TALLEST && Math.hypot(dx, dz) * far < FOCUS_RANGE && !(Math.abs(dx * deck) < 1.35 && Math.abs(dz * deck) < 1.35)) bad.push(t.name);
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('leaves the ladder of the tower to the Farmer and his hat', () => {
    const t = map.tower;
    for (let up = 0; up <= FARMER.deck; up += 0.05) {
      const r = 1.5 * (1 - up / FARMER.deck), eye = new THREE.Vector3(t.x + rotX(0, r, t.yaw), up + EYE, t.z + rotZ(0, r, t.yaw));
      for (const q of things) for (const p of q.at) if (p.distanceToSquared(eye) < 0.15 ** 2) throw new Error(`${q.name} is in his eye at ${up.toFixed(2)}`);
    }
  });

  it('never stands between a job and whoever does it', () => {
    const jobs = [...map.spots.filter((s) => s.kind !== 'high' && s.kind !== 'wallow' && s.kind !== 'meet' && s.kind !== 'deep'), ...map.burrows, ...map.traps, map.bike];
    for (const t of things) for (const j of jobs) for (const p of t.at) {
      if (p.y >= HIGH || outside(yard, p)) continue;
      // Hay lies clear of the thing itself, so that no nest, print or hole is under it. A pole stays a good step away.
      const d = Math.hypot(p.x - j.x, p.z - j.z); if (d < (t.s.node === HAY ? 0.55 : 0.9)) throw new Error(`${t.name} is ${d.toFixed(2)} m from ${'kind' in j ? j.kind : 'a hole or a post'} ${j.x},${j.z}`);
    }
    // And nothing of the farm stands in the hay.
    for (const t of things) if (t.s.node === HAY) { const b = new THREE.Box3().setFromPoints(t.at); for (const o of map.objects) expect(o.x > b.min.x && o.x < b.max.x && o.z > b.min.z && o.z < b.max.z, `${o.kind} in ${t.name}`).toBe(false); }
  });

  it('shows at least one of its two things from the gate or from the middle of the yard', () => {
    const two: Record<Season, [RegExp, RegExp]> = { summer: [/^hayRows$/, /^(rainBarrel|lemonade)$/], autumn: [/^jack/, /^(bunch|cobs|sheaf|shock)$/], winter: [/^(fireBarrel|stormLamp)$/, /^hay/], spring: [/^kettle$/, /^(flowerCart|tulips|daffodils|pail|swag)/] };
    const seen = (e: { x: number; z: number }, want: RegExp): number => things.filter((t) => want.test(t.s.node) && (() => {
      const c = new THREE.Box3().setFromPoints(t.at).getCenter(new THREE.Vector3()), d = new THREE.Vector3(c.x - e.x, c.y - EYE, c.z - e.z), l = d.length(); d.divideScalar(l);
      return l < 30 && raycast(map, [], e.x, EYE, e.z, d.x, d.y, d.z, l - 0.1) >= l - 0.11;
    })()).length;
    const views = [map.farmerStart, LOBBY_SPAWN, { x: 0, z: 2 }].map((e) => two[season].map((w) => seen(e, w)));
    expect(Math.max(...views.flat()), JSON.stringify(views)).toBeGreaterThan(0);
  });
});

describe('the files', () => {
  it.each(SEASONS)('%s is at most 150 KB, even before it is packed for the journey', (s) => { expect(file(s).length).toBeLessThan(150_000); });
  it('has nothing in it that is never put out', () => {
    for (const s of SEASONS) { const out = new Set(YARDS.flatMap((y) => layout(s, y).map((q) => q.node))); for (const n of files[s].scene.children) expect([...out], `${n.name} in ${s}.glb`).toContain(n.name.replace(/Lit$/, '')); }
  });
});

describe('putting it out', () => {
  const stage = (answer: (s: Season) => GLTF | null): { asked: Season[]; scene: THREE.Scene; it: SeasonProps; frames: (n: number) => Promise<void> } => {
    const asked: Season[] = [], scene = new THREE.Scene(), p = new SeasonProps(scene, (s) => { asked.push(s); return Promise.resolve(answer(s)); });
    return { asked, scene, it: p, frames: async (n) => { for (let i = 0; i < n; i++) p.update(0.016, i * 0.016, 0); await new Promise((f) => setTimeout(f, 0)); } };
  };
  const shown = (s: THREE.Scene): number => s.children.filter((c) => c.visible && (c as THREE.Mesh).geometry.index!.count > 3).length;

  it('fetches nothing before the title page is up, and then only the season at hand, once', async () => {
    const t = stage((s) => files[s]); t.it.set('summer', 1);
    await t.frames(1); expect(t.asked).toEqual([]);
    await t.frames(5); expect(t.asked).toEqual(['summer']);
    t.it.set('autumn', 1); t.it.set('autumn', 0); await t.frames(1); t.it.set('summer', 0); t.it.set('autumn', 2); await t.frames(1);
    expect(t.asked).toEqual(['summer', 'autumn']);
  });
  it('costs two draws, whatever the season and the yard, and no light', async () => {
    const t = stage((s) => files[s]); await t.frames(5);
    for (const [s, y] of all) { t.it.set(s, y); await t.frames(1); expect(t.scene.children.length).toBe(2); expect(shown(t.scene), s).toBe(2); expect(t.it.tris, s).toBeLessThan(42000); }
  });
  it('lets the fires in the yard burn no higher than a hand', async () => {
    const t = stage((s) => files[s]); t.it.set('winter', 2); await t.frames(5);
    const g = t.scene.children.map((c) => (c as THREE.Mesh).geometry).find((q) => q.attributes.aWhat && q.index!.count > 3)!, [p, what, how] = [g.attributes.position, g.attributes.aWhat, g.attributes.aHow]; let n = 0;
    for (let i = 0; i < p.count; i++) if (what.getZ(i) === 2 && EMBERS.some(([x, z]) => Math.hypot(p.getX(i) - x, p.getZ(i) - z) < 0.6)) { n++; expect(p.getY(i) + how.getX(i)).toBeLessThanOrEqual(0.36); }
    expect(n).toBe(EMBERS.length * 3 * 4);
  });
  it('does without when a file does not come, and asks again the next time', async () => {
    let up = false; const t = stage((s) => (up ? files[s] : null)); t.it.set('winter', 0); await t.frames(5); expect(shown(t.scene)).toBe(0);
    await t.frames(50); expect(t.asked).toEqual(['winter']);
    up = true; t.it.set('spring', 0); await t.frames(1); t.it.set('winter', 0); await t.frames(1); expect(t.asked).toEqual(['winter', 'spring', 'winter']); expect(shown(t.scene)).toBe(2);
  });
  it('does not put out hay to dry in the winter because it came late', async () => {
    let come = (_: GLTF | null): void => {}; const scene = new THREE.Scene(), p = new SeasonProps(scene, (s) => (s === 'summer' ? new Promise((f) => { come = f; }) : Promise.resolve(null)));
    p.set('summer', 0); for (let i = 0; i < 5; i++) p.update(0, 0, 0);
    p.set('winter', 0); come(files.summer); await new Promise((f) => setTimeout(f, 0)); expect(shown(scene)).toBe(0);
  });
});
