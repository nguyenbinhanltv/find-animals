// Two languages, one farm: what is missing in one of them is missing on somebody's screen.
import { describe, expect, it } from 'vitest';
import { DICT, type Key } from '../../src/client/ui/i18n.ts';
import { CUE, PICK, SEASON } from '../../src/client/ui/icons.ts';
import { rainWord } from '../../src/client/ui/season.ts';
import { WET } from '../../src/shared/happenings.ts';
import { PICKS, SEASONS } from '../../src/shared/season.ts';
import { ALL_SPECIES } from '../../src/shared/species.ts';

/** English has plurals, so {sps} there is {sp} here. */
const { vi, en } = DICT, keys = Object.keys(vi) as Key[], gaps = (s: string): string => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1].replace(/^sps$/i, 'sp').toLowerCase()))].sort().join();

describe('words', () => {
  it('has the same lines in both languages, with the same gaps to fill in', () => {
    expect(Object.keys(en).sort()).toEqual([...keys].sort());
    for (const k of keys) { expect(vi[k].trim(), k).not.toBe(''); expect(en[k].trim(), k).not.toBe(''); expect(gaps(en[k]), k).toBe(gaps(vi[k])); }
  });

  it('has a name, a line for each side, a page and a picture for every season', () => {
    for (const s of SEASONS) { for (const k of [`season.${s}`, `leaf.${s}`, `brief.${s}`, `dark.${s}`, `seasonx.${s}`] as const) expect(keys, k).toContain(k); expect(SEASON[s]).toMatch(/^<svg/); }
    for (const s of PICKS) { expect(keys).toContain(`pick.${s}`); expect(PICK[s]).toMatch(/^<svg/); }
    expect(CUE.thunder).toMatch(/^<svg/); expect(CUE.geese).toMatch(/^<svg/);
  });

  it('tells an animal about its own kind in the rain, and the Farmer always the same', () => {
    for (const sp of ALL_SPECIES) { expect(rainWord('hider', sp)).toBe(WET & (1 << sp) ? 'rain.stay' : 'rain.run'); expect(rainWord('farmer', sp)).toBe('rain.f'); expect(rainWord('spectator', sp)).toBe('rain.ghost'); }
  });
  it('sends nobody running while it only thunders, and nobody who is dry already', () => {
    for (const sp of ALL_SPECIES) { const loves = !!(WET & (1 << sp)); expect(rainWord('hider', sp, false)).toBe(loves ? 'rain.stay' : 'rain.wait'); for (const pours of [true, false]) expect(rainWord('hider', sp, pours, true)).toBe(loves ? 'rain.stay' : 'rain.dry'); }
    for (const k of ['rain.wait', 'rain.dry', 'cue.geese'] as const) expect(keys, k).toContain(k);
  });
});
