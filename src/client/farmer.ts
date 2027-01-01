// The farmer as others see him, and the camera in his own hands.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { DT } from '../shared/constants.ts';
import { clamp, lerp } from '../shared/math.ts';
import type { SnapFarmer } from '../shared/protocol.ts';
import type { AudioApi } from './contracts.ts';
import { skinnedMeshes, type Assets } from './assets.ts';
import { Rig } from './rig.ts';
import { paintMaterial } from './scene/paint.ts';

function standIn(): THREE.Object3D {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, c: number, y: number): void => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c })); m.position.y = y; g.add(m); };
  add(new THREE.CapsuleGeometry(0.3, 0.7, 6, 12), 0x4f6e86, 0.75); add(new THREE.SphereGeometry(0.2, 14, 12), 0xdda27c, 1.5); add(new THREE.CylinderGeometry(0.4, 0.42, 0.05, 16), 0xe0bc68, 1.66);
  return g;
}

export class FarmerView {
  readonly root = new THREE.Group();
  private rig: Rig | null = null;
  private readonly gait: { walk: number; run: number; aimWalk?: number };
  private shoot = 0; private foot = 0;
  constructor(a: Assets, scene: THREE.Scene) {
    this.gait = a.gait.farmer ?? { walk: 2.7, run: 4.9, aimWalk: 1.35 };
    if (a.farmer) {
      const m = clone(a.farmer.scene);
      for (const s of skinnedMeshes(m)) { s.material = paintMaterial(); s.castShadow = true; s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2); }
      this.rig = new Rig(m, a.farmer.animations); this.root.add(m);
    } else this.root.add(standIn());
    this.root.visible = false; scene.add(this.root);
  }
  fired(): void { this.shoot = 0.35; }
  update(f: SnapFarmer | null, dt: number, show: boolean, audio: AudioApi | null, ear: THREE.Vector3): void {
    this.root.visible = show && !!f;
    if (!f) return;
    this.root.position.set(f.x, 0, f.z); this.root.rotation.y = f.yaw;
    this.shoot -= dt;
    const r = this.rig;
    if (r && this.root.visible) {
      if (f.throwT * DT < 0.9) r.scrub('Throw', (f.throwT * DT) / 0.9);
      else if (this.shoot > 0) r.scrub('Shoot', 1 - this.shoot / 0.35);
      else if (f.aim && f.speed > 0.2) r.loop('AimWalk', clamp(f.speed / (this.gait.aimWalk ?? 1.35), 0.4, 1.6));
      else if (f.aim) r.loop('Aim', 1);
      else if (f.speed > 3.6) r.loop('Run', clamp(f.speed / this.gait.run, 0.5, 1.4));
      else if (f.speed > 0.2) r.loop('Walk', clamp(f.speed / this.gait.walk, 0.4, 1.5));
      else if (f.jam) r.loop('Jam', 1);
      else r.loop('Idle', 1);
      r.update(dt);
    }
    this.steps(f, dt, audio, ear);
  }
  private stride = 0;
  private steps(f: SnapFarmer, dt: number, audio: AudioApi | null, ear: THREE.Vector3): void {
    if (!audio || f.speed < 0.4) return;
    this.stride += f.speed * dt;
    if (this.stride > (f.speed > 3.6 ? 1.15 : 0.78)) { this.stride = 0; this.foot ^= 1; if ((ear.x - f.x) ** 2 + (ear.z - f.z) ** 2 < 200) audio.play('boots', { x: f.x, y: 0, z: f.z, gain: f.speed > 3.6 ? 1 : 0.6 }); }
  }
}

/** First-person camera prop. Raised to the eye when aiming, shaken when jammed. */
export class ViewModel {
  readonly root = new THREE.Group();
  private readonly prop: THREE.Object3D; private readonly paper: THREE.Object3D | null; private readonly crank: THREE.Object3D | null;
  private aim = 0; private bob = 0; private kick = 0; private jam = 0; private sway = new THREE.Vector2();
  constructor(a: Assets, camera: THREE.Camera) {
    if (a.camera) {
      this.prop = a.camera.scene.clone(true);
      this.prop.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = paintMaterial(); m.castShadow = false; m.frustumCulled = false; } });
    } else this.prop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), new THREE.MeshLambertMaterial({ color: 0x43a59c }));
    this.paper = this.prop.getObjectByName('paper') ?? null; this.crank = this.prop.getObjectByName('crank') ?? null;
    if (this.paper) this.paper.visible = false;
    // The prop faces +Z; the eye looks along -Z.
    this.prop.rotation.y = Math.PI;
    this.root.add(this.prop); this.root.visible = false; camera.add(this.root);
  }
  fired(): void { this.kick = 1; }
  look(dx: number, dy: number): void { this.sway.x += dx * 0.00012; this.sway.y += dy * 0.00012; }
  /** Returns how far the camera is raised, 0..1. */
  update(dt: number, show: boolean, aiming: boolean, jammed: boolean, speed: number, time: number): number {
    this.aim = clamp(this.aim + (aiming && !jammed ? dt : -dt) / 0.16, 0, 1);
    this.jam = clamp(this.jam + (jammed ? dt : -dt) / 0.25, 0, 1);
    this.kick = Math.max(0, this.kick - dt * 4); this.sway.multiplyScalar(Math.exp(-dt * 9)); this.sway.clampScalar(-0.05, 0.05);
    this.bob += speed * dt * 3.1;
    const e = this.aim * this.aim * (3 - 2 * this.aim);
    this.root.visible = show && e < 0.9;
    if (this.paper) this.paper.visible = jammed;
    if (this.crank && jammed) this.crank.rotation.x = Math.sin(time * 21) * 0.5;
    const b = Math.min(1, speed / 3) * (1 - e), sh = this.jam * Math.max(0, Math.sin(time * 2.3)) * 0.012;
    this.root.position.set(
      lerp(0.17, 0, e) - this.sway.x + Math.sin(this.bob * 0.5) * 0.008 * b + Math.sin(time * 47) * sh,
      lerp(-0.155, -0.02, e) + this.sway.y + Math.abs(Math.sin(this.bob * 0.5)) * 0.01 * b + Math.sin(time * 1.4) * 0.002 + this.jam * 0.035 + Math.sin(time * 39) * sh,
      lerp(-0.42, -0.2, e) + this.kick * 0.05 + this.jam * 0.03,
    );
    this.root.rotation.set(this.kick * 0.14 + this.jam * 0.35 + this.sway.y, lerp(0.16, 0, e) + this.sway.x * 1.5, Math.sin(time * 2.3) * 0.16 * this.jam);
    return e;
  }
}
