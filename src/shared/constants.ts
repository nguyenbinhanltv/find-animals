// Every tunable number of the game lives here. All are playtest defaults.

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
/** Seconds → ticks. */
export const T = (seconds: number): number => Math.round(seconds * TICK_RATE);

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const NAME_MAX = 16;

// --- Round flow -----------------------------------------------------------
export const READY_TIMEOUT = T(12);
export const PREP_TICKS = T(15);
/** Hiders who have not picked a species by then are assigned one. */
export const PICK_TICKS = T(5);
export const PHOTO_TICKS = T(8);
/** An empty seat is kept this long. Meanwhile an animal lives on by itself, and a yard without its Farmer stands still. */
export const RECONNECT_MS = 30_000;
/** How long one player's animal may live by itself in one round, all gaps together. Otherwise pulling the plug would be the perfect disguise. */
export const AWAY_TICKS = T(30);
/** Every animal mutters to itself about this often, for up to so many seconds. Talking people make theirs do it too. */
export const CHAT_EVERY = T(20), CHAT_MAX = 4.5;
/** How far muttering carries (m). */
export const MURMUR_HEAR = 8;
/** A returning Farmer gets a moment to find the trigger again. */
export const RESUME_TICKS = T(1.5);
/** Once every guest is ready, an idle host no longer blocks the rematch. */
export const REMATCH_AUTO_TICKS = T(10);
export const LOBBY_NPCS = 14;

export interface SizeRule {
  npcs: number; huntTicks: number; small: boolean;
  /** Photos of hiders that win the round for the Farmer. */
  need: number;
  /** Frames for photos of the wrong animal. With the last one the hiders have won. */
  film: number;
}
const NEED = [1, 1, 1, 2, 2, 3, 3], FILM = [3, 3, 4, 5, 6, 7, 8];
export function sizeRule(players: number): SizeRule {
  const i = Math.min(Math.max(players, 2), 8) - 2, goal = { need: NEED[i], film: FILM[i] };
  if (players <= 2) return { npcs: 16, huntTicks: T(90), small: true, ...goal };
  if (players <= 5) return { npcs: 24, huntTicks: T(135), small: false, ...goal };
  return { npcs: 32, huntTicks: T(180), small: false, ...goal };
}

// --- Morphing ---------------------------------------------------------------
export const MORPH_TICKS = T(0.8);
export const EMERGE_TICKS = T(0.4);
export const MORPH_COOLDOWN = T(12);
export const MORPH_HEAR = 14;

// --- Hunger -----------------------------------------------------------------
export const HUNGER_WARN = T(35);
export const HUNGER_GROWL = T(40);
export const HUNGER_EVERY = T(10);

// --- Feed cart --------------------------------------------------------------
export const CART_FIRST = T(8);
export const CART_EVERY = T(30);
export const CART_TRAVEL = T(13);
export const SPILL_LIFE = T(21);
export const CART_SPILLS = [0.2, 0.5, 0.8] as const;

// --- Farmer -----------------------------------------------------------------
export const EYE = 1.62;
export const FOCUS_RANGE = 10;
export const FOCUS_TICKS = T(0.45);
export const SHOT_COOLDOWN = T(1.2);
/** A wrong photo also costs a frame, so the jam itself can be short. */
export const JAM_TICKS = T(6);
export const SCATTER_RADIUS = 8;
export const GRAIN_RANGE = 8;
export const GRAIN_COOLDOWN = T(15);
export const GRAIN_LIFE = T(12);
export const GRAIN_NOTICE = 8;
export const FOV_HIP = 72;
export const FOV_AIM = 44;
export const PHOTO_ASPECT = 4 / 3;

// --- Cards ------------------------------------------------------------------
export const ECHO_RANGE = 12;
export const ENTOURAGE_RANGE = 12;
export const ENTOURAGE_TICKS = T(4);
export const ENTOURAGE_MAX = 3;
export const DUST_TICKS = T(2);
export const DUST_RADIUS = 2.1;
export const QUIT_RANGE = 12;

// --- Body -------------------------------------------------------------------
/** Anyone (human or not) who stands still this long sits down. */
export const REST_TICKS = T(8);
export const STARTLE_TICKS = T(0.25);
export const MUD_TICKS = T(25);
export const STARE_TICKS = T(2.6);
export const CAUGHT_LINGER = T(5);

// --- Netcode ----------------------------------------------------------------
export const HISTORY_TICKS = 12;
/** Animals this close to you are sent every tick, farther ones every other tick. */
export const NEAR_RANGE = 16;
/** One that does nothing new is mentioned only this often (ticks). */
export const QUIET_EVERY = 5;
/** Not mentioned for so long (ticks): it is gone. */
export const GONE_AFTER = 12;
/** Shots can look at most this far into the past. */
export const MAX_REWIND = T(0.4);
export const INTERP_TICKS = 2.2;
export const INPUT_BUFFER_MAX = 6;
/** After this long without any input a body stops repeating the last one. */
export const SILENCE_TICKS = T(1);
