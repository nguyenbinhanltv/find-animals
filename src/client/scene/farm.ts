// The whole set: ground, props, water, sky, sign and carts behind one small interface.
import * as THREE from 'three';
import { NO_SOLIDS, raycast, type CartPose } from '../../shared/collide.ts';
import { BARN_DOOR, GATE, type FarmMap, type Yard } from '../../shared/map.ts';
import { clamp, lerp, smooth, wrap } from '../../shared/math.ts';
import type { Props } from '../../shared/props.ts';
import type { Season } from '../../shared/season.ts';
import type { Quality } from '../contracts.ts';
import { CartView, Piles, type Pile } from './farm-cart.ts';
import { Kit } from './farm-kit.ts';
import { Plants } from './farm-plants.ts';
import { PropsView } from './farm-props.ts';
import { buildStatic, Rustle, type StaticWorld } from './farm-static.ts';
import { Ground } from './ground.ts';
import { Life } from './life.ts';
import { Outland } from './outland.ts';
import { PAINT, paintMaterial, TORCHLIGHT } from './paint.ts';
import { landTexture, LOOKS, turn, YEAR, type Look } from './seasons.ts';
import { Sign } from './sign.ts';
import { DARK, LOOK, Sky, SUN_DIR } from './sky.ts';
import { Water } from './water.ts';

export { LOOK, SUN_DIR } from './sky.ts';
export { WATER_Y } from './water.ts';
export { groundY } from './ground.ts';

/** Width of the painted ground in pixels. */
const CANVAS = { low: 2048, medium: 2560, high: 3584 } as const;
const SHADOW = { low: 0, medium: 1024, high: 2048 } as const;
/** Half-size of the shadow frustum across, in metres. */
const REACH = { low: 0, medium: 20, high: 27 } as const;

export interface FarmParts { kit: THREE.Object3D | null; kit2: THREE.Object3D | null; kit3: THREE.Object3D | null; kit4: THREE.Object3D | null; cart: THREE.Object3D | null }
/** The moon, and the light from everywhere when the power is gone. By day both are up to the season. In the dark all of them are alike. */
const MOON = { color: new THREE.Color('#86a8ff'), power: 0.13 } as const;
const GLOOM = { sky: new THREE.Color('#5a80f0'), ground: new THREE.Color('#22357c'), power: 0.15, fog: new THREE.Color(DARK.fog), clear: new THREE.Color(DARK.clear) } as const;
/** How far one sees in the dark, and how much of the moon reaches the eye: everybody, and the Farmer, who has a torch and is blind beside it. */
const SEES = { all: { near: 3, far: 20, moon: 1.8 }, farmer: { near: 1, far: 9, moon: 0.3 } } as const;
/** A yard that has been built once is kept: rounds begin in the blink of an eye. */
interface Built { world: StaticWorld; plants: Plants }

export class FarmView {
  readonly sun: THREE.DirectionalLight;
  /** Milliseconds of the last setMap, by stage. */
  readonly timing = { ground: 0, props: 0, plants: 0, rest: 0 };
  private readonly root = new THREE.Group();
  private readonly fill: THREE.HemisphereLight;
  private readonly kit: Kit;
  private readonly ground = new Ground();
  private readonly water = new Water();
  private readonly sky: Sky;
  private readonly outland: Outland;
  private readonly life: Life;
  private readonly carts: readonly CartView[];
  private readonly props: PropsView;
  private readonly corn = new Rustle();
  private readonly rings = new Marks();
  private readonly piles = new Piles();
  private readonly shafts: THREE.Mesh;
  private readonly torch = new Torch();
  private dark = 0;
  /** The Farmer's own eyes. */
  private his = false;
  private look: Look = LOOKS.summer;
  private sign: Sign | null = null;
  private vane: THREE.Mesh | null = null;
  private readonly yards = new Map<Yard, Built>();
  private now: Built | null = null;
  private map: FarmMap | null = null;
  private title = '';
  private quality: Quality;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, parts: FarmParts, quality: Quality) {
    this.quality = quality;
    this.kit = new Kit([parts.kit, parts.kit2, parts.kit3, parts.kit4]);
    this.root.name = 'farm';
    scene.fog = new THREE.Fog(LOOK.fogColor, LOOK.fogNear, LOOK.fogFar);
    scene.background = new THREE.Color(LOOK.clear);
    YEAR.uLies.value = landTexture((k) => this.kit.get(k).geo);

    this.sun = new THREE.DirectionalLight();
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 130;
    this.sun.shadow.bias = -0.0002; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 2.2;
    this.right.crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize();
    this.up.crossVectors(SUN_DIR, this.right);
    this.fill = new THREE.HemisphereLight();

    this.sky = new Sky(this.kit);
    this.outland = new Outland(this.kit); this.outland.dress(this.season); this.life = new Life(this.kit);
    this.carts = [new CartView(parts.cart), new CartView(parts.cart, true)];
    this.props = new PropsView(parts.kit2, parts.kit3);
    this.shafts = lightShafts();
    // Half a second of brushwork belongs to the loading screen, not to the first round.
    this.ground.paint(CANVAS[quality]);
    this.root.add(this.sun, this.sun.target, this.fill, this.ground.mesh, this.water.mesh, this.sky.group, this.outland.group, this.life.group, this.props.group, this.piles.group, this.rings.mesh, this.shafts, this.torch.light, this.torch.light.target, this.torch.beam, ...this.carts.map((c) => c.root));
    scene.add(this.root);
    this.setQuality(quality); this.dye();
    this.follow(0, 0);
  }

  setMap(map: FarmMap): void {
    if (map === this.map) return;
    this.map = map;
    let t = performance.now();
    const lap = (): number => { const d = performance.now() - t; t += d; return d; };
    this.ground.paint(CANVAS[this.quality]);
    this.timing.ground = lap();
    this.now?.world.group.removeFromParent(); this.now?.plants.group.removeFromParent();
    let b = this.yards.get(map.yard);
    this.timing.props = this.timing.plants = 0;
    if (!b) {
      const world = buildStatic(map, this.kit, SUN_DIR, this.corn.mat);
      this.timing.props = lap();
      this.yards.set(map.yard, b = { world, plants: new Plants(map, this.kit) });
      this.timing.plants = lap();
    }
    this.now = b; b.world.dress(this.season); b.plants.dress(this.season);
    b.plants.setLush(this.quality !== 'low');
    this.ground.setShade(b.world.shade);
    this.root.add(b.world.group, b.plants.group);
    this.corn.setMap(map); this.props.setMap(map);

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
    this.timing.rest = lap();
  }

  /** Finds the face of the board in the gate model, so the lettering always lies on the wood. */
  private makeSign(): Sign {
    const g = this.kit.get('gate').geo, front = largestFace(g, 1), back = largestFace(g, -1);
    const s = new Sign(front, back.max.z);
    s.group.position.set(GATE.x, 0, GATE.z);
    return s;
  }

  /** Another time of the year, at once. Costs no more than a frame, and nothing at all when it is that season already. */
  setSeason(s: Season): void {
    if (s === this.season) return;
    this.season = s; this.dye(); this.now?.world.dress(s); this.now?.plants.dress(s); this.outland.dress(s); this.life.setSeason(s);
  }
  private dye(): void { this.look = LOOKS[this.season]; turn(this.look); this.sky.setLook(this.look); this.shine(); }
  season: Season = 'summer';

  setTitle(text: string): void { this.title = text; this.sign?.setTitle(text); }
  /** One pose per road; a cart without a road stays at home. */
  setCarts(poses: readonly CartPose[], dt: number): void { this.carts.forEach((c, i) => { const p = poses[i]; c.root.visible = !!p; if (p) c.set(p, dt); }); }
  /** What has been moved, gnawed or laid. `riding`: the Farmer has the bicycle. `epoch`: the clock the trap cameras run on. */
  setProps(props: Props, tick: number, riding: boolean, epoch = -1): void { this.props.set(props, tick, riding, epoch); }
  /** Golden rings round the places on somebody's own list. Nobody else may see them, not even in a photograph. */
  setMarks(list: readonly Mark[]): void { this.rings.set(list); }
  get marks(): THREE.Object3D { return this.rings.mesh; }
  /** Everybody who walks; those who walk in the corn give themselves away. */
  rustle(list: readonly { x: number; z: number; speed: number }[]): void { this.corn.set(list); }
  /** Feed on the ground: part of the live yard, not of a rebuilt photograph. */
  get litter(): THREE.Object3D { return this.piles.group; }
  setPiles(list: readonly Pile[], tick: number): void { this.piles.set(list, tick); }

  /**
   * The power is gone. `dark`: 0 = day, 1 = pitch dark. `torch`: the Farmer's eye and where it looks.
   * `farmer`: these are his own eyes, and they see what the torch shows them.
   */
  setNight(dark: number, torch: TorchPose | null, farmer: boolean): void {
    if (!dark && !this.dark) return;
    this.dark = dark; this.his = farmer; this.shine(); this.life.setNight(dark);
    this.shafts.visible = this.quality !== 'low' && !dark;
    this.torch.set(dark, torch, farmer, this.map);
  }
  /** The light of this season, and as much of the night as there is right now. */
  private shine(): void {
    // Light is a matter of proportion: half dark to the eye is a quarter of the sun.
    const { sun, fill, fog: air, frost } = this.look, day = (1 - this.dark) ** 2, k = 1 - day, see = this.his ? SEES.farmer : SEES.all, fog = this.scene.fog as THREE.Fog;
    PAINT.uNight.value = k;
    // By moonlight white is only a paler dark, or the meadow would be a lamp.
    YEAR.uFrost.value.set(frost.things, frost.tips, frost.ground, frost.far).multiplyScalar(1 - 0.45 * k);
    this.sun.color.copy(sun.color).lerp(MOON.color, k); this.sun.intensity = lerp(MOON.power * see.moon, sun.power, day);
    this.fill.color.copy(fill.sky).lerp(GLOOM.sky, k); this.fill.groundColor.copy(fill.ground).lerp(GLOOM.ground, k); this.fill.intensity = lerp(GLOOM.power * see.moon, fill.power, day);
    fog.color.copy(air.color).lerp(GLOOM.fog, k); fog.near = lerp(see.near, air.near, day); fog.far = lerp(see.far, air.far, day ** 2);
    (this.scene.background as THREE.Color).copy(air.color).lerp(GLOOM.clear, k);
    this.sky.setNight(k);
  }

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
    this.now?.plants.setLush(q !== 'low'); this.outland.setLush(q !== 'low');
    this.water.setFancy(q !== 'low');
    this.shafts.visible = q !== 'low' && !this.dark;
  }

  follow(x: number, z: number): void {
    // Move in whole shadow texels so the edges do not crawl. Without shadows only the direction matters.
    const texel = this.quality === 'low' ? 1 : REACH[this.quality] * 2 / SHADOW[this.quality], t = this.at.set(x, 0, z);
    const a = Math.round(t.dot(this.right) / texel) * texel, b = Math.round(t.dot(this.up) / texel) * texel, c = t.dot(SUN_DIR);
    t.set(0, 0, 0).addScaledVector(this.right, a).addScaledVector(this.up, b).addScaledVector(SUN_DIR, c);
    this.sun.target.position.copy(t);
    this.sun.position.copy(t).addScaledVector(SUN_DIR, 62);
  }

  update(dt: number, time: number): void {
    PAINT.uPaintTime.value = time;
    this.now?.plants.update(time); this.life.update(time);
    this.corn.update(dt); this.props.update(dt, time); this.torch.update(dt);
    if (this.vane) { const w = PAINT.uWind.value, idle = 0.5 + Math.sin(time * 0.23) * 0.7 + Math.sin(time * 1.1) * 0.12; this.vane.rotation.y = idle + wrap(Math.atan2(w.y, -w.x) + Math.sin(time * 9) * 0.07 - idle) * smooth(w.z); }
  }

  /** Triangles by layer, for the dev page. */
  stats(): Record<string, number> { return { props: this.now?.world.tris ?? 0, plants: this.now?.plants.tris ?? 0, water: this.water.mesh.geometry.index!.count / 3, sky: this.sky.tris, outland: this.outland.tris + this.life.tris, ground: this.ground.mesh.geometry.index!.count / 3, paintMs: this.ground.ms }; }
  missing(): string[] { return this.kit.missing(); }

  dispose(): void {
    for (const { world, plants } of this.yards.values()) { for (const m of world.group.children) (m as THREE.Mesh).geometry.dispose(); world.shade.dispose(); plants.dispose(); }
    this.yards.clear(); this.now = null;
    this.root.removeFromParent();
    this.ground.dispose(); this.water.dispose(); this.sky.dispose(); this.outland.dispose(); this.life.dispose(); for (const c of this.carts) c.dispose(); this.props.dispose(); this.corn.dispose(); this.rings.dispose(); this.piles.dispose(); this.torch.dispose(); this.sign?.dispose(); this.kit.dispose();
    this.shafts.geometry.dispose(); (this.shafts.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose(); this.sun.dispose(); this.fill.dispose();
    this.scene.fog = null; this.scene.background = null; YEAR.uLies.value?.dispose(); YEAR.uLies.value = null;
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

// ------------------------------------------------------------------ marks
export interface Mark { x: number; z: number; r: number }
const RINGS = 32;
/** Dashed rings of sunlight on the ground. One draw, and none at all without a list. */
class Marks {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly m = new THREE.Matrix4();
  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPaintTime: PAINT.uPaintTime, uBrush: PAINT.uBrush, uNight: PAINT.uNight },
      // Lifted towards the eye in depth only, so that no blade of grass cuts the line.
      vertexShader: /* glsl */`
        varying vec2 vU; varying float vR;
        void main() {
          vR = instanceMatrix[ 0 ].x; vU = position.xz * ( vR + 0.35 );
          vec4 mv = viewMatrix * vec4( instanceMatrix[ 3 ].x + vU.x, 0.03, instanceMatrix[ 3 ].z + vU.y, 1.0 );
          gl_Position = projectionMatrix * mv;
          vec4 near = projectionMatrix * vec4( mv.xyz * ( 1.0 - min( 0.45, 0.5 / length( mv.xyz ) ) ), 1.0 );
          gl_Position.z = near.z / near.w * gl_Position.w;
        }`,
      fragmentShader: /* glsl */`
        uniform float uPaintTime; uniform float uNight; uniform sampler2D uBrush; varying vec2 vU; varying float vR;
        void main() {
          float d = length( vU ), px = fwidth( d ), beat = 0.5 + 0.5 * sin( uPaintTime * 2.1 );
          float n = max( 6.0, floor( vR * 6.0 ) ), turn = ( atan( vU.y, vU.x ) / 6.2831853 + uPaintTime * 0.012 ) * n;
          float half1 = max( 0.055, px * 0.9 ), rag = ( texture2D( uBrush, vU * 0.6 ).r - 0.5 ) * 0.05;
          float line = 1.0 - smoothstep( half1, half1 + max( 0.05, px ), abs( d - vR + 0.04 * beat + rag ) );
          float dash = smoothstep( 0.0, 0.09, 0.33 - abs( fract( turn ) - 0.5 ) );
          float glow = smoothstep( vR, vR * 0.35, d ) * -0.5 + 0.5;
          float a = max( line * dash * ( 0.72 + 0.28 * beat ), step( d, vR ) * glow * ( 0.1 + 0.07 * beat ) );
          if ( a < 0.01 ) discard;
          gl_FragColor = vec4( mix( vec3( 1.0, 0.62, 0.12 ), vec3( 1.0, 0.64, 0.1 ), line * dash ) * ( 1.0 - 0.6 * uNight ), a );
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, RINGS);
    this.mesh.name = 'marks'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.count = 0; this.mesh.matrixAutoUpdate = false;
  }
  set(list: readonly Mark[]): void {
    const n = Math.min(RINGS, list.length);
    this.mesh.visible = n > 0; this.mesh.count = n;
    if (!n) return;
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, this.m.makeScale(list[i].r, 1, list[i].r).setPosition(list[i].x, 0, list[i].z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

// ------------------------------------------------------------------ torch
export interface TorchPose { x: number; y: number; z: number; yaw: number; pitch: number }
/** Metres, half the opening angle, and how much of that is soft edge. The hand is lower than the eye, and to the right of it. */
const TORCH = { reach: 24, angle: 15.5 * THREE.MathUtils.DEG2RAD, soft: 0.8, power: 12, right: 0.2, down: 0.24, ahead: 0.42 } as const;
const MOTES = 220;
/** What hangs in the light: the haze in the cone, dust for everybody, and a glare for whoever looks into it. One draw, and none by day. */
const BEAM_VERT = /* glsl */`
attribute vec4 aWhat; // 0 cone from outside, 1 the same for an eye inside it, 2 dust, 3 glare; corner; seed
uniform vec3 uFrom; uniform vec3 uX; uniform vec3 uY; uniform vec3 uZ;
/** Reach, slope of the edge, strength, and how much of it its owner gets to see. */
uniform vec4 uBeam;
/** 1 while the eye is inside. */
uniform float uIn;
uniform float uPaintTime;
varying vec3 vAt; varying vec4 vHow;
void main() {
  float kind = aWhat.x, reach = uBeam.x; vec3 p = vec3( 0.0 ); vec4 mv;
  vHow = vec4( kind, aWhat.yz, 1.0 );
  if ( kind < 0.5 ) {
    p = uFrom + uZ * position.z * reach + ( uX * position.x + uY * position.y ) * ( 0.03 + position.z * reach * uBeam.y );
    vHow.w = 1.0 - uIn; mv = viewMatrix * vec4( p, 1.0 );
  } else if ( kind < 1.5 ) {
    vec3 ray = vec3( aWhat.y / projectionMatrix[ 0 ][ 0 ], aWhat.z / projectionMatrix[ 1 ][ 1 ], - 1.0 );
    vAt = cameraPosition + ray * mat3( viewMatrix ); vHow.w = uIn;
    gl_Position = uIn > 0.5 ? vec4( aWhat.yz, - 0.9999, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
    return;
  } else if ( kind < 2.5 ) {
    // Dust stays where it is. Only the light moves.
    vec3 mid = uFrom + uZ * 4.4, drift = vec3( sin( uPaintTime * 0.31 + aWhat.w * 40.0 ), sin( uPaintTime * 0.23 + aWhat.w * 70.0 ) * 0.6 - uPaintTime * 0.05, cos( uPaintTime * 0.27 + aWhat.w * 90.0 ) ) * 0.3;
    p = mid + mod( position * 8.4 + drift - mid + 4.2, 8.4 ) - 4.2;
    vec3 q = p - uFrom; float d = dot( q, uZ );
    vHow.w = smoothstep( 1.0, 0.3, length( q - uZ * d ) / max( 0.01, d * uBeam.y ) ) * smoothstep( 0.5, 1.2, d ) * smoothstep( min( 8.4, reach ), 3.0, d ) * ( 0.3 + 0.7 * fract( aWhat.w * 17.0 ) );
    mv = viewMatrix * vec4( p, 1.0 );
    mv.xy += aWhat.yz * max( 0.008 + 0.009 * fract( aWhat.w * 31.0 ), - mv.z * 0.0016 );
  } else {
    // A lamp pointed at you is all there is to see of the man behind it.
    vec3 v = cameraPosition - uFrom; float d = length( v ), at = dot( v / d, uZ ), into = smoothstep( 0.86, 0.99, at );
    vHow.w = ( 0.4 + 1.6 * into ) * smoothstep( - 0.35, 0.35, at ) * uBeam.w;
    mv = viewMatrix * vec4( uFrom, 1.0 );
    mv.xyz *= 1.0 - min( 0.3, 0.25 / d );
    mv.xy += aWhat.yz * ( 0.22 + d * 0.03 ) * ( 0.8 + 2.6 * into );
  }
  vAt = p;
  gl_Position = vHow.w * uBeam.z > 0.0005 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const BEAM_FRAG = /* glsl */`
uniform sampler2D uBrush; uniform float uPaintTime; uniform vec4 uBeam; uniform vec3 uFrom; uniform vec3 uZ;
varying vec3 vAt; varying vec4 vHow;
/** Everything that hangs between here and the far side of the cone, added up along the ray. No edges, because there are none. */
float haze( vec3 from, vec3 v, float t0 ) {
  float s = uBeam.y, k = 1.0 + s * s, vz = dot( v, uZ ); vec3 o = from - uFrom + uZ * ( 0.03 / s );
  float oz = dot( o, uZ ), a = 1.0 - vz * vz * k, b = dot( o, v ) - oz * vz * k, c = dot( o, o ) - oz * oz * k, q = sqrt( max( 0.0, b * b - a * c ) );
  float t1 = a < 0.0 && vz > 0.0 ? 1e3 : ( q - b ) / a;
  if ( abs( vz ) > 0.001 ) t1 = min( t1, ( ( vz > 0.0 ? uBeam.x : 0.05 ) - oz ) / vz );
  if ( v.y < - 0.001 ) t1 = min( t1, - from.y / v.y );
  if ( t1 <= t0 ) return 0.0;
  float sum = 0.0, dt = ( t1 - t0 ) / 9.0, grain = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  for ( int i = 0; i < 9; i ++ ) {
    vec3 p = o + v * ( t0 + ( float( i ) + 0.2 + 0.6 * grain ) * dt ); float d = dot( p, uZ ), r = length( p - uZ * d ) / max( 0.02, d * s ), e = max( 0.0, 1.0 - r * r );
    sum += e * sqrt( e ) * smoothstep( 0.0, 1.0, d ) * ( 1.0 - smoothstep( 0.4, 1.0, d / uBeam.x ) ) / ( 1.0 + d * 0.16 );
  }
  // It shows best to those who have it coming at them.
  vec3 mid = from + v * mix( t0, t1, 0.5 ); float mist = texture2D( uBrush, vec2( mid.x + mid.z * 0.6 + mid.y * 0.5, mid.y * 1.7 - mid.z * 0.3 ) * 0.06 + uPaintTime * vec2( 0.008, 0.004 ) ).b;
  return sum * dt * ( 0.7 + 0.9 * pow( max( 0.0, - vz ), 3.0 ) ) * ( 0.8 + 0.4 * smoothstep( 0.25, 0.75, mist ) );
}
void main() {
  float a = vHow.w;
  if ( vHow.x < 1.5 ) {
    if ( vHow.x < 0.5 && ! gl_FrontFacing ) discard;
    vec3 v = vAt - cameraPosition; float l = length( v ), h = haze( cameraPosition, v / l, vHow.x < 0.5 ? l : 0.0 );
    a *= ( 1.0 - exp( - h * mix( 0.16, 0.5, uBeam.w ) ) ) * mix( 0.2, 0.6, uBeam.w );
  } else {
    float r = length( vHow.yz );
    a *= vHow.x < 2.5 ? smoothstep( 1.0, 0.2, r ) * 0.8 : 0.9 * exp( - r * r * 40.0 ) + 0.34 * max( 0.0, 1.0 - r ) * ( 1.0 - r );
  }
  gl_FragColor = vec4( vec3( 1.0, 0.79, 0.46 ) * a * uBeam.z, 1.0 );
}`;

const EYE = new THREE.Vector3();
class Torch {
  /** Always there and always counted. A light that comes and goes makes three.js write every shader anew. */
  readonly light = new THREE.SpotLight('#ffdca6', 0, TORCH.reach * 1.15, TORCH.angle, TORCH.soft, 0.55);
  readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly x = new THREE.Vector3(); private readonly y = new THREE.Vector3(); private readonly z = new THREE.Vector3();
  private readonly how = new THREE.Vector4(TORCH.reach, Math.tan(TORCH.angle), 0, 0);
  private dark = 0; private lit = 0; private reach: number = TORCH.reach; private to: number = TORCH.reach;
  /** Seen once by the renderer, behind the loading curtain: then the first night comes without a jolt. */
  private fresh = 2;

  constructor() {
    const pos: number[] = [], what: number[] = [], idx: number[] = [], SEG = 48;
    // Tip, rim, and a lid on the far end.
    for (let j = 0; j < 3; j++) for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, v = pos.length / 3, r = j < 2 ? 1 : 0;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, j ? 1 : 0); what.push(0, 0, 0, 0);
      if (j < 2 && i < SEG) idx.push(v, v + 1, v + SEG + 1, v + 1, v + SEG + 2, v + SEG + 1);
    }
    const quad = (x: number, y: number, z: number, kind: number, seed: number): void => { const v = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, z); what.push(kind, a, b, seed); } idx.push(v, v + 1, v + 2, v, v + 2, v + 3); };
    quad(0, 0, 0, 1, 0);
    for (let i = 0; i < MOTES; i++) { const r = (k: number): number => (Math.sin((i + 1) * k) * 43758.5453) % 1; quad(Math.abs(r(12.9898)), Math.abs(r(78.233)), Math.abs(r(37.719)), 2, i / MOTES); }
    quad(0, 0, 0, 3, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWhat', new THREE.Float32BufferAttribute(what, 4)); g.setIndex(idx);
    const from = this.light.position;
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uBrush: PAINT.uBrush, uPaintTime: PAINT.uPaintTime, uFrom: { value: from }, uX: { value: this.x }, uY: { value: this.y }, uZ: { value: this.z }, uBeam: { value: this.how }, uIn: { value: 0 } },
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    }));
    this.beam.name = 'torch'; this.beam.frustumCulled = false; this.beam.renderOrder = 7; this.beam.matrixAutoUpdate = false;
    this.beam.onBeforeRender = (_r, _s, camera) => this.seen(EYE.setFromMatrixPosition(camera.matrixWorld));
  }

  set(dark: number, p: TorchPose | null, own: boolean, map: FarmMap | null): void {
    this.dark = p ? dark : 0; this.how.w = own ? 0 : 1;
    if (!p) return;
    const c = Math.cos(p.pitch), s = Math.sin(p.pitch), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), at = this.light.position, aim = this.light.target.position;
    if (TORCHLIGHT.hand) at.copy(TORCHLIGHT.hand); else at.set(p.x - cy * TORCH.right + sy * TORCH.ahead * c, p.y - TORCH.down + s * TORCH.ahead, p.z + sy * TORCH.right + cy * TORCH.ahead * c);
    // The hand points at what the eye is looking at.
    aim.set(p.x + sy * c * 12, p.y + s * 12, p.z + cy * c * 12);
    this.z.subVectors(aim, at).normalize(); this.x.set(this.z.z, 0, -this.z.x).normalize(); this.y.crossVectors(this.z, this.x);
    // It casts no shadow, but it must not shine through a barn either. A post in the middle of it is no barn.
    let far = 0;
    if (map) for (const o of [0, 0.14, -0.14]) { const y = p.yaw + o; far = Math.max(far, raycast(map, NO_SOLIDS, p.x, p.y - TORCH.down, p.z, Math.sin(y) * c, s, Math.cos(y) * c, TORCH.reach)); }
    this.to = far || TORCH.reach;
  }
  update(dt: number): void {
    if (this.fresh && !--this.fresh) this.beam.visible = false;
    if (!this.dark && !this.lit) return;
    // It takes him a moment to find the switch.
    this.lit = this.dark ? Math.min(clamp(this.lit + (this.dark > 0.9 ? dt : -dt) / 0.25, 0, 1), smooth(this.dark / 0.6)) : 0;
    this.reach += (this.to - this.reach) * (this.to < this.reach ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 7));
    this.how.x = this.reach; this.how.z = this.lit; this.beam.visible = this.lit > 0;
    TORCHLIGHT.at.copy(this.light.position); TORCHLIGHT.to.copy(this.z); TORCHLIGHT.lit = this.lit; TORCHLIGHT.slope = this.how.y;
    this.light.intensity = TORCH.power * this.lit; this.light.distance = Math.min(TORCH.reach * 1.15, this.reach * 1.2 + 2.5);
  }
  /** Is this eye inside the cone? Then there is no outside to draw. */
  private seen(eye: THREE.Vector3): void { const v = eye.sub(this.light.position), d = v.dot(this.z), r = Math.sqrt(Math.max(0, v.lengthSq() - d * d)); this.beam.material.uniforms.uIn.value = d > -0.3 && d < this.reach + 0.1 && r < 0.03 + Math.max(0, d) * this.how.y + 0.12 ? 1 : 0; }
  dispose(): void { this.beam.geometry.dispose(); this.beam.material.dispose(); this.light.dispose(); }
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
    uniforms: { uBrush: PAINT.uBrush, uPaintTime: PAINT.uPaintTime, uShafts: YEAR.uShafts },
    vertexShader: 'varying vec2 vU; varying vec3 vP; void main() { vU = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uBrush; uniform float uPaintTime; uniform vec3 uShafts; varying vec2 vU; varying vec3 vP;
      void main() {
        // The north wall catches the slanted ones.
        if ( vP.z < -4.68 ) discard;
        float streak = texture2D( uBrush, vec2( vU.y * 0.12, vU.x * 0.3 + vP.z * 0.02 ) ).r;
        float dust = texture2D( uBrush, vec2( vP.x * 0.13 + uPaintTime * 0.006, vP.y * 0.2 - uPaintTime * 0.004 ) ).b;
        float a = ( 0.03 + 0.1 * smoothstep( 0.35, 0.65, streak ) ) * ( 0.5 + dust ) * smoothstep( 1.0, 0.75, vU.y ) * ( 1.0 - 0.45 * vU.y );
        gl_FragColor = vec4( uShafts * a, 1.0 );
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'light shafts'; mesh.renderOrder = 3;
  return mesh;
}
