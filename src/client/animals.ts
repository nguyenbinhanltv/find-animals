// Every animal on screen, human or not, goes through this one code path.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { DT, EMERGE_TICKS, MORPH_TICKS, MURMUR_HEAR, STARTLE_TICKS } from '../shared/constants.ts';
import { inMud } from '../shared/map.ts';
import { clamp } from '../shared/math.ts';
import type { PhotoAnimal } from '../shared/protocol.ts';
import { Act, CHICKEN, DUCK, GOAT, HOP_TICKS, hushTicks, PIG, SPEC, SPECIES_KEYS, type Species } from '../shared/species.ts';
import type { AudioApi, CueKind, Sfx } from './contracts.ts';
import type { Assets, Gait } from './assets.ts';
import { skinnedMeshes } from './assets.ts';
import { Rig } from './rig.ts';
import type { Fx } from './scene/fx.ts';
import { paintMaterial } from './scene/paint.ts';
import type { RenderAnimal } from './timeline.ts';

export interface Stage { fx: Fx; audio: AudioApi; ear: THREE.Vector3; cue(kind: CueKind, x: number, z: number, reach: number, id?: number): void }

interface Kit { scene: THREE.Object3D; clips: THREE.AnimationClip[]; call?: THREE.AnimationClip; coats: THREE.BufferGeometry[]; gait: Gait }
const HEAD = /^(neck|head|jaw|ear)/i;
/** Frozen for this many ticks before the stiff topple. */
const FREEZE = 15;
const CALL_SFX: readonly Sfx[] = ['chicken', 'duck', 'pig', 'goat'];
const ACT_SFX: readonly (readonly [Sfx, Sfx])[] = [['peck', 'scratch'], ['preen', 'dip'], ['root', 'roll'], ['chew', 'thump']];

function standIn(sp: Species): THREE.Object3D {
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: [0xf3ead6, 0xd8c27a, 0xe3a294, 0xb9a88c][sp] });
  for (const [f, u, r] of SPEC[sp].hit) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); s.position.set(0, u, f); g.add(s); }
  return g;
}

export class AnimalKits {
  private kits: (Kit | null)[];
  constructor(a: Assets) {
    this.kits = a.animals.map((g, i) => {
      if (!g) return null;
      const mesh = skinnedMeshes(g.scene)[0];
      const coats: THREE.BufferGeometry[] = [];
      if (mesh) for (let c = 0; c < 4; c++) {
        const src = mesh.geometry, geo = new THREE.BufferGeometry();
        geo.setIndex(src.index);
        for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) { const at = src.getAttribute(k); if (at) geo.setAttribute(k, at); }
        geo.setAttribute('color', src.getAttribute(c ? `color_${c}` : 'color') ?? src.getAttribute('color'));
        coats.push(geo);
      }
      const callSrc = g.animations.find((c) => c.name === 'Call');
      const call = callSrc ? new THREE.AnimationClip('CallHead', callSrc.duration, callSrc.tracks.filter((t) => HEAD.test(t.name.split('.')[0]))) : undefined;
      return { scene: g.scene, clips: g.animations, call, coats, gait: a.gait[SPECIES_KEYS[i]] ?? { walk: SPEC[i].walk, run: SPEC[i].run } };
    });
  }
  make(sp: Species, coat: number): { model: THREE.Object3D; rig: Rig | null; gait: Gait; meshes: THREE.Mesh[] } {
    const k = this.kits[sp];
    if (!k) { const model = standIn(sp); return { model, rig: null, gait: { walk: 1, run: 1 }, meshes: [] }; }
    const model = clone(k.scene), meshes = skinnedMeshes(model);
    for (const m of meshes) {
      if (k.coats[coat]) m.geometry = k.coats[coat];
      m.material = paintMaterial(); m.castShadow = true; m.receiveShadow = false;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.5);
    }
    return { model, rig: new Rig(model, k.clips, k.call), gait: k.gait, meshes };
  }
}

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
  private model!: THREE.Object3D; private rig: Rig | null = null; private gait!: Gait; private meshes: THREE.Mesh[] = [];
  sp: Species; readonly coat: number;
  private act = -1; private call = 0; private hush = 0; private lastActF = 0; private lastSpeed = 0; private skid = 0; private foot = 0;
  private muddy = false; private wet = false; private hopAir = false;
  private frame: THREE.Mesh | null = null;
  private track = 0; private puff = 0;
  private state: RenderAnimal | null = null;
  /** Frame time its skeleton has not seen yet, and whether anybody can see it at all. */
  private owed = 0; private hidden = false; private shadowed = true;
  readonly voice: number;
  seen = 0;
  x = 0; z = 0; y = 0;

  constructor(private readonly kits: AnimalKits, readonly id: number, sp: Species, coat: number, readonly size: number) {
    this.sp = sp; this.coat = coat; this.voice = ((id * 73) % 97) / 97;
    this.root.add(this.squash);
    // A hundred skeletons are a lot of arithmetic. Those nobody sees keep the pose they had.
    const walk = this.root.updateMatrixWorld.bind(this.root);
    this.root.updateMatrixWorld = (force) => { if (!this.hidden || force) walk(force); };
    this.build(sp);
  }
  private build(sp: Species): void {
    if (this.model) { this.squash.remove(this.model); this.release(); }
    this.sp = sp;
    const k = this.kits.make(sp, this.coat);
    this.model = k.model; this.rig = k.rig; this.gait = k.gait; this.meshes = k.meshes; this.muddy = false; this.shadowed = true;
    this.squash.add(this.model);
  }

  /** Every body has its own bones, and three.js keeps those in a texture of their own until told otherwise. */
  private release(): void {
    this.rig?.dispose();
    for (const m of this.meshes) (m as THREE.SkinnedMesh).skeleton?.dispose();
  }

  private tint(muddy: boolean): void {
    if (muddy === this.muddy) return;
    this.muddy = muddy;
    for (const m of this.meshes) m.material = muddy ? paintMaterial({ tint: '#8f6c4e' }) : paintMaterial();
  }

  /** Which clip, where in it. Pure function of the public state. */
  private pose(s: { sp: Species; act: number; actF: number; speed: number; swim: boolean }, skid: boolean): void {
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
    }
    if (s.swim && s.sp === DUCK) { r.loop('Swim', 0.5 + s.speed * 0.45, this.voice); return; }
    if (skid) { r.loop('Skid', 1, 0); return; }
    const walk = this.gait.walk * this.size, run = this.gait.run * this.size;
    if (s.speed < 0.08) r.loop('Idle', 1, this.voice);
    else if (s.speed < spec.walk * 1.3) r.loop('Walk', clamp(s.speed / walk, 0.25, 2.2), this.voice);
    else r.loop('Run', clamp(s.speed / run, 0.4, 1.6), this.voice);
  }

  /** `every`: the skeleton moves only each so many frames; 0 = not at all. */
  update(s: RenderAnimal, dt: number, stage: Stage | null, far: boolean, every = 1, turn = 0, seen = true, shadow = true): void {
    const spec = SPEC[s.sp];
    this.hidden = !seen; this.root.visible = seen; this.state = s;
    if (shadow !== this.shadowed) { this.shadowed = shadow; for (const m of this.meshes) m.castShadow = shadow; }
    // --- Species change: old body lingers as a golden outline. The pop comes from the morph event, so a faked one sounds the same. ---
    if (s.sp !== this.sp) {
      if (stage) { const g = this.bake(); if (g) stage.fx.ghost(g); stage.fx.burst(s.x, s.y, s.z, s.sp >= PIG || this.sp >= PIG ? 1.25 : 0.85); }
      this.build(s.sp);
    }
    if (s.act !== this.act) this.enter(s, stage);
    if (s.call > this.call && stage) { stage.audio.play(CALL_SFX[s.sp], { x: s.x, y: s.y + spec.camY, z: s.z, voice: this.voice }); stage.cue('call', s.x, s.z, 20, this.id); }
    this.call = s.call;
    // Under its breath: the same voice, but only for those who stand close.
    if (s.hush > this.hush && stage) { const d = Math.hypot(stage.ear.x - s.x, stage.ear.z - s.z); if (d < MURMUR_HEAR) stage.audio.play(CALL_SFX[s.sp], { x: s.x, y: s.y + spec.camY, z: s.z, voice: this.voice, gain: 0.3 * (1 - (d / MURMUR_HEAR) ** 2), rate: 1.06 + this.voice * 0.14 }); }
    this.hush = s.hush;

    const drop = (this.lastSpeed - s.speed) / Math.max(dt, 1e-3);
    if (s.sp === PIG) { if (drop > 1.5 && s.speed > 1.6) { if (this.skid <= 0 && stage && this.near(stage, 16)) stage.audio.play('skid', { x: s.x, y: 0, z: s.z }); this.skid = 0.22; } else this.skid -= dt; if (s.speed < 0.5) this.skid = 0; }
    this.lastSpeed += (s.speed - this.lastSpeed) * Math.min(1, dt * 12);

    this.owed = Math.min(0.5, this.owed + dt);
    if (this.rig && every && (turn + this.id) % every === 0) {
      const dt = this.owed; this.owed = 0;
      this.pose(s, this.skid > 0 && s.act === Act.None);
      this.rig.call(s.act === Act.Caught ? -1 : s.call > 0 ? 1 - s.call / spec.callTicks : s.hush > 0 ? 1 - s.hush / hushTicks(s.sp) : -1, s.call > 0 ? 1 : 0.55);
      // The instant of the photograph: nothing moves at all.
      if (!(s.act === Act.Caught && s.actF <= FREEZE)) this.rig.update(dt, s.act === Act.None || s.act === Act.Rest ? 0.16 : 0.08);
    }
    this.tint(s.mud && s.sp === PIG);
    this.place(s);
    if (stage && !far) this.effects(s, dt, stage);
    this.lastActF = s.actF;
  }

  /** Somebody else's camera is about to look: be there, in today's pose. Until the next update(). */
  wake(): void {
    this.hidden = false; this.root.visible = true;
    if (this.owed > 0 && this.state && this.rig) { this.pose(this.state, false); this.rig.update(this.owed, 0.08); this.owed = 0; }
  }

  private place(s: { x: number; y: number; z: number; yaw: number; act: number; actF: number; swim: boolean }): void {
    this.x = s.x; this.y = s.y; this.z = s.z;
    this.root.position.set(s.x, s.y + (s.swim ? Math.sin(performance.now() * 0.0021 + this.voice * 9) * 0.012 : 0), s.z);
    this.root.rotation.y = s.yaw;
    let sy = this.size, sx = this.size, shake = 0;
    if (s.act === Act.Morph) { const k = clamp(s.actF / MORPH_TICKS, 0, 1), e = k * k; sy *= 1 - 0.5 * e; sx *= 1 + 0.34 * e; shake = Math.sin(s.actF * 9) * 0.05 * k; }
    else if (s.act === Act.Emerge) { const k = clamp(s.actF / EMERGE_TICKS, 0, 1), b = 1 + Math.sin(k * Math.PI * 2.5) * 0.3 * (1 - k) - 0.45 * (1 - k) ** 4; sy *= b; sx *= 1 / Math.sqrt(Math.max(0.4, b)); }
    this.squash.scale.set(sx, sy, sx); this.squash.rotation.z = shake;
  }

  private near(st: Stage, r: number): boolean { return (st.ear.x - this.x) ** 2 + (st.ear.z - this.z) ** 2 < r * r; }

  private enter(s: RenderAnimal, st: Stage | null): void {
    const was = this.act; this.act = s.act; this.hopAir = false; this.lastActF = -1;
    if (!st || was < 0) return;
    if (s.act === Act.Morph) st.fx.gather(s.x, s.y, s.z, s.sp >= PIG ? 1.2 : 0.8);
    if (s.act === Act.Startle && this.near(st, 14)) { st.audio.play('startle', { x: s.x, y: s.y + 0.4, z: s.z, voice: this.voice }); if (s.sp === CHICKEN) st.fx.puff(s.x, 0.4, s.z, 'feather', 3); }
  }

  /** Dust, feathers, footfalls: all derived from what is visible anyway. */
  private effects(s: RenderAnimal, dt: number, st: Stage): void {
    const at = { x: s.x, y: s.y + 0.2, z: s.z, voice: this.voice }, close = this.near(st, 12);
    const spec = SPEC[s.sp];
    const passed = (tick: number): boolean => this.lastActF < tick && s.actF >= tick;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    if (s.act === Act.Act1 || s.act === Act.Act2) {
      const a = s.act === Act.Act1 ? spec.act1 : spec.act2, i = s.act === Act.Act1 ? 0 : 1;
      if (close) {
        if (s.sp === CHICKEN && i === 0) { for (const k of [0.38, 0.68, 1]) if (passed(a.peak * k)) st.audio.play('peck', at); }
        else if (passed(a.peak * (s.sp === GOAT && i === 0 ? 0.6 : s.sp === PIG && i === 0 ? 0.35 : 0.8))) st.audio.play(ACT_SFX[s.sp][i], at);
      }
      if (passed(Math.round(a.peak * 0.9))) {
        const n = spec.hit[2][0] * this.size;
        if (s.sp === CHICKEN && i === 1) st.fx.puff(s.x - fx * 0.15, 0.05, s.z - fz * 0.15, 'dirt', 9, s.yaw + Math.PI);
        else if (s.sp === PIG && i === 0) st.fx.puff(s.x + fx * n, 0.08, s.z + fz * n, 'dirt', 7);
        else if (s.sp === PIG && i === 1) { const mud = inMud(s.x, s.z); st.fx.puff(s.x, 0.15, s.z, mud ? 'mud' : 'dust', 8); if (mud && close) st.audio.play('squelch', at); }
        else if (s.sp === GOAT && i === 0) st.fx.puff(s.x + fx * n, 0.5, s.z + fz * n, 'grass', 4);
        else if (s.sp === DUCK && i === 1 && s.swim) st.fx.splash(s.x + fx * 0.25, s.z + fz * 0.25, 0.4);
      }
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
        if (close) { st.audio.play(s.sp >= PIG ? 'hoof' : 'pad', { ...at, gain: clip === 'Run' ? 0.9 : 0.5 }); if (s.sp === CHICKEN && clip === 'Run') { st.audio.play('flap', at); } }
        if (clip === 'Run') { st.cue(s.sp === CHICKEN ? 'flap' : 'hooves', s.x, s.z, 9, this.id); st.fx.puff(s.x - fx * 0.2, 0.05, s.z - fz * 0.2, 'dust', 2); if (s.sp === CHICKEN && Math.random() < 0.2) st.fx.puff(s.x, 0.4, s.z, 'feather', 1); }
      }
    }
    if (s.mud && s.sp === PIG && s.speed > 0.2 && !inMud(s.x, s.z)) { this.track += s.speed * dt; if (this.track > 0.34) { this.track = 0; st.fx.track(s.x, s.z, s.yaw); } }
    if (this.skid > 0) { this.puff -= dt; if (this.puff < 0) { this.puff = 0.06; st.fx.puff(s.x + fx * 0.3, 0.05, s.z + fz * 0.3, 'dust', 2); } }
  }

  /** The unmistakable capture look: stuck inside a print, drained of colour. */
  snapFrame(camX: number, camZ: number): void {
    if (this.frame) return;
    const big = this.sp >= PIG, s = (big ? 1.35 : 0.92) * this.size;
    const f = (this.frame = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ color: '#fbf4e4', side: THREE.DoubleSide })));
    f.scale.setScalar(s);
    const yaw = Math.atan2(camX - this.x, camZ - this.z), d = big ? 0.62 : 0.36;
    // Child of root, so undo its yaw.
    const g = new THREE.Group(); g.rotation.y = yaw - this.root.rotation.y; f.position.set(0, big ? 0.72 : 0.5, d); f.rotation.z = (this.voice - 0.5) * 0.14; g.add(f); this.root.add(g);
    for (const m of this.meshes) m.material = paintMaterial({ tint: '#e9dcc0' });
  }

  showFrame(on: boolean): void { if (this.frame) this.frame.visible = on; }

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
  freeze(p: PhotoAnimal): void {
    const s = { sp: p.sp, act: p.act, actF: p.act === Act.Caught ? 0 : p.actT, speed: p.speed, swim: p.swim };
    if (p.act !== Act.Caught) this.pose(s, false);
    this.rig?.update(this.voice * 0.9 + 0.05, 0);
    this.tint(p.mud && p.sp === PIG);
    this.place({ ...p, actF: p.actT });
  }
  dispose(): void { this.release(); (this.frame?.material as THREE.Material | undefined)?.dispose(); this.root.removeFromParent(); }
}

const MAX = 160;
/** Squared distances: full care, every third frame, every fifth; and where a real shadow is worth its price. */
const NEAR2 = 22 ** 2, MID2 = 40 ** 2, EAR2 = 14 ** 2, SHADOW2 = 24 ** 2;
export class AnimalSet {
  readonly views = new Map<number, AnimalView>();
  readonly group = new THREE.Group();
  private readonly blobs: THREE.InstancedMesh;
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
  }

  update(list: readonly RenderAnimal[], dt: number, stage: Stage, cam: THREE.Camera, extra: { x: number; z: number } | null): void {
    this.frame++;
    cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse));
    let n = 0;
    for (const a of list) {
      let v = this.views.get(a.id);
      if (!v) { v = new AnimalView(this.kits, a.id, a.sp, a.coat, a.size); this.views.set(a.id, v); this.group.add(v.root); }
      v.seen = this.frame;
      const d2 = (a.x - cam.position.x) ** 2 + (a.z - cam.position.z) ** 2;
      // Wide enough for the shadow and for whatever the next frame turns to.
      this.ball.center.set(a.x, a.y + 0.6, a.z); this.ball.radius = 3.2;
      const seen = this.frustum.intersectsSphere(this.ball);
      v.update(a, dt, stage, d2 > 900, seen ? (d2 < NEAR2 ? 1 : d2 < MID2 ? 3 : 5) : d2 < EAR2 ? 3 : 0, this.frame, seen, d2 < SHADOW2);
      // Walking through somebody's picture frame should not fill the lens with cardboard.
      v.showFrame(d2 > 2.6);
      if (n < MAX - 1 && !a.swim) n = this.blob(n, a.x, a.y, a.z, a.yaw, SPEC[a.sp].radius * 2.5 * a.size * (1 - Math.min(0.5, (a.y > 0 && a.act === Act.Hop ? 0.4 : 0))), a.sp >= PIG ? 1.55 : 1.2);
    }
    for (const [id, v] of this.views) if (v.seen !== this.frame) { v.dispose(); this.views.delete(id); }
    if (extra) n = this.blob(n, extra.x, 0, extra.z, 0, 0.95, 1);
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
  }
  private blob(n: number, x: number, y: number, z: number, yaw: number, w: number, long: number): number {
    this.q.setFromAxisAngle(this.v.set(0, 1, 0), yaw); this.m.compose(this.v.set(x, y + 0.025, z), this.q, this.s.set(w, 1, w * long)); this.blobs.setMatrixAt(n, this.m);
    return n + 1;
  }
  /** Before a picture from anywhere but the main camera. */
  wake(): void { for (const v of this.views.values()) v.wake(); }
  /** Contact shadows for a rebuilt moment instead of the live one. The next update() puts the live ones back. */
  shade(list: readonly PhotoAnimal[]): void {
    let n = 0;
    for (const a of list) if (n < MAX && a.y > -0.05) n = this.blob(n, a.x, a.y, a.z, a.yaw, SPEC[a.sp].radius * 2.5 * a.size, a.sp >= PIG ? 1.55 : 1.2);
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true;
  }
  clear(): void { for (const v of this.views.values()) v.dispose(); this.views.clear(); this.blobs.count = 0; }
}
