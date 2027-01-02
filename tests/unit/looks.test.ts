// Does everybody stand out from the ground in every season, and is white never whiter than it may be? No picture is taken here:
// this is the light of paint.ts once more, in plain numbers, with the coats as they come out of the models.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { landTexture, LOOKS, ROOFS, turn, VALUE, YEAR, type Dye, type Look } from '../../src/client/scene/seasons.ts';
import { hills, LOOK, SUN_DIR } from '../../src/client/scene/sky.ts';
import { smooth } from '../../src/shared/math.ts';
import { FROST_RES, FROST_W, frosty } from '../../src/shared/frost.ts';
import { FULL, getMap } from '../../src/shared/map.ts';
import { SEASONS } from '../../src/shared/season.ts';
import { PAINTED } from '../../src/shared/soil.ts';
import { COATS, SPECIES_KEYS } from '../../src/shared/species.ts';

type V3 = readonly [number, number, number];
const smoothstep = (a: number, b: number, x: number): number => smooth((x - a) / (b - a));
const lin = (hex: string): V3 => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const col = (c: THREE.Color): V3 => [c.r, c.g, c.b];
const srgb = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), unsrgb = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

// ------------------------------------------------------------------ the twin of LIGHT_END and of three's neutral curve
const SUN: V3 = [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z];
/** What the screen shows (sRGB, 0..1) of paint `c` that faces `n`, seen from `v`, so many metres away. */
function shown(l: Look, c: V3, n: V3, v: V3, d: number, sunny = true): V3 {
  const raw = dot(n, SUN), lit = sunny ? smoothstep(-0.06, 0.86, raw) : 0, up = n[1] * 0.5 + 0.5, air = mix(col(l.fill.ground), col(l.fill.sky), up), sun = col(l.sun.color), b = (raw * 0.5 + 0.5) ** 2, rim = (1 - Math.max(0, dot(n, v))) ** 4, sheen: V3 = [0.42, 0.4, 0.38], low = Math.min(1, Math.max(0, n[1] * 0.6 + 0.5));
  let o = [0, 1, 2].map((i) => c[i] * (lit * sun[i] * l.sun.power + air[i] * l.fill.power) / Math.PI + c[i] * l.fill.bounce[i] * b + (c[i] * 0.7 + 0.05) * sheen[i] * rim * low);
  const value = dot(o as unknown as V3, [0.3, 0.55, 0.15]), chalk = 0.24 + (0.06 - 0.24) * smoothstep(0.02, 0.35, value);
  o = o.map((x, i) => x + (value * [1.02, 0.98, 1][i] - x) * chalk + [0.008, 0.0068, 0.0076][i]);
  const toe = Math.max(0, Math.min(...o)); o = o.map((x) => x + (toe < 0.04 ? 0.4 * Math.sqrt(toe) : toe + 0.04) - toe);
  const x = Math.min(...o), off = x < 0.08 ? x - 6.25 * x * x : 0.04; o = o.map((q) => q - off);
  const peak = Math.max(...o); if (peak > 0.76) { const to = 1 - 0.24 * 0.24 / (peak + 0.24 - 0.76), g = 1 - 1 / (0.15 * (peak - to) + 1); o = o.map((q) => q * to / peak * (1 - g) + to * g); }
  const fog = smoothstep(l.fog.near, l.fog.far, d), f = col(l.fog.color).map(srgb);
  return o.map((q, i) => srgb(Math.min(1, Math.max(0, q))) * (1 - fog) + f[i] * fog) as unknown as V3;
}
/** How different two colours look (OKLab). 0.02 can just be told apart side by side. */
function lab(c: V3): V3 {
  const [r, g, b] = c.map(unsrgb), L = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b), M = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), S = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * L + 0.793617785 * M - 0.0040720468 * S, 1.9779984951 * L - 2.428592205 * M + 0.4505937099 * S, 0.0259040371 * L + 0.7827717662 * M - 0.808675766 * S];
}
const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// ------------------------------------------------------------------ the forty coats
interface Gltf { meshes: { primitives: { attributes: Record<string, number> }[] }[]; accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[]; bufferViews: { byteOffset?: number; byteStride?: number }[] }
/** Every seventh vertex of a coat: patches and all, because a spotted goat is not grey. */
function coat(key: string, n: number): V3[] {
  const f = readFileSync(`public/models/${key}.glb`), end = 20 + f.readUInt32LE(12), j = JSON.parse(f.subarray(20, end).toString()) as Gltf, bin = f.subarray(end + 8), at = j.meshes[0].primitives[0].attributes, a = j.accessors[at[`COLOR_${n}`]], view = j.bufferViews[a.bufferView];
  const size = a.componentType === 5126 ? 4 : a.componentType === 5123 ? 2 : 1, step = view.byteStride ?? size * (a.type === 'VEC4' ? 4 : 3), from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0), read = (o: number): number => (size === 4 ? bin.readFloatLE(o) : size === 2 ? bin.readUInt16LE(o) / 65535 : bin[o] / 255), out: V3[] = [];
  for (let i = 0; i < a.count; i += 7) out.push([0, 1, 2].map((k) => read(from + i * step + k * size)) as unknown as V3);
  return out;
}
const HERD = SPECIES_KEYS.flatMap((k) => Array.from({ length: COATS }, (_, i) => ({ name: `${k} ${i}`, paint: coat(k, i) })));

// ------------------------------------------------------------------ what they stand on
/** As the shaders do it: what was light stays lighter than what was dark. */
const dyed = (c: V3, [to, k]: Dye, value: number): V3 => mix(c, scale(col(to), dot(c, [0.3, 0.55, 0.15]) / value), k);
/** The pots of ground.ts: meadow, trodden meadow, earth, straw. Frost lies on the meadow, thinner between the blades. */
const MEADOW = lin('#8d9a58'), LIT = lin('#a6a863'), EARTH = lin('#c49c6e'), STRAW = lin('#dcb864');
const grounds = (l: Look): Record<'grass' | 'earth' | 'hay' | 'frost', V3> => ({ grass: dyed(MEADOW, l.grass, VALUE.grass), earth: EARTH, hay: STRAW, frost: l.frost.ground ? mix(dyed(MEADOW, l.grass, VALUE.grass), col(l.frost.color), l.frost.ground * 0.85) : dyed(LIT, l.grass, VALUE.grass) });
/** The farm as everybody has learnt to read it: this light, and grass nobody had dyed yet. */
const TODAY: Look = { ...LOOKS.autumn, grass: [LOOKS.autumn.grass[0], 0] };

const side = Math.hypot(SUN[0], SUN[2]), FLANKS: V3[] = [[SUN[0] / side * 0.95, 0.3, SUN[2] / side * 0.95], [-SUN[0] / side * 0.95, 0.3, -SUN[2] / side * 0.95]], UP: V3 = [0, 1, 0];
/** From the eye of somebody who stands d metres away, about as tall as the Farmer. */
const from = (d: number): V3 => { const r = Math.hypot(d, 1.4); return [0.6 * d / r, 1.4 / r, 0.8 * d / r]; };
/** How well the less lucky flank of an animal stands out from the ground: every spot of its coat for itself, then the average. */
function stands(l: Look, d: number): Record<string, number[]> {
  const body = HERD.map((a) => FLANKS.map((n) => a.paint.map((p) => lab(shown(l, p, n, [n[0], 0.1, n[2]], d)))));
  return Object.fromEntries(Object.entries(grounds(l)).map(([k, c]) => { const g = lab(shown(l, c, UP, from(d), d)); return [k, body.map((b) => Math.min(...b.map((f) => f.reduce((s, q) => s + apart(q, g), 0) / f.length)))]; }));
}
const mean = (a: readonly number[]): number => a.reduce((s, x) => s + x, 0) / a.length;

describe('the looks of the year', () => {
  for (const d of [10, 30]) {
    const was = stands(TODAY, d), before = HERD.map((_, i) => mean(Object.values(was).map((v) => v[i])));
    for (const s of SEASONS) it(`${s}: all forty coats stand out at ${d} m, on grass, earth, straw and frost`, () => {
      const now = stands(LOOKS[s], d);
      for (const [k, v] of Object.entries(now)) {
        // 0.02 can just be told apart side by side. This is five times as much, on the worst ground for the worst coat.
        // One coat on one ground may lose more than the average does: rabbit 2 on the pale meadow is a quarter harder to see in autumn and winter than it was.
        v.forEach((x, i) => { expect(x, `${HERD[i].name} on ${k}`).toBeGreaterThan(0.1); expect(x / was[k][i], `${HERD[i].name} on ${k}, against today`).toBeGreaterThan(0.72); });
        // Measured: 0.89 at worst, and that is grass in winter.
        expect(mean(v), k).toBeGreaterThan(mean(was[k]) * 0.88);
      }
      // Nobody has been given a worse year than he had: each coat, over all the ground there is.
      HERD.forEach((a, i) => expect(mean(Object.values(now).map((v) => v[i])), a.name).toBeGreaterThan(before[i] * 0.85));
    });
  }
  it('has one light per season, and today\'s belongs to autumn', () => {
    const { sun, fill, fog } = LOOKS.autumn; expect([sun.color.getHexString(), sun.power, fill.sky.getHexString(), fill.ground.getHexString(), fill.power, fog.color.getHexString(), fog.near, fog.far]).toEqual(['ffe5b8', 3.4, 'c3d3ec', 'ecd2ac', 1.65, 'ecd8b2', 32, 330]);
    for (const a of SEASONS) for (const b of SEASONS) if (a < b) expect(apart(lab(shown(LOOKS[a], grounds(LOOKS[a]).frost, UP, from(10), 10)), lab(shown(LOOKS[b], grounds(LOOKS[b]).frost, UP, from(10), 10))), `${a} and ${b}`).toBeGreaterThan(0.04);
  });
  it('shows the mountains whole from every corner of the yard', () => {
    const p = hills().getAttribute('position'); let most = 0;
    for (const x of [FULL.x0, FULL.x1]) for (const z of [FULL.z0, FULL.z1]) for (let i = 0; i < p.count; i++) most = Math.max(most, Math.hypot(p.getX(i) - x, p.getZ(i) - z));
    expect(p.count).toBeGreaterThan(400); expect(most).toBeGreaterThan(400); expect(LOOK.far).toBeGreaterThan(most);
  });
  it('never lets the haze into the yard', () => { for (const s of SEASONS) { const { near, far } = LOOKS[s].fog; expect(smoothstep(near, far, 30)).toBeLessThan(0.01); expect(smoothstep(near, far, 60)).toBeLessThan(0.08); } });
  it('has a white that stays below #C9D6E4', () => {
    const l = LOOKS.winter, light = (c: V3): number => dot(c.map(unsrgb) as unknown as V3, [0.2126, 0.7152, 0.0722]), most = light([0xc9 / 255, 0xd6 / 255, 0xe4 / 255]), rime = col(l.frost.color);
    // On the meadow, and on roofs, straw and rails at every tilt: there the sun takes back what it makes too bright (the thaw in paint.ts).
    expect(light(shown(l, mix(grounds(l).grass, rime, l.frost.ground), UP, from(10), 10))).toBeLessThan(most);
    for (const c of ['#B5493A', '#DDB55A', '#B9834C', '#74834A'].map(lin)) for (let t = 0; t < 1.5; t += 0.05) for (let a = 0; a < 6.3; a += 0.3) {
      const n: V3 = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], thaw = smoothstep(0.4, 1, dot(n, SUN));
      expect(light(shown(l, mix(c, scale(rime, 1 - 0.35 * thaw), l.frost.things * smoothstep(0.15, 0.65, n[1]) * (1 - 0.4 * thaw)), n, from(12), 12))).toBeLessThan(most * 1.05);
    }
  });
  it('puts frost where the rules have it, and nothing under a roof', () => {
    const box = new THREE.BoxGeometry(4, 5, 4).translate(0, 2.5, 0), t = landTexture(() => box), px = t.image.data as Uint8Array, at = (x: number, z: number): number[] => { const i = (Math.floor((z - PAINTED.z) * FROST_RES) * FROST_W + Math.floor((x - PAINTED.x) * FROST_RES)) * 4; return [...px.slice(i, i + 3)]; };
    for (let x = -52; x < 52; x += 3.7) for (let z = -42; z < 42; z += 3.1) expect(at(x, z)[0]).toBe(Math.round(frosty(x, z) * 255));
    const barn = getMap(2).objects.find((o) => o.kind === 'barn')!, tree = getMap(2).objects.find((o) => o.kind === 'tree')!;
    expect(at(barn.x, barn.z)[2] / 255 * ROOFS).toBeCloseTo(5, 1); expect(at(barn.x + 9, barn.z)[2]).toBe(0);
    expect(at(tree.x, tree.z)[1]).toBeGreaterThan(200); expect(at(-1, 1.8)[1]).toBe(0);
  });
  it('is a matter of a few numbers, and they come back', () => {
    const all = (): string => JSON.stringify(Object.entries(YEAR).map(([k, u]) => (k === 'uLies' ? 0 : u.value))), one = (s: (typeof SEASONS)[number]): string => { turn(LOOKS[s]); return all(); };
    const first = SEASONS.map(one); expect(new Set(first).size).toBe(4); expect(SEASONS.map(one)).toEqual(first);
  });
});
