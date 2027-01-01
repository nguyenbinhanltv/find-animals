// UI harness: a painted stand-in for the yard and a button for every state the interface has.
// Open /dev/ui.html#<state>,<lang>  (add ",bare" to hide the picker).
import { createUi } from '../src/client/ui/index.ts';
import type { HudState, Print, ResultView } from '../src/client/contracts.ts';
import type { PlayerInfo } from '../src/shared/protocol.ts';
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
});

const who = (i: number, name: string, o: Partial<PlayerInfo> = {}): PlayerInfo => ({ id: `p${i}`, name, host: i === 0, connected: true, bot: false, ready: false, wins: 0, waiting: false, ...o });
const crowd = [who(0, 'Út Rơm', { wins: 3 }), who(1, 'Bảy Cám', { wins: 1 }), who(2, 'Thuỳ Dương Nguyễn', { connected: false }), who(3, 'Ba Khía'), who(4, 'Sáu Mương', { ready: true }), who(5, 'MMMMMMMMMMMMMMMM'), who(6, 'Tư Thóc', { ready: true, waiting: true }), who(7, 'Ỗng Ễnh Ương')];
const hud: HudState = { role: 'hider', phase: 'hunt', seconds: 107, left: 4, hiders: 6, practice: false, species: 0, acting: 0, hunger: 0, food: 0, morphCd: 0, card: 'echo', cardUsed: false, aim: false, focus: 0, jam: 0, ready: true, grain: 0, farmerName: 'Bảy Cám' };
const H = (o: Partial<HudState>): void => ui.hud({ ...hud, ...o });
const F = (o: Partial<HudState>): void => H({ role: 'farmer', card: 'quitting', ...o });
const P = (ok: boolean, sp: Species, caption: number, seed: number): Print => ({ image: shot(seed), ok, name: 'Thuỳ Dương', sp, caption });
const link = 'https://example.test/?r=KHTM';
const R = (o: Partial<ResultView>): ResultView => ({
  winner: 'hiders', role: 'hider', practice: false, farmerName: 'Bảy Cám',
  caught: [{ name: 'Thuỳ Dương', ms: 41200, sp: 0, gone: false }, { name: 'Ba Khía', ms: 72900, sp: 2, gone: false }, { name: 'Tư Thóc', ms: 90000, sp: 3, gone: true }],
  free: [{ name: 'Út Rơm', sp: 1 }, { name: 'Sáu Mương', sp: 3 }], shots: 8, misses: 5,
  photo: { image: shot(91), kind: 'survivor', sp: 1, caption: 1, labels: [{ name: 'Út Rơm', x: 0.34, y: 0.62, r: 0.07 }, { name: 'Sáu Mương', x: 0.7, y: 0.7, r: 0.09 }] },
  duel: null, meId: 'p0', ...o,
});

const states: Record<string, () => void> = {
  title: () => ui.title({ code: '' }),
  'title-invited': () => ui.title({ code: 'KHTM' }),
  'title-error': () => ui.title({ code: 'KHTM', error: 'expired' }),
  'title-hud': () => { ui.title({ code: '' }); H({ phase: 'lobby', seconds: null, card: null }); },
  lobby: () => { ui.lobby({ code: 'KHTM', link, players: crowd, meId: 'p0', practice: false }); H({ phase: 'lobby', seconds: null, card: null, species: 1, food: 1 }); },
  'lobby-alone': () => ui.lobby({ code: 'KHTM', link, players: crowd.slice(0, 1), meId: 'p0', practice: false }),
  'lobby-guest': () => { ui.lobby({ code: 'KHTM', link, players: crowd.slice(0, 4), meId: 'p3', practice: false }); ui.paused(true); },
  loading: () => { ui.loading(0); ui.loading(0.62); },
  waiting: () => { H({ role: 'waiting' }); ui.waiting(48); },
  picker: () => { H({ phase: 'prep', seconds: 13 }); ui.brief({ card: 'entourage', farmerName: 'Bảy Cám' }); ui.picker(4); },
  brief: () => { H({ phase: 'prep', seconds: 9 }); ui.brief({ card: 'hayfever', farmerName: 'Bảy Cám' }); },
  darkroom: () => { F({ phase: 'prep', seconds: 11 }); ui.darkroom({ seconds: 11, card: 'quitting', hiders: 5 }); },
  'darkroom-fix': () => ui.darkroom({ seconds: 3, card: 'quickfix', hiders: 1 }),
  hider: () => H({}),
  'hider-eat': () => H({ species: 2, food: 1, morphCd: 0.62, card: 'entourage' }),
  'hider-same': () => H({ species: 1, food: 2, acting: 1, card: 'hayfever', cardUsed: true }),
  'hider-hunger1': () => H({ species: 3, hunger: 1, food: 1, seconds: 12 }),
  'hider-hunger2': () => H({ species: 0, hunger: 2, food: 2, acting: 3 }),
  farmer: () => F({}),
  'farmer-wind': () => F({ ready: false, grain: 0.4, card: 'quickfix' }),
  'farmer-aim': () => F({ aim: true, focus: 0.35 }),
  'farmer-lock': () => F({ aim: true, focus: 1 }),
  'farmer-jam': () => { F({ jam: 0.7, ready: false, grain: 0.8, card: 'quickfix' }); ui.toast('jammed'); },
  'farmer-jam-aim': () => F({ jam: 0.2, ready: false, aim: true, cardUsed: true }),
  spectator: () => { H({ role: 'spectator', left: 2 }); ui.reaction('Út Rơm', 0); ui.reaction('Ba Khía', 4); ui.reaction('Thuỳ Dương', 3); },
  wheel: () => { H({ morphCd: 0 }); ui.wheelOpen(0, ['same', '', 'fit', '']); ui.wheelMove(70, 5); },
  'wheel-blocked': () => { H({ species: 1 }); ui.wheelOpen(1, ['water', 'same', 'water', 'water']); ui.wheelMove(0, 90); },
  'wheel-none': () => { H({}); ui.wheelOpen(3, ['', '', '', 'same']); },
  'print-wrong': () => { F({ jam: 0.95, ready: false }); ui.print(P(false, 0, 0, 12)); },
  'print-ok': () => { H({}); ui.print(P(true, 2, 0, 40)); },
  exposed: () => { H({}); ui.exposed(P(true, 1, 2, 55)); },
  flash: () => { F({ aim: true, focus: 1 }); ui.flash(); },
  toasts: () => { H({}); ui.toast('joined', 'Ỗng Ễnh Ương'); ui.toast('newHost', 'Ba Khía'); ui.toast('dropped', 'Thuỳ Dương'); ui.toast('morphFit'); ui.toast('sameFood'); },
  offline: () => { H({}); ui.toast('connLost'); },
  cues: () => {
    H({}); // needs the sound-cues setting switched on
    const kinds = ['bell', 'morph', 'growl', 'call', 'splash', 'flap', 'hooves', 'steps'] as const;
    kinds.forEach((k, i) => ui.cue(k, (i * Math.PI) / 4 + 0.2, (i % 3) / 2)); ui.cue('sneeze', Math.PI / 2, 0.9);
  },
  paused: () => { H({}); ui.paused(true); },
  'results-photo': () => { ui.results(R({})); },
  results: () => { ui.results(R({})); ui.resultsReady({ canRematch: true, isHost: true, players: crowd, meId: 'p0' }); skip(); },
  'results-guest': () => { ui.results(R({ winner: 'farmer', free: [], caught: R({}).caught.concat(R({}).caught.slice(0, 3)).map((c, i) => ({ ...c, name: crowd[i].name })), role: 'farmer', photo: { image: shot(23), kind: 'wrong', sp: 0, caption: 0, labels: [] } })); ui.resultsReady({ canRematch: true, isHost: false, players: crowd.slice(0, 5), meId: 'p4' }); skip(); },
  'results-practice': () => { ui.results(R({ practice: true, photo: null, misses: 0, shots: 3 })); skip(); },
  'results-leg1': () => { ui.results(R({ winner: 'farmer', role: 'farmer', free: [], caught: [R({}).caught[0]], duel: { done: 1, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: 41200 }], winner: null, draw: false } })); ui.resultsReady({ canRematch: false, isHost: true, players: crowd.slice(0, 2), meId: 'p0' }); skip(); },
  'results-duel': () => { ui.results(R({ free: [R({}).free[0]], caught: [], duel: { done: 2, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: 41200 }, { farmer: 'p1', name: 'Bảy Cám', ms: null }], winner: 'p0', draw: false } })); ui.resultsReady({ canRematch: true, isHost: true, players: crowd.slice(0, 2), meId: 'p0' }); skip(); },
  'results-draw': () => { ui.results(R({ caught: [], free: [R({}).free[0]], shots: 0, misses: 0, duel: { done: 2, runs: [{ farmer: 'p0', name: 'Út Rơm', ms: null }, { farmer: 'p1', name: 'Bảy Cám', ms: null }], winner: null, draw: true } })); skip(); },
  settings: () => { ui.title({ code: '' }); [...document.querySelectorAll<HTMLButtonElement>('.ld .menu .corner .chip')][1]?.click(); },
  help: () => { ui.title({ code: '' }); document.querySelector<HTMLButtonElement>('.ld .menu .corner .chip')?.click(); },
};
function skip(): void { document.querySelector<HTMLButtonElement>('.ld .skip')?.click(); }

function go(name: string): void {
  document.querySelector<HTMLDialogElement>('.ld dialog[open]')?.close();
  ui.loading(null); ui.paused(false); ui.picker(null); ui.brief(null); ui.darkroom(null); ui.waiting(null); ui.wheelClose(); ui.results(null); document.querySelectorAll('.ld .slip, .ld .prints > *, .ld .heckle, .ld .cue').forEach((e) => e.remove()); document.querySelector('.ld .offline')?.setAttribute('hidden', ''); ui.title({ code: '' }); ui.hud(null);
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
