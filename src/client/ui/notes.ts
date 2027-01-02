// Short-lived paper slips: toasts, heckles from the audience, sound directions.
import type { CueKind, UiApi } from '../contracts.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, setText, wiggle } from './dom.ts';
import { CUE, LINK, REACTIONS } from './icons.ts';
import type { Key } from './i18n.ts';

export type ToastArg = Parameters<UiApi['toast']>[0];
/** About people and the room; everything else is about something you just tried to do. */
const NEWS: ReadonlySet<ToastArg> = new Set<ToastArg>(['joined', 'left', 'dropped', 'back', 'voidFarmer', 'voidEmpty', 'newHost', 'needPlayers', 'connBack', 'copied', 'moving', 'moved', 'lastFilm', 'ghost', 'bowOff']);

export interface HoldOpts { seconds: number; farmerName: string; mine: boolean }
export interface Notes { readonly els: HTMLElement[]; toast(key: ToastArg, name?: string): void; offline(on: boolean): void; hold(o: HoldOpts | null): void; reaction(from: string, index: number): void; cue(kind: CueKind, angle: number, near: number): void; relang(): void }

const DIRS = 8, CUE_MS = 1500;

export function createNotes(ctx: Ctx): Notes {
  const news = h('div', { class: 'slips news', attrs: { role: 'status', 'aria-live': 'polite' } });
  const tried = h('div', { class: 'slips tried', attrs: { role: 'status', 'aria-live': 'polite' } });
  const heckles = h('div', { class: 'heckles', attrs: { 'aria-live': 'off' } });
  const ring = h('div', { class: 'ring', attrs: { 'aria-hidden': 'true' } });
  const offline = h('div', { class: 'offline', attrs: { role: 'alert', hidden: true } });

  const leave = (el: HTMLElement): void => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  const live = new Map<string, { el: HTMLElement; timer: number }>();

  function toast(key: ToastArg, name = ''): void {
    const text = ctx.t(`toast.${key}` as Key, { n: name || '…' }), home = NEWS.has(key) ? news : tried, id = `${key}|${name}`;
    const ms = key.startsWith('void') ? 5200 : 2000 + text.length * 32;
    const old = live.get(id);
    if (old) { // repeating yourself gives the same slip a nudge, not a second slip
      clearTimeout(old.timer);
      wiggle(old.el, [{ transform: 'rotate(-1.5deg)' }, { transform: 'rotate(1.5deg)' }, { transform: 'none' }], { duration: 160 });
      old.timer = window.setTimeout(() => { live.delete(id); leave(old.el); }, ms);
      return;
    }
    const el = h('div', { class: `slip ${NEWS.has(key) ? '' : 'nope'}`, text });
    home.append(el);
    while (home.childElementCount > 3) home.firstElementChild?.remove();
    live.set(id, { el, timer: window.setTimeout(() => { live.delete(id); leave(el); }, ms) });
  }

  function setOffline(on: boolean): void {
    if (offline.hidden === !on) return;
    if (on) offline.replaceChildren(icon(LINK), h('b', { text: ctx.t('connLost') }));
    offline.hidden = !on;
  }

  const holdHead = h('b'), holdLine = h('span'), holding = h('div', { class: 'hold', attrs: { role: 'status', hidden: true } }, holdHead, holdLine);
  let held: HoldOpts | null = null;
  function hold(o: HoldOpts | null): void {
    if (o?.seconds === held?.seconds && o?.mine === held?.mine) return;
    held = o; holding.hidden = !o;
    if (o) { setText(holdHead, ctx.t(o.mine ? 'holdMine' : 'hold')); setText(holdLine, ctx.t(o.mine ? 'holdMinex' : 'holdx', { n: o.farmerName, s: o.seconds })); }
  }

  function reaction(from: string, index: number): void {
    const svg = REACTIONS[index];
    if (!svg) return;
    const el = h('div', { class: 'heckle' }, icon(svg), h('span', { text: from }));
    el.style.setProperty('--tilt', `${(heckles.childElementCount % 2 ? 1 : -1) * 2.5}deg`);
    heckles.append(el);
    while (heckles.childElementCount > 5) heckles.firstElementChild?.remove();
    setTimeout(() => leave(el), 2600);
  }

  // One chip per direction and kind: rough bearings on purpose, never a radar.
  const cues = new Map<string, { el: HTMLElement; timer: number }>();
  function cue(kind: CueKind, angle: number, near: number): void {
    if (!ctx.settings.cues) return;
    const dir = ((Math.round((angle / (Math.PI * 2)) * DIRS) % DIRS) + DIRS) % DIRS, id = `${kind}${dir}`, loud = near > 0.66 ? 3 : near > 0.33 ? 2 : 1;
    let c = cues.get(id);
    if (c) clearTimeout(c.timer);
    else {
      const a = (dir / DIRS) * Math.PI * 2, el = h('div', { class: kind === 'thunder' || kind === 'geese' ? 'cue sky' : 'cue' }, h('i', { class: 'way', style: `transform:rotate(${dir * 45}deg)` }), icon(CUE[kind]), h('span', { text: ctx.t(`cue.${kind}` as Key) }));
      el.style.setProperty('--x', Math.sin(a).toFixed(3));
      el.style.setProperty('--y', (-Math.cos(a)).toFixed(3));
      // Two different sounds from one side sit next to each other, not on top of each other; from behind they grow away from the tools.
      const beside = [...cues.keys()].filter((k) => k.endsWith(String(dir))).length;
      el.style.setProperty('--row', String(Math.cos(a) < -0.5 ? -beside : beside));
      ring.append(el);
      c = { el, timer: 0 };
      cues.set(id, c);
    }
    c.el.dataset.loud = String(loud);
    const entry = c;
    entry.timer = window.setTimeout(() => { cues.delete(id); leave(entry.el); }, CUE_MS);
  }

  const relang = (): void => { const b = offline.querySelector('b'); if (b) setText(b, ctx.t('connLost')); const o = held; held = null; hold(o); };
  return { els: [ring, heckles, news, tried, holding, offline], toast, offline: setOffline, hold, reaction, cue, relang };
}
