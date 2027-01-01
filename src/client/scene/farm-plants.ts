// Instanced greenery: tufts that avoid the paths, clover at the grazing spots, reeds and lily pads on the pond.
import * as THREE from 'three';
import { inMud, POND, rotX, rotZ, type Collider, type FarmMap } from '../../shared/map.ts';
import { Rng, smooth, TAU } from '../../shared/math.ts';
import type { Kit, PartName } from './farm-kit.ts';
import { groundY, noise2, pondD, wear } from './ground.ts';
import { paintMaterial } from './paint.ts';
import { WATER_Y } from './water.ts';

interface Plant { x: number; y: number; z: number; rot: number; s: number; c: THREE.Color }

const near = (c: Collider, x: number, z: number, m: number): boolean => {
  const dx = x - c.x, dz = z - c.z;
  if (!c.box) return dx * dx + dz * dz < (c.r + m) ** 2;
  return Math.abs(dx * c.cos - dz * c.sin) < c.hw + m && Math.abs(dx * c.sin + dz * c.cos) < c.hd + m;
};

/** Grass takes its light from above, like the ground it grows from, so a tuft never reads as a dark spiky blot. */
function soften(src: THREE.BufferGeometry, up: number): THREE.BufferGeometry {
  const g = src.clone(), n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i) * (1 - up), y = n.getY(i) * (1 - up) + up, z = n.getZ(i) * (1 - up), l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

export class Plants {
  readonly group = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly pads: THREE.InstancedMesh[] = [];
  /** Everything that low quality drops. */
  private readonly lush: THREE.Object3D[] = [];
  tris = 0;

  constructor(map: FarmMap, kit: Kit) {
    const rng = new Rng(31337), solid = map.colliders.filter((c) => c.br > 0);
    const free = (x: number, z: number, m: number): boolean => !solid.some((c) => near(c, x, z, m));
    const col = (h: string, jitter = 0.06): THREE.Color => new THREE.Color(h).multiplyScalar(1 + rng.range(-jitter, jitter));
    const grass: Plant[] = [], flowers: Plant[] = [], reeds: Plant[] = [], pads: Plant[] = [];

    // Meadow on a jittered lattice: thick by the fences, thin in the open, none where feet go.
    for (let z = -31; z < 31; z += 0.85) for (let x = -37; x < 37; x += 0.85) {
      const px = x + rng.range(-0.42, 0.42), pz = z + rng.range(-0.42, 0.42);
      const w = wear(px, pz);
      if (w > 0.3 || pondD(px, pz) < 1.08 || inMud(px, pz)) continue;
      const fence = Math.min(Math.abs(Math.abs(px) - 30), Math.abs(Math.abs(pz) - 24));
      const thick = 0.1 + 0.42 * smooth(1.6 - fence) + 0.4 * smooth(noise2(px * 0.22 + 5, pz * 0.22) * 2.6 - 1.25);
      if (rng.next() > thick * (1 - w * 2.4) || !free(px, pz, 0.12)) continue;
      if (Math.abs(px + 20) < 6.2 && Math.abs(pz + 2) < 5.2) continue;
      grass.push({ x: px, y: 0, z: pz, rot: rng.next() * TAU, s: rng.range(0.7, 1.2), c: col(rng.pick(['#fff6cf', '#f1f3cd', '#fff4c4'])).multiplyScalar(1.25) });
      if (rng.next() < 0.05) for (let i = 0; i < 3; i++) flowers.push({ x: px + rng.range(-0.5, 0.5), y: 0, z: pz + rng.range(-0.5, 0.5), rot: rng.next() * TAU, s: rng.range(0.75, 1.1), c: col(rng.pick(['#ffffff', '#ffe9a8', '#f3c9b8']), 0.04) });
    }
    for (const f of map.food) {
      if (f.kind === 'grass') {
        for (let i = 0; i < 74; i++) {
          const a = rng.next() * TAU, k = Math.sqrt(rng.next()) * f.r * 1.02, x = f.x + Math.cos(a) * k, z = f.z + Math.sin(a) * k;
          if (free(x, z, 0.1)) grass.push({ x, y: 0, z, rot: rng.next() * TAU, s: rng.range(0.55, 0.95), c: col(rng.pick(['#c9ec9c', '#d6f0a6', '#bbe38e'])).multiplyScalar(1.2) });
        }
        for (let i = 0; i < 15; i++) { const a = rng.next() * TAU, k = Math.sqrt(rng.next()) * f.r; flowers.push({ x: f.x + Math.cos(a) * k, y: 0, z: f.z + Math.sin(a) * k, rot: a * 3, s: rng.range(0.55, 0.85), c: col('#fff6ea', 0.03) }); }
      } else if (f.kind === 'water' && f.r > 1.5) {
        // Reeds stand on the bank behind the dabbling spot, pads float beside it.
        const a0 = Math.atan2((f.z - POND.z) / POND.rz, (f.x - POND.x) / POND.rx);
        for (let i = 0; i < 9; i++) {
          const a = a0 + rng.range(-0.3, 0.3), k = rng.range(0.96, 1.06), x = POND.x + Math.cos(a) * POND.rx * k, z = POND.z + Math.sin(a) * POND.rz * k;
          if (Math.abs(a - a0) > 0.1) reeds.push({ x, y: groundY(x, z), z, rot: rng.next() * TAU, s: rng.range(0.7, 1.1), c: col('#ffffff') });
        }
        for (let i = 0; i < 5; i++) {
          const a = a0 + rng.range(-0.42, 0.42), k = rng.range(0.74, 0.9), x = POND.x + Math.cos(a) * POND.rx * k, z = POND.z + Math.sin(a) * POND.rz * k;
          pads.push({ x, y: WATER_Y + 0.012, z, rot: rng.next() * TAU, s: rng.range(0.6, 1.15), c: col('#ffffff', 0.1) });
        }
      }
    }
    for (const o of map.objects) if (o.kind === 'scarecrow' || o.kind === 'well') for (let i = 0; i < 7; i++) {
      const a = rng.next() * TAU, r = o.kind === 'well' ? 1.05 : 0.5;
      flowers.push({ x: o.x + rotX(Math.cos(a) * r, Math.sin(a) * r, o.rot), y: 0, z: o.z + rotZ(Math.cos(a) * r, Math.sin(a) * r, o.rot), rot: a, s: rng.range(0.8, 1.1), c: col('#ffe2a0') });
    }

    this.lush.push(...this.grow(kit, 'grassTuft', grass, 0.75, 3, 2), ...this.grow(kit, 'flower', flowers, 0.8, 1, 1));
    this.grow(kit, 'reed', reeds, 0.3, 1, 1);
    this.pads.push(...this.grow(kit, 'lilypad', pads, 0.5, 1, 1, false));
  }

  /** One instanced mesh per cell of a coarse grid, so whole corners can be culled. */
  private grow(kit: Kit, name: PartName, list: Plant[], up: number, nx: number, nz: number, sway = true): THREE.InstancedMesh[] {
    const part = kit.get(name), geo = soften(part.geo, up), out: THREE.InstancedMesh[] = [];
    this.geos.push(geo);
    const mat = paintMaterial({ scale: 1.3, brush: 0.5, ...(sway ? { sway: 'height' as const } : {}), ...(name === 'lilypad' ? {} : { side: THREE.DoubleSide }) });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cell = nx * nz === 1 ? list : list.filter((p) => Math.min(nx - 1, Math.max(0, Math.floor((p.x + 30) / 60 * nx))) === i && Math.min(nz - 1, Math.max(0, Math.floor((p.z + 24) / 48 * nz))) === j);
      if (!cell.length) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, cell.length);
      cell.forEach((p, k) => {
        mesh.setMatrixAt(k, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(yAxis, p.rot), sc.setScalar(p.s)));
        mesh.setColorAt(k, p.c);
      });
      mesh.name = name; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      this.group.add(mesh); out.push(mesh);
      this.tris += part.tris * cell.length;
    }
    return out;
  }

  setLush(on: boolean): void { for (const o of this.lush) o.visible = on; }
  update(time: number): void { for (const p of this.pads) { p.position.y = Math.sin(time * 0.9) * 0.008; p.updateMatrix(); } }
  dispose(): void {
    for (const c of this.group.children) (c as THREE.InstancedMesh).dispose();
    for (const g of this.geos) g.dispose();
  }
}
