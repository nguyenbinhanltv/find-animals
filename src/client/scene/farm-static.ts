// Merges every static prop into spatial chunks, bakes the sun's shade onto the ground, and keeps the corn apart, because corn talks.
import * as THREE from 'three';
import { FULL, POND, type FarmMap, type Kind } from '../../shared/map.ts';
import { clamp, Rng, smooth } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import type { Kit, PartName } from './farm-kit.ts';
import { LIVE } from './farm-props.ts';
import { courseX, groundY, PAINTED, shore, wear } from './ground.ts';
import { paintMaterial, patchPaint } from './paint.ts';

interface Placed { part: PartName; x: number; y: number; z: number; rot: number; tilt: number; s: number; sy: number; v: number }

/** Props that stand perfectly straight; everything else leans a touch. */
const PLUMB = new Set<PartName>(['barn', 'coop', 'gate', 'waterTower', 'silo', 'well', 'trough', 'coopTray', 'bridge', 'windmill', 'stallRed', 'stallBlue', 'watchtower', 'shed', 'sideGate', 'carrotBed', 'tractor', 'burrow', 'bellPost', 'pinwheel', 'bowl', 'cushion', 'nest']);
/** Too low to have a dark foot. */
const FLAT = new Set<PartName>(['bridge', 'nest', 'bowl', 'cushion', 'carrotBed']);
/** Round things sink into the grass a little, or they hover over their own shadow. */
const SINK: Partial<Record<PartName, number>> = { pumpkin: 0.045, bush: 0.07, haystack: 0.03 };
/** How much wind a vertex at height y catches, in units of 10 cm. */
const SWAY: Partial<Record<PartName, (y: number) => number>> = {
  tree: (y) => smooth((y - 1.2) / 3) * 0.6, bush: (y) => y * 0.25, hedge: (y) => y * 0.1,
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
  for (const z of [FULL.z0 - 0.5, FULL.z1 + 0.5]) for (const s of [-1, 1]) out.push({ part: 'fence', x: (z < 0 ? 25 : 16.25) + s * (z < 0 ? 1 : 1.12), y: 0, z, rot: 0, tilt: s * 0.008, s: 1, sy: 1, v: rng.next() });
  // Loose stones: broken rows on the banks and a few kicked to the side of the paths. Ankle-high, no collision.
  const stone = (x: number, z: number, s: number): void => { out.push({ part: 'stone', x, y: -0.02, z, rot: rng.range(0, 6.28), tilt: 0, s, sy: 1, v: rng.next() }); };
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2 + rng.range(-0.06, 0.06), k = rng.range(1.0, 1.045), x = POND.x + Math.cos(a) * POND.rx * k, z = POND.z + Math.sin(a) * POND.rz * k;
    if (Math.sin(a * 3 + 1) + rng.range(-0.5, 0.5) > -0.25 && Math.abs(x - courseX(z)) > 2.2) stone(x, z, rng.range(0.45, 1.15));
  }
  for (let i = 0; i < 400 && out.length < props + 130; i++) {
    const z = rng.range(-46, 46), x = courseX(z) + rng.range(1.5, 1.9) * (rng.chance(0.5) ? 1 : -1), s = shore(x, z);
    if (s > -0.1 && s < 0.35 && Math.sin(z * 1.3 + x) > 0 && !near(x, z)) stone(x, z, rng.range(0.35, 1));
  }
  for (let i = 0; i < 2600 && out.length < props + 250; i++) {
    const x = rng.range(FULL.x0, FULL.x1), z = rng.range(FULL.z0, FULL.z1), w = wear(x, z);
    if (w > 0.15 && w < 0.5 && shore(x, z) > 0.5 && !near(x, z)) stone(x, z, rng.range(0.25, 0.5));
  }
  return out;
}

const CX = 5, CZ = 4;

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
  /** Other crowns on the same trunks. Called with every change of season and every change of yard. */
  dress(s: Season): void;
}

export function buildStatic(map: FarmMap, kit: Kit, sun: THREE.Vector3, corn: THREE.Material): StaticWorld {
  const placed = place(map);
  // The last two chunks are the two cornfields.
  const cells: Placed[][] = Array.from({ length: CX * CZ + 2 }, () => []);
  for (const p of placed) {
    const i = clamp(Math.floor((p.x - FULL.x0) / (FULL.x1 - FULL.x0) * CX), 0, CX - 1), j = clamp(Math.floor((p.z - FULL.z0) / (FULL.z1 - FULL.z0) * CZ), 0, CZ - 1);
    cells[p.part === 'corn' ? CX * CZ + (p.z > 0 ? 0 : 1) : j * CX + i].push(p);
  }
  const shade = new Shade(sun), group = new THREE.Group(), mat = paintMaterial({ scale: 0.8, sway: 'attr', brush: 0.6 });
  let tris = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const [ci, cell] of cells.entries()) {
    if (!cell.length) continue;
    let nv = 0, ni = 0;
    for (const p of cell) { const g = kit.get(p.part).geo; nv += g.attributes.position.count; ni += g.index!.count; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), idx = new Uint32Array(ni);
    let v0 = 0, i0 = 0;
    for (const p of cell) {
      const g = kit.get(p.part).geo, P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, I = g.index!.array;
      m.compose(at.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.tilt * 0.6, p.rot, p.tilt, 'YXZ')), sc.set(p.s, p.s * p.sy, p.s));
      const t = m.elements, count = P.length / 3, sway = SWAY[p.part], flat = FLAT.has(p.part), wades = (p.part === 'fence' || p.part === 'fenceGap') && shore(p.x, p.z) < 1.5;
      // Each copy is mixed from a slightly different pot of paint.
      const tone = 0.94 + p.v * 0.1, warm = ((p.v * 7) % 1 - 0.5) * 0.06;
      for (let i = 0; i < count; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = (v0 + i) * 3, b = (v0 + i) * 4;
        pos[a] = t[0] * x + t[4] * y + t[8] * z + t[12];
        const wy = pos[a + 1] = t[1] * x + t[5] * y + t[9] * z + t[13];
        pos[a + 2] = t[2] * x + t[6] * y + t[10] * z + t[14];
        if (wades && y < 0.05) pos[a + 1] = groundY(pos[a], pos[a + 2]) - 0.05;
        const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        // 122 and not 127: what stands a little taller than it was drawn has longer normals, and a byte that overflows points down.
        nor[b] = (t[0] * nx + t[4] * ny + t[8] * nz) / p.s * 122; nor[b + 1] = (t[1] * nx + t[5] * ny + t[9] * nz) / p.s * 122; nor[b + 2] = (t[2] * nx + t[6] * ny + t[10] * nz) / p.s * 122;
        const foot = flat ? tone : tone * (0.74 + 0.26 * smooth(wy / 0.5));
        col[b] = clamp(K[i * 3] * foot * (1 + warm), 0, 1) * 65535; col[b + 1] = clamp(K[i * 3 + 1] * foot, 0, 1) * 65535; col[b + 2] = clamp(K[i * 3 + 2] * foot * (1 - warm), 0, 1) * 65535;
        col[b + 3] = sway ? clamp(sway(y), 0, 1) * 65535 : 0;
      }
      for (let i = 0; i < I.length; i++) idx[i0 + i] = I[i] + v0;
      if (p.part !== 'stone' || p.s > 0.6) shade.add(pos, idx, i0, I.length);
      v0 += count; i0 += I.length;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const field = ci >= CX * CZ, mesh = new THREE.Mesh(geo, field ? corn : mat);
    mesh.name = field ? 'corn' : 'props'; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    tris += ni / 3;
  }
  return { group, tris, shade: shade.finish(), dress: () => { /* to come */ } };
}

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

  add(pos: Float32Array, idx: Uint32Array, from: number, n: number): void {
    const { kx, kz, s } = this;
    const X = (i: number, k: number): number => (pos[i] - k * pos[i + 1] - PAINTED.x) * s, Z = (i: number, k: number): number => (pos[i + 2] - k * pos[i + 1] - PAINTED.z) * s;
    for (let i = from; i < from + n; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      this.tri(this.sun8, X(a, kx), Z(a, kz), X(b, kx), Z(b, kz), X(c, kx), Z(c, kz));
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
  finish(): THREE.DataTexture {
    const a = this.blur(this.sun8, 2), b = this.blur(this.blur(this.low8, 2), 3);
    const out = new Uint8Array(this.w * this.h * 2);
    for (let i = 0; i < a.length; i++) { out[i * 2] = a[i]; out[i * 2 + 1] = Math.min(255, b[i] * 1.35); }
    const t = new THREE.DataTexture(out, this.w, this.h, THREE.RGFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }
}
