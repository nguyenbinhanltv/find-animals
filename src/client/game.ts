// The conductor: connection, phases, your body, the camera, and who hears what.
import * as THREE from 'three';
import { ECHO_RANGE, EYE, FOCUS_TICKS, FOV_AIM, FOV_HIP, GRAIN_COOLDOWN, GRAIN_RANGE, GROUP_EVERY, MORPH_TICKS, PHOTO_TICKS, RECONNECT_MS, TICK_RATE } from '../shared/constants.ts';
import { buried, GHOST, handle, moveDir, morphBlock, type MorphBlock } from '../shared/body.ts';
import { NO_SOLIDS, nestle, raycast, type CartPose, type Cloud } from '../shared/collide.ts';
import { getMap, GATE, POND, streamAt, type Collider, type FarmMap } from '../shared/map.ts';
import { clamp, lerp, wrap, yawTo } from '../shared/math.ts';
import { B, BOARD, type Board, type ClientMsg, type InputMsg, type MeMsg, type PhaseMsg, type PlayerInfo, type ResultMsg, type ServerMsg, type WorldEvent } from '../shared/protocol.ts';
import { Props, type Trace } from '../shared/props.ts';
import { RAIN_EARS, RULES, type Season } from '../shared/season.ts';
import { Tracks } from '../shared/tracks.ts';
import { frosty } from '../shared/frost.ts';
import { dry } from '../shared/habits.ts';
import { BAR, blow, dimness, DRY, EXPOSE, foxPose, GUST_FROM, onBar, PRANK_TICKS, STROKES, UFO_DROP, UFO_LIFT, UFO_OVER, ufoPose, WET, type Hap } from '../shared/happenings.ts';
import { aimDir, type Target } from '../shared/sight.ts';
import { Act, ALL_SPECIES, SPEC, type Species } from '../shared/species.ts';
import { AnimalKits, AnimalSet, type Stage } from './animals.ts';
import { loadSeason, type Assets } from './assets.ts';
import { DROWNED_CUES } from './audio/ranges.ts';
import type { AudioApi, CueKind, HapLine, HudState, Print, Quality, Settings, TitleError, UiActions, UiApi } from './contracts.ts';
import { FarmerView, ViewModel } from './farmer.ts';
import { bodyWork, choreLines, choreMarks, ghostWork, helpers } from './guide.ts';
import { Input } from './input.ts';
import { DEAD_LINE_MS, Meter } from './meter.ts';
import { hello, LocalConn, SocketConn, type Conn } from './net.ts';
import { aimCamera, PhotoLab } from './photo.ts';
import { Predictor } from './predict.ts';
import { Air } from './scene/air.ts';
import { FarmView } from './scene/farm.ts';
import { CLEAR } from './scene/farm-static.ts';
import { Fx } from './scene/fx.ts';
import { HapView } from './scene/happenings.ts';
import { LeafPiles } from './scene/leaves.ts';
import { Scuffs } from './scene/scuffs.ts';
import { SeasonProps } from './scene/season-props.ts';
import { Talk } from './talk/talk.ts';
import { Timeline, type RenderAnimal } from './timeline.ts';

const SESSION = 'lo-duoi.seat', MOVE = 'lo-duoi.move', LESSON = 'lo-duoi.lesson';
/** How long a table that had to move keeps knocking at the new server. */
const MOVE_MS = 60_000;
/** What is not there at the start and would make the picture stutter the first time it is. */
const LATE = ['marks', 'scuffs', 'air', 'leaf heaps'];
/** Through the binoculars on the tower. */
const FOV_FAR = 15, NEAR = 0.05;
/** Nose to the job: the yard closes in around it. */
const FOV_WORK = 44;
const RANK: Quality[] = ['low', 'medium', 'high'];
const MORPH_TOAST = { same: 'morphSame', cooldown: 'morphCooldown', busy: 'morphBusy', fit: 'morphFit', water: 'morphWater' } as const;

export interface Parts { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; assets: Assets; ui: UiApi; audio: AudioApi; tags: HTMLElement }

export class Game {
  private readonly input: Input;
  private readonly farm: FarmView; private readonly fx: Fx; private readonly haps: HapView; private readonly animals: AnimalSet; private readonly farmerView: FarmerView; private readonly hands: ViewModel; private readonly lab: PhotoLab;
  private readonly air: Air; private readonly scuffs: Scuffs; private readonly heaps: LeafPiles; private readonly finery: SeasonProps;
  /** What the yard looks like right now, and what comes after it. */
  private season: Season = 'summer'; private next: Season = 'summer';
  /** The shower that is on its way or overhead. */
  private shower: { t: number; until: number } | null = null;
  private readonly tracks = new Tracks(); private trod = -1; /** Whose trails these are: room, round, clock. */ private trail = '';
  /** When wild geese were last heard. */
  private flight = -Infinity;
  private readonly tl = new Timeline();
  private conn: Conn | null = null;
  private map: FarmMap = getMap(1);
  /** What has been moved, laid and gnawed in this yard so far. */
  private props = new Props(this.map); private behind: Collider[] = this.props.spare();
  private readonly me$ = new Predictor(this.props);

  private mode: 'title' | 'room' = 'title';
  private myId = ''; private code = '';
  private ph: PhaseMsg | null = null; private me: MeMsg | null = null;
  private players: PlayerInfo[] = []; private tagList: { id: number; name: string }[] = []; private readonly tagEls = new Map<number, HTMLElement>();
  private evq: { k: number; ev: WorldEvent }[] = [];
  private piles: { id: number; kind: 'spill' | 'grain'; x: number; z: number; until: number }[] = [];
  private clouds: Cloud[] = [];
  /** What the whole yard is busy with, how far its noises have got, and who wears the ribbon. */
  private hap: Hap | null = null; private heard = 0; private bow: { id: number; until: number } | null = null; private smears: { ids: number[]; until: number } | null = null;
  private board: Board = { ...BOARD };
  /** The first minute: what has been tried in the lobby. Once all of it has, nobody is told again. */
  private readonly lesson = { eat: false, change: false, chore: false, over: false, was: -1, taught: localStorage.getItem(LESSON) === '1' };
  /** Pictures still to be developed for the strip. */
  private darkroom: ResultMsg['strip'] = [];
  private result: ResultMsg | null = null; private resultAt = 0; private resultShown = false;
  private lostAt = 0; private retryAt = 0; private name = '';
  private readonly meter = new Meter(); private metered = 0;
  /** The yard stands still until about then. */
  private holdUntil = 0;
  private movedUntil = 0;
  private readonly talk = new Talk(() => { /* the next frame shows it */ });
  private shade = 1;
  /** The one socket that is still knocking on the door. */
  private pending: { c: SocketConn; id: string; at: number } | null = null;

  private yaw = Math.PI; private pitch = -0.2; private boom = 3; private camY = 0.8; private camD = 3.4;
  private fov = FOV_HIP; private lastNow = 0; private time = 0; private lastSecond = -1;
  private wheel = false; private morph = -1; private echo = false; private echoAt = 0; private whirrAt = 0; private cold = true; private trick = false;
  /** Pops due when a transformation, real or faked, completes. */
  private pops: { k: number; x: number; z: number }[] = [];
  private readonly echoRing: THREE.Mesh;
  /** Comes later than the rest. */
  fox(g: Parameters<HapView['welcome']>[0]): void { this.haps.welcome(g); }
  private list: RenderAnimal[] = []; private readonly seen: RenderAnimal[] = [];
  private paused = false; private pauseSince = 0; private dryAt = 0; private shownPhase = '';
  private q: Quality = 'high'; private fpsN = 0; private fpsT = 0; private settle = 0;
  private readonly ear = new THREE.Vector3();
  private readonly stage: Stage;
  /** Automated tests cannot hold a pointer lock. */
  get noLock(): boolean { return this.input.pretend; }
  set noLock(on: boolean) { this.input.pretend = on; }
  stats = { fps: 0, calls: 0, tris: 0, error: 0, ping: 0 };

  constructor(private readonly p: Parts) {
    const { scene, camera, assets, renderer, audio } = p;
    this.q = p.ui.settings.quality === 'auto' ? 'high' : p.ui.settings.quality;
    this.farm = new FarmView(scene, { kit: assets.kit?.scene ?? null, kit2: assets.kit2?.scene ?? null, kit3: assets.kit3?.scene ?? null, cart: assets.cart?.scene ?? null }, this.q);
    this.fx = new Fx(scene, this.q); this.haps = new HapView(scene, this.farm, this.fx, this.q);
    this.air = new Air(scene); this.scuffs = new Scuffs(scene); this.heaps = new LeafPiles(scene); this.finery = new SeasonProps(scene, loadSeason);
    this.animals = new AnimalSet(new AnimalKits(assets), scene);
    this.farmerView = new FarmerView(assets, scene); this.hands = new ViewModel(assets, camera); scene.add(camera);
    this.lab = new PhotoLab(renderer, scene);
    this.stage = { fx: this.fx, audio, ear: this.ear, cue: (k, x, z, r, id) => this.cue(k, x, z, r, id) };
    this.echoRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f5d48a', transparent: true, opacity: 0.85, depthWrite: false }));
    this.echoRing.visible = false; scene.add(this.echoRing);

    this.input = new Input(renderer.domElement);
    this.input.muted = () => p.ui.busy;
    this.input.onGesture = () => audio.unlock();
    this.input.onKey = (c, d, lost) => { if (c === 'Tab') p.ui.netOpen(d && this.mode === 'room'); if (c === 'KeyV') this.talk.press(d); if (lost) this.stow(); else this.key(c, d); };
    this.input.onCanvas = () => { if (this.mode === 'room' && this.wantsLock(true)) this.input.lock(); };
    // No frames run in a hidden tab, so say goodbye to the keys right away.
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.playing && !this.conn?.local) this.conn?.send(this.me$.letGo(this.tl.view, this.yaw, this.pitch)); });
    this.farm.setMap(this.map); this.dress('summer', true); this.applySettings(p.ui.settings); this.applyQuality(this.q);
  }

  // ------------------------------------------------------------ menu actions
  readonly actions: UiActions = {
    host: (n) => { this.name = n; this.open(hello.create(n)); },
    join: (n, c) => { this.name = n; this.open(hello.join(c, n)); },
    practice: (n, role) => { this.name = n; this.drop(); this.reset(); this.me = null; this.mode = 'room'; this.conn?.close(); this.conn = new LocalConn(n, role, this.events); this.conn.send({ t: 'start' }); if (role === 'farmer') this.input.lock(); },
    start: () => this.conn?.send({ t: 'start' }),
    // Hiders need the mouse for the costume rack first; the Farmer can take hold of the camera right away.
    rematch: () => { this.conn?.send({ t: 'rematch' }); if (this.conn?.local && this.ph?.role === 'farmer') this.input.lock(); },
    swapRole: () => { this.conn?.send({ t: 'swap' }); if (this.ph?.role !== 'farmer') this.input.lock(); },
    toLobby: () => { if (this.conn?.local) this.toTitle(); else this.conn?.send({ t: 'lobby' }); },
    leave: () => { this.conn?.send({ t: 'leave' }); sessionStorage.removeItem(SESSION); this.toTitle(); },
    pick: (sp) => { this.conn?.send({ t: 'pick', sp }); this.input.lock(); },
    react: (r) => this.conn?.send({ t: 'react', r }),
    settings: (s) => this.applySettings(s),
    resume: () => this.input.lock(),
    click: () => { this.p.audio.unlock(); this.p.audio.play('uiTick'); },
    mic: (m) => this.talk.setMode(m),
    hearLevel: (n, v) => this.talk.setLevel(n, v), hearLevelOf: (n) => this.talk.levelOf(n),
    board: (b) => this.conn?.send({ t: 'board', b }),
    keep: (i) => this.conn?.send({ t: 'keep', i }), prank: (i) => this.conn?.send({ t: 'prank', i }),
  };

  private applySettings(s: Settings): void {
    this.p.audio.volumes(s); this.talk.settings(s.master * s.voice);
    if (s.quality !== 'auto' && s.quality !== this.q) this.applyQuality(s.quality);
    if (this.mode === 'title') this.setTitle();
  }
  private applyQuality(q: Quality): void {
    this.q = q; const r = this.p.renderer, dpr = devicePixelRatio || 1;
    r.setPixelRatio(q === 'high' ? Math.min(dpr, 1.75) : q === 'medium' ? Math.min(dpr, 1.25) : Math.min(dpr, 1) * 0.85);
    r.shadowMap.enabled = q !== 'low';
    this.farm.setQuality(q); this.air.setQuality(q); this.fx.setQuality(q); this.haps.setQuality(q); this.settle = 0; this.fpsN = this.fpsT = 0;
  }
  private setTitle(): void { this.farm.setTitle(this.p.ui.lang === 'vi' ? 'LỘ ĐUÔI!' : 'BARNYARD ALIBIS'); }

  // ------------------------------------------------------------ connection
  private readonly events = {
    msg: (m: ServerMsg) => this.onMsg(m),
    snap: (s: Parameters<Timeline['push']>[0]) => { const now = performance.now(); this.meter.packet(now, !this.ph?.pause); this.tl.push(s, now); this.me$.reconcile(s, this.tl.server(now)); },
    lost: () => this.onLost(),
  };
  /** First screen: a private yard with nobody else's rules in it. */
  boot(code: string): void {
    const seat = sessionStorage.getItem(SESSION), moved = sessionStorage.getItem(MOVE);
    sessionStorage.removeItem(MOVE);
    this.toTitle(code);
    // The old server was replaced: everybody meets again under the same code.
    try { const m = JSON.parse(moved ?? 'null') as { code: string; name: string; at: number } | null; if (m && Date.now() - m.at < MOVE_MS) { this.movedUntil = performance.now() + MOVE_MS; this.name = m.name; this.knock(hello.join(m.code, m.name, true)); return; } } catch { /* then not */ }
    if (!seat) return;
    // Same tab after a reload: take the old seat back.
    try { const s = JSON.parse(seat) as { code: string; token: string; name: string }; if (!code || code === s.code) { this.name = s.name; this.open(hello.resume(s.code, s.token)); } } catch { sessionStorage.removeItem(SESSION); }
  }
  toTitle(code = '', error?: TitleError): void {
    this.drop(); this.conn?.close(); this.talk.leave(); this.reset(); this.me = null; this.mode = 'title'; this.lostAt = 0; this.p.ui.offline(false);
    this.conn = new LocalConn(this.p.ui.lang === 'vi' ? 'Bạn' : 'You', null, this.events);
    this.yaw = Math.PI; this.pitch = -0.1; this.input.unlock();
    this.setTitle(); this.p.ui.title({ code, error }); this.p.audio.scene('menu');
    const u = new URL(location.href); if (!code && u.searchParams.has('room')) { u.searchParams.delete('room'); history.replaceState(null, '', u); }
  }
  private open(first: ClientMsg): void {
    // Already seated, or the same button was hit twice: one seat per person.
    if (this.mode === 'room' || this.pending?.id === JSON.stringify(first)) return;
    this.knock(first);
  }
  /** Forget a socket nobody has answered yet. One that asked for a new seat gives it back, in case the answer is already on its way. */
  private drop(): void {
    const p = this.pending; this.pending = null;
    if (!p) return;
    if (!p.id.includes('"resume"')) p.c.send({ t: 'leave' });
    p.c.close();
  }
  private knock(first: ClientMsg): void {
    this.drop();
    const room = (): string => new URL(location.href).searchParams.get('room') ?? '';
    const c: SocketConn = new SocketConn(first, {
      msg: (m) => {
        if (this.conn !== c) {
          // Stay where we are until the server has actually let us in.
          if (this.pending?.c !== c) return;
          if (m.t === 'err') { const back = !!this.lostAt; this.drop(); sessionStorage.removeItem(SESSION); this.toTitle(back ? '' : room(), m.key); return; }
          if (m.t !== 'welcome') return;
          this.pending = null; this.conn?.close(); this.conn = c; this.p.ui.offline(false);
          this.meter.reset(performance.now());
          if (this.lostAt) { this.lostAt = 0; this.p.ui.toast('connBack'); }
          if (this.movedUntil) { this.movedUntil = 0; this.p.ui.toast('moved'); }
        }
        this.events.msg(m);
      },
      snap: (q) => { if (this.conn === c) this.events.snap(q); },
      lost: () => {
        if (this.conn === c) { this.events.lost(); return; }
        if (this.pending?.c !== c) return;
        this.pending = null;
        if (this.lostAt) this.retryAt = performance.now() + 900;
        else if (performance.now() < this.movedUntil) setTimeout(() => { if (this.mode === 'title' && !this.pending) this.knock(first); }, 1500);
        else this.toTitle(room(), 'offline');
      },
    });
    this.pending = { c, id: JSON.stringify(first), at: performance.now() };
  }

  private onLost(): void {
    if (this.mode !== 'room') return;
    if (!this.lostAt) { this.lostAt = performance.now(); this.p.ui.offline(true); this.stow(); }
    this.retryAt = performance.now() + 700;
  }
  private retry(now: number): void {
    if (!this.lostAt || now < this.retryAt) return;
    if (now - this.lostAt > RECONNECT_MS + 1500) { sessionStorage.removeItem(SESSION); this.toTitle('', 'expired'); return; }
    // A slow answer is still an answer. Only give up on a socket that has been silent for a while.
    if (this.pending && now - this.pending.at < 5000) return;
    const s = JSON.parse(sessionStorage.getItem(SESSION) ?? 'null') as { code: string; token: string } | null;
    if (!s) { this.toTitle('', 'expired'); return; }
    this.knock(hello.resume(s.code, s.token));
  }

  /** Asks how long the line is, and notices when it is dead although nobody said so. */
  private listen(now: number): void {
    if (now > this.metered) { this.metered = now + 500; this.p.ui.net(this.mode === 'title' ? null : this.meter.read(now, !!this.conn?.local, this.q === 'low')); }
    this.talk.pump(now); this.p.ui.voice(this.mode === 'room' && this.conn && !this.conn.local ? this.talk.state : null);
    if (this.mode !== 'room' || !this.conn || this.conn.local || this.lostAt) return;
    if (this.meter.due(now)) { const ms = this.meter.ping; this.conn.send({ t: 'ping', c: Math.round(now), ...(ms === null ? {} : { ms }) }); }
    if (this.meter.silence(now) > DEAD_LINE_MS) { this.conn.close(); this.onLost(); }
  }
  /** This server goes away. Come back to its successor, the host first. */
  private move(): void {
    const host = !!this.players.find((q) => q.id === this.myId)?.host;
    sessionStorage.removeItem(SESSION); sessionStorage.setItem(MOVE, JSON.stringify({ code: this.code, name: this.name, at: Date.now() }));
    this.conn?.close(); this.p.ui.loading(0);
    setTimeout(() => location.reload(), host ? 500 : 1500 + Math.random() * 900);
  }

  /** Put away whatever a held key had opened, without using it. */
  private stow(): void { if (this.wheel) { this.wheel = false; this.p.ui.wheelClose(true); } this.echo = false; }

  /** Another season, or another yard in the same one. */
  private dress(s: Season, anew = false): void {
    if (s === this.season && !anew) return;
    this.season = s; this.farm.setSeason(s); this.p.audio.season(s);
    this.heaps.set(s === 'autumn' && RULES.autumn.piles ? getMap(this.map.yard, true).leaves : []); this.finery.set(s, this.map.yard);
  }

  /** A new world. `me` stays: the server repeats it only when it changes, so it ends with the connection, not with the phase. */
  private reset(keep = false): void {
    if (!keep) { this.tracks.clear(); this.trod = -1; this.trail = ''; }
    this.tl.reset(); this.tidy(); this.fx.clear(); this.animals.clear(); this.evq = []; this.piles = []; this.clouds = []; this.pops = [];
    this.hap = null; this.heard = 0; this.shower = null; this.flight = -Infinity; this.lesson.was = -1; this.bow = this.smears = null; this.darkroom = []; this.haps.clear(); this.p.audio.radio(null);
    this.stow(); this.fov = FOV_HIP;
    this.result = null; this.resultShown = false; this.morph = -1; this.lastSecond = -1; this.shownPhase = '';
    for (const e of this.tagEls.values()) e.remove(); this.tagEls.clear(); this.tagList = [];
    const u = this.p.ui; u.hud(null); u.results(null); u.picker(null); u.brief(null); u.darkroom(null); u.waiting(null); u.paused(false); u.hold(null); this.paused = false; this.holdUntil = 0;
  }

  /** Everything in its place, as on the first morning. */
  private tidy(): void { this.props = new Props(this.map); this.behind = this.props.spare(); this.me$.reset(this.props); }

  private onMsg(m: ServerMsg): void {
    const { ui, audio } = this.p;
    switch (m.t) {
      case 'welcome':
        // Back on the line: the trails that were on the screen a moment ago are still out there, and nobody sends them again.
        this.reset(!this.conn?.local && m.code === this.code && !!this.trail); this.me = null; this.me$.restart(); this.myId = m.id; this.code = m.code;
        if (!this.conn?.local) {
          this.mode = 'room'; sessionStorage.setItem(SESSION, JSON.stringify({ code: m.code, token: m.token, name: this.name }));
          const u = new URL(location.href); u.searchParams.set('room', m.code); history.replaceState(null, '', u);
          this.talk.enter(m.code, m.token);
        }
        break;
      case 'players': this.players = m.list; this.board = m.board; this.next = m.next; if (this.ph?.phase === 'lobby') this.dress(m.next); this.talk.roster(m.list, this.myId, m.board.voice, m.board.calling); ui.voicePeople(m.list, this.myId); if (this.ph?.phase === 'lobby' || this.ph?.role === 'waiting') this.showLobby(); if (this.resultShown) this.showReady(); break;
      case 'phase': this.onPhase(m); break;
      case 'me':
        this.me = m;
        // After a reload the card arrives once the note is already up.
        if (this.ph?.phase === 'prep' && this.ph.role === 'hider') this.brief(m.card, m.hand);
        break;
      case 'ev':
        for (const ev of m.list) {
          // The book is brought up to date at once: what stands in the way does so for the server, too.
          if (ev.e === 'trace') this.props.apply(ev);
          // Your own shutter must answer at once; everything else waits for the frame it belongs to.
          if (this.ph?.role === 'farmer' && (ev.e === 'shot' || ev.e === 'grain' || ev.e === 'fixed' || ev.e === 'quit')) this.happen(ev); else this.evq.push({ k: m.k, ev });
        }
        break;
      case 'tags': this.tagList = m.list; break;
      case 'trap': this.onTrap(m.i, m.photo); break;
      case 'group': this.animals.wake(); ui.group(m.of, m.n, this.lab.instant(m.photo.cam, [...this.unseen, this.farmerView.root])); break;
      case 'chore': ui.chore(m.k, m.done); audio.play(m.done ? 'choreDone' : 'choreStep'); break;
      case 'result': this.result = m; this.resultShown = false; this.resultAt = performance.now() + (m.winner === 'farmer' && m.caught.some((c) => !c.gone) ? 1900 : 500); if (this.ph?.role !== 'waiting') audio.play(this.won(m) ? 'win' : 'lose'); break;
      case 'react': ui.reaction(m.from, m.r); break;
      case 'toast': if (this.mode === 'room') ui.toast(m.key, m.name); if (m.key === 'cardFail' || m.key === 'echoFar' || m.key === 'noFriends' || m.key === 'noJam' || m.key === 'noBow' || m.key === 'fewSitters' || m.key === 'lastFrame') audio.play('uiBad'); break;
      case 'err': if (m.key === 'kicked' || m.key === 'expired') { sessionStorage.removeItem(SESSION); this.toTitle('', m.key); } break;
      case 'pong': this.meter.pong(performance.now(), m.c); break;
      case 'pings': ui.pings(new Map(m.list)); break;
      case 'move': this.move(); break;
      case 'picked': break;
    }
  }
  private won(m: ResultMsg): boolean { return (this.ph?.role === 'farmer') === (m.winner === 'farmer'); }

  private onPhase(m: PhaseMsg): void {
    const was = this.ph, { ui, audio } = this.p;
    this.ph = m; this.talk.part(m.role, m.phase, m.hiders === 1);
    const fresh = this.shownPhase !== `${m.phase}:${m.round}`;
    if (fresh && (m.phase === 'loading' || m.phase === 'lobby')) this.reset();
    this.shownPhase = `${m.phase}:${m.round}`;
    const yard = getMap(m.yard, m.phase !== 'lobby' && RULES[m.season].piles), moved = yard !== this.map;
    this.map = yard; this.farm.setMap(yard); this.dress(m.season, moved);
    // Things that did not arrive are asked for once more.
    if (fresh) this.finery.set(m.season, yard.yard);
    // The frost has grown back while everybody was getting ready. But a hunt that is the same as before the line broke has kept its trails.
    const trail = m.phase === 'hunt' ? `${this.code}:${m.round}:${m.epoch}` : '';
    if (fresh && m.phase === 'hunt' && trail !== this.trail) { this.tracks.clear(); this.trod = -1; }
    if (fresh || trail) this.trail = trail;
    if (moved || (fresh && (m.phase === 'loading' || m.phase === 'lobby' || !was))) this.tidy();
    this.me$.stepEnv.work = m.phase === 'hunt' || m.phase === 'lobby';
    if (was && m.done > was.done && m.phase === 'hunt' && was.phase === 'hunt') audio.play('barUp');
    this.tl.hold(m.pause > 0); this.holdUntil = m.pause ? performance.now() + m.pause * 1000 : 0;
    if (m.pause) this.stow(); else ui.hold(null);
    if (!fresh && m.phase === 'hunt' && m.film === 1 && (was?.film ?? 0) > 1) ui.toast('lastFilm');
    this.me$.epoch = m.epoch; this.me$.freeMorph = m.phase === 'lobby';
    if (m.role !== 'hider' || (m.phase !== 'lobby' && m.phase !== 'prep' && m.phase !== 'hunt')) this.stow();
    // Just photographed: no body any more, but still a list.
    if (m.role === 'spectator' && was?.role === 'hider' && m.phase === 'hunt') setTimeout(() => { if (this.ph?.role === 'spectator' && this.ph.phase === 'hunt') ui.toast('ghost'); }, 4200);
    if (m.role === 'waiting' && m.phase !== 'lobby') { this.input.unlock(); this.showLobby(); audio.scene('menu'); return; }
    switch (m.phase) {
      case 'lobby': if (this.mode === 'room') { if (m.practice && was && was.phase !== 'lobby') { this.toTitle(); return; } if (fresh) this.input.unlock(); this.showLobby(); audio.scene('menu'); } break;
      case 'loading': this.conn?.send({ t: 'loaded' }); if (fresh) { this.yaw = m.role === 'farmer' ? this.map.farmerStart.yaw : this.yaw; this.pitch = m.role === 'farmer' ? -0.06 : -0.24; } break;
      case 'prep':
        if (m.role === 'hider') { if (fresh) { this.brief(this.me?.card ?? null, this.me?.hand ?? null); if (!this.me?.picked) this.input.unlock(); } audio.scene('yard'); } else { if (fresh && m.role === 'farmer') this.input.lock(); audio.scene('darkroom'); }
        break;
      case 'hunt':
        if (!fresh) break;
        ui.brief(null); ui.picker(null); ui.darkroom(null); audio.scene('yard');
        if (m.role === 'farmer') { this.yaw = this.map.farmerStart.yaw; this.pitch = -0.06; }
        break;
      case 'results': if (fresh) { this.input.unlock(); ui.picker(null); ui.brief(null); ui.darkroom(null); } break;
    }
  }
  private brief(card: MeMsg['card'], hand: MeMsg['hand']): void { const p = this.ph!; this.p.ui.brief({ card, hand, match: p.match, season: p.season, farmerName: p.farmerName, need: p.need, film: p.film, total: p.total, chores: (this.me?.jobs ?? []).map((j) => j.k) }); }
  private showLobby(): void {
    if (this.mode !== 'room' || this.conn?.local) return;
    const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', this.code);
    this.p.ui.lobby({ code: this.code, link: u.href, players: this.players, meId: this.myId, practice: false, running: this.ph?.role === 'waiting' && this.ph.phase !== 'lobby', board: this.board, next: this.next });
  }
  private showReady(): void {
    const meP = this.players.find((q) => q.id === this.myId);
    this.p.ui.resultsReady({ canRematch: !!this.ph && this.tl.server(performance.now()) >= this.ph.ends, isHost: !!meP?.host || !!this.conn?.local, players: this.players, meId: this.myId, next: this.next });
  }

  // ------------------------------------------------------------ input
  private get playing(): boolean { const p = this.ph; return !!p && !this.lostAt && !p.pause && (p.phase === 'lobby' || (p.phase === 'prep' && p.role === 'hider') || p.phase === 'hunt') && p.role !== 'waiting' && (p.role !== 'spectator' || p.phase === 'hunt'); }
  private wantsLock(click = false): boolean {
    const p = this.ph;
    if (!p || this.mode !== 'room' || this.noLock) return false;
    if (p.phase === 'lobby') return click;
    if (p.phase === 'prep') return p.role === 'farmer' || (p.role === 'hider' && !!this.me?.picked);
    return p.phase === 'hunt' && p.role !== 'waiting';
  }

  private key(code: string, down: boolean): void {
    const ph = this.ph, ui = this.p.ui;
    // Before the hunt the card in the hand can still be swapped for the other one. In the dark room, too.
    if (code === 'KeyF' && down && ph?.phase === 'prep' && this.me?.hand && !this.lostAt) { this.conn?.send({ t: 'keep', i: this.me.card === this.me.hand[0] ? 1 : 0 }); this.p.audio.play('uiTick'); return; }
    if (!ph || !this.playing) return;
    if (down && this.me?.prank && ph.phase === 'hunt' && /^(Digit|Numpad)[45]$/.test(code)) { this.conn?.send({ t: 'prank', i: code.endsWith('4') ? 0 : 1 }); this.p.audio.play('prank'); return; }
    if (ph.role === 'hider') {
      const body = this.me$.animal;
      if (code === 'KeyQ' && body) {
        // In the lobby the mouse is often still at large, and a wheel cannot be turned without it.
        if (down && ph.phase === 'lobby') this.input.lock();
        if (down) { this.wheel = true; ui.wheelOpen(body.sp, this.blocks(), helpers(this.me?.jobs ?? [])); this.p.audio.play('uiOpen'); }
        else if (this.wheel) this.closeWheel(body.sp);
      }
      if (code === 'KeyF' && ph.phase === 'hunt' && this.me?.card) {
        if (this.me.cardUsed) { if (down) ui.toast('cardUsed'); } else if (this.me.card !== 'echo') { if (down) this.conn?.send({ t: 'card' }); } else if (down) { this.echo = true; this.echoAt = performance.now(); } else if (this.echo) { this.echo = false; if (performance.now() - this.echoAt < 180) ui.toast('echoHold'); else { const e = this.echoPoint(); this.conn?.send({ t: 'card', x: e.x, z: e.z }); } }
      }
    } else if (ph.role === 'farmer' && ph.phase === 'hunt' && down) {
      if (code === 'KeyF' && this.me?.card) { if (this.me.cardUsed) ui.toast('cardUsed'); else this.conn?.send({ t: 'card' }); }
      if (code === 'KeyG' && this.me) { const f = this.me$.farmer, no = f?.ride ? 'saddle' : f && f.up > 0 ? 'tower' : this.jam() > 0 ? 'jammed' : this.now() < this.me.groupAt ? 'groupSoon' : null; if (no) { ui.toast(no); this.p.audio.play('dry'); } }
      if (code === 'KeyE' && this.me && this.me$.farmer) {
        if (this.now() < this.me.grainAt) { ui.toast('noGrain'); return; }
        const d = aimDir(this.yaw, this.pitch), f = this.me$.farmer, r = d[1] < -0.02 ? Math.min(GRAIN_RANGE, (EYE / -d[1]) * Math.hypot(d[0], d[2])) : GRAIN_RANGE;
        const wall = raycast(this.map, NO_SOLIDS, f.x, 0.6, f.z, Math.sin(this.yaw), 0, Math.cos(this.yaw), r + 0.4, false, true) - 0.4;
        const k = Math.max(0.6, Math.min(r, wall));
        this.conn?.send({ t: 'grain', x: f.x + Math.sin(this.yaw) * k, z: f.z + Math.cos(this.yaw) * k });
      }
    }
  }
  private blocks(): MorphBlock[] { const b = this.me$.animal; return b ? ALL_SPECIES.map((s) => morphBlock(b, s, this.me$.stepEnv)) : []; }
  private closeWheel(cur: Species): void {
    this.wheel = false;
    const to = this.p.ui.wheelClose(), body = this.me$.animal;
    if (to === null || to === cur || !body) return;
    const why = morphBlock(body, to, this.me$.stepEnv);
    if (why) { this.p.ui.toast(MORPH_TOAST[why]); this.p.audio.play('uiBad'); } else this.morph = to;
  }

  private readonly sample = (s: number, v: number): InputMsg => {
    const i = this.input, ph = this.ph!;
    const f = (i.held('KeyW', 'ArrowUp') ? 1 : 0) - (i.held('KeyS', 'ArrowDown') ? 1 : 0), r = (i.held('KeyD', 'ArrowRight') ? 1 : 0) - (i.held('KeyA', 'ArrowLeft') ? 1 : 0);
    const d = moveDir(f, r, this.yaw);
    let b = 0;
    if (f || r) b |= B.move;
    if (i.held('ShiftLeft', 'ShiftRight')) b |= B.run;
    if (ph.role === 'hider') {
      if (i.held('Digit1', 'Numpad1')) b |= B.act1; if (i.held('Digit2', 'Numpad2')) b |= B.act2; if (i.held('Digit3', 'Numpad3')) b |= B.call; if (i.held('KeyE')) b |= B.use;
    } else if (ph.role === 'spectator') { if (i.held('KeyE')) b |= B.use; }
    else { if (i.aim || i.fired) b |= B.aim; if (i.fired) b |= B.shoot; if (i.held('KeyR')) b |= B.use; if (i.held('KeyG')) b |= B.aim | B.call; }
    const m: InputMsg = { t: 'i', s, b, m: f || r ? Math.atan2(d.mx, d.mz) : 0, y: this.yaw, p: this.pitch, v, k: this.morph };
    this.morph = -1; i.stepped();
    return m;
  };
  private now(): number { return this.tl.server(performance.now()); }

  private echoPoint(): { x: number; z: number; ok: boolean } {
    const c = this.p.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
    const o = c.position, a = this.me$.animal!;
    let t = raycast(this.map, NO_SOLIDS, o.x, o.y, o.z, d.x, d.y, d.z, 24, false, true) - 0.3;
    if (d.y < -0.01) t = Math.min(t, (o.y - 0.05) / -d.y);
    let x = o.x + d.x * t, z = o.z + d.z * t;
    const dist = Math.hypot(x - a.x, z - a.z), far = dist > ECHO_RANGE - 0.2;
    if (far) { const k = (ECHO_RANGE - 0.3) / dist; x = a.x + (x - a.x) * k; z = a.z + (z - a.z) * k; }
    // On white grass a real change leaves a bare patch and a trail. A made-up one does not, and whoever aims should know.
    return { x, z, ok: !(this.season === 'winter' && RULES.winter.frost) || frosty(x, z) < 0.5 };
  }

  // ------------------------------------------------------------ events
  private cue(kind: CueKind, x: number, z: number, reach: number, id = 0): void {
    if (!this.p.ui.settings.cues || !this.ph || (this.ph.phase !== 'hunt' && this.ph.phase !== 'prep')) return;
    // Your own noises are no news to you. The ear floats behind the body, so measure from the body.
    const b = this.me$.animal;
    if ((id && id === this.me?.animal) || (b && Math.hypot(x - b.x, z - b.z) < 0.9)) return;
    // Whoever reads noises instead of hearing them hears no further through the rain than everybody else.
    if (this.pour > 0.5 && DROWNED_CUES.has(kind)) reach *= RAIN_EARS;
    const d = Math.hypot(x - this.ear.x, z - this.ear.z);
    if (d > reach || d < 0.8) return;
    this.p.ui.cue(kind, -wrap(yawTo(this.ear.x, this.ear.z, x, z) - this.yawNow()), 1 - d / reach);
  }
  private yawNow(): number { return this.yaw; }

  private happen(ev: WorldEvent, late = false): void {
    const { audio, ui } = this.p, at = (x: number, z: number, y = 0.5) => ({ x, y, z });
    switch (ev.e) {
      case 'morph': audio.play('hybrid', { ...at(ev.x, ev.z), a: ev.a, b: ev.b }); this.cue('morph', ev.x, ev.z, 15); this.pops.push({ k: this.tl.view + MORPH_TICKS, x: ev.x, z: ev.z }); break;
      case 'growl': audio.play('growl', at(ev.x, ev.z)); this.cue('growl', ev.x, ev.z, 13); break;
      case 'dust': this.fx.hayCloud(ev.x, ev.z, Math.max(0.2, (ev.until - this.tl.view) / TICK_RATE)); this.clouds.push({ x: ev.x, z: ev.z, until: ev.until }); audio.play('hay', at(ev.x, ev.z)); break;
      case 'sneeze': audio.play('sneeze', at(ev.x, ev.z)); this.cue('sneeze', ev.x, ev.z, 20); break;
      case 'grain': this.piles.push({ id: ev.id, kind: 'grain', x: ev.x, z: ev.z, until: ev.until }); audio.play('grain', at(ev.x, ev.z)); this.cue('grain', ev.x, ev.z, 16); break;
      case 'spill': this.piles.push({ id: ev.id, kind: 'spill', x: ev.x, z: ev.z, until: ev.until }); audio.play('spill', at(ev.x, ev.z)); break;
      case 'eaten': this.piles = this.piles.filter((p) => p.id !== ev.id); break;
      case 'bell': { const c = this.cart(ev.i); audio.play('bell', at(c.x, c.z, 1.3)); this.cue('bell', c.x, c.z, 60); break; }
      case 'quit': audio.play('whistle', at(ev.x, ev.z, 1.6)); this.cue('whistle', ev.x, ev.z, 30); break;
      case 'fixed': { const f = this.tl.farmer(); audio.play('fixed', f ? at(f.x, f.z, 1.4) : undefined); break; }
      case 'flash': { const p = this.map.traps[ev.i]; if (p) { audio.play('flash', at(p.x, p.z, 1.15)); this.fx.flash(p.x, 1.15, p.z, this.p.ui.settings.reducedFlash); this.cue('flash', p.x, p.z, 26); } break; }
      case 'trace': this.onTrace(ev); break;
      case 'shot': this.onShot(ev); break;
      case 'group': audio.play('groupShot', this.ph?.role === 'farmer' ? undefined : { x: ev.x, y: 1.5, z: ev.z }); this.cue('group', ev.x, ev.z, 34); if (this.ph?.role === 'farmer') { ui.flash(); this.hands.fired(); } else this.farmerView.fired(); break;
      case 'bow':
        // What came off long ago is not lying there any more.
        if (!ev.id && this.bow && ev.until === 0 && (ev.x || ev.z) && !late) { this.haps.dropBow(ev.x, ev.z); if (this.ph?.role === 'farmer') ui.toast('bowOff'); }
        if (ev.id && !late) audio.play('bow', at(ev.x, ev.z));
        this.bow = ev.id ? { id: ev.id, until: ev.until } : null;
        break;
      case 'hap':
        // Whoever comes late is told what is going on, but not with a shout.
        this.hap = ev.h; this.heard = Math.max(0, this.tl.view - ev.h.t - 30);
        if (this.heard === 0) { audio.play('speaker'); ui.speaker(ev.h.k, ev.h.v as Species); }
        break;
      case 'geese': if (!late) { this.flight = this.tl.view; audio.geese(); ui.cue('geese', 0, 1); } break;
      case 'rain': this.shower = { t: ev.t, until: ev.until }; if (!late && this.tl.view < ev.t) { audio.play('thunder'); ui.cue('thunder', 0, 1); } break;
      case 'upshot': {
        const mine = !!this.me?.animal && ev.ids.includes(this.me.animal), a = ev.ids.length === 1 ? this.list.find((q) => q.id === ev.ids[0]) : undefined;
        if (ev.k === 'three') this.smears = { ids: ev.ids, until: this.tl.view + 5 * TICK_RATE };
        if (ev.k === 'fox' && a) { audio.play('feathers', at(a.x, a.z)); this.fx.puff(a.x, 0.4, a.z, 'feather', 9); }
        if (ev.k !== 'fox' || mine) ui.upshot(ev.k, ev.n, ev.of, mine);
        break;
      }
    }
  }

  /** What a finished job looks and sounds like. Whoever comes late finds the result without the noise. */
  private onTrace(e: Trace): void {
    if (this.tl.view - e.t > 40) return;
    const { audio } = this.p, at = { x: e.x, y: 0.3, z: e.z }, fx = this.fx;
    switch (e.k) {
      case 'egg': audio.play('egg', at); fx.puff(e.x, 0.15, e.z, 'straw', 5); break;
      case 'hole': audio.play('pluck', at); fx.puff(e.x, 0.1, e.z, 'earth', 6); break;
      case 'rope': audio.play('snap', at); fx.puff(e.x, 0.7, e.z, 'straw', 5); break;
      case 'post': audio.play('topple', at); fx.puff(e.x, 0.1, e.z, 'earth', 8); fx.puff(e.x, 0.6, e.z, 'chip', 4); break;
      case 'key': audio.play('jingle', { ...at, y: 1 }); break;
      case 'latch': audio.play('latch', { ...at, y: 0.8 }); break;
      case 'bubbles': audio.play('bubbles', { ...at, y: 0 }); fx.bubbles(e.x, e.z); break;
      case 'heap': audio.play('heap', at); fx.puff(e.x, 0.2, e.z, 'earth', 12); break;
      case 'wagon': audio.play('groan', at); break;
      case 'bell': audio.play('ring', { ...at, y: 1.7 }); this.cue('ring', e.x, e.z, 110); break;
      case 'trap': audio.play(e.n ? 'knock' : 'mend', { ...at, y: 1.1 }); break;
      case 'bike': break;
    }
  }

  /** The box on the post sends its picture. It is taken from the yard as it stands on this very screen. */
  private onTrap(i: number, photo: object | null): void {
    const p = this.map.traps[i];
    if (!p || this.ph?.phase !== 'hunt') return;
    if (!photo) { this.p.ui.trap(i, null); return; }
    this.animals.wake();
    this.p.ui.trap(i, this.lab.blurred({ x: p.x + Math.sin(p.yaw) * 0.3, y: 1.15, z: p.z + Math.cos(p.yaw) * 0.3, yaw: p.yaw, pitch: -0.05, fov: 62 }, this.unseen));
  }
  /** Never in any picture: your own hands, your own marks. */
  private get unseen(): THREE.Object3D[] { return [this.hands.root, this.echoRing, this.farm.marks]; }

  private onShot(ev: Extract<WorldEvent, { e: 'shot' }>): void {
    const { ui, audio } = this.p, role = this.ph?.role, behind = role === 'farmer';
    const pos = behind ? undefined : { x: ev.cam.x, y: 1.5, z: ev.cam.z };
    const mine = ev.ok && ev.id === this.exposedId;
    audio.play('shutter', pos); this.cue('shutter', ev.cam.x, ev.cam.z, 30);
    setTimeout(() => { audio.play(ev.ok ? 'printOk' : 'printBad', pos); this.cue('printer', ev.cam.x, ev.cam.z, 16); }, 260);
    if (!ev.ok) setTimeout(() => audio.play('jam', pos), 1350);
    this.farmerView.fired(); this.hands.fired();
    // The print shows the yard as it was, before the frame drops over the subject.
    this.animals.wake();
    const image = this.lab.instant(ev.cam, [...this.unseen, this.farmerView.root]);
    const print: Print = { image, ok: ev.ok, name: ev.name, sp: ev.sp, caption: ev.c };
    if (ev.ok) { const v = this.animals.views.get(ev.id); v?.snapFrame(ev.cam.x, ev.cam.z); audio.play('caught', pos); if (v) this.pops = this.pops.filter((q) => Math.hypot(q.x - v.x, q.z - v.z) > 1); }
    if (behind || mine) ui.flash();
    if (mine) ui.exposed(print); else ui.print(print);
  }
  /** Remembered because the server stops telling us our animal the moment it is caught. */
  private exposedId = 0;

  private cart(i: number): CartPose { return this.props.cart(i, this.tl.view, this.ph?.epoch ?? -1); }

  // ------------------------------------------------------------ frame
  frame(now: number): void {
    const dt = Math.min(0.1, this.lastNow ? (now - this.lastNow) / 1000 : 0.016); this.lastNow = now; this.time += dt;
    this.retry(now);
    this.conn?.pump(now);
    this.listen(now);
    this.tl.advance(now);
    const ph = this.ph, { camera, renderer, scene, audio, ui } = this.p;
    if (this.me?.animal) this.exposedId = this.me.animal;

    // Look.
    const [mx, my] = this.input.motion();
    if (this.wheel) { if (this.me$.animal) ui.wheelBlocks(this.me$.animal.sp, this.blocks()); ui.wheelMove(mx, my); }
    else if (mx || my) {
      const s = ui.settings, k = 0.0021 * s.sensitivity * (this.fov / FOV_HIP);
      this.yaw = wrap(this.yaw - mx * k); this.pitch -= my * k * (s.invertY ? -1 : 1); this.hands.look(mx, my);
    }
    this.pitch = ph?.role === 'farmer' ? clamp(this.pitch, -1.35, 1.2) : clamp(this.pitch, -1.05, 0.42);

    // Animals as of the drawn moment, then your own body from the near future.
    const view = this.tl.view;
    this.list = this.tl.animals(this.list);
    this.clouds = this.clouds.filter((c) => view < c.until);
    this.seen.length = 0; for (const a of this.list) if (a.act !== Act.Caught) this.seen.push(a);
    const farmerNow = this.tl.farmer();
    this.me$.setNeighbors(this.seen as readonly Target[], this.me?.animal ?? 0, ph?.role === 'hider' && farmerNow && farmerNow.up < 1 ? farmerNow : null);
    this.me$.blocked = !!this.me && (this.now() < this.me.jamUntil || this.now() < this.me.shotAt);
    if (this.playing) this.me$.update(dt, this.now(), view, this.sample, (m) => this.conn?.send(m), { animals: this.seen, clouds: this.clouds });
    else if (ph?.role === 'farmer' && ph.phase === 'prep') this.input.stepped();
    this.overrideSelf();

    while (this.evq.length && this.evq[0].k <= view + 0.5) { const q = this.evq.shift()!, late = view - q.k >= 30; if (!late || q.ev.e === 'trace' || q.ev.e === 'hap' || q.ev.e === 'rain' || q.ev.e === 'bow' || q.ev.e === 'grain' || q.ev.e === 'spill' || q.ev.e === 'eaten') this.happen(q.ev, late); }

    while (this.pops.length && this.pops[0].k <= view) { const q = this.pops.shift()!; audio.play('burst', { x: q.x, y: 0.4, z: q.z }); }

    this.moveCamera(dt, farmerNow);
    const own = this.me$.farmer, up = !!own && own.up > 0.5;
    // In the lobby a heap is only something to look at, but whoever tries it should see what it is good for.
    const raked = getMap(this.map.yard, RULES[this.season].piles); for (const a of this.list) a.low = nestle(raked, a.sp, a.x, a.z);
    this.hands.update(dt, ph?.role === 'farmer' && ph.phase === 'hunt' && !this.resultShown && !up, this.input.aim && !own?.ride, this.jam() > 0, this.me$.drawFarmer()?.speed ?? 0, this.time, ui.settings.reducedShake, !!own?.ride);

    // Everybody who is not the Farmer sees one.
    const hider = ph?.role === 'hider' || ph?.role === 'spectator', shadow = hider && farmerNow && farmerNow.up < 0.5 ? farmerNow : null;
    this.animals.update(this.list, dt, this.stage, camera, shadow);
    const over = ph?.phase === 'results' && this.result ? (this.result.winner === 'farmer' ? 'Win' : 'Lose') : null;
    this.farmerView.update(farmerNow, dt, hider, audio, this.ear, hider ? (x, z) => this.cue('steps', x, z, 14) : null, over);
    if (hider && farmerNow?.jam && ph.phase === 'hunt' && this.time > this.whirrAt) { this.whirrAt = this.time + 1; this.cue('printer', farmerNow.x, farmerNow.z, 16); }
    const carts = this.map.routes.map((_, i) => this.cart(i)), wagon = this.props.wagon(view), rider = own ?? farmerNow, pedals = own ? Math.hypot(own.vx, own.vz) : farmerNow?.speed ?? 0;
    this.happening(view, dt, farmerNow, hider); this.weather(view, dt, farmerNow);
    this.farm.setCarts(carts, dt); this.farm.setProps(this.props, view, !!rider?.ride, this.ph?.epoch ?? -1); this.farm.setPiles(this.piles, view); this.marks(hider);
    this.corn.length = 0; for (const a of this.list) this.corn.push(a); if (farmerNow) this.corn.push(farmerNow); this.farm.rustle(this.corn); this.farm.follow(camera.position.x + Math.sin(this.yaw) * 6, camera.position.z + Math.cos(this.yaw) * 6); this.farm.update(dt, this.time); this.fx.update(dt, camera);
    audio.listener(this.ear.x, this.ear.y, this.ear.z, this.yawNow());
    const loud = ph?.role !== 'waiting' && !(ph?.role === 'farmer' && ph.phase !== 'hunt');
    carts.forEach((c, i) => audio.loop(`cart${i}`, 'cart', c.x, 0.5, c.z, loud && c.moving ? 1 : 0)); audio.loop('wagon', 'wagon', wagon?.x ?? 0, 0.5, wagon?.z ?? 0, loud && wagon?.moving ? 1 : 0);
    audio.loop('bike', 'bike', rider?.x ?? 0, 0.5, rider?.z ?? 0, rider?.ride && ph?.phase === 'hunt' && pedals > 0.3 ? 0.35 + 0.65 * Math.min(1, pedals / 7) : 0);
    if (hider && farmerNow?.ride && pedals > 1 && ph?.phase === 'hunt' && this.time > this.rattleAt) { this.rattleAt = this.time + 1; this.cue('bike', farmerNow.x, farmerNow.z, 30); }
    // Water is heard from wherever it is nearest: the shore of the lake, and the stream.
    const ex = this.ear.x - POND.x, ez = this.ear.z - POND.z, out = Math.max(1, Math.hypot(ex / POND.rx, ez / POND.rz)), brook = streamAt(this.ear.x, this.ear.z);
    audio.loop('pond', 'water', POND.x + ex / out, 0, POND.z + ez / out, loud ? 0.7 : 0); audio.loop('brook', 'water', brook.x, 0, brook.z, loud && out > 1 ? 0.5 : 0);
    if (farmerNow) audio.loop('jam', 'jamWhirr', farmerNow.x, 1.4, farmerNow.z, farmerNow.jam && ph?.phase === 'hunt' ? 1 : 0); else audio.loop('jam', 'jamWhirr', 0, 0, 0, 0);

    this.echoRing.visible = this.echo && !!this.me$.animal;
    if (this.echoRing.visible) { const e = this.echoPoint(); this.echoRing.position.set(e.x, 0.05, e.z); const m = this.echoRing.material as THREE.MeshBasicMaterial; m.opacity = e.ok ? 0.85 : 0.3; this.echoRing.scale.setScalar(1 + Math.sin(this.time * 6) * 0.08); }
    this.hud(now); this.nameTags();
    // Shadows are half the price of a frame. Sixty times a second is enough for them, thirty on a modest machine.
    this.shade += dt; renderer.shadowMap.autoUpdate = false;
    if (this.shade > (this.q === 'high' ? 0.014 : 0.03)) { this.shade = 0; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    // What first turns up in the middle of a round is shown to the renderer once, behind the curtain. Its shader is ready by then.
    if (this.cold) {
      this.cold = false; const late: THREE.Object3D[] = [this.echoRing]; scene.traverse((o) => { if (LATE.includes(o.name)) late.push(o); });
      const was = late.map((o) => [o.visible, o.frustumCulled] as const); for (const o of late) { o.visible = true; o.frustumCulled = false; }
      renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); late.forEach((o, i) => { [o.visible, o.frustumCulled] = was[i]; });
    }
    this.stats.calls = renderer.info.render.calls; this.stats.tris = renderer.info.render.triangles; this.stats.error = this.me$.error;
    this.govern(dt);
  }

  /** Sights and noises of whatever the whole yard is going through. Everything follows from the clock, so every screen shows the same. */
  private happening(view: number, dt: number, farmer: ReturnType<Timeline['farmer']>, hider: boolean): void {
    const { audio, camera } = this.p, on = this.ph?.phase === 'hunt' && this.ph.role !== 'waiting';
    if (this.hap && (!on || view > this.hap.until + 10)) this.hap = null;
    if (this.bow && view > this.bow.until) this.bow = null;
    if (this.smears && view > this.smears.until) this.smears = null;
    // After a pause behind another tab, what was missed is missed.
    const h = this.hap, t = h ? view - h.t : 0, was = Math.max(this.heard, t - 30), due = (at: number): boolean => was < at && t >= at;
    this.heard = Math.max(was, t);
    let saucer = 0, wind = 0, spray = 0, pant = 0, sx = 0, sy = 5, sz = 0, fx = 0, fz = 0;
    if (h) {
      if (h.k === 'three') { for (const s of STROKES) if (due(s)) audio.play('stroke'); if (due(EXPOSE[0])) audio.play('exposure'); }
      if (h.k === 'dark') { if (due(4)) audio.play('powerOff'); if (due(h.until - h.t - 20)) audio.play('powerOn'); }
      if (h.k === 'burnt') { if (due(2)) audio.play('lid'); if (due(24)) audio.play('rumble'); }
      if (h.k === 'heap' && due(3)) { audio.play('crash', { x: h.x, y: 0.5, z: h.z }); this.cue('crash', h.x, h.z, 90); }
      if (h.k === 'gust') { if (due(GUST_FROM)) audio.play('whoosh'); wind = blow(h, view); }
      if (h.k === 'sprinkler') { spray = Math.min(1, t / 16, Math.max(0, h.until - view) / 12); if (due(2) || due(h.until - h.t - 6)) for (let i = 0; i < h.path.length; i += 2) { audio.play(t < 40 ? 'hissOn' : 'hissOff', { x: h.path[i], y: 0.4, z: h.path[i + 1] }); if (t < 40) this.cue('spray', h.path[i], h.path[i + 1], 30); } }
      if (h.k === 'ufo') {
        const p = ufoPose(h, view); sx = p.x; sy = p.y; sz = p.z; saucer = view < h.until ? 1 : 0;
        if (due(10)) { audio.play('saucerIn', p); this.cue('saucer', h.x, h.z, 120); }
        if (due(UFO_OVER)) audio.play('saucerLift', p); if (due(UFO_DROP)) audio.play('saucerDrop', p); if (due(UFO_DROP + 14)) audio.play('saucerOut', p);
      }
      const f = h.k === 'fox' ? foxPose(h, view) : null;
      if (f) { fx = f.x; fz = f.z; pant = 1; if (Math.floor(t / 52) !== Math.floor(was / 52) || due(1)) { audio.play('yap', { x: fx, y: 0.5, z: fz }); this.cue('fox', fx, fz, 26); } }
    }
    audio.loop('saucer', 'saucer', sx, sy, sz, saucer); audio.loop('wind', 'wind', 0, 0, 0, wind); audio.loop('fox', 'pant', fx, 0.3, fz, pant);
    for (let i = 0; i < 3; i++) audio.loop(`spray${i}`, 'spray', h?.path[i * 2] ?? 0, 0.3, h?.path[i * 2 + 1] ?? 0, h?.k === 'sprinkler' && h.path.length > i * 2 ? spray : 0);
    // Only for the one who did it: was that the "one"? Everybody else has to look.
    const b = this.me$.animal, trick = !!b && (b.act === Act.Act2 || b.act === Act.Hop || b.act === Act.Burrow || b.call > 0);
    if (h?.k === 'radio' && trick && !this.trick) { const o = onBar(h, view), off = o > BAR / 2 ? o - BAR : o; audio.play(off >= -3 && off <= 4 ? 'onBeat' : 'offBeat'); }
    this.trick = trick;
    audio.radio(h?.k === 'radio' && view < h.until ? Math.max(0, t) / TICK_RATE : null);
    const own = this.me$.drawFarmer(), torch = this.ph?.role === 'farmer' && own ? { x: own.x, y: EYE + own.up, z: own.z, yaw: this.yaw, pitch: this.pitch } : farmer ? { x: farmer.x, y: EYE + farmer.up, z: farmer.z, yaw: farmer.yaw, pitch: farmer.pitch } : null;
    this.haps.update({ h, tick: view, dt, time: this.time, camera, torch, dark: h?.k === 'dark' && view <= h.until ? dimness(h, Math.floor(view)) : 0, animals: this.list, smears: this.smears?.ids ?? null, bow: this.bow?.id ?? 0, farmer: !hider });
    this.stage.look = h?.k === 'ufo' && t > 12 && t < UFO_DROP + 16 ? { x: sx, y: sy, z: sz } : this.overhead(view);
  }
  /** Wild geese cross the sky for a few seconds, and whoever is standing about looks up at them. People's animals, too: nobody can forget to. */
  private overhead(view: number): { x: number; y: number; z: number } | null {
    const t = (view - this.flight) / TICK_RATE;
    return t > 0.7 && t < 4.2 ? { x: -60 + t * 30, y: 34, z: 25 - t * 12 } : null;
  }

  /** What the season does to the yard: what falls from the sky, what is left in the frost, and who rustles in the leaves. */
  private weather(view: number, dt: number, farmer: ReturnType<Timeline['farmer']>): void {
    const { camera, audio } = this.p, h = this.hap, s = this.shower;
    if (s && (view > s.until || this.ph?.phase !== 'hunt')) this.shower = null;
    const pour = s ? clamp((view - s.t) / TICK_RATE, 0, 1) * clamp((s.until - view) / TICK_RATE, 0, 1) : 0, snow = h?.k === 'snow' ? clamp((view - h.t) / TICK_RATE, 0, 1) * clamp((h.until - view) / (TICK_RATE * 1.5), 0, 1) : 0;
    this.pour = pour; audio.rain(pour);
    const frost = this.season === 'winter' && RULES.winter.frost, t = Math.floor(view);
    // One step per tick of news, however many frames that takes. Without news everybody on the screen stands still, and that is not true.
    if (frost && t > this.trod && t <= (this.tl.latest?.tick ?? 0) + 5 && this.ph && this.ph.phase !== 'results') {
      if (snow > 0.35) this.tracks.cover();
      this.tracks.step((this.trod = t), this.walkers(farmer));
    }
    this.scuffs.update(frost ? this.tracks : null, view);
    this.heaps.update(dt, this.time, camera, this.corn); this.finery.update(dt, this.time, h?.k === 'dark' && view <= h.until ? dimness(h, t) : 0);
    const at = this.list.find((a) => a.id === (this.me?.animal || -1)) ?? camera.position;
    this.air.update({ season: this.season, time: this.time, dt, camera, focus: { x: at.x, z: at.z }, rain: pour, snow, dark: h?.k === 'dark' && view <= h.until ? dimness(h, t) : 0 });
  }
  /** 0..1, how hard it pours on this screen. */
  private pour = 0;
  private *walkers(farmer: ReturnType<Timeline['farmer']>): Iterable<{ key: number; x: number; z: number; y: number; swim: boolean; act: number }> {
    for (const a of this.list) if (a.act !== Act.Caught) yield { key: a.id, x: a.x, z: a.z, y: a.y, swim: a.swim, act: a.act };
    const own = this.me$.farmer, f = own ?? farmer;
    if (f) yield { key: 0, x: f.x, z: f.z, y: f.up, swim: false, act: 0 };
  }

  /** The same for the corner of the screen. */
  private hapLine(t: number, self: { x: number; z: number; sp?: Species } | null): HapLine | null {
    const h = this.hap;
    if (!h || t > h.until || this.ph?.phase !== 'hunt') return null;
    const sp = self?.sp, me = sp === undefined || this.ph.role !== 'hider' ? 0 : 1 << sp;
    let at: { x: number; z: number } | null = null;
    if (h.k === 'roll' || h.k === 'heap') at = h; else if (h.k === 'sprinkler' && self) for (let i = 0, bd = Infinity; i < h.path.length; i += 2) { const d = Math.hypot(h.path[i] - self.x, h.path[i + 1] - self.z); if (d < bd) { bd = d; at = { x: h.path[i], z: h.path[i + 1] }; } }
    const here = self ?? this.me$.drawFarmer(), metres = at && here ? Math.hypot(at.x - here.x, at.z - here.z) : 0, bar = h.k === 'radio' ? onBar(h, t) : -1;
    return {
      k: h.k, left: Math.max(0, Math.ceil((h.until - t) / TICK_RATE)), sp: (h.k === 'roll' ? h.v : 0) as Species,
      mine: !!me && (h.k === 'roll' ? sp === h.v : h.k === 'sprinkler' ? (me & (WET | DRY)) !== 0 && metres < 15 : h.k === 'ufo' ? t < h.t + UFO_LIFT : h.k !== 'heap'),
      way: at && here && (h.k !== 'roll' || !!me) ? { angle: -wrap(yawTo(here.x, here.z, at.x, at.z) - this.yaw), metres } : null,
      wind: h.k === 'gust' && t >= h.t ? -wrap(h.v - this.yaw) : null, beat: bar < 0 ? -1 : bar / BAR,
    };
  }

  private readonly corn: { x: number; z: number; speed: number }[] = [];
  private rattleAt = 0; private markAt = 0; private wasRide = false; private stroke = 0; private creakAt = 0;
  /** Rings around the places on your own list. Ten times a second is plenty. */
  private marks(on: boolean): void {
    if (this.time < this.markAt) return;
    this.markAt = this.time + 0.1;
    const b = this.me$.animal ?? this.me$.ghost, jobs = this.me?.jobs ?? [];
    this.farm.setMarks(on && b && jobs.length && this.ph && this.mode === 'room' && (this.ph.phase === 'hunt' || this.ph.phase === 'prep' || (this.ph.phase === 'lobby' && !this.lesson.taught)) ? choreMarks(jobs, this.me$.stepEnv, b, this.me$.animal?.sp ?? null) : []);
  }

  private overrideSelf(): void {
    const b = this.me$.animal, d = this.me$.drawAnimal(), id = this.me?.animal ?? 0;
    if (!b || !d || !id) return;
    let s = this.list.find((a) => a.id === id);
    if (!s) { const l = this.tl.last(id); if (!l) return; this.list.push((s = { ...l, actF: l.actT })); }
    s.sp = b.sp; s.act = b.act; s.actT = b.actT; s.actF = d.actF; s.x = d.x; s.y = d.y; s.z = d.z; s.yaw = d.yaw; s.speed = d.speed; s.call = b.call; s.mud = b.mud > 0; s.swim = b.swim; s.mouth = b.mouth;
  }

  private moveCamera(dt: number, farmer: ReturnType<Timeline['farmer']>): void {
    const c = this.p.camera, ph = this.ph, aspect = innerWidth / Math.max(1, innerHeight);
    if (this.pose) { aimCamera(c, this.pose, aspect); this.ear.copy(c.position); return; }
    let fov = FOV_HIP - 10; c.near = NEAR; CLEAR.value = ph?.role === 'farmer' && ph.phase !== 'results' ? 0 : 2.4;
    if (ph?.phase === 'results' && this.resultShown) {
      const t = this.time * 0.05; c.position.set(Math.sin(t) * 15, 5.4, 2 + Math.cos(t) * 15); c.lookAt(0, 0.6, 0); c.fov = 55; c.aspect = aspect; c.updateProjectionMatrix(); this.ear.copy(c.position); return;
    }
    const own = this.me$.drawFarmer() ?? (ph?.role === 'farmer' ? farmer : null), ghost = this.me$.drawGhost(), calm = this.p.ui.settings.reducedShake;
    if (ph?.role === 'farmer' && own) {
      const ride = !!this.me$.farmer?.ride, high = own.up > 0.5, aiming = this.input.aim && this.jam() === 0 && !ride && (!high || !this.me$.farmer?.climb);
      this.fov += ((aiming ? (high ? FOV_FAR : FOV_AIM) : FOV_HIP + (ride ? Math.min(8, own.speed) : 0)) - this.fov) * (1 - Math.exp(-dt * (high ? 9 : 16)));
      // With the field glasses up one leans past the posts.
      if (aiming && high) c.near = 2.4;
      const sp = own.speed, bob = calm || high ? 0 : ride ? Math.sin(this.time * 23) * 0.006 * Math.min(1, sp / 6) : Math.sin(this.time * (sp > 3.5 ? 13 : 9)) * 0.022 * Math.min(1, sp / 3) * (aiming ? 0.2 : 1);
      aimCamera(c, { x: own.x, y: EYE + own.up + bob - (ride ? 0.12 : 0), z: own.z, yaw: this.yaw, pitch: this.pitch, fov: this.fov }, aspect);
      this.ear.copy(c.position); return;
    }
    if (ghost) {
      this.fov += (FOV_HIP + 4 - this.fov) * (1 - Math.exp(-dt * 6));
      aimCamera(c, { x: ghost.x, y: GHOST.eye + (calm ? 0 : Math.sin(this.time * 1.3) * 0.05), z: ghost.z, yaw: this.yaw, pitch: this.pitch, fov: this.fov }, aspect);
      this.ear.copy(c.position); return;
    }
    const s = this.list.find((a) => a.id === (this.me?.animal || -1));
    if (!s) {
      // Nobody to follow yet: hold the postcard view through the gate.
      aimCamera(c, { x: 0, y: 1.7, z: GATE.z + 7.4, yaw: Math.PI, pitch: -0.02, fov }, aspect); this.ear.copy(c.position); return;
    }
    const busy = !!this.me$.animal?.work;
    const sp = SPEC[s.sp], k = 1 - Math.exp(-dt * 7), title = this.mode === 'title';
    // On the title page the sign has to be in the picture, even behind a rabbit.
    this.camY += ((title ? Math.max(0.85, sp.camY) : sp.camY * s.size) - this.camY) * k; this.camD += ((title ? Math.max(5.1, sp.camD * 1.08) : sp.camD) - this.camD) * k;
    const d = aimDir(this.yaw, this.pitch), fy = s.y + this.camY + 0.12;
    // A boom with a little thickness: three rays keep the lens out of corners.
    let room = this.camD; const big = this.props.solids(this.tl.view, this.ph?.epoch ?? -1, this.behind);
    for (const o of [0, 0.16, -0.16]) room = Math.min(room, raycast(this.map, big, s.x + Math.cos(this.yaw) * o, fy, s.z - Math.sin(this.yaw) * o, -d[0], -d[1], -d[2], this.camD + 0.25, true) - 0.25);
    room = Math.max(0.45, room);
    this.boom = room < this.boom ? room : this.boom + (room - this.boom) * (1 - Math.exp(-dt * 5));
    const y = Math.max(0.22, fy - d[1] * this.boom); CLEAR.value = this.boom;
    if (ph?.phase === 'hunt') fov = busy ? FOV_WORK : 60;
    this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 5));
    aimCamera(c, { x: s.x - d[0] * this.boom, y, z: s.z - d[2] * this.boom, yaw: this.yaw, pitch: this.pitch, fov: this.fov }, aspect);
    this.ear.set(lerp(s.x, c.position.x, 0.25), s.y + this.camY, lerp(s.z, c.position.z, 0.25));
  }

  private jam(): number { const m = this.me; if (!m || this.ph?.role !== 'farmer') return 0; const left = m.jamUntil - this.now(); return left > 0 ? clamp(left / Math.max(1, m.jamLen), 0, 1) : 0; }

  private lastFocus = 0;
  private hud(now: number): void {
    const ph = this.ph, me = this.me, { ui, audio } = this.p;
    if (!ph) return;
    const t = this.tl.server(now), left = ph.ends ? Math.max(0, Math.ceil((ph.ends - t) / TICK_RATE)) : null;
    if (this.mode === 'title') { ui.hud(null); return; }
    if (this.holdUntil) ui.hold({ seconds: Math.max(1, Math.ceil((this.holdUntil - now) / 1000)), farmerName: ph.farmerName, mine: ph.role === 'farmer' });
    if (ph.role === 'waiting' && ph.phase !== 'lobby') { ui.waiting(left ?? 0); return; } else ui.waiting(null);
    // Curtain when the mouse got away.
    const need = this.wantsLock() && !this.input.locked && !ui.busy;
    if (need !== this.paused) { if (!need) { this.paused = false; ui.paused(false); } else if (!this.pauseSince) this.pauseSince = now; else if (now - this.pauseSince > 350) { this.paused = true; ui.paused(true); } } else this.pauseSince = 0;

    if (ph.phase === 'results') {
      if (this.result && !this.resultShown && now >= this.resultAt) this.reveal(this.result);
      // One picture a frame, or the results would come in with a jolt.
      if (this.resultShown && this.darkroom.length && now > this.resultAt + 900) this.develop(this.darkroom.shift()!);
      if (this.resultShown && Math.floor(now / 400) !== Math.floor((now - 16) / 400)) this.showReady();
      ui.hud(null); return;
    }
    if (ph.phase === 'loading') { ui.hud(null); return; }
    const sec = left ?? -1;
    if (sec !== this.lastSecond) { if (ph.phase !== 'lobby' && sec > 0 && sec <= (ph.phase === 'hunt' ? 10 : 5) && this.lastSecond > sec) audio.play('countdown', { gain: 0.6 }); this.lastSecond = sec; }
    if (ph.phase === 'prep' && ph.role === 'farmer') { ui.darkroom({ seconds: left ?? 0, card: me?.card ?? null, hiders: ph.hiders, need: ph.need, film: ph.film, total: ph.total, hand: me?.hand ?? null, match: ph.match, season: ph.season }); return; }
    if (ph.phase === 'prep' && ph.role === 'hider') ui.picker(me && !me.picked ? Math.max(0, (left ?? 0) - 10) : null, helpers(me?.jobs ?? []));

    const a = this.me$.animal, ft = this.me$.focusT;
    const focus = ph.role === 'farmer' ? clamp(ft / FOCUS_TICKS, 0, 1) : 0;
    if (focus === 1 && this.lastFocus < 1) audio.play('focusLock'); else if (focus > 0 && this.lastFocus === 0) audio.play('focusTick');
    this.lastFocus = focus;
    const jam = this.jam();
    if (ph.role === 'farmer' && this.input.shooting && now > this.dryAt && (jam > 0 || (this.input.aim && focus < 1))) { this.dryAt = now + 450; audio.play('dry'); if (jam > 0) ui.toast('jammed'); }
    const f = this.me$.farmer, g = this.me$.ghost, env = this.me$.stepEnv, jobs = me?.jobs ?? [], self = a ?? g;
    if (f) this.equipment(f, now);
    if (ph.phase === 'lobby' && a) this.learn(a, jobs);
    const job = ph.phase !== 'hunt' && ph.phase !== 'lobby' ? null : a ? bodyWork(a, env) : g ? ghostWork(g, jobs, env) : null;
    // Only the one at work hears that it sticks.
    if (job?.work?.pull && now > this.creakAt) { this.creakAt = now + 620; audio.play('creak', { gain: 0.8 }); }
    const state: HudState = {
      lesson: ph.phase === 'lobby' && !this.lesson.taught ? { eat: this.lesson.eat, change: this.lesson.change, chore: this.lesson.chore } : null,
      match: ph.match, hap: this.hapLine(t, self ? { x: self.x, z: self.z, sp: a?.sp } : null), prank: me?.prank && t < me.prank.until ? { a: me.prank.a, b: me.prank.b, left: clamp((me.prank.until - t) / PRANK_TICKS, 0, 1) } : null,
      season: this.season, rain: this.shower && t <= this.shower.until ? { soon: Math.max(0, Math.ceil((this.shower.t - t) / TICK_RATE)), left: Math.max(0, Math.ceil((this.shower.until - t) / TICK_RATE)), dry: !!a && dry(this.map, a.sp, a.x, a.z) } : null,
      group: me && ph.role === 'farmer' ? clamp((me.groupAt - t) / GROUP_EVERY, 0, 1) : 0,
      role: ph.role, phase: ph.phase, seconds: left, left: ph.left, hiders: ph.hiders, need: Math.max(0, ph.need - ph.got), film: ph.film, filmMax: ph.filmMax, practice: ph.practice,
      species: a?.sp ?? 0, acting: !a ? 0 : a.act === Act.Act1 ? 1 : a.act === Act.Act2 || a.act === Act.Hop || a.act === Act.Burrow ? 2 : a.call > 0 ? 3 : 0,
      hunger: me?.hunger ?? 0, food: me?.food ?? 0, morphCd: this.me$.morphCd, card: me?.card ?? null, cardUsed: me?.cardUsed ?? false,
      chores: self && (ph.phase !== 'lobby' || !this.lesson.taught) ? choreLines(jobs, env, self, this.yaw, a?.sp ?? null) : [], use: job?.use?.kind ?? null, work: job?.work ?? null, mouth: a?.mouth ?? 0,
      done: ph.done, total: ph.phase === 'lobby' ? 0 : ph.total,
      hand: f && ph.phase === 'hunt' ? handle(f, env) : null, ride: !!f?.ride, tower: !!f && f.up > 0.5, askew: f ? this.props.askew : [],
      aim: ph.role === 'farmer' && this.input.aim && jam === 0 && !f?.ride, focus, jam, ready: !!me && jam === 0 && t >= me.shotAt,
      grain: me ? clamp((me.grainAt - t) / GRAIN_COOLDOWN, 0, 1) : 0, farmerName: ph.farmerName,
    };
    ui.hud(state);
  }

  /** Eat something, be somebody else, do one job. In any order. */
  private learn(a: NonNullable<Predictor['animal']>, jobs: MeMsg['jobs']): void {
    const l = this.lesson;
    if (l.taught) return;
    if (l.was >= 0 && l.was !== a.sp) l.change = true;
    l.was = a.sp;
    const e = SPEC[a.sp], n = a.act === Act.Act1 ? 1 : a.act === Act.Act2 ? 2 : 0;
    if (n === e.eat && this.me?.food && a.actT >= (n === 1 ? e.act1 : e.act2).peak) l.eat = true;
    if (jobs.length && jobs.every((j) => j.done)) l.chore = true;
    if (!l.over && l.eat && l.change && l.chore) { l.over = true; this.p.audio.play('uiGood'); setTimeout(() => { l.taught = true; localStorage.setItem(LESSON, '1'); }, 3000); }
  }

  /** Sounds and remarks about the Farmer's own bicycle and tower. */
  private equipment(f: NonNullable<Predictor['farmer']>, now: number): void {
    const { ui, audio } = this.p;
    if (f.ride !== this.wasRide) { this.wasRide = f.ride; audio.play('mount'); if (f.ride) audio.play('bikeBell'); }
    if (f.climb && now > this.stroke) { this.stroke = now + 1150; audio.play('ladder'); }
    if (this.input.shooting && now > this.dryAt && (f.ride || f.up > 0.5)) { this.dryAt = now + 900; audio.play('dry'); ui.toast(f.ride ? 'saddle' : 'tower'); }
  }

  private reveal(r: ResultMsg): void {
    this.resultShown = true;
    const hide = this.unwanted;
    this.darkroom = [...r.strip];
    const shot = r.photo ? this.scuffs.asOf(r.photo.tick, () => this.lab.recorded(r.photo!, this.animals.kits, this.animals, this.farm, this.map, hide)) : null;
    this.p.audio.scene('results'); this.p.audio.play('stamp');
    this.p.ui.hud(null);
    this.p.ui.results({
      strip: r.strip.length, scores: r.scores, prizes: r.prizes, match: this.ph!.match, final: r.final,
      winner: r.winner, role: this.ph!.role, practice: this.ph!.practice, farmerName: r.farmerName, caught: r.caught, free: r.free, shots: r.shots, misses: r.misses, why: r.why, need: r.need, got: r.got, done: r.done, total: r.total, duel: r.duel, meId: this.myId,
      photo: shot && r.photo && r.photo.kind !== 'trap' && r.photo.kind !== 'group' ? { image: shot.image, kind: r.photo.kind, sp: r.photo.sp, caption: r.photo.c, labels: shot.labels } : null,
    });
    this.showReady();
    setTimeout(() => { if (this.resultShown) this.showReady(); }, (PHOTO_TICKS / TICK_RATE) * 1000 + 300);
  }

  /** What was not there when the picture was taken. */
  private get unwanted(): THREE.Object3D[] { return [...this.unseen, this.farmerView.root, this.farm.litter, ...this.fx.meshes, this.haps.root]; }
  private develop(p: ResultMsg['strip'][number]): void {
    const s = this.scuffs.asOf(p.tick, () => this.lab.recorded(p, this.animals.kits, this.animals, this.farm, this.map, this.unwanted, 640));
    this.p.ui.strip({ image: s.image, kind: p.kind, sp: p.sp, caption: p.c, labels: s.labels });
  }

  /** Lobby only. In a round nobody wears a name. */
  private nameTags(): void {
    const on = this.ph?.phase === 'lobby' && this.mode === 'room', v = new THREE.Vector3(), c = this.p.camera;
    const live = new Set<number>();
    if (on) for (const t of this.tagList) {
      const a = this.list.find((q) => q.id === t.id);
      if (!a || t.id === this.me?.animal || buried(a.act, a.actT)) continue;
      v.set(a.x, a.y + SPEC[a.sp].hit[2][1] * a.size + 0.42, a.z).project(c);
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      live.add(t.id);
      let e = this.tagEls.get(t.id);
      if (!e) { e = document.createElement('div'); e.className = 'name-tag'; this.p.tags.append(e); this.tagEls.set(t.id, e); }
      if (e.textContent !== t.name) e.textContent = t.name;
      e.style.transform = `translate(-50%,-100%) translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px)`;
    }
    for (const [id, e] of this.tagEls) if (!live.has(id)) { e.remove(); this.tagEls.delete(id); }
  }

  /** Automatic quality only ever steps down, after things have settled. */
  private govern(dt: number): void {
    this.settle += dt; this.fpsT += dt; this.fpsN++;
    if (this.fpsT < 1.5) return;
    const fps = this.fpsN / this.fpsT; this.fpsN = this.fpsT = 0; this.stats.fps = this.meter.fps = fps; this.stats.ping = this.meter.ping ?? 0;
    if (this.p.ui.settings.quality !== 'auto' || this.settle < 5 || document.hidden) return;
    const i = RANK.indexOf(this.q);
    if (i > 0 && fps < (i === 2 ? 48 : 36)) this.applyQuality(RANK[i - 1]);
  }

  /** Read-only peek for automated play-tests (?debug). */
  get debug(): object { return { mode: this.mode, talk: this.talk.probe, lost: !!this.lostAt, phase: this.ph, me: this.me, body: this.me$.animal, farmer: this.me$.farmer, focus: [this.me$.focusId, this.me$.focusT], animals: this.list, players: this.players, stats: this.stats, view: this.tl.view, quality: this.q, yaw: this.yaw, pitch: this.pitch, result: this.result, epoch: this.ph?.epoch, server: this.now(), cart: this.cart(0), ghost: this.me$.ghost, props: this.props, map: this.map, step: this.me$.stepEnv, piles: this.piles, hap: this.hap, board: this.board, season: this.season, next: this.next, shower: this.shower, tracks: this.tracks.marks.length }; }
  look(yaw: number, pitch: number): void { this.yaw = yaw; this.pitch = pitch; }
  /** A tripod, for pictures taken by a script. */
  pose: { x: number; y: number; z: number; yaw: number; pitch: number; fov: number } | null = null;
  get controls(): Input { return this.input; }
}
