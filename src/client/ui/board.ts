// The notice board by the gate: what is allowed in this yard. The host writes on it, everybody else reads it.
import { FILLS, type Board } from '../../shared/protocol.ts';
import type { Ctx, View } from './ctx.ts';
import { h, setText } from './dom.ts';
import type { Season } from '../../shared/season.ts';
import { createYear } from './season.ts';

export interface BoardView extends View { set(b: Board, host: boolean, next: Season): void }

type Switch = 'cards' | 'events' | 'voice' | 'calling' | 'match';
const SWITCHES: readonly Switch[] = ['cards', 'events', 'match', 'voice', 'calling'];

export function createBoard(ctx: Ctx): BoardView {
  const t = ctx.t, title = h('h2'), sub = h('p', { class: 'by' }), fillWord = h('span');
  const rows = SWITCHES.map((k) => {
    const id = `ld-b-${k}`, name = h('label', { attrs: { for: id } }), why = h('small'), state = h('em');
    const sw = h('input', { attrs: { id, type: 'checkbox', role: 'switch', 'data-keep': id }, on: { change: () => ctx.actions.board({ [k]: sw.checked }) } });
    return { k, name, why, state, sw, el: h('li', {}, h('div', {}, name, why), sw, state) };
  });
  const fills = FILLS.map((n) => {
    const input = h('input', { attrs: { type: 'radio', name: 'ld-fill', value: n, id: `ld-fill-${n}`, 'data-keep': `ld-fill-${n}` }, on: { change: () => ctx.actions.board({ fill: n }) } }), word = h('span', { text: String(n) });
    return { n, input, word, el: h('label', {}, input, word) };
  });
  const seg = h('div', { class: 'seg', attrs: { role: 'radiogroup' } }, ...fills.map((f) => f.el)), filled = h('em'), year = createYear(ctx);
  const el = h('section', { class: 'board' }, h('i', { class: 'string' }), h('i', { class: 'string' }), h('div', { class: 'cork' }, title, sub, h('ul', {}, ...rows.map((r) => r.el), h('li', { class: 'fill' }, fillWord, seg, filled), year.el)));
  let b: Board | null = null, host = false, due: Season = 'summer';

  function draw(): void {
    if (!b) return;
    const now = b;
    setText(title, t('board')); setText(sub, t(host ? 'board.host' : 'board.guest')); setText(fillWord, t('board.fill')); seg.setAttribute('aria-label', t('board.fill'));
    el.classList.toggle('mine', host);
    for (const r of rows) {
      const on = now[r.k], why = r.k === 'calling' ? t('board.calling.x') : r.k === 'match' ? t('board.match.x') : '';
      // Without voices there is nothing to call along with.
      const moot = r.k === 'calling' && !now.voice;
      setText(r.name, t(`board.${r.k}`)); setText(r.why, why); r.why.hidden = !why;
      r.sw.checked = on; r.sw.disabled = moot; r.sw.hidden = !host; r.state.hidden = host;
      setText(r.state, t(on && !moot ? 'board.on' : 'board.off')); r.state.className = on && !moot ? 'on' : ''; r.el.classList.toggle('moot', moot);
    }
    seg.hidden = !host; filled.hidden = host; setText(filled, now.fill ? String(now.fill) : t('board.fill.0')); filled.className = now.fill ? 'on' : '';
    year.set(now.season, host, due);
    for (const f of fills) { f.input.checked = f.n === now.fill; if (!f.n) setText(f.word, t('board.fill.0')); }
  }
  return { el, set(next, mine, then) { b = next; host = mine; due = then; draw(); }, relang: draw };
}
