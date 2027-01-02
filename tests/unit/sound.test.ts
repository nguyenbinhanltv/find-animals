// The year, by ear: no season may be louder than the yard has always been where a stomach growls, and nothing is made that nobody needs yet.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAmbience, FIRES, SCORE } from '../../src/client/audio/ambience.ts';
import { BANK, OF_SEASON, render } from '../../src/client/audio/bank.ts';
import type { SoundName } from '../../src/client/audio/bank.ts';
import { Svf } from '../../src/client/audio/dsp.ts';
import { Loader, Shuffle } from '../../src/client/audio/loader.ts';
import { DROWNED_CUES, DROWNS, edge, heard, RANGE, through } from '../../src/client/audio/ranges.ts';
import { FULL } from '../../src/shared/map.ts';
import { RAIN_EARS, SEASONS } from '../../src/shared/season.ts';

/** Mean power between two frequencies, per ear: 24 dB an octave on either side. */
const power = (ch: Float32Array[], lo: number, hi: number): number => ch.reduce((sum, x) => {
  const a = new Svf(lo, 0.54), b = new Svf(lo, 1.31), c = new Svf(hi, 0.54), d = new Svf(hi, 1.31); let e = 0;
  for (let i = 0; i < x.length; i++) { const y = d.lp(c.lp(b.hp(a.hp(x[i])))); e += y * y; }
  return sum + e / x.length / ch.length;
}, 0);
const db = (p: number): number => 10 * Math.log10(p + 1e-15);
/** Where a growl lives: all of it, and the three octaves that do the work. */
const GROWL = [[90, 1300], [90, 180], [180, 355], [355, 710]] as const;
const tapes = new Map<string, Float32Array[]>(), tape = (n: SoundName, take = 0): Float32Array[] => { const k = `${n}${take}`; if (!tapes.has(k)) tapes.set(k, render(n, take)); return tapes.get(k)!; };
/** What the yard sounded like before there were seasons, at its loudest. */
const before = (lo: number, hi: number): number => 1.18 ** 2 * (power(tape('wind'), lo, hi) + power(tape('insects'), lo, hi));
/** Everything that runs all the time, each at its loudest, right beside the fire if there is one. */
const bed = (s: keyof typeof SCORE, k: number, lo: number, hi: number): number => SCORE[s].loops.reduce((sum, l) => sum + ((l.level ?? 1) * (1 + 0.4 * SCORE[s].sway) * (l.shower ? k : 1 + ((l.wet ?? 1) - 1) * k)) ** 2 * power(tape(l.name), lo, hi), 0);

describe('the sound of a season', () => {
  it.each(SEASONS)('%s leaves a growl as audible as it was', (s) => {
    for (const k of s === 'spring' ? [0, 0.5, 1] : [0]) for (const [lo, hi] of GROWL) {
      const over = db(bed(s, k, lo, hi)) - db(before(lo, hi));
      // A shower may say a little more in the top octave, where there is least of the growl: the whole of it still has to stay below.
      expect(over, `${s}, rain ${k}, ${lo}-${hi} Hz: ${over.toFixed(1)} dB`).toBeLessThanOrEqual(1);
    }
    for (let v = 0; v < BANK.growl.takes; v++) expect(db(power(tape('growl', v), 90, 1300)) - db(bed(s, 1, 90, 1300))).toBeGreaterThan(14);
  });
  it('what happens now and then is no louder there than the cow was', () => {
    const cow = Math.max(...[0, 1].map((v) => power(tape('cow', v), 90, 1300)));
    for (const s of SEASONS) for (const e of SCORE[s].events) for (let v = 0; v < BANK[e.name].takes; v++) expect(e.level[1] ** 2 * power(tape(e.name, v), 90, 1300), `${e.name} ${v}`).toBeLessThanOrEqual(cow * 1.02);
  });
  it('loops have no seam, no silence and no clipping', () => {
    for (const s of SEASONS) for (const l of SCORE[s].loops) for (const x of tape(l.name)) {
      let top = 0, step = 0; for (let i = 1; i < x.length; i++) { top = Math.max(top, Math.abs(x[i])); step = Math.max(step, Math.abs(x[i] - x[i - 1])); }
      expect(top).toBeLessThan(0.91); expect(top).toBeGreaterThan(0.005); expect(Math.abs(x[0] - x[x.length - 1]), l.name).toBeLessThanOrEqual(step);
    }
  });
});

describe('what is meant for the whole yard', () => {
  it('gets from one corner to the other, for ears and for arrows', () => { for (const s of ['bell', 'ring', 'saucerIn'] as const) expect(RANGE[s].gone, s).toBeGreaterThan(Math.hypot(FULL.x1 - FULL.x0, FULL.z1 - FULL.z0)); });
});

describe('through the rain', () => {
  it('whoever reads it is told no more than whoever hears it', () => {
    // What each of the written noises sounds like.
    const as: Record<string, string> = { morph: 'hybrid', growl: 'growl', steps: 'boots', hooves: 'hoof', flap: 'flap' }; expect([...DROWNED_CUES].sort()).toEqual(Object.keys(as).sort()); for (const s of Object.values(as)) expect([...DROWNS]).toContain(s);
  });
  it('what gives somebody away gets as far as the server says, and is as loud as ever close by', () => {
    for (const n of DROWNS) {
      const dry = RANGE[n], wet = through(n, 1);
      expect(wet.gone).toBeCloseTo(dry.gone * RAIN_EARS, 6); expect(through(n, 0)).toBe(dry); expect(edge(wet, wet.gone)).toBe(0);
      for (let d = 0; d <= dry.carry * RAIN_EARS; d += 0.25) expect(heard(wet, d)).toBe(heard(dry, d));
    }
    for (const n of ['hybrid', 'growl', 'boots'] as const) expect(DROWNS.has(n)).toBe(true);
    for (const n of ['bell', 'shutter', 'thunder', 'goose', 'speaker', 'countdown'] as const) expect(through(n, 1)).toBe(RANGE[n]);
  });
});

describe('the year has no business in the first second', () => {
  const inside = (l: Loader): { name: SoundName; take: number }[] => (l as unknown as { queue: { name: SoundName; take: number }[] }).queue;
  it('is made when it is time, behind what is heard at once, and thrown away afterwards', () => {
    const l = new Loader(), all = Object.values(OF_SEASON).flat(), n = inside(l).length; expect(inside(l).some((j) => all.includes(j.name))).toBe(false);
    l.fetch(OF_SEASON.spring); l.fetch(OF_SEASON.spring);
    const at = inside(l).flatMap((j, i) => (OF_SEASON.spring.includes(j.name) ? [i] : [])), darkroom = inside(l).findIndex((j) => j.name === 'darkroom'), change = inside(l).findIndex((j) => j.name === 'hybrid');
    expect(at).toHaveLength(OF_SEASON.spring.reduce((s, k) => s + BANK[k].takes, 0)); expect(at[0]).toBe(darkroom + 1); expect(at.at(-1)!).toBeLessThan(change);
    l.drop(OF_SEASON.spring); expect(inside(l)).toHaveLength(n);
  });
  it('every score only asks for what somebody makes', () => {
    for (const s of SEASONS) for (const q of [...SCORE[s].loops, ...SCORE[s].events]) { const of = SEASONS.filter((k) => OF_SEASON[k].includes(q.name)); if (of.length) expect(of, q.name).toEqual([s]); }
  });
});

/** Five ticks a second on a clock that somebody else winds. */
class Desk {
  currentTime = 0; readonly started: { t: number; buf: string; loop: boolean }[] = []; readonly orders: { t: number; id: number; to: number }[] = []; private n = 0;
  private param(id: number): object { return { value: 0, setTargetAtTime: (to: number, t: number) => { this.orders.push({ t, id, to }); }, setValueAtTime: () => 0, linearRampToValueAtTime: () => 0 }; }
  private node(more: object = {}): object { const o = { connect: (x: unknown) => x, disconnect: () => 0, ...more }; return o; }
  createGain(): object { const id = this.n++; return this.node({ id, gain: this.param(id) }); }
  createStereoPanner(): object { return this.node({ pan: this.param(-1) }); }
  createBufferSource(): object { const s = { buffer: null as { name: string } | null, loop: false, playbackRate: { value: 1 }, start: (): void => { this.started.push({ t: this.currentTime, buf: s.buffer!.name, loop: s.loop }); }, stop: () => 0 }; return Object.assign(s, this.node()); }
}
describe('the yard by the clock', () => {
  let seed = 1; beforeEach(() => { seed = 1; vi.spyOn(Math, 'random').mockImplementation(() => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }); }); afterEach(() => { vi.restoreAllMocks(); });
  const open = (): { d: Desk; yard: ReturnType<typeof createAmbience>['yard'] } => { const d = new Desk(), bank = { get: (name: string) => ({ name, duration: 2 }) }; return { d, yard: createAmbience(d as never, {} as never, bank as never, new Shuffle()).yard }; };
  const run = (d: Desk, yard: { tick(e: { x: number; z: number; yaw: number }): void }, secs: number): void => { for (const end = d.currentTime + secs; d.currentTime < end; d.currentTime += 0.2) yard.tick({ x: FIRES[0].x + 4, z: FIRES[0].z, yaw: 0 }); };
  it('now and then all the cicadas stop at once for two or three seconds, and not even a bird dares', () => {
    const { d, yard } = open(); yard.season('summer'); yard.fade(1, 0.5); run(d, yard, 600);
    // Nothing in summer is ever turned down to nothing except the one gain that all the singers share.
    const choir = d.orders.filter((o) => o.id === d.orders.find((q) => q.t > 0 && q.to === 0)?.id), cuts = choir.filter((o) => o.to === 0); expect(cuts.length).toBeGreaterThan(5); expect(cuts.length).toBeLessThan(18);
    for (const c of cuts) { const again = choir.find((o) => o.t > c.t); if (!again) continue; expect(again.t - c.t).toBeGreaterThan(1.9); expect(again.t - c.t).toBeLessThan(3.3); expect(d.started.filter((s) => s.t > c.t && s.t < again.t)).toEqual([]); }
  });
  it('each season brings its own, and the last one packs up', () => {
    const { d, yard } = open(), heard = (from: number): Set<string> => new Set(d.started.filter((s) => s.t >= from).map((s) => s.buf)); yard.fade(1, 0.5);
    for (const s of SEASONS) { const from = d.currentTime; yard.season(s); run(d, yard, 240); const was = heard(from); for (const q of [...SCORE[s].loops, ...SCORE[s].events]) expect(was, `${s}: ${q.name}`).toContain(q.name); for (const o of SEASONS) if (o !== s) for (const n of OF_SEASON[o]) expect(was).not.toContain(n); }
  });
  it('a season that goes leaves no rain behind for its return, and no silence either', () => {
    const { d, yard } = open(); yard.fade(1, 0.5); yard.season('spring'); yard.rain(1); run(d, yard, 10); yard.season('summer'); yard.rain(0); run(d, yard, 5); yard.season('spring'); const from = d.currentTime; run(d, yard, 120);
    expect(d.started.filter((s) => s.t > from && s.buf === 'bird').length).toBeGreaterThan(4);
  });
  it('wild geese come when they are called and never by themselves', () => {
    const { d, yard } = open(); yard.fade(1, 0.5); yard.season('autumn'); run(d, yard, 240); const n = (): number => d.started.filter((s) => s.buf === 'geese').length; expect(n()).toBe(0); yard.once('geese'); expect(n()).toBe(1);
    yard.fade(0, 0.1); yard.once('geese'); expect(n()).toBe(1);
  });
  it('birds and cows stay in while it pours', () => {
    const { d, yard } = open(); yard.fade(1, 0.5); yard.season('spring'); run(d, yard, 20); yard.rain(1); const from = d.currentTime; run(d, yard, 120);
    const was = d.started.filter((s) => s.t > from).map((s) => s.buf); expect(was).not.toContain('bird'); expect(was).not.toContain('cow'); expect(was.filter((n) => n === 'eaves').length).toBeGreaterThan(60); expect(was).toContain('frogs');
  });
});
