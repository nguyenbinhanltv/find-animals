// Merges every static prop into a few spatial chunks and bakes the sun's shade onto the ground.
import * as THREE from 'three';
import type { FarmMap, Kind } from '../../shared/map.ts';
import { clamp, Rng, smooth } from '../../shared/math.ts';
import type { Kit, PartName } from './farm-kit.ts';
import { PAINTED, pondD, wear } from './ground.ts';
import { paintMaterial } from './paint.ts';

interface Placed { part: PartName; x: number; y: number; z: number; rot: number; tilt: number; s: number; sy: number; v: number }

/** Props that stand perfectly straight; everything else leans a touch. */
const PLUMB = new Set<PartName>(['barn', 'coop', 'gate', 'waterTower', 'silo', 'well', 'trough', 'coopTray']);
/** How much wind a vertex at height y catches, in units of 10 cm. */
const SWAY: Partial<Record<PartName, (y: number) => number>> = {
  tree: (y) => smooth((y - 1.2) / 3) * 0.6, bush: (y) => y * 0.25, hedge: (y) => y * 0.1,
  sunflowers: (y) => Math.min(1, y * y * 0.26), scarecrow: (y) => y * 0.1,
};

function place(map: FarmMap): Placed[] {
  const rng = new Rng(77);
  const out: Placed[] = map.objects.map((o) => {
    const k = PLUMB.has(o.kind) ? 0 : 1, r = new Rng(o.v * 7919 + 13);
    const lean = o.kind === 'fence' || o.kind === 'fenceGap' ? 0.01 : 0.02;
    return { part: o.kind as Kind, x: o.x, y: 0, z: o.z, rot: o.rot, tilt: k * r.range(-lean, lean), s: 1, sy: 1 + k * r.range(-0.03, 0.03), v: r.next() };
  });
  // Loose stones: a broken ring on the pond bank and a few kicked to the side of the paths. Ankle-high, no collision.
  const stone = (x: number, z: number, s: number): void => { out.push({ part: 'stone', x, y: -0.02, z, rot: rng.range(0, 6.28), tilt: 0, s, sy: 1, v: rng.next() }); };
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2 + rng.range(-0.06, 0.06), k = rng.range(1.0, 1.045);
    if (Math.sin(a * 3 + 1) + rng.range(-0.5, 0.5) > -0.25) stone(15.5 + Math.cos(a) * 6.4 * k, 2 + Math.sin(a) * 5 * k, rng.range(0.45, 1.15));
  }
  for (let i = 0; i < 900 && out.length < map.objects.length + 90; i++) {
    const x = rng.range(-29, 29), z = rng.range(-23, 23), w = wear(x, z);
    if (w > 0.15 && w < 0.5 && pondD(x, z) > 1.1 && !map.objects.some((o) => (o.kind === 'barn' ? Math.abs(x - o.x) < 7 && Math.abs(z - o.z) < 6 : (x - o.x) ** 2 + (z - o.z) ** 2 < 1.7))) stone(x, z, rng.range(0.25, 0.5));
  }
  return out;
}

const CX = 4, CZ = 3;

export interface StaticWorld { group: THREE.Group; tris: number; shade: THREE.DataTexture }

export function buildStatic(map: FarmMap, kit: Kit, sun: THREE.Vector3): StaticWorld {
  const placed = place(map);
  const cells: Placed[][] = Array.from({ length: CX * CZ }, () => []);
  for (const p of placed) {
    const i = clamp(Math.floor((p.x + 30) / 60 * CX), 0, CX - 1), j = clamp(Math.floor((p.z + 24) / 48 * CZ), 0, CZ - 1);
    cells[j * CX + i].push(p);
  }
  const shade = new Shade(sun), group = new THREE.Group(), mat = paintMaterial({ scale: 0.8, sway: 'attr', brush: 0.6 });
  let tris = 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const cell of cells) {
    if (!cell.length) continue;
    let nv = 0, ni = 0;
    for (const p of cell) { const g = kit.get(p.part).geo; nv += g.attributes.position.count; ni += g.index!.count; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 4), idx = new Uint32Array(ni);
    let v0 = 0, i0 = 0;
    for (const p of cell) {
      const g = kit.get(p.part).geo, P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, I = g.index!.array;
      m.compose(at.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.tilt * 0.6, p.rot, p.tilt, 'YXZ')), sc.set(p.s, p.s * p.sy, p.s));
      const t = m.elements, count = P.length / 3, sway = SWAY[p.part];
      // Each copy is mixed from a slightly different pot of paint.
      const tone = 0.94 + p.v * 0.1, warm = ((p.v * 7) % 1 - 0.5) * 0.06;
      for (let i = 0; i < count; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = (v0 + i) * 3, b = (v0 + i) * 4;
        pos[a] = t[0] * x + t[4] * y + t[8] * z + t[12];
        const wy = pos[a + 1] = t[1] * x + t[5] * y + t[9] * z + t[13];
        pos[a + 2] = t[2] * x + t[6] * y + t[10] * z + t[14];
        const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
        nor[b] = (t[0] * nx + t[4] * ny + t[8] * nz) / p.s * 126; nor[b + 1] = (t[1] * nx + t[5] * ny + t[9] * nz) / p.s * 126; nor[b + 2] = (t[2] * nx + t[6] * ny + t[10] * nz) / p.s * 126;
        const foot = tone * (0.74 + 0.26 * smooth(wy / 0.5));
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
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'props'; mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    group.add(mesh);
    tris += ni / 3;
  }
  return { group, tris, shade: shade.finish() };
}

/** Software-rasterised ground mask. R: shadow along the sun, G: what stands right above the ground. */
class Shade {
  private readonly w = 1024;
  private readonly h = Math.round(1024 * PAINTED.d / PAINTED.w);
  private readonly s = 1024 / PAINTED.w;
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
    const a = this.blur(this.blur(this.sun8, 1), 1), b = this.blur(this.blur(this.low8, 5), 4);
    const out = new Uint8Array(this.w * this.h * 2);
    for (let i = 0; i < a.length; i++) { out[i * 2] = a[i]; out[i * 2 + 1] = b[i]; }
    const t = new THREE.DataTexture(out, this.w, this.h, THREE.RGFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }
}
