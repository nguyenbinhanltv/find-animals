// The whole set: ground, props, pond, sky, sign and cart behind one small interface.
import * as THREE from 'three';
import type { CartPose } from '../../shared/collide.ts';
import { BARN_DOOR, GATE, type FarmMap } from '../../shared/map.ts';
import type { Quality } from '../contracts.ts';
import { CartView, Piles, type Pile } from './farm-cart.ts';
import { Kit } from './farm-kit.ts';
import { Plants } from './farm-plants.ts';
import { buildStatic, type StaticWorld } from './farm-static.ts';
import { Ground } from './ground.ts';
import { PAINT, paintMaterial } from './paint.ts';
import { Sign } from './sign.ts';
import { LOOK, Sky, SUN_DIR } from './sky.ts';
import { Water } from './water.ts';

export { LOOK, SUN_DIR } from './sky.ts';
export { WATER_Y } from './water.ts';
export { groundY } from './ground.ts';

const SHADOW = { low: 0, medium: 1024, high: 2048 } as const;
/** Half-size of the shadow frustum across, in metres. */
const REACH = { low: 0, medium: 20, high: 27 } as const;

export class FarmView {
  readonly sun: THREE.DirectionalLight;
  /** Milliseconds of the last setMap, by stage. */
  readonly timing = { ground: 0, props: 0, plants: 0 };
  private readonly root = new THREE.Group();
  private readonly fill: THREE.HemisphereLight;
  private readonly kit: Kit;
  private readonly ground = new Ground();
  private readonly water = new Water();
  private readonly sky: Sky;
  private readonly cart: CartView;
  private readonly piles = new Piles();
  private readonly shafts: THREE.Mesh;
  private sign: Sign | null = null;
  private vane: THREE.Mesh | null = null;
  private world: StaticWorld | null = null;
  private plants: Plants | null = null;
  private map: FarmMap | null = null;
  private title = '';
  private quality: Quality;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, kit: THREE.Object3D | null, cart: THREE.Object3D | null, quality: Quality) {
    this.quality = quality;
    this.kit = new Kit(kit);
    this.root.name = 'farm';
    scene.fog = new THREE.Fog(LOOK.fogColor, LOOK.fogNear, LOOK.fogFar);
    scene.background = new THREE.Color(LOOK.clear);

    this.sun = new THREE.DirectionalLight('#ffe5b8', 3.4);
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 130;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 2.2;
    this.right.crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize();
    this.up.crossVectors(SUN_DIR, this.right);
    this.fill = new THREE.HemisphereLight('#c3d3ec', '#ecd2ac', 1.65);

    this.sky = new Sky(this.kit);
    this.cart = new CartView(cart);
    this.shafts = lightShafts();
    this.root.add(this.sun, this.sun.target, this.fill, this.ground.mesh, this.water.mesh, this.sky.group, this.cart.root, this.piles.group, this.shafts);
    scene.add(this.root);
    this.setQuality(quality);
    this.follow(0, 0);
  }

  setMap(map: FarmMap): void {
    if (map === this.map) return;
    this.map = map;
    let t = performance.now();
    const lap = (): number => { const d = performance.now() - t; t += d; return d; };
    this.world?.group.removeFromParent();
    this.dropWorld();
    this.ground.setMap(map, 2048);
    this.timing.ground = lap();
    this.world = buildStatic(map, this.kit, SUN_DIR);
    this.ground.setShade(this.world.shade);
    this.timing.props = lap();
    this.plants = new Plants(map, this.kit);
    this.plants.setLush(this.quality !== 'low');
    this.timing.plants = lap();
    this.root.add(this.world.group, this.plants.group);

    const barn = map.objects.find((o) => o.kind === 'barn');
    if (barn) {
      PAINT.uRoom.value.set(barn.x - 5.98, barn.z - 4.98, barn.x + 5.98, barn.z + 4.98);
      PAINT.uDoors.value.set(BARN_DOOR.x, BARN_DOOR.z, barn.x, barn.z - 4.85);
      this.shafts.position.set(barn.x, 0, barn.z);
      const part = this.kit.get('weathervane');
      this.vane ??= new THREE.Mesh(part.geo, paintMaterial());
      this.vane.castShadow = true; this.vane.name = 'weathervane';
      this.vane.position.set(barn.x + 4.6, this.kit.get('barn').box.max.y - 0.06, barn.z);
      this.root.add(this.vane);
    }
    if (!this.sign) { this.sign = this.makeSign(); this.root.add(this.sign.group); }
    if (this.title) this.sign.setTitle(this.title);
  }

  /** Finds the face of the board in the gate model, so the lettering always lies on the wood. */
  private makeSign(): Sign {
    const g = this.kit.get('gate').geo, front = largestFace(g, 1), back = largestFace(g, -1);
    const s = new Sign(front, back.max.z);
    s.group.position.set(GATE.x, 0, GATE.z);
    return s;
  }

  setTitle(text: string): void { this.title = text; this.sign?.setTitle(text); }
  setCart(pose: CartPose, dt: number): void { this.cart.set(pose, dt); }
  /** Feed on the ground: part of the live yard, not of a rebuilt photograph. */
  get litter(): THREE.Object3D { return this.piles.group; }
  setPiles(list: readonly Pile[], tick: number): void { this.piles.set(list, tick); }

  setQuality(q: Quality): void {
    this.quality = q;
    const size = SHADOW[q], sh = this.sun.shadow;
    this.sun.castShadow = size > 0;
    if (size && sh.mapSize.x !== size) { sh.mapSize.set(size, size); sh.map?.dispose(); sh.map = null; }
    if (size) {
      const c = sh.camera, r = REACH[q];
      c.left = -r; c.right = r; c.top = r * 0.86; c.bottom = -r * 0.86;
      c.updateProjectionMatrix();
    }
    this.plants?.setLush(q !== 'low');
    this.water.setFancy(q !== 'low');
    this.shafts.visible = q !== 'low';
  }

  follow(x: number, z: number): void {
    // Move in whole shadow texels so the edges do not crawl. Without shadows only the direction matters.
    const texel = this.quality === 'low' ? 1 : REACH[this.quality] * 2 / SHADOW[this.quality], t = this.at.set(x, 0, z);
    const a = Math.round(t.dot(this.right) / texel) * texel, b = Math.round(t.dot(this.up) / texel) * texel, c = t.dot(SUN_DIR);
    t.set(0, 0, 0).addScaledVector(this.right, a).addScaledVector(this.up, b).addScaledVector(SUN_DIR, c);
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(SUN_DIR, 62);
  }

  update(_dt: number, time: number): void {
    PAINT.uPaintTime.value = time;
    this.plants?.update(time);
    if (this.vane) this.vane.rotation.y = 0.5 + Math.sin(time * 0.23) * 0.7 + Math.sin(time * 1.1) * 0.12;
  }

  /** Triangles by layer, for the dev page. */
  stats(): Record<string, number> { return { props: this.world?.tris ?? 0, plants: this.plants?.tris ?? 0, sky: this.sky.tris, ground: this.ground.mesh.geometry.index!.count / 3, paintMs: this.ground.ms }; }
  missing(): string[] { return this.kit.missing(); }

  private dropWorld(): void {
    if (this.world) { for (const m of this.world.group.children) (m as THREE.Mesh).geometry.dispose(); this.world.shade.dispose(); this.world = null; }
    if (this.plants) { this.plants.group.removeFromParent(); this.plants.dispose(); this.plants = null; }
  }
  dispose(): void {
    this.dropWorld();
    this.root.removeFromParent();
    this.ground.dispose(); this.water.dispose(); this.sky.dispose(); this.cart.dispose(); this.piles.dispose(); this.sign?.dispose(); this.kit.dispose();
    this.shafts.geometry.dispose(); (this.shafts.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose(); this.sun.dispose(); this.fill.dispose();
    this.scene.fog = null; this.scene.background = null;
  }
}

/** Bounds of the biggest flat area that faces ±Z: the sign board, front or back. */
function largestFace(g: THREE.BufferGeometry, side: 1 | -1): THREE.Box3 {
  const p = g.attributes.position, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const planes = new Map<number, { area: number; box: THREE.Box3 }>();
  for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2));
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    const area = n.length();
    if (n.z * side < area * 0.98 || Math.abs(a.x + b.x + c.x) > 7.5) continue;
    const key = Math.round(a.z * 100);
    let e = planes.get(key);
    if (!e) planes.set(key, e = { area: 0, box: new THREE.Box3() });
    e.area += area; e.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  return [...planes.values()].reduce((x, y) => (y.area > x.area ? y : x), { area: 0, box: new THREE.Box3(new THREE.Vector3(-2, 2.5, 0), new THREE.Vector3(2, 3.5, 0)) }).box;
}

/** Gaps between the west gable boards (z, top of the gap), from 3.4 m up. Must match the barn in kit.py. */
const SLITS = [[-3.45, 6], [-2.25, 6.5], [-1.55, 6.8], [0.26, 7.3], [1.55, 6.8], [2.85, 6.3]] as const;

/** Thin sheets of dusty light falling from the real gaps to where the sun really lands. One additive draw. */
function lightShafts(): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], x0 = -5.8;
  const kx = -SUN_DIR.x / SUN_DIR.y, kz = -SUN_DIR.z / SUN_DIR.y;
  for (const [z, top] of SLITS) for (const off of [-0.03, 0.03]) {
    const v = pos.length / 3;
    for (const y of [3.42, top]) { pos.push(x0, y, z + off, x0 + kx * y, 0.02, z + off * 2 + kz * y); uv.push(y, 0, y, 1); }
    idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: { uBrush: PAINT.uBrush, uPaintTime: PAINT.uPaintTime },
    vertexShader: 'varying vec2 vU; varying vec3 vP; void main() { vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uBrush; uniform float uPaintTime; varying vec2 vU; varying vec3 vP;
      void main() {
        // The north wall catches the slanted ones.
        if ( vP.z < -4.68 ) discard;
        float streak = texture2D( uBrush, vec2( vU.y * 0.12, vU.x * 0.3 + vP.z * 0.02 ) ).r;
        float dust = texture2D( uBrush, vec2( vP.x * 0.13 + uPaintTime * 0.006, vP.y * 0.2 - uPaintTime * 0.004 ) ).b;
        float a = ( 0.03 + 0.1 * smoothstep( 0.35, 0.65, streak ) ) * ( 0.5 + dust ) * smoothstep( 1.0, 0.75, vU.y ) * ( 1.0 - 0.45 * vU.y );
        gl_FragColor = vec4( vec3( 1.0, 0.8, 0.48 ) * a, 1.0 );
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'light shafts'; mesh.renderOrder = 3;
  return mesh;
}
