// The first minute, in the lobby: three things every animal has to know.
import type { HudState } from '../contracts.ts';
import { SPEC } from '../../shared/species.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, key, setText, replay } from './dom.ts';
import { whoCan } from './errands.ts';
import { LIST, MORPH, TICK, VERBS } from './icons.ts';

export interface Lesson { readonly el: HTMLElement; update(s: HudState, p: HudState | null): void }

const STEPS = ['eat', 'change', 'chore'] as const;

export function createLesson(ctx: Ctx): Lesson {
  const t = ctx.t, head = h('h2'), bye = h('p', { class: 'bye', attrs: { hidden: true } });
  const caps = { eat: key('1'), change: key('Q'), chore: key('E') };
  const art = { eat: icon(''), change: icon(MORPH), chore: icon(LIST) };
  const rows = STEPS.map((k) => { const word = h('span'); return { k, word, el: h('li', {}, art[k], word, caps[k], h('i', { class: 'tick', html: TICK })) }; });
  const el = h('section', { class: 'lesson', attrs: { role: 'status', hidden: true } }, h('i', { class: 'tape' }), head, h('ol', {}, ...rows.map((r) => r.el)), bye);
  return {
    el,
    update(s, p) {
      const l = s.lesson, was = p?.lesson ?? null;
      if (!p || !l !== !was) { el.hidden = !l; if (l) { setText(head, t('lesson')); setText(bye, t('lesson.done')); for (const r of rows) setText(r.word, t(`lesson.${r.k}`)); } }
      if (!l) return;
      // Every mouth has its own key.
      if (!p || !was || s.species !== p.species) { const e = SPEC[s.species].eat; setText(caps.eat, String(e)); art.eat.innerHTML = VERBS[s.species][e - 1]; }
      // There is only a ring for those who can. Everybody else has to become somebody else first.
      const job = s.chores[0], old = p?.chores[0];
      if (job && (!was || !old || job.can !== old.can || job.k !== old.k)) { setText(caps.chore, job.can ? 'E' : 'Q'); if (job.can) setText(rows[2].word, t('lesson.chore')); else rows[2].word.replaceChildren(t('lesson.fit'), whoCan(ctx, job.k)); }
      for (const r of rows) if (!was || l[r.k] !== was[r.k]) { r.el.classList.toggle('done', l[r.k]); if (was && l[r.k]) replay(r.el, 'won'); }
      const all = l.eat && l.change && l.chore;
      if (bye.hidden !== !all) bye.hidden = !all;
    },
  };
}
