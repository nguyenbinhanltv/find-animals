// The year on the farm: one season a round, in turn. It is no secret, and nobody has to look at a real calendar for it.
import { T } from './constants.ts';

export const SEASONS = ['summer', 'autumn', 'winter', 'spring'] as const;
export type Season = (typeof SEASONS)[number];
/** What the host has chalked up: always the same one, or one after the other. */
export type SeasonPick = Season | 'turn';
export const PICKS: readonly SeasonPick[] = ['turn', ...SEASONS];
export const isPick = (s: unknown): s is SeasonPick => PICKS.includes(s as SeasonPick);
/** Summer first: that is the farm everybody has practised on. */
export const seasonAt = (turn: number): Season => SEASONS[((turn % SEASONS.length) + SEASONS.length) % SEASONS.length];

export interface SeasonRules {
  /** Where animals rest and stand, and when. */
  habits: boolean;
  /** Winter: whoever crosses white grass leaves a scuff for a while. */
  frost: boolean;
  /** Autumn: heaps of leaves that hide small animals from afar. */
  piles: boolean;
  /** Spring: while it pours, little noises do not carry. */
  showers: boolean;
}
export const NO_RULES: SeasonRules = { habits: false, frost: false, piles: false, showers: false };
/** A shower: thunder so long before it, how long it pours, and how far a change, a growl or a pair of boots can be heard meanwhile. */
export const THUNDER = T(3), SHOWER = T(14), RAIN_EARS = 0.6;
/** Waiting under a roof costs the hiders time for their chores. A round with showers is this much longer, no matter how often it rains. */
export const RAIN_TIME = T(12);
export const huntFor = (ticks: number, rules: SeasonRules): number => ticks + (rules.showers ? RAIN_TIME : 0);

/** What is in force. Looks have no switch here: a rule that turns out to be unfair goes, and the season stays. */
export const RULES: Record<Season, SeasonRules> = {
  summer: { ...NO_RULES, habits: true },
  autumn: { ...NO_RULES, habits: true, piles: true },
  winter: { ...NO_RULES, habits: true, frost: true },
  spring: { ...NO_RULES, habits: true, showers: true },
};
