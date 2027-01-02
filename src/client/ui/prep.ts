// Everything between "Start" and the hunt: barn-door loading curtain, disguise rack, the
// hiders' note, the farmer's darkroom, and the slip for people who arrive mid-round.
import type { ChoreKind } from '../../shared/chores.ts';
import type { CardId } from '../../shared/protocol.ts';
import type { Season } from '../../shared/season.ts';
import { ALL_SPECIES, type Species } from '../../shared/species.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, setText } from './dom.ts';
import { whoCan } from './errands.ts';
import { createHand, samePair, type Pair } from './hand.ts';
import { CARD, CHORE, LIST, PIN, SPECIES_HEAD } from './icons.ts';
import type { Key } from './i18n.ts';
import { BATH, FAILED_PRINTS, LAMP } from './darkart.ts';
import { almanac } from './season.ts';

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
  const text = (): void => { setText(a, ctx.t('waiting')); setText(b, !last ? '' : last > 90 ? ctx.t('waitingMin', { m: Math.round(last / 60) }) : ctx.t('waitingSec', { s: last })); };
  return { el, set(s) { if (s === last && !el.hidden === (s !== null)) return; last = s; el.hidden = s === null; text(); }, relang: text };
}

// ---------------------------------------------------------------- disguise rack
export interface Picker extends View { set(seconds: number | null, helps?: number): void }
export function createPicker(ctx: Ctx): Picker {
  const title = h('h2'), secs = h('b', { class: 'num secs' }), said = h('p', { class: 'said' });
  /** `over`: the one under the mouse. Ten habits at once are nine too many, so only that one is spelled out. */
  let chosen: Species | null = null, over: Species | null = null, last: number | null = null, helps = 0;
  const choose = (sp: Species): void => { chosen = sp; mark(); ctx.actions.pick(sp); };
  const racks = ALL_SPECIES.map((sp) => {
    const name = h('strong'), look = (on: boolean) => (): void => { over = on ? sp : over === sp ? null : over; say(); };
    return { name, el: h('button', { class: 'disguise', attrs: { type: 'button', 'aria-pressed': 'false' }, on: { click: () => choose(sp), pointerenter: look(true), pointerleave: look(false), focus: look(true), blur: look(false) } }, h('i', { class: 'peg', html: PIN }), key(String((sp + 1) % 10)), icon(SPECIES_HEAD[sp]), name, icon(LIST, 'helps')) };
  });
  const el = h('section', { class: 'picker', attrs: { hidden: true } }, h('div', { class: 'ask' }, title, secs), h('div', { class: 'rack' }, h('i', { class: 'line' }), ...racks.map((r) => r.el)), said);
  function say(): void {
    const sp = over ?? chosen;
    said.replaceChildren(...(sp !== null ? [h('b', { text: ctx.t(`sp.${sp}` as Key) }), h('span', { text: ctx.t(`blurb.${sp}` as Key) })] : []), ...(sp === null ? helps : helps & (1 << sp)) ? [h('em', {}, icon(LIST), ctx.t('pickHelp'))] : []);
  }
  const mark = (): void => { racks.forEach((r, i) => { r.el.setAttribute('aria-pressed', String(i === chosen)); r.el.classList.toggle('can', (helps & (1 << i)) !== 0); }); el.classList.toggle('chosen', chosen !== null); say(); };
  const text = (): void => { setText(title, ctx.t('pick')); racks.forEach((r, i) => setText(r.name, ctx.t(`sp.${i}` as Key))); mark(); };

  addEventListener('keydown', (e) => {
    if (el.hidden || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
    // The tenth hangs on 0, as on the keyboard.
    const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (d) { choose(ALL_SPECIES[(Number(d[1]) + 9) % 10]); ctx.actions.click(); }
  });
  return {
    el,
    set(s, can = 0) {
      if (s === last && can === helps) return;
      if (s === null) { last = null; el.hidden = true; return; }
      if (last === null) { chosen = over = null; helps = can; el.hidden = false; text(); }
      if (can !== helps) { helps = can; mark(); }
      last = s;
      setText(secs, String(s));
      secs.classList.toggle('late', s <= 3);
    },
    relang: text,
  };
}

// ---------------------------------------------------------------- note for hiders
type Lap = { n: number; of: number } | null;
const sameLap = (a: Lap | undefined, b: Lap | undefined): boolean => a?.n === b?.n && a?.of === b?.of;
export interface BriefOpts { card: CardId | null; farmerName: string; need: number; film: number; total: number; chores: readonly ChoreKind[]; hand: Pair | null; match: Lap; season: Season }
export interface Brief extends View { set(o: BriefOpts | null): void }
export function createBrief(ctx: Ctx): Brief {
  const el = h('aside', { class: 'brief', attrs: { hidden: true, 'aria-live': 'polite' } });
  const hand = createHand(ctx);
  let o: BriefOpts | null = null;
  function draw(): void {
    el.hidden = !o;
    if (!o) return;
    el.classList.toggle('choosing', !!o.hand);
    if (o.hand) hand.set(o.hand, o.card);
    el.replaceChildren(h('i', { class: 'tape' }), o.match ? h('span', { class: 'lap', text: ctx.t('round', o.match) }) : '', h('p', { text: ctx.t('brief', { n: o.farmerName }) }), h('p', { class: 'goal', text: ctx.t('briefGoal', { n: o.need, t: o.total }) }), almanac(ctx, o.season, 'brief'),
      // Only while the costume is being chosen: afterwards the same list hangs at the edge, with arrows.
      ...(o.chores.length ? [h('ul', { class: 'jobs' }, ...o.chores.map((k) => h('li', {}, icon(CHORE[k]), h('div', {}, h('b', { text: ctx.t(`job.${k}` as Key) }), whoCan(ctx, k)))))] : []),
      ...(o.hand ? [hand.el] : o.card ? [h('div', { class: 'perk' }, icon(CARD[o.card]), h('p', {}, h('b', { text: ctx.t(`card.${o.card}` as Key) }), ' ', ctx.t(`cardx.${o.card}` as Key)), key('F'))] : []));
  }
  return { el, set(next) {
    // Only another card: the pair stays where it is, so that a click never lands on a button that has just been replaced.
    const rest = next?.farmerName === o?.farmerName && next?.need === o?.need && next?.total === o?.total && next?.chores.join() === o?.chores.join() && samePair(next?.hand, o?.hand) && sameLap(next?.match, o?.match) && next?.season === o?.season && !next === !o;
    if (rest && next?.card === o?.card) return;
    o = next;
    if (rest && o?.hand) hand.set(o.hand, o.card); else draw();
  }, relang() { hand.relang(); draw(); } };
}

// ---------------------------------------------------------------- darkroom
export interface DarkOpts { seconds: number; card: CardId | null; hiders: number; need: number; film: number; total: number; hand: Pair | null; match: Lap; season: Season }
export interface Darkroom extends View { set(o: DarkOpts | null): void }
export function createDarkroom(ctx: Ctx): Darkroom {
  const secs = h('b', { class: 'num' }), door = h('span'), title = h('h2'), sub = h('p'), goal = h('p', { class: 'goal' }), race = h('p', { class: 'goal' }), card = h('div', { class: 'perk' }), cardHead = h('h3'), lap = h('span', { class: 'lap' }), hand = createHand(ctx), joke = h('p', { class: 'joke' }), note = h('div', { class: 'note' });
  const clip = h('div', { class: 'clip' }, cardHead, card);
  const el = h('section', { class: 'dark', attrs: { hidden: true } },
    h('div', { class: 'lamp', html: LAMP }),
    h('div', { class: 'wire' }, h('i', { class: 'line' }), ...FAILED_PRINTS.map((art) => h('div', { class: 'hung' }, h('i', { class: 'peg', html: PIN }), h('div', { class: 'neg', html: art })))),
    h('div', { class: 'bench', html: BATH }),
    h('header', {}, h('div', { class: 'row' }, title, lap), sub, goal, race), note,
    h('div', { class: 'egg' }, secs, door),
    clip, hand.el,
    joke);
  let o: DarkOpts | null = null, j = 0;
  function text(): void {
    if (!o) return;
    setText(title, ctx.t('dark')); setText(sub, ctx.t('darkSub', { n: o.hiders })); setText(goal, ctx.t('darkGoal', { n: o.need, m: o.film })); race.hidden = !o.total; setText(race, ctx.t('darkChores', { t: o.total })); setText(door, ctx.t('darkDoor')); setText(cardHead, ctx.t('darkCard')); setText(joke, ctx.t(`joke.${j}` as Key));
    note.replaceChildren(h('i', { class: 'peg', html: PIN }), almanac(ctx, o.season, 'dark'));
    lap.hidden = !o.match; if (o.match) setText(lap, ctx.t('round', o.match));
    clip.hidden = !!o.hand; hand.el.hidden = !o.hand; if (o.hand) hand.set(o.hand, o.card);
    card.replaceChildren(...(o.card ? [icon(CARD[o.card]), h('div', {}, h('b', { text: ctx.t(`card.${o.card}` as Key) }), h('p', { text: ctx.t(`cardx.${o.card}` as Key) })), key('F')] : [h('p', { text: ctx.t('darkNoCard') })]));
  }
  return {
    el,
    set(next) {
      if (!next) { if (o) { o = null; el.classList.add('open'); setTimeout(() => { if (!o) el.hidden = true; }, 420); } return; }
      const fresh = !o, changed = fresh || next.card !== o?.card || next.hiders !== o?.hiders || next.need !== o?.need || next.total !== o?.total || !samePair(next.hand, o?.hand) || !sameLap(next.match, o?.match) || next.season !== o?.season, tick = next.seconds !== o?.seconds;
      if (fresh) { j = Math.floor(Math.random() * JOKES); el.classList.remove('open'); el.hidden = false; }
      o = { ...next };
      if (changed) text();
      if (tick) { setText(secs, String(next.seconds)); secs.parentElement?.classList.toggle('late', next.seconds <= 3); }
    },
    relang() { hand.relang(); text(); },
  };
}
