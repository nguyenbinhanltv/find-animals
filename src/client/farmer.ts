// The farmer as others see him, and the camera in his own hands.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { DT } from '../shared/constants.ts';
import { getMap, rotX, rotZ } from '../shared/map.ts';
import { clamp, lerp, wrap } from '../shared/math.ts';
import type { SnapFarmer } from '../shared/protocol.ts';
import { FARMER } from '../shared/species.ts';
import type { AudioApi } from './contracts.ts';
import { skinnedMeshes, type Assets } from './assets.ts';
import { Rig } from './rig.ts';
import { Carver } from './scene/farm-kit.ts';
import { BIKE_AXLE, BIKE_HUB, BIKE_SIZE, bikeShapes } from './scene/farm-props.ts';
import { PAINT, paintMaterial, TORCHLIGHT } from './scene/paint.ts';

function standIn(): THREE.Object3D {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, c: number, y: number): void => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c })); m.position.y = y; g.add(m); };
  add(new THREE.CapsuleGeometry(0.3, 0.7, 6, 12), 0x4f6e86, 0.75); add(new THREE.SphereGeometry(0.2, 14, 12), 0xdda27c, 1.5); add(new THREE.CylinderGeometry(0.4, 0.42, 0.05, 16), 0xe0bc68, 1.66);
  return g;
}

const smooth = (k: number): number => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const ease = (v: number, to: number, rate: number): number => v + (to - v) * (1 - Math.exp(-rate));
const walk = (v: number, to: number, most: number): number => v + clamp(to - v, -most, most);

const P = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
const B = new THREE.Matrix4(), Q = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QT = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** The turn that lays the y axis along `y` and the z axis as near to `z` as that allows. */
function frame(y: THREE.Vector3, z: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  Z.copy(z).addScaledVector(y, -z.dot(y)).normalize(); X.crossVectors(y, Z);
  return out.setFromRotationMatrix(B.makeBasis(X, y, Z));
}
/** An arm or a leg that knows where it has to end up. His bones have no turn of their own at rest, which keeps this short. */
class Limb {
  private readonly la: number; private readonly lb: number; private readonly fa = new THREE.Quaternion(); private readonly fb = new THREE.Quaternion();
  constructor(private readonly a: THREE.Object3D, private readonly b: THREE.Object3D, readonly end: THREE.Object3D, bend: number) {
    this.la = b.position.length(); this.lb = end.position.length(); N.set(0, 0, bend);
    frame(U.copy(b.position).normalize(), N, this.fa).invert(); frame(U.copy(end.position).normalize(), N, this.fb).invert();
  }
  /** All in the space of `root`: `to` for the wrist or the ankle, `pole` the side the joint bends to, `turn` for the hand or the foot. `long`: how much longer than it is. */
  reach(root: THREE.Object3D, to: THREE.Vector3, pole: THREE.Vector3, turn: THREE.Quaternion, k: number, long = 1): void {
    const { a, b, end } = this, la = this.la * long, lb = this.lb * long, up = a.parent!;
    if (k <= 0) return;
    up.updateWorldMatrix(true, false); B.copy(root.matrixWorld).invert().multiply(up.matrixWorld);
    P.copy(a.position).applyMatrix4(B); Q.setFromRotationMatrix(B).invert();
    D.copy(to).sub(P); const d = clamp(D.length(), Math.abs(la - lb) + 0.02, (la + lb) * 0.998); D.normalize();
    const c = (la * la + d * d - lb * lb) / (2 * la * d), s = Math.sqrt(Math.max(0, 1 - c * c));
    N.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    U.copy(D).multiplyScalar(c).addScaledVector(N, s); W.copy(D).multiplyScalar(d).addScaledVector(U, -la).normalize();
    frame(U, N, QA).multiply(this.fa); frame(W, N, QB).multiply(this.fb);
    a.quaternion.slerp(Q.multiply(QA), k); b.quaternion.slerp(QA.invert().multiply(QB), k); end.quaternion.slerp(QB.invert().multiply(turn), k);
    b.position.multiplyScalar(lerp(1, long, k)); end.position.multiplyScalar(lerp(1, long, k));
  }
}
const SIDES = [1, -1] as const, BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'cam', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const;
type BoneName = (typeof BONES)[number];
/** What no clip of his covers. Laid over whatever the mixer has just said, and taken off again before it speaks next. */
class Body {
  readonly bone = {} as Record<BoneName, THREE.Object3D>;
  readonly arms: readonly [Limb, Limb]; readonly legs: readonly [Limb, Limb]; readonly grip: readonly [THREE.Vector3, THREE.Vector3]; readonly camAt: THREE.Vector3;
  private readonly was: { q: THREE.Quaternion; p: THREE.Vector3 }[] = []; private laid = false;
  private constructor(readonly root: THREE.Object3D, found: THREE.Object3D[], grips: THREE.Object3D[]) {
    BONES.forEach((n, i) => { this.bone[n] = found[i]; this.was.push({ q: new THREE.Quaternion(), p: new THREE.Vector3() }); });
    const b = this.bone; this.camAt = b.cam.position.clone(); this.grip = [grips[0].position.clone(), grips[1].position.clone()];
    this.arms = [new Limb(b.armL, b.foreL, b.handL, -1), new Limb(b.armR, b.foreR, b.handR, -1)]; this.legs = [new Limb(b.thighL, b.shinL, b.footL, 1), new Limb(b.thighR, b.shinR, b.footR, 1)];
  }
  /** Before any clip has touched him: the measures are taken from the bones at rest. */
  static of(root: THREE.Object3D): Body | null {
    const get = (n: string): THREE.Object3D | undefined => root.getObjectByName(n), found = BONES.map(get), grips = ['gripL', 'gripR'].map(get);
    return [...found, ...grips].every(Boolean) ? new Body(root, found as THREE.Object3D[], grips as THREE.Object3D[]) : null;
  }
  take(): void { this.laid = true; BONES.forEach((n, i) => { this.was[i].q.copy(this.bone[n].quaternion); this.was[i].p.copy(this.bone[n].position); }); }
  give(): void { if (this.laid) BONES.forEach((n, i) => { this.bone[n].quaternion.copy(this.was[i].q); this.bone[n].position.copy(this.was[i].p); }); this.laid = false; }
  /** + pitch = nose down, + yaw = to his left. */
  turn(n: BoneName, pitch: number, yaw = 0, roll = 0): void { this.bone[n].quaternion.premultiply(QT.setFromEuler(E.set(pitch, yaw, roll))); }
  /** A fist round something at `at`. */
  hold(i: 0 | 1, at: THREE.Vector3, turn: THREE.Quaternion, pole: THREE.Vector3, k: number, long = 1): void { this.arms[i].reach(this.root, TO.copy(this.grip[i]).applyQuaternion(turn).negate().add(at), pole, turn, k, long); }
}
const TO = new THREE.Vector3(), AT = new THREE.Vector3(), POLE = new THREE.Vector3(), TURN = new THREE.Quaternion();
const turned = (pitch: number, yaw = 0, roll = 0): THREE.Quaternion => TURN.setFromEuler(E.set(pitch, yaw, roll));

/** Where the grips are on the handlebars, from the clamp; where the clamp is on the bike. */
const GRIP = { x: 0.288, y: 0.026, z: -0.19 } as const, STEM = { y: 1.03, z: 0.3 } as const, SADDLE = { y: 0.96, z: -0.25 } as const;
/** His legs are shorter than his opinion of them, and the bicycle was his brother's. */
const LEG = { ride: 1.14, climb: 1.06, sole: 0.1, ball: 0.07 } as const, CRANK = { r: 0.15, x: 0.155, a: 0.5 } as const, GEAR = 2.3, BIKE_Z = 0.1;
/** The ladder in the tower's own space: which plane it stands in, how far off he keeps his belly, and the rungs. */
const RUNG = { z: 1.33, off: 0.36, first: 0.28, gap: 0.3, top: 3.56, x: 0.13 } as const, EDGE = FARMER.deck - 0.5;

/** A lamp clipped to the top of the camera, out of sight until the power fails. Its glass is painted brighter than white: that is enough to shine in the dark. */
function lamp(): THREE.Mesh {
  const g = new Carver(7).box(0.02, 0.03, 0.03, 'metal', -0.045, 0.084, 0.004).cyl(0.021, 0.021, 0.055, 'yellow', -0.045, 0.11, -0.006, 12, Math.PI / 2).cyl(0.031, 0.022, 0.026, 'yellowDark', -0.045, 0.11, 0.034, 12, Math.PI / 2).cyl(0.026, 0.026, 0.004, 'white', -0.045, 0.11, 0.047, 12, Math.PI / 2).done();
  const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.0475) c.setXYZ(i, 46, 34, 17);
  const m = new THREE.Mesh(g, paintMaterial()); m.visible = false; m.frustumCulled = false; return m;
}
const GLASS = new THREE.Vector3();
/** Tells the light where it comes from. */
function shine(m: THREE.Mesh, on: boolean): void { m.visible = on; if (on) { m.updateWorldMatrix(true, false); TORCHLIGHT.hand = GLASS.set(-0.045, 0.11, 0.06).applyMatrix4(m.matrixWorld); } }

export class FarmerView {
  readonly root = new THREE.Group();
  private readonly lamp = lamp();
  /** Leans into the corners. */
  private readonly tilt = new THREE.Group(); private readonly bike = new THREE.Group(); private readonly wheels: THREE.Mesh[] = []; private readonly cranks: THREE.Mesh;
  private body: Body | null = null; private rig: Rig | null = null;
  /** 0..1: on the bicycle; in the saddle rather than astride; on the ladder. */
  private ride = 0; private sit = 0; private cling = 0;
  private heading = 0; private twist = 0; private roll = 0; private pedal = 0; private way = 1; private out = -1; private tip = 0; private lastX = NaN; private lastZ = 0; private wasRide = false; private rung = 0;
  private readonly gait: { walk: number; run: number; aimWalk?: number };
  private shoot = 0; private foot = 0;
  constructor(a: Assets, scene: THREE.Scene) {
    this.gait = a.gait.farmer ?? { walk: 2.7, run: 4.9, aimWalk: 1.35 };
    if (a.farmer) {
      const m = clone(a.farmer.scene);
      for (const s of skinnedMeshes(m)) { s.material = paintMaterial(); s.castShadow = true; s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2); }
      m.getObjectByName('cam')?.add(this.lamp);
      this.body = Body.of(m); this.rig = new Rig(m, a.farmer.animations); this.tilt.add(m);
    } else this.tilt.add(standIn());
    const s = bikeShapes(a.kit3?.scene ?? null), part = (g: THREE.BufferGeometry, y = 0, z = 0): THREE.Mesh => { const m = new THREE.Mesh(g, paintMaterial({ scale: 1.45, brush: 0.9 })); m.position.set(0, y, z); m.castShadow = m.receiveShadow = true; this.bike.add(m); return m; };
    part(s.frame); this.wheels.push(part(s.wheel, BIKE_AXLE.y, BIKE_AXLE.z), part(s.wheel, BIKE_AXLE.y, -BIKE_AXLE.z)); this.cranks = part(s.cranks, BIKE_HUB.y, BIKE_HUB.z);
    this.bike.scale.setScalar(BIKE_SIZE); this.bike.position.z = BIKE_Z; this.bike.visible = false;
    this.tilt.add(this.bike); this.root.add(this.tilt); this.root.visible = false; scene.add(this.root);
  }
  fired(): void { this.shoot = 0.35; }
  /** `over`: the round has ended and there is an opinion about it. */
  update(f: SnapFarmer | null, dt: number, show: boolean, audio: AudioApi | null, ear: THREE.Vector3, step: ((x: number, z: number) => void) | null = null, over: 'Win' | 'Lose' | null = null): void {
    this.root.visible = show && !!f;
    if (!f) { this.lastX = NaN; return; }
    this.place(f, dt);
    this.shoot -= dt;
    const r = this.rig;
    if (r && this.root.visible) {
      this.body?.give();
      if (over && this.shoot <= 0 && r.has(over)) r.loop(over, 1);
      else if (f.throwT * DT < 0.9) r.scrub('Throw', (f.throwT * DT) / 0.9);
      else if (this.shoot > 0) r.scrub('Shoot', 1 - this.shoot / 0.35);
      else if (f.ride) r.loop('Idle', 1);
      else if (this.out > 0.15 && f.up >= FARMER.deck) r.loop('Walk', 1);
      else if (f.aim && f.speed > 0.2) r.loop('AimWalk', clamp(f.speed / (this.gait.aimWalk ?? 1.35), 0.4, 1.6));
      else if (f.aim) r.loop('Aim', 1);
      else if (f.speed > 3.6) r.loop('Run', clamp(f.speed / this.gait.run, 0.5, 1.4));
      else if (f.speed > 0.2) r.loop('Walk', clamp(f.speed / this.gait.walk, 0.4, 1.5));
      else if (f.jam) r.loop('Jam', 1);
      else r.loop('Idle', 1);
      r.update(dt);
      if (this.body && (this.ride > 0 || this.cling > 0 || Math.abs(this.tip) > 0.01)) { this.body.take(); this.root.updateWorldMatrix(true, true); this.pose(this.body, f, !!over); }
    }
    if (this.root.visible) shine(this.lamp, PAINT.uNight.value > 0 && !!this.lamp.parent);
    this.steps(f, dt, audio, ear, step);
  }
  /** Where he stands, which way he faces, and how much of him is a cyclist. */
  private place(f: SnapFarmer, dt: number): void {
    const t = getMap(0).tower, fresh = Number.isNaN(this.lastX) || (f.x - this.lastX) ** 2 + (f.z - this.lastZ) ** 2 > 9, dx = fresh ? 0 : f.x - this.lastX, dz = fresh ? 0 : f.z - this.lastZ; this.lastX = f.x; this.lastZ = f.z;
    // The bicycle points where it is going, he looks where he is looking. Backwards is also a direction.
    let to = f.yaw;
    if (f.ride && f.speed > 0.6 && dx * dx + dz * dz > 1e-7) { const a = wrap(Math.atan2(dx, dz) - f.yaw); if (Math.abs(a) > 1.95) this.way = -1; else if (Math.abs(a) < 1.6) this.way = 1; to = f.yaw + clamp(this.way < 0 ? wrap(a + Math.PI) : a, -1.3, 1.3); }
    const climbing = f.up > 0 && f.up < FARMER.deck;
    if (climbing) to = t.yaw + Math.PI;
    const loose = f.ride || climbing || this.cling > 0.02 || this.ride > 0.02, before = this.heading;
    this.heading = fresh || !loose ? f.yaw : wrap(this.heading + wrap(to - this.heading) * (1 - Math.exp(-dt * (f.ride ? 7 : 16))));
    this.twist = wrap(f.yaw - this.heading);
    this.ride = fresh ? +f.ride : walk(this.ride, +f.ride, dt / 0.22); this.sit = fresh ? +(f.speed > 0.5) : walk(this.sit, +(f.speed > 0.5), dt / 0.3);
    this.roll = ease(this.roll, f.ride && !fresh && dt > 0 ? clamp((-wrap(this.heading - before) / dt) * f.speed * 0.022, -0.26, 0.26) : 0, dt * 6);
    this.pedal += this.ride ? (f.speed * this.way * dt) / (BIKE_AXLE.r * BIKE_SIZE) : 0;
    this.bike.visible = f.ride; this.tilt.rotation.z = this.roll; this.tilt.position.y = this.ride * Math.sin(this.pedal * 2.7) * 0.006 * Math.min(1, f.speed / 4);
    for (const w of this.wheels) w.rotation.x = this.pedal;
    this.cranks.rotation.x = this.pedal / GEAR;
    // The rules send him up a slope through the tower. Seen from outside, that is a ladder and then one step in.
    const real = f.up > 0 ? Math.max(0, Math.hypot(f.x - t.x, f.z - t.z)) : 0, hang = f.up > 0 && f.up < EDGE ? lerp(real, RUNG.z + RUNG.off, smooth(f.up / 0.35)) : climbing ? lerp(RUNG.z + RUNG.off, 0.55, smooth((f.up - EDGE) / (FARMER.deck - EDGE))) : 0;
    this.out = f.up <= 0 ? -1 : fresh || this.out < 0 ? hang : walk(this.out, hang, dt * (climbing ? 7 : 2.4));
    this.cling = fresh ? +climbing : walk(this.cling, climbing && f.up < EDGE + 0.2 ? 1 : 0, dt / 0.14);
    this.tip = f.up > 0 && !climbing ? ease(this.tip, f.pitch, dt * 12) : ease(this.tip, 0, dt * 12);
    if (f.up > 0) this.root.position.set(t.x + rotX(0, this.out, t.yaw), f.up, t.z + rotZ(0, this.out, t.yaw)); else this.root.position.set(f.x, 0, f.z);
    this.root.rotation.y = this.heading;
  }
  private pose(b: Body, f: SnapFarmer, over: boolean): void {
    const r = smooth(this.ride), c = smooth(this.cling), s = BIKE_SIZE;
    if (r > 0) {
      const sit = smooth(this.sit), push = this.cranks.rotation.x, hips = b.bone.hips, lean = lerp(0.2, 0.34 + 0.1 * Math.min(1, f.speed / 8), sit) * r, sway = Math.sin(push) * 0.05 * sit * Math.min(1, f.speed / 3);
      hips.position.lerp(AT.set(sway * 0.5, lerp(0.63, SADDLE.y * s + 0.075, sit), BIKE_Z + lerp(0, SADDLE.z * s, sit)), r);
      b.turn('hips', 0.1 * sit * r, 0, sway); b.turn('spine', lean * 0.6, 0, -sway); b.turn('chest', lean * 0.4, this.twist * 0.25 * r); b.turn('neck', -lean * 0.45, this.twist * 0.3 * r); b.turn('head', -lean * 0.5 - 0.1 * sit * r, this.twist * 0.35 * r);
      // The camera hangs from his neck and would rather not.
      b.bone.cam.position.lerp(AT.copy(b.camAt), r); b.bone.cam.quaternion.slerp(turned(-lean + 0.12, 0, sway * 2), r);
      SIDES.forEach((side, i) => {
        const a = CRANK.a - push + (i ? Math.PI : 0), toe = lerp(0, 0.34 - 0.24 * Math.sin(a), sit);
        // Ball of the foot on the pedal when there is one, flat on the ground when there is nothing to do.
        AT.set(side * CRANK.x * s, (BIKE_HUB.y + Math.sin(a) * CRANK.r + 0.022) * s, BIKE_Z + (BIKE_HUB.z + Math.cos(a) * CRANK.r) * s).add(TO.set(0, LEG.sole, -LEG.ball).applyEuler(E.set(toe, 0, 0)));
        AT.lerp(TO.set(side * 0.2, LEG.sole, BIKE_Z + (i ? 0.06 : -0.06)), 1 - sit);
        b.legs[i].reach(b.root, AT, POLE.set(side * 0.34, 0.1, 1), turned(toe, side * 0.12), r, lerp(1, LEG.ride, sit));
        if (!over && !(i && f.throwT * DT < 0.9)) b.hold(i as 0 | 1, AT.set(side * (GRIP.x * s + 0.02), (STEM.y + GRIP.y) * s + 0.004, BIKE_Z + (STEM.z + GRIP.z) * s), turned(-0.5, side * -0.12, side * 0.3), POLE.set(side * 1, -0.5, -0.6), r, 1.05);
      });
    }
    if (c > 0) {
      // A hand and the other foot. Each takes every second rung, which is why he is always out of breath.
      const y = f.up, grab = (i: number, top: number): { h: number; away: number } => { const q = (y + top - RUNG.first - RUNG.gap * i) / (RUNG.gap * 2), n = Math.floor(q), u = smooth((q - n - 0.6) / 0.4); return { h: clamp(RUNG.first + RUNG.gap * i + RUNG.gap * 2 * (n + u), 0, RUNG.top) - y, away: Math.sin(u * Math.PI) }; };
      b.turn('spine', 0.1 * c); b.turn('neck', -0.22 * c); b.turn('head', -0.2 * c);
      b.bone.cam.position.lerp(AT.copy(b.camAt).setZ(b.camAt.z - 0.04), c); b.bone.cam.quaternion.slerp(turned(0), c);
      SIDES.forEach((side, i) => {
        const foot = grab(i, 0.46), hand = grab(1 - i, 1.56);
        b.legs[i].reach(b.root, AT.set(side * RUNG.x, foot.h + 0.025 + LEG.sole, RUNG.off - 0.11 - foot.away * 0.1), POLE.set(side * 0.55, 0, 1), turned(-0.08, side * 0.25), c, LEG.climb);
        b.hold(i as 0 | 1, AT.set(side * (RUNG.x + 0.05), hand.h, RUNG.off - 0.01 - hand.away * 0.09), turned(-1.9, 0, 0), POLE.set(side * 1, -0.8, -0.3), c, 1.06);
      });
    }
    // From up there everything worth photographing is below him.
    if (Math.abs(this.tip) > 0.01) { const t = -this.tip; if (f.aim) { b.turn('spine', t * 0.3); b.turn('chest', t * 0.45); b.turn('neck', t * 0.15); } else { b.turn('chest', t * 0.12); b.turn('neck', t * 0.3); b.turn('head', t * 0.35); } }
  }
  private stride = 0;
  private steps(f: SnapFarmer, dt: number, audio: AudioApi | null, ear: THREE.Vector3, step: ((x: number, z: number) => void) | null): void {
    if (!audio) return;
    // His own saddle and his own rungs he hears from elsewhere.
    if (this.root.visible && f.ride !== this.wasRide) audio.play('mount', { x: f.x, y: 0.6, z: f.z });
    this.wasRide = f.ride;
    const rung = f.up > 0 && f.up < FARMER.deck ? Math.ceil(f.up / 0.6) : 0;
    if (this.root.visible && rung && rung !== this.rung) audio.play('ladder', { x: f.x, y: f.up, z: f.z });
    this.rung = rung;
    if (f.ride || f.up > 0 || f.speed < 0.4) return;
    this.stride += f.speed * dt;
    if (this.stride > (f.speed > 3.6 ? 1.15 : 0.78)) { this.stride = 0; this.foot ^= 1; step?.(f.x, f.z); if ((ear.x - f.x) ** 2 + (ear.z - f.z) ** 2 < 200) audio.play('boots', { x: f.x, y: 0, z: f.z, gain: f.speed > 3.6 ? 1 : 0.6 }); }
  }
}

/** His own gloves and forearms, cut out of the third-person model as `pose` leaves it, in the space of whatever `pose` returns. */
function hands(a: Assets, pose: (m: THREE.Object3D) => THREE.Matrix4 | null, which = /^(hand|fore|grip|thumb|finger)/i): THREE.Mesh | null {
  if (!a.farmer) return null;
  const m = clone(a.farmer.scene), skin = skinnedMeshes(m)[0], space = skin ? pose(m) : null;
  if (!space) return null;
  m.updateMatrixWorld(true);
  const g = skin.geometry, idx = g.index!, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), col = g.getAttribute('color'), arm = skin.skeleton.bones.map((b) => which.test(b.name));
  const mine = (i: number): boolean => { let w = 0; for (let k = 0; k < 4; k++) if (arm[si.getComponent(i, k)]) w += sw.getComponent(i, k); return w > 0.5; };
  const pos: number[] = [], rgb: number[] = [], v = new THREE.Vector3(), inv = space.clone().invert();
  for (let t = 0; t < idx.count; t += 3) {
    const tri = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    if (!tri.every(mine)) continue;
    for (const i of tri) { skin.getVertexPosition(i, v); v.applyMatrix4(skin.matrixWorld).applyMatrix4(inv); pos.push(v.x, v.y, v.z); if (col) rgb.push(col.getX(i), col.getY(i), col.getZ(i), col.itemSize > 3 ? col.getW(i) : 1); }
  }
  if (!pos.length) return null;
  let out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (col) out.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 4)); out = mergeVertices(out, 1e-4); out.computeVertexNormals();
  const mesh = new THREE.Mesh(out, paintMaterial()); mesh.frustumCulled = false; return mesh;
}
/** As he holds the camera to his eye. */
function aimed(a: Assets): (m: THREE.Object3D) => THREE.Matrix4 | null {
  return (m) => {
    const clip = a.farmer?.animations.find((c) => c.name === 'Aim'), cam = m.getObjectByName('cam');
    if (!clip || !cam) return null;
    const mix = new THREE.AnimationMixer(m); mix.clipAction(clip).play(); mix.update(0.001); m.updateMatrixWorld(true);
    return cam.matrixWorld.clone();
  };
}
/** On the handlebars, seen from a head that is above and behind them. The space is that of the clamp. */
function steering(m: THREE.Object3D): THREE.Matrix4 | null {
  const b = Body.of(m), clamp = new THREE.Vector3(0, 1.05, 0.66);
  if (!b) return null;
  m.updateMatrixWorld(true);
  SIDES.forEach((side, i) => b.hold(i as 0 | 1, AT.set(side * GRIP.x, GRIP.y, GRIP.z).add(clamp), turned(-0.55, side * -0.1, side * 0.35), POLE.set(side * 1, -0.9, -0.3), 1, 1.12));
  return new THREE.Matrix4().makeTranslation(clamp);
}

/** The camera in his hands is a toy-sized 23 cm wide, the one held up to the eye 17.5 cm. */
const GRIP_SCALE = 0.76;

/** A pipe, two grips and no basket. */
const noBars = (): THREE.Object3D => new THREE.Mesh(new Carver(5).cyl(0.014, 0.014, 0.56, 'metal', 0, 0.03, 0, 7, 0, Math.PI / 2).box(0.03, 0.03, 0.24, 'woodDark', -0.288, 0.026, -0.12).box(0.03, 0.03, 0.24, 'woodDark', 0.288, 0.026, -0.12).done());

/** First-person camera prop, or the handlebars while he rides. Raised to the eye when aiming, shaken when jammed. */
export class ViewModel {
  readonly root = new THREE.Group();
  private readonly held = new THREE.Group(); private readonly bars = new THREE.Group();
  private readonly lamp = lamp();
  private readonly prop: THREE.Object3D; private readonly paper: THREE.Object3D | null; private readonly crank: THREE.Object3D | null;
  private aim = 0; private bob = 0; private kick = 0; private jam = 0; private sway = new THREE.Vector2(); private ride = 0; private steer = 0; private road = 0;
  constructor(a: Assets, private readonly camera: THREE.Camera) {
    if (a.camera) {
      this.prop = a.camera.scene.clone(true);
      this.prop.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = paintMaterial(); m.castShadow = false; m.frustumCulled = false; } });
    } else this.prop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), new THREE.MeshLambertMaterial({ color: 0x43a59c }));
    const grip = a.camera ? hands(a, aimed(a)) : null;
    if (grip) { grip.scale.setScalar(GRIP_SCALE); this.prop.add(grip); }
    this.paper = this.prop.getObjectByName('paper') ?? null; this.crank = this.prop.getObjectByName('crank') ?? null;
    if (this.paper) this.paper.visible = false;
    this.prop.add(this.lamp);
    // The prop faces +Z; the eye looks along -Z.
    this.prop.rotation.y = Math.PI;
    const bars = a.kit3?.scene.getObjectByName('bikeBars')?.clone(true) ?? noBars(), fists = hands(a, steering, /^(arm|hand|fore|grip)/i);
    bars.position.set(0, 0, 0); bars.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = paintMaterial({ scale: 1.45, brush: 0.9 }); m.castShadow = false; m.frustumCulled = false; } });
    this.bars.add(bars); if (fists) this.bars.add(fists);
    this.bars.rotation.order = 'YXZ'; this.bars.visible = false;
    this.held.add(this.prop); this.root.add(this.held, this.bars); this.root.visible = false; camera.add(this.root);
  }
  fired(): void { this.kick = 1; }
  look(dx: number, dy: number): void { this.sway.x += dx * 0.00012; this.sway.y += dy * 0.00012; }
  /** Returns how far the camera is raised, 0..1. `ride`: both hands are needed elsewhere. */
  update(dt: number, show: boolean, aiming: boolean, jammed: boolean, speed: number, time: number, steady: boolean, ride = false): number {
    this.aim = clamp(this.aim + (aiming && !jammed && !ride ? dt : -dt) / 0.16, 0, 1); this.ride = clamp(this.ride + (ride ? dt : -dt) / 0.3, 0, 1);
    this.steer = ease(this.steer, this.ride > 0 ? clamp(this.sway.x * 7, -0.3, 0.3) : 0, dt * 9); this.road += speed * dt;
    this.jam = clamp(this.jam + (jammed ? dt : -dt) / 0.25, 0, 1);
    this.kick = Math.max(0, this.kick - dt * 4); this.sway.multiplyScalar(Math.exp(-dt * 9)); this.sway.clampScalar(-0.05, 0.05);
    if (steady) speed = 0;
    const rock = steady ? 0 : this.jam;
    this.bob += speed * dt * 3.1;
    const e = this.aim * this.aim * (3 - 2 * this.aim);
    this.root.visible = show && e < 0.9;
    if (this.paper) this.paper.visible = jammed;
    if (this.crank && jammed && !steady) this.crank.rotation.x = Math.sin(time * 21) * 0.5;
    const b = Math.min(1, speed / 3) * (1 - e), sh = rock * Math.max(0, Math.sin(time * 2.3)) * 0.012;
    // One thing goes down before the other comes up: he has two hands.
    const away = smooth(this.ride * 2), on = smooth(this.ride * 2 - 1);
    this.held.visible = away < 1; this.bars.visible = on > 0;
    if (this.bars.visible) this.drive(on, Math.min(1, speed / 7), time);
    this.held.position.set(
      lerp(0.17, 0, e) - this.sway.x + Math.sin(this.bob * 0.5) * 0.008 * b + Math.sin(time * 47) * sh,
      lerp(-0.14, -0.02, e) + this.sway.y + Math.abs(Math.sin(this.bob * 0.5)) * 0.01 * b + Math.sin(time * 1.4) * 0.002 + this.jam * 0.035 + Math.sin(time * 39) * sh - away * 0.4,
      lerp(-0.42, -0.2, e) + this.kick * 0.05 + this.jam * 0.03,
    );
    this.held.rotation.set(this.kick * 0.14 + this.jam * 0.35 + this.sway.y, lerp(0.16, 0, e) + this.sway.x * 1.5, Math.sin(time * 2.3) * 0.16 * rock);
    // On the bicycle the other hand has it. Nobody has asked which.
    if (!show || away > 0) { TORCHLIGHT.hand = null; this.lamp.visible = false; } else shine(this.lamp, PAINT.uNight.value > 0);
    return e;
  }
  /** The handlebars belong to the bicycle, not to his nose: look up and they are gone, look down and there is the bread. */
  private drive(on: number, v: number, time: number): void {
    const p = E.setFromQuaternion(this.camera.quaternion, 'YXZ').x * 0.55, c = Math.cos(p), s = Math.sin(p), leg = Math.sin((this.road / (BIKE_AXLE.r * BIKE_SIZE) / GEAR)), jolt = (Math.sin(time * 31) + Math.sin(time * 19.3)) * 0.0016 * v;
    const y = -0.36 - (1 - on) * 0.45 + jolt + Math.abs(leg) * 0.006 * v, z = -0.66;
    this.bars.position.set(leg * 0.01 * v - this.sway.x * 0.5, y * c + z * s, z * c - y * s);
    this.bars.rotation.set(p - 0.05, Math.PI - this.steer, leg * 0.03 * v + this.steer * 0.12);
  }
}
