import { describe, expect, it } from 'vitest';
import { fits, NO_SOLIDS, resolveMove } from '../../src/shared/collide.ts';
import { byStream, getMap, inWater, onBridge, STREAM_HW, streamAt, YARDS } from '../../src/shared/map.ts';
import { getNav, NAV_CLASSES, navClass } from '../../src/shared/nav.ts';
import { Rng } from '../../src/shared/math.ts';
import { ALL_SPECIES, SPEC, SPECIES_KEYS } from '../../src/shared/species.ts';

describe('navigation', () => {
  // Regression: float32 costs once made A* relax the same cells forever.
  it('always terminates and ends at the goal', () => {
    for (const yard of YARDS) for (const cls of NAV_CLASSES) {
      const map = getMap(yard), nav = getNav(map, cls), r = new Rng(9), b = map.bounds;
      let n = 0;
      while (n < 120) {
        const ax = r.range(b.x0, b.x1), az = r.range(b.z0, b.z1), bx = r.range(b.x0, b.x1), bz = r.range(b.z0, b.z1);
        if (!nav.open(ax, az) || !nav.open(bx, bz)) continue;
        n++;
        const p = nav.path(ax, az, bx, bz);
        expect(p, `${cls} ${ax},${az} → ${bx},${bz}`).not.toBeNull();
        expect(Math.hypot(p!.at(-1)!.x - bx, p!.at(-1)!.z - bz)).toBeLessThan(0.01);
      }
    }
  });
  // Regression: a thin fence between two rows of cells blocked neither of them, and one in seven ways of a chicken, cat or rabbit ended there.
  it('brings whoever follows the way to its end, without a wall in between', () => {
    const lost: string[] = []; let all = 0;
    for (const yard of YARDS) for (const sp of ALL_SPECIES) {
      const map = getMap(yard), nav = getNav(map, navClass(sp)), q = new Rng(sp + 40), b = map.bounds, r = SPEC[sp].radius, swims = !!SPEC[sp].swims; let n = 0;
      while (n < 25) {
        const p = { x: q.range(b.x0, b.x1), z: q.range(b.z0, b.z1) }, to = { x: q.range(b.x0, b.x1), z: q.range(b.z0, b.z1) }; if (!nav.open(p.x, p.z) || !nav.open(to.x, to.z) || !fits(map, p.x, p.z, r, 0, swims, false, NO_SOLIDS)) continue; n++; all++;
        const way = nav.path(p.x, p.z, to.x, to.z)!, from = `yard ${yard}, ${SPECIES_KEYS[sp]}, ${p.x.toFixed(1)},${p.z.toFixed(1)} to ${to.x.toFixed(1)},${to.z.toFixed(1)}`; let i = 0, left = 20, wet = swims && inWater(p.x, p.z, -0.15); for (const [k, c] of way.entries()) left += Math.hypot(c.x - (way[k - 1] ?? p).x, c.z - (way[k - 1] ?? p).z) * 14;
        for (; left > 0; left--) { const c = way[i], d = Math.hypot(c.x - p.x, c.z - p.z); if (d < (i < way.length - 1 ? 0.4 : 0.3)) { if (++i === way.length) break; continue; } p.x += ((c.x - p.x) / d) * 0.1; p.z += ((c.z - p.z) / d) * 0.1; resolveMove(map, p, r, wet ? -0.2 : 0, swims, false, NO_SOLIDS); wet = swims && (inWater(p.x, p.z, -0.15) || (wet && byStream(p.x) && onBridge(p.x, p.z) && streamAt(p.x, p.z).d < STREAM_HW - 0.15)); }
        if (i < way.length) lost.push(`${from}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      }
    }
    // Somebody always cuts a corner too early. They give up after a second and do something else.
    expect(lost.length, lost.join('\n')).toBeLessThan(all * 0.02);
  });
  it('lets the farmer reach every zone and every food spot', () => {
    for (const yard of YARDS) {
      const map = getMap(yard), nav = getNav(map, 'farmer'), s = map.farmerStart;
      for (const z of map.zones) expect(nav.path(s.x, s.z, z.x, z.z), z.key).not.toBeNull();
      for (const f of map.food) expect(nav.path(s.x, s.z, f.x + 0.9, f.z + 0.9), String(f.id)).not.toBeNull();
    }
  });
  it('gives every species food it can reach on every yard', () => {
    for (const yard of YARDS) for (const sp of ALL_SPECIES) {
      const map = getMap(yard), nav = getNav(map, navClass(sp));
      const ok = map.food.filter((f) => f.mask & (1 << sp) && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => nav.open(f.x + Math.sin(i * 0.785) * f.r * 0.7, f.z + Math.cos(i * 0.785) * f.r * 0.7)));
      expect(ok.length, `yard ${yard}, species ${sp}`).toBeGreaterThanOrEqual([4, 6, 8][yard]);
    }
  });
  it('only the smallest fit through the gaps', () => {
    const map = getMap(2), g = map.objects.find((o) => o.kind === 'fenceGap' && Math.abs(o.x) < 29 && Math.abs(o.z) < 22)!;
    expect(fits(map, g.x, g.z, 0.2, 0, false, false, NO_SOLIDS)).toBe(true);
    expect(fits(map, g.x, g.z, 0.23, 0, true, false, NO_SOLIDS)).toBe(false);
  });
});
