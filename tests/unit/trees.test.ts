import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { Kit } from '../../src/client/scene/farm-kit.ts';
import { Plants } from '../../src/client/scene/farm-plants.ts';
import { buildStatic, type StaticWorld } from '../../src/client/scene/farm-static.ts';
import { RIM, Trees } from '../../src/client/scene/farm-trees.ts';
import { getMap } from '../../src/shared/map.ts';
import { SEASONS, type Season } from '../../src/shared/season.ts';

/** The real kit, without a browser to load it: one mesh a node, no textures, nothing that needs the big loader. */
function kitFromDisk(): Kit {
  const b = readFileSync(new URL('../../public/models/kit.glb', import.meta.url)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(28 + n), root = new THREE.Group();
  const read = (i: number): THREE.BufferAttribute => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], size = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as Record<string, number>)[a.type], out = new Float32Array(a.count * size);
    const [w, get, max] = ({ 5121: [1, 'readUInt8', 255], 5120: [1, 'readInt8', 127], 5123: [2, 'readUInt16LE', 65535], 5122: [2, 'readInt16LE', 32767], 5125: [4, 'readUInt32LE', 1], 5126: [4, 'readFloatLE', 1] } as const)[a.componentType as 5121]!;
    for (let k = 0; k < out.length; k++) out[k] = bin[get]((v.byteOffset ?? 0) + (a.byteOffset ?? 0) + Math.floor(k / size) * (v.byteStride ?? w * size) + (k % size) * w) / (a.normalized ? max : 1);
    return new THREE.BufferAttribute(out, size);
  };
  for (const d of j.nodes) {
    if (d.mesh === undefined) continue;
    const node = new THREE.Group(); node.name = d.name; root.add(node);
    for (const p of j.meshes[d.mesh].primitives) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', read(p.attributes.POSITION)); g.setAttribute('normal', read(p.attributes.NORMAL)); g.setAttribute('color', read(p.attributes.COLOR_0)); g.setIndex(Array.from(read(p.indices).array));
      node.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })));
    }
  }
  return new Kit([root]);
}

describe('the trees and what grows under them', () => {
  const map = getMap(2); let kit: Kit, world: StaticWorld, plants: Plants;
  const parts = (): THREE.Mesh[] => world.group.children as THREE.Mesh[];
  /** What is drawn, to the last byte. */
  const look = (): string => JSON.stringify(parts().map((m) => { const g = m.geometry, n = g.drawRange.count, last = (g.index!.array as Uint32Array).subarray(0, n).reduce((m, i) => (i > m ? i : m), 0) + 1; return ['position', 'normal', 'color'].map((k) => { const a = g.attributes[k]; let h = n; for (let i = 0; i < last * a.itemSize; i++) h = Math.imul(h, 31) + Math.round(a.array[i] * 1000) | 0; return h; }); }));
  beforeAll(() => { kit = kitFromDisk(); world = buildStatic(map, kit, new THREE.Vector3(-0.74, 0.51, 0.43), new THREE.MeshBasicMaterial()); plants = new Plants(map, kit); }, 30_000);

  it('grows new wood exactly out of the rim of the old trunk', () => {
    const part = kit.get('tree'); expect(part.real).toBe(true); const P = part.geo.attributes.position;
    for (const [x, y, z] of RIM) { let best = 9; for (let i = 0; i < P.count; i++) best = Math.min(best, Math.hypot(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z)); expect(best).toBeLessThan(0.002); }
  });
  it('hangs no crown lower than the one everybody knows, in any season', () => {
    const t = new Trees(kit.get('tree')), low = (P: Float32Array): number => { let y = 9; for (let i = 1; i < P.length; i += 3) if (P[i] > 0.1) y = Math.min(y, P[i]); return y; }, was = low(t.old.P); expect(was).toBeGreaterThan(2.1);
    for (const s of SEASONS) for (const star of [true, false]) for (let v = 0; v < 1; v += 0.05) { const c = t.crown(s, v, star); expect(low(c.P)).toBeGreaterThanOrEqual(was - 1e-6); expect(c.P.some(Number.isNaN) || c.N.some(Number.isNaN) || c.K.some(Number.isNaN)).toBe(false); }
  });
  it('looks like four different farms, and after a year like the first one again', () => {
    const seen = new Map<Season, string>();
    for (const s of SEASONS) { world.dress(s); seen.set(s, look()); } expect(new Set(seen.values()).size).toBe(4);
    for (const s of ['winter', 'summer', 'spring', 'autumn', 'summer'] as const) { world.dress(s); expect(look()).toBe(seen.get(s)); }
  });
  it('moves nobody\'s cover: whatever is not a crown stands where it stood', () => {
    const wood = new Set<number>(), fixed = (): number[][] => parts().map((m) => { const P = m.geometry.attributes.position, out: number[] = []; for (let i = 0; i < P.count; i++) if (P.getY(i) < 1.9 && P.getY(i) > 0.12) out.push(P.getX(i), P.getY(i), P.getZ(i)); return out; });
    world.dress('summer'); const summer = fixed(); for (const s of SEASONS) { world.dress(s); fixed().forEach((f, i) => { if (f.length !== summer[i].length || f.some((x, k) => x !== summer[i][k])) wood.add(i); }); } expect([...wood]).toEqual([]);
  });
  it('keeps every tuft, flower and reed in its place', () => {
    const at = (): string[] => plants.group.children.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh).map((m) => `${m.name} ${m.instanceMatrix.count} ` + Array.from(m.instanceMatrix.array as Float32Array).reduce((h, x) => Math.imul(h, 31) + Math.round(x * 1000) | 0, 7));
    plants.dress('summer'); const was = at(); expect(was.length).toBeGreaterThan(3); for (const s of SEASONS) { plants.dress(s); expect(at()).toEqual(was); }
  });
  it('has one guest a season, and nobody can hide behind any of them', () => {
    const top = { summer: 0.1, autumn: 0.36, winter: 0.3, spring: 0.42 } as const;
    for (const s of SEASONS) {
      plants.dress(s); const out = plants.group.children.filter((m): m is THREE.Mesh => m.visible && m.name.startsWith('guest')); expect(out.map((m) => m.name)).toEqual([`guest ${s}`]);
      const g = out[0].geometry; g.computeBoundingBox(); expect(g.index!.count).toBeGreaterThan(3000); expect(g.boundingBox!.max.y + out[0].position.y).toBeLessThan(top[s]);
      // On low quality the meadow stays green, whatever the month.
      plants.setLush(false); expect(out[0].visible).toBe(s === 'summer' || s === 'winter'); plants.setLush(true);
    }
  });
  it('grows the same things in the same places every time', () => {
    const twin = new Plants(map, kit), at = (p: Plants): number[] => p.group.children.filter((m) => m.name.startsWith('guest')).map((m) => ((m as THREE.Mesh).geometry.attributes.position.array as Float32Array).reduce((h, x) => Math.imul(h, 31) + Math.round(x * 1000) | 0, 7)); expect(at(twin)).toEqual(at(plants)); twin.dispose();
  });
  it('costs no season more than it can pay: crowns and guests against the farm that was always green', () => {
    const t = new Trees(kit.get('tree')), trees = map.objects.filter((o) => o.kind === 'tree').length, was = t.old.I.length / 3 * trees; world.dress('summer'); const fixed = world.tris - (trees - 1) * t.old.I.length / 3 - t.crown('summer', 0, true).I.length / 3;
    for (const s of SEASONS) { world.dress(s); const crowns = world.tris - fixed - was, guest = (plants.group.children.find((m) => m.name === `guest ${s}`) as THREE.Mesh).geometry.index!.count / 3; expect(crowns).toBeLessThan(15_000); expect(crowns + guest).toBeLessThan(30_000); }
  });
  it('paints no blossom brighter than a white coat', () => {
    const t = new Trees(kit.get('tree')); for (const star of [true, false]) for (let v = 0; v < 1; v += 0.05) { const K = t.crown('spring', v, star).K; let hi = 0; for (let i = 0; i < K.length; i += 3) hi = Math.max(hi, K[i] * 0.2126 + K[i + 1] * 0.7152 + K[i + 2] * 0.0722); expect(hi).toBeLessThan(0.72); }
  });
});
