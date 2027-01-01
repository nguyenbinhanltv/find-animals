// Bench for the set and the effects. WASD/QE fly, drag to look, Shift = fast. `?bare` hides the panel for screenshots.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { cartPose } from '../src/shared/collide.ts';
import { getMap, LOBBY_SPAWN, MUD, POND } from '../src/shared/map.ts';
import type { Quality } from '../src/client/contracts.ts';
import { FarmView, LOOK, WATER_Y } from '../src/client/scene/farm.ts';
import { Fx } from '../src/client/scene/fx.ts';
import { paintMaterial } from '../src/client/scene/paint.ts';

const query = new URLSearchParams(location.search);
if (query.has('bare')) document.body.classList.add('bare');
let quality = (query.get('q') ?? 'high') as Quality;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.toneMapping = LOOK.toneMapping; renderer.toneMappingExposure = LOOK.exposure;
renderer.shadowMap.enabled = quality !== 'low';
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.08, LOOK.far);
const fit = (): void => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();

/** Missing files answer with a 404 or with index.html, so look at the first bytes. */
async function glb(url: string): Promise<THREE.Object3D | null> {
  if (query.has('standin')) return null;
  const buf = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (!buf || buf.byteLength < 20 || new DataView(buf).getUint32(0, true) !== 0x46546c67) return null;
  return (await new GLTFLoader().parseAsync(buf, '')).scene;
}
const [kit, cart, ...beasts] = await Promise.all(['kit', 'cart', 'chicken', 'duck', 'pig', 'goat'].map((n) => glb(`/models/${n}.glb`)));

const t0 = performance.now();
const farm = new FarmView(scene, kit, cart, quality);
farm.setMap(getMap(query.has('small')));
farm.setTitle(query.get('title') ?? 'LỘ ĐUÔI!');
const build = performance.now() - t0;
const fx = new Fx(scene, quality);

// A few bodies to judge heads against the background and to feed the effects.
const herd: THREE.Object3D[] = [];
function body(sp: number): THREE.Object3D {
  const src = beasts[sp];
  if (src) { const c = cloneRig(src); c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = paintMaterial({ scale: 2.4, brush: 0.7 }); }); return c; }
  const g = new THREE.CapsuleGeometry([0.19, 0.2, 0.34, 0.27][sp], [0.16, 0.2, 0.5, 0.5][sp], 6, 14).rotateX(Math.PI / 2).translate(0, [0.3, 0.3, 0.45, 0.62][sp], 0);
  const c = new THREE.Color(['#f0e2c2', '#f6eedd', '#e3a294', '#d8c8ad'][sp]);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return new THREE.Mesh(g, paintMaterial({ scale: 2.4 }));
}
const stand = (sp: number, x: number, z: number, yaw: number, y = 0): THREE.Object3D => {
  const o = body(sp); o.position.set(x, y, z); o.rotation.y = yaw;
  o.traverse((c) => { c.castShadow = c.receiveShadow = true; });
  scene.add(o); herd.push(o); return o;
};
stand(0, LOBBY_SPAWN.x, LOBBY_SPAWN.z, LOBBY_SPAWN.yaw);
stand(3, -2.2, 8.5, 2.2); stand(2, 2.6, 5.8, -1.2); stand(0, 0.8, 3.2, 1); stand(0, -3.9, 5.5, 2.4); stand(1, 4.6, 7.4, 0.5); stand(2, -6.2, 1.8, 0.4); stand(3, 4.8, -4.2, 2);
stand(1, POND.x - 1, POND.z + 1, -1, WATER_Y - 0.1); stand(1, POND.x + 2.4, POND.z - 1.2, 2, WATER_Y - 0.1); stand(2, MUD.x + 0.4, MUD.z, 0.6); stand(0, -18, -2.4, 1.6); stand(2, -21, -3, 0.3); stand(0, -9, -14.3, 1); stand(3, 4.4, -15, 2);

// ------------------------------------------------------------------ views
type V3 = [number, number, number];
const views: Record<string, [V3, V3, number?]> = {
  lobby: [[0, 1.4, LOBBY_SPAWN.z + 3.5], [0, 1.15, LOBBY_SPAWN.z - 4]],
  yard: [[2.5, 1.62, 11.6], [-3, 0.9, -6], 72],
  yardBarn: [[3, 1.62, 1], [-14, 1.6, -2], 72],
  low: [[1.6, 0.9, 7], [-4, 0.5, 0]],
  hay: [[-10.5, 1.3, -14.2], [8, 0.7, -14.8]],
  barn: [[-15, 1.62, -1.4], [-25, 0.9, -2.6], 72],
  barnIn: [[-25, 1.5, 0.6], [-14, 1.1, -2.2], 72],
  pond: [[7.4, 1.5, 7.8], [17, 0, 0.5]],
  fx: [[1.7, 1.05, LOBBY_SPAWN.z + 1.1], [0, 0.45, LOBBY_SPAWN.z - 1.7]],
  goat: [[-0.3, 1.05, 10.4], [-2.2, 0.75, 8.5]],
  cart: [[-5.4, 1.5, 3.2], [-7.4, 0.6, -0.6]],
  piles: [[1.3, 1.15, 8.8], [1.2, 0, 6.6]],
  spill: [[-5.6, 1.3, 1.4], [-6.6, 0.1, -0.7]],
  cloudIn: [[0.5, 1.62, LOBBY_SPAWN.z - 4.4], [3, 1.2, LOBBY_SPAWN.z - 12], 72],
  sign: [[1.1, 2.1, LOBBY_SPAWN.z + 0.6], [0, 3.1, 15.5]],
  signBack: [[0.6, 2.2, 12.4], [0, 3.1, 15.5]],
  water: [[POND.x - 3.4, 1.5, POND.z + 6.6], [POND.x + 0.2, 0, POND.z + 1]],
  pondLow: [[10, 0.8, -3.9], [17, 0, 4]],
  mud: [[15.6, 1.62, -9.4], [21.5, 0, -15.5], 72],
  coop: [[-16.6, 1.62, -13], [-24, 0.8, -18.5], 72],
  garden: [[-12.8, 1.62, 15.2], [-21, 0.9, 13], 72],
  orchard: [[11, 1.5, 15], [22, 1, 18]],
  clover: [[11, 1.5, 7.8], [8, 0, 4.8]],
  dirt: [[-3, 1.5, 13.4], [-5.2, 0, 10.8]],
  gateBack: [[0, 1.62, 9.5], [0, 2.1, 16], 72],
  top: [[0, 46, 30], [0, 0, 2], 60],
  sky: [[0, 1.6, 20], [14, 9, -10], 72],
};
const look = { yaw: 0, pitch: 0 };
function view(name: string): void {
  const [p, t, fov] = views[name] ?? views.lobby;
  camera.position.set(...p); camera.fov = fov ?? 58; camera.updateProjectionMatrix();
  const d = new THREE.Vector3(...t).sub(camera.position).normalize();
  look.yaw = Math.atan2(-d.x, -d.z); look.pitch = Math.asin(d.y);
}
view(query.get('view') ?? 'lobby');

// ------------------------------------------------------------------ effects
const wakes: { a: number; until: number }[] = [];
const fire: Record<string, () => void> = {
  gather: () => fx.gather(0, 0.35, LOBBY_SPAWN.z - 1.6, 1),
  burst: () => fx.burst(0, 0.35, LOBBY_SPAWN.z - 1.6, 1),
  ghost: () => { const o = body(3); o.position.set(0, 0, LOBBY_SPAWN.z - 1.6); o.rotation.y = 2; fx.ghost(o); },
  morph: () => { fire.gather(); setTimeout(() => { fire.ghost(); fire.burst(); }, 800); },
  cloud: () => fx.hayCloud(0, LOBBY_SPAWN.z - 5, 2),
  splash: () => fx.splash(POND.x, POND.z + 2, 1),
  wake: () => wakes.push({ a: 0, until: 8 }),
  ...Object.fromEntries((['dust', 'dirt', 'feather', 'grass', 'hay', 'mud', 'steam'] as const).map((k) => [k, () => fx.puff(0, 0.1, LOBBY_SPAWN.z - 1.6, k, 9)])),
  tracks: () => { for (let i = 0; i < 24; i++) fx.track((i % 2 - 0.5) * 0.24, LOBBY_SPAWN.z - 0.6 - i * 0.16, Math.PI); },
  clear: () => fx.clear(),
};

const panel = document.querySelector('#panel')!, info = document.querySelector<HTMLElement>('#info')!;
const button = (label: string, run: () => void): void => { const b = document.createElement('button'); b.textContent = label; b.onclick = run; panel.append(b); };
for (const n of Object.keys(views)) button(n, () => view(n));
for (const [n, f] of Object.entries(fire)) button(`fx ${n}`, f);
for (const q of ['low', 'medium', 'high'] as const) button(q, () => setQuality(q));
button('title', () => { en = !en; farm.setTitle(en ? 'BARNYARD ALIBIS' : 'LỘ ĐUÔI!'); });
let en = false;
function setQuality(q: Quality): void { quality = q; renderer.shadowMap.enabled = q !== 'low'; farm.setQuality(q); fx.setQuality(q); }

const keys = new Set<string>();
addEventListener('keydown', (e) => keys.add(e.code)); addEventListener('keyup', (e) => keys.delete(e.code));
renderer.domElement.addEventListener('pointermove', (e) => { if (e.buttons) { look.yaw += e.movementX * 0.004; look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + e.movementY * 0.004)); } });

let time = Number(query.get('t') ?? 12), frames = 0, fps = 0, mark = performance.now(), last = mark, frozen = query.has('frozen');
function step(dt: number): void {
  time += dt;
  const v = (keys.has('ShiftLeft') ? 16 : 5) * dt, k = (a: string, b: string): number => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
  camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
  camera.translateX(k('KeyD', 'KeyA') * v); camera.translateZ(k('KeyS', 'KeyW') * v); camera.position.y += k('KeyE', 'KeyQ') * v;
  for (const w of wakes) {
    w.a += dt; w.until -= dt;
    const a = w.a * 0.75, x = POND.x + Math.cos(a) * 3.2, z = POND.z + Math.sin(a) * 2.6, yaw = Math.atan2(-Math.sin(a) * 3.2, Math.cos(a) * 2.6);
    herd[8].position.set(x, WATER_Y - 0.1, z); herd[8].rotation.y = yaw;
    fx.wake(x, z, yaw, 2.2);
  }
  while (wakes.length && wakes[0].until < 0) wakes.shift();
  farm.setCart(cartPose(time * 20), dt);
  farm.setPiles([{ id: 1, kind: 'spill', x: -6.6, z: -0.7, until: 1e9 }, { id: 2, kind: 'spill', x: 0.6, z: -0.3, until: 1e9 }, { id: 3, kind: 'grain', x: 1.2, z: 6.8, until: 1e9 }], Math.floor(time * 20));
  // The game follows the viewer's body, which stands a little ahead of the camera.
  farm.follow(camera.position.x - Math.sin(look.yaw) * 8, camera.position.z - Math.cos(look.yaw) * 8);
  farm.update(dt, time); fx.update(dt, camera);
  renderer.render(scene, camera);
}
function stats(): Record<string, unknown> {
  const r = renderer.info.render;
  return { calls: r.calls, triangles: r.triangles, fps, build: Math.round(build), ms: { ...farm.timing }, ...farm.stats(), quality, missing: farm.missing().join(' ') };
}
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (frozen) return;
  step(dt);
  if (++frames >= 30) { fps = Math.round(30000 / (now - mark)); mark = now; frames = 0; info.textContent = JSON.stringify(stats(), (_, v: unknown) => (typeof v === 'number' ? Math.round(v) : v)).replace(/,"/g, '  "').replace(/[{}"]/g, ''); }
});

/** Deterministic stepping for the screenshot script. */
Object.assign(window, { bench: { herd, getMap, view, fire, setQuality, step, stats, farm, fx, camera, look, scene, renderer, freeze: (on: boolean) => { frozen = on; } } });
document.title = 'ready';
