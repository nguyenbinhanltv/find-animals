// What the camera is looking at. Used by the server to judge and by the client to preview.
import { DUST_RADIUS, FOCUS_RANGE, PHOTO_ASPECT } from './constants.ts';
import { clearLine, nestle, raycast, raySphere, type Cloud } from './collide.ts';
import type { Collider, FarmMap } from './map.ts';
import type { CamPose } from './protocol.ts';
import { SPEC, type Species } from './species.ts';

export interface Target { id: number; sp: Species; size: number; x: number; y: number; z: number; yaw: number }
export interface Scene { map: FarmMap; solids: readonly Collider[]; clouds: readonly Cloud[] }

/** Yaw 0 / pitch 0 looks along +Z; positive pitch looks up. */
export function aimDir(yaw: number, pitch: number): [number, number, number] {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

/** Distance along the ray to an animal's hit volume, or Infinity. `low`: so much it has sunk into something. */
export function rayAnimal(a: Target, pad: number, ox: number, oy: number, oz: number, d: readonly [number, number, number], low = 0): number {
  const dx = a.x - ox, dz = a.z - oz;
  // Cheap reject: perpendicular distance in plan view.
  if (dx * d[0] + dz * d[2] < -1.5) return Infinity;
  const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
  let best = Infinity;
  for (const [f, u, r] of SPEC[a.sp].hit) {
    const t = raySphere(a.x + fx * f * a.size, a.y - low + u * a.size, a.z + fz * f * a.size, r * a.size + pad, ox, oy, oz, d[0], d[1], d[2]);
    if (t < best) best = t;
  }
  return best;
}

/**
 * The single animal under the centre of the lens, or 0.
 * Only the nearest counts; walls, the hay wagon, dust and other animals block.
 * `held` gets a slightly wider tolerance so a steady hand is not punished.
 */
export function pickTarget(s: Scene, animals: readonly Target[], ox: number, oy: number, oz: number, d: readonly [number, number, number], held: number): number {
  let id = 0, best = FOCUS_RANGE, heldT = Infinity;
  // What has sunk into the leaves as far as the ground is not there for the lens.
  const above = (t: number, low: number): number => (low && oy + d[1] * t < 0 ? Infinity : t);
  for (const a of animals) {
    const low = nestle(s.map, a.sp, a.x, a.z), t = above(rayAnimal(a, 0.05, ox, oy, oz, d, low), low);
    if (t < best) { best = t; id = a.id; }
    if (a.id === held) heldT = above(rayAnimal(a, 0.2, ox, oy, oz, d, low), low);
  }
  if (!id && heldT < FOCUS_RANGE) { id = held; best = heldT; }
  if (!id) return 0;
  if (raycast(s.map, s.solids, ox, oy, oz, d[0], d[1], d[2], best) < best - 1e-3) return 0;
  for (const c of s.clouds) if (raySphere(c.x, 0.7, c.z, DUST_RADIUS, ox, oy, oz, d[0], d[1], d[2]) < best) return 0;
  return id;
}

/** Is this animal recognisably in the picture (not hidden by scenery, dust or another animal)? */
export function inPicture(s: Scene, animals: readonly Target[], cam: CamPose, a: Target, maxDist = 26): boolean {
  const [fx, fy, fz] = aimDir(cam.yaw, cam.pitch);
  const rx = -Math.cos(cam.yaw), rz = Math.sin(cam.yaw);
  // up = right × forward
  const ux = 0 * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - 0 * fx;
  const tanV = Math.tan((cam.fov * Math.PI) / 360), tanH = tanV * PHOTO_ASPECT;
  const ax = Math.sin(a.yaw), az = Math.cos(a.yaw), low = nestle(s.map, a.sp, a.x, a.z);
  for (const [f, u, r] of SPEC[a.sp].hit) {
    const px = a.x + ax * f * a.size, py = low ? Math.max(0.02, a.y - low + u * a.size) : a.y + u * a.size, pz = a.z + az * f * a.size;
    const dx = px - cam.x, dy = py - cam.y, dz = pz - cam.z;
    const depth = dx * fx + dy * fy + dz * fz;
    if (depth < 0.5 || depth > maxDist) continue;
    if (Math.abs(dx * rx + dz * rz) > depth * tanH * 0.94 || Math.abs(dx * ux + dy * uy + dz * uz) > depth * tanV * 0.94) continue;
    if (!clearLine(s.map, s.solids, s.clouds, DUST_RADIUS, cam.x, cam.y, cam.z, px, py, pz)) continue;
    const len = Math.hypot(dx, dy, dz), dir: [number, number, number] = [dx / len, dy / len, dz / len];
    let hidden = false;
    for (const o of animals) if (o.id !== a.id && rayAnimal(o, -0.02, cam.x, cam.y, cam.z, dir, nestle(s.map, o.sp, o.x, o.z)) < len - r * a.size - 0.1) { hidden = true; break; }
    if (!hidden) return true;
  }
  return false;
}
