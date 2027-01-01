// Every print in the game is the real scene, rendered from the real camera. Nothing leaves the page.
import * as THREE from 'three';
import { PHOTO_ASPECT } from '../shared/constants.ts';
import { cartPose } from '../shared/collide.ts';
import type { CamPose, PhotoRecord } from '../shared/protocol.ts';
import { SPEC } from '../shared/species.ts';
import { AnimalView, type AnimalKits, type AnimalSet } from './animals.ts';
import type { FarmView } from './scene/farm.ts';

export interface Label { name: string; x: number; y: number; r: number }

export function aimCamera(cam: THREE.PerspectiveCamera, p: CamPose, aspect: number): void {
  cam.position.set(p.x, p.y, p.z); cam.rotation.set(p.pitch, p.yaw + Math.PI, 0, 'YXZ'); cam.fov = p.fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}

export class PhotoLab {
  private readonly cam = new THREE.PerspectiveCamera(44, PHOTO_ASPECT, 0.05, 220);
  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly scene: THREE.Scene) {}

  /** Uses a corner of the main canvas, so tone mapping and colour match; the caller redraws the frame right after. */
  private develop(w: number, hide: (THREE.Object3D | null)[]): HTMLCanvasElement {
    const r = this.renderer, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio(), h = w / PHOTO_ASPECT;
    const vw = Math.min(size.x, size.y * PHOTO_ASPECT, w / pr), vh = vw / PHOTO_ASPECT;
    const was = hide.map((o) => o?.visible ?? false);
    for (const o of hide) if (o) o.visible = false;
    r.setViewport(0, size.y - vh, vw, vh); r.setScissor(0, size.y - vh, vw, vh); r.setScissorTest(true);
    r.render(this.scene, this.cam);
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

  /** Rebuild a recorded moment from the server's notes, then point at the culprits. */
  recorded(rec: PhotoRecord, kits: AnimalKits, live: AnimalSet, farm: FarmView, hide: (THREE.Object3D | null)[], w = 960): { image: HTMLCanvasElement; labels: Label[] } {
    const stage = new THREE.Group(), views: AnimalView[] = [];
    for (const a of rec.animals) { const v = new AnimalView(kits, a.id, a.sp, a.coat, a.size); v.freeze(a); stage.add(v.root); views.push(v); }
    this.scene.add(stage); live.group.visible = false;
    farm.setCart(cartPose(Number.isFinite(rec.epoch) ? rec.tick - rec.epoch : -1), 0); farm.follow(rec.cam.x, rec.cam.z);
    aimCamera(this.cam, rec.cam, PHOTO_ASPECT);
    const image = this.develop(w, hide);
    const labels: Label[] = [];
    for (const l of rec.labels) {
      const a = rec.animals.find((q) => q.id === l.id);
      if (!a) continue;
      const sp = SPEC[a.sp], mid = sp.hit[1], v = new THREE.Vector3(a.x, a.y + mid[1] * a.size, a.z), d = v.distanceTo(this.cam.position);
      v.project(this.cam);
      const reach = (sp.hit[2][0] + sp.hit[2][2] + 0.1) * a.size, half = Math.tan((rec.cam.fov * Math.PI) / 360) * d * PHOTO_ASPECT;
      labels.push({ name: l.name, x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, r: Math.max(0.028, reach / half / 2) });
    }
    for (const v of views) v.dispose();
    stage.removeFromParent(); live.group.visible = true;
    return { image, labels };
  }
}
