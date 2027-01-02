// Merges every static prop into spatial chunks, bakes the sun's shade onto the ground, and keeps the corn apart, because corn talks.
// Whatever grows is written anew into the same chunks with every season: same places, same trunks, not one draw call more.
import * as THREE from 'three';
import { DUCK_POND, FULL, GATE, POND, WEIR, type FarmMap, type Kind } from '../../shared/map.ts';
import { clamp, Rng, smooth } from '../../shared/math.ts';
import { SEASONS, type Season } from '../../shared/season.ts';
import type { Kit, Part, PartName } from './farm-kit.ts';
import { LIVE } from './farm-props.ts';
import { coatOf, type Leafage } from './farm-trees.ts';
import { courseX, groundY, PAINTED, shore, wear } from './ground.ts';
import { paintMaterial, patchPaint } from './paint.ts';
import { Woods } from './woods.ts';

interface Placed { part: PartName; x: number; y: number; z: number; rot: number; tilt: number; s: number; sy: number; v: number }

/** Props that stand perfectly straight; everything else leans a touch. */
const PLUMB = new Set<PartName>(['barn', 'coop', 'gate', 'waterTower', 'silo', 'well', 'trough', 'coopTray', 'bridge', 'windmill', 'stallRed', 'stallBlue', 'watchtower', 'shed', 'sideGate', 'carrotBed', 'tractor', 'burrow', 'bellPost', 'pinwheel', 'bowl', 'cushion', 'nest', 'house', 'jetty', 'rowboat', 'greenhouse', 'logShed', 'ranchGate', 'pump', 'milkCans', 'wheat', 'lavender', 'beehive', 'sacks']);
/** Too low to have a dark foot. */
const FLAT = new Set<PartName>(['bridge', 'jetty', 'rowboat', 'nest', 'bowl', 'cushion', 'carrotBed', 'wheat']);
/** Round things sink into the grass a little, or they hover over their own shadow. */
const SINK: Partial<Record<PartName, number>> = { pumpkin: 0.045, bush: 0.07, haystack: 0.03 };
/** How much wind a vertex at height y catches, in units of 10 cm. */
const SWAY: Partial<Record<PartName, (y: number) => number>> = {
  tree: (y) => smooth((y - 1.2) / 3) * 0.6, bush: (y) => y * 0.25, hedge: (y) => y * 0.1,
  spruce: (y) => smooth((y - 1) / 6) * 0.5, oak: (y) => smooth((y - 2.4) / 6) * 0.35, birch: (y) => smooth((y - 1.6) / 4) * 0.75, willow: (y) => smooth((y - 0.6) / 2) * 0.55, maple: (y) => smooth((y - 1.2) / 3) * 0.6, hydrangea: (y) => y * 0.2, poplar: (y) => smooth(y / 7) * 0.7, wheat: (y) => y * 0.45, lavender: (y) => y * 0.3,
  sunflowers: (y) => Math.min(1, y * y * 0.26), scarecrow: (y) => y * 0.1, corn: (y) => Math.min(1, y * y * 0.16), carrotBed: (y) => Math.max(0, y - 0.16) * 0.3,
};

function place(map: FarmMap): Placed[] {
  const rng = new Rng(77);
  const out: Placed[] = map.objects.filter((o) => !LIVE.has(o.kind)).map((o) => {
    const k = PLUMB.has(o.kind) ? 0 : 1, r = new Rng(o.v * 7919 + 13);
    const lean = o.kind === 'fence' || o.kind === 'fenceGap' || o.kind === 'corn' ? 0.01 : 0.02;
    return { part: o.kind as Kind, x: o.x, y: -(SINK[o.kind as Kind] ?? 0), z: o.z, rot: o.rot, tilt: k * r.range(-lean, lean), s: 1, sy: 1 + k * r.range(-0.03, 0.03), v: r.next() };
  });
  const props = out.length, near = (x: number, z: number): boolean => map.objects.some((o) => (o.kind === 'barn' ? Math.abs(x - o.x) < 7 && Math.abs(z - o.z) < 6 : (x - o.x) ** 2 + (z - o.z) ** 2 < (o.kind === 'bridge' ? 14 : 2)));
  // Where the stream leaves the farm the fence wades through it. Ducks have been told.
  for (const z of [FULL.z0 - 0.5, FULL.z1 + 0.5]) for (const s of [-1, 1]) out.push({ part: 'fence', x: (z < 0 ? WEIR.n : WEIR.s) + s * (z < 0 ? 1 : 1.12), y: 0, z, rot: 0, tilt: s * 0.008, s: 1, sy: 1, v: rng.next() });
  // Loose stones: broken rows on the banks and a few kicked to the side of the paths. Ankle-high, no collision.
  const stone = (x: number, z: number, s: number): void => { out.push({ part: 'stone', x, y: -0.02, z, rot: rng.range(0, 6.28), tilt: 0, s, sy: 1, v: rng.next() }); };
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2 + rng.range(-0.06, 0.06), k = rng.range(1.0, 1.045), x = POND.x + Math.cos(a) * POND.rx * k, z = POND.z + Math.sin(a) * POND.rz * k;
    if (Math.sin(a * 3 + 1) + rng.range(-0.5, 0.5) > -0.25 && Math.abs(x - courseX(z)) > 2.2) stone(x, z, rng.range(0.45, 1.15));
  }
  // The duck pond got a ring of stones, and then somebody needed a few of them.
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * Math.PI * 2 + rng.range(-0.06, 0.06), k = rng.range(1.02, 1.07);
    if (Math.sin(a * 4 + 2) + rng.range(-0.5, 0.5) > -0.4) stone(DUCK_POND.x + Math.cos(a) * DUCK_POND.rx * k, DUCK_POND.z + Math.sin(a) * DUCK_POND.rz * k, rng.range(0.5, 1.2));
  }
  for (let i = 0; i < 500 && out.length < props + 180; i++) {
    const z = rng.range(PAINTED.z, PAINTED.z + PAINTED.d), x = courseX(z) + rng.range(1.5, 1.9) * (rng.chance(0.5) ? 1 : -1), s = shore(x, z);
    if (s > -0.1 && s < 0.35 && Math.sin(z * 1.3 + x) > 0 && !near(x, z)) stone(x, z, rng.range(0.35, 1));
  }
  for (let i = 0; i < 4200 && out.length < props + 350; i++) {
    const x = rng.range(FULL.x0, FULL.x1), z = rng.range(FULL.z0, FULL.z1), w = wear(x, z);
    if (w > 0.15 && w < 0.5 && shore(x, z) > 0.5 && !near(x, z)) stone(x, z, rng.range(0.25, 0.5));
  }
  return out;
}

const CX = 6, CZ = 5;

// ------------------------------------------------------------------ corn
/** Who pushes through the corn is out of sight, but not out of mind: a map of how restless it is, two cells to the metre, tiled over the farm. */
const PERIOD = 48, FINE = PERIOD * 2;
/** Corn nearer than so many metres dissolves, so that an animal between the rows can be seen by whoever is inside. 0 for the Farmer and in pictures: there, corn is corn. */
export const CLEAR = { value: 0 };

export class Rustle {
  private readonly data = new Uint8Array(FINE * FINE);
  private readonly now = new Float32Array(FINE * FINE);
  private readonly tex = new THREE.DataTexture(this.data, FINE, FINE, THREE.RedFormat);
  readonly mat: THREE.MeshLambertMaterial;
  private rows: FarmMap['colliders'] = [];
  private busy = false;

  constructor() {
    const t = this.tex;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mat.name = 'corn'; this.mat.defines = { ...this.mat.defines, SWAY_ATTR: '' };
    this.mat.onBeforeCompile = (s) => {
      patchPaint(s, 0.8, 0.6, 'corn');
      s.uniforms.uRustle = { value: t }; s.uniforms.uClear = CLEAR;
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uClear;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if ( uClear > 0.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) > smoothstep( uClear * 0.8, uClear * 1.12, length( vViewPosition ) ) ) discard;`);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uRustle;')
        // Each plant shakes in its own time, hardest at the top, and shows the pale side of its leaves.
        .replace('#include <project_vertex>', `{
  float stir = texture2D( uRustle, position.xz / ${PERIOD.toFixed(1)} ).r;
  if ( stir > 0.004 ) {
    float own = floor( position.x * 2.3 ) * 2.1 + floor( position.z * 1.7 ) * 1.3, high = position.y * ( 0.06 + position.y * 0.075 ) * stir;
    float beat = sin( uPaintTime * 15.0 + own );
    transformed.x += high * ( beat + 0.45 * sin( uPaintTime * 26.0 + own * 1.7 ) );
    transformed.z += high * 0.9 * sin( uPaintTime * 13.0 + own * 2.3 );
    transformed.y -= high * 0.35 * beat * beat;
    vColor.rgb *= 1.0 + stir * smoothstep( 0.5, 1.9, position.y ) * ( 0.3 + 0.36 * beat );
  }
}
#include <project_vertex>`);
    };
  }
  setMap(map: FarmMap): void { this.rows = map.colliders.filter((c) => c.soft); this.now.fill(0); this.busy = true; }
  /** Everybody may be on the list; only those between the plants matter, and only while they move. */
  set(list: readonly { x: number; z: number; speed: number }[]): void {
    for (const a of list) {
      if (!(a.speed > 0.12)) continue;
      const force = Math.min(1, 0.42 + a.speed * 0.22);
      if (!this.rows.some((c) => Math.abs((a.x - c.x) * c.cos - (a.z - c.z) * c.sin) < c.hw + 0.45 && Math.abs((a.x - c.x) * c.sin + (a.z - c.z) * c.cos) < c.hd + 0.45)) continue;
      const i = Math.floor(a.x * 2), j = Math.floor(a.z * 2);
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
        const d = Math.hypot((i + u + 0.5) / 2 - a.x, (j + v + 0.5) / 2 - a.z), f = force * smooth((1.15 - d) / 0.75);
        const c = (((j + v) % FINE + FINE) % FINE) * FINE + ((i + u) % FINE + FINE) % FINE;
        if (f > this.now[c]) this.now[c] = f;
      }
      this.busy = true;
    }
  }
  update(dt: number): void {
    if (!this.busy) return;
    const k = Math.exp(-dt * 2.6);
    let max = 0;
    for (let i = 0; i < this.now.length; i++) { const v = this.now[i]; if (v > max) max = v; this.data[i] = v * 255; this.now[i] = v < 0.01 ? 0 : v * k; }
    this.tex.needsUpdate = true; this.busy = max > 0;
  }
  dispose(): void { this.tex.dispose(); this.mat.dispose(); }
}

// ------------------------------------------------------------------ chunks
export interface StaticWorld {
  group: THREE.Group; tris: number; shade: THREE.DataTexture;
  /** Other crowns on the same trunks, other colours on everything that grows. Called with every change of season and every change of yard. */
  dress(s: Season): void;
}

/** What a chunk is made of: things that never change, then things that change colour, then crowns. */
interface Chunk {
  geo: THREE.BufferGeometry; pos: Float32Array; nor: Int8Array; col: Uint16Array; idx: Uint32Array;
  soft: { p: Placed; part: Part; v0: number }[]; trees: Placed[];
  /** Where the changing colours begin, where the crowns begin, and in the index too. */
  softV: number; crownV: number; crownI: number;
  /** Around everything but the crowns. */
  mid: THREE.Vector3; r: number;
}
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), sc = new THREE.Vector3();

/** Colours of one copy: each is mixed from a slightly different pot of paint, and stands in its own dirt. */
function wash(c: Chunk, p: Placed, K: ArrayLike<number>, v0: number): void {
  const { pos, col } = c, flat = FLAT.has(p.part), tone = 0.94 + p.v * 0.1, warm = ((p.v * 7) % 1 - 0.5) * 0.06, r = (1 + warm) * 65535, g = 65535, b = (1 - warm) * 65535;
  for (let i = 0, k = 0, a = v0 * 3 + 1, o = v0 * 4; k < K.length; i++, k += 3, a += 3, o += 4) {
    const y = pos[a], foot = flat || y > 0.5 ? tone : tone * (0.74 + 0.26 * smooth(y / 0.5));
    col[o] = Math.min(65535, K[k] * foot * r); col[o + 1] = Math.min(65535, K[k + 1] * foot * g); col[o + 2] = Math.min(65535, K[k + 2] * foot * b);
  }
}
/** How much wind each corner of a part catches. Asked for thousands of times, so it is worked out once. */
const winds = new WeakMap<ArrayLike<number>, Uint16Array>();
function windOf(P: ArrayLike<number>, sway: (y: number) => number): Uint16Array {
  let w = winds.get(P); if (!w) { w = new Uint16Array(P.length / 3); for (let i = 0; i < w.length; i++) w[i] = clamp(sway(P[i * 3 + 1]), 0, 1) * 65535; winds.set(P, w); }
  return w;
}
/** Sets one copy of something into its chunk. */
function stamp(c: Chunk, p: Placed, P: ArrayLike<number>, N: ArrayLike<number>, K: ArrayLike<number>, I: ArrayLike<number>, v0: number, i0: number): void {
  const { pos, nor, col, idx } = c, sway = SWAY[p.part], wind = sway && windOf(P, sway), wades = (p.part === 'fence' || p.part === 'fenceGap') && shore(p.x, p.z) < 1.5, n = 122 / p.s; // 122 and not 127: what stands a little taller than it was drawn has longer normals, and a byte that overflows points down.
  const [a0, a1, a2, , b0, b1, b2, , c0, c1, c2, , d0, d1, d2] = m.compose(at.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.tilt * 0.6, p.rot, p.tilt, 'YXZ')), sc.set(p.s, p.s * p.sy, p.s)).elements;
  for (let i = 0, k = 0, a = v0 * 3, b = v0 * 4; k < P.length; i++, k += 3, a += 3, b += 4) {
    const x = P[k], y = P[k + 1], z = P[k + 2], nx = N[k], ny = N[k + 1], nz = N[k + 2];
    pos[a] = a0 * x + b0 * y + c0 * z + d0; pos[a + 1] = a1 * x + b1 * y + c1 * z + d1; pos[a + 2] = a2 * x + b2 * y + c2 * z + d2;
    nor[b] = (a0 * nx + b0 * ny + c0 * nz) * n; nor[b + 1] = (a1 * nx + b1 * ny + c1 * nz) * n; nor[b + 2] = (a2 * nx + b2 * ny + c2 * nz) * n;
    col[b + 3] = wind ? wind[i] : 0;
  }
  wash(c, p, K, v0);
  if (wades) for (let k = 0, a = v0 * 3; k < P.length; k += 3, a += 3) if (P[k + 1] < 0.05) pos[a + 1] = groundY(pos[a], pos[a + 2]) - 0.05;
  for (let i = 0; i < I.length; i++) idx[i0 + i] = I[i] + v0;
}

/** One kit, one set of crowns, for every yard. */
const grown = new WeakMap<Kit, Woods>();

export function buildStatic(map: FarmMap, kit: Kit, sun: THREE.Vector3, corn: THREE.Material): StaticWorld {
  const placed = place(map);
  let trees = grown.get(kit); if (!trees) grown.set(kit, trees = new Woods(kit.get('tree'), Object.fromEntries(Woods.GROVE.map((n) => [n, kit.get(n)]))));
  const woods = trees, off = (p: Placed): number => Math.hypot(p.x - GATE.x, p.z - GATE.z), star = placed.filter((p) => p.part === 'tree').reduce<Placed | null>((s, p) => (s && off(s) < off(p) ? s : p), null);
  // The last three chunks are the two cornfields and the wheat.
  const cells: Placed[][] = Array.from({ length: CX * CZ + 3 }, () => []);
  for (const p of placed) {
    const i = clamp(Math.floor((p.x - FULL.x0) / (FULL.x1 - FULL.x0) * CX), 0, CX - 1), j = clamp(Math.floor((p.z - FULL.z0) / (FULL.z1 - FULL.z0) * CZ), 0, CZ - 1);
    cells[p.part === 'corn' ? CX * CZ + (p.z > 0 ? 0 : 1) : p.part === 'wheat' ? CX * CZ + 2 : j * CX + i].push(p);
  }
  // The greens of the season are written into the chunks, so nobody has to dye them.
  const shade = new Shade(sun), group = new THREE.Group(), mat = paintMaterial({ scale: 0.8, sway: 'attr', brush: 0.6, season: false }), chunks: Chunk[] = [];
  const part = (p: Placed): Part => woods.of(p.part)?.trunk ?? kit.get(p.part), crownOf = (s: Season) => (p: Placed): Leafage => woods.of(p.part)!.crown(s, p.v, p === star), oldCrown = (p: Placed): Leafage => woods.of(p.part)!.old;
  let fixed = 0;
  for (const [ci, cell] of cells.entries()) {
    if (!cell.length) continue;
    const soft = cell.filter((p) => coatOf(p.part, part(p), 'summer')), hard = cell.filter((p) => !soft.includes(p)), stand = cell.filter((p) => woods.of(p.part));
    let crownV = 0, crownI = 0, softV = 0;
    for (const p of cell) { const g = part(p).geo, n = g.attributes.position.count; crownV += n; crownI += g.index!.count; if (!soft.includes(p)) softV += n; }
    let nv = crownV, ni = crownI; for (const p of stand) { const r = woods.of(p.part)!.room(p.v, p === star); nv += r.verts; ni += r.index; }
    const c: Chunk = { geo: new THREE.BufferGeometry(), pos: new Float32Array(nv * 3), nor: new Int8Array(nv * 4), col: new Uint16Array(nv * 4), idx: new Uint32Array(ni), soft: [], trees: stand, softV, crownV, crownI, mid: new THREE.Vector3(), r: 0 };
    let v0 = 0, i0 = 0;
    for (const p of [...hard, ...soft]) {
      const g = part(p), a = g.geo.attributes, I = g.geo.index!.array;
      stamp(c, p, a.position.array, a.normal.array, a.color.array, I, v0, i0);
      if (p.part !== 'stone' || p.s > 0.6) shade.add(c.pos, c.idx, i0, I.length);
      if (v0 >= softV) c.soft.push({ p, part: g, v0 });
      v0 += a.position.count; i0 += I.length;
    }
    c.geo.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
    c.geo.setAttribute('normal', new THREE.BufferAttribute(c.nor, 4, true));
    c.geo.setAttribute('color', new THREE.BufferAttribute(c.col, 4, true));
    c.geo.setIndex(new THREE.BufferAttribute(c.idx, 1));
    const field = ci >= CX * CZ, mesh = new THREE.Mesh(c.geo, field ? corn : mat);
    mesh.name = field ? 'corn' : 'props'; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh); chunks.push(c);
    fixed += crownI / 3;
  }

  /** Puts a crown on every trunk of a chunk. Returns where its corners and its index end. */
  const plant = (c: Chunk, leaf: (p: Placed) => Leafage): readonly [verts: number, index: number] => {
    let v = c.crownV, i = c.crownI;
    for (const p of c.trees) { const l = leaf(p); stamp(c, p, l.P, l.N, l.K, l.I, v, i); v += l.P.length / 3; i += l.I.length; }
    return [v, i];
  };
  const shadeWith = (leaf: (p: Placed) => Leafage): Uint8Array<ArrayBuffer> => { const layer = shade.layer(); for (const c of chunks) shade.add(c.pos, c.idx, c.crownI, plant(c, leaf)[1] - c.crownI, layer); return shade.finish(layer); };
  const bare = shadeWith(crownOf('winter')), full = shadeWith(oldCrown), tex = shade.texture(full);
  // The full crowns are still on: the sphere around a chunk is the one it has always had. Only what sticks out of it later makes it grow.
  for (const c of chunks) {
    const end = c.crownV + c.trees.reduce((n, p) => n + oldCrown(p).P.length / 3, 0), box = new THREE.Box3().setFromArray(c.pos.subarray(0, end * 3)), r = reach(c.pos, 0, c.crownV, box.getCenter(c.mid));
    c.r = r; c.geo.boundingSphere = new THREE.Sphere(c.mid, r);
  }

  // The colours of the whole year are mixed while nobody is looking. After that a change of season is a matter of copying.
  for (const c of chunks) for (const o of c.soft) for (const s of SEASONS) coatOf(o.p.part, o.part, s);

  let now: Season | null = null;
  const world: StaticWorld = { group, tris: fixed, shade: tex, dress: (s) => {
    if (s === now) return;
    const was = now; now = s; world.tris = fixed;
    for (const c of chunks) {
      const { position, normal, color } = c.geo.attributes as Record<string, THREE.BufferAttribute>, index = c.geo.index!;
      for (const o of c.soft) wash(c, o.p, coatOf(o.p.part, o.part, s)!, o.v0);
      const [last, end] = plant(c, crownOf(s));
      c.geo.boundingSphere!.radius = Math.max(c.r, reach(c.pos, c.crownV, last, c.mid));
      c.geo.setDrawRange(0, end); world.tris += (end - c.crownI) / 3;
      if (last > c.softV) send(color, c.softV * 4, last * 4);
      if (last > c.crownV) { send(position, c.crownV * 3, last * 3); send(normal, c.crownV * 4, last * 4); send(index, c.crownI, end); }
    }
    // Bare boughs let the sun through, on the ground far away as well.
    if (was === null || (was === 'winter') !== (s === 'winter')) { tex.image.data = s === 'winter' ? bare : full; tex.needsUpdate = true; }
  } };
  return world;
}
/** How far the corners from a to b are from the middle. */
function reach(pos: Float32Array, a: number, b: number, o: THREE.Vector3): number { let r = 0; for (let i = a * 3; i < b * 3; i += 3) r = Math.max(r, (pos[i] - o.x) ** 2 + (pos[i + 1] - o.y) ** 2 + (pos[i + 2] - o.z) ** 2); return Math.sqrt(r); }
/** Only what has changed goes to the graphics card. */
function send(a: THREE.BufferAttribute, from: number, to: number): void { a.clearUpdateRanges(); a.addUpdateRange(from, to - from); a.needsUpdate = true; }

/** Software-rasterised ground mask. R: shadow along the sun, G: what stands right above the ground. */
class Shade {
  private readonly w = 1280;
  private readonly h = Math.round(this.w * PAINTED.d / PAINTED.w);
  private readonly s = this.w / PAINTED.w;
  private readonly sun8 = new Uint8Array(this.w * this.h);
  private readonly low8 = new Uint8Array(this.w * this.h);
  private readonly kx: number;
  private readonly kz: number;
  constructor(sun: THREE.Vector3) { this.kx = sun.x / sun.y; this.kz = sun.z / sun.y; }

  /** What throws its shadow all year, to draw the crowns of one season on top. */
  layer(): Uint8Array<ArrayBuffer> { return this.sun8.slice(); }
  add(pos: Float32Array, idx: Uint32Array, from: number, n: number, sun8 = this.sun8): void {
    const { kx, kz, s } = this;
    const X = (i: number, k: number): number => (pos[i] - k * pos[i + 1] - PAINTED.x) * s, Z = (i: number, k: number): number => (pos[i + 2] - k * pos[i + 1] - PAINTED.z) * s;
    for (let i = from; i < from + n; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      this.tri(sun8, X(a, kx), Z(a, kz), X(b, kx), Z(b, kz), X(c, kx), Z(c, kz));
      if (Math.min(pos[a + 1], pos[b + 1], pos[c + 1]) < 0.35) this.tri(this.low8, X(a, 0), Z(a, 0), X(b, 0), Z(b, 0), X(c, 0), Z(c, 0));
    }
  }
  private tri(buf: Uint8Array, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    const { w, h } = this;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area < 0) { let t = bx; bx = cx; cx = t; t = by; by = cy; cy = t; }
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) + 0.5));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) + 0.5));
    // Most of them are crumbs: a leaf is smaller than a pixel.
    if (x1 - x0 < 3 && y1 - y0 < 3) { const x = (ax + bx + cx) / 3 | 0, y = (ay + by + cy) / 3 | 0; if (x >= 0 && x < w && y >= 0 && y < h) buf[y * w + x] = 255; return; }
    // Half-pixel slack keeps thin rails from falling between pixel centres.
    const e0 = -0.5 * (Math.abs(bx - ax) + Math.abs(by - ay)), e1 = -0.5 * (Math.abs(cx - bx) + Math.abs(cy - by)), e2 = -0.5 * (Math.abs(ax - cx) + Math.abs(ay - cy));
    for (let y = y0; y <= y1; y++) for (let x = x0, o = y * w + x0; x <= x1; x++, o++) {
      const px = x + 0.5, py = y + 0.5;
      if ((bx - ax) * (py - ay) - (by - ay) * (px - ax) >= e0 && (cx - bx) * (py - by) - (cy - by) * (px - bx) >= e1 && (ax - cx) * (py - cy) - (ay - cy) * (px - cx) >= e2) buf[o] = 255;
    }
  }
  private blur(src: Uint8Array, r: number): Uint8Array {
    const { w, h } = this;
    for (const [n, m, step, line] of [[h, w, 1, w], [w, h, w, 1]] as const) {
      const row = new Uint8Array(m);
      for (let j = 0; j < n; j++) {
        const o = j * line;
        for (let i = 0; i < m; i++) row[i] = src[o + i * step];
        let sum = row[0] * (r + 1);
        for (let i = 0; i < r; i++) sum += row[i];
        for (let i = 0; i < m; i++) {
          sum += row[Math.min(m - 1, i + r)] - row[Math.max(0, i - r - 1)];
          src[o + i * step] = sum / (2 * r + 1);
        }
      }
    }
    return src;
  }
  private foot: Uint8Array | null = null;
  finish(layer: Uint8Array): Uint8Array<ArrayBuffer> {
    const a = this.blur(layer, 2), b = this.foot ??= this.blur(this.blur(this.low8, 2), 3), out = new Uint8Array(this.w * this.h * 2);
    for (let i = 0; i < a.length; i++) { out[i * 2] = a[i]; out[i * 2 + 1] = Math.min(255, b[i] * 1.35); }
    return out;
  }
  texture(data: Uint8Array<ArrayBuffer>): THREE.DataTexture {
    const t = new THREE.DataTexture(data, this.w, this.h, THREE.RGFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }
}
