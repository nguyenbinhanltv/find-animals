// Instanced greenery: tufts that avoid the paths, clover at the grazing spots, reeds along the water and lily pads on the lake.
// A season repaints it and lets flowers come and go. Whatever is big enough to stand behind stays where it is, all year round.
import * as THREE from 'three';
import { BRIDGES, FULL, getMap, inMud, LEAF, LEAVES, POND, rotX, rotZ, type Collider, type FarmMap } from '../../shared/map.ts';
import { Rng, smooth, TAU } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import type { Kit } from './farm-kit.ts';
import { GROWS, lotus, mustard, posy, recolour } from './farm-trees.ts';
import { courseX, groundY, noise2, PAINTED, shore, wear } from './ground.ts';
import { paintMaterial } from './paint.ts';
import { WATER_Y } from './water.ts';

interface Plant { x: number; y: number; z: number; rot: number; s: number; c: THREE.Color }
/** One kind of plant: its geometry as the kit painted it, and its instances in cells. */
interface Patch { name: keyof typeof GROWS; geo: THREE.BufferGeometry; old: Float32Array; meshes: THREE.InstancedMesh[] }

/** Petals, and how many of the flowers are out. */
const BLOOM: Record<Season, { petals: readonly string[]; share: number }> = {
  summer: { petals: ['#ffffff', '#ffffff', '#ffe9a8', '#f3c9b8'], share: 1 }, autumn: { petals: ['#ffc42a', '#ffb41e', '#ffd957'], share: 1 },
  winter: { petals: ['#ece8ea', '#e6dbe4'], share: 0.25 }, spring: { petals: ['#ffffff', '#ffd3de', '#f9a9c0', '#ffe782', '#d8c2f4'], share: 1 },
};
/** Where somebody has put in a row of mustard: strips of the garden and the edges of the fields, x and z from and to. */
const BEDS: readonly (readonly [number, number, number, number])[] = [[-25.6, -21.8, 16.4, 18.4], [-17.8, -14, 16.3, 17.5], [-13.8, -10.8, 32.2, 35.4], [-9, 7, 37.75, 37.8], [-43, -37, 17.2, 18.6], [-41, -36, 26.2, 28.2], [41.6, 46, 4.7, 6.2]];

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
  private readonly patches: Patch[] = [];
  /** At most one of these is out at a time, so a season costs one draw call. */
  private readonly guests: Partial<Record<'lotus' | 'mustard' | 'posy', THREE.InstancedMesh>>;
  private season: Season | null = null;
  private fancy = true;

  constructor(map: FarmMap, kit: Kit) {
    const rng = new Rng(31337), solid = map.colliders.filter((c) => c.br > 0), barn = map.objects.find((o) => o.kind === 'barn');
    // Nothing grows between the rows of corn either.
    const free = (x: number, z: number, m: number): boolean => !solid.some((c) => near(c, x, z, c.soft ? 1 : m)) && !(barn && Math.abs(x - barn.x) < 6.2 && Math.abs(z - barn.z) < 5.2);
    const b = map.bounds, rim = (r: typeof b, x: number, z: number): number => { const dx = Math.max(r.x0 - x, x - r.x1), dz = Math.max(r.z0 - z, z - r.z1), d = Math.max(dx, dz); return d > 0 ? Math.hypot(Math.max(0, dx), Math.max(0, dz)) : -d; };
    const col = (h: string, jitter = 0.06): THREE.Color => new THREE.Color(h).multiplyScalar(1 + rng.range(-jitter, jitter));
    const grass: Plant[] = [], flowers: Plant[] = [], reeds: Plant[] = [], pads: Plant[] = [];

    // Meadow on a jittered lattice: thick by the fences, thin in the open, none where feet go.
    for (let z = PAINTED.z; z < PAINTED.z + PAINTED.d; z += 0.85) for (let x = PAINTED.x; x < PAINTED.x + PAINTED.w; x += 0.85) {
      const px = x + rng.range(-0.42, 0.42), pz = z + rng.range(-0.42, 0.42), luck = rng.next();
      const w = wear(px, pz);
      if (w > 0.3 || inMud(px, pz)) continue;
      const thick = 0.1 + 0.42 * smooth(1.6 - Math.min(rim(FULL, px, pz), rim(b, px, pz))) + 0.4 * smooth(noise2(px * 0.22 + 5, pz * 0.22) * 2.6 - 1.25);
      if (luck > thick * (1 - w * 2.4) || shore(px, pz) < 0.45 || !free(px, pz, 0.12) || LEAVES.some(([lx, lz]) => Math.hypot(lx - px, lz - pz) < LEAF.r + 0.1)) continue;
      grass.push({ x: px, y: 0, z: pz, rot: rng.next() * TAU, s: rng.range(0.7, 1.2), c: col(rng.pick(['#fff6cf', '#f1f3cd', '#fff4c4'])).multiplyScalar(1.25) });
      if (rng.next() < 0.05) for (let i = 0; i < 3; i++) flowers.push({ x: px + rng.range(-0.5, 0.5), y: 0, z: pz + rng.range(-0.5, 0.5), rot: rng.next() * TAU, s: rng.range(0.75, 1.1), c: col(rng.pick(['#ffffff', '#ffe9a8', '#f3c9b8']), 0.04) });
    }
    // The clover behind the hurdles is always greener. It is also the same.
    for (const f of getMap(2).food) {
      if (f.kind === 'grass') {
        for (let i = 0; i < 74; i++) {
          const a = rng.next() * TAU, k = Math.sqrt(rng.next()) * f.r * 1.02, x = f.x + Math.cos(a) * k, z = f.z + Math.sin(a) * k;
          if (free(x, z, 0.1) && shore(x, z) > 0.3) grass.push({ x, y: 0, z, rot: rng.next() * TAU, s: rng.range(0.55, 0.95), c: col(rng.pick(['#c9ec9c', '#d6f0a6', '#bbe38e'])).multiplyScalar(1.2) });
        }
        for (let i = 0; i < 15; i++) { const a = rng.next() * TAU, k = Math.sqrt(rng.next()) * f.r; flowers.push({ x: f.x + Math.cos(a) * k, y: 0, z: f.z + Math.sin(a) * k, rot: a * 3, s: rng.range(0.55, 0.85), c: col('#fff6ea', 0.03) }); }
      }
    }
    // Reeds in clumps on both banks, never where somebody dabbles or crosses.
    const dabble = getMap(2).food.filter((f) => f.kind === 'water' && f.r > 1.5), open = (x: number, z: number, r: number): boolean => dabble.some((f) => Math.hypot(f.x - x, f.z - z) < r) || BRIDGES.some((p) => Math.hypot(p.x - x, p.z - z) < 3.6);
    for (let i = 0; i < 9000 && reeds.length < 210; i++) {
      const lake = i % 3 > 0, z = lake ? rng.range(-4, 10) : rng.range(-43, 43), x = courseX(z) + (lake ? rng.range(-9.5, 9.5) : rng.range(1.2, 2.1) * (rng.chance(0.5) ? 1 : -1)), s = shore(x, z);
      if (s < -0.3 || s > 0.3 || noise2(x * 0.45 + 40, z * 0.45) < 0.56 || wear(x, z) > 0.3 || open(x, z, 0.9) || !free(x, z, 0.3)) continue;
      reeds.push({ x, y: groundY(x, z) - 0.02, z, rot: rng.next() * TAU, s: rng.range(0.65, 1.1), c: col('#ffffff') });
    }
    // Pads lie together in the quiet corners of the lake, away from the current.
    for (let i = 0; i < 900 && pads.length < 64; i++) {
      const a = rng.next() * TAU, k = rng.range(0.55, 0.93), x = POND.x + Math.cos(a) * POND.rx * k, z = POND.z + Math.sin(a) * POND.rz * k;
      if (noise2(x * 0.5 + 9, z * 0.5) < 0.6 || Math.abs(x - courseX(z)) < 1.6 || pads.some((p) => Math.hypot(p.x - x, p.z - z) < 0.5)) continue;
      pads.push({ x, y: WATER_Y + 0.012, z, rot: rng.next() * TAU, s: rng.range(0.6, 1.15), c: col('#ffffff', 0.1) });
    }
    for (const o of map.objects) if (o.kind === 'scarecrow' || o.kind === 'well') for (let i = 0; i < 7; i++) {
      const a = rng.next() * TAU, r = o.kind === 'well' ? 1.05 : 0.5;
      flowers.push({ x: o.x + rotX(Math.cos(a) * r, Math.sin(a) * r, o.rot), y: 0, z: o.z + rotZ(Math.cos(a) * r, Math.sin(a) * r, o.rot), rot: a, s: rng.range(0.8, 1.1), c: col('#ffe2a0') });
    }

    // Guests, for one season each. They have dice of their own, so that nothing above this line moves by a hair.
    const dice = new Rng(90210), posies: Plant[] = [], lotuses: Plant[] = [], rows: Plant[] = [], white = (): THREE.Color => new THREE.Color().setScalar(dice.range(0.93, 1.06));
    for (const p of grass) if (dice.chance(0.17)) {
      const x = p.x + dice.range(-0.7, 0.7), z = p.z + dice.range(-0.7, 0.7);
      if (wear(x, z) < 0.25 && shore(x, z) > 0.4 && free(x, z, 0.1)) posies.push({ x, y: 0, z, rot: dice.next() * TAU, s: dice.range(0.8, 1.2), c: white() });
    }
    for (const p of pads) {
      const a = dice.next() * TAU, x = p.x + Math.sin(a) * 0.3, z = p.z + Math.cos(a) * 0.3;
      if (dice.chance(0.6) && shore(x, z) < -0.5 && lotuses.every((l) => Math.hypot(l.x - x, l.z - z) > 0.95)) lotuses.push({ x, y: WATER_Y + 0.01, z, rot: dice.next() * TAU, s: dice.range(0.85, 1.15), c: white() });
    }
    for (const [x0, x1, z0, z1] of BEDS) for (let z = z0; z <= z1; z += 0.66) for (let x = x0 + 0.5; x <= x1; x++) {
      const clear = (at: number): boolean => wear(at, z) < 0.22 && shore(at, z) > 0.5 && !inMud(at, z) && !solid.some((c) => near(c, at, z, 0.32)) && !map.food.some((o) => Math.hypot(o.x - at, o.z - z) < o.r + 0.2) && !map.spots.some((o) => Math.hypot(o.x - at, o.z - z) < 0.9);
      if (clear(x - 0.4) && clear(x) && clear(x + 0.4)) rows.push({ x, y: 0, z: z + dice.range(-0.03, 0.03), rot: dice.range(-0.04, 0.04) + (dice.chance(0.5) ? Math.PI : 0), s: 1, c: white() });
    }
    // Well mixed, so that the first hundred of them are as evenly spread as all of them.
    for (const l of [flowers, pads, posies]) dice.shuffle(l);

    this.lush.push(...this.grow(kit, 'grassTuft', grass, 0.75, 3, 3), ...this.grow(kit, 'flower', flowers, 0.8, 2, 1));
    this.grow(kit, 'reed', reeds, 0.3, 1, 2);
    this.pads.push(...this.grow(kit, 'lilypad', pads, 0.5, 1, 1, false));
    this.guests = { lotus: this.plant('lotus', lotus(), lotuses, 1, 1, false)[0], mustard: this.plant('mustard', mustard(), rows, 1, 1)[0], posy: this.plant('posy', posy(), posies, 1, 1)[0] };
    if (this.guests.lotus) this.pads.push(this.guests.lotus);
  }

  private grow(kit: Kit, name: Patch['name'], list: Plant[], up: number, nx: number, nz: number, sway = true): THREE.InstancedMesh[] {
    const geo = soften(kit.get(name).geo, up), meshes = this.plant(name, geo, list, nx, nz, sway);
    this.patches.push({ name, geo, old: (geo.attributes.color.array as Float32Array).slice(), meshes });
    return meshes;
  }

  /** One instanced mesh per cell of a coarse grid, so whole corners can be culled. */
  private plant(name: string, geo: THREE.BufferGeometry, list: Plant[], nx: number, nz: number, sway = true): THREE.InstancedMesh[] {
    const out: THREE.InstancedMesh[] = [];
    this.geos.push(geo);
    // The colours of the season are in the geometry and in the instances already, so nobody has to dye them.
    const mat = paintMaterial({ scale: 1.3, brush: 0.5, ...(sway ? { sway: 'height' as const, season: false } : {}), ...(name === 'lilypad' || name === 'lotus' ? {} : { side: THREE.DoubleSide }) });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cell = nx * nz === 1 ? list : list.filter((p) => Math.min(nx - 1, Math.max(0, Math.floor((p.x - FULL.x0) / (FULL.x1 - FULL.x0) * nx))) === i && Math.min(nz - 1, Math.max(0, Math.floor((p.z - FULL.z0) / (FULL.z1 - FULL.z0) * nz))) === j);
      if (!cell.length) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, cell.length);
      cell.forEach((p, k) => {
        mesh.setMatrixAt(k, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(yAxis, p.rot), sc.setScalar(p.s)));
        mesh.setColorAt(k, p.c);
      });
      mesh.name = name; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      mesh.computeBoundingSphere();
      this.group.add(mesh); out.push(mesh);
    }
    return out;
  }
  get tris(): number { let n = 0; for (const c of this.group.children as THREE.InstancedMesh[]) if (c.visible) n += c.geometry.index!.count / 3 * c.count; return n; }

  /** What is in bloom, and what is not there at all. */
  dress(s: Season): void {
    if (s === this.season) return;
    this.season = s;
    const { petals, share } = BLOOM[s], tones = petals.map((h) => new THREE.Color(h)), c = new THREE.Color();
    for (const p of this.patches) {
      const a = p.geo.attributes; (a.color.array as Float32Array).set(recolour(a.position.array, a.normal.array, p.old, GROWS[p.name][s])); a.color.needsUpdate = true;
      if (p.name === 'lilypad') for (const o of p.meshes) o.count = Math.round(o.instanceMatrix.count * (s === 'winter' ? 0.4 : 1));
      if (p.name === 'flower') for (const o of p.meshes) this.petal(o, tones, share, c);
    }
    const { lotus, mustard, posy } = this.guests;
    if (lotus) lotus.visible = s === 'summer';
    if (mustard) mustard.visible = s === 'winter';
    if (posy) this.petal(posy, tones, s === 'spring' ? 1 : 0.5, c);
    this.setLush(this.fancy);
  }
  /** Every flower keeps its colour until the year is round. */
  private petal(mesh: THREE.InstancedMesh, tones: readonly THREE.Color[], share: number, c: THREE.Color): void {
    mesh.count = Math.round(mesh.instanceMatrix.count * share);
    for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.copy(tones[Math.floor((Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * tones.length)]).multiplyScalar(0.94 + (i * 7 % 13) / 100));
    mesh.instanceColor!.needsUpdate = true;
  }
  setLush(on: boolean): void { this.fancy = on; for (const o of this.lush) o.visible = on; if (this.guests.posy) this.guests.posy.visible = on && (this.season === 'spring' || this.season === 'autumn'); }
  update(time: number): void { for (const p of this.pads) { p.position.y = Math.sin(time * 0.9) * 0.008; p.updateMatrix(); } }
  dispose(): void {
    for (const c of this.group.children) (c as THREE.InstancedMesh).dispose();
    for (const g of this.geos) g.dispose();
  }
}
