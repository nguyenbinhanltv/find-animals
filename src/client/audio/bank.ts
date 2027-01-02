// Every synthesised sound in one table: how to make it, how many takes, how loud.
import { Rng } from '../../shared/math.ts';
import type { Season } from '../../shared/season.ts';
import { ALL_SPECIES } from '../../shared/species.ts';
import type { Species } from '../../shared/species.ts';
import type { AudioApi, Sfx } from '../contracts.ts';
import * as acts from './acts.ts';
import * as animals from './animals.ts';
import * as band from './band.ts';
import * as beds from './beds.ts';
import * as chores from './chores.ts';
import { country } from './country.ts';
import { finish, level } from './dsp.ts';
import type { Buf } from './dsp.ts';
import * as events from './events.ts';
import * as foley from './foley.ts';
import { hybrid } from './hybrid.ts';
import * as cam from './machines.ts';
import * as year from './year.ts';

export type LoopName = 'cart' | 'jamWhirr' | 'water' | 'bike' | 'wagon' | 'saucer' | 'spray' | 'gale' | 'trot' | 'wind' | 'insects' | 'darkroom' | 'cicadas' | 'crickets' | 'chill' | 'fire' | 'drizzle' | 'rain';
/** What the game calls its loops. Two of its names were taken: by the breeze that always blows, and by a dog. */
export const TAPE: Record<Parameters<AudioApi['loop']>[1], LoopName> = { cart: 'cart', jamWhirr: 'jamWhirr', water: 'water', bike: 'bike', wagon: 'wagon', saucer: 'saucer', spray: 'spray', wind: 'gale', pant: 'trot' };
export type Extra = 'radio' | 'banjo' | 'banjoSoft' | 'tuba' | 'jawHarp' | 'block' | 'bird' | 'cow' | 'vane' | 'drip' | 'cicada' | 'leaves' | 'geese' | 'eaves' | 'frogs';
export type SoundName = Sfx | LoopName | Extra;

interface Recipe {
  takes: number;
  /** Loudest 100 ms, K-weighted, at reference distance. */
  lufs: number;
  make(take: number, r: Rng): Buf | Buf[];
  loop?: true;
  fade?: number;
}
/** Lowest sampled note and spacing in semitones; notes in between are repitched. */
export const BANJO = { lo: 50, step: 3, n: 13 } as const;
export const TUBA = { lo: 26, step: 3, n: 8 } as const;
/** Hybrid takes are packed as a + S·b + S²·variant, S = number of species. */
const S = ALL_SPECIES.length;
export const HYBRID_TAKES = 2;
export const hybridTake = (a: number, b: number, v: number): number => a + S * b + S * S * v;

const one = (takes: number, lufs: number, make: Recipe['make'], fade?: number): Recipe => ({ takes, lufs, make, fade });
const loop = (lufs: number, make: (r: Rng) => Buf | Buf[]): Recipe => ({ takes: 1, lufs, make: (_, r) => make(r), loop: true });

const call = (sp: Species): Recipe => one(4, -15, (v, r) => animals.callOf(sp, v, r));

export const BANK: Record<SoundName, Recipe> = {
  chicken: call(0), duck: call(1), pig: call(2), goat: call(3), goose: call(4), sheep: call(5), buffalo: call(6), dog: call(7), cat: call(8), rabbit: call(9),
  hybrid: one(S * S * HYBRID_TAKES, -14, (v, r) => hybrid((v % S) as Species, (Math.floor(v / S) % S) as Species, Math.floor(v / (S * S)), r)),
  growl: one(3, -16, animals.growl, 0.03), sneeze: one(3, -14, animals.sneeze),

  bell: one(1, -18, foley.bell, 0.3), whistle: one(1, -15, foley.whistle, 0.04),
  shutter: one(3, -16, cam.shutter), printOk: one(2, -21, cam.printOk), printBad: one(2, -20, cam.printBad), jam: one(2, -16, cam.jam), fixed: one(1, -20, cam.fixed),
  focusTick: one(3, -32, cam.focusTick), focusLock: one(1, -26, cam.focusLock), dry: one(2, -25, cam.dry),

  hoof: one(4, -25, foley.hoof), pad: one(4, -32, foley.pad), boots: one(4, -22, foley.boots),
  flap: one(3, -20, foley.flap), splash: one(3, -18, foley.splash), swim: one(3, -27, foley.swim), squelch: one(3, -23, foley.squelch), skid: one(2, -21, foley.skid),
  peck: one(4, -25, foley.peck), root: one(3, -23, foley.root), chew: one(3, -26, foley.chew), dip: one(3, -23, foley.dip), scratch: one(3, -25, foley.scratch),
  preen: one(3, -30, foley.preen), roll: one(2, -22, foley.roll), thump: one(3, -19, foley.thump), startle: one(3, -22, foley.startle), hay: one(3, -25, foley.hay),
  hiss: one(3, -20, acts.hiss), shake: one(3, -21, acts.shake), cud: one(3, -25, acts.cud), gulp: one(3, -23, acts.gulp), pant: one(3, -25, acts.pant),
  lap: one(3, -26, acts.lap), lick: one(3, -29, acts.lick), nibble: one(3, -26, acts.nibble), sniff: one(3, -28, acts.sniff),

  gnaw: one(4, -24, chores.gnaw), dig: one(4, -23, chores.dig), shove: one(3, -22, chores.shove), creak: one(3, -23, chores.strain),
  egg: one(3, -21, chores.egg), pluck: one(3, -21, chores.pluck), snap: one(2, -18, chores.snap), topple: one(2, -17, chores.topple), jingle: one(3, -22, chores.jingle),
  latch: one(2, -20, chores.latch), bubbles: one(3, -21, chores.bubbles), heap: one(3, -21, chores.heap), groan: one(2, -18, chores.groan),
  ring: one(1, -16, chores.ring, 0.3), flash: one(2, -16, cam.flash, 0.05), knock: one(3, -20, cam.knock), mend: one(2, -22, cam.mend),
  burrow: one(3, -21, chores.burrow), ladder: one(3, -22, chores.ladder), mount: one(2, -22, cam.mount), bikeBell: one(2, -17, cam.bikeBell, 0.1),

  grain: one(3, -21, foley.grain), spill: one(2, -20, foley.spill), burst: one(2, -16, foley.burst),

  speaker: one(1, -19, events.speaker, 0.2), stroke: one(1, -15, events.stroke, 0.5), exposure: one(1, -17, events.exposure, 0.1), powerOff: one(1, -18, events.powerOff, 0.1), powerOn: one(1, -19, events.powerOn, 0.1),
  saucerIn: one(1, -17, events.saucerIn, 0.05), saucerLift: one(1, -17, events.saucerLift, 0.05), saucerDrop: one(1, -16, events.saucerDrop, 0.05), saucerOut: one(1, -17, events.saucerOut, 0.1),
  yap: one(3, -15, events.yap), feathers: one(3, -19, events.feathers, 0.05), hissOn: one(3, -20, events.hissOn, 0.05), hissOff: one(3, -21, events.hissOff, 0.05),
  lid: one(1, -18, events.lid, 0.05), rumble: one(1, -15, events.rumble, 0.1), crash: one(1, -14, events.crash, 0.05), whoosh: one(1, -19, events.whoosh, 0.1),
  prank: one(1, -21, events.prank), onBeat: one(1, -21, events.onBeat), offBeat: one(1, -22, events.offBeat), bow: one(2, -22, events.bow), groupShot: one(1, -14, events.groupShot, 0.1),
  radio: one(1, -18, (_, r) => country(r), 0.1),

  uiTick: one(3, -28, band.uiTick), uiOpen: one(2, -28, band.uiOpen), uiGood: one(1, -24, band.uiGood), uiBad: one(1, -23, band.uiBad), countdown: one(1, -21, band.countdown), stamp: one(2, -18, band.stamp),
  choreStep: one(1, -26, band.choreStep, 0.05), choreDone: one(1, -22, band.choreDone, 0.1), barUp: one(1, -28, band.barUp, 0.05),
  win: one(1, -17, band.win, 0.15), lose: one(1, -17, band.lose, 0.1), caught: one(1, -14, band.caught, 0.1),

  banjo: one(BANJO.n, -20, (v, r) => band.pluck(BANJO.lo + v * BANJO.step, r, 1.35 - v * 0.055), 0.05),
  banjoSoft: one(BANJO.n, -20, (v, r) => band.pluck(BANJO.lo + v * BANJO.step, r, 0.42, 0.4), 0.05),
  tuba: one(TUBA.n, -20, (v, r) => band.tuba(TUBA.lo + v * TUBA.step, 0.62, r), 0.05),
  jawHarp: one(2, -22, band.jawHarp, 0.05), block: one(2, -26, band.block),

  bird: one(animals.BIRDS, -32, (v) => animals.bird(v), 0.05), cow: one(2, -32, animals.cow, 0.1), vane: one(3, -33, beds.vane, 0.05), drip: one(3, -31, beds.drip, 0.05),
  wind: loop(-31, beds.wind), insects: loop(-43, beds.insects), darkroom: loop(-32, beds.darkroom),
  cicadas: loop(-39, year.cicadas), cicada: one(3, -36, year.cicada, 0.2), crickets: loop(-41, year.crickets), leaves: one(4, -34, year.leaves, 0.1), geese: one(2, -35, year.geese, 0.3),
  chill: loop(-33, year.chill), fire: loop(-30, year.fire), drizzle: loop(-40, year.drizzle), eaves: one(4, -34, year.eaves, 0.05), frogs: one(3, -30, year.frogs, 0.05),
  rain: loop(-27, year.rain), thunder: one(2, -17, year.thunder, 0.4),
  saucer: loop(-20, events.saucer), spray: loop(-22, events.spray), gale: loop(-21, beds.gale), trot: loop(-22, events.trot),
  cart: loop(-22, beds.cart), bike: loop(-19, beds.bike), wagon: loop(-19, beds.wagon), water: loop(-30, beds.water), jamWhirr: loop(-22, cam.jamWhirr),
};
export const NAMES = Object.keys(BANK) as SoundName[];
/** Made when their season comes, and thrown away when it goes: three quarters of the year nobody needs them. */
export const OF_SEASON: Record<Season, readonly SoundName[]> = { summer: ['cicadas', 'cicada'], autumn: ['crickets', 'leaves', 'geese'], winter: ['chill', 'fire'], spring: ['drizzle', 'thunder', 'rain', 'eaves', 'frogs'] };

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Deterministic: the same name and take always give the same samples. */
export function render(name: SoundName, take: number): Buf[] {
  const q = BANK[name], x = q.make(take, new Rng(hash(name) + take * 7919)), ch = Array.isArray(x) ? x : [x];
  return q.loop ? level(ch, q.lufs) : ch.map((c) => finish(c, q.lufs, q.fade));
}
