// What a day on the farm throws at everybody. The same few numbers go to everyone, and every screen works out the rest.
// Most real animals know what to do about it. Some never do, so that one mistake stays a hint.
import { HUNGER_GROWL, T } from './constants.ts';
import { FLOAT_Y } from './body.ts';
import { cartPoint, inWater, type FarmMap } from './map.ts';
import { clamp, dist, lerp, smooth, yawTo, type Rng } from './math.ts';
import { getNav } from './nav.ts';
import { Act, ALL_SPECIES, bit, BUFFALO, CAT, CHICKEN, DUCK, GOOSE, PIG, RABBIT, SHEEP, SPEC } from './species.ts';
import type { World } from './world.ts';

export type HapKind = 'three' | 'roll' | 'dark' | 'ufo' | 'fox' | 'radio' | 'gust' | 'sprinkler' | 'burnt' | 'heap' | 'snow';
/** `snow` stands in for the sprinklers in winter: nobody waters a frozen yard. */
export const HAPS: readonly HapKind[] = ['three', 'roll', 'dark', 'ufo', 'fox', 'radio', 'gust', 'sprinkler', 'burnt', 'heap'];
/** Whoever does not hear these loses by it. None of them comes together with the first drops. */
export const EARS: readonly HapKind[] = ['three', 'roll', 'radio'];
/** So far apart are the first drops and anything that is meant for the ears. */
export const HUSH = T(4);
/** Seconds from the start of the hunt to the first drops, and from one shower to the next: two in most rounds. With one a minute the herd spent so long under a roof that the hiders hardly got through their lists. */
export const SHOWER_FIRST = [16, 40] as const, SHOWER_GAP = [100, 115] as const;
/** Autumn: seconds until wild geese pass for the first time, and from one flight to the next. */
export const GEESE_FIRST = [14, 40] as const, GEESE_GAP = [42, 85] as const;
/** For people who have never been here: what these ask for is written all over them. */
export const EASY_HAPS: readonly HapKind[] = ['burnt', 'heap', 'sprinkler', 'ufo', 'gust'];

export interface Hap {
  k: HapKind;
  /** First and last tick. */
  t: number; until: number;
  /** Where; for most of them that is everywhere. */
  x: number; z: number;
  /** roll: the species that is called. gust: where the wind goes to. ufo: whom it has got, 0 = nobody. */
  v: number;
  /** fox: corners of its way. sprinkler: the three of them. ufo: where it drops things. */
  path: number[];
}

// ------------------------------------------------------------------ three o'clock
export const STROKES = [T(0.5), T(1.7), T(2.9)] as const, EXPOSE = [T(4.4), T(5.9)] as const;
// ------------------------------------------------------------------ flying saucer
export const UFO_OVER = T(4), UFO_LIFT = T(6.2), UFO_CARRY = T(10.5), UFO_DROP = T(11.5), UFO_REACH = 3.4, UFO_Y = 5.2;
const HELD_Y = 2.9;
/** Position, height, and how far the beam is open. */
export function ufoPose(h: Hap, tick: number): { x: number; y: number; z: number; beam: number } {
  const t = tick - h.t, [dx, dz] = h.path, end = h.until - h.t;
  if (t < UFO_OVER) { const k = 1 - smooth(clamp(t / (UFO_OVER - T(0.8)), 0, 1)); return { x: h.x - 70 * k, y: UFO_Y + 22 * k, z: h.z - 45 * k, beam: smooth(clamp((t - UFO_OVER + T(1)) / T(0.8), 0, 1)) }; }
  if (t < UFO_LIFT) return { x: h.x, y: UFO_Y, z: h.z, beam: 1 };
  if (t < UFO_DROP) { const k = smooth(clamp((t - UFO_LIFT) / (UFO_CARRY - UFO_LIFT), 0, 1)); return { x: lerp(h.x, dx, k), y: UFO_Y + Math.sin(k * Math.PI) * 1.2, z: lerp(h.z, dz, k), beam: 1 }; }
  const k = smooth(clamp((t - UFO_DROP) / (end - UFO_DROP), 0, 1));
  return { x: dx + 60 * k * k, y: UFO_Y + 30 * k * k, z: dz - 60 * k * k, beam: 1 - clamp((t - UFO_DROP) / T(0.5), 0, 1) };
}
// ------------------------------------------------------------------ fox
export const FOX_V = 5.4;
export function foxPose(h: Hap, tick: number): { x: number; z: number; yaw: number } | null {
  let d = ((tick - h.t) / T(1)) * FOX_V;
  const p = h.path;
  if (d < 0) return null;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const l = dist(p[i], p[i + 1], p[i + 2], p[i + 3]);
    if (d <= l) { const k = l ? d / l : 0; return { x: lerp(p[i], p[i + 2], k), z: lerp(p[i + 1], p[i + 3], k), yaw: yawTo(p[i], p[i + 1], p[i + 2], p[i + 3]) }; }
    d -= l;
  }
  return null;
}
// ------------------------------------------------------------------ country radio
/** 100 to the minute, four to the bar. The first bar is for listening. */
export const BEAT = T(0.6), BAR = BEAT * 4, BARS = 7;
/** Ticks since the last "one"; negative during the intro. */
export const onBar = (h: Hap, tick: number): number => { const t = tick - h.t - BAR; return t < 0 ? t : t % BAR; };
// ------------------------------------------------------------------ gust
/** The pinwheel knows first. */
export const GUST_FROM = T(3);
/** 0..1, how hard it blows. */
export const blow = (h: Hap, tick: number): number => clamp((tick - h.t - GUST_FROM) / T(1), 0, 1) * clamp((h.until - tick) / T(1.5), 0, 1);
// ------------------------------------------------------------------ sprinklers
export const SPRAY = 4.2;
// ------------------------------------------------------------------ power cut
/** 0 = day, 1 = pitch dark. It flickers before it goes. */
export function dimness(h: Hap, tick: number): number {
  const t = tick - h.t;
  if (t < T(0.9)) return (t >> 2) % 3 === 1 ? 0.75 : 0.1;
  return clamp((h.until - tick) / T(1.2), 0, 1);
}
/** How long everybody has to fill an empty stomach. */
export const BURNT = T(14);

export const LASTS: Record<HapKind, number> = { three: T(7), roll: T(18), dark: T(20), ufo: T(15), fox: T(16), radio: BAR * BARS, gust: T(12), sprinkler: T(13), burnt: BURNT, heap: T(20), snow: T(12) };
export const FIRST_HAP = T(25), HAP_GAP = [28, 35] as const;
/** No beginning that would not get an end. */
const LAST_CALL = T(12);
/** How long somebody may think about a prank. */
export const PRANK_TICKS = T(12);

const SMALL = bit(CHICKEN, DUCK, RABBIT, GOOSE, CAT);
export const WET = bit(DUCK, GOOSE, PIG, BUFFALO), DRY = bit(CAT, CHICKEN, SHEEP, RABBIT);

/** Says when it is time for the next one, and sees to it that it takes its course. */
export class Director {
  now: Hap | null = null;
  private kinds: readonly HapKind[] = HAPS;
  private deck: HapKind[] = [];
  private nextAt = Infinity; private end = Infinity; private last: HapKind | null = null;
  private wished: HapKind[] = [];
  private readonly blurred = new Set<number>();
  private readonly ruffled = new Map<number, number>();
  constructor(private readonly w: World, private readonly rng: Rng) {}

  begin(ticks: number, kinds: readonly HapKind[]): void {
    // Nobody waters a yard on which it rains every other minute, either.
    this.kinds = this.w.rules.frost ? kinds.map((k) => (k === 'sprinkler' ? 'snow' : k)) : this.w.rules.showers ? kinds.filter((k) => k !== 'sprinkler') : kinds; this.deck = []; this.now = null; this.wished = [];
    this.end = this.w.tick + ticks; this.nextAt = kinds.length ? this.w.tick + Math.round(FIRST_HAP * this.rng.range(0.85, 1.15)) : Infinity;
  }
  /** Could everybody hear it, if it began now? The rain does not wait, so the radio has to. */
  private clear(k: HapKind): boolean { const t = this.w.tick; return !EARS.includes(k) || !this.w.breaks(t - HUSH, t + LASTS[k] + HUSH); }
  /** The next one from the deck. Everything comes once before anything comes twice. */
  private draw(but: HapKind | null = null): HapKind {
    if (!this.deck.length) { const out = [this.last, but, ...this.wished], left = this.kinds.filter((k) => !out.includes(k)); this.deck = this.rng.shuffle(left.length ? left : [...this.kinds].filter((k) => k !== but)); }
    return this.deck.pop()!;
  }
  /** The next one that suits the weather; what does not stays on top for the next turn. So a shower changes what comes, and never when: a gap in the day would tell that somebody has wished for something. */
  private drawNow(): HapKind | null {
    const back: HapKind[] = []; let k: HapKind | null = null;
    for (let i = 0; i < 12 && !k; i++) { const q = this.draw(); if (this.clear(q)) k = q; else if (back.includes(q)) break; else back.push(q); }
    this.deck.push(...back.reverse()); return k;
  }
  /** Two cards from the top, for somebody to choose between. */
  offer(): [HapKind, HapKind] | null {
    if (this.kinds.length < 3) return null;
    // No promises for a day that is as good as over. Whoever thinks for long may miss the next turn and gets the one after.
    const t = this.w.tick + PRANK_TICKS, turn = Math.max(this.nextAt, this.now?.until ?? 0), before = this.wished.length + [...this.w.actors.values()].filter((a) => a.prank).length;
    // In spring a wish may have to let one turn pass, because of the rain. Never two: showers are farther apart than that.
    if ((turn > t ? turn : t + T(HAP_GAP[1])) + (before + (this.w.rules.showers ? 1 : 0)) * T(HAP_GAP[1]) > this.end - LAST_CALL) return null;
    const a = this.draw(); let b = this.draw(a);
    while (b === a) b = this.draw(a);
    return [a, b];
  }
  /** What was not chosen goes back to the bottom. */
  wish(k: HapKind, other: HapKind): void { this.wished.push(k); this.deck.unshift(other); }

  step(t: number): void {
    const h = this.now;
    if (h && t > h.until) this.now = null; else if (h) this.run(h, t - h.t);
    if (this.now || t < this.nextAt || this.end - t < LAST_CALL) return;
    // Not every day is fit for everything (a roll call for two ducks?). Then something else has to do.
    // And a wish waits for its turn like everything else: something out of turn would tell the Farmer that somebody has just finished a job.
    const turn = this.wished.findIndex((k) => this.clear(k)), wish = turn < 0 ? undefined : this.wished.splice(turn, 1)[0]; if (wish) this.deck = this.deck.filter((k) => k !== wish);
    if (!(wish && this.play(wish))) for (let i = 0; i < 4; i++) { const k = this.drawNow(); if (k && this.play(k)) break; }
    this.nextAt = t + T(this.rng.range(HAP_GAP[0], HAP_GAP[1]));
  }

  /** The round is over in the middle of it. Nobody is left hanging in the air. */
  stop(): void {
    const a = this.now?.k === 'ufo' && this.now.v ? this.w.byId(this.now.v) : undefined;
    this.now = null;
    if (a && a.caughtAt >= 0) a.b.y = 0; else if (a?.b.act === Act.Float) { a.b.act = Act.None; a.b.actT = 0; a.mind?.land(this.w); }
  }

  play(k: HapKind): Hap | null {
    const w = this.w, r = this.rng, map = w.map, t = w.tick, live = w.animals.filter((a) => a.caughtAt < 0);
    const h: Hap = { k, t, until: t + LASTS[k], x: 0, z: 0, v: 0, path: [] };
    switch (k) {
      case 'roll': {
        const meets = map.spots.filter((s) => s.kind === 'meet'), kinds = ALL_SPECIES.filter((s) => live.filter((a) => a.b.sp === s).length >= 3);
        if (!meets.length || !kinds.length) return null;
        // The nearest sign for most of them, and a kind that is not spread over the whole farm, so that nobody needs wings.
        const calls = kinds.map((sp) => {
          const all = live.filter((a) => a.b.sp === sp), way = (m: { x: number; z: number }): number => all.reduce((n, a) => n + dist(a.b.x, a.b.z, m.x, m.z), 0), m = meets.reduce((a, b) => (way(b) < way(a) ? b : a));
          return { sp, m, late: all.filter((a) => ((dist(a.b.x, a.b.z, m.x, m.z) - 6) * 1.33) / SPEC[sp].run > LASTS.roll / T(1) - 3).length / all.length };
        }), near = calls.filter((c) => c.late <= 0.15), c = near.length ? r.pick(near) : calls.reduce((a, b) => (b.late < a.late ? b : a));
        h.v = c.sp; h.x = c.m.x; h.z = c.m.z;
        break;
      }
      case 'ufo': {
        const a = r.pick(live.filter((o) => o.b.y < 0.2 && o.b.act !== Act.Burrow)), nav = getNav(map, 'huge');
        if (!a) return null;
        h.x = a.b.x + r.range(-1.5, 1.5); h.z = a.b.z + r.range(-1.5, 1.5); h.path = [0, 2];
        for (let i = 0; i < 60; i++) { const b = map.bounds, x = r.range(b.x0 + 3, b.x1 - 3), z = r.range(b.z0 + 3, b.z1 - 3), d = dist(x, z, h.x, h.z); if (d > 12 && d < 38 && nav.open(x, z) && !inWater(x, z, 1)) { h.path = [x, z]; break; } }
        break;
      }
      case 'fox': h.path = this.foxWay(map); if (h.path.length < 4) return null; h.until = t + Math.ceil((way(h.path) / FOX_V) * T(1)); h.x = h.path[0]; h.z = h.path[1]; break;
      case 'gust': h.v = r.range(-Math.PI, Math.PI); break;
      case 'sprinkler': {
        const s = r.shuffle(map.objects.filter((o) => o.kind === 'sprinkler' && o.x > map.bounds.x0 && o.x < map.bounds.x1 && o.z > map.bounds.z0 && o.z < map.bounds.z1)).slice(0, 3);
        if (!s.length) return null;
        h.path = s.flatMap((o) => [o.x, o.z]); h.x = s[0].x; h.z = s[0].z;
        break;
      }
      case 'burnt': for (const a of live) { a.ate = t + BURNT - Math.round(HUNGER_GROWL * (SPEC[a.b.sp].full ?? 1)); a.spot = 0; a.growl = 0; } break;
      case 'heap': {
        // Somewhere along the track where there is room for a crowd.
        const nav = getNav(map, 'big'), b = map.bounds;
        h.z = 6;
        for (let i = 0; i < 40; i++) { const p = cartPoint(r.pick(map.routes), r.range(0.1, 0.9)); if (nav.open(p.x, p.z) && p.x > b.x0 + 4 && p.x < b.x1 - 4 && p.z > b.z0 + 4 && p.z < b.z1 - 4) { h.x = p.x; h.z = p.z; break; } }
        w.heap(h.x, h.z, h.until + T(6));
        break;
      }
    }
    this.now = h; this.last = k; this.blurred.clear(); this.ruffled.clear();
    w.emit({ e: 'hap', h });
    for (const a of live) if (a.mind) a.mind.happen(w, a, h);
    return h;
  }

  /** In at one side, past as many small ones as there is time for, out at the other. */
  private foxWay(map: FarmMap): number[] {
    const r = this.rng, nav = getNav(map, 'big'), b = map.bounds, small = this.w.animals.filter((a) => a.caughtAt < 0 && SMALL & (1 << a.b.sp) && !inWater(a.b.x, a.b.z, 0.5));
    if (!small.length) return [];
    const edge = (): { x: number; z: number } => { for (let i = 0; i < 40; i++) { const side = r.chance(0.5), p = side ? { x: r.chance(0.5) ? b.x0 + 1.2 : b.x1 - 1.2, z: r.range(b.z0 + 3, b.z1 - 3) } : { x: r.range(b.x0 + 3, b.x1 - 3), z: r.chance(0.5) ? b.z0 + 1.2 : b.z1 - 1.2 }; if (nav.open(p.x, p.z)) return p; } return { x: 0, z: 0 }; };
    let at = edge(), len = 0;
    const out = [at.x, at.z], most = FOX_V * 15;
    const to = (p: { x: number; z: number }): boolean => { const w = nav.path(at.x, at.z, p.x, p.z); if (!w?.length) return false; for (const q of w) { len += dist(at.x, at.z, q.x, q.z); out.push(q.x, q.z); at = q; } return true; };
    for (let i = 0; i < 4 && len < most * 0.62; i++) {
      const near = r.shuffle([...small]).slice(0, 8).sort((p, q) => dist(p.b.x, p.b.z, at.x, at.z) - dist(q.b.x, q.b.z, at.x, at.z)).find((a) => dist(a.b.x, a.b.z, at.x, at.z) > 7);
      if (near) to({ x: near.b.x + r.range(-1, 1), z: near.b.z + r.range(-1, 1) });
    }
    const exits = [edge(), edge(), edge(), edge()].sort((p, q) => dist(p.x, p.z, at.x, at.z) - dist(q.x, q.z, at.x, at.z));
    for (const e of exits) if (dist(e.x, e.z, at.x, at.z) > 8 && to(e)) break;
    return out.map((v) => Math.round(v * 100) / 100);
  }

  private run(h: Hap, t: number): void {
    const w = this.w;
    switch (h.k) {
      case 'three':
        if (t >= EXPOSE[0] && t <= EXPOSE[1]) for (const a of w.animals) if (a.caughtAt < 0 && restless(a.b) && !underway(a.b, t - STROKES[2])) this.blurred.add(a.id);
        if (t === EXPOSE[1]) w.emit({ e: 'upshot', k: 'three', ids: [...this.blurred], n: this.blurred.size, of: 0 });
        break;
      case 'roll':
        if (w.tick === h.until) { const all = w.animals.filter((a) => a.caughtAt < 0 && a.b.sp === h.v), late = all.filter((a) => dist(a.b.x, a.b.z, h.x, h.z) > 6).length; w.emit({ e: 'upshot', k: 'roll', ids: [], n: late, of: all.length }); }
        break;
      case 'ufo': {
        if (t === UFO_OVER) {
          let got = 0, bd = UFO_REACH;
          for (const a of w.animals) { const d = dist(a.b.x, a.b.z, h.x, h.z); if (a.caughtAt < 0 && d < bd && a.b.act !== Act.Burrow && a.b.act !== Act.Hop && a.b.act !== Act.Morph) { bd = d; got = a.id; } }
          h.v = got; w.emit({ e: 'upshot', k: 'ufo', ids: got ? [got] : [], n: got ? 1 : 0, of: 0 });
        }
        const a = h.v ? w.byId(h.v) : undefined;
        if (!a || t < UFO_OVER || t > UFO_DROP) break;
        if (a.caughtAt >= 0) { a.b.y = 0; h.v = 0; break; }
        const b = a.b, p = ufoPose(h, w.tick), k = smooth(clamp((t - UFO_OVER) / (UFO_LIFT - UFO_OVER), 0, 1));
        if (b.act !== Act.Float) { b.act = Act.Float; b.actT = 0; b.work = b.workT = b.pulled = b.then = b.lock = b.idle = 0; b.hx = b.x; b.hz = b.z; b.hy = b.y; b.swim = false; }
        b.speed = b.vx = b.vz = b.vy = 0; b.yaw += 0.06;
        b.x = lerp(b.hx, p.x, Math.min(1, k * 2)); b.z = lerp(b.hz, p.z, Math.min(1, k * 2)); b.y = Math.max(FLOAT_Y, lerp(b.hy, HELD_Y, k));
        if (t === UFO_DROP) { b.act = Act.None; b.actT = 0; a.mind?.land(w); }
        break;
      }
      case 'fox': {
        const f = foxPose(h, w.tick);
        if (!f) break;
        if (t % 5 === 0) w.stir('fox', f.x, f.z, 13);
        for (const a of w.animals) {
          // It only wants to see them run. Whoever does not gets its feathers ruffled.
          if (a.caughtAt >= 0 || !(SMALL & (1 << a.b.sp)) || a.b.y > 0.3 || a.b.act === Act.Burrow || a.b.swim || dist(a.b.x, a.b.z, f.x, f.z) > 0.8 || w.tick - (this.ruffled.get(a.id) ?? -99) < T(3)) continue;
          this.ruffled.set(a.id, w.tick); w.emit({ e: 'upshot', k: 'fox', ids: [a.id], n: 1, of: 0 }, a.b.x, a.b.z, 40);
          if (a.b.act !== Act.Morph && a.b.act !== Act.Hop) { a.b.act = Act.Startle; a.b.actT = 0; a.b.idle = 0; a.b.work = a.b.workT = a.b.pulled = 0; }
        }
        break;
      }
      default: break;
    }
  }
}
/** Would it be a blur on a long exposure? */
const restless = (b: { speed: number; act: number }): boolean => b.speed > 0.3 || (b.act !== Act.None && b.act !== Act.Rest && b.act !== Act.Stare);
/** Begun before the third stroke, and nobody can stop chewing halfway: whoever let go in time has done as told. */
const underway = (b: { speed: number; act: number; actT: number }, since: number): boolean => b.speed <= 0.3 && (b.act === Act.Act1 || b.act === Act.Act2) && b.actT >= since;
function way(p: readonly number[]): number { let l = 0; for (let i = 0; i + 3 < p.length; i += 2) l += dist(p[i], p[i + 1], p[i + 2], p[i + 3]); return l; }
