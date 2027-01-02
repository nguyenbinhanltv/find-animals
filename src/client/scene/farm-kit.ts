// Turns the nodes of the three kits into plain geometry, and carves a wooden stand-in for any node that is missing.
import * as THREE from 'three';
import { KINDS, type Kind, type KindDef } from '../../shared/map.ts';
import { Rng, TAU } from '../../shared/math.ts';

export type ExtraPart = 'grassTuft' | 'flower' | 'reed' | 'lilypad' | 'stone' | 'farmhouse' | 'hillTree' | 'weathervane' | 'pole' | 'lupine'
  // Seen from fifteen metres and more.
  | 'church' | 'townHouse1' | 'townHouse2' | 'roundBale' | 'farCow' | 'farSheep' | 'horseCart' | 'balloon';
export type PartName = Kind | ExtraPart;
/** Always indexed, with float position, normal and colour (linear). Origin at the ground under the centre. */
export interface Part { geo: THREE.BufferGeometry; tris: number; box: THREE.Box3; real: boolean }

const C = {
  red: '#A8402F', redDark: '#7E2C25', roof: '#8A3530', cream: '#F0E2C2', wood: '#B9834C', woodLight: '#D2A169', woodDark: '#7C5634', grey: '#9A8468',
  turq: '#43A59C', turqDark: '#2F7C78', yellow: '#E8B13A', yellowDark: '#B97F26', hay: '#DDB55A', hayDark: '#B38A3D', hayLight: '#EFD07F',
  grass: '#8C9556', leaf: '#74834A', leafDark: '#516238', leafLight: '#98A25B', dirt: '#C79D6C', stone: '#A79C8A', stoneDark: '#7B7265',
  metal: '#8D9492', ink: '#2B211B', white: '#F6EEDD', orange: '#DE8A35', pumpkin: '#D9772E', sun: '#EDB735', plaid: '#B6493B', skin: '#DDA27C', denim: '#4F6E86', straw: '#E0BC68',
  glass: '#B9CFC4', glassDark: '#9DB9AE', lavender: '#8F7BB8', lavenderLight: '#AC9ACD', bloom: '#8EA4CC', bloomLight: '#B9C3E2',
} as const;
type Col = keyof typeof C;

/** Collects coloured primitives into one geometry. */
export class Carver {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly rng: Rng;
  constructor(seed = 5) { this.rng = new Rng(seed); }

  add(geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, wobble = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (wobble) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const h = Math.sin(p.getX(i) * 7.3 + p.getY(i) * 3.1 + 1) * Math.cos(p.getZ(i) * 6.7 - p.getY(i) * 4.3);
        p.setXYZ(i, p.getX(i) * (1 + h * wobble), p.getY(i) * (1 + h * wobble * 0.6), p.getZ(i) * (1 + h * wobble));
      }
      g.computeVertexNormals();
    }
    this.m.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    g.applyMatrix4(this.m);
    const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(color), k = this.rng.range(0.93, 1.05);
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y, h = Math.max(0.01, g.boundingBox!.max.y - y0);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      const s = k * (0.8 + 0.22 * (p.getY(i) - y0) / h) * (0.94 + 0.06 * n.getY(i));
      this.col.push(c.r * s, c.g * s, c.b * s);
    }
    g.dispose();
    return this;
  }
  box(w: number, h: number, d: number, c: Col, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this { return this.add(new THREE.BoxGeometry(w, h, d), C[c], x, y, z, rx, ry, rz); }
  cyl(r0: number, r1: number, h: number, c: Col, x: number, y: number, z: number, seg = 12, rx = 0, rz = 0): this { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), C[c], x, y, z, rx, 0, rz); }
  ball(r: number, c: Col, x: number, y: number, z: number, sy = 1, wobble = 0.06, seg = 10): this {
    return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)).scale(1, sy, 1), C[c], x, y, z, 0, 0, 0, wobble);
  }
  done(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(Array.from({ length: this.pos.length / 3 }, (_, i) => i));
    return g;
  }
}

function standIn(name: PartName): THREE.BufferGeometry {
  const k = new Carver(name.length * 31 + name.charCodeAt(0));
  switch (name) {
    case 'fence': case 'fenceGap':
      for (const x of [-0.95, 0.95]) k.box(0.13, 1.05, 0.13, 'wood', x, 0.52, 0);
      k.box(2, 0.13, 0.06, 'woodLight', 0, 0.9, 0.05, 0, 0, 0.015).box(2, 0.13, 0.06, 'wood', 0, 0.56, 0.05, 0, 0, -0.02);
      if (name === 'fence') k.box(2, 0.13, 0.06, 'woodDark', 0, 0.22, 0.05);
      break;
    case 'hedge': for (let i = 0; i < 6; i++) k.ball(0.72, i % 2 ? 'leaf' : 'leafDark', -1.7 + i * 0.68, 0.72, (i % 2) * 0.12 - 0.06, 1.05, 0.08); break;
    case 'haystack': k.cyl(1.35, 1.62, 1.3, 'hay', 0, 0.65, 0, 16).ball(1.42, 'hayLight', 0, 1.3, 0, 0.98, 0.04, 16).cyl(0.06, 0.06, 0.5, 'woodDark', 0, 2.85, 0, 6); break;
    case 'bale': k.box(1.28, 0.6, 0.73, 'hay', 0, 0.3, 0).box(0.05, 0.62, 0.75, 'hayDark', -0.3, 0.31, 0).box(0.05, 0.62, 0.75, 'hayDark', 0.3, 0.31, 0); break;
    case 'baleStack': k.box(1.26, 0.6, 0.76, 'hay', -0.65, 0.3, 0).box(1.26, 0.6, 0.76, 'hayLight', 0.65, 0.3, 0.02).box(1.28, 0.6, 0.74, 'hay', 0.05, 0.92, 0, 0, 0.06); break;
    case 'trough': k.box(2.2, 0.08, 0.5, 'hayLight', 0, 0.3, 0).box(2.2, 0.36, 0.07, 'wood', 0, 0.24, 0.3, 0.2).box(2.2, 0.36, 0.07, 'wood', 0, 0.24, -0.3, -0.2).box(0.1, 0.42, 0.66, 'woodDark', -1, 0.21, 0).box(0.1, 0.42, 0.66, 'woodDark', 1, 0.21, 0); break;
    case 'coopTray': k.box(1.5, 0.1, 0.4, 'wood', 0, 0.05, 0).box(1.4, 0.06, 0.3, 'hayLight', 0, 0.1, 0); break;
    case 'bucket': k.cyl(0.24, 0.19, 0.36, 'metal', 0, 0.18, 0).cyl(0.21, 0.21, 0.02, 'turqDark', 0, 0.33, 0); break;
    case 'barrel': k.cyl(0.31, 0.36, 0.48, 'wood', 0, 0.71, 0).cyl(0.36, 0.31, 0.48, 'wood', 0, 0.24, 0).cyl(0.375, 0.375, 0.06, 'metal', 0, 0.47, 0); break;
    case 'crates': k.box(0.8, 0.75, 0.9, 'woodLight', -0.33, 0.375, 0).box(0.66, 0.7, 0.85, 'wood', 0.42, 0.35, 0).box(0.75, 0.7, 0.8, 'wood', -0.05, 1.1, 0, 0, 0.15); break;
    case 'well': k.cyl(0.85, 0.9, 0.8, 'stone', 0, 0.4, 0, 14).cyl(0.62, 0.62, 0.05, 'ink', 0, 0.8, 0).box(0.1, 1.7, 0.1, 'wood', -0.75, 1.3, 0).box(0.1, 1.7, 0.1, 'wood', 0.75, 1.3, 0).box(2, 0.08, 0.9, 'roof', 0, 2.25, 0.36, 0.7).box(2, 0.08, 0.9, 'roof', 0, 2.25, -0.36, -0.7); break;
    case 'tree': k.cyl(0.2, 0.32, 2, 'woodDark', 0, 1, 0, 8).ball(1.5, 'leaf', 0, 3, 0, 0.85, 0.1, 12).ball(1, 'leafLight', 0.7, 3.7, 0.3, 0.85, 0.1).ball(1.05, 'leafDark', -0.75, 2.6, -0.3, 0.8, 0.1); break;
    case 'hillTree': k.cyl(0.15, 0.2, 1, 'woodDark', 0, 0.5, 0, 5).ball(1, 'leafDark', 0, 1.9, 0, 1.3, 0.1, 7); break;
    case 'bush': k.ball(0.55, 'leaf', 0, 0.45, 0, 0.9, 0.1).ball(0.35, 'leafLight', 0.25, 0.65, 0.2, 0.9, 0.1).ball(0.35, 'leafDark', -0.28, 0.4, -0.2, 0.9, 0.1); break;
    case 'sunflowers': for (let i = 0; i < 7; i++) { const x = -1.8 + i * 0.6, h = 1.35 + (i * 37 % 5) * 0.08; k.cyl(0.03, 0.04, h, 'leafDark', x, h / 2, 0, 5).cyl(0.22, 0.18, 0.05, 'sun', x, h, 0.06, 9, 1.3).cyl(0.1, 0.1, 0.07, 'woodDark', x, h, 0.07, 8, 1.3).ball(0.2, 'leaf', x + 0.12, h * 0.45, 0.05, 0.4, 0.1, 6).ball(0.2, 'leaf', x - 0.13, h * 0.3, -0.05, 0.4, 0.1, 6); } break;
    case 'pumpkin': k.ball(0.3, 'pumpkin', 0, 0.22, 0, 0.75, 0.05, 12).cyl(0.03, 0.05, 0.14, 'leafDark', 0, 0.48, 0, 5); break;
    case 'woodpile': for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) k.cyl(0.18, 0.18, 0.8, (i + r) % 2 ? 'wood' : 'woodLight', -0.95 + r * 0.19 + i * 0.38, 0.18 + r * 0.33, 0, 8, Math.PI / 2); break;
    case 'coop':
      k.box(3.2, 1.5, 2.3, 'cream', 0, 1.1, 0).box(3.5, 0.1, 1.6, 'roof', 0, 2.15, 0.62, 0.55).box(3.5, 0.1, 1.6, 'roof', 0, 2.15, -0.62, -0.55).box(0.6, 0.7, 0.06, 'ink', 0.6, 0.8, 1.17);
      for (const x of [-1.4, 1.4]) for (const z of [-0.95, 0.95]) k.box(0.15, 0.5, 0.15, 'woodDark', x, 0.25, z);
      break;
    case 'scarecrow': k.cyl(0.04, 0.05, 2, 'woodDark', 0, 1, 0, 6).box(1.3, 0.07, 0.07, 'woodDark', 0, 1.35, 0).box(0.55, 0.6, 0.25, 'plaid', 0, 1.15, 0).ball(0.2, 'straw', 0, 1.68, 0, 1, 0.05).cyl(0.16, 0.34, 0.14, 'hayDark', 0, 1.86, 0, 9); break;
    case 'gate':
      for (const x of [-2.9, 2.9]) k.box(0.34, 3.7, 0.34, 'wood', x, 1.85, 0).box(0.46, 0.14, 0.46, 'woodDark', x, 3.76, 0);
      k.box(6.5, 0.24, 0.26, 'woodDark', 0, 3.45, 0).box(4.6, 1.15, 0.12, 'woodLight', 0, 2.75, 0.02, 0, 0, 0.012);
      for (const x of [-1.7, 1.7]) k.box(0.05, 0.3, 0.05, 'metal', x, 3.3, 0.02);
      break;
    case 'barn': {
      const def: KindDef = KINDS.barn;
      for (const [x, z, w, d, h] of def.boxes!) k.box(w, h, d, h > 2 ? 'red' : 'wood', x, h / 2, z);
      k.box(0.3, 0.9, 3, 'red', 5.85, 2.95, 0).box(2.4, 0.9, 0.3, 'red', 0, 2.95, -4.85);
      for (const z of [-1.6, 1.6]) k.box(0.1, 2.6, 0.2, 'cream', 6.02, 1.3, z);
      k.box(0.1, 0.2, 3.4, 'cream', 6.02, 2.6, 0);
      for (const s of [-1, 1]) k.box(12.8, 0.16, 6.3, 'roof', 0, 4.95, s * 2.7, s * 0.56);
      for (const x of [-5.85, 5.85]) for (let i = 0; i < 6; i++) k.box(0.28, 0.56, 9.6 - i * 1.7, 'red', x, 3.66 + i * 0.53, 0);
      break;
    }
    case 'waterTower':
      for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) k.cyl(0.12, 0.16, 6, 'woodDark', x, 3, z, 6, z * 0.03, -x * 0.03);
      k.cyl(2.3, 2.3, 0.2, 'wood', 0, 6, 0, 16).cyl(2, 2.05, 3, 'turq', 0, 7.6, 0, 16).cyl(0.1, 2.35, 1.3, 'turqDark', 0, 9.75, 0, 16);
      break;
    case 'silo': k.cyl(2, 2, 9, 'stone', 0, 4.5, 0, 16).ball(2.05, 'metal', 0, 9, 0, 0.7, 0, 14); break;
    case 'greenhouse':
      k.box(5.1, 0.55, 3.7, 'stone', 0, 0.27, 0).box(5, 1.5, 3.6, 'glass', 0, 1.3, 0);
      for (const s of [-1, 1]) k.box(5.1, 0.06, 2.25, 'glassDark', 0, 2.55, s * 0.92, s * 0.6);
      for (const x of [-2.52, 2.52]) for (let i = 0; i < 4; i++) k.box(0.05, 0.3, 3.3 - i * 0.95, 'glass', x * 0.99, 2.18 + i * 0.28, 0);
      for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) k.box(0.07, 1.55, 0.07, 'white', -2.5 + i, 1.3, s * 1.82).box(0.07, 0.07, 2.3, 'white', -2.5 + i, 2.59, s * 0.92, s * 0.6);
      for (const s of [-1, 1]) k.box(5.15, 0.09, 0.09, 'white', 0, 2.05, s * 1.83).box(0.08, 2, 0.95, 'white', s * 2.54, 1, 0).box(0.1, 1.5, 0.7, 'glassDark', s * 2.55, 1.15, 0);
      k.box(5.2, 0.12, 0.14, 'white', 0, 3.2, 0);
      break;
    case 'logShed':
      k.box(5.1, 2.3, 0.12, 'wood', 0, 1.15, -1.8).box(0.12, 2.3, 3.6, 'woodDark', -2.5, 1.15, 0).box(0.12, 2.3, 3.6, 'woodDark', 2.5, 1.15, 0).box(5.7, 0.12, 4.4, 'roof', 0, 2.72, 0.05, 0.16);
      for (const x of [-2.45, 0, 2.45]) k.box(0.18, 2.95, 0.18, 'wood', x, 1.47, 1.75);
      for (let r = 0; r < 6; r++) for (let i = 0; i < 13; i++) k.cyl(0.18, 0.18, 2.9, (i * 3 + r) % 4 ? 'woodLight' : 'wood', -2.2 + i * 0.365 + (r % 2) * 0.1, 0.19 + r * 0.33, 0, 6, Math.PI / 2);
      break;
    case 'pump': k.box(1.1, 0.5, 0.75, 'stone', 0.18, 0.25, 0).box(0.9, 0.04, 0.55, 'turqDark', 0.18, 0.47, 0).cyl(0.09, 0.12, 1.15, 'turq', -0.55, 0.57, 0, 9).ball(0.13, 'turq', -0.55, 1.18, 0, 0.9, 0, 8).box(0.42, 0.07, 0.07, 'turq', -0.34, 0.98, 0, 0, 0, -0.2).box(0.62, 0.05, 0.05, 'metal', -0.72, 1.3, 0, 0, 0.3, 0.5); break;
    case 'milkCans':
      k.box(1.5, 0.08, 0.85, 'woodLight', 0, 0.3, 0); for (const x of [-0.65, 0.65]) k.box(0.1, 0.3, 0.8, 'woodDark', x, 0.14, 0);
      for (const [x, z] of [[-0.5, 0.05], [0, -0.08], [0.48, 0.06]] as const) k.cyl(0.2, 0.21, 0.42, 'metal', x, 0.55, z, 11).cyl(0.11, 0.2, 0.12, 'metal', x, 0.82, z, 11).cyl(0.15, 0.13, 0.1, 'grey', x, 0.95, z, 11);
      break;
    case 'hydrangea': k.ball(0.55, 'leafDark', 0, 0.42, 0, 0.8, 0.08); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.14 + 0.38 * Math.sqrt(i / 13); k.ball(0.15, i % 3 ? 'bloom' : 'bloomLight', Math.cos(a) * r, 0.98 - r * 0.7, Math.sin(a) * r, 0.85, 0.08, 6); } break;
    case 'poplar': k.cyl(0.14, 0.2, 2, 'grey', 0, 1, 0, 7); k.ball(0.78, 'leaf', 0, 4.4, 0, 4.1, 0.1, 12).ball(0.5, 'leafLight', 0.28, 3.6, 0.2, 4.2, 0.12, 9).ball(0.5, 'leafDark', -0.26, 4.1, -0.2, 4.6, 0.12, 9); break;
    case 'lavender':
      for (let i = 0; i < 9; i++) { const x = -1.76 + i * 0.44; k.ball(0.33, i % 2 ? 'grass' : 'leaf', x, 0.18, (i % 2) * 0.08 - 0.04, 0.75, 0.1, 6); for (let j = 0; j < 9; j++) { const a = j * 2.4 + i, r = 0.11 * Math.sqrt(j); k.add(new THREE.ConeGeometry(0.05, 0.3, 4), (i + j) % 3 ? C.lavender : C.lavenderLight, x + Math.cos(a) * r * 1.5, 0.58 - r * 0.3, Math.sin(a) * r * 1.5, Math.sin(a) * r, 0, -Math.cos(a) * r).add(new THREE.BoxGeometry(0.015, 0.3, 0.015), C.leaf, x + Math.cos(a) * r, 0.34, Math.sin(a) * r); } }
      break;
    case 'grassTuft': for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.add(new THREE.ConeGeometry(0.035, 0.3 + (i % 3) * 0.07, 3), i % 2 ? C.grass : C.leafLight, Math.cos(a) * 0.07, 0.14, Math.sin(a) * 0.07, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4); } break;
    case 'flower': k.cyl(0.01, 0.014, 0.26, 'leaf', 0, 0.13, 0, 4).cyl(0.06, 0.03, 0.03, 'white', 0, 0.27, 0, 7).ball(0.022, 'sun', 0, 0.29, 0, 1, 0, 5); break;
    case 'reed': for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.09, h = 0.9 + (i * 3 % 4) * 0.16; k.cyl(0.012, 0.02, h, 'leaf', x, h / 2, (i % 2) * 0.1, 4, 0, -x * 0.5); if (i % 2) k.cyl(0.035, 0.035, 0.18, 'woodDark', x * 1.5, h, 0.1, 6); } break;
    case 'lilypad': k.add(new THREE.CylinderGeometry(0.32, 0.3, 0.02, 14, 1, false, 0.3, TAU - 0.6), C.leaf, 0, 0.01, 0); break;
    case 'stone': k.ball(0.22, 'stone', 0, 0.08, 0, 0.6, 0.14, 7); break;
    case 'farmhouse': k.box(7, 4, 5, 'cream', 0, 2, 0).box(7.6, 0.2, 3.6, 'roof', 0, 5.1, 1.5, 0.7).box(7.6, 0.2, 3.6, 'roof', 0, 5.1, -1.5, -0.7).box(0.8, 2, 0.8, 'stone', 2, 6, 0).box(1, 1.1, 0.1, 'ink', -1.8, 2.3, 2.52).box(1, 1.1, 0.1, 'ink', 1.8, 2.3, 2.52); break;
    case 'corn': for (let i = 0; i < 16; i++) { const x = -1.87 + i * 0.25, z = (i % 2 - 0.5) * 0.3, h = 1.75 + (i * 7 % 5) * 0.08; k.cyl(0.02, 0.035, h, 'leafLight', x, h / 2, z, 5).ball(0.07, 'sun', x + 0.05, h * 0.55, z + 0.05, 2, 0, 5); for (let j = 0; j < 4; j++) k.add(new THREE.BoxGeometry(0.5, 0.02, 0.09), j % 2 ? C.leaf : C.leafLight, x, 0.4 + j * 0.4, z, 0, i + j * 1.7, 0.5); } break;
    case 'bridge': k.box(3, 0.1, 6.4, 'wood', 0, -0.03, 0); for (const x of [-1.5, 1.5]) { k.box(0.1, 0.1, 6.4, 'woodLight', x, 0.8, 0); for (const z of [-3, -1, 1, 3]) k.box(0.14, 1.7, 0.14, 'woodDark', x, 0, z); } break;
    case 'windmill': k.cyl(1.35, 2.1, 6.6, 'cream', 0, 3.3, 0, 14).cyl(0.2, 1.6, 1.9, 'turq', 0, 7.5, 0, 14).box(0.9, 1.8, 0.2, 'woodDark', 0, 0.9, 2); break;
    case 'watchtower': for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) k.box(0.2, 5, 0.2, 'wood', x, 2.5, z); k.box(2.6, 0.12, 2.6, 'woodLight', 0, 2.95, 0).box(2.9, 0.12, 2.9, 'roof', 0, 5.1, 0).box(0.6, 3, 0.08, 'woodDark', 0, 1.5, 1.35); break;
    case 'weathervane': k.cyl(0.03, 0.03, 0.9, 'ink', 0, 0.45, 0, 5).box(0.9, 0.05, 0.04, 'ink', 0, 0.8, 0).ball(0.16, 'ink', -0.05, 0.98, 0, 0.8, 0, 7).box(0.16, 0.2, 0.04, 'ink', -0.3, 1.02, 0); break;
    // Anything newer: the shape it is bumped into as, or a flat something.
    default: {
      const def: KindDef | undefined = KINDS[name as Kind];
      if (def?.circle) k.cyl(def.circle[0] * 0.9, def.circle[0], def.circle[1], 'wood', 0, def.circle[1] / 2, 0, 10);
      else if (def?.boxes) for (const [x, z, w, d, h] of def.boxes) k.box(w, h, d, 'wood', x, h / 2, z);
      else k.cyl(0.3, 0.38, 0.12, 'straw', 0, 0.06, 0, 12);
    }
  }
  return k.done();
}

/** Copies every mesh below `node` into one float geometry in the node's own space. */
function extract(node: THREE.Object3D): THREE.BufferGeometry | null {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  node.updateWorldMatrix(true, true);
  // The kit file may lay its nodes out side by side; only their rotation and scale matter here.
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  if (node.parent) inv.copy(node.parent.matrixWorld).invert();
  const shift = new THREE.Vector3().copy(node.position);
  if (Math.hypot(shift.x, shift.z) < 0.5 && Math.abs(shift.y) < 0.5) shift.set(0, 0, 0);
  node.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry, m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    nm.getNormalMatrix(m);
    const P = g.attributes.position, N = g.attributes.normal, K = g.attributes.color as THREE.BufferAttribute | undefined;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const base = mat?.color ?? new THREE.Color(1, 1, 1);
    const from = pos.length / 3, count = g.index ? g.index.count : P.count;
    for (let i = 0; i < count; i++) idx.push(from + (g.index ? g.index.getX(i) : i));
    for (let j = 0; j < P.count; j++) {
      v.fromBufferAttribute(P, j).applyMatrix4(m).sub(shift); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      if (K) c.setRGB(K.getX(j), K.getY(j), K.getZ(j)).multiply(base); else c.copy(base);
      col.push(c.r, c.g, c.b);
    }
  });
  if (!pos.length) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}

/** The roof of the tower was built for a shorter man: his eyes are at 4.62 m, its ceiling at 4.4. Everything above the rail goes up. */
const LIFT: Partial<Record<PartName, readonly [from: number, by: number]>> = { watchtower: [4.07, 0.85] };

export class Kit {
  private readonly parts = new Map<PartName, Part>();
  constructor(private readonly roots: readonly (THREE.Object3D | null)[]) {}

  get(name: PartName): Part {
    const hit = this.parts.get(name);
    if (hit) return hit;
    let got: THREE.BufferGeometry | null = null;
    for (const r of this.roots) { const node = got ? null : r?.getObjectByName(name); if (node) got = extract(node); }
    const geo = got ?? standIn(name), lift = LIFT[name];
    if (lift) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > lift[0]) p.setY(i, p.getY(i) + lift[1]); }
    geo.computeBoundingBox();
    const part: Part = { geo, tris: geo.index!.count / 3, box: geo.boundingBox!.clone(), real: !!got };
    this.parts.set(name, part);
    return part;
  }
  /** Names served by carved stand-ins so far. */
  missing(): string[] { return [...this.parts].filter(([, p]) => !p.real).map(([n]) => n); }
  dispose(): void { for (const p of this.parts.values()) p.geo.dispose(); this.parts.clear(); }
}
