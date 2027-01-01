// The conductor: connection, phases, your body, the camera, and who hears what.
import * as THREE from 'three';
import { ECHO_RANGE, EYE, FOCUS_TICKS, FOV_AIM, FOV_HIP, GRAIN_COOLDOWN, GRAIN_RANGE, MORPH_TICKS, PHOTO_TICKS, RECONNECT_MS, TICK_RATE } from '../shared/constants.ts';
import { moveDir, morphBlock, type MorphBlock } from '../shared/body.ts';
import { cartCollider, cartPose, raycast, type Cloud } from '../shared/collide.ts';
import { getMap, GATE, POND, type FarmMap } from '../shared/map.ts';
import { clamp, lerp, wrap, yawTo } from '../shared/math.ts';
import { B, type ClientMsg, type InputMsg, type MeMsg, type PhaseMsg, type PlayerInfo, type ResultMsg, type ServerMsg, type WorldEvent } from '../shared/protocol.ts';
import { aimDir, type Target } from '../shared/sight.ts';
import { Act, ALL_SPECIES, SPEC, type Species } from '../shared/species.ts';
import { AnimalKits, AnimalSet, type Stage } from './animals.ts';
import type { Assets } from './assets.ts';
import type { AudioApi, CueKind, HudState, Print, Quality, Settings, TitleError, UiActions, UiApi } from './contracts.ts';
import { FarmerView, ViewModel } from './farmer.ts';
import { Input } from './input.ts';
import { DEAD_LINE_MS, Meter } from './meter.ts';
import { hello, LocalConn, SocketConn, type Conn } from './net.ts';
import { aimCamera, PhotoLab } from './photo.ts';
import { Predictor } from './predict.ts';
import { FarmView } from './scene/farm.ts';
import { Fx } from './scene/fx.ts';
import { Talk } from './talk/talk.ts';
import { Timeline, type RenderAnimal } from './timeline.ts';

const SESSION = 'lo-duoi.seat', MOVE = 'lo-duoi.move';
/** How long a table that had to move keeps knocking at the new server. */
const MOVE_MS = 60_000;
const RANK: Quality[] = ['low', 'medium', 'high'];
const MORPH_TOAST = { same: 'morphSame', cooldown: 'morphCooldown', busy: 'morphBusy', fit: 'morphFit', water: 'morphWater' } as const;

export interface Parts { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; assets: Assets; ui: UiApi; audio: AudioApi; tags: HTMLElement }

export class Game {
  private readonly input: Input;
  private readonly farm: FarmView; private readonly fx: Fx; private readonly animals: AnimalSet; private readonly farmerView: FarmerView; private readonly hands: ViewModel; private readonly lab: PhotoLab;
  private readonly tl = new Timeline(); private readonly me$ = new Predictor();
  private conn: Conn | null = null;
  private map: FarmMap = getMap(false);

  private mode: 'title' | 'room' = 'title';
  private myId = ''; private code = '';
  private ph: PhaseMsg | null = null; private me: MeMsg | null = null;
  private players: PlayerInfo[] = []; private tagList: { id: number; name: string }[] = []; private readonly tagEls = new Map<number, HTMLElement>();
  private evq: { k: number; ev: WorldEvent }[] = [];
  private piles: { id: number; kind: 'spill' | 'grain'; x: number; z: number; until: number }[] = [];
  private clouds: Cloud[] = [];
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
  private wheel = false; private morph = -1; private echo = false; private echoAt = 0; private whirrAt = 0;
  /** Pops due when a transformation, real or faked, completes. */
  private pops: { k: number; x: number; z: number }[] = [];
  private readonly echoRing: THREE.Mesh;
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
    this.farm = new FarmView(scene, assets.kit?.scene ?? null, assets.cart?.scene ?? null, this.q);
    this.fx = new Fx(scene, this.q);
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
    this.farm.setMap(this.map); this.applySettings(p.ui.settings); this.applyQuality(this.q);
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
    allowVoice: (on) => this.conn?.send({ t: 'voice', on }),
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
    this.farm.setQuality(q); this.fx.setQuality(q); this.settle = 0; this.fpsN = this.fpsT = 0;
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

  /** A new world. `me` stays: the server repeats it only when it changes, so it ends with the connection, not with the phase. */
  private reset(): void {
    this.tl.reset(); this.me$.reset(this.map); this.fx.clear(); this.animals.clear(); this.evq = []; this.piles = []; this.clouds = []; this.pops = [];
    this.stow(); this.fov = FOV_HIP;
    this.result = null; this.resultShown = false; this.morph = -1; this.lastSecond = -1; this.shownPhase = '';
    for (const e of this.tagEls.values()) e.remove(); this.tagEls.clear(); this.tagList = [];
    const u = this.p.ui; u.hud(null); u.results(null); u.picker(null); u.brief(null); u.darkroom(null); u.waiting(null); u.paused(false); u.hold(null); this.paused = false; this.holdUntil = 0;
  }

  private onMsg(m: ServerMsg): void {
    const { ui, audio } = this.p;
    switch (m.t) {
      case 'welcome':
        this.reset(); this.me = null; this.me$.restart(); this.myId = m.id; this.code = m.code;
        if (!this.conn?.local) {
          this.mode = 'room'; sessionStorage.setItem(SESSION, JSON.stringify({ code: m.code, token: m.token, name: this.name }));
          const u = new URL(location.href); u.searchParams.set('room', m.code); history.replaceState(null, '', u);
          this.talk.enter(m.code, m.token);
        }
        break;
      case 'players': this.players = m.list; this.talk.roster(m.list, this.myId, m.voice); ui.voicePeople(m.list, this.myId); if (this.ph?.phase === 'lobby' || this.ph?.role === 'waiting') this.showLobby(); if (this.resultShown) this.showReady(); break;
      case 'phase': this.onPhase(m); break;
      case 'me':
        this.me = m;
        // After a reload the card arrives once the note is already up.
        if (this.ph?.phase === 'prep' && this.ph.role === 'hider') this.brief(m.card);
        break;
      case 'ev':
        for (const ev of m.list) {
          // Your own shutter must answer at once; everything else waits for the frame it belongs to.
          if (this.ph?.role === 'farmer' && (ev.e === 'shot' || ev.e === 'grain' || ev.e === 'fixed' || ev.e === 'quit')) this.happen(ev); else this.evq.push({ k: m.k, ev });
        }
        break;
      case 'tags': this.tagList = m.list; break;
      case 'result': this.result = m; this.resultShown = false; this.resultAt = performance.now() + (m.winner === 'farmer' && m.caught.some((c) => !c.gone) ? 1900 : 500); if (this.ph?.role !== 'waiting') audio.play(this.won(m) ? 'win' : 'lose'); break;
      case 'react': ui.reaction(m.from, m.r); break;
      case 'toast': if (this.mode === 'room') ui.toast(m.key, m.name); if (m.key === 'cardFail' || m.key === 'echoFar' || m.key === 'noFriends' || m.key === 'noJam') audio.play('uiBad'); break;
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
    this.map = getMap(m.small); this.farm.setMap(this.map);
    if (fresh && (m.phase === 'loading' || m.phase === 'lobby' || !was)) this.me$.reset(this.map);
    else { this.me$.stepEnv.map = this.map; }
    this.tl.hold(m.pause > 0); this.holdUntil = m.pause ? performance.now() + m.pause * 1000 : 0;
    if (m.pause) this.stow(); else ui.hold(null);
    if (!fresh && m.phase === 'hunt' && m.film === 1 && (was?.film ?? 0) > 1) ui.toast('lastFilm');
    this.me$.epoch = m.epoch; this.me$.freeMorph = m.phase === 'lobby';
    if (m.role !== 'hider' || (m.phase !== 'lobby' && m.phase !== 'prep' && m.phase !== 'hunt')) this.stow();
    // Just photographed: hand the mouse back for the audience seats.
    if (m.role === 'spectator' && was?.role !== 'spectator') this.input.unlock();
    if (m.role === 'waiting' && m.phase !== 'lobby') { this.input.unlock(); this.showLobby(); audio.scene('menu'); return; }
    switch (m.phase) {
      case 'lobby': if (this.mode === 'room') { if (m.practice && was && was.phase !== 'lobby') { this.toTitle(); return; } if (fresh) this.input.unlock(); this.showLobby(); audio.scene('menu'); } break;
      case 'loading': this.conn?.send({ t: 'loaded' }); if (fresh) { this.yaw = m.role === 'farmer' ? this.map.farmerStart.yaw : this.yaw; this.pitch = m.role === 'farmer' ? -0.06 : -0.24; } break;
      case 'prep':
        if (m.role === 'hider') { if (fresh) { this.brief(this.me?.card ?? null); if (!this.me?.picked) this.input.unlock(); } audio.scene('yard'); } else { if (fresh && m.role === 'farmer') this.input.lock(); audio.scene('darkroom'); }
        break;
      case 'hunt':
        if (!fresh) break;
        ui.brief(null); ui.picker(null); ui.darkroom(null); audio.scene('yard');
        if (m.role === 'farmer') { this.yaw = this.map.farmerStart.yaw; this.pitch = -0.06; }
        break;
      case 'results': if (fresh) { this.input.unlock(); ui.picker(null); ui.brief(null); ui.darkroom(null); } break;
    }
  }
  private brief(card: MeMsg['card']): void { const p = this.ph!; this.p.ui.brief({ card, farmerName: p.farmerName, need: p.need, film: p.film }); }
  private showLobby(): void {
    if (this.mode !== 'room' || this.conn?.local) return;
    const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', this.code);
    this.p.ui.lobby({ code: this.code, link: u.href, players: this.players, meId: this.myId, practice: false, running: this.ph?.role === 'waiting' && this.ph.phase !== 'lobby' });
  }
  private showReady(): void {
    const meP = this.players.find((q) => q.id === this.myId);
    this.p.ui.resultsReady({ canRematch: !!this.ph && this.tl.server(performance.now()) >= this.ph.ends, isHost: !!meP?.host || !!this.conn?.local, players: this.players, meId: this.myId });
  }

  // ------------------------------------------------------------ input
  private get playing(): boolean { const p = this.ph; return !!p && !this.lostAt && !p.pause && (p.phase === 'lobby' || (p.phase === 'prep' && p.role === 'hider') || p.phase === 'hunt') && (p.role === 'hider' || p.role === 'farmer'); }
  private wantsLock(click = false): boolean {
    const p = this.ph;
    if (!p || this.mode !== 'room' || this.noLock) return false;
    if (p.phase === 'lobby') return click;
    if (p.phase === 'prep') return p.role === 'farmer' || (p.role === 'hider' && !!this.me?.picked);
    return p.phase === 'hunt' && (p.role === 'hider' || p.role === 'farmer');
  }

  private key(code: string, down: boolean): void {
    const ph = this.ph, ui = this.p.ui;
    if (!ph || !this.playing) return;
    if (ph.role === 'hider') {
      const body = this.me$.animal;
      if (code === 'KeyQ' && body) {
        if (down) { this.wheel = true; ui.wheelOpen(body.sp, this.blocks()); this.p.audio.play('uiOpen'); }
        else if (this.wheel) this.closeWheel(body.sp);
      }
      if (code === 'KeyF' && ph.phase === 'hunt' && this.me?.card) {
        if (this.me.cardUsed) { if (down) ui.toast('cardUsed'); } else if (this.me.card !== 'echo') { if (down) this.conn?.send({ t: 'card' }); } else if (down) { this.echo = true; this.echoAt = performance.now(); } else if (this.echo) { this.echo = false; if (performance.now() - this.echoAt < 180) ui.toast('echoHold'); else { const e = this.echoPoint(); this.conn?.send({ t: 'card', x: e.x, z: e.z }); } }
      }
    } else if (ph.phase === 'hunt' && down) {
      if (code === 'KeyF' && this.me?.card) { if (this.me.cardUsed) ui.toast('cardUsed'); else this.conn?.send({ t: 'card' }); }
      if (code === 'KeyE' && this.me && this.me$.farmer) {
        if (this.now() < this.me.grainAt) { ui.toast('noGrain'); return; }
        const d = aimDir(this.yaw, this.pitch), f = this.me$.farmer, r = d[1] < -0.02 ? Math.min(GRAIN_RANGE, (EYE / -d[1]) * Math.hypot(d[0], d[2])) : GRAIN_RANGE;
        const wall = raycast(this.map, null, f.x, 0.6, f.z, Math.sin(this.yaw), 0, Math.cos(this.yaw), r + 0.4) - 0.4;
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
      if (i.held('Digit1', 'Numpad1')) b |= B.act1; if (i.held('Digit2', 'Numpad2')) b |= B.act2; if (i.held('Digit3', 'Numpad3')) b |= B.call;
    } else { if (i.aim || i.fired) b |= B.aim; if (i.fired) b |= B.shoot; }
    const m: InputMsg = { t: 'i', s, b, m: f || r ? Math.atan2(d.mx, d.mz) : 0, y: this.yaw, p: this.pitch, v, k: this.morph };
    this.morph = -1; i.stepped();
    return m;
  };
  private now(): number { return this.tl.server(performance.now()); }

  private echoPoint(): { x: number; z: number; ok: boolean } {
    const c = this.p.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
    const o = c.position, a = this.me$.animal!;
    let t = raycast(this.map, null, o.x, o.y, o.z, d.x, d.y, d.z, 24) - 0.3;
    if (d.y < -0.01) t = Math.min(t, (o.y - 0.05) / -d.y);
    let x = o.x + d.x * t, z = o.z + d.z * t;
    const dist = Math.hypot(x - a.x, z - a.z), far = dist > ECHO_RANGE - 0.2;
    if (far) { const k = (ECHO_RANGE - 0.3) / dist; x = a.x + (x - a.x) * k; z = a.z + (z - a.z) * k; }
    return { x, z, ok: true };
  }

  // ------------------------------------------------------------ events
  private cue(kind: CueKind, x: number, z: number, reach: number, id = 0): void {
    if (!this.p.ui.settings.cues || !this.ph || (this.ph.phase !== 'hunt' && this.ph.phase !== 'prep')) return;
    // Your own noises are no news to you. The ear floats behind the body, so measure from the body.
    const b = this.me$.animal;
    if ((id && id === this.me?.animal) || (b && Math.hypot(x - b.x, z - b.z) < 0.9)) return;
    const d = Math.hypot(x - this.ear.x, z - this.ear.z);
    if (d > reach || d < 0.8) return;
    this.p.ui.cue(kind, -wrap(yawTo(this.ear.x, this.ear.z, x, z) - this.yawNow()), 1 - d / reach);
  }
  private yawNow(): number { return this.ph?.role === 'spectator' ? this.tl.farmer()?.yaw ?? this.yaw : this.yaw; }

  private happen(ev: WorldEvent): void {
    const { audio, ui } = this.p, at = (x: number, z: number, y = 0.5) => ({ x, y, z });
    switch (ev.e) {
      case 'morph': audio.play('hybrid', { ...at(ev.x, ev.z), a: ev.a, b: ev.b }); this.cue('morph', ev.x, ev.z, 15); this.pops.push({ k: this.tl.view + MORPH_TICKS, x: ev.x, z: ev.z }); break;
      case 'growl': audio.play('growl', at(ev.x, ev.z)); this.cue('growl', ev.x, ev.z, 13); break;
      case 'dust': this.fx.hayCloud(ev.x, ev.z, Math.max(0.2, (ev.until - this.tl.view) / TICK_RATE)); this.clouds.push({ x: ev.x, z: ev.z, until: ev.until }); audio.play('hay', at(ev.x, ev.z)); break;
      case 'sneeze': audio.play('sneeze', at(ev.x, ev.z)); this.cue('sneeze', ev.x, ev.z, 20); break;
      case 'grain': this.piles.push({ id: ev.id, kind: 'grain', x: ev.x, z: ev.z, until: ev.until }); audio.play('grain', at(ev.x, ev.z)); this.cue('grain', ev.x, ev.z, 16); break;
      case 'spill': this.piles.push({ id: ev.id, kind: 'spill', x: ev.x, z: ev.z, until: ev.until }); audio.play('spill', at(ev.x, ev.z)); break;
      case 'eaten': this.piles = this.piles.filter((p) => p.id !== ev.id); break;
      case 'bell': { const c = this.cart(); audio.play('bell', at(c.x, c.z, 1.3)); this.cue('bell', c.x, c.z, 60); break; }
      case 'quit': audio.play('whistle', at(ev.x, ev.z, 1.6)); this.cue('whistle', ev.x, ev.z, 30); break;
      case 'fixed': { const f = this.tl.farmer(); audio.play('fixed', f ? at(f.x, f.z, 1.4) : undefined); break; }
      case 'shot': this.onShot(ev); break;
    }
    void ui;
  }

  private onShot(ev: Extract<WorldEvent, { e: 'shot' }>): void {
    const { ui, audio } = this.p, role = this.ph?.role, behind = role === 'farmer' || role === 'spectator';
    const pos = behind ? undefined : { x: ev.cam.x, y: 1.5, z: ev.cam.z };
    const mine = ev.ok && ev.id === this.exposedId;
    audio.play('shutter', pos); this.cue('shutter', ev.cam.x, ev.cam.z, 30);
    setTimeout(() => { audio.play(ev.ok ? 'printOk' : 'printBad', pos); this.cue('printer', ev.cam.x, ev.cam.z, 16); }, 260);
    if (!ev.ok) setTimeout(() => audio.play('jam', pos), 1350);
    this.farmerView.fired(); this.hands.fired();
    // The print shows the yard as it was, before the frame drops over the subject.
    this.animals.wake();
    const image = this.lab.instant(ev.cam, [this.hands.root, this.farmerView.root, this.echoRing]);
    const print: Print = { image, ok: ev.ok, name: ev.name, sp: ev.sp, caption: ev.c };
    if (ev.ok) { const v = this.animals.views.get(ev.id); v?.snapFrame(ev.cam.x, ev.cam.z); audio.play('caught', pos); if (v) this.pops = this.pops.filter((q) => Math.hypot(q.x - v.x, q.z - v.z) > 1); }
    if (behind || mine) ui.flash();
    if (mine) ui.exposed(print); else ui.print(print);
  }
  /** Remembered because the server stops telling us our animal the moment it is caught. */
  private exposedId = 0;

  private cart(): ReturnType<typeof cartPose> { const e = this.ph?.epoch ?? -1; return cartPose(e < 0 ? -1 : this.tl.view - e); }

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
    this.me$.setNeighbors(this.seen as readonly Target[], this.me?.animal ?? 0, ph?.role === 'hider' ? farmerNow : null);
    this.me$.blocked = !!this.me && (this.now() < this.me.jamUntil || this.now() < this.me.shotAt);
    if (this.playing) this.me$.update(dt, this.now(), view, this.sample, (m) => this.conn?.send(m), { animals: this.seen, clouds: this.clouds });
    else if (ph?.role === 'farmer' && ph.phase === 'prep') this.input.stepped();
    this.overrideSelf();

    while (this.evq.length && this.evq[0].k <= view + 0.5) { const q = this.evq.shift()!; if (view - q.k < 30 || q.ev.e === 'grain' || q.ev.e === 'spill' || q.ev.e === 'eaten') this.happen(q.ev); }

    while (this.pops.length && this.pops[0].k <= view) { const q = this.pops.shift()!; audio.play('burst', { x: q.x, y: 0.4, z: q.z }); }

    this.moveCamera(dt, farmerNow);
    const firstPerson = ph?.role === 'farmer' || ph?.role === 'spectator';
    const lens = ph?.role === 'farmer' ? this.me$.drawFarmer() : farmerNow;
    const raised = this.hands.update(dt, firstPerson && ph?.phase === 'hunt' && !this.resultShown, ph?.role === 'farmer' ? this.input.aim : !!farmerNow?.aim, this.jam() > 0 || (ph?.role === 'spectator' && !!farmerNow?.jam), lens?.speed ?? 0, this.time, ui.settings.reducedShake);
    void raised;

    const shadow = ph?.role === 'hider' && farmerNow ? farmerNow : null;
    this.animals.update(this.list, dt, this.stage, camera, shadow);
    const hider = ph?.role === 'hider', over = ph?.phase === 'results' && this.result ? (this.result.winner === 'farmer' ? 'Win' : 'Lose') : null;
    this.farmerView.update(farmerNow, dt, hider, audio, this.ear, hider ? (x, z) => this.cue('steps', x, z, 14) : null, over);
    if (hider && farmerNow?.jam && ph.phase === 'hunt' && this.time > this.whirrAt) { this.whirrAt = this.time + 1; this.cue('printer', farmerNow.x, farmerNow.z, 16); }
    const cart = this.cart();
    this.farm.setCart(cart, dt); this.farm.setPiles(this.piles, view); this.farm.follow(camera.position.x + Math.sin(this.yaw) * 6, camera.position.z + Math.cos(this.yaw) * 6); this.farm.update(dt, this.time); this.fx.update(dt, camera);
    audio.listener(this.ear.x, this.ear.y, this.ear.z, this.yawNow());
    const loud = ph?.role !== 'waiting' && !(ph?.role === 'farmer' && ph.phase !== 'hunt');
    audio.loop('cart', 'cart', cart.x, 0.5, cart.z, loud && cart.moving ? 1 : 0); audio.loop('pond', 'water', POND.x, 0, POND.z, loud ? 0.7 : 0);
    if (farmerNow) audio.loop('jam', 'jamWhirr', farmerNow.x, 1.4, farmerNow.z, farmerNow.jam && ph?.phase === 'hunt' ? 1 : 0); else audio.loop('jam', 'jamWhirr', 0, 0, 0, 0);

    this.echoRing.visible = this.echo && !!this.me$.animal;
    if (this.echoRing.visible) { const e = this.echoPoint(); this.echoRing.position.set(e.x, 0.05, e.z); this.echoRing.scale.setScalar(1 + Math.sin(this.time * 6) * 0.08); }
    this.hud(now); this.nameTags();
    // Shadows are half the price of a frame. Sixty times a second is enough for them, thirty on a modest machine.
    this.shade += dt; renderer.shadowMap.autoUpdate = false;
    if (this.shade > (this.q === 'high' ? 0.014 : 0.03)) { this.shade = 0; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    this.stats.calls = renderer.info.render.calls; this.stats.tris = renderer.info.render.triangles; this.stats.error = this.me$.error;
    this.govern(dt);
  }

  private overrideSelf(): void {
    const b = this.me$.animal, d = this.me$.drawAnimal(), id = this.me?.animal ?? 0;
    if (!b || !d || !id) return;
    let s = this.list.find((a) => a.id === id);
    if (!s) { const l = this.tl.last(id); if (!l) return; this.list.push((s = { ...l, actF: l.actT })); }
    s.sp = b.sp; s.act = b.act; s.actT = b.actT; s.actF = d.actF; s.x = d.x; s.y = d.y; s.z = d.z; s.yaw = d.yaw; s.speed = d.speed; s.call = b.call; s.mud = b.mud > 0; s.swim = b.swim;
  }

  private moveCamera(dt: number, farmer: ReturnType<Timeline['farmer']>): void {
    const c = this.p.camera, ph = this.ph, aspect = innerWidth / Math.max(1, innerHeight);
    let fov = FOV_HIP - 10;
    if (ph?.phase === 'results' && this.resultShown) {
      const t = this.time * 0.05; c.position.set(Math.sin(t) * 15, 5.4, 2 + Math.cos(t) * 15); c.lookAt(0, 0.6, 0); c.fov = 55; c.aspect = aspect; c.updateProjectionMatrix(); this.ear.copy(c.position); return;
    }
    const own = this.me$.drawFarmer();
    if ((ph?.role === 'farmer' && (own || farmer)) || (ph?.role === 'spectator' && farmer)) {
      const mine = ph.role === 'farmer', x = mine && own ? own.x : farmer!.x, z = mine && own ? own.z : farmer!.z;
      const aiming = mine ? this.input.aim && this.jam() === 0 : farmer!.aim && !farmer!.jam;
      this.fov += ((aiming ? FOV_AIM : FOV_HIP) - this.fov) * (1 - Math.exp(-dt * 16));
      const sp = (mine ? own?.speed : farmer!.speed) ?? 0, bob = this.p.ui.settings.reducedShake ? 0 : Math.sin(this.time * (sp > 3.5 ? 13 : 9)) * 0.022 * Math.min(1, sp / 3) * (aiming ? 0.2 : 1);
      aimCamera(c, { x, y: EYE + bob, z, yaw: mine ? this.yaw : farmer!.yaw, pitch: mine ? this.pitch : farmer!.pitch, fov: this.fov }, aspect);
      this.ear.copy(c.position); return;
    }
    const s = this.list.find((a) => a.id === (this.me?.animal || -1));
    if (!s) {
      // Nobody to follow yet: hold the postcard view through the gate.
      aimCamera(c, { x: 0, y: 1.7, z: GATE.z + 7.4, yaw: Math.PI, pitch: -0.02, fov }, aspect); this.ear.copy(c.position); return;
    }
    this.fov = FOV_HIP;
    const sp = SPEC[s.sp], k = 1 - Math.exp(-dt * 7), title = this.mode === 'title' ? 1.25 : 1;
    this.camY += (sp.camY * s.size - this.camY) * k; this.camD += (sp.camD * title - this.camD) * k;
    const d = aimDir(this.yaw, this.pitch), fy = s.y + this.camY + 0.12;
    // A boom with a little thickness: three rays keep the lens out of corners.
    let room = this.camD; const cart = cartCollider(this.cart());
    for (const o of [0, 0.16, -0.16]) room = Math.min(room, raycast(this.map, cart, s.x + Math.cos(this.yaw) * o, fy, s.z - Math.sin(this.yaw) * o, -d[0], -d[1], -d[2], this.camD + 0.25) - 0.25);
    room = Math.max(0.45, room);
    this.boom = room < this.boom ? room : this.boom + (room - this.boom) * (1 - Math.exp(-dt * 5));
    const y = Math.max(0.22, fy - d[1] * this.boom);
    if (ph?.phase === 'hunt') fov = 60;
    aimCamera(c, { x: s.x - d[0] * this.boom, y, z: s.z - d[2] * this.boom, yaw: this.yaw, pitch: this.pitch, fov }, aspect);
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
      if (this.resultShown && Math.floor(now / 400) !== Math.floor((now - 16) / 400)) this.showReady();
      ui.hud(null); return;
    }
    if (ph.phase === 'loading') { ui.hud(null); return; }
    const sec = left ?? -1;
    if (sec !== this.lastSecond) { if (ph.phase !== 'lobby' && sec > 0 && sec <= (ph.phase === 'hunt' ? 10 : 5) && this.lastSecond > sec) audio.play('countdown', { gain: 0.6 }); this.lastSecond = sec; }
    if (ph.phase === 'prep' && ph.role === 'farmer') { ui.darkroom({ seconds: left ?? 0, card: me?.card ?? null, hiders: ph.hiders, need: ph.need, film: ph.film }); return; }
    if (ph.phase === 'prep' && ph.role === 'hider') ui.picker(me && !me.picked ? Math.max(0, (left ?? 0) - 10) : null);

    const a = this.me$.animal, ft = this.me$.focusT;
    const focus = ph.role === 'farmer' ? clamp(ft / FOCUS_TICKS, 0, 1) : 0;
    if (focus === 1 && this.lastFocus < 1) audio.play('focusLock'); else if (focus > 0 && this.lastFocus === 0) audio.play('focusTick');
    this.lastFocus = focus;
    const jam = this.jam();
    if (ph.role === 'farmer' && this.input.shooting && now > this.dryAt && (jam > 0 || (this.input.aim && focus < 1))) { this.dryAt = now + 450; audio.play('dry'); if (jam > 0) ui.toast('jammed'); }
    const spect = ph.role === 'spectator' ? this.tl.farmer() : null;
    const state: HudState = {
      role: ph.role, phase: ph.phase, seconds: left, left: ph.left, hiders: ph.hiders, need: Math.max(0, ph.need - ph.got), film: ph.film, filmMax: ph.filmMax, practice: ph.practice,
      species: a?.sp ?? 0, acting: !a ? 0 : a.act === Act.Act1 ? 1 : a.act === Act.Act2 || a.act === Act.Hop ? 2 : a.call > 0 ? 3 : 0,
      hunger: me?.hunger ?? 0, food: me?.food ?? 0, morphCd: this.me$.morphCd, card: me?.card ?? null, cardUsed: me?.cardUsed ?? false,
      aim: ph.role === 'farmer' ? this.input.aim && jam === 0 : !!spect?.aim, focus, jam, ready: !!me && jam === 0 && t >= me.shotAt,
      grain: me ? clamp((me.grainAt - t) / GRAIN_COOLDOWN, 0, 1) : 0, farmerName: ph.farmerName,
    };
    ui.hud(state);
  }

  private reveal(r: ResultMsg): void {
    this.resultShown = true;
    const hide = [this.hands.root, this.farmerView.root, this.echoRing, this.farm.litter, ...this.fx.meshes];
    const shot = r.photo ? this.lab.recorded(r.photo, this.animals.kits, this.animals, this.farm, hide) : null;
    this.p.audio.scene('results'); this.p.audio.play('stamp');
    this.p.ui.hud(null);
    this.p.ui.results({
      winner: r.winner, role: this.ph!.role, practice: this.ph!.practice, farmerName: r.farmerName, caught: r.caught, free: r.free, shots: r.shots, misses: r.misses, why: r.why, need: r.need, got: r.got, duel: r.duel, meId: this.myId,
      photo: shot && r.photo ? { image: shot.image, kind: r.photo.kind, sp: r.photo.sp, caption: r.photo.c, labels: shot.labels } : null,
    });
    this.showReady();
    setTimeout(() => { if (this.resultShown) this.showReady(); }, (PHOTO_TICKS / TICK_RATE) * 1000 + 300);
  }

  /** Lobby only. In a round nobody wears a name. */
  private nameTags(): void {
    const on = this.ph?.phase === 'lobby' && this.mode === 'room', v = new THREE.Vector3(), c = this.p.camera;
    const live = new Set<number>();
    if (on) for (const t of this.tagList) {
      const a = this.list.find((q) => q.id === t.id);
      if (!a || t.id === this.me?.animal) continue;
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
  get debug(): object { return { mode: this.mode, talk: this.talk.probe, lost: !!this.lostAt, phase: this.ph, me: this.me, body: this.me$.animal, farmer: this.me$.farmer, focus: [this.me$.focusId, this.me$.focusT], animals: this.list, players: this.players, stats: this.stats, view: this.tl.view, quality: this.q, yaw: this.yaw, pitch: this.pitch, result: this.result, epoch: this.ph?.epoch, server: this.now(), cart: this.cart(), piles: this.piles }; }
  look(yaw: number, pitch: number): void { this.yaw = yaw; this.pitch = pitch; }
  get controls(): Input { return this.input; }
}
