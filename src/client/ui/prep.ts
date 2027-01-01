// Everything between "Start" and the hunt: barn-door loading curtain, disguise rack, the
// hiders' note, the farmer's darkroom, and the slip for people who arrive mid-round.
import type { CardId } from '../../shared/protocol.ts';
import { ALL_SPECIES, type Species } from '../../shared/species.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, setText } from './dom.ts';
import { CARD, PIN, SPECIES_HEAD } from './icons.ts';
import type { Key } from './i18n.ts';
import { BATH, FAILED_PRINTS, LAMP } from './darkart.ts';

const JOKES = 6, LOADS = 4;

// ---------------------------------------------------------------- loading
export interface Loading extends View { set(p: number | null): void }
export function createLoading(ctx: Ctx): Loading {
  const line = h('span'), bar = h('i'), runner = h('div', { class: 'runner' }), name = h('strong', { class: 'sign-title' });
  const el = h('div', { class: 'loading', attrs: { hidden: true, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 } },
    h('div', { class: 'door left' }), h('div', { class: 'door right' }),
    h('div', { class: 'loadsign' }, name, h('div', { class: 'track' }, bar, runner), line));
  let joke = 0, timer = 0;
  const text = (): void => { setText(name, ctx.t('game')); setText(line, ctx.t(`load.${joke}` as Key)); };
  return {
    el,
    set(p) {
      if (p === null) {
        if (el.hidden || el.classList.contains('open')) return;
        el.classList.add('open');
        timer = window.setTimeout(() => { el.hidden = true; }, 650);
        return;
      }
      if (el.hidden || el.classList.contains('open')) {
        clearTimeout(timer);
        joke = Math.floor(Math.random() * LOADS);
        runner.replaceChildren(icon(SPECIES_HEAD[Math.floor(Math.random() * SPECIES_HEAD.length)]));
        el.classList.remove('open');
        el.hidden = false;
        text();
      }
      const v = Math.min(1, Math.max(0, p));
      bar.style.transform = `scaleX(${v.toFixed(3)})`;
      runner.style.left = `${(v * 100).toFixed(1)}%`;
      el.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    },
    relang: text,
  };
}

// ---------------------------------------------------------------- waiting
export interface Waiting extends View { set(seconds: number | null): void }
export function createWaiting(ctx: Ctx): Waiting {
  const a = h('b'), b = h('span'), el = h('div', { class: 'waiting', attrs: { hidden: true, role: 'status' } }, a, b);
  let last: number | null = null;
  const text = (): void => { setText(a, ctx.t('waiting')); setText(b, last ? ctx.t('waitingSec', { s: last }) : ''); };
  return { el, set(s) { if (s === last && !el.hidden === (s !== null)) return; last = s; el.hidden = s === null; text(); }, relang: text };
}

// ---------------------------------------------------------------- disguise rack
export interface Picker extends View { set(seconds: number | null): void }
export function createPicker(ctx: Ctx): Picker {
  const title = h('h2'), secs = h('b', { class: 'num secs' }), said = h('p', { class: 'said' });
  let chosen: Species | null = null, last: number | null = null;
  const choose = (sp: Species): void => { chosen = sp; mark(); ctx.actions.pick(sp); };
  const racks = ALL_SPECIES.map((sp) => {
    const name = h('strong'), blurb = h('span');
    return { name, blurb, el: h('button', { class: 'disguise', attrs: { type: 'button', 'aria-pressed': 'false' }, on: { click: () => choose(sp) } }, h('i', { class: 'peg', html: PIN }), key(String(sp + 1)), icon(SPECIES_HEAD[sp]), name, blurb) };
  });
  const el = h('section', { class: 'picker', attrs: { hidden: true } }, h('div', { class: 'ask' }, title, secs), h('div', { class: 'rack' }, h('i', { class: 'line' }), ...racks.map((r) => r.el)), said);
  const mark = (): void => { racks.forEach((r, i) => r.el.setAttribute('aria-pressed', String(i === chosen))); setText(said, chosen === null ? '' : ctx.t('picked')); el.classList.toggle('chosen', chosen !== null); };
  const text = (): void => { setText(title, ctx.t('pick')); racks.forEach((r, i) => { setText(r.name, ctx.t(`sp.${i}` as Key)); setText(r.blurb, ctx.t(`blurb.${i}` as Key)); }); mark(); };

  addEventListener('keydown', (e) => {
    if (el.hidden || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
    const i = Number(e.code.replace('Digit', '').replace('Numpad', '')) - 1;
    if (Number.isInteger(i) && i >= 0 && i < ALL_SPECIES.length) { choose(ALL_SPECIES[i]); ctx.actions.click(); }
  });
  return {
    el,
    set(s) {
      if (s === last) return;
      if (s === null) { last = null; el.hidden = true; return; }
      if (last === null) { chosen = null; el.hidden = false; text(); }
      last = s;
      setText(secs, String(s));
      secs.classList.toggle('late', s <= 3);
    },
    relang: text,
  };
}

// ---------------------------------------------------------------- note for hiders
export interface BriefOpts { card: CardId | null; farmerName: string; need: number; film: number }
export interface Brief extends View { set(o: BriefOpts | null): void }
export function createBrief(ctx: Ctx): Brief {
  const el = h('aside', { class: 'brief', attrs: { hidden: true, 'aria-live': 'polite' } });
  let o: BriefOpts | null = null;
  function draw(): void {
    el.hidden = !o;
    if (!o) return;
    el.replaceChildren(h('i', { class: 'tape' }), h('p', { text: ctx.t('brief', { n: o.farmerName }) }), h('p', { class: 'goal', text: ctx.t('briefGoal', { n: o.need, m: o.film }) }),
      ...(o.card ? [h('div', { class: 'perk' }, icon(CARD[o.card]), h('p', {}, h('b', { text: ctx.t(`card.${o.card}` as Key) }), ' ', ctx.t(`cardx.${o.card}` as Key)), key('F'))] : []));
  }
  return { el, set(next) { if (next?.card === o?.card && next?.farmerName === o?.farmerName && next?.need === o?.need && !next === !o) return; o = next; draw(); }, relang: draw };
}

// ---------------------------------------------------------------- darkroom
export interface DarkOpts { seconds: number; card: CardId | null; hiders: number; need: number; film: number }
export interface Darkroom extends View { set(o: DarkOpts | null): void }
export function createDarkroom(ctx: Ctx): Darkroom {
  const secs = h('b', { class: 'num' }), door = h('span'), title = h('h2'), sub = h('p'), goal = h('p', { class: 'goal' }), card = h('div', { class: 'perk' }), cardHead = h('h3'), joke = h('p', { class: 'joke' });
  const el = h('section', { class: 'dark', attrs: { hidden: true } },
    h('div', { class: 'lamp', html: LAMP }),
    h('div', { class: 'wire' }, h('i', { class: 'line' }), ...FAILED_PRINTS.map((art) => h('div', { class: 'hung' }, h('i', { class: 'peg', html: PIN }), h('div', { class: 'neg', html: art })))),
    h('div', { class: 'bench', html: BATH }),
    h('header', {}, title, sub, goal),
    h('div', { class: 'egg' }, secs, door),
    h('div', { class: 'clip' }, cardHead, card),
    joke);
  let o: DarkOpts | null = null, j = 0;
  function text(): void {
    if (!o) return;
    setText(title, ctx.t('dark')); setText(sub, ctx.t('darkSub', { n: o.hiders })); setText(goal, ctx.t('darkGoal', { n: o.need, m: o.film })); setText(door, ctx.t('darkDoor')); setText(cardHead, ctx.t('darkCard')); setText(joke, ctx.t(`joke.${j}` as Key));
    card.replaceChildren(...(o.card ? [icon(CARD[o.card]), h('div', {}, h('b', { text: ctx.t(`card.${o.card}` as Key) }), h('p', { text: ctx.t(`cardx.${o.card}` as Key) })), key('F')] : [h('p', { text: ctx.t('darkNoCard') })]));
  }
  return {
    el,
    set(next) {
      if (!next) { if (o) { o = null; el.classList.add('open'); setTimeout(() => { if (!o) el.hidden = true; }, 420); } return; }
      const fresh = !o, changed = fresh || next.card !== o?.card || next.hiders !== o?.hiders || next.need !== o?.need, tick = next.seconds !== o?.seconds;
      if (fresh) { j = Math.floor(Math.random() * JOKES); el.classList.remove('open'); el.hidden = false; }
      o = { ...next };
      if (changed) text();
      if (tick) { setText(secs, String(next.seconds)); secs.parentElement?.classList.toggle('late', next.seconds <= 3); }
    },
    relang: text,
  };
}
