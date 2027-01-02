// One table of friends: who is here, whose turn it is, which phase we are in.
// Transport-agnostic: the Node server and the in-browser practice mode both run this class.
import {
  BAR_EVERY, LOBBY_NPCS, MAX_PLAYERS, MIN_PLAYERS, NAME_MAX, PICK_TICKS, PREP_TICKS, READY_TIMEOUT, RECONNECT_MS, REMATCH_AUTO_TICKS, RESUME_TICKS,
  sizeRule, T, TICK_RATE, type SizeRule,
} from './constants.ts';
import { BotFarmer, HiderMind } from './bots.ts';
import { Gate } from './gate.ts';
import { getMap, LOBBY_SPAWN, type Yard } from './map.ts';
import { clamp, Rng, type Seed } from './math.ts';
import {
  BOARD, encodeSnapshot, FARMER_CARDS, FILLS, HIDER_CARDS, INPUT_BITS, type Board, type ClientMsg, type Prize, type PrizeKind, type Score, type DuelState, type ErrKey, type InputMsg, type Phase, type PhaseMsg,
  type PlayerInfo, type ResultMsg, type Role, type ServerMsg, type ToastKey,
} from './protocol.ts';
import { CHORE_WHO, lesson } from './chores.ts';
import { EASY_HAPS, HAPS, type HapKind } from './happenings.ts';
import { huntFor, isPick, RULES, seasonAt, type Season, type SeasonRules } from './season.ts';
import { ALL_SPECIES, type Species } from './species.ts';
import { CH, channel, type Channel } from './voice.ts';
import { World, type Actor } from './world.ts';

/** `snap` answers false when the line was too full to take it. */
export interface Link { send(m: ServerMsg): void; snap(b: Uint8Array): boolean | void }

/** What one round says about the rules. Nothing in it says who played. */
export interface RoundReport {
  season: Season; players: number; farmer: 'won' | 'lost'; why: ResultMsg['why']; seconds: number;
  need: number; got: number; left: number; done: number; total: number; shots: number; misses: number; film: number;
  /** Seconds at which hiders were photographed. */
  caughtAt: number[];
  /** As what they were photographed. */
  caughtAs: Species[]; freeAs: Species[];
  cards: { card: string; used: boolean }[];
  drops: number; pausedSeconds: number;
}

export interface Player {
  id: string; token: string; name: string; bot: boolean;
  link: Link | null;
  /** Room clock at which a silent seat is given up; 0 = connected. */
  dropAt: number;
  wins: number; farmed: number;
  ready: boolean; loaded: boolean;
  /** Arrived mid-round. */
  waiting: boolean;
  lastMe: string; lastRoster: string;
  reactAt: number;
  /** Round trip in ms as the server sees it. */
  ping: number;
  /** What this client has been told about the animals. */
  gate: Gate;
  /** Seat number. */
  n: number;
}

const BOT_NAMES = ['Bác Tư', 'Cô Ba', 'Chú Sáu', 'Dì Út', 'Cậu Năm', 'Thím Bảy', 'Anh Hai', 'Ông Tám', 'Bà Chín'];
const RECONNECT_TICKS = T(RECONNECT_MS / 1000);

export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // Control characters, bidi overrides and zero-width tricks have no place on a photo.
  return raw.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
}

export class Room {
  readonly players: Player[] = [];
  phase: Phase = 'lobby';
  round = 0;
  world: World;
  /** Ticks since the room opened; never resets. */
  clock = 0;
  ends = 0;
  result: ResultMsg | null = null;
  private duel: DuelState | null = null;
  private duelPair = '';
  private readonly rng: Rng;
  private farmerId = '';
  private lastFarmer = '';
  private huntFrom = 0;
  private botFarmer: BotFarmer | null = null;
  private seq = 0;
  private idleReady = 0;
  private rule: SizeRule = sizeRule(2);
  /** What the host allows. */
  readonly board: Board = { ...BOARD };
  /** How often the year has turned, and what it was when this round began. */
  private turn = 0; private season: Season = seasonAt(0);
  /** The season of the round to come. Both legs of a duel are played in the same one, or the times say nothing. */
  get next(): Season { return this.again ? this.season : this.board.season === 'turn' ? seasonAt(this.turn) : this.board.season; }
  /** The coming round is the second leg of a duel: still the same two, and nobody else at the table. */
  private get again(): boolean { const on = this.players.filter((p) => !p.bot && p.link); return this.duel?.done === 1 && on.length === 2 && this.board.fill <= 2 && on.map((p) => p.id).sort().join('|') === this.duelPair; }
  /** Practice goes on where it left off in the year. */
  from(turn: number): void { this.turn = turn; this.season = seasonAt(turn); }
  get voice(): boolean { return this.board.voice; }
  /** Once around the farm: which round, of how many, who has had the camera, and who has how many points. It is over when somebody has won it. */
  private match: { n: number; of: number } | null = null;
  private readonly turns = new Set<string>(); private over = false;
  /** Bots who have points in a match that goes on after a round was called off. They get their chairs back. */
  private spare: Player[] = [];
  private readonly points = new Map<string, number>();
  private readonly most = new Map<string, { name: string; stats: Record<PrizeKind, number> }>();
  /** The Farmer's line is down and the yard waits. */
  paused = false;
  private pauseLeft = 0; private resumeAt = 0; private pausedFor = 0;
  private drops = 0;
  /** The chore bar as the Farmer knows it: some seconds old. */
  private slate = { done: 0, total: 0 };
  /** Called after every real round. */
  report: ((r: RoundReport) => void) | null = null;
  /** For practice rooms. */
  private practiceRole: 'hider' | 'farmer';

  constructor(readonly code: string, seed: Seed, readonly practice: 'hider' | 'farmer' | null = null, private readonly mkToken: () => string = () => String(Math.random()), private readonly forced?: { yard?: Yard; npcs?: number; season?: Season; rules?: SeasonRules }) {
    this.rng = new Rng(seed);
    this.practiceRole = practice ?? 'hider';
    this.world = this.lobbyWorld();
  }

  // ------------------------------------------------------------ people
  get humans(): Player[] { return this.players.filter((p) => !p.bot); }
  private get seated(): Player[] { return this.players.filter((p) => !p.waiting); }
  get host(): Player | undefined { return this.players.find((p) => !p.bot && p.link) ?? this.players.find((p) => !p.bot); }
  get empty(): boolean { return !this.players.some((p) => !p.bot); }
  get running(): boolean { return this.phase === 'loading' || this.phase === 'prep' || this.phase === 'hunt'; }

  join(name: string, link: Link): Player | ErrKey {
    const clean = cleanName(name);
    if (!clean) return 'badName';
    if (this.humans.length >= MAX_PLAYERS) return 'full';
    const taken = new Set(this.players.map((p) => p.name.toLowerCase()));
    let nick = clean;
    for (let n = 2; taken.has(nick.toLowerCase()); n++) nick = `${clean.slice(0, NAME_MAX - 3)} ${n}`;
    const p = this.seat(nick, link, false);
    p.waiting = this.phase !== 'lobby';
    // A newcomer does not jump the farmer queue, nor wait behind a long history.
    p.farmed = Math.min(...this.players.filter((o) => o !== p && !o.bot).map((o) => o.farmed), Infinity);
    if (!Number.isFinite(p.farmed)) p.farmed = 0;
    link.send({ t: 'welcome', id: p.id, code: this.code, token: p.token, practice: !!this.practice });
    if (this.phase === 'lobby') this.enterLobby(p);
    this.sync(p); this.roster(); this.toast('joined', p.name, p);
    return p;
  }

  private seat(name: string, link: Link | null, bot: boolean): Player {
    const p: Player = { id: `p${++this.seq}`, token: this.mkToken(), name, bot, link, dropAt: 0, wins: 0, farmed: 0, ready: false, loaded: bot, waiting: false, lastMe: '', lastRoster: '', reactAt: 0, ping: 0, gate: new Gate(), n: 0 };
    while (this.players.some((q) => q.n === p.n)) p.n++;
    this.players.push(p);
    return p;
  }

  /** Nothing is lost if everybody gets up now. */
  get movable(): boolean { return this.phase === 'lobby' || this.phase === 'loading' || (this.phase === 'results' && this.world.tick >= this.ends + T(8)); }
  announce(key: ToastKey): void { if (!this.movable) this.toast(key); }

  /** Same person, new socket. Never a second body, never a second card. */
  resume(token: string, link: Link): Player | null {
    const p = this.players.find((q) => !q.bot && q.token === token);
    if (!p) return null;
    const old = p.link;
    p.link = link; p.dropAt = 0; p.lastMe = p.lastRoster = ''; p.gate.clear();
    if (old && old !== link) old.send({ t: 'err', key: 'kicked' });
    this.world.away(p.id, false); this.world.resetInput(p.id);
    if (this.paused && p.id === this.farmerId && !old) { this.resumeAt = this.clock + RESUME_TICKS; this.phaseAll(p); }
    link.send({ t: 'welcome', id: p.id, code: this.code, token: p.token, practice: !!this.practice });
    this.sync(p); this.roster();
    if (!old) this.lineToast('back', p);
    return p;
  }

  /** Socket closed. The seat is kept for a while. */
  detach(p: Player, link: Link): void {
    if (p.link !== link) return;
    p.link = null; p.dropAt = this.clock + RECONNECT_TICKS;
    if (this.running) this.drops++;
    // One person may not stop everybody else for longer than this in one round.
    if (this.phase === 'hunt' && p.id === this.farmerId) p.dropAt = this.clock + Math.max(T(2), this.pauseLeft);
    this.world.away(p.id, true);
    this.lineToast('dropped', p); this.roster();
  }

  /** The line is still open but nothing comes through it. */
  silent(p: Player, on: boolean): void { if (p.link && this.running && p.id !== this.farmerId) this.world.away(p.id, on); }
  private latency(p: Player, ms: number): void { p.ping = Math.round(p.ping ? p.ping * 0.6 + ms * 0.4 : ms); }

  leave(p: Player): void { p.link = null; this.expire(p); }

  private expire(p: Player): void {
    const i = this.players.indexOf(p);
    if (i < 0) return;
    this.players.splice(i, 1);
    this.toast('left', p.name);
    if (this.running && p.id === this.farmerId) { this.voidRound('voidFarmer'); this.roster(); return; }
    if (this.running && !p.waiting) {
      this.world.forfeit(p.id);
      if (this.phase === 'hunt') { this.phaseAll(); this.judge(); }
      else if (!this.seated.some((q) => q.id !== this.farmerId)) this.voidRound('voidEmpty');
    } else { this.world.remove(p.id); if (this.phase === 'lobby') this.tags(); }
    this.roster();
  }

  private voidRound(why: ToastKey): void {
    const f = this.players.find((p) => p.id === this.farmerId);
    if (f) f.farmed--;
    // It did not count, so it is played again. What the others have collected stays theirs.
    const m = this.match && this.match.n > 1 ? { ...this.match, n: this.match.n - 1 } : null;
    this.round--;
    this.toLobby(m); this.toast(why);
  }

  // ------------------------------------------------------------ messages
  handle(p: Player, m: ClientMsg): void {
    if (this.paused && (m.t === 'i' || m.t === 'card' || m.t === 'grain')) return;
    switch (m.t) {
      // Behind the results nobody moves, but inputs are still acknowledged.
      case 'i': if (validInput(m) && !p.waiting) this.world.input(p.id, this.phase === 'results' ? { ...m, b: 0, k: -1 } : m); break;
      case 'loaded': p.loaded = true; break;
      case 'start': if (this.phase === 'lobby' && p === this.host) this.start(); break;
      case 'rematch': if (this.phase === 'results' && (this.canRematch || this.practice)) { if (p === this.host) this.start(); else { p.ready = true; this.roster(); } } break;
      case 'swap': if (this.practice && this.phase === 'results') { this.practiceRole = this.practiceRole === 'hider' ? 'farmer' : 'hider'; this.start(); } break;
      case 'lobby': if (this.phase === 'results' && p === this.host) this.toLobby(); break;
      case 'leave': this.leave(p); break;
      case 'pick': {
        const a = this.world.actors.get(p.id);
        if (this.phase === 'prep' && a && a.role === 'hider' && !a.animal && ALL_SPECIES.includes(m.sp)) this.place(a, m.sp);
        break;
      }
      case 'card': this.world.useCard(p.id, m.x, m.z); break;
      case 'prank': if (m.i === 0 || m.i === 1) this.world.prank(p.id, m.i); break;
      case 'grain': if (Number.isFinite(m.x) && Number.isFinite(m.z)) this.world.grain(p.id, m.x, m.z); break;
      case 'react': {
        // Only the audience sees the audience.
        if (this.role(p) !== 'spectator' || !Number.isInteger(m.r) || m.r < 0 || m.r > 5 || this.clock < p.reactAt) return;
        p.reactAt = this.clock + T(0.6);
        for (const q of this.players) if (this.role(q) === 'spectator') q.link?.send({ t: 'react', from: p.name, r: m.r });
        break;
      }
      case 'name': { const n = cleanName(m.name); if (n && this.phase === 'lobby') { p.name = n; const a = this.world.actors.get(p.id); if (a) a.name = n; this.roster(); this.tags(); } break; }
      case 'board': if (p === this.host && !this.running && m.b && typeof m.b === 'object') { this.chalk(m.b); this.roster(); } break;
      case 'keep': if (this.phase === 'prep' || this.phase === 'loading') this.world.keep(p.id, m.i); break;
      case 'ping': if (Number.isFinite(m.c)) p.link?.send({ t: 'pong', c: m.c }); if (Number.isFinite(m.ms)) this.latency(p, clamp(m.ms!, 1, 9999)); break;
    }
  }

  private chalk(b: Partial<Board>): void {
    for (const k of ['cards', 'events', 'voice', 'calling', 'match'] as const) if (typeof b[k] === 'boolean') this.board[k] = b[k];
    if (FILLS.includes(b.fill as 0)) this.board.fill = b.fill!;
    if (isPick(b.season)) this.board.season = b.season;
    this.world.calling = this.board.calling;
  }

  role(p: Player): Role {
    const a = this.world.actors.get(p.id);
    if (!a || p.waiting) return 'waiting';
    if (a.role === 'farmer') return 'farmer';
    return a.caughtAt >= 0 ? 'spectator' : 'hider';
  }

  // ------------------------------------------------------------ voices
  /** May `to` hear `from` right now, and how? */
  hears(from: Player, to: Player): Channel { return !this.voice || from === to ? CH.none : channel(this.phase, this.hiders === 1, this.role(from), this.role(to)); }
  /** Talking is calling: the animal of somebody who speaks moves its mouth. */
  speaks(p: Player): void { this.world.talk(p.id); }

  // ------------------------------------------------------------ phases
  private lobbyWorld(): World {
    const w = new World(getMap(1), this.rng.fork());
    w.freeMorph = true; w.epoch = 0; w.calling = this.board.calling; w.populate(LOBBY_NPCS);
    return w;
  }
  private enterLobby(p: Player): void {
    const a = this.world.addActor(p.id, p.name, 'hider', p.bot);
    this.world.spawn(a, this.rng.pick(ALL_SPECIES), LOBBY_SPAWN);
    a.jobs = lesson(this.world.map, this.rng, a.animal!.b.x, a.animal!.b.z);
    this.tags();
  }
  toLobby(keep: { n: number; of: number } | null = null): void {
    this.phase = 'lobby'; this.ends = 0; this.result = null; this.match = keep; if (!keep) { this.turns.clear(); this.points.clear(); this.most.clear(); } this.botFarmer = null; this.farmerId = ''; this.paused = false;
    this.world = this.lobbyWorld();
    this.spare = [];
    for (let i = this.players.length - 1; i >= 0; i--) if (this.players[i].bot) { const [b] = this.players.splice(i, 1); if (keep) this.spare.push(b); }
    for (const p of this.players) { p.waiting = false; p.ready = false; p.lastMe = ''; this.enterLobby(p); }
    this.phaseAll(); this.tags(); this.roster();
  }

  start(): boolean {
    if (this.running) return false;
    if (this.practice) this.fillBots(4); else this.seatBots();
    const here = this.players.filter((p) => p.bot || p.link);
    if (here.length < MIN_PLAYERS || !here.some((p) => !p.bot)) { if (this.phase === 'results') this.toLobby(this.over ? null : this.match); this.toast('needPlayers'); return false; }
    this.round++; this.result = null; this.idleReady = 0; this.paused = false; this.pausedFor = this.drops = 0; this.pauseLeft = RECONNECT_TICKS;
    for (const p of this.players) { p.waiting = !here.includes(p); p.ready = false; p.loaded = p.bot; p.lastMe = ''; }

    // As many rounds as it takes until everybody here has farmed. Nobody is sent home without the prizes because others have left.
    // A dropped line is no reason to forget all that, nor to leave somebody out who was on the way back when the prizes came.
    const people = here.filter((p) => !p.bot), owed = people.some((p) => this.points.has(p.id) && !this.turns.has(p.id));
    const walking = this.board.match && !this.practice && !!this.match && (!this.over || owed) && this.humans.length > 1;
    if (!walking && here.length === 2 && !this.practice && !here.some((p) => p.bot)) {
      const pair = here.map((p) => p.id).sort().join('|');
      if (!this.duel || this.duelPair !== pair || this.duel.done >= 2) { this.duel = { done: 0, runs: [], winner: null, draw: false }; this.duelPair = pair; }
    } else this.duel = null;
    if (!walking) { this.turns.clear(); this.points.clear(); this.most.clear(); this.over = false; this.match = this.board.match && !this.practice && !this.duel && people.length > 1 ? { n: 0, of: 0 } : null; }
    const farmer = this.chooseFarmer(here);
    farmer.farmed++; this.farmerId = this.lastFarmer = farmer.id;
    if (this.match) { const n = this.match.n + 1; this.match = { n, of: n + this.humans.filter((p) => p !== farmer && !this.turns.has(p.id)).length }; this.over = false; }
    this.season = this.forced?.season ?? this.next;
    const rules = this.forced?.rules ?? RULES[this.season], size = sizeRule(here.length), rule = (this.rule = { ...size, huntTicks: huntFor(size.huntTicks, rules) }), w = (this.world = new World(getMap(this.forced?.yard ?? rule.yard, rules.piles), this.rng.fork(), this.season, rules));
    w.populate(this.forced?.npcs ?? rule.npcs);
    for (const p of here) {
      w.addActor(p.id, p.name, p === farmer ? 'farmer' : 'hider', p.bot, rule.film);
      if (this.board.cards) w.dealCards(p.id, p === farmer ? FARMER_CARDS : HIDER_CARDS);
    }
    w.calling = this.board.calling;
    w.share = this.haps.length ? rule.busy : rule.calm; w.deal(rule.chores); this.slate = w.bar();
    w.onCaught = w.onMiss = () => { this.phaseAll(); this.judge(); };
    // Whoever has the late copy of the bar must not even get a letter now: its postmark would say when.
    w.onChore = () => { for (const p of this.players) if (!this.late(p)) p.link?.send(this.phaseFor(p)); this.judge(); };
    this.botFarmer = farmer.bot ? new BotFarmer(this.rng.fork(1e9), 'observe', rule.huntTicks, rule.film, rules) : null;

    this.phase = 'loading'; this.ends = w.tick + READY_TIMEOUT;
    this.phaseAll(); this.roster();
    return true;
  }

  /** Everybody farms once before anybody farms twice. */
  private chooseFarmer(here: Player[]): Player {
    if (this.practice) return here.find((p) => p.bot === (this.practiceRole === 'hider')) ?? here[0];
    // The second half of a duel always belongs to the other one.
    const first = this.duel?.runs[0]?.farmer, other = first && here.find((p) => p.id !== first);
    if (other) return other;
    // Bots hide. Only somebody who is alone with them gets one as the Farmer, every other time.
    const people = here.filter((p) => !p.bot);
    if (people.length === 1 && this.lastFarmer === people[0].id) return this.rng.pick(here.filter((p) => p.bot));
    const left = this.match ? people.filter((p) => !this.turns.has(p.id)) : [], all = left.length ? left : people;
    const min = Math.min(...all.map((p) => p.farmed));
    const due = all.filter((p) => p.farmed === min);
    const fresh = due.filter((p) => p.id !== this.lastFarmer);
    return this.rng.pick(fresh.length ? fresh : due);
  }

  private fillBots(to: number): void {
    const taken = new Set(this.players.map((p) => p.name)), names = this.rng.shuffle(BOT_NAMES.filter((n) => !taken.has(n)));
    while (this.players.length < to && this.spare.length) { const b = this.spare.pop()!; if (taken.has(b.name)) continue; taken.add(b.name); names.splice(names.indexOf(b.name), 1); b.n = 0; while (this.players.some((q) => q.n === b.n)) b.n++; this.players.push(b); }
    while (this.players.length < to && names.length) this.seat(names.pop()!, null, true);
  }
  /** As many bots as there are empty chairs, no more. People come first. */
  private seatBots(): void {
    const people = this.players.filter((p) => !p.bot && p.link).length, want = Math.max(0, this.board.fill - people);
    for (let i = this.players.length - 1, n = this.players.filter((p) => p.bot).length; i >= 0 && n > want; i--) if (this.players[i].bot) { this.players.splice(i, 1); n--; }
    if (want) this.fillBots(this.players.filter((p) => !p.bot && !p.link).length + people + want);
  }

  private place(a: Actor, sp: Species): void {
    const mind = a.bot ? new HiderMind(this.rng.fork(1e9)) : null;
    if (mind) mind.useCard = (x, z) => this.world.useCard(a.pid, x, z);
    this.world.spawn(a, sp, undefined, mind);
  }

  private stepPhase(): void {
    const w = this.world;
    switch (this.phase) {
      case 'loading':
        if (w.tick >= this.ends || this.players.every((p) => p.loaded || p.waiting || !p.link)) { this.phase = 'prep'; this.ends = w.tick + PREP_TICKS; this.phaseAll(); }
        break;
      case 'prep': {
        const since = PREP_TICKS - (this.ends - w.tick);
        for (const a of w.actors.values()) {
          if (a.role !== 'hider' || a.animal || a.caughtAt >= 0) continue;
          if (a.bot ? since > T(1) && this.rng.chance(0.05) : since >= PICK_TICKS) { this.place(a, this.costume(a)); if (!a.bot) this.players.find((p) => p.id === a.pid)?.link?.send({ t: 'toast', key: 'autoPick' }); }
        }
        if (w.tick >= this.ends) {
          for (const a of w.actors.values()) if (a.role === 'hider' && !a.animal && a.caughtAt < 0) this.place(a, this.costume(a));
          w.startHunt(this.rule.huntTicks, this.haps);
          this.phase = 'hunt'; this.huntFrom = w.tick; this.ends = w.tick + this.rule.huntTicks;
          this.phaseAll();
          this.judge();
        }
        break;
      }
      case 'hunt':
        if ((w.tick - this.huntFrom) % BAR_EVERY === 0) { const b = w.bar(); if (b.done !== this.slate.done || b.total !== this.slate.total) { this.slate = b; for (const p of this.players) if (this.late(p)) p.link?.send(this.phaseFor(p)); } }
        // Sitting still is no way to win: when the day is over and the chores are not done, somebody has to explain that to the Farmer.
        if (w.tick >= this.ends) this.finish('farmer', 'time');
        break;
      case 'results':
        if (this.canRematch && !this.practice) {
          const guests = this.players.filter((p) => p.link && !p.waiting && p !== this.host);
          if (guests.length && guests.every((p) => p.ready)) { if (++this.idleReady >= REMATCH_AUTO_TICKS) this.start(); } else this.idleReady = 0;
        }
        break;
    }
  }
  /** The first round of an evening is complicated enough. */
  private get haps(): readonly HapKind[] { return !this.board.events ? [] : this.round <= 1 && !this.practice ? EASY_HAPS : HAPS; }
  /** Something that the first job on the list needs. */
  private costume(a: Actor): Species { const j = a.jobs.find((q) => q.k !== 'bells'), fit = j ? ALL_SPECIES.filter((s) => CHORE_WHO[j.k] & (1 << s)) : ALL_SPECIES; return this.rng.pick(fit); }
  /** Whose chore bar lags behind: the Farmer, and those who might tell. */
  private late(p: Player): boolean { const r = this.role(p); return r === 'farmer' || r === 'waiting'; }
  /** The photo gets its moment before anyone can hurry on. */
  get canRematch(): boolean { return this.phase === 'results' && this.world.tick >= this.ends; }

  /** People who went home cannot be photographed any more, so the goal never asks for more than are here. */
  private get need(): number { return Math.min(this.rule.need, this.world.got() + this.world.left()); }
  private judge(): void {
    const w = this.world, b = w.bar();
    if (w.left() === 0 && w.got() === 0) this.finish('farmer', 'empty');
    else if (w.got() >= this.need) this.finish('farmer', 'photos');
    else if (b.total > 0 && b.done >= b.total) this.finish('hiders', 'chores');
    else if (w.farmer && w.farmer.film <= 0) this.finish('hiders', 'film');
  }

  private finish(winner: 'farmer' | 'hiders', why: ResultMsg['why']): void {
    if (this.phase !== 'hunt') return;
    const w = this.world, hiders = [...w.actors.values()].filter((a) => a.role === 'hider');
    const ms = (t: number): number => Math.max(0, Math.round(((t - this.huntFrom) / TICK_RATE) * 1000));
    const f = this.players.find((p) => p.id === this.farmerId);
    const fa = w.farmer!;
    for (const p of this.players) { const a = w.actors.get(p.id); if (a && (a.role === 'farmer') === (winner === 'farmer')) p.wins++; }
    if (this.duel && f) {
      const h = hiders[0];
      // A Farmer whom only the clock has helped comes in behind everybody with a photograph.
      this.duel.runs.push({ farmer: f.id, name: f.name, ms: winner === 'farmer' && h ? ms(h.caughtAt >= 0 ? h.caughtAt : w.tick) : null });
      this.duel.done = this.duel.runs.length;
      if (this.duel.done >= 2) {
        const [a, b] = this.duel.runs;
        if (a.ms === null && b.ms === null) this.duel.draw = true;
        else if (a.ms !== null && b.ms !== null) { if (a.ms === b.ms) this.duel.draw = true; else this.duel.winner = a.ms < b.ms ? a.farmer : b.farmer; }
        else this.duel.winner = a.ms !== null ? a.farmer : b.farmer;
      }
    }
    this.result = {
      t: 'result', winner, why, need: this.need, got: w.got(), farmer: this.farmerId, farmerName: f?.name ?? fa.actor.name,
      caught: hiders.filter((a) => a.caughtAt >= 0).sort((a, b) => a.caughtAt - b.caughtAt).map((a) => ({ name: a.name, ms: ms(a.caughtAt), sp: a.animal?.b.sp ?? 0, gone: a.gone })),
      free: hiders.filter((a) => a.caughtAt < 0).map((a) => ({ name: a.name, sp: a.animal!.b.sp })),
      shots: fa.shots, misses: fa.misses, ...w.bar(), photo: w.finalPhoto(), strip: w.strip(), ...this.tally(winner, why), duel: this.duel ? structuredClone(this.duel) : null,
    };
    this.phase = 'results'; this.ends = w.tick + T(8);
    // A round that was called off is played again in the same weather, and so is the second leg of a duel.
    if (this.board.season === 'turn' && this.duel?.done !== 1 && this.season === seasonAt(this.turn)) this.turn++;
    w.hunting = false; w.hungerOn = false; this.botFarmer = null;
    this.phaseAll();
    for (const p of this.players) p.link?.send(this.result);
    this.roster();
    if (!this.practice) {
      const sec = (t: number): number => Math.round(((t - this.huntFrom) / TICK_RATE) * 10) / 10, caught = hiders.filter((a) => a.caughtAt >= 0 && !a.gone).sort((a, b) => a.caughtAt - b.caughtAt);
      this.report?.({
        season: this.season, players: w.actors.size, farmer: winner === 'farmer' ? 'won' : 'lost', why, seconds: sec(w.tick), need: this.result.need, got: caught.length, left: hiders.filter((a) => a.gone).length, ...w.bar(),
        shots: fa.shots, misses: fa.misses, film: this.rule.film, caughtAt: caught.map((a) => sec(a.caughtAt)), caughtAs: caught.map((a) => a.animal!.b.sp), freeAs: this.result.free.map((a) => a.sp),
        cards: this.rng.shuffle([...w.actors.values()].map((a) => ({ card: a.card ?? '', used: a.cardUsed }))), drops: this.drops, pausedSeconds: Math.round(this.pausedFor / TICK_RATE),
      });
    }
  }

  /** Points for this round, and who was the most of something. */
  private tally(winner: 'farmer' | 'hiders', why: ResultMsg['why']): { scores: Score[]; prizes: Prize[]; final: boolean } {
    const w = this.world, scores: Score[] = [];
    this.turns.add(this.farmerId); const final = this.over = !!this.match && this.humans.every((p) => !p.link || this.turns.has(p.id));
    for (const a of w.actors.values()) {
      const add = a.gone ? 0 : a.role === 'farmer' ? w.got() * 2 + (winner !== 'farmer' ? 0 : why === 'photos' ? 4 : 2) : a.jobs.filter((j) => j.done).length + (a.caughtAt < 0 ? 2 : 0) + (winner === 'hiders' ? 3 : 0);
      const total = (this.points.get(a.pid) ?? 0) + add;
      this.points.set(a.pid, total);
      if (!a.gone) scores.push({ id: a.pid, name: a.name, bot: a.bot, add, total });
      const m = this.most.get(a.pid) ?? { name: a.name, stats: { extra: 0, busy: 0, quick: 0, loud: 0, runner: 0, statue: 0, hungry: 0 } };
      for (const k of Object.keys(m.stats) as PrizeKind[]) m.stats[k] = k === 'statue' ? Math.max(m.stats[k], a.stats[k]) : m.stats[k] + a.stats[k];
      this.most.set(a.pid, m);
    }
    // At the end of the walk around the farm everything counts, before that only today.
    // Whoever sat this one out has not lost anything, and whoever went home does not win anything.
    if (final) for (const p of this.players) { const total = this.points.get(p.id); if (total !== undefined && !scores.some((s) => s.id === p.id)) scores.push({ id: p.id, name: p.name, bot: p.bot, add: 0, total }); }
    const of = final ? [...this.most].filter(([id]) => this.players.some((p) => p.id === id)).map(([, m]) => m) : [...w.actors.values()].filter((a) => a.role === 'hider' && !a.gone).map((a) => ({ name: a.name, stats: a.stats }));
    const least: Record<PrizeKind, number> = { extra: 1, busy: 2, quick: 3, loud: 5, runner: 150, statue: T(15), hungry: 2 }, prizes: Prize[] = [];
    for (const k of this.rng.shuffle(Object.keys(least) as PrizeKind[])) {
      const s = [...of].sort((x, y) => y.stats[k] - x.stats[k]);
      // Nobody gets two, and a tie is no record.
      if (!s[0] || s[0].stats[k] < least[k] || s[0].stats[k] === s[1]?.stats[k] || prizes.some((p) => p.name === s[0].name) || prizes.length >= 3) continue;
      prizes.push({ k, name: s[0].name, n: Math.round(k === 'statue' ? s[0].stats[k] / TICK_RATE : s[0].stats[k]) });
    }
    return { scores: scores.sort((a, b) => b.total - a.total || b.add - a.add), prizes, final };
  }

  /** The Farmer's seat is empty in the middle of the hunt. */
  private get deserted(): boolean { const f = this.phase === 'hunt' ? this.players.find((p) => p.id === this.farmerId) : undefined; return !!f && !f.bot && !f.link; }
  /** True while time stands still. Every still tick is paid for, the last moments before it goes on included; with nothing left, the clock runs whoever is missing. */
  private wait(): boolean {
    if (this.pauseLeft <= 0) { if (this.paused) { this.paused = false; this.phaseAll(); } return false; }
    if (this.deserted) { this.resumeAt = this.clock + RESUME_TICKS; if (!this.paused) { this.paused = true; this.phaseAll(); } }
    else if (this.paused && this.clock >= this.resumeAt) { this.paused = false; this.phaseAll(); }
    if (this.paused) { this.pausedFor++; this.pauseLeft--; }
    return this.paused;
  }

  // ------------------------------------------------------------ clockwork
  tick(): void {
    this.clock++;
    for (const p of [...this.players]) if (p.dropAt && this.clock >= p.dropAt) this.expire(p);
    if (this.empty) return;
    const w = this.world;
    if (this.phase === 'lobby' && !this.practice && this.clock % T(2) === 0) { const list = this.players.filter((p) => p.link && p.ping).map((p): [string, number] => [p.id, p.ping]); for (const p of this.players) p.link?.send({ t: 'pings', list }); }
    // A sign of life now and then keeps the lines open.
    if (this.wait()) { if (this.clock % 10 === 0) for (const p of this.players) p.link?.snap(encodeSnapshot(w.snapshotFor(p.id, this.role(p) === 'waiting', []))); return; }
    if (this.botFarmer && this.phase === 'hunt') this.driveFarmer();
    w.step();
    const herd = w.herd();
    const evs = (this.botEvs = w.drain());
    for (const p of this.players) {
      if (!p.link) continue;
      const role = this.role(p), blind = role === 'waiting' || (role === 'farmer' && this.phase !== 'hunt' && this.phase !== 'results');
      if (evs.length && !blind) { const list = w.eventsFor(p.id, evs); if (list.length) p.link.send({ t: 'ev', k: w.tick, list }); }
      const me = w.meFor(p.id, role), js = JSON.stringify(me);
      if (js !== p.lastMe) { p.lastMe = js; p.link.send(me); }
      const a = w.actors.get(p.id);
      if (a?.notes.length) { for (const n of a.notes) p.link.send({ t: 'toast', key: n }); a.notes.length = 0; }
      if (a?.news.length) { for (const n of a.news) p.link.send({ t: 'chore', ...n }); a.news.length = 0; }
      if (role === 'farmer' && w.trapShots.length) for (const s of w.trapShots) p.link.send({ t: 'trap', ...s });
      if (role === 'farmer') for (const s of w.groupShots) p.link.send({ t: 'group', ...s });
      const s = w.snapshotFor(p.id, blind, herd);
      if (blind) p.gate.clear(); else s.animals = p.gate.pick(herd, w.tick, w.ears(p.id));
      // What did not get through has to be said again.
      if (p.link.snap(encodeSnapshot(s)) === false) p.gate.clear();
    }
    w.trapShots.length = w.groupShots.length = 0;
    // The world this tick belongs to may be replaced below.
    if (this.world === w) this.stepPhase();
  }

  private botEvs: ReturnType<World['drain']> = [];
  private driveFarmer(): void {
    const w = this.world, id = this.farmerId;
    const act = this.botFarmer!.think(w.map, w.epoch, w.snapshotFor(id, false), w.eventsFor(id, this.botEvs), w.meFor(id, 'farmer'));
    w.input(id, act.msg);
    if (act.card) w.useCard(id);
    if (act.grain) w.grain(id, act.grain.x, act.grain.z);
  }

  // ------------------------------------------------------------ announcements
  /** How many set out to hide this round, home or caught since or not: who hears whom must not change because somebody left. */
  private get hiders(): number { let n = 0; for (const a of this.world.actors.values()) if (a.role === 'hider') n++; return n; }
  private phaseFor(p: Player): PhaseMsg {
    const w = this.world, hiders = this.hiders;
    const f = this.players.find((q) => q.id === this.farmerId), bar = this.phase === 'hunt' && this.late(p) ? this.slate : w.bar();
    return {
      t: 'phase', phase: this.phase, round: this.round, tick: w.tick, ends: this.ends, yard: w.map.yard, season: this.phase === 'lobby' ? this.next : this.season, epoch: Number.isFinite(w.epoch) ? w.epoch : -1,
      hiders, left: w.left(), need: this.need, got: w.got(), film: f && w.farmer ? Math.max(0, w.farmer.film) : 0, filmMax: this.rule.film, ...bar,
      pause: this.paused ? Math.max(1, Math.ceil(((f?.dropAt || this.resumeAt) - this.clock) / TICK_RATE)) : 0, role: this.role(p), farmer: this.farmerId, farmerName: f?.name ?? '', practice: !!this.practice,
      match: this.phase === 'lobby' || !this.match ? null : { ...this.match },
    };
  }
  private phaseAll(except?: Player): void { for (const p of this.players) if (p !== except) p.link?.send(this.phaseFor(p)); }
  /** Bring one client fully up to date. */
  private sync(p: Player): void {
    const w = this.world, l = p.link;
    if (!l) return;
    const role = this.role(p);
    // The card first: the briefing note is written when the phase arrives.
    const me = w.meFor(p.id, role); p.lastMe = JSON.stringify(me); l.send(me);
    l.send(this.phaseFor(p));
    if (role !== 'waiting' && !(role === 'farmer' && this.phase !== 'hunt')) {
      const list: Extract<ServerMsg, { t: 'ev' }>['list'] = [];
      for (const q of w.piles) list.push(q.kind === 'spill' ? { e: 'spill', id: q.id, x: q.x, z: q.z, until: q.until } : { e: 'grain', id: q.id, x: q.x, z: q.z, fx: q.x, fz: q.z, until: q.until });
      for (const e of w.props.all()) if (e.k !== 'bubbles' && e.k !== 'bell') list.push({ e: 'trace', ...e });
      if (w.bow) list.push({ e: 'bow', ...w.bow });
      if (w.show.now) list.push({ e: 'hap', h: w.show.now });
      if (w.rain) list.push({ e: 'rain', ...w.rain });
      for (const c of w.clouds) list.push({ e: 'dust', x: c.x, z: c.z, until: c.until });
      if (list.length) l.send({ t: 'ev', k: w.tick, list });
    }
    if (this.phase === 'lobby') l.send(this.tagMsg());
    if (this.phase === 'results' && this.result && !p.waiting) l.send(this.result);
  }
  private tagMsg(): ServerMsg { return { t: 'tags', list: [...this.world.actors.values()].filter((a) => a.animal).map((a) => ({ id: a.animal!.id, name: a.name })) }; }
  /** Names float over heads in the lobby only. */
  private tags(): void { if (this.phase === 'lobby') { const m = this.tagMsg(); for (const p of this.players) p.link?.send(m); } }
  private shownHost = '';
  private roster(): void {
    const h = this.host;
    const list: PlayerInfo[] = this.players.map((p) => ({ id: p.id, name: p.name, host: p === h, connected: p.bot || !!p.link, bot: p.bot, ready: p.ready, wins: p.wins, waiting: p.waiting, n: p.n }));
    // What a hushed farmer may know: who is in the room. Neither who is offline, nor a host badge that moved because of it.
    if ((this.phase !== 'prep' && this.phase !== 'hunt') || !this.players.some((p) => p.id === this.shownHost)) this.shownHost = h?.id ?? '';
    for (const p of this.players) {
      const mine = this.hushed(p) ? list.map((q) => ({ ...q, connected: true, host: q.id === this.shownHost })) : list, key = JSON.stringify(mine);
      // Even a message that says nothing new would give the moment away.
      if (this.hushed(p) && key === p.lastRoster) continue;
      p.lastRoster = key; p.link?.send({ t: 'players', list: mine, board: this.board, next: this.next });
    }
  }
  /** An animal that freezes the moment a name drops off the list would be a gift to the farmer. */
  private hushed(p: Player): boolean { return p.id === this.farmerId && (this.phase === 'prep' || this.phase === 'hunt'); }
  private lineToast(key: 'dropped' | 'back', who: Player): void { for (const p of this.players) if (p !== who && !this.hushed(p)) p.link?.send({ t: 'toast', key, name: who.name }); }
  private toast(key: ToastKey, name?: string, except?: Player): void { for (const p of this.players) if (p !== except) p.link?.send({ t: 'toast', key, name }); }
}

function validInput(m: InputMsg): boolean {
  return Number.isInteger(m.s) && m.s > 0 && Number.isInteger(m.b) && m.b >= 0 && m.b < INPUT_BITS && Number.isFinite(m.m) && Number.isFinite(m.y) && Number.isFinite(m.p) && Number.isFinite(m.v)
    && Number.isInteger(m.k) && m.k >= -1 && m.k < ALL_SPECIES.length;
}

