// The colours of the year, one table: what the light, the sky, the land and the water look like in each season, and the
// uniforms through which every surface hears of it. A change of season writes these numbers and nothing else: no shader is
// compiled, no texture goes up, nothing is painted again.
//
// Who listens (paint.ts):
//  - Whatever sways (`paintMaterial({ sway })`: the props of the yard, the tufts) belongs to the land. Its GREEN turns with the
//    season, and hoar frost settles on it where it looks up at the open sky.
//  - `season: false` switches the green key off, for a mesh that brings colours of its own for every season (crowns, tufts,
//    flowers: StaticWorld.dress, Plants.dress). Frost still settles on it; its amounts are `frost.things` and `frost.tips`.
//    Without this switch such a thing would be dyed twice.
//  - Whatever does not sway never listens: animals, people, and what they carry look the same all year round.
import * as THREE from 'three';
import { FROST_H, FROST_RES, FROST_W, frostMask } from '../../shared/frost.ts';
import { getMap, rotX, rotZ, type Kind } from '../../shared/map.ts';
import { clamp, smooth } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { PAINTED } from '../../shared/soil.ts';

const c = (hex: string): THREE.Color => new THREE.Color(hex);
/** A colour to dye with, and how much of the old one goes, 0..1. What was light stays lighter than what was dark. */
export type Dye = readonly [to: THREE.Color, amount: number];
export interface Look {
  sun: { color: THREE.Color; power: number };
  /** What comes from everywhere: the sky from above, the ground from below. `bounce`: what the sunny side gets on top of it. */
  fill: { sky: THREE.Color; ground: THREE.Color; power: number; bounce: readonly [number, number, number] };
  /** Within the fence one sees everything in every season. Only the hills come and go. */
  fog: { color: THREE.Color; near: number; far: number };
  dome: { middle: THREE.Color; top: THREE.Color; glow: THREE.Color };
  /** Dipped in this colour, and how many of them are left. */
  clouds: { dip: Dye; cover: number };
  /** Beyond the fence: the ranges, the two sorts of trees, the patchwork, and how much air is in between. */
  hills: Dye; woods: Dye; /** and how many of them are of the second sort */ woods2: Dye; fields: Dye; haze: number;
  grass: Dye; leaves: Dye;
  /** What lies under the trees, in two colours. */
  litter: { a: THREE.Color; b: THREE.Color; amount: number };
  /** Hoar frost: on roofs, hay and rails, on the tips of the grass, on the meadow, and far away. */
  frost: { color: THREE.Color; things: number; tips: number; ground: number; far: number };
  water: { shallow: THREE.Color; deep: THREE.Color; sky: THREE.Color; glint: THREE.Color; /** the thin rim, and what rises from it */ ice: number; mist: number };
  /** Puddles in the wallow, and dust in the light between the boards of the barn. */
  puddle: THREE.Color; shafts: THREE.Color;
}

export const LOOKS: Record<Season, Look> = {
  // Noon, and not a breath of air. The light is white, the green is deep, and one can see the hills.
  summer: {
    sun: { color: c('#fff3d6'), power: 3.75 }, fill: { sky: c('#bcd8f4'), ground: c('#d3dcae'), power: 1.6, bounce: [0.13, 0.11, 0.05] },
    fog: { color: c('#d3e6ea'), near: 48, far: 420 }, dome: { middle: c('#8cc4e4'), top: c('#3c8ccb'), glow: c('#fffbe6') }, clouds: { dip: [c('#fbfdff'), 1], cover: 0.9 },
    hills: [c('#64874c'), 0.66], woods: [c('#456c36'), 0.8], woods2: [c('#587f3e'), 0.4], fields: [c('#87a24e'), 0.55], haze: 0.72,
    grass: [c('#698b41'), 0.76], leaves: [c('#4b7034'), 0.75],
    litter: { a: c('#000000'), b: c('#000000'), amount: 0 }, frost: { color: c('#000000'), things: 0, tips: 0, ground: 0, far: 0 },
    water: { shallow: c('#6fb59a'), deep: c('#2b7f8c'), sky: c('#c4e2ee'), glint: c('#fffbe8'), ice: 0, mist: 0 }, puddle: c('#a9b7b4'), shafts: c('#ffeec2'),
  },
  // The light the farm was painted in. Nobody touches it.
  autumn: {
    sun: { color: c('#ffe5b8'), power: 3.4 }, fill: { sky: c('#c3d3ec'), ground: c('#ecd2ac'), power: 1.65, bounce: [0.16, 0.1, 0.045] },
    fog: { color: c('#ecd8b2'), near: 32, far: 330 }, dome: { middle: c('#c3d0bb'), top: c('#7fadb3'), glow: c('#fff0c4') }, clouds: { dip: [c('#ffffff'), 0], cover: 1 },
    hills: [c('#b0925a'), 0.36], woods: [c('#b0642c'), 0.84], woods2: [c('#c69a3c'), 0.45], fields: [c('#cfae62'), 0.42], haze: 0.86,
    grass: [c('#bda65a'), 0.66], leaves: [c('#8d8544'), 0.5],
    litter: { a: c('#c4682a'), b: c('#dba53a'), amount: 0.9 }, frost: { color: c('#000000'), things: 0, tips: 0, ground: 0, far: 0 },
    water: { shallow: c('#8eb39e'), deep: c('#458985'), sky: c('#cfd8bf'), glint: c('#fff7e2'), ice: 0, mist: 0 }, puddle: c('#b7ab8e'), shafts: c('#ffe7b8'),
  },
  // Early, and cold enough to see one's own breath. The sun is warm to look at and to nothing else.
  winter: {
    sun: { color: c('#ffd6a8'), power: 2.75 }, fill: { sky: c('#a9c6e8'), ground: c('#bcc6d4'), power: 1.85, bounce: [0.12, 0.085, 0.06] },
    fog: { color: c('#cbd4df'), near: 26, far: 235 }, dome: { middle: c('#bccada'), top: c('#7f9fc2'), glow: c('#ffe0ba') }, clouds: { dip: [c('#d9dfee'), 0.9], cover: 0.75 },
    hills: [c('#8f9793'), 0.75], woods: [c('#7b7270'), 0.9], woods2: [c('#8d8078'), 0.4], fields: [c('#a39d84'), 0.75], haze: 0.93,
    grass: [c('#908e64'), 0.82], leaves: [c('#5f6a50'), 0.7],
    litter: { a: c('#000000'), b: c('#000000'), amount: 0 }, frost: { color: c('#bed2e4'), things: 0.92, tips: 0.8, ground: 0.84, far: 0.55 },
    water: { shallow: c('#7f9f9f'), deep: c('#3f6b7b'), sky: c('#c9d3df'), glint: c('#f3ece4'), ice: 1, mist: 0.8 }, puddle: c('#a9b2bd'), shafts: c('#ffdcb4'),
  },
  // Not long after the rain, not long before the next. Everything is new, and the sky has not made up its mind.
  spring: {
    sun: { color: c('#fff0dc'), power: 2.95 }, fill: { sky: c('#d2d6e8'), ground: c('#dcdcba'), power: 1.85, bounce: [0.12, 0.1, 0.055] },
    fog: { color: c('#e6dddd'), near: 28, far: 270 }, dome: { middle: c('#d3d2dd'), top: c('#a3b5cd'), glow: c('#fff1e8') }, clouds: { dip: [c('#f2ecf4'), 0.8], cover: 1 },
    hills: [c('#93ad70'), 0.62], woods: [c('#88a65c'), 0.8], woods2: [c('#deb0b8'), 0.16], fields: [c('#a5bd6c'), 0.6], haze: 0.9,
    grass: [c('#a3bb60'), 0.8], leaves: [c('#86a850'), 0.75],
    litter: { a: c('#eaa9b8'), b: c('#f0dfe0'), amount: 0.8 }, frost: { color: c('#000000'), things: 0, tips: 0, ground: 0, far: 0 },
    water: { shallow: c('#8fbba0'), deep: c('#4b8d8b'), sky: c('#dcd9de'), glint: c('#fff6ee'), ice: 0, mist: 0.12 }, puddle: c('#bdb8b6'), shafts: c('#fff0da'),
  },
};

const v4 = (): { value: THREE.Vector4 } => ({ value: new THREE.Vector4() }), rgb = (): { value: THREE.Color } => ({ value: new THREE.Color() });
/** What the shaders know of the time of the year. Shared by all of them, like PAINT. */
export const YEAR = {
  /** Dyes for what is green: rgb is what paint of value 1 turns into, a how much of it. */
  uLeaves: v4(), uGrass: v4(), uFields: v4(), uHills: v4(), uWoods: v4(), uWoods2: v4(),
  /** `uOaks`: whether anything comes down under the trees that have no blossom. */
  uLitter: v4(), uLitter2: rgb(), uOaks: { value: 0 },
  /** On things, on tips, on the meadow, far away: the frost of the season, less of it in the dark. */
  uFrost: v4(), uRime: rgb(),
  /** R: where the frost lies, G: where trees drop things, B: the height of whatever keeps the sky off, in units of ROOFS metres, A: where only leaves come down. */
  uLies: { value: null as THREE.Texture | null }, uLand: { value: new THREE.Vector4(PAINTED.x, PAINTED.z, PAINTED.w, PAINTED.d) },
  uBounce: { value: new THREE.Vector3() }, uPuddle: rgb(), uShafts: rgb(),
  uShallow: rgb(), uDeep: rgb(), uSkyTint: rgb(), uGlint: rgb(),
  /** Ice, mist. */
  uCold: { value: new THREE.Vector2() },
};
/** No dye at all. */
export const PLAIN = { value: new THREE.Vector4(1, 1, 1, 0) };
/** How bright a green is on average before it is dyed: in the kit, on the painted meadow, on the fields and on the hills. */
export const VALUE = { leaves: 0.17, grass: 0.27, fields: 0.35, hills: 0.3, woods: 0.14 } as const;
const dye = (u: { value: THREE.Vector4 }, [to, k]: Dye, value: number): void => { u.value.set(to.r / value, to.g / value, to.b / value, k); };
/** From here on it is this season, for every surface at once. */
export function turn(l: Look): void {
  const y = YEAR, w = l.water, f = l.frost;
  dye(y.uLeaves, l.leaves, VALUE.leaves); dye(y.uGrass, l.grass, VALUE.grass); dye(y.uFields, l.fields, VALUE.fields); dye(y.uHills, l.hills, VALUE.hills); dye(y.uWoods, l.woods, VALUE.woods); dye(y.uWoods2, l.woods2, VALUE.woods);
  y.uLitter.value.set(l.litter.a.r, l.litter.a.g, l.litter.a.b, l.litter.amount); y.uLitter2.value.copy(l.litter.b); y.uOaks.value = l === LOOKS.autumn ? 1 : 0;
  y.uRime.value.copy(f.color); // how much of it there is, FarmView says: that depends on the hour
  y.uBounce.value.fromArray(l.fill.bounce); y.uPuddle.value.copy(l.puddle); y.uShafts.value.copy(l.shafts);
  y.uShallow.value.copy(w.shallow); y.uDeep.value.copy(w.deep); y.uSkyTint.value.copy(w.sky); y.uGlint.value.copy(w.glint); y.uCold.value.set(w.ice, w.mist);
}
turn(LOOKS.summer);

/** Everything with room for an animal below it. Crowns do not count: in winter there are none. */
const SHELTERS: ReadonlySet<Kind> = new Set<Kind>(['barn', 'coop', 'shed', 'stallRed', 'stallBlue', 'watchtower', 'well', 'house', 'greenhouse', 'logShed']);
/** Metres that 255 stands for. */
export const ROOFS = 12;
/** How far the leaves fall from the trunk. The blossoms of spring only come down under the first of them. */
const FALL: Partial<Record<Kind, number>> = { tree: 3.1, maple: 3.1, oak: 5.4, birch: 2.2 };
/** Frost, litter and roofs on one sheet, the same for every yard. Goes up once, with the first picture. */
export function landTexture(shape: (k: Kind) => THREE.BufferGeometry): THREE.DataTexture {
  const mask = frostMask(), out = new Uint8Array(FROST_W * FROST_H * 4), at = (i: number, o: number): number => o + (i + 0.5) / FROST_RES;
  for (let i = 0; i < mask.length; i++) out[i * 4] = mask[i];
  const cells = (x0: number, z0: number, x1: number, z1: number, f: (i: number, x: number, z: number) => void): void => {
    for (let j = Math.max(0, Math.ceil((z0 - PAINTED.z) * FROST_RES - 0.5)); j < Math.min(FROST_H, (z1 - PAINTED.z) * FROST_RES + 0.5); j++)
      for (let k = Math.max(0, Math.ceil((x0 - PAINTED.x) * FROST_RES - 0.5)); k < Math.min(FROST_W, (x1 - PAINTED.x) * FROST_RES + 0.5); k++) f((j * FROST_W + k) * 4, at(k, PAINTED.x), at(j, PAINTED.z));
  };
  for (const o of getMap(2).objects) {
    const fall = FALL[o.kind], at = o.kind === 'tree' ? 1 : 3;
    if (fall) cells(o.x - fall, o.z - fall, o.x + fall, o.z + fall, (i, x, z) => { out[i + at] = Math.max(out[i + at], 255 * smooth((fall - Math.hypot(x - o.x, z - o.z)) / (fall * 0.8))); });
    if (!SHELTERS.has(o.kind)) continue;
    // Seen from above, like the rain sees it: the topmost thing in the middle of each cell.
    const g = shape(o.kind), p = g.attributes.position, ix = g.index!, X = (i: number): number => o.x + rotX(p.getX(i), p.getZ(i), o.rot), Z = (i: number): number => o.z + rotZ(p.getX(i), p.getZ(i), o.rot);
    for (let t = 0; t < ix.count; t += 3) {
      const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2), ax = X(a), az = Z(a), bx = X(b), bz = Z(b), dx = X(d), dz = Z(d), area = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
      if (Math.abs(area) < 1e-6) continue;
      cells(Math.min(ax, bx, dx), Math.min(az, bz, dz), Math.max(ax, bx, dx), Math.max(az, bz, dz), (i, x, z) => {
        const u = ((bx - x) * (dz - z) - (bz - z) * (dx - x)) / area, v = ((dx - x) * (az - z) - (dz - z) * (ax - x)) / area, w = 1 - u - v;
        if (u >= 0 && v >= 0 && w >= 0) out[i + 2] = Math.max(out[i + 2], clamp((p.getY(a) * u + p.getY(b) * v + p.getY(d) * w) / ROOFS, 0, 1) * 255);
      });
    }
  }
  const t = new THREE.DataTexture(out, FROST_W, FROST_H, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
