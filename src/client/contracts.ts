// Seams between the client modules. The game loop (game.ts) talks to the UI, the audio
// engine and the scene only through these types.
import type { CardId, DuelState, Lang, Phase, PlayerInfo, Role, ToastKey, ErrKey } from '../shared/protocol.ts';
import type { Handle, MorphBlock } from '../shared/body.ts';
import type { ChoreKind } from '../shared/chores.ts';
import type { SpotKind } from '../shared/map.ts';
import type { Species } from '../shared/species.ts';

// ---------------------------------------------------------------- settings
export type Quality = 'low' | 'medium' | 'high';
export interface Settings {
  lang: Lang;
  master: number; sfx: number; ambience: number; music: number;   // 0..1
  /** Other people's voices, 0..1. At zero they are not even fetched. */
  voice: number;
  sensitivity: number;                                            // 0.2..3, 1 = default
  invertY: boolean;
  reducedShake: boolean; reducedFlash: boolean;
  /** Show approximate on-screen directions for sounds. */
  cues: boolean;
  quality: Quality | 'auto';
  /** Ping and frame rate in the corner. */
  netInfo: boolean;
}

/** The state of the line and the machine, for the corner of the screen. */
export interface NetInfo {
  /** Practice: there is no line. */
  local: boolean;
  /** Round trip in ms; null until the first answer. */
  ping: number | null; jitter: number;
  /** Percent of packets that came late. */
  late: number;
  fps: number;
  /** What to complain about, if anything. `gpuMin`: too slow although everything is already turned down. */
  trouble: '' | 'net' | 'gpu' | 'gpuMin';
}

// ---------------------------------------------------------------- talking
export type MicMode = 'off' | 'hold' | 'open';
export interface VoiceState {
  /** The host lets people talk. */
  allowed: boolean;
  /** The line for voices is open. */
  up: boolean;
  mode: MicMode; /** The browser is asking for the microphone. */ asking: boolean;
  /** Why there is no microphone: refused, none found, pulled out, too old a browser, or a page without https. */
  trouble: '' | 'denied' | 'none' | 'gone' | 'browser' | 'http';
  /** You are being heard. */
  live: boolean; /** 0..1 */ level: number;
  /** You are the Farmer in mid-round: V is a megaphone. */
  horn: boolean;
  /** Who hears you: everybody in the room, the other one, the hiders, the ghosts, the whole farm, or those who wait. */
  reach: 'all' | 'pair' | 'team' | 'ghosts' | 'farm' | 'bench';
  /** Whose mouth is open. `ch`: shared/voice.ts, 0 = you. */
  speaking: { id: string; name: string; ch: number }[];
}

// ---------------------------------------------------------------- UI
/** What the sign-post can complain about: the server's refusals, or no server at all. */
export type TitleError = ErrKey | 'offline';
export interface UiActions {
  host(name: string): void;
  join(name: string, code: string): void;
  practice(name: string, role: 'hider' | 'farmer'): void;
  start(): void;
  /** Results screen: play again (guests: "ready"). */
  rematch(): void;
  /** Practice results: same bots, other role. */
  swapRole(): void;
  toLobby(): void;
  leave(): void;
  pick(sp: Species): void;
  react(index: number): void;
  settings(s: Settings): void;
  /** The player clicked the "click to play" curtain; the game re-locks the pointer. */
  resume(): void;
  /** Any UI click, for a soft wooden tick. */
  click(): void;
  mic(mode: MicMode): void;
  /** How loud somebody is to you: 0..2, 1 = as they come. */
  hearLevel(name: string, v: number): void;
  hearLevelOf(name: string): number;
  /** Host: may people talk in this room? */
  allowVoice(on: boolean): void;
}

/** One line of a hider's private list. */
export interface ChoreLine {
  k: ChoreKind; done: boolean;
  /** Places still to visit, and how many there were. */
  left: number; of: number;
  /** In today's costume. A ghost needs none. */
  can: boolean;
  /** The nearest place where it goes on: 0 = ahead, +PI/2 = right; metres. null: no fixed place (calling the flock) or done. */
  way: { angle: number; metres: number } | null;
}
/** A job in progress. */
export interface WorkLine {
  kind: SpotKind;
  /** 0..1 done. */
  k: number;
  /** Stuck until somebody pulls this way: -1 left (A), 1 right (D), 0 = it runs. */
  pull: -1 | 0 | 1;
  /** 0..1 how far the pull has got. */
  pulled: number;
  /** Where along the way it will stick next, and which way it will have to be pulled. */
  next: { k: number; way: -1 | 1 } | null;
}
export interface HudState {
  role: Role; phase: Phase;
  /** Whole seconds left, or null for an open-ended phase. */
  seconds: number | null;
  left: number; hiders: number;
  /** Good photos still missing, frames for bad ones, and how many of those there were. */
  need: number; film: number; filmMax: number;
  practice: boolean;
  // hider
  species: Species;
  /** Verb being performed: 0 none, 1, 2, 3 = call. */
  acting: 0 | 1 | 2 | 3;
  hunger: 0 | 1 | 2; food: 0 | 1 | 2;
  /** Morph cooldown, 1 = just used, 0 = ready. */
  morphCd: number;
  /** A hider's own list, a ghost's too. Empty for the Farmer. */
  chores: readonly ChoreLine[];
  /** What holding E would do here, and what it is doing. Hiders and ghosts. */
  use: SpotKind | null; work: WorkLine | null;
  /** Between the teeth: 0 nothing, 1 a stick, 2 the key. */
  mouth: number;
  // shared
  card: CardId | null; cardUsed: boolean;
  /** The chore bar of all hiders together; total 0 = there is none (lobby). The Farmer's copy runs a few seconds late. */
  done: number; total: number;
  // farmer
  aim: boolean;
  /** What R would do here. */
  hand: Handle;
  /** On the bicycle; on the watchtower. No photographs from either; up there `aim` means binoculars. */
  ride: boolean; tower: boolean;
  /** Trap cameras: true = somebody has turned it away. */
  askew: readonly boolean[];
  /** 0..1 focus progress. Identical for every animal. */
  focus: number;
  /** 0..1 remaining jam (0 = clear). */
  jam: number;
  /** Camera can shoot. */
  ready: boolean;
  /** 0..1 remaining grain cooldown. */
  grain: number;
  /** spectator: whose lens we look through */
  farmerName: string;
}

export interface Print {
  /** Rendered in-game photo, 4:3. */
  image: HTMLCanvasElement;
  ok: boolean; name: string; sp: Species; caption: number;
}
export interface ResultView {
  winner: 'farmer' | 'hiders'; role: Role; practice: boolean;
  farmerName: string;
  caught: { name: string; ms: number; sp: Species; gone: boolean }[];
  free: { name: string; sp: Species }[];
  shots: number; misses: number;
  why: 'photos' | 'time' | 'film' | 'chores' | 'empty'; need: number; got: number;
  /** The chore bar at the end. */
  done: number; total: number;
  photo: {
    image: HTMLCanvasElement; kind: 'wrong' | 'caught' | 'survivor'; sp: Species; caption: number;
    /** Centre and radius in 0..1 image space (radius relative to width). */
    labels: { name: string; x: number; y: number; r: number }[];
  } | null;
  duel: DuelState | null;
  meId: string;
}
export type CueKind = 'ring' | 'flash' | 'bike' | 'bell' | 'morph' | 'growl' | 'call' | 'splash' | 'flap' | 'hooves' | 'printer' | 'shutter' | 'sneeze' | 'grain' | 'whistle' | 'steps';

export interface UiApi {
  readonly settings: Settings;
  readonly lang: Lang;
  title(opts: { code: string; error?: TitleError }): void;
  /** `running`: a round is on and you sit this one out. */
  lobby(opts: { code: string; link: string; players: PlayerInfo[]; meId: string; practice: boolean; running: boolean }): void;
  /** Round trips of the people in the lobby, by id. */
  pings(ms: ReadonlyMap<string, number>): void;
  net(n: NetInfo | null): void;
  /** null: no room, no voices. Cheap to call every frame. */
  voice(v: VoiceState | null): void;
  /** Who is in the room, for the faders. */
  voicePeople(list: readonly PlayerInfo[], meId: string): void;
  /** Tab is held. */
  netOpen(on: boolean): void;
  /** The yard stands still until the Farmer is back. `mine`: that is you. null: it goes on. */
  hold(o: { seconds: number; farmerName: string; mine: boolean } | null): void;
  /** 0..1, or null to hide. */
  loading(p: number | null): void;
  /** Player arrived mid-round. null hides it. */
  waiting(seconds: number | null): void;
  /** Species picker during prep. null hides it. `helps`: bit mask of the species that could do something on your list. */
  picker(seconds: number | null, helps?: number): void;
  /** Farmer's darkroom. Opaque, hides the canvas completely. null opens the door. */
  darkroom(opts: { seconds: number; card: CardId | null; hiders: number; need: number; film: number; /** chores that win it for the hiders */ total: number } | null): void;
  /** One-sentence briefing for hiders at the start of prep. */
  brief(opts: { card: CardId | null; farmerName: string; need: number; film: number; total: number; /** your own list */ chores: readonly ChoreKind[] } | null): void;
  hud(state: HudState | null): void;
  /** `helps`: as in picker(), for the jobs that are still open. */
  wheelOpen(current: Species, blocks: readonly MorphBlock[], helps?: number): void;
  /** What stands in the way may change while the wheel is open. Cheap to call every frame. */
  wheelBlocks(current: Species, blocks: readonly MorphBlock[]): void;
  /** Mouse travel in px while the wheel is open. */
  wheelMove(dx: number, dy: number): void;
  /** Returns the chosen species, or null for the centre / a blocked slice. `cancel` closes it without a word. */
  wheelClose(cancel?: boolean): Species | null;
  /** Small instant photo slides out of the corner. */
  print(p: Print): void;
  /** Big "you have been photographed" moment for the victim. */
  exposed(p: Print): void;
  flash(): void;
  /** Farmer: a small blurred picture from trap camera i. null: it saw nothing but sky. */
  trap(i: number, image: HTMLCanvasElement | null): void;
  /** Hider or ghost: a job is done, or a part of it. */
  chore(k: ChoreKind, done: boolean): void;
  toast(key: ToastKey | 'saddle' | 'tower' | 'ghost' | 'morphSame' | 'morphCooldown' | 'morphBusy' | 'morphFit' | 'morphWater' | 'jammed' | 'echoSent' | 'cardUsed' | 'copied' | 'echoHold' | 'connBack' | 'hungry' | 'ateSame' | 'noGrain' | 'lastFilm' | 'moved', name?: string): void;
  /** The "reconnecting" banner. */
  offline(on: boolean): void;
  /** angle: 0 = ahead, +PI/2 = right, radians. near: 0..1. */
  cue(kind: CueKind, angle: number, near: number): void;
  reaction(from: string, index: number): void;
  results(r: ResultView | null): void;
  /** Ready marks and who may restart, updated while results are up. */
  resultsReady(opts: { canRematch: boolean; isHost: boolean; players: PlayerInfo[]; meId: string }): void;
  /** Pointer lock lost: show the "click to play" curtain. */
  paused(on: boolean): void;
  /** True while a text field or modal wants the keyboard. */
  readonly busy: boolean;
}

// ---------------------------------------------------------------- audio
export type Sfx =
  | 'chicken' | 'duck' | 'pig' | 'goat' | 'goose' | 'sheep' | 'buffalo' | 'dog' | 'cat' | 'rabbit' // species calls; a rabbit thumps
  | 'hybrid'                                        // morph call; opts.a / opts.b are the two species
  | 'growl' | 'bell' | 'shutter' | 'printOk' | 'printBad' | 'jam' | 'fixed' | 'focusTick' | 'focusLock' | 'dry'
  | 'hoof' | 'pad' | 'boots' | 'flap' | 'splash' | 'swim' | 'squelch' | 'skid'
  | 'peck' | 'root' | 'chew' | 'dip' | 'scratch' | 'preen' | 'roll' | 'thump' | 'startle'
  | 'hiss' | 'shake' | 'cud' | 'gulp' | 'pant' | 'lap' | 'lick' | 'nibble' | 'sniff'            // acts of the newer species
  | 'burrow'                                        // down a hole, or out of one
  | 'gnaw' | 'dig' | 'shove' | 'creak'              // short strokes, repeated while a job lasts; creak: it sticks
  | 'egg' | 'pluck' | 'snap' | 'topple' | 'jingle' | 'latch' | 'bubbles' | 'heap' | 'groan'     // what a finished job sounds like: nest, bed, rope, post, key, gate, lake, hole, wagon
  | 'ring' | 'flash' | 'knock' | 'mend'             // farm bell; trap camera goes off, is turned away, is put right
  | 'mount' | 'ladder' | 'bikeBell'
  | 'choreStep' | 'choreDone' | 'barUp'             // flat: part of a job, a whole one, somebody's job has moved the bar
  | 'grain' | 'spill' | 'burst' | 'sneeze' | 'hay' | 'whistle' | 'caught'
  | 'uiTick' | 'uiOpen' | 'uiGood' | 'uiBad' | 'countdown' | 'win' | 'lose' | 'stamp';
export interface SfxOpts { x?: number; y?: number; z?: number; gain?: number; rate?: number; a?: Species; b?: Species; /** 0..1 per-animal voice variation */ voice?: number }
export type AudioScene = 'menu' | 'yard' | 'darkroom' | 'results' | 'off';
export interface AudioApi {
  /** Call from the first user gesture. Safe to call repeatedly. */
  unlock(): void;
  volumes(s: Pick<Settings, 'master' | 'sfx' | 'ambience' | 'music'>): void;
  listener(x: number, y: number, z: number, yaw: number): void;
  /** Positional when x/z are given, otherwise flat. */
  play(name: Sfx, opts?: SfxOpts): void;
  /** Continuous positional source, created on first call. gain 0 silences it. */
  loop(key: string, name: 'cart' | 'jamWhirr' | 'water' | 'bike' | 'wagon', x: number, y: number, z: number, gain: number): void;
  scene(s: AudioScene): void;
}
