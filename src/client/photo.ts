// Every print in the game is the real scene, rendered from the real camera. Nothing leaves the page.
import * as THREE from 'three';
import { PHOTO_ASPECT } from '../shared/constants.ts';
import { cartPose, nestle } from '../shared/collide.ts';
import type { FarmMap } from '../shared/map.ts';
import { clamp } from '../shared/math.ts';
import { cartTime } from '../shared/props.ts';
import type { CamPose, PhotoRecord } from '../shared/protocol.ts';
import { buried } from '../shared/body.ts';
import { Act, BUFFALO, PIG, SPEC } from '../shared/species.ts';
import { AnimalView, type AnimalKits, type AnimalSet } from './animals.ts';
import { CLEAR } from './scene/farm-static.ts';
import { LOOK, type FarmView } from './scene/farm.ts';

export interface Label { name: string; x: number; y: number; r: number }

export function aimCamera(cam: THREE.PerspectiveCamera, p: CamPose, aspect: number): void {
  cam.position.set(p.x, p.y, p.z); cam.rotation.set(p.pitch, p.yaw + Math.PI, 0, 'YXZ'); cam.fov = p.fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}

export class PhotoLab {
  private readonly cam = new THREE.PerspectiveCamera(44, PHOTO_ASPECT, 0.05, LOOK.far);
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene) {}

  /** Uses a corner of the main canvas, so tone mapping and colour match; the caller redraws the frame right after. */
  private develop(w: number, hide: (THREE.Object3D | null)[]): HTMLCanvasElement {
    const r = this.renderer, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), h = w / PHOTO_ASPECT;
    const vw = Math.min(size.x, size.y * PHOTO_ASPECT, w / pr), vh = vw / PHOTO_ASPECT;
    const was = hide.map((o) => o?.visible ?? false);
    for (const o of hide) if (o) o.visible = false;
    r.setViewport(0, size.y - vh, vw, vh); r.setScissor(0, size.y - vh, vw, vh); r.setScissorTest(true);
    // Shadows are drawn on demand (game.ts): once for this camera, and again for the next frame.
    const clear = CLEAR.value; CLEAR.value = 0;
    r.shadowMap.needsUpdate = true; r.render(this.scene, this.cam); r.shadowMap.needsUpdate = true; CLEAR.value = clear;
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(r.domElement, 0, 0, Math.round(vw * pr), Math.round(vh * pr), 0, 0, w, h);
    r.setScissorTest(false); r.setViewport(0, 0, size.x, size.y);
    hide.forEach((o, i) => { if (o) o.visible = was[i]; });
    // Cheap chemistry: lifted blacks, warm cast, soft corners.
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(232,178,96,.35)'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighten'; g.fillStyle = 'rgba(58,40,38,1)'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'multiply'; const v = g.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, w * 0.66); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(178,140,110,1)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    return out;
  }

  /** Snapshot of the scene as it stands. */
  instant(pose: CamPose, hide: (THREE.Object3D | null)[], w = 480): HTMLCanvasElement {
    aimCamera(this.cam, pose, PHOTO_ASPECT);
    return this.develop(w, hide);
  }

  /** What a cheap box on a post makes of it: small, and far from sharp. */
  blurred(pose: CamPose, hide: (THREE.Object3D | null)[], w = 320): HTMLCanvasElement {
    const sharp = this.instant(pose, hide, w), out = document.createElement('canvas'), g = out.getContext('2d')!;
    out.width = sharp.width; out.height = sharp.height; g.filter = 'blur(2.6px) saturate(.45) contrast(1.1)'; g.drawImage(sharp, 0, 0); g.filter = 'none';
    return out;
  }

  /** Where an animal lands on the print, 0..1 from the top left. */
  private frameOf(a: PhotoRecord['animals'][number]): { x0: number; x1: number; y0: number; y1: number } {
    const b = { x0: 9, x1: -9, y0: 9, y1: -9 }, v = new THREE.Vector3(), t = Math.tan((this.cam.fov * Math.PI) / 360);
    // Lying animals are about half as tall.
    const low = a.act === Act.Rest || a.act === Act.Sit || ((a.sp === PIG || a.sp === BUFFALO) && a.act === Act.Act2) ? 0.55 : 1;
    for (const [f, h, r] of SPEC[a.sp].hit) {
      v.set(a.x + Math.sin(a.yaw) * f * a.size, a.y + h * low * a.size, a.z + Math.cos(a.yaw) * f * a.size);
      const d = Math.max(0.3, v.distanceTo(this.cam.position)), ry = (r * a.size) / (2 * d * t), rx = ry / PHOTO_ASPECT; v.project(this.cam);
      const x = v.x * 0.5 + 0.5, y = 0.5 - v.y * 0.5;
      b.x0 = Math.min(b.x0, x - rx); b.x1 = Math.max(b.x1, x + rx); b.y0 = Math.min(b.y0, y - ry); b.y1 = Math.max(b.y1, y + ry);
    }
    return b;
  }

  /** The same negative, printed closer: everyone who matters fills about two thirds of the paper. */
  private enlarge(rec: PhotoRecord): CamPose {
    aimCamera(this.cam, rec.cam, PHOTO_ASPECT);
    const who = new Set([rec.subject, ...rec.labels.map((l) => l.id)]), b = { x0: 9, x1: -9, y0: 9, y1: -9 };
    for (const a of rec.animals) if (who.has(a.id)) { const q = this.frameOf(a); b.x0 = Math.min(b.x0, q.x0); b.x1 = Math.max(b.x1, q.x1); b.y0 = Math.min(b.y0, q.y0); b.y1 = Math.max(b.y1, q.y1); }
    if (b.x0 > 1) return rec.cam;
    for (const k of ['x0', 'x1', 'y0', 'y1'] as const) b[k] = clamp(b[k], 0, 1);
    const k = clamp(Math.max(b.x1 - b.x0, b.y1 - b.y0) / 0.62, 0.36, 1), t = Math.tan((rec.cam.fov * Math.PI) / 360);
    if (k > 0.97) return rec.cam;
    // Never look outside the original picture.
    const cx = clamp((b.x0 + b.x1) / 2, k / 2, 1 - k / 2) - 0.5, cy = clamp((b.y0 + b.y1) / 2, k / 2, 1 - k / 2) - 0.5;
    return { ...rec.cam, yaw: rec.cam.yaw - Math.atan(cx * 2 * t * PHOTO_ASPECT), pitch: rec.cam.pitch - Math.atan(cy * 2 * t), fov: (Math.atan(t * k) * 360) / Math.PI };
  }

  /** Rebuild a recorded moment from the server's notes, then point at the culprits. */
  recorded(rec: PhotoRecord, kits: AnimalKits, live: AnimalSet, farm: FarmView, map: FarmMap, hide: (THREE.Object3D | null)[], w = 960): { image: HTMLCanvasElement; labels: Label[] } {
    const stage = new THREE.Group(), views: AnimalView[] = [], sunk = rec.animals.map((a) => ({ ...a, y: a.y - nestle(map, a.sp, a.x, a.z) }));
    for (const a of sunk) { const v = new AnimalView(kits, a.id, a.sp, a.coat, a.size); v.freeze(a); stage.add(v.root); views.push(v); }
    this.scene.add(stage); live.group.visible = false; live.shade(rec.animals);
    farm.setCarts(map.routes.map((r, i) => cartPose(r, cartTime(i, rec.tick, rec.epoch))), 0); farm.follow(rec.cam.x, rec.cam.z);
    aimCamera(this.cam, this.enlarge({ ...rec, animals: sunk }), PHOTO_ASPECT);
    const image = this.develop(w, hide);
    const labels: Label[] = [];
    for (const l of rec.labels) {
      const a = sunk.find((q) => q.id === l.id);
      if (!a || buried(a.act, a.actT)) continue;
      const b = this.frameOf(a);
      labels.push({ name: l.name, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, r: clamp(Math.hypot(b.x1 - b.x0, (b.y1 - b.y0) / PHOTO_ASPECT) * 0.5 + 0.012, 0.03, 0.3) });
    }
    for (const v of views) v.dispose();
    stage.removeFromParent(); live.group.visible = true;
    return { image, labels };
  }
}
