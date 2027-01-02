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
export const LOBBY_NPCS = 34;

export interface SizeRule {
  npcs: number; huntTicks: number;
  /** How much of the farm is open. */
  yard: 0 | 1 | 2;
  /** Jobs on every hider's list. Enough of them done = the hiders have won; time up = the Farmer has. */
  chores: number;
  /** What is enough, as a share of all jobs on all lists. Never more on a day with events than on one without. Measured with scripts/pace.ts. */
  calm: number; busy: number;
  /** Photos of hiders that win the round for the Farmer. */
  need: number;
  /** Frames for photos of the wrong animal. With the last one the hiders have won. */
  film: number;
}
/** One column per table size, two players to eight. Enough means this many of all chores: one unlucky list must not lose the evening for everybody. */
const CALM = [5, 9, 17, 24, 33, 36, 48], BUSY = [5, 9, 17, 23, 31, 35, 47];
const NEED = [1, 1, 2, 2, 2, 2, 3], FILM = [3, 3, 4, 5, 6, 7, 8], CHORES = [5, 7, 7, 7, 8, 8, 8], HUNT = [360, 420, 420, 480, 540, 540, 600], HERD = [50, 60, 66, 72, 80, 85, 90], YARD = [0, 1, 1, 1, 2, 2, 2] as const;
export function sizeRule(players: number): SizeRule {
  const i = Math.min(Math.max(players, 2), 8) - 2;
  const all = CHORES[i] * (i + 1);
  return { npcs: HERD[i], huntTicks: T(HUNT[i]), yard: YARD[i], chores: CHORES[i], calm: CALM[i] / all, busy: BUSY[i] / all, need: NEED[i], film: FILM[i] };
}

/** From here on the clock is red and ticks. */
export const LAST_SECONDS = 30;

// --- Chores -----------------------------------------------------------------
/** Pulling the right way for this long gets a job past a hitch. */
export const PULL_TICKS = T(0.2);
/** The two bells have to ring within this time of each other. */
export const BELL_TICKS = T(3);
/** How long a flock remembers whom it follows. */
export const FLOCK_TICKS = T(45);
export const FLOCK_NEED = 3, FLOCK_RANGE = 9;
/** A ghost takes this many times as long. */
export const GHOST_SLOW = 2;
/** The Farmer's copy of the chore bar is brought up to date this often: the moment it moves would be a pointing finger. */
export const BAR_EVERY = T(10);
/** Real animals set out to do this share of all work, traces or not. Some are called away, and a good player is quicker than they are: a fifth to a quarter of all traces in the end. */
export const INNOCENT_SHARE = 0.48;
export const STICK_TICKS = T(30);
/** The hay wagon takes this long to roll to its other place. */
export const WAGON_TICKS = T(3.5);

// --- The Farmer's equipment ---------------------------------------------------
export const TRAP_FIRST = T(10), TRAP_EVERY = T(20), TRAP_RANGE = 17;
export const USE_REACH = 1.7;

// --- Morphing ---------------------------------------------------------------
export const MORPH_TICKS = T(0.8);
export const EMERGE_TICKS = T(0.4);
export const MORPH_COOLDOWN = T(12);
export const MORPH_HEAR = 14;

// --- Hunger -----------------------------------------------------------------
export const HUNGER_WARN = T(60);
export const HUNGER_GROWL = T(70);
export const HUNGER_EVERY = T(15);

// --- Heaps of food ----------------------------------------------------------
/** So many real animals come to one heap, at least and at most. The others see the crowd and walk on. Not always the same number: whoever counts the guests must not find out that one of them is a person. */
export const SEATS = [6, 8] as const;
/** Heaps come and go; their numbers begin above those of every place on the map. */
export const HEAP_ID = 1000;
/** To somebody who is looking for a meal, everyone who is eating there already makes the way so many metres longer. */
export const ELBOWS = 1.3;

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
export const ENTOURAGE_RANGE = 18;
export const ENTOURAGE_TICKS = T(14);
export const ENTOURAGE_MAX = 4;
export const DUST_TICKS = T(2);
export const DUST_RADIUS = 2.1;
export const QUIT_RANGE = 12;
/** A ribbon stays on for so long, or until its wearer is somebody else. */
export const BOW_TICKS = T(60), BOW_RANGE = 12;
/** A group portrait needs at least so many sitters, no farther away than this, and some time to arrange. */
export const GROUP_MIN = 4, GROUP_RANGE = 15, GROUP_EVERY = T(20);

// --- Body -------------------------------------------------------------------
/** Anyone (human or not) who stands still this long sits down. */
export const REST_TICKS = T(8);
export const STARTLE_TICKS = T(0.25);
export const MUD_TICKS = T(45);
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
