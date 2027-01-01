// Jobs about the farm. Anybody of the right species can do the work, and real animals do it too;
// only the list in a hider's pocket says which of it counts.
import { PULL_TICKS, T } from './constants.ts';
import type { FarmMap, Spot, SpotKind } from './map.ts';
import { dist, type Rng } from './math.ts';
import { Act, ALL_MASK, bit, BUFFALO, CAT, CHICKEN, DOG, DUCK, GOAT, GOOSE, PIG, RABBIT, SHEEP, type ActId, type Species } from './species.ts';

export interface WorkDef {
  who: number; ticks: number; act: ActId;
  /** Moments at which it sticks until somebody pulls the right way. */
  hitches: number;
  /** Only from on top of something. */
  high?: boolean;
  /** Only with something between the teeth. */
  mouth?: boolean;
}
export const WORK: Partial<Record<SpotKind, WorkDef>> = {
  nest: { who: bit(CHICKEN, DUCK, GOOSE), ticks: T(5), act: Act.Sit, hitches: 2 },
  bed: { who: bit(RABBIT, PIG, GOAT), ticks: T(3), act: Act.Gnaw, hitches: 1 },
  rope: { who: bit(GOAT, RABBIT), ticks: T(6), act: Act.Gnaw, hitches: 3 },
  post: { who: bit(BUFFALO, GOAT, PIG), ticks: T(5), act: Act.Heave, hitches: 2 },
  porch: { who: bit(DOG, CAT), ticks: T(2), act: Act.Gnaw, hitches: 1 },
  latch: { who: bit(DOG, CAT), ticks: T(3), act: Act.Gnaw, hitches: 1, mouth: true },
  stick: { who: bit(DOG, CAT), ticks: T(1), act: Act.Gnaw, hitches: 0 },
  deep: { who: bit(DUCK, GOOSE), ticks: T(3), act: Act.Dive, hitches: 1 },
  dig: { who: bit(RABBIT, DOG, PIG), ticks: T(5), act: Act.Gnaw, hitches: 2 },
  wagon: { who: bit(BUFFALO), ticks: T(6), act: Act.Heave, hitches: 3 },
  high: { who: bit(CAT, GOAT), ticks: T(8), act: Act.Guard, hitches: 0, high: true },
  herd: { who: bit(SHEEP), ticks: T(2.5), act: Act.Guard, hitches: 1 },
  bell: { who: ALL_MASK, ticks: T(1.2), act: Act.Heave, hitches: 0 },
  trap: { who: ALL_MASK, ticks: T(1.5), act: Act.Heave, hitches: 0 },
};
/** What a ghost does where a body would only have to go. */
export const HAUNT: WorkDef = { who: 0, ticks: T(2.5), act: Act.None, hitches: 0 };
/** Calling the flock together needs no place, only a flock. */
export const HERD_SPOT: Spot = { id: 999, kind: 'herd', x: 0, z: 0, r: 0, rot: 0, lvl: 0 };
/** Progress (in ticks) at which hitch number i comes. */
export const hitchAt = (w: WorkDef, i: number): number => Math.round((w.ticks * (i + 1)) / (w.hitches + 1));
/** Which way it has to be pulled: -1 left, 1 right. Differs from place to place and from animal to animal. */
export const hitchWay = (spot: number, sp: Species, i: number): -1 | 1 => (((spot * 13 + sp * 5 + i * 7 + ((spot + i) >> 1)) % 3) % 2 ? 1 : -1);
/** The hitch a job is stuck at right now, 0 = it runs. */
export function hitch(w: WorkDef, spot: number, sp: Species, t: number): -1 | 0 | 1 {
  for (let i = 0; i < w.hitches; i++) if (hitchAt(w, i) === t) return hitchWay(spot, sp, i);
  return 0;
}
/** The next hitch that is still ahead, so that the screen can show it coming. */
export function nextHitch(w: WorkDef, spot: number, sp: Species, t: number): { at: number; way: -1 | 1 } | null {
  for (let i = 0; i < w.hitches; i++) if (hitchAt(w, i) >= t) return { at: hitchAt(w, i), way: hitchWay(spot, sp, i) };
  return null;
}
/** One tick of work. `pull`: what the keys say. Returns the new [progress, pulled]. */
export function toil(w: WorkDef, spot: number, sp: Species, t: number, pulled: number, pull: number): [number, number] {
  const way = hitch(w, spot, sp, t);
  if (!way) return [t + 1, 0];
  if (pull !== way) return [t, 0];
  return pulled + 1 >= PULL_TICKS ? [t + 1, 0] : [t, pulled + 1];
}

// ------------------------------------------------------------------ the list
export type ChoreKind = 'egg' | 'carrots' | 'rope' | 'post' | 'key' | 'dive' | 'mud' | 'guard' | 'flock' | 'dig' | 'wagon' | 'bells';
export const CHORE_WHO: Record<ChoreKind, number> = {
  egg: WORK.nest!.who, carrots: WORK.bed!.who, rope: WORK.rope!.who, post: WORK.post!.who, key: WORK.porch!.who, dive: WORK.deep!.who,
  mud: bit(PIG, BUFFALO), guard: WORK.high!.who, flock: bit(SHEEP), dig: WORK.dig!.who, wagon: bit(BUFFALO), bells: ALL_MASK,
};
export const CHORE_KINDS = Object.keys(CHORE_WHO) as ChoreKind[];
/** Jobs whose places have to be visited in the order given. */
const ORDERED: readonly ChoreKind[] = ['key', 'mud', 'flock'];

export interface Job {
  k: ChoreKind;
  /** Ids of the places still to be visited. */
  at: number[];
  /** What the list looked like at the start: dried mud and a lost flock begin again. */
  all: number[];
  done: boolean;
}
/** Where the owner has to go next. */
export const nextAt = (j: Job): number[] => (ORDERED.includes(j.k) && !(j.k === 'mud' && j.at.length < j.all.length) ? j.at.slice(0, 1) : j.at);

/** Somebody finished work at a place. Does it count for this job? */
export function counts(j: Job, kind: SpotKind, id: number): boolean {
  if (j.done || j.k === 'bells') return false;
  if (j.k === 'guard') return kind === 'high';
  return nextAt(j).includes(id);
}
export function tickOff(j: Job, id: number): void {
  const i = j.k === 'guard' ? 0 : j.at.indexOf(id);
  if (i >= 0) j.at.splice(i, 1);
  if (!j.at.length) j.done = true;
}

function make(map: FarmMap, rng: Rng, k: ChoreKind, used: Set<number>): Job | null {
  const pick = (kind: SpotKind, n = 1, near?: { x: number; z: number }): number[] | null => {
    const all = rng.shuffle(map.spots.filter((s) => s.kind === kind && !used.has(s.id) && s.lvl < 2));
    if (all.length < n) return null;
    if (near) all.sort((a, b) => dist(a.x, a.z, near.x, near.z) - dist(b.x, b.z, near.x, near.z));
    // Several places of one job lie near each other, so that the walk is part of the plan and not the whole evening.
    const first = all[0], rest = all.slice(1).sort((a, b) => dist(a.x, a.z, first.x, first.z) - dist(b.x, b.z, first.x, first.z));
    return [first, ...rest.slice(0, n - 1)].map((s) => s.id);
  };
  let at: number[] | null = null;
  switch (k) {
    case 'egg': at = pick('nest'); break;
    case 'carrots': at = pick('bed', 3); break;
    case 'rope': at = pick('rope'); break;
    case 'post': at = pick('post'); break;
    case 'key': { const a = pick('porch'), b = pick('latch'); at = a && b && [...a, ...b]; break; }
    case 'dive': at = pick('deep', 3); break;
    case 'mud': { const a = pick('wallow'), w = a && map.spots.find((s) => s.id === a[0])!, b = w && pick('print', 3, w); at = a && b && [...a, ...b]; break; }
    case 'guard': at = pick('high'); break;
    case 'flock': { const b = pick('meet'); at = b && [HERD_SPOT.id, ...b]; break; }
    case 'dig': { const a = pick('dig'); at = a && [a[0], a[0]]; break; }
    case 'wagon': at = map.wagon ? pick('wagon') : null; break;
    case 'bells': return null;
  }
  if (!at) return null;
  // Two hiders are not sent to the same small thing; the places everybody shares may be shared.
  if (k !== 'key' && k !== 'mud' && k !== 'wagon' && k !== 'flock') for (const id of at) used.add(id);
  return { k, at, all: [...at], done: false };
}

/** Lists for everybody. No list can be worked off in one costume. */
/** One job for the lobby, close to where everybody stands about. Nothing depends on it. */
export function lesson(map: FarmMap, rng: Rng, x: number, z: number): Job[] {
  let best: Job | null = null, bd = Infinity;
  for (let i = 0; i < 12; i++) {
    const k = rng.pick(['egg', 'carrots', 'rope'] as const), j = make(map, rng, k, new Set()), s = j && map.spots.find((q) => q.id === j.at[0]);
    if (!j || !s) continue;
    const d = dist(s.x, s.z, x, z);
    if (d < bd) { bd = d; best = { ...j, at: j.at.slice(0, 1), all: j.all.slice(0, 1) }; }
  }
  return best ? [best] : [];
}
export function assign(map: FarmMap, rng: Rng, hiders: number, each: number): Job[][] {
  const used = new Set<number>(), out: Job[][] = Array.from({ length: hiders }, () => []);
  const bells = map.spots.filter((s) => s.kind === 'bell');
  if (hiders >= 2 && bells.length >= 2 && rng.chance(0.65)) {
    const [a, b] = rng.shuffle(out.map((_, i) => i));
    out[a].push({ k: 'bells', at: [bells[0].id], all: [bells[0].id], done: false }); out[b].push({ k: 'bells', at: [bells[1].id], all: [bells[1].id], done: false });
  }
  /** How often a job has been given already: everybody gets something different while there is enough. */
  const given = new Map<ChoreKind, number>();
  for (const list of out) {
    for (let tries = 0; list.length < each && tries < 200; tries++) {
      const kinds = rng.shuffle(CHORE_KINDS.filter((k) => k !== 'bells' && !list.some((j) => j.k === k))).sort((a, b) => (given.get(a) ?? 0) - (given.get(b) ?? 0));
      const k = kinds[Math.min(kinds.length - 1, rng.int(tries < 60 ? 3 : kinds.length))];
      // The last one has to break the habit of the others.
      const common = list.reduce((m, j) => m & CHORE_WHO[j.k], ALL_MASK);
      if (list.length === each - 1 && (common & CHORE_WHO[k]) !== 0) continue;
      const j = make(map, rng, k, used);
      if (!j) continue;
      given.set(k, (given.get(k) ?? 0) + 1); list.push(j);
    }
    rng.shuffle(list);
  }
  return out;
}
