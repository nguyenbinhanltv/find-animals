// Wire format. Control messages are JSON; world snapshots are compact binary.
import type { AnimalBody, FarmerBody, GhostBody } from './body.ts';
import type { ChoreKind } from './chores.ts';
import type { Hap, HapKind } from './happenings.ts';
import type { Trace } from './props.ts';
import type { Season, SeasonPick } from './season.ts';
import { clamp, TAU } from './math.ts';
import type { Species } from './species.ts';

export const PROTOCOL = 7;
export type Role = 'hider' | 'farmer' | 'spectator' | 'waiting';
export type Phase = 'lobby' | 'loading' | 'prep' | 'hunt' | 'results';
export type CardId = 'echo' | 'entourage' | 'hayfever' | 'quickfix' | 'quitting' | 'bow';
export const HIDER_CARDS: readonly CardId[] = ['echo', 'entourage', 'hayfever'];
export const FARMER_CARDS: readonly CardId[] = ['quickfix', 'quitting', 'bow'];
/** What the host has chalked up by the gate. */
export interface Board {
  cards: boolean; events: boolean; voice: boolean;
  /** Whoever talks makes their animal mutter. */
  calling: boolean;
  /** Everybody farms once, then the points are added up. */
  match: boolean;
  /** Empty seats are taken by bots until there are so many at the table. 0 = no bots. */
  fill: number;
  /** One season for every round, or all four in turn. */
  season: SeasonPick;
}
export const BOARD: Board = { cards: true, events: true, voice: true, calling: true, match: true, fill: 0, season: 'turn' };
export const FILLS = [0, 4, 6, 8] as const;
export type Lang = 'vi' | 'en';

export interface PlayerInfo { id: string; name: string; host: boolean; connected: boolean; bot: boolean; ready: boolean; wins: number; /** In the yard this round, or waiting for the next. */ waiting: boolean; /** Seat number, by which voices are told apart. */ n: number }

// --- Client → server ---------------------------------------------------------
/** Input bits. `use`: paws busy (held), or the Farmer's hands (pressed). */
export const B = { run: 1, act1: 2, act2: 4, call: 8, aim: 16, shoot: 32, move: 64, use: 128 } as const;
export const INPUT_BITS = 256;
export interface InputMsg {
  t: 'i';
  /** sequence */ s: number;
  /** bits */ b: number;
  /** world move angle (atan2(mx, mz)) */ m: number;
  /** camera yaw / pitch */ y: number; p: number;
  /** the (fractional) tick the client was looking at */ v: number;
  /** species to morph into, -1 = none */ k: number;
}
export type ClientMsg =
  | { t: 'create'; name: string; v: number }
  /** `make`: this table existed a moment ago, on a server that has been replaced. Open it again if nobody has yet. */
  | { t: 'join'; code: string; name: string; v: number; make?: boolean }
  | { t: 'resume'; code: string; token: string; v: number }
  | InputMsg
  | { t: 'start' } | { t: 'loaded' } | { t: 'rematch' } | { t: 'swap' } | { t: 'lobby' } | { t: 'leave' }
  | { t: 'pick'; sp: Species }
  | { t: 'card'; x?: number; z?: number }
  | { t: 'grain'; x: number; z: number }
  | { t: 'react'; r: number }
  /** One of two pranks. */
  | { t: 'prank'; i: number }
  | { t: 'name'; name: string }
  /** The host changes one line on the board. */
  | { t: 'board'; b: Partial<Board> }
  /** Which of the two cards to keep. */
  | { t: 'keep'; i: number }
  | { t: 'ping'; c: number; /** the previous round trip, as the client measured it */ ms?: number };

/** Which way the keys pull, seen from behind: -1 left, 1 right. */
export function pullOf(m: InputMsg): number { const s = m.b & B.move ? Math.sin(m.m - m.y) : 0; return s < -0.5 ? 1 : s > 0.5 ? -1 : 0; }

// --- Server → client ---------------------------------------------------------
export interface PhaseMsg {
  t: 'phase'; phase: Phase; round: number;
  /** Server tick now / at which the phase ends (0 = open-ended). */
  tick: number; ends: number;
  /** How much of the farm is open. */
  yard: 0 | 1 | 2;
  /** What the year is doing. In the lobby: what it will be doing in the next round. */
  season: Season;
  /** Tick from which the cart clock counts. */
  epoch: number;
  hiders: number; left: number;
  /** Photos that win the round, and how many have been taken. */
  need: number; got: number;
  /** Frames left for mistakes, and at the start. */
  film: number; filmMax: number;
  /** The chore bar: jobs done and to do, all hiders together. The Farmer's copy runs a few seconds late. */
  done: number; total: number;
  /** The yard stands still because its Farmer is gone: seconds until it goes on or is given up. 0 = running. */
  pause: number;
  role: Role;
  farmer: string; farmerName: string;
  practice: boolean;
  /** Which round of once around the farm this is. null = just a round. */
  match: { n: number; of: number } | null;
}
export interface JobView { k: ChoreKind; /** ids of the places where it goes on */ at: number[]; left: number; of: number; done: boolean }
/** Only ever sent to its owner. */
export interface MeMsg {
  t: 'me';
  role: Role;
  /** Your own animal. Nobody else learns this. */
  animal: number;
  picked: boolean;
  card: CardId | null; cardUsed: boolean;
  /** Two cards of which one may be kept, until the hunt begins. */
  hand: [CardId, CardId] | null;
  hunger: 0 | 1 | 2;
  /** Food here: 0 none, 1 edible, 2 same spot as last time. */
  food: 0 | 1 | 2;
  jamUntil: number; /** full length of the current jam */ jamLen: number; shotAt: number; grainAt: number;
  /** When the next group portrait may be taken. */
  groupAt: number;
  entourage: number;
  /** A hider's own list. */
  jobs: JobView[];
  /** Two pranks to choose from, and until when. */
  prank: { a: HapKind; b: HapKind; until: number } | null;
}
export interface CamPose { x: number; y: number; z: number; yaw: number; pitch: number; fov: number }
export type WorldEvent =
  | { e: 'morph'; x: number; z: number; a: Species; b: Species }
  | { e: 'growl'; x: number; z: number }
  | { e: 'dust'; x: number; z: number; until: number }
  | { e: 'sneeze'; x: number; z: number }
  | { e: 'grain'; id: number; x: number; z: number; fx: number; fz: number; until: number }
  | { e: 'spill'; id: number; x: number; z: number; until: number }
  | { e: 'eaten'; id: number }
  | { e: 'bell'; i: number }
  | { e: 'quit'; x: number; z: number }
  | { e: 'fixed' }
  /** Something in the yard has changed for good. */
  | ({ e: 'trace' } & Trace)
  /** A trap camera goes off. */
  | { e: 'flash'; i: number }
  /** The day takes a turn. */
  | { e: 'hap'; h: Hap }
  /** Thunder. It pours from t to until, and little noises do not carry. */
  | { e: 'rain'; t: number; until: number }
  | { e: 'geese' }
  /** Somebody gets a red ribbon. id 0: it has come off, and lies there. */
  | { e: 'bow'; id: number; x: number; z: number; until: number }
  /** A click that is not about anybody in particular. */
  | { e: 'group'; x: number; z: number }
  /** What came of it. three: who is a blur in the picture. roll: n of them did not turn up. ufo: whom it has got. fox: whose feathers fly. */
  | { e: 'upshot'; k: HapKind; ids: number[]; n: number; of: number }
  | { e: 'shot'; ok: boolean; id: number; sp: Species; cam: CamPose; /** caption index */ c: number; name: string; left: number };

export interface PhotoAnimal { id: number; sp: Species; coat: number; size: number; x: number; y: number; z: number; yaw: number; act: number; actT: number; speed: number; mud: boolean; swim: boolean; mouth: number }
export interface PhotoRecord {
  kind: 'wrong' | 'caught' | 'survivor' | 'trap' | 'group';
  cam: CamPose; tick: number; epoch: number;
  subject: number; animals: PhotoAnimal[];
  /** Released only after the round. */
  labels: { id: number; name: string }[];
  sp: Species; c: number;
}
export interface DuelState { done: number; runs: { farmer: string; name: string; /** ms from hunt start, or null for an escape */ ms: number | null }[]; winner: string | null; draw: boolean }
/** Somebody was the most of something. */
export type PrizeKind = 'extra' | 'busy' | 'quick' | 'loud' | 'runner' | 'statue' | 'hungry';
export interface Prize { k: PrizeKind; name: string; n: number }
export interface Score { id: string; name: string; bot: boolean; /** this round */ add: number; /** so far */ total: number }
export interface ResultMsg {
  t: 'result'; winner: 'farmer' | 'hiders';
  /** What ended it: enough photos, the clock, the last frame, all chores done, or nobody left to look for. */
  why: 'photos' | 'time' | 'film' | 'chores' | 'empty';
  need: number; got: number;
  farmer: string; farmerName: string;
  caught: { name: string; ms: number; sp: Species; gone: boolean }[];
  free: { name: string; sp: Species }[];
  shots: number; misses: number;
  done: number; total: number;
  photo: PhotoRecord | null;
  /** The evening's pictures in order, with the names of those who were in them unnoticed. */
  strip: PhotoRecord[];
  scores: Score[]; prizes: Prize[];
  /** The last round of once around the farm has just been played. */
  final: boolean;
  duel: DuelState | null;
}
export type ServerMsg =
  | { t: 'welcome'; id: string; code: string; token: string; practice: boolean }
  /** `next`: the season of the round to come. */
  | { t: 'players'; list: PlayerInfo[]; board: Board; next: Season }
  /** Round-trip times in ms, in the lobby only: a slow line next to an animal that hesitates would be a confession. */
  | { t: 'pings'; list: [id: string, ms: number][] }
  /** This server is being replaced. Reload, and meet again under the same code. */
  | { t: 'move' }
  | PhaseMsg | MeMsg | ResultMsg
  | { t: 'ev'; k: number; list: WorldEvent[] }
  | { t: 'picked'; n: number }
  | { t: 'react'; from: string; r: number }
  | { t: 'toast'; key: ToastKey; name?: string }
  | { t: 'tags'; list: { id: number; name: string }[] }
  /** To the Farmer: what trap camera i saw. null = nothing but sky, somebody has turned it. */
  | { t: 'trap'; i: number; photo: PhotoRecord | null }
  /** To the Farmer: so many in this picture, and so many of them are people. */
  | { t: 'group'; of: number; n: number; photo: PhotoRecord }
  /** To a hider: a job, or a part of it, is done. */
  | { t: 'chore'; k: ChoreKind; done: boolean }
  | { t: 'pong'; c: number }
  | { t: 'err'; key: ErrKey };
export type ToastKey = 'moving' | 'joined' | 'left' | 'dropped' | 'back' | 'voidFarmer' | 'voidEmpty' | 'cardFail' | 'echoFar' | 'noFriends' | 'noJam' | 'sameFood' | 'noBow' | 'fewSitters' | 'lastFrame' | 'newHost' | 'needPlayers' | 'autoPick';
export type ErrKey = 'noRoom' | 'full' | 'badName' | 'version' | 'expired' | 'busy' | 'kicked';

// --- Snapshots ----------------------------------------------------------------
export interface SnapAnimal {
  id: number; sp: Species; coat: number; size: number;
  x: number; y: number; z: number; yaw: number; speed: number;
  act: number; actT: number; call: number;
  /** Ticks left of a murmur: the mouth moves, and it is heard close by. Every animal does it, talking people more. */
  hush: number;
  mud: boolean; swim: boolean;
  /** 1 = a stick, 2 = the key. */
  mouth: number;
}
export interface SnapFarmer { x: number; z: number; yaw: number; pitch: number; speed: number; aim: boolean; jam: boolean; throwT: number; ride: boolean; /** metres up the tower */ up: number }
export interface Snapshot {
  tick: number;
  /** Last input consumed for the recipient, and how many wait in its queue. */
  ack: number; queue: number;
  farmer: SnapFarmer | null;
  /** Over the wire: only those with news for this recipient (see gate.ts). */
  animals: SnapAnimal[];
  selfAnimal: AnimalBody | null;
  selfFarmer: FarmerBody | null;
  selfGhost: GhostBody | null;
  /** Farmer only: focus target and progress. */
  focusId: number; focusT: number;
}

const MAX = 4096;
const buf = new ArrayBuffer(MAX);
const dv = new DataView(buf);
const ANIMAL_F: readonly (keyof AnimalBody)[] = ['x', 'y', 'z', 'yaw', 'speed', 'vx', 'vz', 'vy', 'hx', 'hy', 'hz', 'tx', 'ty', 'tz'];
const ANIMAL_I: readonly (keyof AnimalBody)[] = ['sp', 'act', 'actT', 'call', 'idle', 'lock', 'then', 'morphCd', 'morphTo', 'mud', 'work', 'workT', 'pulled', 'mouth', 'mouthT'];

/** Steps per metre: 2 mm, and room for 65 m either way from the middle of the yard. */
const XZ = 500;

const angle = (a: number): number => Math.round((((a % TAU) + TAU) % TAU) / TAU * 65535) & 65535;
const unangle = (u: number): number => { const a = (u / 65535) * TAU; return a > Math.PI ? a - TAU : a; };

export function encodeSnapshot(s: Snapshot): Uint8Array {
  let o = 0;
  const u8 = (v: number): void => { dv.setUint8(o, clamp(Math.round(v), 0, 255)); o += 1; };
  const u16 = (v: number): void => { dv.setUint16(o, clamp(Math.round(v), 0, 65535)); o += 2; };
  const i16 = (v: number): void => { dv.setInt16(o, clamp(Math.round(v), -32768, 32767)); o += 2; };
  const u32 = (v: number): void => { dv.setUint32(o, v); o += 4; };
  const f64 = (v: number): void => { dv.setFloat64(o, v); o += 8; };
  u8(1); u32(s.tick); u32(s.ack); u8(s.queue);
  u8((s.farmer ? 1 : 0) | (s.selfAnimal ? 2 : 0) | (s.selfFarmer ? 4 : 0) | (s.selfGhost ? 8 : 0));
  if (s.farmer) {
    const f = s.farmer;
    i16(f.x * XZ); i16(f.z * XZ); u16(angle(f.yaw)); i16(f.pitch * 10000); u8(f.speed * 30);
    u8((f.aim ? 1 : 0) | (f.jam ? 2 : 0) | (f.ride ? 4 : 0)); u8(f.throwT); u8(f.up * 60);
  }
  u8(s.animals.length);
  for (const a of s.animals) {
    u8(a.id); u8(a.sp | (a.coat << 4) | (a.mud ? 64 : 0) | (a.swim ? 128 : 0)); u8((a.size - 0.8) * 500);
    i16(a.x * XZ); i16(a.z * XZ); u8((a.y + 1) * 60); u16(angle(a.yaw)); u8(a.speed * 40);
    u8(a.act | (a.mouth << 5)); u8(a.actT); u8(a.call || (a.hush && (128 | a.hush)));
  }
  if (s.selfAnimal) {
    for (const k of ANIMAL_F) f64(s.selfAnimal[k] as number);
    for (const k of ANIMAL_I) u16(s.selfAnimal[k] as number);
    u8(s.selfAnimal.swim ? 1 : 0);
  }
  if (s.selfFarmer) {
    const f = s.selfFarmer;
    f64(f.x); f64(f.z); f64(f.vx); f64(f.vz); f64(f.yaw); f64(f.pitch); f64(f.up); u8((f.aim ? 1 : 0) | (f.ride ? 2 : 0) | (f.held ? 4 : 0) | ((f.climb + 1) << 3));
    u8(s.focusId); u8(s.focusT);
  }
  if (s.selfGhost) { const g = s.selfGhost; f64(g.x); f64(g.z); f64(g.yaw); u16(g.work); u16(g.workT); u8(g.pulled); }
  return new Uint8Array(buf.slice(0, o));
}

export function decodeSnapshot(data: ArrayBuffer | Uint8Array): Snapshot {
  const v = data instanceof Uint8Array ? new DataView(data.buffer, data.byteOffset, data.byteLength) : new DataView(data);
  let o = 0;
  const u8 = (): number => v.getUint8(o++);
  const u16 = (): number => { o += 2; return v.getUint16(o - 2); };
  const i16 = (): number => { o += 2; return v.getInt16(o - 2); };
  const u32 = (): number => { o += 4; return v.getUint32(o - 4); };
  const f64 = (): number => { o += 8; return v.getFloat64(o - 8); };
  u8();
  const s: Snapshot = { tick: u32(), ack: u32(), queue: u8(), farmer: null, animals: [], selfAnimal: null, selfFarmer: null, selfGhost: null, focusId: 0, focusT: 0 };
  const flags = u8();
  if (flags & 1) {
    const x = i16() / XZ, z = i16() / XZ, yaw = unangle(u16()), pitch = i16() / 10000, speed = u8() / 30, b = u8();
    s.farmer = { x, z, yaw, pitch, speed, aim: !!(b & 1), jam: !!(b & 2), ride: !!(b & 4), throwT: u8(), up: u8() / 60 };
  }
  for (let n = u8(); n > 0; n--) {
    const id = u8(), k = u8(), size = 0.8 + u8() / 500, a: SnapAnimal = {
      id, sp: (k & 15) as Species, coat: (k >> 4) & 3, mud: !!(k & 64), swim: !!(k & 128), size,
      x: i16() / XZ, z: i16() / XZ, y: u8() / 60 - 1, yaw: unangle(u16()), speed: u8() / 40, act: u8(), actT: u8(), call: u8(), hush: 0, mouth: 0,
    };
    a.mouth = a.act >> 5; a.act &= 31;
    if (a.call & 128) { a.hush = a.call & 127; a.call = 0; }
    s.animals.push(a);
  }
  if (flags & 2) {
    const b: Record<string, number | boolean> = {};
    for (const k of ANIMAL_F) b[k] = f64();
    for (const k of ANIMAL_I) b[k] = u16();
    b.swim = u8() === 1;
    s.selfAnimal = b as unknown as AnimalBody;
  }
  if (flags & 4) {
    s.selfFarmer = { x: f64(), z: f64(), vx: f64(), vz: f64(), yaw: f64(), pitch: f64(), up: f64(), aim: false, ride: false, held: false, climb: 0 };
    const b = u8(), f = s.selfFarmer; f.aim = !!(b & 1); f.ride = !!(b & 2); f.held = !!(b & 4); f.climb = (b >> 3) - 1;
    s.focusId = u8(); s.focusT = u8();
  }
  if (flags & 8) s.selfGhost = { x: f64(), z: f64(), yaw: f64(), work: u16(), workT: u16(), pulled: u8() };
  return s;
}
