// A parade of all ten species in everything they do, without the game around them: contact sheets to look at,
// and numbers for what a picture hides. One file, two halves: the first runs in the page, the second in Node.
//   node --import tsx tests/e2e/zoo.ts [acts|front|coats|far|mouth|strip|photo|feet|cost|all] [species,...]
import * as THREE from 'three';
import { DT, EMERGE_TICKS, MORPH_TICKS, STARTLE_TICKS, TICK_RATE } from '../../src/shared/constants.ts';
import { FLOAT_Y } from '../../src/shared/body.ts';
import { WORK } from '../../src/shared/chores.ts';
import { getMap, type SpotKind } from '../../src/shared/map.ts';
import { Rng } from '../../src/shared/math.ts';
import { Act, ALL_SPECIES, bit, BUFFALO, BURROW_IN, BURROW_OUT, BURROW_TICKS, CAT, DOG, GOAT, HOP_TICKS, PIG, RABBIT, SPEC, SPECIES_KEYS, type Species } from '../../src/shared/species.ts';
import { AnimalKits, AnimalSet, AnimalView, type Stage } from '../../src/client/animals.ts';
import { loadAssets } from '../../src/client/assets.ts';
import { Fx } from '../../src/client/scene/fx.ts';
import { paintMaterial } from '../../src/client/scene/paint.ts';
import { LOOK, SUN_DIR } from '../../src/client/scene/sky.ts';
import { WATER_Y } from '../../src/client/scene/water.ts';
import type { RenderAnimal } from '../../src/client/timeline.ts';

/** One picture: an animal that has been at it for `t` ticks. `at`: near a place of that kind. */
interface Cell { sp: Species; label: string; coat?: number; act?: number; t?: number; speed?: number; swim?: boolean; mouth?: number; mud?: boolean; call?: number; y?: number; at?: SpotKind; view?: 'side' | 'front' | 'back' | 'far'; away?: number; /** Rebuilt from a record, or caught inside a print. */ still?: 'record' | 'print' }

async function bench(): Promise<object> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  renderer.toneMapping = LOOK.toneMapping; renderer.toneMappingExposure = LOOK.exposure; renderer.shadowMap.enabled = true; renderer.setClearColor('#dcc79c'); document.body.append(renderer.domElement);
  scene.add(new THREE.HemisphereLight('#c3d3ec', '#ecd2ac', 1.65));
  const sun = new THREE.DirectionalLight('#ffe5b8', 3.4); sun.position.copy(SUN_DIR).multiplyScalar(30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.035; sun.shadow.bias = -0.0006;
  for (const k of ['left', 'bottom'] as const) sun.shadow.camera[k] = -4; for (const k of ['right', 'top'] as const) sun.shadow.camera[k] = 4; scene.add(sun, sun.target);
  const slab = (w: number, color: string, y: number, opacity = 1): THREE.Mesh => { const g = new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity })); m.position.y = y; m.receiveShadow = opacity === 1; scene.add(m); return m; };
  const ground = slab(300, '#b7ae6c', 0), water = slab(300, '#6fb0a6', WATER_Y, 0.72);
  const assets = await loadAssets(() => {}), kits = new AnimalKits(assets), set = new AnimalSet(kits, scene), fx = new Fx(scene, 'high'), heard: string[] = [];
  const stage: Stage = { fx, ear: new THREE.Vector3(0, 1, 0), cue: () => {}, audio: { play: (n: string) => { heard.push(n); } } as unknown as Stage['audio'] };
  let ids = 1000;
  const animal = (c: Cell): RenderAnimal => { const p = (c.at && getMap(2).spots.find((s) => s.kind === c.at)) || { x: 0, z: 0 }; return { id: ids++, sp: c.sp, coat: c.coat ?? 0, size: 1, x: p.x, y: c.swim ? FLOAT_Y : c.y ?? 0, z: p.z, yaw: 0, speed: 0, act: Act.None, actT: 0, actF: 0, call: 0, hush: 0, mud: !!c.mud, swim: !!c.swim, mouth: c.mouth ?? 0 }; };
  const aim = (c: Cell, a: RenderAnimal, aspect: number): void => {
    const s = SPEC[c.sp], top = s.hit[2][1] + s.hit[2][2], h = top * 0.5, d = c.away ?? (c.view === 'far' ? 9 : 0.5 + Math.max(top, s.radius * 2.4) * 2.7), w = c.view === 'front' ? -0.55 : c.view === 'back' ? -2.5 : c.view === 'far' ? -1.05 : -Math.PI / 2, up = c.view === 'far' ? 1.62 : h + d * 0.2;
    cam.fov = c.view === 'far' ? 44 : 30; cam.aspect = aspect; cam.position.set(a.x + Math.sin(w) * d, up, a.z + Math.cos(w) * d); cam.lookAt(a.x, Math.max(0.1, h * 0.85), a.z); cam.updateProjectionMatrix(); stage.ear.set(a.x, 1, a.z + 1); sun.position.set(a.x, 0, a.z).addScaledVector(SUN_DIR, 30); sun.target.position.set(a.x, 0, a.z); ground.position.x = water.position.x = a.x; ground.position.z = water.position.z = a.z;
  };
  const props = (['nest', 'burrow'] as const).map((n) => { const o = assets.kit3!.scene.getObjectByName(n)!.clone(); o.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = paintMaterial(); }); scene.add(o); return o; });
  /** As in body.ts: from a step away into the middle of the mound, and out on the side of the hole. */
  const hole = (a: RenderAnimal, t: number): void => { if (a.act !== Act.Burrow) return; const i = Math.min(1, t / BURROW_IN), o = (t - BURROW_OUT) / (BURROW_TICKS - BURROW_OUT); a.yaw = o < 0 ? Math.PI : 0; a.z = o < 0 ? 0.85 * (1 - i) : 0.8 * o; a.y = o < 0 ? -0.7 * i * i : -0.7 * (1 - o); };
  /** Lives through the whole act, so that what is seen is what the game would show at that moment. */
  const live = (c: Cell, a: RenderAnimal, each?: (a: RenderAnimal) => void): void => {
    const T = c.t ?? 24, call = c.call ?? 0; ground.position.y = c.swim ? -0.9 : 0; water.visible = !!c.swim; props[0].visible = c.at === 'nest'; props[1].visible = c.act === Act.Burrow; for (const o of props) o.position.set(a.x, 0, a.act === Act.Burrow || c.act === Act.Burrow ? 0 : a.z);
    for (let i = 0; i < 30; i++) { if (i === 12) { a.act = c.act ?? 0; a.speed = c.speed ?? 0; } hole(a, 0); set.update([a], 1 / 60, stage, cam, null); if (i < 11) continue; a.actF = a.actT = 0; if (i > 11) break; }
    for (let k = 1, n = Math.max(1, Math.round(T * 3)); k <= n; k++) { a.actF = (T * k) / n; a.actT = Math.floor(a.actF); hole(a, a.actF); a.call = call ? Math.max(0, SPEC[a.sp].callTicks - Math.floor(call * k / n)) : 0; set.update([a], DT / 3, stage, cam, null); fx.update(DT / 3, cam); each?.(a); }
  };
  const sheet = (cells: Cell[], cols: number, w = 300, h = 220): { image: string; heard: Record<string, string[]> } => {
    const rows = Math.ceil(cells.length / cols), out = document.createElement('canvas'), g = out.getContext('2d')!, log: Record<string, string[]> = {}; renderer.setSize(w, h, false); out.width = cols * w; out.height = rows * h; g.font = '600 13px system-ui';
    cells.forEach((c, i) => { heard.length = 0; fx.clear(); const a = animal(c), x = (i % cols) * w, y = Math.floor(i / cols) * h; aim(c, a, w / h); let v: AnimalView | undefined; if (c.still === 'record') { set.update([], DT, stage, cam, null); a.act = c.act ?? 0; a.speed = c.speed ?? 0; v = new AnimalView(kits, a.id, a.sp, a.coat, 1); v.freeze({ ...a, actT: c.t ?? 0 }); scene.add(v.root); set.shade([{ ...a, actT: c.t ?? 0 }]); } else live(c, a); if (c.still === 'print') { set.views.get(a.id)!.snapFrame(cam.position.x, cam.position.z); set.update([a], 0, stage, cam, null); } renderer.render(scene, cam); v?.dispose(); g.drawImage(renderer.domElement, x, y); g.fillStyle = '#2b211b'; g.fillText(c.label, x + 8, y + 17); g.strokeStyle = '#8a7350'; g.strokeRect(x + 0.5, y + 0.5, w, h); log[c.label] = [...heard]; });
    set.clear(); return { image: out.toDataURL('image/png'), heard: log };
  };

  /** Lowest point of the skin over the act, and how fast a planted foot slides while the body moves on. */
  const feet = (cells: Cell[]): object[] => cells.map((c) => {
    const a = animal(c), v = new THREE.Vector3(); let low = 9, high = -9, slip = 0, n = 0; aim(c, a, 1.4); const was: THREE.Vector3[] = []; let soles: number[] = [];
    live(c, a, (s) => {
      const view = set.views.get(s.id)!, mesh = view.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh; view.root.updateMatrixWorld(true); let y = 9;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i += 2) y = Math.min(y, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y);
      if (s.actF > Math.min(6, (c.t ?? 24) / 2)) { low = Math.min(low, y); high = Math.max(high, y); }
      // One point under every foot: the lowest one that belongs to the last bone of the leg.
      if (!soles.length) {
        const { position: p, skinIndex: k, skinWeight: w } = mesh.geometry.attributes, best = new Map<number, number>(), last = mesh.skeleton.bones.map((b) => /^(foot|shin|leg)/.test(b.name) && !b.children.some((q) => /^(foot|shin)/.test(q.name)));
        for (let i = 0; i < p.count; i++) { const b = k.getX(i); if (last[b] && w.getX(i) > 0.5 && p.getY(i) < (best.has(b) ? p.getY(best.get(b)!) : 9)) best.set(b, i); }
        soles = [...best.values()];
      }
      soles.forEach((i, k) => { const q = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), p = was[k]; if (p && s.actF > 12 && Math.max(p.y, q.y) < 0.006) { slip += Math.abs((q.z - p.z) / (DT / 3) + s.speed); n++; } was[k] = q; });
    });
    set.clear(); return { what: `${SPECIES_KEYS[c.sp]} ${c.label}`, low: +low.toFixed(3), high: +high.toFixed(3), slip: n ? +(slip / n).toFixed(2) : 0, speed: c.speed ?? 0 };
  });

  /** A yard full of animals going about their business, seen by somebody who turns on the spot. Milliseconds per frame. */
  const cost = (n: number, frames: number, kinds: readonly Species[]): object => {
    const rng = new Rng(5), herd = Array.from({ length: n }, (_, i): RenderAnimal => ({ ...animal({ sp: kinds[i % kinds.length], label: '' }), x: rng.range(-30, 30), z: rng.range(-24, 24), yaw: rng.range(-3, 3), coat: i % 4 }));
    renderer.setSize(1280, 720, false); cam.fov = 62; cam.aspect = 16 / 9; cam.updateProjectionMatrix(); cam.position.set(0, 1.62, 0); stage.ear.set(0, 1.6, 0); ground.position.set(0, 0, 0); water.visible = false;
    const acts = [0, 0, 0, Act.Act1, Act.Act2, Act.Rest], up: number[] = [], all: number[] = [];
    for (let f = 0; f < frames; f++) {
      for (const a of herd) {
        if (a.actT === 0 && f % 40 === 0) { a.act = acts[rng.int(acts.length)]; a.actF = 0; a.speed = a.act ? 0 : rng.chance(0.3) ? SPEC[a.sp].run : rng.chance(0.6) ? SPEC[a.sp].walk : 0; }
        a.actF += 1 / 3; const d = a.act === Act.Act1 ? SPEC[a.sp].act1.dur : a.act === Act.Act2 ? SPEC[a.sp].act2.dur : 80; if (a.actF >= d) { a.act = 0; a.actF = 0; } a.actT = Math.floor(a.actF);
        a.x += Math.sin(a.yaw) * a.speed / 60; a.z += Math.cos(a.yaw) * a.speed / 60; if (Math.abs(a.x) > 32 || Math.abs(a.z) > 26) a.yaw = Math.atan2(-a.x, -a.z);
      }
      cam.rotation.set(0, f * 0.012, 0); const t0 = performance.now(); set.update(herd, 1 / 60, stage, cam, null); const t1 = performance.now(); fx.update(1 / 60, cam); renderer.render(scene, cam); if (f > 60) { up.push(t1 - t0); all.push(performance.now() - t0); }
    }
    set.clear(); const mid = (l: number[], q = 0.5): number => +l.sort((p, r) => p - r)[Math.floor(l.length * q)].toFixed(2), mean = (l: number[]): number => +(l.reduce((p, r) => p + r, 0) / l.length).toFixed(2); return { n, update: mean(up), updateP95: mid(up, 0.95), frame: mean(all), frameP95: mid(all, 0.95), calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  };
  return { sheet, feet, cost };
}

/** Everything one species can be seen doing. */
function parade(sp: Species, view: Cell['view'] = 'side'): Cell[] {
  const s = SPEC[sp], does = (k: keyof typeof WORK): boolean => !!(WORK[k]!.who & bit(sp)), c = (label: string, o: Partial<Cell> = {}): Cell => ({ sp, label, view, ...o });
  return [
    c('idle'), c('walk', { speed: s.walk, t: 21 }), c('run', { speed: s.run, t: 23 }),
    c('act1 early', { act: Act.Act1, t: 10 }), c('act1 peak', { act: Act.Act1, t: s.act1.peak }), c('act2 early', { act: Act.Act2, t: 10 }), c('act2 peak', { act: Act.Act2, t: s.act2.peak }),
    c('call', { t: s.callTicks * 0.45, call: s.callTicks * 0.45 }), c('startle', { act: Act.Startle, t: STARTLE_TICKS }), c('rest', { act: Act.Rest, t: 40 }), c('stare', { act: Act.Stare, t: 20 }), c('caught', { act: Act.Caught, t: 15 + 1.45 * TICK_RATE }),
    c('heave', { act: Act.Heave, t: 30, at: does('wagon') ? 'wagon' : does('post') ? 'post' : 'bell' }),
    ...(does('nest') ? [c('sit', { act: Act.Sit, t: 40, at: 'nest' })] : []), ...(does('dig') ? [c('gnaw dig', { act: Act.Gnaw, t: 33, at: 'dig' })] : []), ...(does('bed') ? [c('gnaw bed', { act: Act.Gnaw, t: 33, at: 'bed' })] : []),
    ...(does('rope') ? [c('gnaw rope', { act: Act.Gnaw, t: 33, at: 'rope' })] : []), ...(does('porch') ? [c('gnaw porch', { act: Act.Gnaw, t: 33, at: 'porch' })] : []), ...(does('stick') ? [c('gnaw stick', { act: Act.Gnaw, t: 16, at: 'stick' })] : []),
    ...(does('high') || does('herd') ? [c('guard', { act: Act.Guard, t: 44 })] : []),
    ...(s.swims ? [c('swim', { swim: true, speed: s.swim }), c('swim rest', { swim: true, act: Act.Rest, t: 40 }), c('swim act1', { swim: true, act: Act.Act1, t: s.act1.peak }), c('swim act2', { swim: true, act: Act.Act2, t: s.act2.peak }), c('dive', { swim: true, act: Act.Dive, t: 30 })] : []),
    ...(s.climbs ? [c('hop', { act: Act.Hop, t: HOP_TICKS * 0.6, y: 0.5 })] : []), ...(sp === PIG || sp === BUFFALO ? [c('muddy', { mud: true })] : []),
    c('morph', { act: Act.Morph, t: MORPH_TICKS * 0.9 }), c('emerge', { act: Act.Emerge, t: EMERGE_TICKS * 0.4 }),
  ];
}

if (typeof document !== 'undefined') Object.assign(window, { zoo: await bench() });
// The lines below never reach the page.
// --- node
if (typeof document === 'undefined') {
  const { writeFileSync } = await import('node:fs'), { createServer } = await import('vite'), { launch, OUT, sleep } = await import('./lib.ts');
  const [what = 'all', who] = process.argv.slice(2), list = who ? who.split(',').map(Number) as Species[] : ALL_SPECIES, on = (k: string): boolean => what === k || what === 'all', PORT = 5303;
  const vite = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, watch: null, hmr: false }, plugins: [{
    name: 'zoo', configureServer: (s) => { s.middlewares.use('/zoo.html', (_q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><base href="/"><link rel="icon" href="data:,"><script type="module" src="/tests/e2e/zoo.ts"></script>'); }); },
    transform: { order: 'pre', handler: (code, id) => (id.includes('/e2e/zoo.ts') ? code.split('// --- node')[0] : undefined) },
  }] });
  await vite.listen(); const b = await launch(), page = await b.newPage(); let bad = 0; page.on('pageerror', (e) => { bad++; console.log('!', e.stack ?? e.message); }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('!', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${PORT}/zoo.html`); await page.waitForFunction(() => !!(window as any).zoo, null, { timeout: 40_000 });
  const sheet = async (name: string, cells: Cell[], cols: number, w?: number, h?: number): Promise<void> => { const r = await page.evaluate(([c, n, x, y]) => (window as any).zoo.sheet(c, n, x, y), [cells, cols, w, h] as const) as { image: string; heard: Record<string, string[]> }; writeFileSync(`${OUT}/zoo-${name}.png`, Buffer.from(r.image.split(',')[1], 'base64')); console.log(name, Object.entries(r.heard).filter(([, l]) => l.length).map(([k, l]) => `${k}: ${l.join(' ')}`).join(' | ')); };
  const key = (sp: Species): string => SPECIES_KEYS[sp];
  for (const sp of list) if (on('acts')) await sheet(`${sp}-${key(sp)}`, parade(sp), 6);
  if (on('front')) for (const sp of list) await sheet(`front-${key(sp)}`, parade(sp, 'front'), 6);
  if (on('coats')) await sheet('coats', list.flatMap((sp) => [0, 1, 2, 3].map((coat): Cell => ({ sp, coat, label: `${key(sp)} ${coat}`, view: 'front' }))), 8, 220, 180);
  if (on('far')) await sheet('far', list.flatMap((sp) => [0, 1, 2, 3].flatMap((coat): Cell[] => [{ sp, coat, label: `${key(sp)} ${coat}`, view: 'far' }, { sp, coat, label: 'eats', view: 'far', act: SPEC[sp].eat, t: 12 }])), 8, 220, 150);
  if (on('mouth')) await sheet('mouth', ([DOG, CAT] as const).flatMap((sp) => [1, 2].flatMap((mouth) => (['side', 'front', 'far'] as const).map((view): Cell => ({ sp, mouth, label: `${key(sp)} ${mouth} ${view}`, view })).concat([{ sp, mouth, label: 'run', speed: SPEC[sp].run, t: 21 }, { sp, mouth, label: 'rest', act: Act.Rest, t: 40 }, { sp, mouth, label: 'call', t: 8, call: 8 }]))), 6);
  if (on('strip')) {
    const film = (sp: Species, act: number, name: string, ts: number[], o: Partial<Cell> = {}): Cell[] => ts.map((t) => ({ sp, act, t, label: `${name} ${t}`, ...o }));
    await sheet('strip', [...(['side', 'front'] as const).flatMap((view) => film(RABBIT, Act.Burrow, 'burrow', [1, 3, 5, BURROW_IN - 1, BURROW_IN + 1, BURROW_OUT + 2, BURROW_OUT + 5, BURROW_TICKS - 1], { view, away: 3.4 })), ...film(DOG, Act.Gnaw, 'dig', [2, 4, 7, 20, 22, 24, 26, 28], { at: 'dig' }), ...film(PIG, Act.Heave, 'heave', [2, 4, 7, 20, 23, 26, 29, 32], { at: 'post' }), ...film(GOAT, Act.Gnaw, 'rope', [2, 4, 7, 20, 22, 24, 26, 28], { at: 'rope' }), ...film(1, Act.Dive, 'dive', [2, 5, 8, 20, 24, 28, 32, 36], { swim: true }), ...film(CAT, Act.Guard, 'guard', [2, 10, 20, 30, 40, 60, 70, 80])], 8, 220, 170);
  }
  if (on('photo')) await sheet('photo', [
    ...list.map((sp): Cell => ({ sp, label: `${key(sp)} caught`, act: Act.Caught, t: 10, still: 'print', view: 'front', away: 0.5 + SPEC[sp].radius * 11 })),
    ...([{ sp: DOG, mouth: 1, speed: SPEC[DOG].run }, { sp: DOG, mouth: 2 }, { sp: CAT, mouth: 1 }, { sp: CAT, mouth: 2, act: Act.Rest, t: 30 }, { sp: BUFFALO, mud: true, speed: SPEC[BUFFALO].walk }, { sp: PIG, mud: true, act: Act.Act2, t: SPEC[PIG].act2.peak }, { sp: 1, act: Act.Dive, t: 30, swim: true }, { sp: 0, act: Act.Sit, t: 30, at: 'nest' }, { sp: DOG, act: Act.Gnaw, t: 30, at: 'dig' }, { sp: RABBIT, act: Act.Burrow, t: 20, y: -0.7 }] as const).map((c): Cell => ({ ...c, label: `${key(c.sp)} record`, still: 'record', view: 'front' })),
  ], 5);
  if (on('feet')) console.table(await page.evaluate((c) => (window as any).zoo.feet(c), list.flatMap((sp) => parade(sp).filter((c) => !c.swim && !/caught|morph|hop|emerge/.test(c.label)))));
  if (on('cost')) for (const kinds of who ? [list] : [[0, 1, 2, 3], ALL_SPECIES]) console.log(kinds.length, 'species', await page.evaluate(([k]) => (window as any).zoo.cost(100, 660, k), [kinds] as const));
  await Promise.race([b.close(), sleep(3000)]); process.exit(bad ? 1 : 0);
}
