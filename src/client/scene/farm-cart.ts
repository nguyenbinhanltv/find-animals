// The feed cart, which is only ever seen lying on its side, and the heaps of feed on the ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, Rng, smooth, TAU } from '../../shared/math.ts';
import { Carver } from './farm-kit.ts';
import { paintMaterial } from './paint.ts';

const WHEELS = [['wheelFL', 'wheelFR'], ['wheelBL', 'wheelBR']] as const;

function standInCart(): THREE.Group {
  const mat = paintMaterial(), root = new THREE.Group();
  const node = (name: string, k: Carver, x: number, y: number, z: number): void => {
    const m = new THREE.Mesh(k.done(), mat);
    m.name = name; m.position.set(x, y, z); root.add(m);
  };
  node('cart', new Carver(4).box(1, 0.1, 1.9, 'wood', 0, 0.5, 0).box(0.08, 0.42, 1.9, 'yellow', -0.5, 0.74, 0, 0, 0, 0.12).box(0.08, 0.42, 1.9, 'yellow', 0.5, 0.74, 0, 0, 0, -0.12)
    .box(1, 0.42, 0.08, 'yellowDark', 0, 0.74, -0.95).ball(0.46, 'hay', 0, 0.78, -0.35, 0.55, 0.08).box(0.9, 0.08, 0.34, 'woodDark', 0, 0.98, 0.66)
    .box(0.06, 0.9, 0.06, 'woodDark', 0.42, 1.2, 0.95).box(0.06, 0.06, 0.26, 'woodDark', 0.42, 1.62, 1.03), 0, 0, 0);
  node('driver', new Carver(8).ball(0.24, 'denim', 0, 0.22, 0, 1.1, 0.03).ball(0.15, 'skin', 0, 0.6, 0.02, 1.05, 0.02).cyl(0.28, 0.3, 0.03, 'hayDark', 0, 0.69, 0, 12).cyl(0.13, 0.17, 0.14, 'hay', 0, 0.76, 0, 10), 0, 1.0, 0.62);
  node('bell', new Carver(9).cyl(0.05, 0.11, 0.15, 'yellow', 0, -0.1, 0, 10).ball(0.03, 'ink', 0, -0.19, 0, 1, 0, 6), 0.42, 1.6, 1.13);
  for (const [i, n] of WHEELS.flat().entries()) node(n, new Carver(20 + i).add(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 14), '#B9834C', 0, 0, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8), '#565C5C', 0, 0, 0, 0, 0, Math.PI / 2)
    .box(0.1, 0.6, 0.07, 'woodDark', 0, 0, 0).box(0.1, 0.07, 0.6, 'woodDark', 0, 0, 0), i % 2 ? 0.6 : -0.6, 0.34, i < 2 ? 0.62 : -0.62);
  return root;
}

/** The cart that will fall over, standing on its wheels: everything in the shape of one tree, each axle with both wheels in one piece. */
export function cartModel(model: THREE.Object3D | null): THREE.Group {
  const root = new THREE.Group(), src = model?.clone(true) ?? standInCart();
  root.name = 'feed cart'; src.position.set(0, 0, 0); root.add(src); root.updateMatrixWorld(true);
  for (const [l, r] of WHEELS) {
    const a = src.getObjectByName(l) as THREE.Mesh | undefined, b = src.getObjectByName(r) as THREE.Mesh | undefined;
    if (!a?.isMesh || !b?.isMesh) continue;
    root.attach(a); root.attach(b); a.updateMatrix(); b.updateMatrix();
    const pair = mergeGeometries([a.geometry, b.geometry.clone().applyMatrix4(a.matrix.clone().invert().multiply(b.matrix))]);
    if (pair) { a.geometry = pair; b.removeFromParent(); }
  }
  return root;
}

// --------------------------------------------------------------------- feed piles
export interface Pile { id: number; kind: 'spill' | 'grain'; x: number; z: number; until: number }

/** A low heap of mash with turnips in it, or a fan of thrown corn. */
function heap(kind: Pile['kind']): THREE.BufferGeometry {
  const k = new Carver(kind === 'spill' ? 3 : 6), rng = new Rng(kind === 'spill' ? 12 : 21);
  const bits = (n: number, r: number, s: number, colors: string[], y: (d: number) => number): void => {
    for (let i = 0; i < n; i++) {
      const a = rng.next() * TAU, d = Math.sqrt(rng.next()) * r;
      k.add(new THREE.OctahedronGeometry(s * rng.range(0.7, 1.3)), rng.pick(colors), Math.cos(a) * d, y(d / r), Math.sin(a) * d, rng.next() * 3, rng.next() * 3, rng.next() * 3);
    }
  };
  if (kind === 'spill') {
    k.add(new THREE.SphereGeometry(0.62, 14, 7, 0, TAU, 0, Math.PI / 2).scale(1, 0.38, 0.86), '#DDB55A', 0, -0.01, 0, 0, 0, 0, 0.16);
    k.add(new THREE.SphereGeometry(0.34, 10, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1), '#EFD07F', -0.42, -0.01, 0.34, 0, 0, 0, 0.16);
    bits(44, 0.95, 0.035, ['#E8B13A', '#B38A3D', '#F0E2C2', '#DE8A35'], (d) => 0.02 + 0.2 * Math.max(0, 0.72 - d));
    for (const [x, z, a] of [[0.28, 0.12, 0.4], [-0.1, -0.24, 2], [0.1, 0.42, 4]]) k.add(new THREE.SphereGeometry(0.085, 8, 6), '#F0E2C2', x, 0.2, z, 0, 0, 0, 0.05).add(new THREE.ConeGeometry(0.04, 0.14, 5), '#74834A', x + Math.cos(a) * 0.09, 0.25, z + Math.sin(a) * 0.09, Math.sin(a), 0, -Math.cos(a));
  } else bits(90, 0.8, 0.026, ['#E8B13A', '#EFD07F', '#DDB55A', '#B97F26'], (d) => 0.02 + 0.05 * (1 - d));
  return k.done();
}

const CAP = 16;
export class Piles {
  readonly group = new THREE.Group();
  private readonly mesh: Record<Pile['kind'], THREE.InstancedMesh>;
  /** Tick at which each pile was first seen, so it can plop into place. */
  private readonly born = new Map<number, number>();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const make = (kind: Pile['kind']): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(heap(kind), paintMaterial({ scale: 2.4 }), CAP);
      m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = kind === 'spill'; m.name = `feed ${kind}`;
      this.group.add(m);
      return m;
    };
    this.mesh = { spill: make('spill'), grain: make('grain') };
  }
  set(list: readonly Pile[], tick: number): void {
    this.mesh.spill.count = this.mesh.grain.count = 0;
    for (const p of list) {
      const mesh = this.mesh[p.kind];
      if (mesh.count >= CAP) continue;
      if (!this.born.has(p.id)) this.born.set(p.id, tick);
      const age = clamp((tick - this.born.get(p.id)!) / 6, 0, 1), left = clamp((p.until - tick) / 30, 0, 1);
      // Lands wide, then settles; at the end the heap is pecked flat.
      const pop = smooth(age) * (1 + Math.sin(age * Math.PI) * 0.18), k = pop * (0.35 + 0.65 * smooth(left));
      this.m.compose(this.at.set(p.x, 0, p.z), this.q.setFromAxisAngle(this.up, (p.id * 2.399) % TAU), this.s.set(k, k * (1.25 - 0.25 * age), k));
      mesh.setMatrixAt(mesh.count++, this.m);
    }
    if (this.born.size > list.length) for (const id of this.born.keys()) if (!list.some((p) => p.id === id)) this.born.delete(id);
    for (const k of ['spill', 'grain'] as const) this.mesh[k].instanceMatrix.needsUpdate = true;
  }
  dispose(): void { for (const m of Object.values(this.mesh)) { m.geometry.dispose(); m.dispose(); } }
}
