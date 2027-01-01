import { T } from './constants.ts';

export type Species = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const CHICKEN = 0, DUCK = 1, PIG = 2, GOAT = 3, GOOSE = 4, SHEEP = 5, BUFFALO = 6, DOG = 7, CAT = 8, RABBIT = 9;
export const ALL_SPECIES: readonly Species[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export const SPECIES_KEYS = ['chicken', 'duck', 'pig', 'goat', 'goose', 'sheep', 'buffalo', 'dog', 'cat', 'rabbit'] as const;
/** Sets of species are bit masks. */
export const bit = (...sp: number[]): number => sp.reduce((m, s) => m | (1 << s), 0);
export const ALL_MASK = (1 << ALL_SPECIES.length) - 1;
export const COATS = 4;

/** What a body is doing. Identical for humans and NPCs. */
export const Act = {
  None: 0, Act1: 1, Act2: 2, Startle: 3, Morph: 4, Emerge: 5, Hop: 6, Rest: 7, Stare: 8, Caught: 9, Burrow: 10,
  /** Jobs about the farm: sitting on something, gnawing or digging, shoving, diving, keeping watch. */
  Sit: 11, Gnaw: 12, Heave: 13, Dive: 14, Guard: 15,
  /** In the beam of something that is none of our business. */
  Float: 16,
} as const;
export const isWork = (a: number): boolean => a >= Act.Sit && a <= Act.Guard;
export type ActId = (typeof Act)[keyof typeof Act];

export interface ActSpec { dur: number; /** moment the joke lands / the mouthful is swallowed */ peak: number; /** after this tick plain walking may cut the recovery short */ free: number }

export type NavClass = 'small' | 'duck' | 'big' | 'huge' | 'farmer';
export interface SpeciesSpec {
  walk: number; run: number; swim: number;
  accel: number; decel: number;
  /** rad/s */
  turn: number; turnRun: number;
  /** 0..1, how quickly momentum follows the nose. Low = skids. */
  grip: number;
  radius: number;
  /** Hit volume: spheres in body space [forward, up, radius]. */
  hit: readonly (readonly [number, number, number])[];
  act1: ActSpec; act2: ActSpec; callTicks: number;
  /** Which action is the feeding action. */
  eat: 1 | 2;
  /** Follow-camera: focus height and distance. */
  camY: number; camD: number;
  nav: NavClass;
  swims?: boolean;
  /** Gets onto things: 1 = low ones, 2 = nearly everything. */
  climbs?: 1 | 2;
  /** A meal lasts this many times as long. */
  full?: number;
}

const act = (dur: number, peak: number, free: number): ActSpec => ({ dur: T(dur), peak: T(peak), free: T(free) });

export const SPEC: readonly SpeciesSpec[] = [
  { // chicken
    walk: 1.45, run: 4.1, swim: 0, accel: 12, decel: 14, turn: 7, turnRun: 4.6, grip: 0.9, radius: 0.2,
    hit: [[-0.1, 0.3, 0.2], [0.08, 0.34, 0.19], [0.2, 0.55, 0.13]],
    act1: act(1.7, 1.1, 1.35), act2: act(1.6, 1.0, 1.25), callTicks: T(0.9), eat: 1, camY: 0.62, camD: 3.1, nav: 'small',
  },
  { // duck
    walk: 1.3, run: 3.3, swim: 2.35, accel: 8, decel: 10, turn: 4.6, turnRun: 3.2, grip: 0.7, radius: 0.23,
    hit: [[-0.14, 0.29, 0.2], [0.08, 0.3, 0.2], [0.24, 0.58, 0.13]],
    act1: act(1.9, 1.1, 1.5), act2: act(1.8, 1.0, 1.4), callTicks: T(0.9), eat: 2, camY: 0.64, camD: 3.2, nav: 'duck', swims: true,
  },
  { // pig
    walk: 1.35, run: 4.5, swim: 0, accel: 3.4, decel: 4.2, turn: 3.2, turnRun: 2.0, grip: 0.22, radius: 0.4,
    hit: [[-0.3, 0.44, 0.33], [0.05, 0.46, 0.34], [0.46, 0.46, 0.25]],
    act1: act(2.0, 1.3, 1.6), act2: act(2.4, 1.2, 1.9), callTicks: T(0.9), eat: 1, camY: 0.85, camD: 4.1, nav: 'big',
  },
  { // goat
    walk: 1.65, run: 4.7, swim: 0, accel: 9, decel: 11, turn: 4.4, turnRun: 2.9, grip: 0.75, radius: 0.36,
    hit: [[-0.26, 0.58, 0.28], [0.1, 0.6, 0.28], [0.42, 0.93, 0.2]],
    act1: act(2.0, 1.3, 1.6), act2: act(1.1, 0.5, 0.9), callTicks: T(1.1), eat: 1, camY: 1.0, camD: 4.2, nav: 'big', climbs: 1,
  },
  { // goose
    walk: 1.35, run: 3.6, swim: 2.6, accel: 8, decel: 10, turn: 4.4, turnRun: 3, grip: 0.7, radius: 0.26,
    hit: [[-0.16, 0.34, 0.24], [0.08, 0.36, 0.23], [0.23, 0.77, 0.13]],
    act1: act(1.6, 0.8, 1.3), act2: act(1.8, 1.0, 1.4), callTicks: T(1), eat: 2, camY: 0.82, camD: 3.6, nav: 'duck', swims: true,
  },
  { // sheep
    walk: 1.4, run: 4.2, swim: 0, accel: 6, decel: 8, turn: 3.8, turnRun: 2.6, grip: 0.6, radius: 0.38,
    hit: [[-0.24, 0.5, 0.33], [0.12, 0.52, 0.33], [0.46, 0.68, 0.19]],
    act1: act(2.0, 1.3, 1.6), act2: act(1.4, 0.7, 1.1), callTicks: T(1.1), eat: 1, camY: 0.95, camD: 4.1, nav: 'big',
  },
  { // buffalo
    walk: 1.15, run: 3.6, swim: 0, accel: 2.6, decel: 3.8, turn: 2.2, turnRun: 1.5, grip: 0.4, radius: 0.62,
    hit: [[-0.55, 0.86, 0.5], [0.12, 0.9, 0.5], [0.86, 1.05, 0.33]],
    act1: act(2.4, 1.5, 2.0), act2: act(2.6, 1.3, 2.1), callTicks: T(1.5), eat: 1, camY: 1.5, camD: 5.6, nav: 'huge', full: 1.5,
  },
  { // dog
    walk: 1.7, run: 5.0, swim: 0, accel: 10, decel: 12, turn: 6, turnRun: 3.6, grip: 0.8, radius: 0.3,
    hit: [[-0.2, 0.42, 0.22], [0.1, 0.44, 0.22], [0.36, 0.6, 0.18]],
    act1: act(1.7, 1.0, 1.3), act2: act(1.6, 0.8, 1.2), callTicks: T(0.8), eat: 1, camY: 0.82, camD: 3.8, nav: 'big',
  },
  { // cat
    walk: 1.5, run: 5.2, swim: 0, accel: 12, decel: 15, turn: 7, turnRun: 4.6, grip: 0.92, radius: 0.2,
    hit: [[-0.12, 0.22, 0.15], [0.06, 0.23, 0.14], [0.22, 0.33, 0.12]],
    act1: act(1.8, 1.1, 1.4), act2: act(1.9, 1.0, 1.5), callTicks: T(0.9), eat: 1, camY: 0.52, camD: 3.0, nav: 'small', climbs: 2, full: 1.4,
  },
  { // rabbit
    walk: 1.5, run: 5.6, swim: 0, accel: 15, decel: 16, turn: 7.5, turnRun: 5.2, grip: 0.9, radius: 0.19,
    hit: [[-0.08, 0.17, 0.15], [0.05, 0.19, 0.14], [0.15, 0.28, 0.12]],
    act1: act(1.6, 1.0, 1.3), act2: act(1.5, 0.7, 1.2), callTicks: T(0.7), eat: 1, camY: 0.48, camD: 2.9, nav: 'small',
  },
];

export const FARMER = { walk: 2.7, run: 4.9, accel: 22, decel: 26, radius: 0.34, aimSlow: 0.5, waterSlow: 0.5, ride: 8, rideAccel: 6, rideDecel: 11, rideRadius: 0.5, climb: 2.6, deck: 3 } as const;
/** Down one hole, out of the other. In between nobody can see it. */
export const BURROW_TICKS = T(2), BURROW_IN = T(0.4), BURROW_OUT = T(1.6), BURROW_REACH = 1;
/** Hop: a beat of anticipation, then airborne. */
export const HOP_TICKS = T(0.65), HOP_WIND = T(0.2), HOP_REACH = 2.1;

/** A murmur is half a call, under one's breath. */
export const hushTicks = (sp: Species): number => Math.round(SPEC[sp].callTicks * 0.55);
export const eatActId = (sp: Species): ActId => (SPEC[sp].eat === 1 ? Act.Act1 : Act.Act2);
