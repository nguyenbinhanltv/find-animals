// Hoar frost: which ground is white in winter. One map for the picture, for the marks in it, and for a Farmer made of code.
// Meadow is white. Worn earth, water, mud, and whatever has a roof or a crown above it is not.
import { getMap, MUD, rotX, rotZ, type Kind } from './map.ts';
import { smooth } from './math.ts';
import { PAINTED, shore, wear } from './soil.ts';

/** Cells to the metre. */
export const FROST_RES = 2, FROST_W = PAINTED.w * FROST_RES, FROST_H = PAINTED.d * FROST_RES;
/** Roofs, as half width and half depth with the eaves. */
const ROOF: Partial<Record<Kind, readonly [number, number]>> = { barn: [6.7, 5.7], coop: [2.1, 1.7], shed: [2, 2.1], stallRed: [1.9, 1.3], stallBlue: [1.9, 1.3], corn: [2.2, 0.7], house: [4.9, 3.5], greenhouse: [2.9, 2.2], logShed: [3, 2.3], wheat: [2.1, 1.3] };
/** Under a crown, or hard against something that gives off a little warmth. */
const LEE: Partial<Record<Kind, number>> = { tree: 2.1, haystack: 2, watchtower: 1.5, windmill: 2.7, well: 1.3, bush: 0.8, spruce: 1.3, oak: 4.2, maple: 1.9, birch: 1.1, willow: 2, hydrangea: 0.8, silo: 2.8, waterTower: 1.5 };

let mask: Uint8Array | null = null;
/** 0 = bare, 255 = white. Worked out once, for the whole farm. */
export function frostMask(): Uint8Array {
  if (mask) return mask;
  const out = new Uint8Array(FROST_W * FROST_H), map = getMap(2);
  const at = (i: number, o: number): number => o + (i + 0.5) / FROST_RES;
  for (let j = 0; j < FROST_H; j++) for (let k = 0; k < FROST_W; k++) {
    const x = at(k, PAINTED.x), z = at(j, PAINTED.z);
    const bare = Math.max(smooth((wear(x, z) - 0.12) / 0.25), smooth((1.5 - shore(x, z)) / 0.8), smooth((MUD.r + 1.6 - Math.hypot(x - MUD.x, z - MUD.z)) / 0.8));
    out[j * FROST_W + k] = Math.round(255 * (1 - bare));
  }
  const clear = (x: number, z: number, reach: number, keep: (dx: number, dz: number) => number): void => {
    for (let j = Math.max(0, Math.floor((z - reach - PAINTED.z) * FROST_RES)); j < Math.min(FROST_H, (z + reach - PAINTED.z) * FROST_RES); j++)
      for (let k = Math.max(0, Math.floor((x - reach - PAINTED.x) * FROST_RES)); k < Math.min(FROST_W, (x + reach - PAINTED.x) * FROST_RES); k++) { const c = j * FROST_W + k; out[c] = Math.round(out[c] * keep(at(k, PAINTED.x) - x, at(j, PAINTED.z) - z)); }
  };
  for (const o of map.objects) {
    const roof = ROOF[o.kind], lee = LEE[o.kind];
    // Into the thing's own frame: rotX and rotZ turn the other way.
    if (roof) clear(o.x, o.z, Math.hypot(...roof) + 0.6, (dx, dz) => smooth(Math.max(Math.abs(rotX(dx, dz, -o.rot)) - roof[0], Math.abs(rotZ(dx, dz, -o.rot)) - roof[1]) / 0.5));
    if (lee) clear(o.x, o.z, lee + 0.6, (dx, dz) => smooth((Math.hypot(dx, dz) - lee) / 0.5));
  }
  return (mask = out);
}
/** How white it is here, 0..1. */
export function frosty(x: number, z: number): number {
  const k = Math.floor((x - PAINTED.x) * FROST_RES), j = Math.floor((z - PAINTED.z) * FROST_RES);
  return k < 0 || j < 0 || k >= FROST_W || j >= FROST_H ? 0 : frostMask()[j * FROST_W + k] / 255;
}
