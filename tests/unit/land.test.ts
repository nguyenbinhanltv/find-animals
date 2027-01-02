// The country beyond the fence is only to look at. It must not lie about who is in the yard, and nothing in it may stand on something else.
import { describe, expect, it } from 'vitest';
import { beyond, HAUL, neighbours, onRoad, roadside, type Far } from '../../src/client/scene/land.ts';
import { dist } from '../../src/shared/math.ts';
import { shore } from '../../src/shared/soil.ts';

const all = neighbours(), of = (...p: Far[]) => all.filter((o) => p.includes(o.part));

describe('the land next door', () => {
  it('keeps its cattle so far off that nobody takes them for somebody in the yard', () => {
    const stock = of('farCow', 'farSheep'); expect(of('farCow').length).toBeGreaterThan(8); expect(of('farSheep').length).toBeGreaterThan(8);
    for (const o of stock) expect(beyond(o.x, o.z), `${o.part} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeGreaterThanOrEqual(26);
  });
  it('has a town with one steeple, and hay, and walls', () => {
    expect(of('church')).toHaveLength(1); expect(of('townHouse1', 'townHouse2').length).toBeGreaterThanOrEqual(7); expect(of('roundBale').length).toBeGreaterThan(12); expect(of('stoneWall').length).toBeGreaterThan(20);
  });
  it('stays on its own side of the fence, off the roads and out of the water', () => {
    for (const o of all.filter((q) => q.part !== 'bridge')) { expect(beyond(o.x, o.z), o.part).toBeGreaterThan(3); expect(roadside(o.x, o.z), `${o.part} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeGreaterThan(0.5); expect(shore(o.x, o.z), o.part).toBeGreaterThan(0.5); }
  });
  it('does not put a house where another one stands', () => {
    const houses = of('farmhouse', 'barn', 'silo', 'church', 'townHouse1', 'townHouse2');
    for (const a of houses) for (const b of houses) if (a !== b) expect(dist(a.x, a.z, b.x, b.z), `${a.part} ${a.x.toFixed(0)},${a.z.toFixed(0)} and ${b.part} ${b.x.toFixed(0)},${b.z.toFixed(0)}`).toBeGreaterThan(a.part === 'silo' || b.part === 'silo' ? 6.5 : 9.5);
  });
  it('is the same every time', () => { expect(all.length).toBeGreaterThan(300); expect(neighbours()).toBe(all); });
  it('lets the hay cart follow the road from one end to the other', () => {
    let [x, z] = onRoad(HAUL, 0); expect(beyond(x, z)).toBeGreaterThan(90);
    for (let d = 1; d < 400; d++) { const [u, v] = onRoad(HAUL, d); expect(dist(x, z, u, v)).toBeLessThan(1.01); x = u; z = v; }
    expect(beyond(x, z)).toBeGreaterThan(50);
  });
});
