// How far each sound carries and who gets to speak when everybody does at once.
import { RAIN_EARS } from '../../shared/season.ts';
import type { CueKind, Sfx } from '../contracts.ts';
import type { LoopName } from './bank.ts';

export interface Range {
  /** Full loudness up to here (m); beyond it gain falls as ref / distance. */
  ref: number;
  /** The plain inverse law holds up to here… */
  carry: number;
  /** …and everything has faded to nothing here. An inverse law alone never reaches zero. */
  gone: number;
  /** Most copies at once. */
  cap: number;
  /** Stealing order: 3 = information the game depends on, 0 = decoration. */
  prio: 0 | 1 | 2 | 3;
  /** Random repitch, ± fraction. */
  jitter: number;
  /** The same animal cannot start this again for so many seconds (wings are asked for on every footstep). */
  gap?: number;
  /** Loops: from everywhere at once, so no panner and no distance. */
  flat?: true;
}
const r = (ref: number, carry: number, gone: number, cap: number, prio: Range['prio'], jitter = 0.04): Range => ({ ref, carry, gone, cap, prio, jitter });

const call = r(3.2, 22, 28, 7, 2, 0.02), step = (ref: number, far: number): Range => r(ref, far * 0.72, far, 7, 0, 0.07), work = r(2, 7.5, 9.5, 4, 1, 0.06), small = r(2.2, 11, 14, 3, 2), big = r(2.5, 12.5, 16.5, 2, 2);
/** Meant to be played flat. If somebody does give them a place, they reach all of it. */
const all = (cap: number, prio: Range['prio'] = 3): Range => r(30, 125, 170, cap, prio, 0), sky = r(20, 120, 165, 1, 3, 0);
export const RANGE: Record<Sfx | LoopName, Range> = {
  chicken: call, duck: call, pig: call, goat: call, goose: call, sheep: call, dog: call, cat: call, rabbit: call,
  // A chest like a barrel carries a little further.
  buffalo: r(3.8, 27, 34, 7, 2, 0.02),
  hybrid: r(4.5, 14, 18, 4, 3, 0), growl: r(2.6, 12, 15, 4, 3, 0.03), sneeze: r(3, 16, 22, 4, 2),
  // From one corner of the largest farm to the other it is 122 m.
  bell: r(22, 125, 170, 2, 3, 0), ring: r(30, 125, 170, 2, 3, 0), whistle: r(8, 45, 70, 2, 3, 0),
  shutter: r(5, 30, 40, 3, 3, 0.02), printOk: r(2, 12, 17, 2, 2, 0), printBad: r(2.4, 14, 19, 2, 2, 0), jam: r(3, 20, 27, 2, 3, 0.02), fixed: r(2.5, 16, 22, 2, 2, 0),
  focusTick: r(1, 3, 5, 2, 1, 0), focusLock: r(1, 4, 6, 1, 1, 0), dry: r(1.5, 8, 12, 2, 1),
  hoof: step(1.5, 9.5), pad: step(1.2, 6.5), boots: step(2.2, 15),
  flap: { ...r(2, 13, 18, 5, 1), gap: 0.34 }, splash: r(2.8, 18, 24, 4, 2), swim: r(1.6, 7, 10, 4, 0), squelch: r(1.8, 8, 11, 5, 1), skid: { ...r(2, 11, 15, 3, 1), gap: 0.5 },
  peck: r(1.5, 7, 10, 5, 0), root: r(1.7, 8, 11, 4, 0), chew: r(1.4, 6, 9, 4, 0), dip: r(1.8, 9, 12, 4, 0), scratch: r(1.5, 7, 10, 4, 0),
  preen: r(1.3, 5, 7.5, 3, 0), roll: r(2, 9, 13, 3, 0), thump: r(2.4, 14, 19, 4, 1), startle: r(2, 10, 14, 5, 1), hay: r(1.6, 7, 10, 4, 0),
  hiss: r(2.2, 11, 15, 4, 1), shake: r(1.8, 8, 11, 4, 0), cud: r(1.5, 6, 9, 4, 0), gulp: r(1.6, 7, 10, 4, 0), pant: r(1.5, 6, 9, 4, 0),
  lap: r(1.4, 6, 9, 4, 0), lick: r(1.3, 5, 7.5, 3, 0), nibble: r(1.4, 6, 9, 4, 0), sniff: r(1.3, 5, 7.5, 3, 0),
  // Work is heard by whoever walks past; what it leaves behind, by whoever is in the same part of the farm.
  gnaw: work, dig: work, shove: work, creak: work,
  egg: small, pluck: small, jingle: small, heap: small, latch: r(2.3, 12, 15, 2, 2), bubbles: r(2.3, 12, 15, 2, 2), snap: big, topple: big, groan: big,
  flash: r(5, 26, 34, 2, 3, 0), knock: r(2.4, 12, 16, 2, 2), mend: r(2, 9.5, 13, 2, 1),
  burrow: r(2, 10, 14, 4, 1), mount: r(2.2, 13, 18, 2, 1), ladder: r(2.4, 14, 19, 2, 1), bikeBell: r(6, 30, 40, 2, 2, 0),
  grain: r(2.5, 14, 19, 3, 2), spill: r(3, 20, 27, 2, 2), burst: r(4, 14, 18, 3, 2), caught: r(5, 30, 40, 2, 3, 0),
  // Three strokes ring into each other. Everything else of this kind is said once.
  speaker: all(1), stroke: all(3), exposure: all(1), powerOff: all(1), powerOn: all(1), lid: all(1), rumble: all(1), whoosh: all(1, 2), thunder: all(1),
  saucerIn: sky, saucerLift: sky, saucerDrop: sky, saucerOut: sky, crash: r(16, 90, 120, 1, 3, 0),
  yap: r(5, 19, 26, 2, 3, 0.03), feathers: r(2.8, 14, 19, 3, 2), hissOn: r(4, 22, 30, 3, 2, 0.05), hissOff: r(4, 22, 30, 3, 2, 0.05),
  prank: r(2, 9, 12, 1, 2, 0), onBeat: r(2, 9, 12, 2, 3, 0), offBeat: r(2, 9, 12, 2, 3, 0), bow: r(2.5, 12, 16, 2, 2, 0.02), groupShot: r(7, 34, 46, 1, 3, 0),
  uiTick: r(2, 9, 12, 3, 1, 0.02), uiOpen: r(2, 9, 12, 2, 1), uiGood: r(2, 9, 12, 2, 1, 0), uiBad: r(2, 9, 12, 2, 1, 0), countdown: r(4, 20, 28, 2, 3, 0), stamp: r(2, 9, 12, 2, 1, 0.02),
  choreStep: r(2, 9, 12, 1, 1, 0), choreDone: r(2, 9, 12, 1, 2, 0), barUp: r(2, 9, 12, 1, 1, 0),
  win: r(20, 90, 120, 1, 3, 0), lose: r(20, 90, 120, 1, 3, 0),
  cart: r(3, 20, 28, 2, 2, 0), bike: r(7, 28, 36, 1, 3, 0), wagon: r(3.4, 18, 25, 2, 2, 0), jamWhirr: r(2, 12, 17, 2, 2, 0), water: r(4, 12, 17, 3, 0, 0),
  saucer: sky, spray: r(3.5, 22, 30, 3, 2, 0), trot: r(3, 18, 26, 1, 2, 0), gale: { ...r(99, 99, 99, 1, 2, 0), flat: true },
  wind: r(99, 99, 99, 1, 0, 0), insects: r(99, 99, 99, 1, 0, 0), darkroom: r(99, 99, 99, 1, 0, 0),
  cicadas: r(99, 99, 99, 1, 0, 0), crickets: r(99, 99, 99, 1, 0, 0), chill: r(99, 99, 99, 1, 0, 0), drizzle: r(99, 99, 99, 1, 0, 0), rain: r(99, 99, 99, 1, 0, 0), fire: r(2.5, 14, 20, 1, 0, 0),
};

/** What gives somebody away. A downpour swallows the far end of it, for both sides and as far as the server says; what is close by stays as loud as it was. */
export const DROWNS: ReadonlySet<Sfx> = new Set<Sfx>(['hybrid', 'burst', 'growl', 'boots', 'hoof', 'pad', 'flap']);
/** The same for whoever reads noises instead of hearing them. */
export const DROWNED_CUES: ReadonlySet<CueKind> = new Set<CueKind>(['morph', 'growl', 'steps', 'hooves', 'flap']);
/** `k` 0..1: how hard it pours. */
export const through = (name: Sfx, k: number): Range => {
  const q = RANGE[name], e = 1 - (1 - RAIN_EARS) * k;
  return k > 0 && DROWNS.has(name) ? { ...q, carry: q.carry * e, gone: q.gone * e } : q;
};

/** Extra gain on top of the panner's inverse law: 1 inside carry, 0 beyond gone. */
export function edge(q: Pick<Range, 'carry' | 'gone'>, d: number): number {
  if (d <= q.carry) return 1;
  if (d >= q.gone) return 0;
  const u = (d - q.carry) / (q.gone - q.carry);
  return 1 - u * u * (3 - 2 * u);
}
/** Estimated loudness factor at a distance, for voice stealing. */
export const heard = (q: Range, d: number): number => (q.ref / Math.max(q.ref, d)) * edge(q, d);
