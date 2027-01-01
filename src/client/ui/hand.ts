// Two cards on the table, one of them goes into the pocket. The same pair lies on the hiders' note and in the darkroom.
import type { CardId } from '../../shared/protocol.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, key } from './dom.ts';
import { CARD } from './icons.ts';

export type Pair = readonly [CardId, CardId];
export const samePair = (a: Pair | null | undefined, b: Pair | null | undefined): boolean => a?.[0] === b?.[0] && a?.[1] === b?.[1];

export interface Hand { readonly el: HTMLElement; set(pair: Pair, kept: CardId | null): void; relang(): void }
export function createHand(ctx: Ctx): Hand {
  const t = ctx.t, el = h('div', { class: 'hand', attrs: { role: 'group' } });
  let pair: Pair | null = null, kept: CardId | null = null, slips: HTMLElement[] = [];
  const mark = (): void => slips.forEach((s, i) => { const on = pair?.[i] === kept; s.classList.toggle('kept', on); s.setAttribute('aria-pressed', String(on)); });
  function build(): void {
    if (!pair) return;
    slips = pair.map((c, i) => h('button', { class: 'kard', attrs: { type: 'button' }, on: { click: () => { if (pair?.[i] !== kept) ctx.actions.keep(i as 0 | 1); } } },
      icon(CARD[c]), h('b', { text: t(`card.${c}`) }), h('p', { text: t(`cardx.${c}`) }), h('span', { class: 'stamp small', text: t('handKept') })));
    el.setAttribute('aria-label', t('hand'));
    el.replaceChildren(h('p', { class: 'handq' }, h('b', { text: t('hand') }), key('F'), t('handx')), ...slips);
    mark();
  }
  return {
    el,
    set(next, card) { const same = samePair(next, pair); kept = card; if (same) { mark(); return; } pair = next; build(); },
    relang: build,
  };
}
