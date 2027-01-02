// Bench for the set and the effects. WASD/QE fly, drag to look, Shift = fast. `?bare` hides the panel for screenshots, `?yard=0|1|2` picks the farm, `?season=winter` the time of the year.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { EYE } from '../src/shared/constants.ts';
import { CHICKEN, DUCK, FARMER, GOAT, PIG, SPEC, SPECIES_KEYS, type Species } from '../src/shared/species.ts';
import { BRIDGES, getMap, LOBBY_SPAWN, MUD, POND, type Yard } from '../src/shared/map.ts';
import { Props } from '../src/shared/props.ts';
import type { Quality } from '../src/client/contracts.ts';
import { FarmView, LOOK, WATER_Y } from '../src/client/scene/farm.ts';
import { SEASONS, type Season } from '../src/shared/season.ts';
import { Fx } from '../src/client/scene/fx.ts';
import { LeafPiles } from '../src/client/scene/leaves.ts';
import { SeasonProps } from '../src/client/scene/season-props.ts';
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
const [kit, kit2, kit3, kit4, cart, ...beasts] = await Promise.all(['kit', 'kit2', 'kit3', 'kit4', 'cart', ...SPECIES_KEYS].map((n) => glb(`/models/${n}.glb`)));

const t0 = performance.now();
const farm = new FarmView(scene, { kit, kit2, kit3, kit4, cart }, quality);
let props: Props;
const yard = (y: Yard): number => { const t = performance.now(), map = getMap(y); props = new Props(map); farm.setMap(map); return performance.now() - t; };
yard(Number(query.get('yard') ?? 2) as Yard);
farm.setTitle(query.get('title') ?? 'LỘ ĐUÔI!');
let season = (query.get('season') ?? 'summer') as Season;
const finery = new SeasonProps(scene, (s) => new GLTFLoader().loadAsync(`/models/${s}.glb`).catch(() => null)), heaps = new LeafPiles(scene), dress = (): void => { finery.set(season, props.map.yard); heaps.set(season === 'autumn' ? getMap(props.map.yard, true).leaves : []); };
const setSeason = (s: Season): void => { season = s; farm.setSeason(s); dress(); };
setSeason(season);
const build = performance.now() - t0;
const fx = new Fx(scene, quality);

// A few bodies to judge heads against the background and to feed the effects.
const herd: THREE.Object3D[] = [];
function body(sp: Species): THREE.Object3D {
  const src = beasts[sp];
  if (src) { const c = cloneRig(src); c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = paintMaterial({ scale: 2.4, brush: 0.7 }); }); return c; }
  const r = SPEC[sp].radius, g = new THREE.CapsuleGeometry(r * 0.8, r * 1.4, 6, 14).rotateX(Math.PI / 2).translate(0, r * 1.5, 0), c = new THREE.Color('#d8c8ad');
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  return new THREE.Mesh(g, paintMaterial({ scale: 2.4 }));
}
const stand = (sp: Species, x: number, z: number, yaw: number, y = 0): THREE.Object3D => {
  const o = body(sp); o.position.set(x, y, z); o.rotation.y = yaw;
  o.traverse((c) => { c.castShadow = c.receiveShadow = true; });
  scene.add(o); herd.push(o); return o;
};
stand(CHICKEN, LOBBY_SPAWN.x, LOBBY_SPAWN.z, LOBBY_SPAWN.yaw);
stand(GOAT, -2.2, 8.5, 2.2); stand(PIG, 2.6, 5.8, -1.2); stand(CHICKEN, 0.8, 3.2, 1); stand(CHICKEN, -3.9, 5.5, 2.4); stand(DUCK, 4.6, 7.4, 0.5); stand(PIG, -6.2, 1.8, 0.4); stand(GOAT, 4.8, -4.2, 2);
const swimmer = stand(DUCK, POND.x - 1, POND.z + 1, -1, WATER_Y - 0.1); stand(DUCK, POND.x + 2.4, POND.z - 1.2, 2, WATER_Y - 0.1); stand(PIG, MUD.x + 0.4, MUD.z, 0.6);
// One of everybody in the market and in the meadow, to see how tall the world is.
for (const [i] of SPECIES_KEYS.entries()) { stand(i as Species, -38.6 + (i % 3) * 0.9, -2 + i * 1.5, i); stand(i as Species, 35 + (i % 4) * 1.6, 2 + i * 0.9, i * 2); }

// ------------------------------------------------------------------ views
type V3 = [number, number, number];
/** On the deck of the watchtower. */
const HIGH = EYE + FARMER.deck;
const views: Record<string, [V3, V3, number?]> = {
  lobby: [[0, 1.4, LOBBY_SPAWN.z + 3.5], [0, 1.15, LOBBY_SPAWN.z - 4]],
  yard: [[2.5, 1.62, 11.6], [-3, 0.9, -6], 72],
  yardBarn: [[3, 1.62, 1], [-14, 1.6, -2], 72],
  low: [[1.6, 0.9, 7], [-4, 0.5, 0]],
  hay: [[-12, 1.3, -15], [8, 0.7, -14.8]],
  barn: [[-15, 1.62, -1.4], [-25, 0.9, -2.6], 72],
  barnIn: [[-25, 1.5, 0.6], [-14, 1.1, -2.2], 72],
  pond: [[9.4, 1.5, 9], [21, 0, 1]],
  pondEast: [[31.6, 1.62, 6], [18, 0, 2], 72],
  water: [[POND.x - 4.4, 1.5, POND.z + 8.4], [POND.x + 0.2, 0, POND.z + 1]],
  mouth: [[16, 1.9, -4.6], [23.6, -0.4, -6.4], 66],
  bridgeN: [[18.4, 1.62, -13.6], [BRIDGES[0].x, 0, BRIDGES[0].z], 72],
  bridgeNon: [[19.4, 1.62, -10.7], [34, 0.6, -13], 72],
  bridgeS: [[13.2, 1.62, 18.6], [BRIDGES[1].x, 0, BRIDGES[1].z], 72],
  bridgeSon: [[17.9, 1.62, 14.8], [16.6, 0, 26], 72],
  stream: [[21, 1.5, -24], [23.6, 0, -34], 66],
  exitS: [[20, 1.62, 29], [16.4, 0.3, 39], 72],
  mud: [[26.6, 1.62, -11.4], [33, 0, -14], 72],
  coop: [[-18.6, 1.62, -12.4], [-26, 0.8, -19], 72],
  garden: [[-12.8, 1.62, 12.4], [-24, 0.9, 14], 72],
  beds: [[-26, 1.62, 11.6], [-31, 0, 17], 72],
  orchard: [[22.6, 1.62, 14.4], [33, 1, 22], 72],
  lane: [[-31, 1.62, 11], [-34, 1, 2], 72],
  market: [[-37, 1.62, 15], [-43, 0.9, 4], 72],
  marketS: [[-38, 1.62, -6.6], [-42.6, 1, 6], 72],
  machines: [[-36.8, 1.62, -18], [-43, 0.3, -26], 72],
  track: [[-22, 1.62, -25], [0, 0.7, -24.6], 72],
  corn: [[9.6, 1.62, 20.4], [-2, 1, 30], 72],
  cornFar: [[12, 1.62, 4], [-1, 1, 27]],
  cornN: [[37, 1.62, -25], [31, 1, -32], 72],
  mill: [[36, 1.62, 5], [42.6, 3.4, -2.4], 72],
  pasture: [[37, 1.62, -12.6], [42, 0.4, -24], 72],
  tower: [[12, HIGH, 12.2], [-10, 0, -8], 72], towerW: [[12, HIGH, 12.2], [-40, 1, 14], 72], towerE: [[12, HIGH, 12.2], [40, 1, 2], 72], towerS: [[12, HIGH, 12.2], [14, 0, 44], 72],
  town: [[12, HIGH, 12.2], [15, 3, 83], 40], townW: [[9.4, 1.3, 35], [12, 4, 83], 50], balloon: [[-2, 1.2, 4], [82, 26, 60], 60],
  towerUp: [[14.6, 1.62, 5.6], [12, 2.4, 12.2], 72],
  house: [[-50.6, 1.62, -0.6], [-55.6, 2.9, -11], 72], porch: [[-51.2, 1.5, -8.9], [-58, 1.1, -10.4], 72], gateV: [[-42, 1.62, -8.4], [-54, 1.6, -9.6], 72], backyard: [[-49.8, 1.62, 21.6], [-58, 1, 15], 72], backyardS: [[-52, 1.62, 33], [-55, 1, 22], 72],
  oak: [[-43.6, 1.62, 20.4], [-49.6, 3.4, 14.2], 76], ducks: [[-50.4, 1.4, 7.2], [-57, 0, 1.4], 72], grove: [[-56.8, 1.62, -39.6], [-50, 1.4, -48], 72], groveIn: [[-48.6, 1.62, -25], [-58, 1.2, -36], 72],
  silo: [[-22.4, 1.62, -38.4], [-32, 2, -45], 72], wheat: [[-9.9, 1.62, -38.6], [-9.9, 0.4, -50], 72], wheatLow: [[-22, 1.1, -47.1], [5, 1, -47], 72], bridgeX: [[19.6, 1.62, -38.2], [26, 0, -41.4], 72], sunfield: [[32, 1.62, -42.6], [46, 1, -46], 72],
  lavender: [[47, 1.62, -24.4], [56, 0.3, -33], 72], lavenderS: [[56, 1.62, -12.4], [51, 0.3, -24], 72], honey: [[48.4, 1.62, 3], [56, 0.8, -7], 72], maples: [[47.4, 1.62, 9], [54, 1.8, 22], 72], mapleS: [[56.4, 1.62, 36.6], [49, 2, 20], 72],
  nw: [[-61.4, 1.62, -53.4], [0, 0, 0], 72], ne: [[57.4, 1.62, -53.4], [0, 0, 0], 72], sw: [[-61.4, 1.62, 37.4], [0, 0, 0], 72], se: [[57.4, 1.62, 37.4], [0, 0, 0], 72],
  outN: [[0, 1.62, -52], [0, 3, -80], 72], outE: [[56, 1.62, 0], [80, 3, 2], 72], outS: [[0, 1.62, 37.6], [0, 3, 60], 72], outW: [[-60.8, 1.62, 11.6], [-90, 3, 2], 72],
  fx: [[1.7, 1.05, LOBBY_SPAWN.z + 1.1], [0, 0.45, LOBBY_SPAWN.z - 1.7]],
  cart: [[-5.4, 1.5, 3.2], [-7.4, 0.6, -0.6]],
  spill: [[-5.6, 1.3, 1.4], [-6.6, 0.1, -0.7]],
  sign: [[1.1, 2.1, LOBBY_SPAWN.z + 0.6], [0, 3.1, 15.5]],
  clover: [[11, 1.5, 7.8], [8, 0, 4.8]],
  hurdle: [[-10, 1.62, 9], [-26, 1, 15], 72],
  gateBack: [[0, 1.62, 9.5], [0, 2.1, 16], 72],
  top: [[-2, 112, 30], [-2, 0, -7], 60], topNW: [[-44, 46, -18], [-44, 0, -36], 60], topNE: [[34, 46, -18], [34, 0, -36], 60], far: [[-2, 46, 78], [-2, 0, -20], 60],
  topW: [[-30, 42, 14], [-30, 0, -2], 60], topE: [[30, 42, 14], [30, 0, -2], 60], topS: [[0, 36, 44], [0, 0, 24], 60],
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
/** What a hider sees of an invented list, and who is in the corn. */
let marks = query.has('marks'), walkers = query.has('rustle');
const MARKS = [{ x: -6.3, z: -7.2, r: 0.9 }, { x: 2.8, z: -7.4, r: 0.9 }, { x: 31, z: -13.5, r: 2.7 }, { x: 9, z: 6.4, r: 3.2 }, { x: 3.4, z: -3, r: 1.6 }, { x: -4, z: 9.4, r: 1.6 }];
const button = (label: string, run: () => void): void => { const b = document.createElement('button'); b.textContent = label; b.onclick = run; panel.append(b); };
for (const n of Object.keys(views)) button(n, () => view(n));
for (const [n, f] of Object.entries(fire)) button(`fx ${n}`, f);
for (const q of ['low', 'medium', 'high'] as const) button(q, () => setQuality(q));
for (const y of [0, 1, 2] as const) button(`yard ${y}`, () => { yard(y); dress(); });
for (const s of SEASONS) button(s, () => setSeason(s));
button('marks', () => (marks = !marks)); button('rustle', () => (walkers = !walkers));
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
    swimmer.position.set(x, WATER_Y - 0.1, z); swimmer.rotation.y = yaw;
    fx.wake(x, z, yaw, 2.2);
  }
  while (wakes.length && wakes[0].until < 0) wakes.shift();
  const tick = time * 20;
  farm.setCarts(props.map.routes.map((_, i) => props.cart(i, tick, 0)), dt);
  farm.setProps(props, tick, false, 0);
  farm.setMarks(marks ? MARKS : []);
  // Two in the field by the gate, one up north; one of them only sits there.
  farm.rustle(walkers ? [{ x: -1 + Math.sin(time * 0.5) * 4, z: 26.5, speed: 2 }, { x: 31, z: -31 + Math.sin(time * 0.6) * 3, speed: 3.6 }, { x: 3, z: 33, speed: 0 }] : []);
  farm.setPiles([{ id: 1, kind: 'spill', x: -6.6, z: -0.7, until: 1e9 }, { id: 2, kind: 'spill', x: 0.6, z: -0.3, until: 1e9 }, { id: 3, kind: 'grain', x: 1.2, z: 6.8, until: 1e9 }], Math.floor(time * 20));
  // The game follows the viewer's body, which stands a little ahead of the camera.
  farm.follow(camera.position.x - Math.sin(look.yaw) * 8, camera.position.z - Math.cos(look.yaw) * 8);
  farm.update(dt, time); fx.update(dt, camera); finery.update(dt, time, 0); heaps.update(dt, time, camera, []);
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
Object.assign(window, { bench: { herd, yard, setSeason, props: () => props, view, fire, setQuality, step, stats, farm, fx, camera, look, scene, renderer, freeze: (on: boolean) => { frozen = on; } } });
document.title = 'ready';
