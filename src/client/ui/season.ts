// The time of year on paper: the leaf of the calendar that hangs in the lobby, and the two lines that everybody reads before a round.
import type { Role } from '../../shared/protocol.ts';
import { WET } from '../../shared/happenings.ts';
import { PICKS, type Season, type SeasonPick } from '../../shared/season.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, setText } from './dom.ts';
import type { Key } from './i18n.ts';
import { PICK, SEASON } from './icons.ts';

/** At the head of a line. Every season has a lower-case name, because most of the time it stands in the middle of one. */
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** What this time of year means for you. The same words for everybody on your side, whatever they are dressed as. */
export const almanac = (ctx: Ctx, s: Season, side: 'brief' | 'dark'): HTMLElement =>
  h('p', { class: 'almanac-line' }, icon(SEASON[s]), h('span', {}, h('b', { text: `${cap(ctx.t(`season.${s}`))}. ` }), ctx.t(`${side}.${s}`)));

/** What to do about it. For the Farmer the same every time, and for an animal what everybody knows about its kind.
 * During the thunder nobody is told to run: the herd does not run yet either, and whoever does then is the only one. */
export const rainWord = (role: Role, species: number, pours = true, dry = false): Key => (role === 'farmer' ? 'rain.f' : role !== 'hider' ? 'rain.ghost' : WET & (1 << species) ? 'rain.stay' : dry ? 'rain.dry' : pours ? 'rain.run' : 'rain.wait');

/** The round to come. */
export const leaf = (ctx: Ctx, s: Season): HTMLElement =>
  h('div', { class: 'leaf', attrs: { 'data-season': s } }, h('i', { class: 'string' }), h('i', { class: 'string' }), icon(SEASON[s]), h('div', {}, h('b', { text: ctx.t('season.next', { s: ctx.t(`season.${s}`) }) }), h('span', { text: ctx.t(`leaf.${s}`) })));

export interface Year extends View { set(now: SeasonPick, host: boolean, next: Season): void }
/** One line on the notice board: in turn, or always the same. */
export function createYear(ctx: Ctx): Year {
  const t = ctx.t, word = h('span'), why = h('small'), due = h('small', { class: 'due' }), state = h('em');
  const picks = PICKS.map((s) => {
    const input = h('input', { attrs: { type: 'radio', name: 'ld-season', value: s, id: `ld-season-${s}`, 'data-keep': `ld-season-${s}` }, on: { change: () => ctx.actions.board({ season: s }) } }), name = h('b');
    return { s, input, name, el: h('label', {}, input, h('span', {}, icon(PICK[s]), name)) };
  });
  const seg = h('div', { class: 'seg', attrs: { role: 'radiogroup' } }, ...picks.map((p) => p.el)), el = h('li', { class: 'year' }, h('div', {}, word, why, due), seg, state);
  let now: SeasonPick = 'turn', host = false, next: Season = 'summer';
  function draw(): void {
    setText(word, t('season')); seg.setAttribute('aria-label', t('season')); setText(why, t(now === 'turn' ? 'pickx.turn' : 'pickx.fix'));
    // Only for windows too small for the leaf. The return leg of a duel is in the same season as the first, whatever the host has pinned since.
    setText(due, t('season.next', { s: t(`season.${next}`) })); el.classList.toggle('tells', now !== next);
    seg.hidden = !host; state.hidden = host; setText(state, t(`season.${now}`)); state.className = now === 'turn' ? '' : 'on';
    for (const p of picks) { p.input.checked = p.s === now; setText(p.name, t(`pick.${p.s}`)); }
  }
  return { el, set(n, mine, then) { now = n; host = mine; next = then; draw(); }, relang: draw };
}
