// Headless look at the herd: what are 32 NPCs doing, and does anybody get stuck?
import { Room } from '../src/shared/room.ts';
import { World } from '../src/shared/world.ts';
import { getMap } from '../src/shared/map.ts';
import { getNav } from '../src/shared/nav.ts';
import { SPECIES_KEYS } from '../src/shared/species.ts';

const ACT = ['none', 'act1', 'act2', 'startle', 'morph', 'emerge', 'hop', 'rest', 'stare', 'caught'];
for (const small of [false, true]) {
  const t0 = performance.now();
  for (const c of ['small', 'duck', 'big', 'farmer'] as const) getNav(getMap(small), c);
  const nav = performance.now() - t0;
  const w = new World(getMap(small), 42);
  w.populate(small ? 16 : 32); w.startHunt();
  const acts: Record<string, number> = {}; let growls = 0, moving = 0, n = 0, run = 0, maxStep = 0;
  const t1 = performance.now();
  const N = 20 * 180;
  const still = new Map<number, number>(); let longest = 0;
  for (let i = 0; i < N; i++) {
    const s = performance.now(); w.step(); maxStep = Math.max(maxStep, performance.now() - s);
    for (const e of w.drain()) if (e.ev.e === 'growl') growls++;
    for (const a of w.animals) {
      n++; const k = ACT[a.b.act]; acts[k] = (acts[k] ?? 0) + 1;
      if (a.b.speed > 0.1) { moving++; if (a.b.speed > 2.4) run++; still.set(a.id, 0); } else { const v = (still.get(a.id) ?? 0) + 1; still.set(a.id, v); longest = Math.max(longest, v); }
      if (!Number.isFinite(a.b.x + a.b.z + a.b.yaw)) throw new Error('NaN');
    }
  }
  const ms = (performance.now() - t1) / N;
  console.log(small ? 'small' : 'full', `nav ${nav.toFixed(0)}ms`, `step ${ms.toFixed(3)}ms (max ${maxStep.toFixed(1)})`, `moving ${(100 * moving / n).toFixed(0)}% run ${(100 * run / n).toFixed(0)}%`, `growls/min ${(growls / 3).toFixed(1)}`, `longest still ${(longest / 20).toFixed(0)}s`,
    Object.entries(acts).map(([k, v]) => `${k} ${(100 * v / n).toFixed(1)}%`).join(' '));
  console.log('  count', SPECIES_KEYS.map((k, i) => `${k}:${w.animals.filter((a) => a.b.sp === i).length}`).join(' '));
}
// A whole practice round with nobody at the keyboard.
for (const role of ['hider', 'farmer'] as const) {
  const r = new Room('TEST', 7, role);
  const log: string[] = [];
  const link = { send: (m: { t: string; phase?: string }) => { if (m.t === 'phase') log.push(m.phase!); if (m.t === 'result') log.push(JSON.stringify(m).slice(0, 260)); if (m.t === 'err') log.push('ERR'); }, snap: () => {} };
  const p = r.join('Thử', link as never);
  if (typeof p === 'string') throw new Error(p);
  r.handle(p, { t: 'start' }); r.handle(p, { t: 'loaded' });
  for (let i = 0; i < 20 * 170 && r.phase !== 'results'; i++) r.tick();
  console.log(role, log.filter((l, i) => l !== log[i - 1]).join(' → '));
}
