// What moves beyond the fence and above it: wild geese on their way, swallows round the roofs, smoke from the kitchens next door,
// somebody with a load of hay, and somebody with a balloon. Four draw calls for all of it, and nothing that could be taken for somebody in the yard.
import * as THREE from 'three';
import { Rng, TAU } from '../../shared/math.ts';
import { HOUSE } from '../../shared/map.ts';
import type { Season } from '../../shared/season.ts';
import { groundY } from './ground.ts';
import type { Kit } from './farm-kit.ts';
import { HAUL, neighbours, onRoad } from './land.ts';
import { PAINT, paintMaterial } from './paint.ts';

const BIRDS = 11, SWALLOWS = 9;
/** The roofs they live under: x, z, how far out they fly, how high. */
const EAVES = [[-20, -2, 9, 6.4], [HOUSE.x, HOUSE.z, 8, 6.2], [42, -3, 8, 8.4]] as const;
/** Two triangles for the body, two for each wing. */
const BIRD_V = 12, BACK = '#7d6c58', DARK = '#3b322b', PALE = '#d9cdb4', BLUE = '#2c3a4f', THROAT = '#b5533a', BELLY = '#efe4cc';
const HAUL_LENGTH = HAUL.pts.slice(1).reduce((s, [x, z], i) => s + Math.hypot(x - HAUL.pts[i][0], z - HAUL.pts[i][1]), 0);

export class Life {
  readonly group = new THREE.Group();
  private readonly pos: THREE.BufferAttribute;
  private readonly moving: THREE.Mesh;
  private readonly smoke: THREE.Mesh;
  private readonly rng = new Rng(77);
  /** One in front, the others behind it on two sides, as far as they can agree on that. */
  private readonly flock = Array.from({ length: BIRDS }, (_, i) => { const row = Math.ceil(i / 2); return { back: row * 1.75 + this.rng.range(-0.25, 0.25), side: (i % 2 ? 1 : -1) * row * 1.45 + this.rng.range(-0.2, 0.2), up: this.rng.range(-0.3, 0.3), beat: this.rng.range(0.94, 1.06), phase: this.rng.next() * TAU }; });
  private readonly cart: THREE.Mesh;
  private readonly balloon: THREE.Mesh;
  private dark = 0;
  private season: Season = 'summer';
  private readonly made: THREE.BufferGeometry[] = [];
  readonly tris: number;

  constructor(kit: Kit) {
    this.group.name = 'life';
    const n = (BIRDS + SWALLOWS) * BIRD_V, col = new Float32Array(n * 4), nor = new Float32Array(n * 3), idx: number[] = [], c = new THREE.Color();
    const paint = (v: number, count: number, tone: string): void => { c.set(tone); for (let i = v; i < v + count; i++) { col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; } };
    for (let i = 0; i < n; i++) nor[i * 3 + 1] = 1;
    for (let b = 0; b < BIRDS + SWALLOWS; b++) {
      const v = b * BIRD_V;
      if (b < BIRDS) { paint(v, BIRD_V, BACK); paint(v, 1, DARK); paint(v + 3, 1, PALE); paint(v + 7, 1, DARK); paint(v + 11, 1, DARK); }
      else { paint(v, BIRD_V, BLUE); paint(v, 1, THROAT); paint(v + 1, 2, BELLY); }
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      for (const w of [v + 4, v + 8]) idx.push(w, w + 1, w + 2, w + 1, w + 3, w + 2);
    }
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(idx);
    this.moving = new THREE.Mesh(g, paintMaterial({ side: THREE.DoubleSide, sway: 'attr', upright: true, brush: 0.4 }));
    this.moving.name = 'birds'; this.moving.frustumCulled = false; this.moving.matrixAutoUpdate = false;
    this.smoke = chimneys(this.rng);
    const mat = paintMaterial({ scale: 0.8, brush: 0.6 }), one = (name: 'horseCart' | 'balloon', s: number): THREE.Mesh => {
      const g = kit.get(name).geo.clone().scale(s, s, s), m = new THREE.Mesh(g, mat);
      m.name = name; m.matrixAutoUpdate = false; m.rotation.order = 'YXZ'; this.made.push(g); return m;
    };
    this.cart = one('horseCart', 1.15); this.balloon = one('balloon', 1.25);
    this.tris = (idx.length + this.smoke.geometry.index!.count) / 3 + kit.get('horseCart').tris + kit.get('balloon').tris;
    this.group.add(this.moving, this.smoke, this.cart, this.balloon);
    this.update(0);
  }

  update(time: number): void {
    if (!this.smoke.visible) return;
    const P = this.pos.array as Float32Array; let o = 0;
    const put = (x: number, y: number, z: number): void => { P[o++] = x; P[o++] = y; P[o++] = z; };
    // One round over the neighbours' fields takes them a minute. They have been leaving for the south since spring.
    const a = time / 64 * TAU, at = (t: number): readonly [number, number] => [-6 + Math.cos(t) * 88, -22 + Math.sin(t) * 62 + Math.sin(t * 2) * 12];
    const [x0, z0] = at(a), [x1, z1] = at(a + 0.02), l = Math.hypot(x1 - x0, z1 - z0) || 1, fx = (x1 - x0) / l, fz = (z1 - z0) / l, sx = -fz, sz = fx;
    for (const b of this.flock) {
      const x = x0 - fx * b.back + sx * b.side, z = z0 - fz * b.back + sz * b.side, y = 25 + Math.sin(a * 3) * 2 + b.up + Math.sin(time * 0.6 + b.phase) * 0.25;
      const beat = Math.sin(time * 6.2 * b.beat + b.phase), tip = Math.sin(time * 6.2 * b.beat + b.phase - 0.9);
      const p = (f: number, s: number, h: number): void => put(x + (fx * f + sx * s) * 1.25, y + h * 1.25, z + (fz * f + sz * s) * 1.25);
      p(0.82, 0, 0.05); p(0.05, 0.11, 0); p(0.05, -0.11, 0); p(-0.55, 0, -0.03);
      for (const s of [1, -1]) { p(0.2, s * 0.06, 0.02); p(0.2, s * 0.5, 0.02 + beat * 0.24); p(-0.18, s * 0.06, 0.01); p(-0.12, s * 0.98, 0.02 + beat * 0.24 + tip * 0.3); }
    }
    // Swallows do not fly anywhere. They fly.
    for (let i = 0; i < SWALLOWS; i++) {
      const [cx, cz, r, h] = EAVES[i % EAVES.length], w = 0.62 + (i * 7 % 5) * 0.06, t = time * w + i * 2.3;
      const pos = (u: number): readonly [number, number, number] => [cx + Math.sin(u * 1.31 + i) * r + Math.sin(u * 2.7 + i * 2) * 3.4, h + Math.sin(u * 1.9 + i * 1.7) * 1.9 + Math.sin(u * 0.7 + i), cz + Math.cos(u * 1.07 + i * 0.6) * r + Math.cos(u * 2.3) * 3.2];
      const [x, y, z] = pos(t), [ax, ay, az] = pos(t + 0.05), d = Math.hypot(ax - x, az - z) || 1, gx = (ax - x) / d, gz = (az - z) / d, climb = (ay - y) / d, k = 0.34;
      // A few beats, then a long glide with the wings back.
      const go = Math.max(0, Math.sin(t * 2.4 + i * 3)), beat = Math.sin(time * 24 + i * 2) * go, back = 0.5 - go * 0.3;
      const p = (f: number, s: number, up: number): void => put(x + (gx * f - gz * s) * k, y + (up + f * climb) * k, z + (gz * f + gx * s) * k);
      p(0.5, 0, 0.02); p(0.05, 0.13, 0); p(0.05, -0.13, 0); p(-0.75, 0, 0.02);
      for (const s of [1, -1]) { p(0.28, s * 0.07, 0.04); p(0.18, s * 0.55, 0.06 + beat * 0.3); p(-0.05, s * 0.07, 0.03); p(-back, s * 1.15, 0.04 + beat * 0.55); }
    }
    this.pos.needsUpdate = true;
    // The hay goes to the next town, and there is always more of it.
    const m = (time * 1.25 + 90) % HAUL_LENGTH, [hx, hz, yaw] = onRoad(HAUL, m, 0.5), [ux, uz] = onRoad(HAUL, m + 2.5, 0.5), [vx, vz] = onRoad(HAUL, m - 2.5, 0.5);
    this.cart.position.set(hx, Math.max(0, groundY(hx, hz)) + Math.abs(Math.sin(time * 3.1)) * 0.03, hz); this.cart.rotation.set(-Math.atan2(groundY(ux, uz) - groundY(vx, vz), 5), turnTo(this.cart.rotation.y, yaw), Math.sin(time * 1.7) * 0.012); this.cart.updateMatrix();
    // The balloon goes where the wind goes, which is round and round.
    const q = time / 620 * TAU + 0.7;
    this.balloon.position.set(4 + Math.sin(q) * 118, 30 + Math.sin(q * 3) * 5 + Math.sin(time * 0.21) * 0.8, -10 + Math.cos(q) * 104); this.balloon.rotation.set(Math.sin(time * 0.33) * 0.03, time * 0.02, Math.sin(time * 0.27 + 1) * 0.03); this.balloon.updateMatrix();
  }

  /** In the dark the geese have landed somewhere, the kitchens are out, and the others are in bed. */
  setNight(dark: number): void { this.dark = dark; this.show(); }
  /** Nobody flies over in the winter, with feathers or without. */
  setSeason(s: Season): void { this.season = s; this.show(); }
  private show(): void { const day = this.dark < 0.5; this.smoke.visible = this.cart.visible = day; this.moving.visible = this.balloon.visible = day && this.season !== 'winter'; }
  dispose(): void { for (const g of this.made) g.dispose(); this.moving.geometry.dispose(); this.smoke.geometry.dispose(); (this.smoke.material as THREE.Material).dispose(); this.group.removeFromParent(); }
}

/** A horse takes its time for a corner. */
const turnTo = (from: number, to: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * 0.03;

/** Somebody over there is always cooking. */
function chimneys(rng: Rng): THREE.Mesh {
  const PUFFS = 11, at: number[] = [], corner: number[] = [], phase: number[] = [], idx: number[] = [];
  const homes = neighbours().filter((o) => o.part === 'farmhouse').filter((_, i) => i % 2 === 0);
  for (const h of homes) for (let i = 0; i < PUFFS; i++) {
    const v = phase.length, ph = (i + rng.range(0, 0.5)) / PUFFS;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const k = h.s / 8.3, c = Math.cos(h.rot) * k, s = Math.sin(h.rot) * k; at.push(h.x + c * 2.7 - s, groundY(h.x, h.z) + h.s - 0.2, h.z - s * 2.7 - c); corner.push(a, b); phase.push(ph); }
    idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uPaintTime: PAINT.uPaintTime, uBrush: PAINT.uBrush },
    vertexShader: `attribute vec2 corner; attribute float phase; uniform float uPaintTime; varying vec2 vC; varying vec3 vL;
void main() {
  float k = fract( uPaintTime * 0.045 + phase ), r = mix( 0.35, 2.3, k );
  vec3 p = position + vec3( 1.0, 0.0, -0.35 ) * ( k * k * 6.5 + sin( k * 9.0 + phase * 20.0 ) * 0.35 * k ) + vec3( 0.0, k * 8.5, 0.0 );
  vec4 m = viewMatrix * vec4( p, 1.0 ); m.xy += corner * r * vec2( 1.0, 0.8 );
  vC = corner; vL = vec3( k, phase, smoothstep( 0.0, 0.1, k ) * ( 1.0 - k ) * ( 1.0 - k ) );
  gl_Position = projectionMatrix * m;
}`,
    fragmentShader: `uniform sampler2D uBrush; varying vec2 vC; varying vec3 vL;
void main() {
  float b = texture2D( uBrush, vC * 0.16 + vL.y * 7.0 + vec2( 0.0, vL.x * 0.3 ) ).g, d = length( vC ) + ( b - 0.5 ) * 0.7;
  float a = smoothstep( 1.0, 0.35, d ) * vL.z * 0.5;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vec3( 0.9, 0.87, 0.79 ), a );
  #include <colorspace_fragment>
}`,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'smoke'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 6;
  return m;
}
