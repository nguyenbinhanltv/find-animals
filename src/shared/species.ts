import { T } from './constants.ts';

export type Species = 0 | 1 | 2 | 3;
export const CHICKEN = 0, DUCK = 1, PIG = 2, GOAT = 3;
export const ALL_SPECIES: readonly Species[] = [0, 1, 2, 3];
export const SPECIES_KEYS = ['chicken', 'duck', 'pig', 'goat'] as const;
export const COATS = 4;

/** What a body is doing. Identical for humans and NPCs. */
export const Act = {
  None: 0, Act1: 1, Act2: 2, Startle: 3, Morph: 4, Emerge: 5, Hop: 6, Rest: 7, Stare: 8, Caught: 9,
} as const;
export type ActId = (typeof Act)[keyof typeof Act];

export interface ActSpec { dur: number; /** moment the joke lands / the mouthful is swallowed */ peak: number; /** after this tick plain walking may cut the recovery short */ free: number }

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
}

const act = (dur: number, peak: number, free: number): ActSpec => ({ dur: T(dur), peak: T(peak), free: T(free) });

export const SPEC: readonly SpeciesSpec[] = [
  { // chicken
    walk: 1.45, run: 4.1, swim: 0, accel: 12, decel: 14, turn: 7, turnRun: 4.6, grip: 0.9, radius: 0.2,
    hit: [[-0.1, 0.3, 0.2], [0.08, 0.34, 0.19], [0.2, 0.55, 0.13]],
    act1: act(1.7, 1.1, 1.35), act2: act(1.6, 1.0, 1.25), callTicks: T(0.9), eat: 1, camY: 0.62, camD: 3.1,
  },
  { // duck
    walk: 1.3, run: 3.3, swim: 2.35, accel: 8, decel: 10, turn: 4.6, turnRun: 3.2, grip: 0.7, radius: 0.23,
    hit: [[-0.14, 0.29, 0.2], [0.08, 0.3, 0.2], [0.24, 0.58, 0.13]],
    act1: act(1.9, 1.1, 1.5), act2: act(1.8, 1.0, 1.4), callTicks: T(0.9), eat: 2, camY: 0.64, camD: 3.2,
  },
  { // pig
    walk: 1.35, run: 4.5, swim: 0, accel: 3.4, decel: 4.2, turn: 3.2, turnRun: 2.0, grip: 0.22, radius: 0.4,
    hit: [[-0.3, 0.44, 0.33], [0.05, 0.46, 0.34], [0.46, 0.46, 0.25]],
    act1: act(2.0, 1.3, 1.6), act2: act(2.4, 1.2, 1.9), callTicks: T(0.9), eat: 1, camY: 0.85, camD: 4.1,
  },
  { // goat
    walk: 1.65, run: 4.7, swim: 0, accel: 9, decel: 11, turn: 4.4, turnRun: 2.9, grip: 0.75, radius: 0.36,
    hit: [[-0.26, 0.58, 0.28], [0.1, 0.6, 0.28], [0.42, 0.93, 0.2]],
    act1: act(2.0, 1.3, 1.6), act2: act(1.1, 0.5, 0.9), callTicks: T(1.1), eat: 1, camY: 1.0, camD: 4.2,
  },
];

export const FARMER = { walk: 2.7, run: 4.9, accel: 22, decel: 26, radius: 0.34, aimSlow: 0.5, waterSlow: 0.5 } as const;
/** Goat hop: a beat of anticipation, then airborne. */
export const HOP_TICKS = T(0.65), HOP_WIND = T(0.2), HOP_REACH = 2.1;

/** A murmur is half a call, under one's breath. */
export const hushTicks = (sp: Species): number => Math.round(SPEC[sp].callTicks * 0.55);
export const eatActId = (sp: Species): ActId => (SPEC[sp].eat === 1 ? Act.Act1 : Act.Act2);
