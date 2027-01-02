// Every animal on screen, human or not, goes through this one code path.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { buried } from '../shared/body.ts';
import { WORK } from '../shared/chores.ts';
import { DT, EMERGE_TICKS, MORPH_TICKS, MURMUR_HEAR, STARTLE_TICKS, T, TICK_RATE } from '../shared/constants.ts';
import { getMap, inMud, type SpotKind } from '../shared/map.ts';
import { clamp, lerp, smooth, TAU, wrap } from '../shared/math.ts';
import type { PhotoAnimal } from '../shared/protocol.ts';
import { Act, bit, BUFFALO, BURROW_IN, BURROW_OUT, BURROW_TICKS, CAT, CHICKEN, COATS, DOG, DUCK, GOAT, GOOSE, HOP_TICKS, HOP_WIND, hushTicks, isWork, PIG, RABBIT, SHEEP, SPEC, SPECIES_KEYS, type Species } from '../shared/species.ts';
import type { AudioApi, CueKind, Sfx } from './contracts.ts';
import type { Assets, Gait } from './assets.ts';
import { skinnedMeshes } from './assets.ts';
import { remix, Rig, type Remix } from './rig.ts';
import type { Fx, PuffKind } from './scene/fx.ts';
import { PAINT, paintMaterial, TORCHLIGHT } from './scene/paint.ts';
import type { RenderAnimal } from './timeline.ts';

export interface Stage {
  fx: Fx; audio: AudioApi; ear: THREE.Vector3; cue(kind: CueKind, x: number, z: number, reach: number, id?: number): void;
  /** Something in the sky that everybody has to see. */
  look?: { x: number; y: number; z: number } | null;
}

// ------------------------------------------------------------------ ten kinds of body
const is = (set: number, sp: number): boolean => (set & (1 << sp)) !== 0;
const BIRDS = bit(CHICKEN, DUCK, GOOSE), WALLOWS = bit(PIG, BUFFALO), HOOFED = bit(PIG, GOAT, SHEEP, BUFFALO);
/** How much of everything: gold when it changes, dust when it lands. A chicken is a bit less than one, a buffalo nearly two. */
const bulk = (sp: Species): number => 0.5 + SPEC[sp].radius * 1.9;
interface Make {
  /** Contact shadow: length for width. */
  long: number;
  /** Footfall: sound, loudness at a walk, pitch. */
  step: Sfx; loud: number; pitch: number;
  /** What a gallop looks like to somebody who cannot hear it, and how far it carries. */
  cue: CueKind; carry: number;
}
const MAKE: readonly Make[] = [
  { long: 1.2, step: 'pad', loud: 0.5, pitch: 1.1, cue: 'flap', carry: 9 }, { long: 1.25, step: 'pad', loud: 0.55, pitch: 0.95, cue: 'flap', carry: 8 },
  { long: 1.55, step: 'hoof', loud: 0.5, pitch: 0.95, cue: 'hooves', carry: 9 }, { long: 1.5, step: 'hoof', loud: 0.5, pitch: 1.12, cue: 'hooves', carry: 9 },
  { long: 1.3, step: 'pad', loud: 0.6, pitch: 0.85, cue: 'flap', carry: 9 }, { long: 1.35, step: 'hoof', loud: 0.45, pitch: 1.05, cue: 'hooves', carry: 9 },
  { long: 1.6, step: 'hoof', loud: 0.9, pitch: 0.62, cue: 'hooves', carry: 12 }, { long: 1.4, step: 'pad', loud: 0.5, pitch: 0.8, cue: 'hooves', carry: 8 },
  // Nobody has ever heard a cat arrive.
  { long: 1.35, step: 'pad', loud: 0.2, pitch: 1.25, cue: 'hooves', carry: 4 }, { long: 1.15, step: 'pad', loud: 0.35, pitch: 0.9, cue: 'hooves', carry: 5 },
];

/** One moment of a performance: the sound begins, or something flies. `ahead`: metres in front; unset = at the mouth. */
interface Beat { at: number; say?: Sfx; puff?: PuffKind; n?: number; ahead?: number; up?: number; back?: boolean }
const at = (seconds: number, b: Omit<Beat, 'at'>): Beat => ({ at: T(seconds), ...b });
/** Act1 and Act2 of every species. The times are those of the clips in blender/<species>.py. */
const BEATS: readonly (readonly [readonly Beat[], readonly Beat[]])[] = [
  [[at(0.4, { say: 'peck' }), at(0.73, { say: 'peck' }), at(1.1, { say: 'peck' })], [at(0.8, { say: 'scratch' }), at(0.9, { puff: 'dirt', n: 9, ahead: -0.15, back: true })]],
  [[at(0.9, { say: 'preen' })], [at(0.7, { say: 'dip' })]],
  [[at(0.45, { say: 'root' }), at(0.6, { puff: 'dirt', n: 3 }), at(1.15, { puff: 'dirt', n: 7 })], [at(0.95, { say: 'roll' })]],
  [[at(0.6, { puff: 'grass', n: 4, up: 0.12 }), at(0.78, { say: 'chew' })], [at(0.7, { say: 'thump', puff: 'dust', n: 3, ahead: 0 })]],
  [[at(0.48, { say: 'hiss' })], [at(0.65, { say: 'nibble' }), at(0.95, { puff: 'grass', n: 2 })]],
  [[at(0.6, { puff: 'grass', n: 4 }), at(0.9, { say: 'chew' })], [at(0.2, { say: 'shake' }), at(0.5, { puff: 'dust', n: 4, ahead: 0, up: 0.55 }), at(0.7, { puff: 'dust', n: 4, ahead: 0, up: 0.55 })]],
  [[at(0.7, { puff: 'grass', n: 7 }), at(0.95, { say: 'cud' })], [at(0.75, { puff: 'dust', n: 5, ahead: 0 }), at(0.95, { say: 'roll' })]],
  [[at(0.3, { say: 'gulp' })], [at(0.35, { say: 'pant', puff: 'dust', n: 3, ahead: 0.25 })]],
  [[at(0.65, { say: 'lap' })], [at(0.6, { say: 'lick' })]],
  [[at(0.3, { say: 'nibble' }), at(0.5, { puff: 'grass', n: 1 })], [at(0.3, { say: 'sniff' })]],
];

// ------------------------------------------------------------------ new tricks for old bones
const HEAD = /^(neck|head|jaw|ear)/i, FACE = /^(neck|head|jaw|ear|comb|wattle|eye|lid)/;
/** Frozen for this many ticks before the stiff topple. */
const FREEZE = 15;
const wave = (k: number, n: number, ph = 0): number => Math.sin((k * n + ph) * TAU);
/** There and back, slower at both ends. */
const between = (a: number, b: number, n = 1) => (k: number): number => lerp(a, b, 0.5 - 0.5 * Math.cos(k * n * TAU));
/** The part of the meal during which the nose is down: from, to, and how long a round of it lasts at work. */
const MEAL: Partial<Record<Species, readonly [number, number, number]>> = { [PIG]: [0.58, 1.24, 1], [GOAT]: [0.4, 0.6, 0.5], [DOG]: [0.34, 0.78, 0.7], [CAT]: [0.66, 1.08, 0.8], [RABBIT]: [0.4, 0.72, 0.55] };

/** Jobs are not in the Blender files. They are cut from what an animal does anyway, so nobody at work looks like somebody at work. */
function jobs(sp: Species, clips: readonly THREE.AnimationClip[]): THREE.AnimationClip[] {
  const long = (n: string): number => clips.find((c) => c.name === n)?.duration ?? 1, out: Remix[] = [], does = (k: SpotKind): boolean => is(WORK[k]?.who ?? 0, sp), bird = is(BIRDS, sp), meal = MEAL[sp];
  // Shoulder to it, feet treading. The legs stay upright while the body leans.
  const w = long('Walk'), lean = bird ? 11 : sp === BUFFALO ? 2 : 3.4, tilt = (k: number): number => lean * (1 + 0.5 * wave(k, 1)), legs = bird ? ['legL', 'legR'] : ['legFL', 'legFR', 'legBL', 'legBR'];
  out.push({ name: 'Heave', dur: clamp(w * 2.6, 0.9, 1.5), from: 'Walk', at: (k) => k * w, turn: { body: (k) => [tilt(k)], ...Object.fromEntries(legs.map((l) => [l, (k: number) => [-tilt(k)] as const])), neck: (k) => [(is(HOOFED, sp) ? 24 : 8) - 4 * wave(k, 1)], head: () => [is(HOOFED, sp) ? 10 : -6] } });
  if (does('nest')) {
    // At home, and awake: the body of a sleeper, the head of somebody waiting for a tram.
    const d = long('Rest'), i = long('Idle'), fuss = (k: number): number => Math.max(0, 1 - Math.abs(k - 0.2) / 0.12, 1 - Math.abs(k - 0.7) / 0.12);
    out.push({ name: 'Sit', dur: d, from: 'Rest', at: (k) => k * d, take: [{ bones: FACE, from: 'Idle', at: (k) => k * i }], turn: { body: (k) => [0, 8 * fuss(k) * wave(k, 16), 5 * fuss(k) * wave(k, 16, 0.2)], tail: (k) => [0, 14 * fuss(k) * wave(k, 32)] } });
  }
  if (meal) {
    const [a, b, d] = meal;
    out.push({ name: 'Gnaw', dur: d, from: 'Act1', at: between(a, b), turn: { neck: (k) => [3 + 3 * wave(k, 2), 4 * wave(k, 1)] } });
    if (does('dig') && sp !== PIG) out.push({ name: 'Dig', dur: 1, from: 'Act1', at: between(a, a + 0.1), take: [{ bones: /^tail/, from: 'Act1', at: between(a, b) }], turn: { body: (k) => [3 * wave(k, 4)], neck: (k) => [-10 - 4 * wave(k, 4), 8 * wave(k, 1)], legFL: (k) => [-18 - 30 * wave(k, 4)], legFR: (k) => [-18 + 30 * wave(k, 4)] } });
    // Something hangs there. The rabbit has to stand up for it.
    if (does('rope') || does('porch')) out.push({ name: 'Nip', dur: 0.9, from: sp === RABBIT ? 'Act2' : 'Idle', at: () => (sp === RABBIT ? 0.7 : 0), turn: { neck: (k) => [(sp === GOAT ? 26 : -10) + 3 * wave(k, 2), 5 * wave(k, 1)], head: (k) => [sp === GOAT ? 8 : -4, 0, 7 * wave(k, 1, 0.25)], jaw: (k) => [9 + 9 * wave(k, 4)], tail: (k) => [0, (sp === DOG ? 26 : 4) * wave(k, 3)] } });
  }
  // Nothing under the feet. They go on walking anyway, in case it helps.
  const paddle = (mid: number, much: number, ph: number) => (k: number): readonly [number] => [mid + much * wave(k, 2, ph)], kick: Remix['turn'] = bird
    ? { legL: paddle(8, 30, 0), legR: paddle(8, 30, 0.5), shinL: paddle(20, 18, 0.2), shinR: paddle(20, 18, 0.7), wingL: (k) => [0, -34 - 6 * wave(k, 5), 24 + 20 * wave(k, 5, 0.1)], wingR: (k) => [0, 34 + 6 * wave(k, 5), -24 - 20 * wave(k, 5, 0.1)] }
    : { legFL: paddle(-14, 26, 0), legFR: paddle(-14, 26, 0.5), legBL: paddle(16, 22, 0.55), legBR: paddle(16, 22, 0.05), shinFL: paddle(26, 20, 0.22), shinFR: paddle(26, 20, 0.72), shinBL: paddle(-16, 14, 0.77), shinBR: paddle(-16, 14, 0.27) };
  out.push({ name: 'Float', dur: 2.4, from: 'Idle', at: () => 0, turn: { ...kick, body: (k) => [-5 + 4 * wave(k, 1), 0, 6 * wave(k, 1, 0.3)], neck: (k) => [10 + 5 * wave(k, 1, 0.5), 14 * wave(k, 1, 0.15)], tail: (k) => [0, 16 * wave(k, 2)] } });
  if (does('high') || does('herd')) out.push({ name: 'Guard', dur: 5.2, from: 'Stare', at: (k) => (k * 5.2) % long('Stare'), turn: { neck: (k) => [-5, 26 * clamp(1.7 * wave(k, 1), -1, 1)], head: (k) => [-2, 8 * clamp(1.7 * wave(k, 1), -1, 1)] } });
  if (does('deep')) out.push({ name: 'Dive', dur: 1, from: 'Swim', at: (k) => k * long('Swim'), take: [{ bones: FACE, from: 'Act2', at: between(0.76, 0.98) }], turn: { tail: (k) => [0, 16 * wave(k, 3)], neck: (k) => [0, 7 * wave(k, 1)] } });
  return out.flatMap((r) => remix(clips, r) ?? []);
}
/** Strokes of work in one round of a clip. */
const STROKES: Record<string, number> = { Gnaw: 1, Dig: 2, Nip: 2, Heave: 1, Dive: 1, Sit: 2 };
/** What kind of job is done here? Everybody can see where it stands, so this is no secret. Places are the same in every yard. */
function placeOf(act: number, x: number, z: number): SpotKind | null {
  let best: SpotKind | null = null, bd = 2;
  for (const s of getMap(2).spots) if (WORK[s.kind]?.act === act) { const d = Math.hypot(s.x - x, s.z - z) - s.r; if (d < bd) { bd = d; best = s.kind; } }
  return best;
}

/** Mud sits thickest where the mud was. Lighter than a black buffalo, darker than a pink pig. */
function muddied(src: THREE.BufferGeometry, color: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const p = src.getAttribute('position'), out = new Float32Array(p.count * 3), c = new THREE.Color(), wet = new THREE.Color('#49342a'), dry = new THREE.Color('#77604c'); src.computeBoundingBox(); const h = src.boundingBox!.max.y;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) / h, z = p.getZ(i), blot = Math.sin(x * 17 + z * 9) * Math.sin(z * 13 - y * 11) * Math.sin(y * 9 + x * 7 + 1), k = clamp(1.02 - y * 0.42 + blot * 0.5, 0.25, 0.95);
    c.fromBufferAttribute(color, i).lerp(blot > 0.1 ? dry : wet, k).toArray(out, i * 3);
  }
  return new THREE.BufferAttribute(out, 3);
}

interface Kit { scene: THREE.Object3D; clips: THREE.AnimationClip[]; call?: THREE.AnimationClip; coats: THREE.BufferGeometry[]; mud: THREE.BufferGeometry[]; gait: Gait }
/** Where the teeth meet, from the hinge of the jaw, and the size of a stick and of the key in that mouth. The key is larger than life: it has to be seen. */
const BITE: Partial<Record<Species, readonly [up: number, ahead: number, stick: number, key: number]>> = { [DOG]: [0.012, 0.085, 1, 1.7], [CAT]: [0.004, 0.062, 0.62, 1.45] };
const COLORS = [0xf3ead6, 0xd8c27a, 0xe3a294, 0xb9a88c, 0xf4f0e4, 0xe9dfc8, 0x6d6a70, 0xc99a5f, 0xd98f4a, 0x9c7f63];

function standIn(sp: Species): THREE.Object3D {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: COLORS[sp] });
  for (const [f, u, r] of SPEC[sp].hit) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); s.position.set(0, u, f); g.add(s); }
  return g;
}

export class AnimalKits {
  private kits: (Kit | null)[];
  private readonly loads: (THREE.Object3D | null)[];
  constructor(a: Assets) {
    this.loads = [null, a.kit3?.scene.getObjectByName('stick') ?? null, a.kit3?.scene.getObjectByName('key') ?? null];
    this.kits = a.animals.map((g, i) => {
      if (!g) return null;
      const mesh = skinnedMeshes(g.scene)[0];
      const coats: THREE.BufferGeometry[] = [], mud: THREE.BufferGeometry[] = [];
      if (mesh) for (let c = 0; c < COATS; c++) {
        const src = mesh.geometry, geo = new THREE.BufferGeometry();
        geo.setIndex(src.index);
        for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) { const at = src.getAttribute(k); if (at) geo.setAttribute(k, at); }
        geo.setAttribute('color', src.getAttribute(c ? `color_${c}` : 'color') ?? src.getAttribute('color'));
        coats.push(geo);
        if (is(WALLOWS, i)) { const m = geo.clone(); for (const k of Object.keys(geo.attributes)) m.setAttribute(k, geo.attributes[k]); m.setIndex(geo.index); m.setAttribute('color', muddied(geo, geo.getAttribute('color'))); mud.push(m); }
      }
      const callSrc = g.animations.find((c) => c.name === 'Call');
      const call = callSrc ? new THREE.AnimationClip('CallHead', callSrc.duration, callSrc.tracks.filter((t) => HEAD.test(t.name.split('.')[0]))) : undefined;
      return { scene: g.scene, clips: [...g.animations, ...jobs(i as Species, g.animations)], call, coats, mud, gait: a.gait[SPECIES_KEYS[i]] ?? { walk: SPEC[i].walk, run: SPEC[i].run } };
    });
  }
  make(sp: Species, coat: number): { model: THREE.Object3D; rig: Rig | null; gait: Gait; meshes: THREE.Mesh[]; coats: readonly [clean?: THREE.BufferGeometry, muddy?: THREE.BufferGeometry] } {
    const k = this.kits[sp];
    if (!k) { const model = standIn(sp); return { model, rig: null, gait: { walk: 1, run: 1 }, meshes: [], coats: [] }; }
    const model = clone(k.scene), meshes = skinnedMeshes(model);
    for (const m of meshes) {
      if (k.coats[coat]) m.geometry = k.coats[coat];
      m.material = paintMaterial(); m.castShadow = true; m.receiveShadow = false;
      m.boundingSphere = sp === BUFFALO ? new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 2.1) : new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.5);
    }
    return { model, rig: new Rig(model, k.clips, k.call), gait: k.gait, meshes, coats: [k.coats[coat], k.mud[coat]] };
  }
  /** 1 = a stick, 2 = the key, as it lies across the mouth. */
  load(what: number, sp: Species): THREE.Object3D {
    const src = this.loads[what], o = src ? src.clone() : new THREE.Mesh(new THREE.BoxGeometry(what === 1 ? 0.5 : 0.2, 0.035, 0.035), new THREE.MeshLambertMaterial({ color: what === 1 ? 0x7c5634 : 0xd9a53a })), [up, ahead, ...size] = BITE[sp] ?? [0, 0.06, 0.8, 1.5];
    if (src) o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) m.material = paintMaterial({ scale: 2.4 }); });
    o.position.set(0, up, ahead); o.scale.setScalar(size[what - 1]); return o;
  }
}

/** a times b, both without perspective: half the work of the general case. */
function mul(a: ArrayLike<number>, b: ArrayLike<number>, out: number[] | Float32Array, o: number): void {
  for (let c = 0; c < 16; c += 4) { const x = b[c], y = b[c + 1], z = b[c + 2], w = c === 12 ? 1 : 0; out[o + c] = a[0] * x + a[4] * y + a[8] * z + a[12] * w; out[o + c + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w; out[o + c + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w; }
}
const LOCAL = new Array<number>(16).fill(0);
/** A hundred skeletons are four thousand bones a frame, and three.js asks each of them politely. This goes down the whole chain in one go, parents first, and on to the matrices for the graphics card. */
function limber(hip: THREE.Object3D): void {
  const chain: { b: THREE.Object3D; up: number[]; me: number[] }[] = [], rest: THREE.Object3D[] = [];
  (function down(b: THREE.Object3D, up: number[]): void { chain.push({ b, up, me: b.matrixWorld.elements }); for (const c of b.children) if ((c as THREE.Bone).isBone) down(c, b.matrixWorld.elements); else rest.push(c); })(hip, hip.parent!.matrixWorld.elements);
  if (rest.length) return;
  hip.updateMatrixWorld = () => {
    for (const { b, up, me } of chain) {
      const { x, y, z, w } = b.quaternion, s = b.scale, p = b.position, l = LOCAL;
      l[0] = (1 - 2 * (y * y + z * z)) * s.x; l[1] = 2 * (x * y + w * z) * s.x; l[2] = 2 * (x * z - w * y) * s.x;
      l[4] = 2 * (x * y - w * z) * s.y; l[5] = (1 - 2 * (x * x + z * z)) * s.y; l[6] = 2 * (y * z + w * x) * s.y;
      l[8] = 2 * (x * z + w * y) * s.z; l[9] = 2 * (y * z - w * x) * s.z; l[10] = (1 - 2 * (x * x + y * y)) * s.z;
      l[12] = p.x; l[13] = p.y; l[14] = p.z;
      mul(up, l, me, 0);
    }
  };
}
function stitch(k: THREE.Skeleton): void {
  const pairs = k.bones.map((b, i) => [b.matrixWorld.elements, k.boneInverses[i].elements] as const);
  k.update = () => { const out = k.boneMatrices as Float32Array; for (let i = 0; i < pairs.length; i++) { mul(pairs[i][0], pairs[i][1], out, i * 16); out[i * 16 + 15] = 1; } if (k.boneTexture) k.boneTexture.needsUpdate = true; };
}

/** How far a neck goes round and back, in degrees: the head turns with the saucer, the feet stay where they are. */
const NECK: readonly (readonly [round: number, back: number])[] = [[105, 62], [95, 56], [42, 30], [72, 48], [95, 60], [62, 42], [46, 32], [78, 54], [82, 58], [64, 50]];
const STILL = new THREE.Quaternion(), QT = new THREE.Quaternion(), ET = new THREE.Euler(0, 0, 0, 'YXZ'), EYE = new THREE.Vector3();
interface Joint { b: THREE.Object3D; was: THREE.Quaternion; round: number; back: number }

const frameGeo = ((): THREE.BufferGeometry => {
  // White photo border, a little thicker at the bottom like an instant print.
  const s = new THREE.Shape(); s.moveTo(-0.72, -0.72); s.lineTo(0.72, -0.72); s.lineTo(0.72, 0.6); s.lineTo(-0.72, 0.6); s.closePath();
  const h = new THREE.Path(); h.moveTo(-0.63, -0.45); h.lineTo(-0.63, 0.51); h.lineTo(0.63, 0.51); h.lineTo(0.63, -0.45); h.closePath();
  s.holes.push(h);
  return new THREE.ShapeGeometry(s);
})();

export class AnimalView {
  readonly root = new THREE.Group();
  private readonly squash = new THREE.Group();
  private model!: THREE.Object3D; private rig: Rig | null = null; private gait!: Gait; private meshes: THREE.Mesh[] = []; private coats: readonly (THREE.BufferGeometry | undefined)[] = [];
  sp: Species; readonly coat: number;
  private act = -1; private call = 0; private hush = 0; private said = 0; private lastActF = 0; private lastSpeed = 0; private skid = 0; private foot = 0;
  private muddy = false; private wet = false; private hopAir = false;
  /** Kind of place where it works, how far round the clip was, how far it has tipped over, what it carries, and whether it is down a hole. */
  private place$: SpotKind | null = null; private stroke = 0; private tip = 0; private held = 0; private load: THREE.Object3D | null = null; private under = false;
  private frame: THREE.Mesh | null = null;
  private track = 0; private side = 1; private puff = 0;
  private state: RenderAnimal | null = null;
  /** Frame time its skeleton has not seen yet, and whether anybody can see it at all. */
  private owed = 0; private hidden = false; private shadowed = true;
  /** Where its skeleton begins. Nothing hangs on it that could be drawn, unless it carries something: three.js need not look through four thousand bones a frame to find that out. */
  private hips: THREE.Object3D[] = [];
  /** Neck and head, as the clip left them; how far they follow something in the sky, and where that is. */
  private joints: Joint[] = []; private eyes: THREE.Object3D[] = []; private bent = false; private gaze = 0; private round = 0; private back = 0;
  /** Nothing under its feet, and nobody holding it any more. */
  falling = false; private aloft = 0;
  readonly voice: number;
  seen = 0;
  x = 0; z = 0; y = 0;

  constructor(private readonly kits: AnimalKits, readonly id: number, sp: Species, coat: number, readonly size: number) {
    this.sp = sp; this.coat = coat; this.voice = ((id * 73) % 97) / 97;
    this.root.add(this.squash);
    // A hundred skeletons are a lot of arithmetic. Those nobody sees keep the pose they had.
    const walk = this.root.updateMatrixWorld.bind(this.root);
    this.root.updateMatrixWorld = (force) => { if (this.hidden && !force) return; walk(force); this.load?.updateMatrixWorld(true); };
    this.build(sp);
  }
  private build(sp: Species): void {
    if (this.model) { this.squash.remove(this.model); this.release(); }
    this.sp = sp;
    const k = this.kits.make(sp, this.coat);
    this.model = k.model; this.rig = k.rig; this.gait = k.gait; this.meshes = k.meshes; this.coats = k.coats; this.muddy = false; this.shadowed = true; this.held = 0; this.load = null;
    const bone = (n: string): THREE.Object3D | undefined => (this.rig ? this.model.getObjectByName(n) : undefined), top = bone('neckTop'), joint = (n: string, round: number, back: number): Joint[] => { const b = bone(n); return b ? [{ b, was: new THREE.Quaternion(), round, back }] : []; };
    this.joints = top ? [...joint('neck', 0.25, 0.2), ...joint('neckTop', 0.3, 0.25), ...joint('head', 0.45, 0.55)] : [...joint('neck', 0.45, 0.4), ...joint('head', 0.55, 0.6)];
    this.eyes = ['eyeL', 'eyeR'].flatMap((n) => bone(n) ?? []); this.bent = false;
    this.hips = []; this.model.traverse((o) => { if ((o as THREE.Bone).isBone && !(o.parent as THREE.Bone | null)?.isBone) this.hips.push(o); }); this.bare(true);
    this.hips.forEach(limber); for (const m of this.meshes) if ((m as THREE.SkinnedMesh).isSkinnedMesh) stitch((m as THREE.SkinnedMesh).skeleton);
    this.squash.add(this.model);
  }
  private bare(on: boolean): void { for (const b of this.hips) b.visible = !on; }

  /** Every body has its own bones, and three.js keeps those in a texture of their own until told otherwise. */
  private release(): void {
    this.rig?.dispose();
    for (const m of this.meshes) (m as THREE.SkinnedMesh).skeleton?.dispose();
  }

  private tint(muddy: boolean): void {
    if (muddy === this.muddy) return;
    this.muddy = muddy;
    const g = this.coats[muddy ? 1 : 0];
    if (g) for (const m of this.meshes) m.geometry = g;
  }
  private carry(what: number): void {
    if (what === this.held) return;
    this.held = what; this.load?.removeFromParent(); this.load = null;
    const jaw = what ? this.model.getObjectByName('jaw') : null;
    if (jaw) jaw.add((this.load = this.kits.load(what, this.sp)));
    this.bare(!this.load);
  }

  /** Everybody who stands about looks up when something flies over. Whoever eats, works, runs or sleeps has better things to do. */
  private follow(s: RenderAnimal, look: Stage['look'], dt: number): void {
    const free = !!look && s.speed < 0.08 && (s.act === Act.None || s.act === Act.Stare || (s.act === Act.Rest && (this.eyes[0]?.scale.y ?? 0) > 0.5)) && !this.falling;
    if (!free && this.gaze < 0.001) { this.gaze = 0; return; }
    if (free) {
      const [most, high] = NECK[s.sp], hit = SPEC[s.sp].hit[2], dx = look!.x - s.x, dz = look!.z - s.z, flat = Math.hypot(dx, dz), deg = THREE.MathUtils.RAD2DEG;
      let a = wrap(Math.atan2(dx, dz) - s.yaw) * deg;
      // Right behind it is as far one way as the other. It stays with the side it has chosen.
      if (Math.abs(a) > 145 && this.gaze > 0.05 && a * this.round < 0) a = -a;
      // From straight below there is no left and no right.
      a = clamp(a, -most, most) * smooth(flat / 1.2); const b = clamp(Math.atan2(look!.y - s.y - hit[1] * s.size, Math.max(0.3, flat - hit[0])) * deg, -20, high);
      const k = this.gaze < 0.02 ? 1 : 1 - Math.exp(-dt * 7); this.round += (a - this.round) * k; this.back += (b - this.back) * k;
    }
    // Some are quicker on the uptake than others, and it has nothing to do with what they are.
    this.gaze = clamp(this.gaze + (free ? dt : -dt) / (0.45 + this.voice * 0.5), 0, 1);
  }
  /** The mixer writes only what has changed, so it has to find the bones as it left them. */
  private unbend(): void { if (this.bent) for (const j of this.joints) j.b.quaternion.copy(j.was); this.bent = false; }
  private bend(): void {
    if (!this.gaze) return;
    const k = smooth(this.gaze), rad = THREE.MathUtils.DEG2RAD * k; this.bent = true;
    for (const j of this.joints) { const q = j.b.quaternion; j.was.copy(q); q.slerp(STILL, k * 0.9).premultiply(QT.setFromEuler(ET.set(-this.back * j.back * rad, this.round * j.round * rad, 0))); }
  }

  /** What the torch finds in the dark before it finds anything else: two sparks. The same for everybody who has eyes, and for nobody who has them shut. */
  glint(cam: THREE.Vector3, put: (x: number, y: number, z: number, k: number) => void): void {
    const { at, to, lit, slope } = TORCHLIGHT, dx = this.x - at.x, dy = this.y + 0.4 - at.y, dz = this.z - at.z, d = dx * to.x + dy * to.y + dz * to.z;
    if (this.hidden || d < 0.5 || d > 30 || dx * dx + dy * dy + dz * dz - d * d > (d * slope + 1.2) ** 2) return;
    for (const e of this.eyes) {
      const open = e.scale.y; if (open < 0.35) continue;
      e.updateWorldMatrix(true, false); EYE.setFromMatrixPosition(e.matrixWorld);
      const x = EYE.x - at.x, y = EYE.y - at.y, z = EYE.z - at.z, l = Math.hypot(x, y, z), c = x * to.x + y * to.y + z * to.z, off = Math.sqrt(Math.max(0, l * l - c * c)) / Math.max(0.1, c * slope);
      const vx = EYE.x - cam.x, vy = EYE.y - cam.y, vz = EYE.z - cam.z, v = Math.hypot(vx, vy, vz) || 1;
      // Brightest for whoever holds the lamp.
      const home = smooth(((x * vx + y * vy + z * vz) / (l * v) - 0.93) / 0.06), k = smooth((1.15 - off) / 0.5) * lit * (0.22 + 0.78 * home) * Math.min(1, open) * clamp((26 - l) / 8, 0, 1);
      if (k > 0.02) put(EYE.x, EYE.y, EYE.z, k);
    }
  }

  /** Which clip, where in it. Pure function of the public state. `call`: how far into a call, 0..1, or below zero. */
  private pose(s: { sp: Species; act: number; actF: number; speed: number; swim: boolean }, skid: boolean, call = -1): void {
    const r = this.rig;
    if (!r) return;
    const spec = SPEC[s.sp], t = s.actF;
    switch (s.act) {
      case Act.Act1: r.scrub('Act1', t / spec.act1.dur); return;
      case Act.Act2: r.scrub('Act2', t / spec.act2.dur); return;
      case Act.Startle: r.scrub('Startle', t / STARTLE_TICKS); return;
      case Act.Hop: r.scrub(r.has('Hop') ? 'Hop' : 'Act2', t / HOP_TICKS); return;
      case Act.Rest: r.loop('Rest', 1, this.voice); return;
      case Act.Stare: r.loop('Stare', 1, 0); return;
      case Act.Caught: if (t > FREEZE) r.scrub('Caught', ((t - FREEZE) * DT) / r.duration('Caught')); return;
      case Act.Morph: r.scrub('Startle', Math.min(1, t / 5)); return;
      // Head first down the hole; on the other side first the ears, then the question whether it was worth it.
      case Act.Burrow: if (t < BURROW_IN) r.scrub('Burrow', t / BURROW_IN); else r.scrub('Act2', lerp(0.46, 0.95, clamp((t - BURROW_OUT) / (BURROW_TICKS - BURROW_OUT), 0, 1))); return;
      case Act.Sit: r.loop('Sit', 1, this.voice); return;
      case Act.Heave: r.loop('Heave', 1, 0); return;
      case Act.Dive: r.loop('Dive', 1, 0); return;
      case Act.Float: r.loop('Float', 1, this.voice); return;
      case Act.Guard: r.loop(r.has('Guard') ? 'Guard' : 'Stare', 1, 0); return;
      case Act.Gnaw: { const p = this.place$, n = p === 'rope' || p === 'porch' || p === 'latch' ? 'Nip' : p === 'dig' ? 'Dig' : 'Gnaw'; r.loop(r.has(n) ? n : 'Gnaw', 1, 0); return; }
    }
    // Faster on the way down. It does not help either.
    if (this.falling) { r.loop('Float', 2.2, this.voice); return; }
    if (s.swim && r.has('Swim')) { r.loop('Swim', 0.5 + s.speed * 0.45, this.voice); return; }
    if (skid) { r.loop('Skid', 1, 0); return; }
    const walk = this.gait.walk * this.size, run = this.gait.run * this.size;
    // On its feet and with time on its hands, it calls with everything it has. Otherwise only the head does.
    if (s.speed < 0.08) { if (call >= 0) r.scrub('Call', call); else r.loop('Idle', 1, this.voice); }
    else if (s.speed < spec.walk * 1.3) r.loop('Walk', clamp(s.speed / walk, 0.25, 2.2), this.voice);
    else r.loop('Run', clamp(s.speed / run, 0.4, 1.6), this.voice);
  }

  /** `every`: the skeleton moves only each so many frames; 0 = not at all. */
  update(s: RenderAnimal, dt: number, stage: Stage | null, far: boolean, every = 1, turn = 0, seen = true, shadow = true): void {
    const spec = SPEC[s.sp], out = this.under;
    this.under = buried(s.act, s.actF); if (this.under) seen = false;
    this.hidden = !seen; this.root.visible = seen; this.state = s;
    this.aloft = s.act === Act.Float ? 0.3 : this.aloft - dt;
    this.falling = s.act === Act.None && !s.swim && s.y > 0.2 && (this.aloft > 0 || this.y - s.y > dt * (this.falling ? 0.3 : 1.4));
    this.follow(s, stage?.look, dt);
    if (shadow !== this.shadowed) { this.shadowed = shadow; for (const m of this.meshes) m.castShadow = shadow; }
    // --- Species change: old body lingers as a golden outline. The pop comes from the morph event, so a faked one sounds the same. ---
    if (s.sp !== this.sp) {
      if (stage) { const g = this.bake(); if (g) stage.fx.ghost(g); stage.fx.burst(s.x, s.y, s.z, Math.max(bulk(s.sp), bulk(this.sp))); }
      this.build(s.sp);
    }
    if (s.act !== this.act) this.enter(s, stage);
    if (s.call > this.call) this.said = 0;
    if (s.call > this.call && stage) { stage.audio.play(SPECIES_KEYS[s.sp], { x: s.x, y: s.y + spec.camY, z: s.z, voice: this.voice }); stage.cue('call', s.x, s.z, 20, this.id); }
    this.call = s.call;
    // Under its breath: the same voice, but only for those who stand close.
    if (s.hush > this.hush && stage) { const d = Math.hypot(stage.ear.x - s.x, stage.ear.z - s.z); if (d < MURMUR_HEAR && !this.under) stage.audio.play(SPECIES_KEYS[s.sp], { x: s.x, y: s.y + spec.camY, z: s.z, voice: this.voice, gain: 0.3 * (1 - (d / MURMUR_HEAR) ** 2), rate: 1.06 + this.voice * 0.14 }); }
    if (s.hush > this.hush) this.said = 0;
    this.hush = s.hush;
    // The count comes in whole ticks; the mouth moves in between.
    const all = s.call > 0 ? spec.callTicks : hushTicks(s.sp), left = s.call || s.hush; this.said = clamp(this.said + dt * TICK_RATE, all - left, all - left + 1);

    const drop = (this.lastSpeed - s.speed) / Math.max(dt, 1e-3);
    if (s.sp === PIG) { if (drop > 1.5 && s.speed > 1.6) { if (this.skid <= 0 && stage && this.near(stage, 16)) stage.audio.play('skid', { x: s.x, y: 0, z: s.z }); this.skid = 0.22; } else this.skid -= dt; if (s.speed < 0.5) this.skid = 0; }
    this.lastSpeed += (s.speed - this.lastSpeed) * Math.min(1, dt * 12);

    this.owed = Math.min(0.5, this.owed + dt);
    if (this.rig && every && !this.under && (turn + this.id) % every === 0) {
      const dt = this.owed, k = left ? this.said / all : -1; this.owed = 0;
      this.unbend();
      this.pose(s, this.skid > 0 && s.act === Act.None, s.call > 0 ? k : -1);
      this.rig.call(s.act === Act.Caught ? -1 : k, s.call > 0 ? 1 : 0.55);
      // The instant of the photograph: nothing moves at all.
      if (!(s.act === Act.Caught && s.actF <= FREEZE)) this.rig.update(dt, out ? 0 : isWork(s.act) ? 0.22 : s.act === Act.Float ? 0.3 : s.act === Act.None || s.act === Act.Rest ? 0.16 : 0.08);
      this.bend();
    }
    this.tint(s.mud && is(WALLOWS, s.sp)); this.carry(s.mouth);
    this.tip = clamp(this.tip + (s.act === Act.Dive ? dt : -dt) / 0.4, 0, 1);
    this.place(s);
    if (stage && !far) this.effects(s, dt, stage);
    this.lastActF = s.actF;
  }

  /** Somebody else's camera is about to look: be there, in today's pose. Until the next update(). */
  wake(): void {
    if (this.under) return;
    this.hidden = false; this.root.visible = true;
    if (this.owed > 0 && this.state && this.rig) { this.unbend(); this.pose(this.state, false); this.rig.update(this.owed, 0.08); this.bend(); this.owed = 0; }
  }

  private place(s: { x: number; y: number; z: number; yaw: number; act: number; actF: number; swim: boolean; low?: number }): void {
    this.x = s.x; this.y = s.y; this.z = s.z;
    // On the way down the clip does the falling.
    const y = (s.act === Act.Burrow && s.actF < BURROW_IN ? Math.max(0, s.y) : s.y) - (s.low ?? 0);
    this.root.position.set(s.x, y + (s.swim ? Math.sin(performance.now() * 0.0021 + this.voice * 9) * 0.012 : 0), s.z);
    this.root.rotation.y = s.yaw;
    let sy = this.size, sx = this.size, shake = 0;
    if (s.act === Act.Morph) { const k = clamp(s.actF / MORPH_TICKS, 0, 1), e = k * k; sy *= 1 - 0.5 * e; sx *= 1 + 0.34 * e; shake = Math.sin(s.actF * 9) * 0.05 * k; }
    else if (s.act === Act.Emerge) { const k = clamp(s.actF / EMERGE_TICKS, 0, 1), b = 1 + Math.sin(k * Math.PI * 2.5) * 0.3 * (1 - k) - 0.45 * (1 - k) ** 4; sy *= b; sx *= 1 / Math.sqrt(Math.max(0.4, b)); }
    this.squash.scale.set(sx, sy, sx); this.squash.rotation.z = shake;
    // Bottoms up: over the middle of the hull, not over the feet.
    const p = smooth(this.tip) * 1.25, c = SPEC[this.sp].hit[0][1] * this.size;
    this.squash.rotation.x = p; this.squash.position.set(0, c - c * Math.cos(p) - 0.11 * smooth(this.tip), -c * Math.sin(p));
  }

  private near(st: Stage, r: number): boolean { return (st.ear.x - this.x) ** 2 + (st.ear.z - this.z) ** 2 < r * r; }

  private enter(s: RenderAnimal, st: Stage | null): void {
    const was = this.act; this.act = s.act; this.hopAir = false; this.stroke = 0;
    // Somebody met in the middle of something: what has happened is over, and not worth a sound.
    this.lastActF = was < 0 ? s.actF : -1; this.place$ = isWork(s.act) ? placeOf(s.act, s.x, s.z) : null;
    if (!st || was < 0) return;
    if (s.act === Act.Morph) st.fx.gather(s.x, s.y, s.z, bulk(s.sp) * 0.95);
    if (s.act === Act.Startle && this.near(st, 14)) { st.audio.play('startle', { x: s.x, y: s.y + 0.4, z: s.z, voice: this.voice }); if (is(BIRDS, s.sp)) st.fx.puff(s.x, s.y + 0.4, s.z, 'feather', s.sp === CHICKEN ? 3 : 1); }
  }

  /** Dust, feathers, footfalls: all derived from what is visible anyway. */
  private effects(s: RenderAnimal, dt: number, st: Stage): void {
    const at = { x: s.x, y: s.y + 0.2, z: s.z, voice: this.voice }, close = this.near(st, 12);
    const spec = SPEC[s.sp], make = MAKE[s.sp];
    const passed = (tick: number): boolean => this.lastActF < tick && s.actF >= tick;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), nose = spec.hit[2][0] * this.size;
    const puff = (kind: PuffKind, n: number, ahead = nose, up = 0.06, back = false): void => st.fx.puff(s.x + fx * ahead, s.y + up, s.z + fz * ahead, kind, n, back ? s.yaw + Math.PI : undefined);
    if (s.act === Act.Act1 || s.act === Act.Act2) {
      const i = s.act === Act.Act1 ? 0 : 1;
      for (const b of BEATS[s.sp][i]) if (passed(b.at)) {
        if (b.say && close) st.audio.play(s.swim && b.say === 'nibble' ? 'dip' : b.say, at);
        if (b.puff && !s.swim) puff(b.puff, b.n!, b.ahead, b.up, b.back);
      }
      if (i && s.swim && passed(T(0.9))) st.fx.splash(s.x + fx * 0.25, s.z + fz * 0.25, 0.4);
      if (i && is(WALLOWS, s.sp) && passed(spec.act2.peak - 2)) { const mud = inMud(s.x, s.z); puff(mud ? 'mud' : 'dust', s.sp === PIG ? 8 : 14, 0, 0.15); if (mud && close) st.audio.play('squelch', at); }
    }
    if (s.act === Act.Dive && passed(5)) st.fx.dive(s.x + fx * 0.2, s.z + fz * 0.2);
    if (isWork(s.act)) this.toil(s, st, at, puff);
    if (s.act === Act.Burrow) {
      // Two holes, two handfuls of earth. What lies between them is nobody's business.
      if (passed(BURROW_IN - 2)) { st.fx.burrow(s.x, s.z, s.yaw + Math.PI, false); if (this.near(st, 14)) st.audio.play('burrow', at); }
      if (passed(BURROW_OUT)) { st.fx.burrow(s.x, s.z, s.yaw, true); if (this.near(st, 14)) st.audio.play('burrow', { ...at, rate: 1.12 }); }
    }
    if (s.act === Act.Hop) {
      if (!this.hopAir && s.actF > 5) this.hopAir = true;
      if (passed(HOP_TICKS - 1)) { st.fx.puff(s.x, s.y, s.z, 'hay', 6); if (close) st.audio.play('thump', at); }
    }
    // Water.
    if (s.swim !== this.wet) { this.wet = s.swim; st.fx.splash(s.x, s.z, 0.7); st.audio.play('splash', at); st.cue('splash', s.x, s.z, 14, this.id); }
    if (s.swim && s.speed > 0.2) st.fx.wake(s.x, s.z, s.yaw, s.speed);

    // Feet.
    const clip = s.speed > spec.walk * 1.3 ? 'Run' : 'Walk', ph = this.rig?.phase(clip) ?? -1;
    if (ph >= 0 && s.speed > 0.3 && !s.swim && s.act === Act.None) {
      const half = ph < 0.5 ? 0 : 1;
      if (half !== this.foot) {
        this.foot = half;
        if (close) { st.audio.play(make.step, { ...at, gain: make.loud * (clip === 'Run' ? 1.7 : 1), rate: make.pitch }); if (is(BIRDS, s.sp) && clip === 'Run') st.audio.play('flap', at); }
        if (clip === 'Run') { st.cue(make.cue, s.x, s.z, make.carry, this.id); puff('dust', s.sp === BUFFALO ? 4 : s.sp >= CAT ? 1 : 2, -spec.radius, 0.05); if (is(BIRDS, s.sp) && Math.random() < (s.sp === CHICKEN ? 0.2 : 0.07)) puff('feather', 1, 0, 0.4); }
      }
    }
    if (s.mud && is(WALLOWS, s.sp) && s.speed > 0.2 && !inMud(s.x, s.z)) {
      this.track += s.speed * dt;
      if (this.track > spec.radius * 0.85) { this.track = 0; const w = s.sp === PIG ? 0 : (this.side = -this.side) * 0.2; st.fx.track(s.x + fz * w, s.z - fx * w, s.yaw); }
    }
    if (this.skid > 0) { this.puff -= dt; if (this.puff < 0) { this.puff = 0.06; st.fx.puff(s.x + fx * 0.3, 0.05, s.z + fz * 0.3, 'dust', 2); } }
  }

  /** Strokes of work, heard and seen only from close by. In step with the clip, which has no idea whose head it is moving. */
  private toil(s: RenderAnimal, st: Stage, at: { x: number; y: number; z: number; voice: number }, puff: (kind: PuffKind, n: number, ahead?: number, up?: number, back?: boolean) => void): void {
    const r = this.rig, ph = r?.phase(r.current) ?? -1, n = STROKES[r?.current ?? ''] ?? 0, was = this.stroke;
    if (ph < 0) return;
    this.stroke = ph;
    if (!n || (ph >= was && Math.floor(ph * n) === Math.floor(was * n))) return;
    if (!this.near(st, 10)) return;
    const say = (name: Sfx, gain = 1): void => st.audio.play(name, { ...at, gain }), nose = SPEC[s.sp].hit[2][0] * this.size, p = this.place$;
    switch (s.act) {
      case Act.Sit: say('hay', 0.35); puff('straw', 2, 0, 0.16); break;
      case Act.Gnaw:
        if (p === 'dig' || p === 'bed') { say('dig', s.sp === RABBIT ? 0.7 : 1); puff('earth', p === 'dig' ? 4 : 2, nose * 0.9, 0.04, r!.current === 'Dig'); }
        else if (p === 'rope') { say('gnaw'); puff('straw', 1, nose, SPEC[s.sp].hit[2][1]); }
        else say('gnaw', 0.5);
        break;
      case Act.Heave: say('shove', p === 'bell' || p === 'trap' ? 0.45 : 1); if (p === 'post') { puff('earth', 3, nose + 0.2); puff('chip', 1, nose + 0.2, 0.5); } else if (p !== 'bell' && p !== 'trap') puff('straw', 3, nose + 0.3, 1); break;
      case Act.Dive: say('dip', 0.55); st.fx.bubbles(s.x + Math.sin(s.yaw) * 0.2, s.z + Math.cos(s.yaw) * 0.2, 2); break;
    }
  }

  /** The unmistakable capture look: stuck inside a print, drained of colour. */
  snapFrame(camX: number, camZ: number): void {
    if (this.frame) return;
    // Large enough for the whole animal, standing on the ground.
    const h = SPEC[this.sp].hit, half = Math.max(...h.map(([f, , r]) => Math.abs(f) + r)), s = (0.5 + Math.max(half * 1.2, (h[2][1] + h[2][2]) * 0.62)) * this.size;
    const f = (this.frame = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ color: '#fbf4e4', side: THREE.DoubleSide })));
    f.scale.setScalar(s);
    const yaw = Math.atan2(camX - this.x, camZ - this.z);
    // Child of root, so undo its yaw.
    const g = new THREE.Group(); g.rotation.y = yaw - this.root.rotation.y; f.position.set(0, s * 0.53, SPEC[this.sp].radius * 1.5 + 0.05); f.rotation.z = (this.voice - 0.5) * 0.14; g.add(f); this.root.add(g);
    for (const m of this.meshes) m.material = paintMaterial({ tint: '#e9dcc0' });
  }

  showFrame(on: boolean): void { if (this.frame) { this.frame.visible = on; (this.frame.material as THREE.MeshBasicMaterial).color.set('#fbf4e4').multiplyScalar(1 - 0.9 * PAINT.uNight.value); } }

  /** Static copy of the current skinned pose, in world space. */
  private bake(): THREE.Object3D | null {
    const src = this.meshes[0] as THREE.SkinnedMesh | undefined;
    if (!src?.isSkinnedMesh) return null;
    this.root.updateMatrixWorld(true);
    const geo = src.geometry, pos = geo.getAttribute('position'), out = new Float32Array(pos.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { src.getVertexPosition(i, v); v.applyMatrix4(src.matrixWorld); out.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.computeVertexNormals();
    return new THREE.Mesh(g);
  }

  /** Jump straight to a recorded pose (end-of-round photo). */
  freeze(p: PhotoAnimal & { low?: number }): void {
    const s = { sp: p.sp, act: p.act, actF: p.act === Act.Caught ? 0 : p.actT, speed: p.speed, swim: p.swim };
    this.under = buried(p.act, p.actT); this.root.visible = !this.under; this.place$ = isWork(p.act) ? placeOf(p.act, p.x, p.z) : null; this.tip = p.act === Act.Dive ? clamp((p.actT * DT) / 0.4, 0, 1) : 0;
    if (p.act !== Act.Caught) this.pose(s, false);
    this.rig?.update(this.voice * 0.9 + 0.05, 0);
    this.tint(p.mud && is(WALLOWS, p.sp)); this.carry(p.mouth);
    this.place({ ...p, actF: p.actT });
  }
  dispose(): void { this.release(); (this.frame?.material as THREE.Material | undefined)?.dispose(); this.root.removeFromParent(); }
}

const MAX = 160;
const GLINT_VERT = /* glsl */`
attribute vec4 iAt; varying vec2 vQ; varying float vK;
void main() {
  vQ = position.xy * 2.0; vK = iAt.w;
  vec4 mv = viewMatrix * vec4( iAt.xyz, 1.0 ); float d = length( mv.xyz );
  // In front of the eye it comes from, and never smaller than a dot.
  mv.xyz *= 1.0 - min( 0.2, 0.03 / d ); mv.xy += vQ * max( 0.03, d * 0.0034 );
  gl_Position = projectionMatrix * mv;
}`, GLINT_FRAG = /* glsl */`
varying vec2 vQ; varying float vK;
void main() { float r = length( vQ ), a = vK * ( smoothstep( 0.5, 0.22, r ) * 0.75 + 0.25 * max( 0.0, 1.0 - r ) ); gl_FragColor = vec4( vec3( 0.8, 1.0, 0.62 ) * a, 1.0 ); }`;
/** Squared distances: full care, every third frame, every fifth; and where a real shadow is worth its price. */
const NEAR2 = 22 ** 2, MID2 = 40 ** 2, EAR2 = 14 ** 2, SHADOW2 = 24 ** 2;
export class AnimalSet {
  readonly views = new Map<number, AnimalView>();
  readonly group = new THREE.Group();
  private readonly blobs: THREE.InstancedMesh;
  /** Eyes in the torchlight. One draw, and none by day. */
  private readonly sparks: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly sparkAt = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 8), 4); private sparkN = 0;
  private readonly spark = (x: number, y: number, z: number, k: number): void => { if (this.sparkN < MAX * 2) this.sparkAt.setXYZW(this.sparkN++, x, y, z, k); };
  private frame = 0;
  private readonly frustum = new THREE.Frustum(); private readonly ball = new THREE.Sphere();
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  constructor(readonly kits: AnimalKits, scene: THREE.Scene) {
    scene.add(this.group);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(52,34,20,.62)'); r.addColorStop(0.55, 'rgba(52,34,20,.34)'); r.addColorStop(1, 'rgba(52,34,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAX);
    this.blobs.frustumCulled = false; this.blobs.renderOrder = 1; scene.add(this.blobs);
    const quad = new THREE.PlaneGeometry(1, 1), sg = new THREE.InstancedBufferGeometry(); sg.index = quad.index; sg.setAttribute('position', quad.attributes.position); sg.setAttribute('iAt', this.sparkAt.setUsage(THREE.DynamicDrawUsage)); sg.instanceCount = 0;
    this.sparks = new THREE.Mesh(sg, new THREE.ShaderMaterial({ vertexShader: GLINT_VERT, fragmentShader: GLINT_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    this.sparks.name = 'glints'; this.sparks.frustumCulled = false; this.sparks.renderOrder = 6; this.sparks.matrixAutoUpdate = false; scene.add(this.sparks);
  }

  update(list: readonly RenderAnimal[], dt: number, stage: Stage, cam: THREE.Camera, extra: { x: number; z: number } | null): void {
    this.frame++;
    cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse));
    // Through binoculars a far animal is a near one.
    const zoom = Math.max(1, 0.6 / Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360)) ** -2;
    let n = 0;
    for (const a of list) {
      let v = this.views.get(a.id);
      if (!v) { v = new AnimalView(this.kits, a.id, a.sp, a.coat, a.size); this.views.set(a.id, v); this.group.add(v.root); }
      v.seen = this.frame;
      const d2 = (a.x - cam.position.x) ** 2 + (a.z - cam.position.z) ** 2;
      // Wide enough for the shadow and for whatever the next frame turns to.
      this.ball.center.set(a.x, a.y + 0.6, a.z); this.ball.radius = 3.2;
      const seen = this.frustum.intersectsSphere(this.ball);
      v.update(a, dt, stage, d2 > 900, seen ? (d2 * zoom < NEAR2 ? 1 : d2 * zoom < MID2 ? 3 : 5) : d2 < EAR2 ? 3 : 0, this.frame, seen, d2 < SHADOW2);
      // Walking through somebody's picture frame should not fill the lens with cardboard.
      v.showFrame(d2 > 2.6);
      if (n < MAX - 1 && !a.swim && !buried(a.act, a.actF)) n = a.act === Act.Float || v.falling ? this.under(n, { ...a, y: 0 }, clamp(1 - a.y * 0.2, 0.3, 1)) : this.under(n, a, a.act === Act.Hop ? 1 - 0.95 * Math.sin(clamp((a.actF - HOP_WIND) / (HOP_TICKS - HOP_WIND), 0, 1) * Math.PI) : 1);
    }
    for (const [id, v] of this.views) if (v.seen !== this.frame) { v.dispose(); this.views.delete(id); }
    if (extra) n = this.blob(n, extra.x, 0, extra.z, 0, 0.95, 1);
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
    // The brown of an afternoon shadow would shine in the dark.
    (this.blobs.material as THREE.MeshBasicMaterial).color.setScalar(1 - PAINT.uNight.value);
    this.sparkN = 0; if (TORCHLIGHT.lit > 0) for (const v of this.views.values()) v.glint(cam.position, this.spark);
    // Visible for the very first frame, so that its shader is ready when the lights go out.
    this.sparks.visible = this.sparkN > 0 || this.frame < 3; this.sparks.geometry.instanceCount = this.sparkN; if (this.sparkN) this.sparkAt.needsUpdate = true;
  }
  /** The dark spot an animal stands on. It goes down a hole together with its owner. */
  private under(n: number, a: { sp: Species; x: number; y: number; z: number; yaw: number; size: number }, k = 1): number { return this.blob(n, a.x, Math.max(0, a.y), a.z, a.yaw, SPEC[a.sp].radius * 2.5 * a.size * k * clamp(1 + a.y / 0.7, 0, 1), MAKE[a.sp].long); }
  private blob(n: number, x: number, y: number, z: number, yaw: number, w: number, long: number): number {
    this.q.setFromAxisAngle(this.v.set(0, 1, 0), yaw); this.m.compose(this.v.set(x, y + 0.025, z), this.q, this.s.set(w, 1, w * long)); this.blobs.setMatrixAt(n, this.m);
    return n + 1;
  }
  /** Before a picture from anywhere but the main camera. */
  wake(): void { for (const v of this.views.values()) v.wake(); }
  /** Contact shadows for a rebuilt moment instead of the live one. The next update() puts the live ones back. */
  shade(list: readonly PhotoAnimal[]): void {
    let n = 0;
    for (const a of list) if (n < MAX && a.y > -0.05) n = this.under(n, a);
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
  }
  clear(): void { for (const v of this.views.values()) v.dispose(); this.views.clear(); this.blobs.count = 0; }
}
