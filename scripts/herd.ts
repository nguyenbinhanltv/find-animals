// Headless look at the herd: what are the real animals doing, and does anybody get stuck?
import { sizeRule } from '../src/shared/constants.ts';
import { getMap, YARDS } from '../src/shared/map.ts';
import { getNav, NAV_CLASSES } from '../src/shared/nav.ts';
import { Act, SPECIES_KEYS } from '../src/shared/species.ts';
import { World } from '../src/shared/world.ts';

const ACT = Object.fromEntries(Object.entries(Act).map(([k, v]) => [v, k.toLowerCase()]));
for (const yard of YARDS) {
  const t0 = performance.now();
  for (const c of NAV_CLASSES) getNav(getMap(yard), c);
  const nav = performance.now() - t0, w = new World(getMap(yard), 42), N = 20 * 120;
  w.populate(sizeRule([2, 5, 8][yard]).npcs); for (let i = 0; i < 4; i++) w.addActor('h' + i, 'H', 'hider', true); w.deal(3); w.startHunt(20 * 200); for (let i = 0; i < 4; i++) w.remove('h' + i);
  const acts: Record<string, number> = {}, traces: Record<string, number> = {}, still = new Map<number, number>();
  let growls = 0, moving = 0, n = 0, run = 0, maxStep = 0, longest = 0;
  const t1 = performance.now();
  for (let i = 0; i < N; i++) {
    const s = performance.now(); w.step(); maxStep = Math.max(maxStep, performance.now() - s);
    for (const e of w.drain()) if (e.ev.e === 'growl') growls++; else if (e.ev.e === 'trace') traces[e.ev.k] = (traces[e.ev.k] ?? 0) + 1;
    for (const a of w.animals) {
      n++; const k = ACT[a.b.act]; acts[k] = (acts[k] ?? 0) + 1;
      if (a.b.speed > 0.1) { moving++; if (a.b.speed > 2.4) run++; still.set(a.id, 0); } else { const v = (still.get(a.id) ?? 0) + 1; still.set(a.id, v); longest = Math.max(longest, v); }
      if (!Number.isFinite(a.b.x + a.b.z + a.b.yaw)) throw new Error('NaN');
    }
  }
  console.log(`yard ${yard}: nav ${nav.toFixed(0)} ms, step ${((performance.now() - t1) / N).toFixed(3)} ms (max ${maxStep.toFixed(1)}), moving ${(100 * moving / n).toFixed(0)}%, running ${(100 * run / n).toFixed(0)}%, growls/min ${(growls / 2).toFixed(1)}, longest still ${(longest / 20).toFixed(0)} s`);
  console.log('  ', Object.entries(acts).map(([k, v]) => `${k} ${(100 * v / n).toFixed(1)}%`).join(' '));
  console.log('  ', SPECIES_KEYS.map((k, i) => `${k}:${w.animals.filter((a) => a.b.sp === i).length}`).join(' '), '| traces', JSON.stringify(traces));
}
