import { describe, expect, it } from 'vitest';
import { fits } from '../../src/shared/collide.ts';
import { getMap } from '../../src/shared/map.ts';
import { getNav } from '../../src/shared/nav.ts';
import { Rng } from '../../src/shared/math.ts';

describe('navigation', () => {
  // Regression: float32 costs once made A* relax the same cells forever.
  it('always terminates and ends at the goal', () => {
    for (const small of [false, true]) for (const cls of ['small', 'duck', 'big', 'farmer'] as const) {
      const map = getMap(small), nav = getNav(map, cls), r = new Rng(9), b = map.bounds;
      let n = 0;
      while (n < 250) {
        const ax = r.range(b.x0, b.x1), az = r.range(b.z0, b.z1), bx = r.range(b.x0, b.x1), bz = r.range(b.z0, b.z1);
        if (!nav.open(ax, az) || !nav.open(bx, bz)) continue;
        n++;
        const p = nav.path(ax, az, bx, bz);
        expect(p, `${cls} ${ax},${az} → ${bx},${bz}`).not.toBeNull();
        expect(Math.hypot(p!.at(-1)!.x - bx, p!.at(-1)!.z - bz)).toBeLessThan(0.01);
      }
    }
  });
  it('lets the farmer reach every zone and every food spot', () => {
    for (const small of [false, true]) {
      const map = getMap(small), nav = getNav(map, 'farmer'), s = map.farmerStart;
      for (const z of map.zones) expect(nav.path(s.x, s.z, z.x, z.z), z.key).not.toBeNull();
      for (const f of map.food) expect(nav.path(s.x, s.z, f.x + 0.9, f.z + 0.9), String(f.id)).not.toBeNull();
    }
  });
  it('gives every species food it can reach on both yards', () => {
    for (const small of [false, true]) for (let sp = 0; sp < 4; sp++) {
      const map = getMap(small), nav = getNav(map, sp === 0 ? 'small' : sp === 1 ? 'duck' : 'big');
      const ok = map.food.filter((f) => f.mask & (1 << sp) && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => nav.open(f.x + Math.sin(i * 0.785) * f.r * 0.7, f.z + Math.cos(i * 0.785) * f.r * 0.7)));
      expect(ok.length).toBeGreaterThanOrEqual(small ? 4 : 8);
    }
  });
  it('only chickens fit through the gaps', () => {
    const map = getMap(false), g = map.objects.find((o) => o.kind === 'fenceGap' && Math.abs(o.x) < 29 && Math.abs(o.z) < 22)!;
    expect(fits(map, g.x, g.z, 0.2, 0, false, false, null)).toBe(true);
    expect(fits(map, g.x, g.z, 0.23, 0, true, false, null)).toBe(false);
  });
});
