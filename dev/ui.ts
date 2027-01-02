// UI harness: a painted stand-in for the yard and a button for every state the interface has.
// Open /dev/ui.html#<state>,<lang>  (add ",bare" to hide the picker).
import { createUi } from '../src/client/ui/index.ts';
import type { ChoreLine, HapLine, HudState, Print, ResultView, StripShot, VoiceState } from '../src/client/contracts.ts';
import type { ChoreKind } from '../src/shared/chores.ts';
import { HAPS, type HapKind } from '../src/shared/happenings.ts';
import { BOARD, type Board, type PlayerInfo, type Score } from '../src/shared/protocol.ts';
import type { Species } from '../src/shared/species.ts';

const scene = document.querySelector<HTMLCanvasElement>('#scene')!, calls: string[] = [];

/** Flat-brush farm, good enough to judge contrast against grass, dirt, sky, barn red and water. */
function paint(c: HTMLCanvasElement, w: number, h: number, seed = 3): void {
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  let s = seed;
  const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.45);
  sky.addColorStop(0, '#9CC3BC'); sky.addColorStop(1, '#F3DDAE');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8FA06A'; g.beginPath(); g.moveTo(0, h * 0.44); g.quadraticCurveTo(w * 0.3, h * 0.3, w * 0.6, h * 0.42); g.quadraticCurveTo(w * 0.8, h * 0.34, w, h * 0.4); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#A8402F'; g.fillRect(w * 0.05, h * 0.2, w * 0.24, h * 0.3); g.fillStyle = '#8A3530'; g.beginPath(); g.moveTo(w * 0.03, h * 0.22); g.lineTo(w * 0.17, h * 0.06); g.lineTo(w * 0.31, h * 0.22); g.fill();
  g.fillStyle = '#F0E2C2'; g.fillRect(w * 0.14, h * 0.32, w * 0.07, h * 0.18); g.fillStyle = '#43A59C'; g.fillRect(w * 0.6, h * 0.1, w * 0.05, h * 0.12);
  g.fillStyle = '#7C5634'; g.fillRect(w * 0.605, h * 0.22, w * 0.008, h * 0.2); g.fillRect(w * 0.638, h * 0.22, w * 0.008, h * 0.2);
  g.fillStyle = '#99A05C'; g.fillRect(0, h * 0.48, w, h);
  g.fillStyle = '#C79D6C'; g.beginPath(); g.ellipse(w * 0.48, h * 0.78, w * 0.36, h * 0.19, -0.05, 0, 7); g.fill();
  g.fillStyle = '#5E9C93'; g.beginPath(); g.ellipse(w * 0.86, h * 0.62, w * 0.2, h * 0.08, 0, 0, 7); g.fill();
  for (let i = 0; i < 2600; i++) {
    const x = r() * w, y = h * 0.47 + r() * h * 0.53;
    g.strokeStyle = ['#66733F', '#A9AB66', '#B38A3D', '#7C5634', '#EFD07F'][Math.floor(r() * 5)]; g.globalAlpha = 0.16; g.lineWidth = 1 + r() * 4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + r() * 26, y + r() * 6 - 3); g.stroke();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 15; i++) {
    const y = h * (0.52 + r() * 0.34), k = ((y / h - 0.35) * h) / 9, x = w * (0.1 + r() * 0.8), col = ['#F6EEDD', '#E3A294', '#8F7357', '#C98544'][i % 4];
    g.fillStyle = 'rgba(47,33,24,.25)'; g.beginPath(); g.ellipse(x, y + k * 0.9, k * 1.2, k * 0.25, 0, 0, 7); g.fill();
    g.strokeStyle = '#4A3A30'; g.lineWidth = k * 0.16; g.beginPath(); g.moveTo(x - k * 0.4, y); g.lineTo(x - k * 0.4, y + k * 0.9); g.moveTo(x + k * 0.4, y); g.lineTo(x + k * 0.4, y + k * 0.9); g.stroke();
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, k, k * 0.66, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + k, y - k * 0.6, k * 0.45, k * 0.42, 0, 0, 7); g.fill();
    g.fillStyle = '#2B211B'; g.beginPath(); g.arc(x + k * 1.12, y - k * 0.68, k * 0.07, 0, 7); g.fill();
  }
}
const shot = (seed: number): HTMLCanvasElement => { const c = document.createElement('canvas'); paint(c, 800, 600, seed); return c; };
const fit = (): void => paint(scene, innerWidth, innerHeight);
fit();
addEventListener('resize', fit);

const log = (name: string) => (...a: unknown[]): void => { calls.push(`${name}(${a.map((x) => JSON.stringify(x)).join(',')})`); };
const ui = createUi(document.querySelector<HTMLElement>('#ui')!, {
  host: log('host'), join: log('join'), practice: log('practice'), start: log('start'), rematch: log('rematch'), swapRole: log('swapRole'), toLobby: log('toLobby'),
  leave: log('leave'), pick: log('pick'), react: log('react'), settings: log('settings'), resume: log('resume'), click: log('click'),
  mic: log('mic'), hearLevel: log('hearLevel'), hearLevelOf: () => 1, board: log('board'), keep: log('keep'), prank: log('prank'),
});

const who = (i: number, name: string, o: Partial<PlayerInfo> = {}): PlayerInfo => ({ id: `p${i}`, name, host: i === 0, connected: true, bot: false, ready: false, wins: 0, waiting: false, n: i, ...o });
const crowd = [who(0, 'Út Rơm', { wins: 3 }), who(1, 'Bảy Cám', { wins: 1 }), who(2, 'Thuỳ Dương Nguyễn', { connected: false }), who(3, 'Ba Khía'), who(4, 'Sáu Mương', { ready: true }), who(5, 'MMMMMMMMMMMMMMMM'), who(6, 'Tư Thóc', { ready: true, waiting: true }), who(7, 'Ỗng Ễnh Ương')];
const todo = (k: ChoreKind, o: Partial<ChoreLine> = {}): ChoreLine => ({ k, done: false, left: 1, of: 1, can: true, way: { angle: 0.7, metres: 24 }, ...o });
/** One that can be done, one begun, one for other feet; the longest names there are. */
const list = [todo('egg', { way: { angle: -0.9, metres: 18 } }), todo('carrots', { left: 2, of: 3, way: { angle: 1.9, metres: 41 } }), todo('key', { can: false, way: { angle: 3, metres: 63 } })];
/** As long as it gets, with two done. */
const long = [...list, todo('mud', { left: 3, of: 4, way: { angle: 2.2, metres: 12 } }), todo('egg', { done: true, left: 0, way: null }), todo('flock', { left: 2, of: 2, can: false }), todo('wagon', { done: true, left: 0, way: null })].map((c, i) => (i === 4 ? { ...c, k: 'guard' as const } : c));
const hud: HudState = {
  role: 'hider', phase: 'hunt', seconds: 227, left: 4, hiders: 6, need: 3, film: 4, filmMax: 6, practice: false, species: 0, acting: 0, hunger: 0, food: 0, morphCd: 0, chores: list, use: null, work: null, mouth: 0, card: 'echo', cardUsed: false, done: 5, total: 14,
  match: null, hap: null, prank: null, lesson: null, group: 0,
  aim: false, hand: null, ride: false, tower: false, askew: [false, false], focus: 0, jam: 0, ready: true, grain: 0, farmerName: 'Bảy Cám',
};
const H = (o: Partial<HudState>): void => ui.hud({ ...hud, ...o });
const F = (o: Partial<HudState>): void => H({ role: 'farmer', card: 'quitting', chores: [], ...o });
const G = (o: Partial<HudState>): void => H({ role: 'spectator', left: 2, card: null, chores: list.map((c) => ({ ...c, can: true })), ...o });
const L = (k: HapKind, o: Partial<HapLine> = {}): HapLine => ({ k, left: 12, sp: 0, mine: true, way: null, wind: null, beat: -1, ...o });
/** One of each as it looks when it means you, with everything that can hang on it. */
const day: Record<HapKind, HapLine> = { three: L('three', { left: 5 }), roll: L('roll', { sp: 5, left: 14, way: { angle: 0.9, metres: 31 } }), dark: L('dark', { left: 18 }), ufo: L('ufo'), fox: L('fox'), radio: L('radio', { beat: 0.05 }), gust: L('gust', { wind: -1.1 }), sprinkler: L('sprinkler', { way: { angle: -0.6, metres: 9 } }), burnt: L('burnt', { left: 3 }), heap: L('heap', { mine: false, left: 17, way: { angle: 2.6, metres: 22 } }) };
const hapOf = (k: HapKind, o: Partial<HudState> = {}, l: Partial<HapLine> = {}): void => { ui.speaker(k, day[k].sp); H({ species: k === 'roll' ? 5 : k === 'sprinkler' ? 1 : 3, hap: { ...day[k], ...l }, ...o }); };
const watch = (k: HapKind, o: Partial<HudState> = {}): void => { ui.speaker(k, day[k].sp); F({ hap: { ...day[k], mine: false }, ...o }); };
const P = (ok: boolean, sp: Species, caption: number, seed: number): Print => ({ image: shot(seed), ok, name: 'Thuỳ Dương', sp, caption });
const link = 'https://example.test/?r=KHTM';
const R = (o: Partial<ResultView>): ResultView => ({
  winner: 'hiders', role: 'hider', practice: false, farmerName: 'Bảy Cám',
  caught: [{ name: 'Thuỳ Dương', ms: 41200, sp: 0, gone: false }, { name: 'Ba Khía', ms: 72900, sp: 2, gone: false }, { name: 'Tư Thóc', ms: 90000, sp: 3, gone: true }],
  free: [{ name: 'Út Rơm', sp: 1 }, { name: 'Sáu Mương', sp: 3 }], shots: 8, misses: 5, why: 'chores', need: 4, got: 3, done: 14, total: 14,
  photo: { image: shot(91), kind: 'survivor', sp: 1, caption: 1, labels: [{ name: 'Út Rơm', x: 0.34, y: 0.62, r: 0.07 }, { name: 'Sáu Mương', x: 0.7, y: 0.7, r: 0.09 }] },
  duel: null, meId: 'p0', strip: 0, scores: [], prizes: [], match: null, final: false, ...o,
});
const B = (o: Partial<Board> = {}): Board => ({ ...BOARD, ...o });
const room = { code: 'KHTM', link, practice: false, running: false } as const;
const table: Score[] = [['Bảy Cám', 4, 23], ['Út Rơm', 6, 21], ['Ba Khía', 1, 17], ['Thuỳ Dương', 2, 12], ['Sáu Mương', 6, 12], ['Tư Thóc', 0, 9], ['MMMMMMMMMMMMMMMM', 3, 8], ['Hai Lúa', 2, 4]].map(([name, add, total], i) => ({ id: `p${i}`, name: String(name), bot: i > 6, add: Number(add), total: Number(total) }));
const reelOf: Omit<StripShot, 'image'>[] = [
  { kind: 'wrong', sp: 0, caption: 0, labels: [{ name: 'Út Rơm', x: 0.3, y: 0.6, r: 0.08 }] }, { kind: 'trap', sp: 0, caption: 3, labels: [{ name: 'Ba Khía', x: 0.72, y: 0.66, r: 0.07 }, { name: 'Sáu Mương', x: 0.2, y: 0.7, r: 0.07 }] },
  { kind: 'caught', sp: 2, caption: 1, labels: [{ name: 'Ba Khía', x: 0.5, y: 0.6, r: 0.1 }] }, { kind: 'group', sp: 0, caption: 0, labels: [{ name: 'Út Rơm', x: 0.4, y: 0.62, r: 0.06 }, { name: 'Tư Thóc', x: 0.6, y: 0.7, r: 0.06 }, { name: 'Thuỳ Dương', x: 0.8, y: 0.6, r: 0.06 }] },
  { kind: 'wrong', sp: 6, caption: 2, labels: [] }, { kind: 'survivor', sp: 3, caption: 2, labels: [{ name: 'Sáu Mương', x: 0.6, y: 0.66, r: 0.09 }] }];
const strip = (n = 6): void => reelOf.slice(0, n).forEach((s, i) => ui.strip({ ...s, image: shot(130 + i * 7) }));
const ready = (o: Partial<Parameters<typeof ui.resultsReady>[0]> = {}): void => ui.resultsReady({ canRematch: true, isHost: true, players: crowd, meId: 'p0', ...o });
const prizes: ResultView['prizes'] = [{ k: 'extra', name: 'Út Rơm', n: 4 }, { k: 'loud', name: 'Thuỳ Dương', n: 31 }, { k: 'statue', name: 'Ba Khía', n: 47 }];

const states: Record<string, () => void> = {
  title: () => ui.title({ code: '' }),
  'title-invited': () => ui.title({ code: 'KHTM' }),
  'title-error': () => ui.title({ code: 'KHTM', error: 'expired' }),
  'title-hud': () => { ui.title({ code: '' }); H({ phase: 'lobby', seconds: null, card: null, chores: [], total: 0 }); },
  lobby: () => { ui.lobby({ ...room, players: crowd, meId: 'p0', board: B() }); H({ phase: 'lobby', seconds: null, card: null, species: 6, food: 1, chores: [], done: 0, total: 0 }); },
  'lobby-alone': () => ui.lobby({ ...room, players: crowd.slice(0, 1), meId: 'p0', board: B() }),
  'lobby-bots': () => { ui.lobby({ ...room, players: [crowd[0], crowd[3], who(8, 'Hai Lúa', { bot: true }), who(9, 'Mười Trứng', { bot: true, waiting: true })], meId: 'p0', board: B({ fill: 4, calling: false, match: false }) }); ui.voice({ ...talk, reach: 'all', speaking: [] }); H({ ...den, lesson: { eat: true, change: false, chore: false } }); },
  'lobby-quiet': () => { ui.lobby({ ...room, players: crowd.slice(0, 1), meId: 'p0', board: B({ fill: 6, voice: false }) }); ui.voice({ ...talk, allowed: false }); H({ ...den, lesson: { eat: false, change: false, chore: false } }); },
  'lobby-listen': () => { states['lobby-bots'](); ui.lobby({ ...room, players: crowd.slice(0, 4), meId: 'p0', board: B({ fill: 8 }) }); ui.voice({ ...talk, mode: 'off', live: false, reach: 'all', speaking: [] }); },
  'lobby-taught': () => { states['lobby-bots'](); H({ ...den, lesson: { eat: true, change: true, chore: true } }); },
  'lobby-guest': () => { ui.lobby({ ...room, players: crowd.slice(0, 4), meId: 'p3', board: B({ events: false, fill: 8 }) }); ui.voice({ ...talk, reach: 'all', speaking: [] }); H({ ...den, lesson: { eat: true, change: true, chore: false } }); ui.paused(true); },
  loading: () => { ui.loading(0); ui.loading(0.62); },
  waiting: () => { H({ role: 'waiting' }); ui.waiting(48); },
  picker: () => { H({ phase: 'prep', seconds: 13 }); ui.brief(note); ui.picker(4, 0b1010010101); },
  'picker-over': () => { states.picker(); document.querySelectorAll<HTMLElement>('.ld .disguise')[6].dispatchEvent(new PointerEvent('pointerenter')); },
  'picker-chosen': () => { states.picker(); document.querySelectorAll<HTMLElement>('.ld .disguise')[8].click(); },
  brief: () => { H({ phase: 'prep', seconds: 9, card: 'hayfever' }); ui.brief({ ...note, card: 'hayfever' }); },
  'brief-two': () => { H({ phase: 'prep', seconds: 9, card: 'entourage', match: { n: 2, of: 5 } }); ui.brief({ ...note, card: 'entourage', hand: ['echo', 'entourage'], match: { n: 2, of: 5 } }); },
  'picker-two': () => { H({ phase: 'prep', seconds: 13 }); ui.brief({ ...note, hand: ['hayfever', 'entourage'], match: { n: 2, of: 5 } }); ui.picker(4, 0b1010010101); },
  'darkroom-two': () => ui.darkroom({ seconds: 9, card: 'bow', hiders: 5, need: 4, film: 6, total: 14, hand: ['bow', 'quitting'], match: { n: 2, of: 5 } }),
  darkroom: () => { F({ phase: 'prep', seconds: 11 }); ui.darkroom({ seconds: 11, card: 'quitting', hiders: 5, need: 4, film: 6, total: 14, hand: null, match: null }); },
  'darkroom-fix': () => ui.darkroom({ seconds: 3, card: 'quickfix', hiders: 1, need: 1, film: 4, total: 3, hand: null, match: null }),
  hider: () => H({}),
  'hider-eat': () => H({ species: 2, food: 1, morphCd: 0.62, card: 'entourage' }),
  'hider-same': () => H({ species: 1, food: 2, acting: 1, card: 'hayfever', cardUsed: true }),
  'hider-use': () => H({ species: 9, use: 'bed', chores: [list[0], { ...list[1], way: { angle: 0.2, metres: 1.2 } }, list[2]] }),
  'hider-show': () => H({ species: 6, use: 'wagon', hunger: 1, food: 1 }),
  'hider-stick': () => H({ species: 7, mouth: 1, use: 'dig', card: 'hayfever' }),
  'hider-key': () => H({ species: 8, mouth: 2, use: 'latch', hunger: 1, chores: [todo('key', { way: { angle: 0, metres: 1 } }), { ...list[1], left: 0, done: true, way: null }, todo('flock', { way: null })] }),
  work: () => H({ use: 'nest', work: { kind: 'nest', k: 0.28, pull: 0, pulled: 0, next: { k: 0.46, way: 1 } } }),
  'work-left': () => H({ species: 2, use: 'rope', work: { kind: 'rope', k: 0.46, pull: -1, pulled: 0.6, next: { k: 0.46, way: -1 } } }),
  'work-right': () => H({ species: 2, hunger: 2, use: 'wagon', work: { kind: 'wagon', k: 0.72, pull: 1, pulled: 0.3, next: { k: 0.72, way: 1 } } }),
  'chore-done': () => { H({}); H({ done: 6, chores: [{ ...list[0], done: true, left: 0, way: null }, list[1], list[2]] }); ui.chore('egg', true); },
  'chore-part': () => { H({}); H({ chores: [list[0], { ...list[1], left: 1 }, list[2]] }); ui.chore('carrots', false); },
  'bar-big': () => H({ done: 15, total: 16, chores: [todo('bells'), todo('guard'), todo('rope')] }),
  'hider-eight': () => H({ done: 29, total: 47, seconds: 57, left: 5, chores: [...long, todo('bells')].slice(0, 8) }),
  'hider-seven': () => H({ done: 9, total: 30, seconds: 561, chores: long }),
  'hider-hurry2': () => H({ done: 11, total: 15, seconds: 118, chores: long.slice(0, 5) }),
  'hider-hurry1': () => hapOf('roll', { done: 14, total: 15, seconds: 58, chores: long.slice(0, 5) }),
  'hider-hurry0': () => H({ done: 26, total: 30, seconds: 23, chores: long }),
  'farmer-hurry': () => F({ done: 26, total: 30, seconds: 23 }),
  'hider-hunger1': () => H({ species: 3, hunger: 1, food: 1, seconds: 12 }),
  'hider-hunger2': () => H({ species: 0, hunger: 2, food: 2, acting: 3 }),
  ...Object.fromEntries(HAPS.flatMap((k): [string, () => void][] => [[`hap-${k}`, () => hapOf(k)], [`watch-${k}`, () => watch(k)]])),
  'hap-roll-no': () => hapOf('roll', { species: 0 }, { mine: false }),
  'hap-ufo-no': () => hapOf('ufo', {}, { mine: false }),
  'hap-dry': () => hapOf('sprinkler', { species: 5 }),
  'hap-goose': () => hapOf('fox', { species: 4 }),
  'hap-intro': () => hapOf('radio', {}, { beat: -1 }),
  'hap-ghost': () => { ui.speaker('gust', 0); G({ hap: { ...day.gust, mine: false }, prank: { a: 'heap', b: 'dark', left: 0.5 } }); ui.reaction('Út Rơm', 0); ui.reaction('Ba Khía', 4); },
  /** Everything at once: the worst afternoon a hider can have. */
  'hap-all': () => { hapOf('roll', { hunger: 1, use: 'nest', card: 'entourage', mouth: 2, prank: { a: 'sprinkler', b: 'heap', left: 0.7 }, match: { n: 2, of: 5 } }); ui.toast('joined', 'Ỗng Ễnh Ương'); ui.toast('lastFilm'); ui.toast('sameFood'); ui.voice(talk); },
  'hap-work': () => { hapOf('burnt', { species: 2, use: 'rope', hunger: 2, work: { kind: 'rope', k: 0.46, pull: -1, pulled: 0.6, next: { k: 0.46, way: -1 } }, prank: { a: 'three', b: 'radio', left: 0.25 } }); ui.print(P(true, 2, 0, 40)); },
  'hap-cues': () => { hapOf('ufo'); states.cues(); hapOf('ufo'); },
  'hap-hold': () => { hapOf('dark'); ui.hold({ seconds: 21, farmerName: 'Bảy Cám', mine: false }); },
  'hap-offline': () => { hapOf('heap'); ui.offline(true); },
  'hap-print': () => { hapOf('fox', { prank: { a: 'sprinkler', b: 'burnt', left: 0.9 } }); ui.print(P(true, 2, 0, 40)); },
  'up-three': () => { F({}); ui.upshot('three', 3, 0, false); F({}); },
  'up-roll': () => { F({}); ui.upshot('roll', 2, 9, false); F({}); },
  'up-mine': () => { H({}); ui.upshot('ufo', 7, 0, true); H({}); },
  'up-blur': () => { H({}); ui.upshot('three', 3, 0, true); H({}); },
  'watch-aim': () => watch('three', { aim: true, focus: 0.4, match: { n: 4, of: 8 } }),
  'watch-all': () => { watch('sprinkler', { group: 0.6, hand: 'bike', match: { n: 2, of: 5 }, card: 'bow' }); ui.trap(0, shot(17)); ui.trap(1, shot(18)); ui.group(7, 2, shot(77)); ui.print(P(false, 0, 0, 12)); ui.toast('bowOff'); ui.toast('groupSoon'); },
  group: () => { F({ group: 0.95, card: 'bow' }); ui.group(7, 2, shot(77)); },
  'group-none': () => { F({ group: 0.95, card: 'bow', cardUsed: true }); ui.group(5, 0, shot(78)); },
  farmer: () => F({}),
  'farmer-wind': () => F({ ready: false, grain: 0.4, card: 'quickfix' }),
  'farmer-aim': () => F({ aim: true, focus: 0.35 }),
  'farmer-lock': () => F({ aim: true, focus: 1 }),
  'farmer-jam': () => { F({ jam: 0.7, ready: false, grain: 0.8, card: 'quickfix' }); ui.toast('jammed'); },
  'farmer-jam-aim': () => F({ jam: 0.2, ready: false, aim: true, cardUsed: true }),
  'farmer-hand': () => F({ hand: 'bike' }),
  'farmer-fix': () => F({ hand: 'fix', askew: [false, true] }),
  'farmer-ride': () => F({ ride: true, hand: 'off' }),
  'farmer-tower': () => F({ tower: true, hand: 'down', askew: [true, true] }),
  'farmer-binos': () => F({ tower: true, hand: 'down', aim: true }),
  traps: () => { F({ askew: [false, true] }); ui.trap(0, shot(17)); ui.trap(1, null); },
  ghost: () => { G({}); ui.reaction('Út Rơm', 0); ui.reaction('Ba Khía', 4); ui.reaction('Thuỳ Dương', 3); ui.toast('ghost'); },
  'ghost-use': () => G({ use: 'print', chores: [list[0], list[1], todo('mud', { left: 1, of: 2, way: { angle: 0, metres: 1 } })] }),
  'ghost-work': () => G({ use: 'meet', work: { kind: 'meet', k: 0.5, pull: 0, pulled: 0, next: null } }),
  'ghost-done': () => G({ chores: list.map((c) => ({ ...c, can: true, done: true, left: 0, way: null })) }),
  wheel: () => { H({ morphCd: 0 }); ui.wheelOpen(0, ['same', '', '', '', '', '', 'fit', '', '', ''], 0b1010010101); ui.wheelMove(70, 95); },
  'wheel-fit': () => { H({ morphCd: 0 }); ui.wheelOpen(0, ['same', '', '', '', '', '', 'fit', '', '', ''], 0b1010010101); ui.wheelMove(-60, 90); },
  'wheel-blocked': () => { H({ species: 1, morphCd: 0.4 }); ui.wheelOpen(1, ['cooldown', 'same', ...Array.from({ length: 8 }, () => 'cooldown' as const)], 4); ui.wheelMove(0, -90); },
  'wheel-none': () => { H({}); ui.wheelOpen(3, ['', '', '', 'same', '', '', '', '', '', ''], 1); },
  'print-wrong': () => { F({ jam: 0.95, ready: false }); ui.print(P(false, 0, 0, 12)); },
  'print-ok': () => { H({}); ui.print(P(true, 2, 0, 40)); },
  voices: () => { states['hider-key'](); ui.voice(talk); },
  'voices-ghost': () => { states.ghost(); ui.voice({ ...talk, reach: 'ghosts', speaking: [{ id: 'p5', name: 'Sáu Mương', ch: 3 }] }); },
  exposed: () => { H({}); ui.exposed(P(true, 1, 2, 55)); },
  flash: () => { F({ aim: true, focus: 1 }); ui.flash(); },
  toasts: () => { H({}); ui.toast('joined', 'Ỗng Ễnh Ương'); ui.toast('newHost', 'Ba Khía'); ui.toast('dropped', 'Thuỳ Dương'); ui.toast('morphFit'); ui.toast('sameFood'); },
  'toasts-tried': () => { F({ hand: 'up' }); ui.toast('saddle'); },
  'toast-tower': () => { F({ tower: true, hand: 'down' }); ui.toast('tower'); },
  offline: () => { H({}); ui.offline(true); },
  hold: () => { H({}); ui.hold({ seconds: 21, farmerName: 'Bảy Cám', mine: false }); },
  cues: () => {
    H({}); // needs the sound-cues setting switched on
    const kinds = ['saucer', 'fox', 'spray', 'crash', 'group', 'morph', 'growl', 'call', 'splash', 'flap', 'hooves', 'steps', 'ring', 'flash', 'bike'] as const;
    kinds.forEach((k, i) => ui.cue(k, (i * Math.PI) / 8 + 0.2, (i % 3) / 2)); ui.cue('sneeze', Math.PI / 2, 0.9);
  },
  paused: () => { H({}); ui.paused(true); },
  'results-photo': () => { ui.results(R({})); },
  results: () => { ui.results(R({})); ui.resultsReady({ canRematch: true, isHost: true, players: crowd, meId: 'p0' }); skip(); },
  'results-strip': () => { ui.results(R({ strip: 6, scores: table, prizes, match: { n: 2, of: 5 } })); ready(); strip(); skip(); },
  'results-strip-wait': () => { ui.results(R({ strip: 6, scores: table, match: { n: 2, of: 5 } })); ready(); strip(2); skip(); },
  'results-strip-big': () => { states['results-strip'](); document.querySelectorAll<HTMLButtonElement>('.ld .strip button')[3]?.click(); },
  'results-strip-full': () => { ui.results(R({ strip: 6, scores: table, prizes, match: { n: 2, of: 5 }, winner: 'farmer', why: 'photos', need: 6, got: 6, done: 9, free: [{ name: 'Hai Lúa', sp: 7 }], caught: table.slice(1, 7).map((c, i) => ({ name: c.name, ms: 31000 * (i + 1), sp: (i % 10) as Species, gone: false })) })); ready({ isHost: false, meId: 'p4' }); strip(); skip(); },
  'results-strip-four': () => { ui.results(R({ strip: 4 })); ready(); strip(4); skip(); },
  'results-nophoto': () => { ui.results(R({ strip: 3, scores: table, photo: null })); ready(); strip(3); skip(); },
  'results-final': () => { ui.results(R({ strip: 4, scores: table, prizes, match: { n: 5, of: 5 }, final: true })); ready(); strip(4); skip(); },
  prizegiving: () => { states['results-final'](); document.querySelector<HTMLButtonElement>('.ld .acts .plank')?.click(); },
  'prizegiving-few': () => { ui.results(R({ scores: table.slice(0, 3).map((s) => ({ ...s, total: 12 })), prizes: prizes.slice(0, 1), match: { n: 3, of: 3 }, final: true })); ready({ isHost: false, meId: 'p3' }); skip(); document.querySelector<HTMLButtonElement>('.ld .acts .plank')?.click(); },
  'prizegiving-none': () => { ui.results(R({ scores: table, match: { n: 3, of: 3 }, final: true })); ready(); skip(); document.querySelector<HTMLButtonElement>('.ld .acts .plank')?.click(); },
  'results-guest': () => { ui.results(R({ winner: 'farmer', why: 'photos', need: 6, got: 6, done: 9, free: [], caught: R({}).caught.concat(R({}).caught.slice(0, 3)).map((c, i) => ({ ...c, name: crowd[i].name })), role: 'farmer', photo: { image: shot(23), kind: 'wrong', sp: 0, caption: 0, labels: [] } })); ui.resultsReady({ canRematch: true, isHost: false, players: crowd.slice(0, 5), meId: 'p4' }); skip(); },
  'results-time': () => { ui.results(R({ winner: 'farmer', why: 'time', done: 13, role: 'farmer' })); ui.resultsReady({ canRematch: true, isHost: true, players: crowd, meId: 'p0' }); skip(); },
  'results-film': () => { ui.results(R({ why: 'film', done: 9 })); ui.resultsReady({ canRematch: true, isHost: true, players: crowd, meId: 'p0' }); skip(); },
  'results-empty': () => { ui.results(R({ why: 'empty', done: 1, free: [], photo: null, winner: 'farmer', caught: R({}).caught.map((c) => ({ ...c, gone: true })) })); skip(); },
  'results-practice': () => { ui.results(R({ practice: true, photo: null, misses: 0, shots: 3 })); skip(); },
  'results-leg1': () => { ui.results(R({ winner: 'farmer', why: 'photos', need: 1, got: 1, done: 1, total: 3, role: 'farmer', free: [], caught: [R({}).caught[0]], duel: { done: 1, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: 41200 }], winner: null, draw: false } })); ui.resultsReady({ canRematch: false, isHost: true, players: crowd.slice(0, 2), meId: 'p0' }); skip(); },
  'results-duel': () => { ui.results(R({ need: 1, got: 0, done: 3, total: 3, free: [R({}).free[0]], caught: [], duel: { done: 2, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: 41200 }, { farmer: 'p1', name: 'Bảy Cám', ms: null }], winner: 'p0', draw: false } })); ui.resultsReady({ canRematch: true, isHost: true, players: crowd.slice(0, 2), meId: 'p0' }); skip(); },
  'results-draw': () => { ui.results(R({ need: 1, got: 0, done: 3, total: 3, caught: [], free: [R({}).free[0]], shots: 0, misses: 0, duel: { done: 2, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: null }, { farmer: 'p1', name: 'Bảy Cám', ms: null }], winner: null, draw: true } })); skip(); },
  settings: () => { ui.title({ code: '' }); [...document.querySelectorAll<HTMLButtonElement>('.ld .menu .corner .chip')][1]?.click(); },
  help: () => { ui.title({ code: '' }); document.querySelector<HTMLButtonElement>('.ld .menu .corner .chip')?.click(); },
  'help-events': () => { states.help(); document.getElementById('ld-page-events')?.click(); },
  'help-chores': () => { states.help(); document.getElementById('ld-page-chores')?.click(); },
  'help-herd': () => { states.help(); document.getElementById('ld-page-herd')?.click(); },
  'help-card': () => { ui.title({ code: '' }); F({}); ui.paused(true); document.querySelectorAll<HTMLButtonElement>('.ld .paused .corner .chip')[1]?.click(); },
};
const talk: VoiceState = { allowed: true, up: true, mode: 'hold', asking: false, trouble: '', live: true, level: 0.6, horn: false, reach: 'team', speaking: [{ id: 'p1', name: 'Bảy Cám', ch: 4 }, { id: 'p3', name: 'Ba Khía', ch: 1 }] };
const note: Parameters<typeof ui.brief>[0] & object = { card: 'entourage', farmerName: 'Bảy Cám', need: 4, film: 6, total: 14, chores: ['egg', 'carrots', 'bells'], hand: null, match: null };
const den: Partial<HudState> = { phase: 'lobby', seconds: null, card: null, species: 6, food: 1, chores: [todo('mud')], done: 0, total: 0 };
function skip(): void { document.querySelector<HTMLButtonElement>('.ld .skip')?.click(); }

function go(name: string): void {
  document.querySelector<HTMLDialogElement>('.ld dialog[open]')?.close();
  ui.loading(null); ui.paused(false); ui.picker(null); ui.brief(null); ui.darkroom(null); ui.waiting(null); ui.wheelClose(); ui.results(null); document.querySelectorAll('.ld .slip, .ld .prints > *, .ld .heckle, .ld .cue').forEach((e) => e.remove()); ui.offline(false); ui.hold(null); ui.voice(null); ui.title({ code: '' }); ui.hud(null);
  states[name]?.();
}
Object.assign(window, { ui, go, states: Object.keys(states), calls, hudBase: hud });

const [first = 'title', lang = 'vi', bare] = location.hash.slice(1).split(',');
if (ui.lang !== lang) document.querySelector<HTMLButtonElement>(`.ld .lang [lang=${lang}]`)?.click() ?? (ui.title({ code: '' }), document.querySelector<HTMLButtonElement>(`.ld .lang [lang=${lang}]`)?.click());
if (bare !== 'bare') {
  const pick = document.createElement('select');
  pick.style.cssText = 'position:fixed;right:6px;top:6px;z-index:9999;font:12px monospace;opacity:.75';
  pick.append(...Object.keys(states).map((s) => new Option(s, s, false, s === first)));
  pick.onchange = () => { go(pick.value); pick.blur(); };
  document.body.append(pick);
}
go(first);
