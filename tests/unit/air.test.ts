// What moves with the seasons: the air, the heaps of leaves, the marks in the frost. None of it may decide a round.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { clearLine } from '../../src/shared/collide.ts';
import { EYE, FOV_AIM } from '../../src/shared/constants.ts';
import { frosty } from '../../src/shared/frost.ts';
import { getMap, LEAF, LEAVES, rotX, rotZ, YARDS, type Kind } from '../../src/shared/map.ts';
import { Rng, TAU } from '../../src/shared/math.ts';
import { CAT, CHICKEN, RABBIT, SPEC, type Species } from '../../src/shared/species.ts';
import { Tracks, MARK_LIFE } from '../../src/shared/tracks.ts';
import { AHEAD, Air, FAR, MANY, PLACE, ROOM, roofOver, SAME, seeds, STUFF, type Stuff } from '../../src/client/scene/air.ts';
import { DEEP, heapY, LeafPiles, stirs } from '../../src/client/scene/leaves.ts';
import { lin } from '../../src/client/scene/fx.ts';
import { Scuffs } from '../../src/client/scene/scuffs.ts';

/** Runs the lines the graphics card runs: they were written in the part of GLSL that is JavaScript once `float` is called `let`. */
function card(src: string, names: string[], out: string): (...a: unknown[]) => unknown {
  const js = src.replace(/\/\/.*$/gm, '').replace(/\bfloat\b/g, 'let');
  const lib = `const { sqrt, min, max, floor, sin, cos, abs } = Math, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, fract = (v) => v - floor(v), mod = (a, b) => a - b * floor(a / b), step = (e, v) => (v < e ? 0 : 1), smoothstep = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };`;
  return new Function(...names, `${lib}\n${js}\nreturn ${out};`) as (...a: unknown[]) => unknown;
}
const run = card(PLACE, ['sx', 'sy', 'sz', 'own', 'rank', 't', 'top', 'rest', 'born', 'fall', 'sway', 'swing', 'wx', 'wz', 'box', 'ex', 'ey', 'ez', 'cx', 'cz', 'fx', 'fz', 'far', 'SAME', 'roofOver'], '[x, y, z, s]');
const SEEDS = seeds(), FIRST = { float: 0, splash: ROOM[0], drizzle: ROOM[0] + ROOM[1], pour: ROOM[0] + ROOM[1] + ROOM[2] };
interface View { x: number; y: number; z: number; yaw: number; fx: number; fz: number; t: number }
type Bit = { i: number; x: number; y: number; z: number; s: number };
/** All of them, as they hang in the air for this lens. */
const hang = (k: Stuff, from: number, n: number, v: View, far: number): Bit[] => Array.from({ length: n }, (_, j) => {
  const i = from + j, o = i * 5, [x, y, z, s] = run(SEEDS[o], SEEDS[o + 1], SEEDS[o + 2], SEEDS[o + 3], SEEDS[o + 4], v.t, k.top, k.rest, k.born, k.fall, k.sway, k.swing, k.wx, k.wz, k.box, v.x, v.y, v.z, v.x + Math.sin(v.yaw) * k.box * AHEAD, v.z + Math.cos(v.yaw) * k.box * AHEAD, v.fx, v.fz, far, SAME, roofOver) as number[];
  return { i, x, y, z, s };
});
const KINDS: [keyof typeof STUFF, number, number][] = [['leaf', FIRST.float, MANY.autumn], ['glint', FIRST.float, MANY.winter], ['petal', FIRST.float, MANY.spring], ['splash', FIRST.splash, ROOM[1]], ['drizzle', FIRST.drizzle, ROOM[2]], ['rain', FIRST.pour, ROOM[3]], ['flake', FIRST.pour, ROOM[3]]];
const views = (n: number, seed: number): View[] => { const r = new Rng(seed); return Array.from({ length: n }, () => { const x = r.range(-40, 40), z = r.range(-32, 32), a = r.next() * TAU, d = r.range(0, 5); return { x, y: r.range(0.4, 2), z, yaw: r.next() * TAU, fx: x + Math.sin(a) * d, fz: z + Math.cos(a) * d, t: r.range(0, 4000) }; }); };

describe('the air', () => {
  it('is the same near the lens and near the one it is about, whatever the machine can do', () => {
    let near = 0, other = 0, more = 0;
    for (const v of views(4, 5)) for (const [k, from, n] of KINDS) {
      const high = hang(STUFF[k], from, n, v, FAR.high);
      for (const q of ['medium', 'low'] as const) {
        const less = hang(STUFF[k], from, n, v, FAR[q]);
        high.forEach((h, i) => {
          const l = less[i], d = Math.min(Math.hypot(h.x - v.x, h.z - v.z), Math.hypot(h.x - v.fx, h.z - v.fz));
          if (l.s > h.s) more++;
          // Not just as many: the very same ones, in the very same places.
          if (d <= SAME) { near++; if (l.x !== h.x || l.y !== h.y || l.z !== h.z || l.s !== h.s) other++; }
        });
      }
    }
    expect(near).toBeGreaterThan(10_000); expect(other).toBe(0); expect(more).toBe(0);
    // A camera gets hold of something at ten metres at most.
    expect(SAME).toBeGreaterThan(10);
  });
  it('has less to draw in the distance on a small machine', () => {
    let high = 0, low = 0;
    for (const v of views(4, 6)) { const far = (b: Bit): boolean => b.s > 0 && Math.min(Math.hypot(b.x - v.x, b.z - v.z), Math.hypot(b.x - v.fx, b.z - v.fz)) > SAME + 5; high += hang(STUFF.rain, FIRST.pour, ROOM[3], v, FAR.high).filter(far).length; low += hang(STUFF.rain, FIRST.pour, ROOM[3], v, FAR.low).filter(far).length; }
    expect(low / high).toBeGreaterThan(0.15); expect(low / high).toBeLessThan(0.5);
  });
  it('stays out of every building and off the lens', () => {
    // Inside the walls, and below the eaves.
    const ROOMS: Partial<Record<Kind, [number, number, number]>> = { barn: [6, 5, 3.4], coop: [1.6, 1.2, 1.9], shed: [1.6, 1.2, 2.2], stallRed: [1.5, 0.75, 2.2], stallBlue: [1.5, 0.75, 2.2], watchtower: [1.3, 1.3, 5] };
    let seen = 0, lens = 0; const inside: string[] = [];
    for (const o of getMap(2).objects) {
      const r = ROOMS[o.kind]; if (!r) continue;
      for (const [t, back] of [[3, 0], [411, 4]]) {
        const v: View = { x: o.x + back, y: EYE, z: o.z + back, yaw: back ? Math.PI * 1.25 : t, fx: o.x, fz: o.z, t };
        for (const [k, from, n] of KINDS) for (const b of hang(STUFF[k], from, n, v, 1)) {
          if (b.s <= 0) continue;
          seen++;
          if (Math.hypot(b.x - v.x, b.y - v.y, b.z - v.z) <= 1) lens++;
          const dx = b.x - o.x, dz = b.z - o.z;
          if (Math.abs(rotX(dx, dz, -o.rot)) < r[0] && Math.abs(rotZ(dx, dz, -o.rot)) < r[1]) if (b.y <= r[2]) inside.push(`${k} in the ${o.kind}`);
        }
      }
    }
    expect(seen).toBeGreaterThan(20_000); expect(lens).toBe(0); expect(inside).toEqual([]);
  });
  it('covers next to nothing of the picture', () => {
    // Areas as they would be without overlapping, and without ever turning their edge to the lens: more than there really is.
    const tan = Math.tan(FOV_AIM * Math.PI / 360), cover = (k: Stuff, from: number, n: number): number => {
      let sum = 0; const all = views(10, 7);
      for (const v of all) for (const b of hang(k, from, n, v, 1)) {
        const dx = b.x - v.x, dz = b.z - v.z, ahead = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw), across = dx * Math.cos(v.yaw) - dz * Math.sin(v.yaw);
        if (b.s <= 0 || ahead < 0.5 || Math.abs(across) > ahead * tan * 4 / 3 || Math.abs(b.y - v.y) > ahead * tan) continue;
        // How much of its square has paint on it: a streak is all paint, a splash is a thin ring and three drops.
        const wide = k.kind === 4 ? k.size * k.slim : k.size * (k.kind === 5 ? 0.4 : 0.7);
        sum += 4 * k.size * wide * b.s * b.s * k.alpha / (4 * ahead * ahead * tan * tan * 4 / 3);
      }
      return sum / all.length;
    };
    expect(cover(STUFF.leaf, FIRST.float, MANY.autumn)).toBeLessThan(0.02);
    expect(cover(STUFF.petal, FIRST.float, MANY.spring) + cover(STUFF.drizzle, FIRST.drizzle, ROOM[2])).toBeLessThan(0.02);
    expect(cover(STUFF.glint, FIRST.float, MANY.winter)).toBeLessThan(0.02);
    expect(cover(STUFF.petal, FIRST.float, MANY.spring) + cover(STUFF.rain, FIRST.pour, ROOM[3]) + cover(STUFF.drizzle, FIRST.drizzle, ROOM[2]) + cover(STUFF.splash, FIRST.splash, ROOM[1])).toBeLessThan(0.05);
    expect(cover(STUFF.glint, FIRST.float, MANY.winter) + cover(STUFF.flake, FIRST.pour, ROOM[3])).toBeLessThan(0.05);
  });
  it('is never whiter than the snow may be', () => {
    // As it comes out on the screen: nothing in that shader makes a colour brighter than it is written.
    const light = (c: readonly [number, number, number]): number => { const s = new THREE.Color(...c).convertLinearToSRGB(); return 0.2126 * s.r + 0.7152 * s.g + 0.0722 * s.b; }, most = light(lin('#c9d6e4')) + 0.004, ground = light(lin('#c9a878'));
    for (const [k, s] of Object.entries(STUFF)) for (const c of s.cols) { const l = light(c), a = s.alpha > 0.8 ? 1 : s.alpha; expect(l * a + ground * (1 - a), k).toBeLessThanOrEqual(most); }
  });
  it('is not there at all in summer, and is one mesh the rest of the year', () => {
    const scene = new THREE.Scene(), air = new Air(scene), camera = new THREE.PerspectiveCamera(), f = { time: 5, dt: 0.016, camera, focus: { x: 0, z: 0 }, rain: 0, snow: 0, dark: 0 };
    air.update({ ...f, season: 'summer' }); expect(air.mesh.visible).toBe(false);
    for (const season of ['autumn', 'winter', 'spring'] as const) { air.update({ ...f, season }); expect(air.mesh.visible).toBe(true); }
    expect(scene.children).toHaveLength(1);
    const calm = air.mesh.geometry.instanceCount; air.update({ ...f, season: 'spring', rain: 1 }); expect(air.mesh.geometry.instanceCount).toBe(ROOM.reduce((a, b) => a + b, 0)); expect(calm).toBeLessThan(air.mesh.geometry.instanceCount);
    air.update({ ...f, season: 'summer' }); expect(air.mesh.visible).toBe(false);
  });
});

describe('heaps of leaves', () => {
  const deep = card(DEEP, ['ex', 'ey', 'ez', 'rx', 'ry', 'rz', 'hx', 'hz', 'leaf', 'own'], 'deep') as (...a: number[]) => number;
  /** Whether the heap as it is drawn hides this point. `own` 1 is the heap itself; single leaves are smaller numbers and hide more. */
  const covered = (hx: number, hz: number, ex: number, ey: number, ez: number, x: number, y: number, z: number): boolean => {
    const dx = x - ex, dy = y - ey, dz = z - ez, len = Math.hypot(dx, dy, dz), r = [dx / len, dy / len, dz / len];
    for (let t = Math.max(0.05, Math.hypot(ex - hx, ez - hz) - 1.4); t < len + 3; t += 0.01) {
      const py = ey + r[1] * t; if (py < 0) return false;
      if (py < heapY(Math.hypot(ex + r[0] * t - hx, ez + r[2] * t - hz))) return deep(ex, ey, ez, r[0], r[1], r[2], hx, hz, t, 1) < len;
    }
    return false;
  };
  const map = getMap(2, true), [hx, hz] = LEAVES[3];
  it('hide in the picture whom they hide from the camera', () => {
    const rng = new Rng(8); let same = 0, n = 0, unfair = 0, odd = 0;
    for (let i = 0; i < 1500; i++) {
      const sp = rng.pick([CHICKEN, CAT, RABBIT] as Species[]), a = rng.next() * TAU, d = rng.range(1.5, 10), ex = hx + Math.sin(a) * d, ez = hz + Math.cos(a) * d, ra = rng.next() * TAU, rr = Math.sqrt(rng.next()) * 1, yaw = rng.next() * TAU;
      for (const [f, u] of SPEC[sp].hit) {
        const x = hx + Math.sin(ra) * rr + Math.sin(yaw) * f, z = hz + Math.cos(ra) * rr + Math.cos(yaw) * f, y = u * 0.7;
        const rule = !clearLine(map, [], [], 1, ex, EYE, ez, x, y, z), plain = !clearLine(getMap(2), [], [], 1, ex, EYE, ez, x, y, z); if (plain) continue;
        const pic = covered(hx, hz, ex, EYE, ez, x, y, z); n++;
        if (rule === pic) same++; else if (pic) unfair++; else odd++;
      }
    }
    expect(n).toBeGreaterThan(3000);
    // Photographed behind leaves that looked solid, or seen and not to be had: a grazing ray in a thousand.
    expect(unfair / n).toBeLessThan(0.002); expect(odd / n).toBeLessThan(0.02); expect(same / n).toBeGreaterThan(0.98);
  });
  it('show a small animal from close by, and not from across the yard', () => {
    const see = (d: number): number => { let n = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (!covered(hx, hz, hx + Math.sin(a) * d, EYE, hz + Math.cos(a) * d, hx, 0.25, hz)) n++; } return n / 24; };
    expect(see(1.2)).toBe(1); for (const d of [3, 6, 12]) expect(see(d), `${d} m`).toBe(0);
  });
  it('do nothing about whoever lies still', () => {
    const empty = new LeafPiles(new THREE.Scene()), full = new LeafPiles(new THREE.Scene()), cam = new THREE.PerspectiveCamera();
    const shape = (p: LeafPiles): number[] => [...(p.mesh.geometry.attributes.aStir.array as Float32Array), ...(p.mesh.instanceMatrix.array as Float32Array)];
    for (const p of [empty, full]) p.set(map.leaves);
    for (let i = 0; i < 50; i++) { empty.update(0.05, i * 0.05, cam, []); full.update(0.05, i * 0.05, cam, [{ x: hx, z: hz, speed: 0 }, { x: hx + 0.5, z: hz, speed: 0.05 }]); expect(shape(full)).toEqual(shape(empty)); }
    full.update(0.05, 3, cam, [{ x: hx, z: hz, speed: 1.4 }]); expect(shape(full)).not.toEqual(shape(empty));
    for (let i = 0; i < 60; i++) full.update(0.05, 3, cam, [{ x: hx, z: hz, speed: 0 }]);
    // Calm again, and nothing says that anybody has been here but the place, which nothing reads any more.
    expect(full.mesh.geometry.attributes.aStir.getZ(3)).toBe(0); expect(stirs(0)).toBe(0); expect(stirs(5)).toBe(1);
  });
  it('are all there, each where the rules have it', () => {
    for (const y of YARDS) {
      const p = new LeafPiles(new THREE.Scene()), at = getMap(y, true).leaves, m = new THREE.Matrix4(); p.set(at); expect(p.mesh.count).toBe(at.length);
      at.forEach((h, i) => { p.mesh.getMatrixAt(i, m); expect([m.elements[12], m.elements[14]].map((v) => +v.toFixed(3)), `yard ${y}`).toEqual([h.x, h.z]); });
      // And the last one stirs like the first.
      const l = at.length - 1; p.update(0.05, 0, new THREE.PerspectiveCamera(), [{ x: at[l].x, z: at[l].z, speed: 5 }]); expect(p.mesh.geometry.attributes.aStir.getZ(l)).toBe(1);
    }
  });
  it('are one call, and none when it is not autumn', () => { const s = new THREE.Scene(), p = new LeafPiles(s); expect(s.children).toHaveLength(1); p.set(map.leaves); expect(p.mesh.visible).toBe(true); p.set([]); expect(p.mesh.visible).toBe(false); expect(heapY(0)).toBeGreaterThanOrEqual(LEAF.h); });
});

describe('marks in the frost, drawn', () => {
  const white = (() => { for (let x = -46; x < 46; x++) for (let z = -36; z < 36; z++) { let n = 0; while (n < 20 && frosty(x + n, z) > 0.8) n++; if (n === 20) return { x, z }; } throw new Error('no frost'); })();
  const walk = (key: number): Tracks => { const t = new Tracks(); for (let i = 0; i < 100; i++) t.step(i, [{ key, x: white.x + i * 0.15, z: white.z, y: 0, swim: false, act: 0 }]); return t; };
  it('are the marks there are, and say nothing about who or where to', () => {
    const t = walk(7), s = new Scuffs(new THREE.Scene()), a = s.mesh.geometry.attributes.aMark as THREE.InstancedBufferAttribute; s.update(t, 100);
    expect(t.marks.length).toBeGreaterThan(10); expect(s.mesh.geometry.instanceCount).toBe(t.marks.length); expect(a.itemSize).toBe(3);
    t.marks.forEach((m, i) => { expect(a.getX(i)).toBeCloseTo(m.x, 4); expect(a.getY(i)).toBeCloseTo(m.z, 4); expect(a.getZ(i)).toBe(m.t); });
    const u = new Scuffs(new THREE.Scene()); u.update(walk(99), 100); expect(u.mesh.geometry.attributes.aMark.array).toEqual(a.array);
  });
  it('send only what is new, and cost nothing without frost', () => {
    const t = walk(1), s = new Scuffs(new THREE.Scene()), a = s.mesh.geometry.attributes.aMark as THREE.InstancedBufferAttribute; s.update(t, 100); a.clearUpdateRanges(); const v = a.version;
    s.update(t, 101); expect(a.version).toBe(v); expect(a.updateRanges).toHaveLength(0);
    const n = t.marks.length; for (let i = 100; i < 106; i++) t.step(i, [{ key: 1, x: white.x + i * 0.15, z: white.z, y: 0, swim: false, act: 0 }]);
    s.update(t, 106); const sent = a.updateRanges.reduce((x, r) => x + r.count, 0); expect(t.marks.length).toBeGreaterThan(n); expect(sent).toBe((t.marks.length - n) * 3);
    t.cover(); s.update(t, 107); for (let i = 0; i < t.marks.length; i++) expect(a.getZ(i)).toBe(-1);
    // An old photograph shows the ground as it was, and afterwards it is today again.
    const u = s.mesh.material.uniforms.uTick; expect(s.asOf(40, () => u.value as number)).toBe(40); expect(u.value).toBe(107); expect(() => s.asOf(3, () => { throw new Error('no paper'); })).toThrow(); expect(u.value).toBe(107);
    s.update(null, 108); expect(s.mesh.visible).toBe(false); s.update(new Tracks(), 109); expect(s.mesh.visible).toBe(false); expect(MARK_LIFE).toBe(400);
  });
});
