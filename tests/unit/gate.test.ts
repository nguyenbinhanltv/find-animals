// Sending less must not show less.
import { describe, expect, it } from 'vitest';
import { Timeline } from '../../src/client/timeline.ts';
import { NEAR_RANGE, QUIET_EVERY } from '../../src/shared/constants.ts';
import { Gate } from '../../src/shared/gate.ts';
import { getMap } from '../../src/shared/map.ts';
import { decodeSnapshot, encodeSnapshot, type Snapshot } from '../../src/shared/protocol.ts';
import { Act } from '../../src/shared/species.ts';
import { World } from '../../src/shared/world.ts';

const yard = (n: number): World => { const w = new World(getMap(1), 5); w.populate(n); for (let i = 0; i < 400; i++) { w.step(); w.drain(); } return w; };
const pack = (w: World, animals: Snapshot['animals']): Snapshot => decodeSnapshot(encodeSnapshot({ ...w.snapshotFor('', true), animals }).slice());

describe('who gets told what', () => {
  it('says much less, and the screen shows the same yard', () => {
    const w = yard(60), ear = { x: 0, z: 0 }, gate = new Gate(), full = new Timeline(), lean = new Timeline(); let sent = 0, all = 0, worst = 0, worstFar = 0, turned = 0;
    for (let i = 0, now = 1000; i < 600; i++, now += 50) {
      w.step(); w.drain(); const herd = w.herd(), some = gate.pick(herd, w.tick, ear); sent += some.length; all += herd.length; full.push(pack(w, herd), now); lean.push(pack(w, some), now);
      for (const q of [now, now + 17, now + 33]) {
        full.advance(q); lean.advance(q); if (i < 20) continue; const a = full.animals([]), b = new Map(lean.animals([]).map((x) => [x.id, x])); expect(b.size).toBe(a.length);
        // Whoever is in a burrow is not to be seen, and comes up twenty metres from where it went down.
        for (const x of a) { const y = b.get(x.id)!; if (x.act === Act.Burrow || y.act === Act.Burrow) continue; const e = Math.hypot(x.x - y.x, x.z - y.z); if (Math.hypot(x.x, x.z) < NEAR_RANGE - 1) worst = Math.max(worst, e); else worstFar = Math.max(worstFar, e); expect(y.sp).toBe(x.sp); if (x.act !== y.act) turned++; }
      }
    }
    expect(sent / all).toBeLessThan(0.62); expect(worst).toBeLessThan(0.1); expect(worstFar).toBeLessThan(0.25); expect(turned / (580 * 3 * 60)).toBeLessThan(0.02);
  });
  it('a lost message is made up for after a clear, and everybody is mentioned often enough to stay', () => {
    const w = yard(40), gate = new Gate(), last = new Map<number, number>(); expect(gate.pick(w.herd(), w.tick, null)).toHaveLength(40); gate.clear(); expect(gate.pick(w.herd(), w.tick, null)).toHaveLength(40);
    for (let i = 0; i < 100; i++) { w.step(); w.drain(); for (const a of gate.pick(w.herd(), w.tick, null)) last.set(a.id, w.tick); for (const a of w.animals) expect(w.tick - (last.get(a.id) ?? w.tick - 1)).toBeLessThanOrEqual(QUIET_EVERY); }
  });
  it('starts from nothing in the next round, although the numbers of the animals come back', () => {
    const gate = new Gate(), w = yard(20), far = { x: 500, z: 500 }; for (let i = 0; i < 30; i++) { w.step(); w.drain(); gate.pick(w.herd(), w.tick, far); }
    const next = new World(getMap(1), 6); next.populate(20); const herd = next.herd().map((a, i) => ({ ...a, id: w.herd()[i].id })); expect(gate.pick(herd, next.tick + 1, far)).toHaveLength(20);
  });
  it('treats an owned animal like any other', () => {
    // The choice is a function of the public record alone: hand it the same records under other circumstances and it answers the same.
    const w = yard(30), a = new Gate(), b = new Gate(); for (let i = 0; i < 60; i++) { w.step(); w.drain(); const herd = w.herd(); expect(a.pick(herd, w.tick, { x: 3, z: 3 }).map((q) => q.id)).toEqual(b.pick(structuredClone(herd), w.tick, { x: 3, z: 3 }).map((q) => q.id)); }
  });
});
