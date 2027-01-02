// End of a round: first the photograph, then the paperwork.
import { PHOTO_TICKS, TICK_RATE } from '../../shared/constants.ts';
import type { PlayerInfo } from '../../shared/protocol.ts';
import type { Season } from '../../shared/season.ts';
import type { ResultView, StripShot } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, mmss, type Child } from './dom.ts';
import { CHECK, GATE, HAT, LIST, PRIZE, SEASON, SPECIES_HEAD, WIND_UP } from './icons.ts';
import { caption, type Key } from './i18n.ts';
import { marks } from './marks.ts';
import { pictureOf } from './photo.ts';
import { createReel } from './strip.ts';

export interface ReadyOpts { canRematch: boolean; isHost: boolean; players: PlayerInfo[]; meId: string; next: Season }
export interface Results extends View { set(r: ResultView | null): void; strip(s: StripShot): void; ready(o: ReadyOpts): void; readonly open: boolean }

export function createResults(ctx: Ctx): Results {
  const el = h('section', { class: 'results', attrs: { hidden: true } }), foot = h('footer', { class: 'acts' });
  /** What the buttons currently say. They are rebuilt only when that changes: a button replaced mid-click never fires. */
  let drawn = '';
  let r: ResultView | null = null, rdy: ReadyOpts | null = null, stage: 'photo' | 'sheet' | 'prizes' = 'sheet', timer = 0, clicked = false;
  const t = ctx.t, reel = createReel(ctx);

  const wonByMe = (v: ResultView): boolean | null => (v.role === 'waiting' ? null : (v.winner === 'farmer') === (v.role === 'farmer'));

  function photo(v: ResultView, big: boolean): HTMLElement | null {
    const p = v.photo;
    if (!p) return null;
    const all = p.labels.map((l) => l.name), names = all.length < 3 ? all.join(t('and')) : t('gang');
    const says = caption(p.kind, p.sp, p.caption, ctx.settings.lang, names || undefined), pic = pictureOf(p.image);
    if (!big) reel.first({ image: pic, labels: p.labels, says });
    return h('figure', { class: `snap ${big ? 'hero' : 'clipped'}`, ...(big ? {} : { on: { click: () => reel.open(0) } }) }, big ? null : h('i', { class: 'paperclip' }),
      h('div', { class: 'pic' }, pic, marks(p.labels)), h('figcaption', { text: says }));
  }

  function roll(title: Key, empty: Key, rows: Child[]): HTMLElement {
    return h('section', {}, h('h3', { text: t(title) }), rows.length ? h('ul', {}, ...rows) : h('p', { class: 'none', text: t(empty) }));
  }

  function duel(v: ResultView): HTMLElement | null {
    const d = v.duel;
    if (!d) return null;
    const leg = (i: number): HTMLElement => {
      const run = d.runs[i];
      return h('li', {}, h('b', { text: t(i ? 'leg2' : 'leg1') }), h('span', { text: run ? t(run.ms === null ? 'legMiss' : 'legCatch', { n: run.name, t: mmss((run.ms ?? 0) / 1000) }) : t('legPending') }));
    };
    return h('section', { class: 'duel' }, h('ul', {}, leg(0), leg(1)), d.done < 2 ? h('p', { text: t('legNext') }) : null);
  }

  function verdict(v: ResultView): { head: string; stamp: string; farmerRed: boolean } {
    const d = v.duel, fWon = v.winner === 'farmer';
    if (d && d.done >= 2) {
      if (d.draw) return { head: t('duelDraw'), stamp: t('stampDraw'), farmerRed: false };
      const name = d.runs.find((x) => x.farmer === d.winner || x.name === d.winner)?.name ?? d.winner ?? '';
      return { head: t('duelWin', { n: name }), stamp: t(fWon ? 'stampWinF' : 'stampWinH'), farmerRed: fWon };
    }
    return { head: t(fWon ? 'farmerWins' : 'hidersWin'), stamp: t(d ? 'stampLeg' : `stamp.${v.why}`), farmerRed: fWon };
  }

  /** Practice and duels have their own way of counting. */
  const counts = (v: ResultView): boolean => !v.practice && !v.duel && v.scores.length > 0;
  function points(v: ResultView, name: string): Child[] {
    const s = counts(v) ? v.scores.find((q) => q.name === name) : undefined;
    return counts(v) ? [h('span', { class: 'num add', text: s ? t('plus', { n: s.add }) : '' }), h('span', { class: 'num sum', text: s ? String(s.total) : '' })] : [];
  }

  /** Once around the farm is complete: everybody in one table, and something for the mantelpiece. */
  function prizes(v: ResultView): HTMLElement {
    const top = v.scores.filter((s) => s.total === v.scores[0]?.total).map((s) => s.name), me = rdy?.meId ?? v.meId;
    return h('article', { class: 'sheet giving', attrs: { tabindex: -1 } },
      h('header', {}, h('p', { text: v.match ? t('round', v.match) : t('farm') }), h('h2', { text: t('prizes') })),
      h('div', { class: 'champ' }, h('strong', { text: top.length ? t(top.length > 1 ? 'champs' : 'champ', { n: top.join(', ') }) : t('prizes') }), h('span', { text: t('prizesSub') })),
      h('div', { class: 'podium' },
        v.prizes.length ? h('ul', { class: 'rosettes' }, ...v.prizes.map((p) => h('li', {}, h('div', { class: 'rosette' }, icon(PRIZE[p.k])), h('b', { text: t(`prize.${p.k}`) }), h('strong', { text: p.name }), h('small', { text: t(`prizex.${p.k}`, { n: p.n }) })))) : h('p', { class: 'none', text: t('prizesNone') }),
        h('table', { class: 'table' }, h('caption', { class: 'vh', text: t('points') }), h('thead', {}, h('tr', {}, h('th', { text: t('points') }), h('th', { text: t('pointsNow') }), h('th', { text: t('pointsAll') }))),
          h('tbody', {}, ...v.scores.map((s) => h('tr', { class: s.id === me ? 'me' : '' }, h('td', {}, h('div', {}, h('b', { text: s.name }), s.bot && icon(WIND_UP))), h('td', { class: 'num', text: t('plus', { n: s.add }) }), h('td', { class: 'num', text: String(s.total) })))))));
  }

  function sheet(v: ResultView): HTMLElement {
    const w = verdict(v), mine = wonByMe(v), on = counts(v);
    const caught = v.caught.map((c) => h('li', {}, icon(SPECIES_HEAD[c.sp]), h('b', { text: c.name }), h('small', { text: c.gone ? t('gone') : t('claimed', { sp: t(`sp.${c.sp}` as Key).toLowerCase() }) }), h('i', { class: 'dots' }), h('span', { class: 'num', text: t('at', { t: mmss(c.ms / 1000) }) }), ...points(v, c.name)));
    const free = v.free.map((c) => h('li', {}, icon(SPECIES_HEAD[c.sp]), h('b', { text: c.name }), h('small', { text: t('claimed', { sp: t(`sp.${c.sp}` as Key).toLowerCase() }) }), ...(on ? [h('i', { class: 'dots' }), ...points(v, c.name)] : [])));
    return h('article', { class: on ? 'sheet counted' : 'sheet', attrs: { tabindex: -1 } },
      h('header', {}, h('p', { text: v.match ? t('round', v.match) : t('farm') }), h('h2', { text: t('report') })),
      h('div', { class: 'verdict' }, h('strong', { text: w.head }), h('span', { text: [t(`why.${v.why}`, { n: v.got, m: v.need, x: v.total - v.done, t: v.total }), mine === null || v.duel ? '' : t(mine ? 'youWon' : 'youLost')].filter(Boolean).join(' ') })),
      h('span', { class: `stamp ${w.farmerRed ? '' : 'green'}`, text: w.stamp }),
      v.total > 0 && h('div', { class: 'chorebar' }, icon(LIST), h('div', {}, h('span', { text: t('bar') }), h('div', { class: 'notches' }, ...Array.from({ length: v.total }, (_, i) => h('i', { class: i < v.done ? 'in' : '' })))), h('b', { class: 'num', text: `${v.done}/${v.total}` })),
      on && h('p', { class: 'heads', attrs: { 'aria-hidden': 'true' } }, h('span', { text: t('pointsNow') }), h('span', { text: t('pointsAll') })),
      duel(v), roll('caughtH', 'nobodyCaught', caught), roll('freeH', 'nobodyFree', free),
      on && !v.final && v.prizes.length > 0 && h('p', { class: 'today', attrs: { 'aria-label': t('prizesToday') } }, ...v.prizes.map((p) => h('span', { attrs: { title: t(`prizex.${p.k}`, { n: p.n }) } }, icon(PRIZE[p.k]), h('span', {}, h('b', { text: p.name }), h('small', { text: t(`prize.${p.k}`) }))))),
      h('p', { class: 'sums' }, h('span', { class: 'lensman' }, icon(HAT), t('lensMan', { n: v.farmerName }), ...points(v, v.farmerName)), h('span', { text: v.shots === 0 ? t('shotsNone') : t(v.misses ? 'shots' : 'shotsClean', { s: v.shots, m: v.misses }) })));
  }

  function acts(): void {
    if (!r) return;
    const host = rdy?.players.find((p) => p.host), me = rdy?.players.find((p) => p.id === rdy?.meId), others = rdy?.players.filter((p) => !p.host && !p.bot && p.connected) ?? [];
    const firstLeg = !!r.duel && r.duel.done === 1, can = rdy?.canRematch ?? false, isHost = rdy?.isHost ?? r.practice;
    const done = !isHost && (clicked || !!me?.ready);
    const main = h('button', { class: 'plank red', attrs: { type: 'button', 'data-keep': 'main' }, on: { click: () => { clicked = true; ctx.actions.rematch(); acts(); } } }, done ? icon(CHECK) : null, h('span', { class: 'paint', text: t(isHost ? (firstLeg ? 'rematchLeg' : r.match ? (r.final ? 'nextMatch' : 'nextRoundGo') : 'rematch') : 'ready') }));
    main.disabled = done || (!can && !r.practice);
    const note = r.practice || !rdy ? '' : done ? t('waitHost', { n: host?.name ?? '…' }) : isHost && !can ? t('waitReady') : '';
    const count = !r.practice && others.length > 0 ? h('div', { class: 'readies', attrs: { role: 'status' } },
      h('b', { text: t('readyCount', { n: others.filter((p) => p.ready).length, m: others.length }) }),
      h('ul', {}, ...others.map((p) => h('li', { class: p.ready ? 'yes' : '' }, p.ready && icon(CHECK), p.name)))) : null;
    const next = rdy ? h('p', { class: 'why next' }, icon(SEASON[rdy.next]), h('span', { text: t('season.next', { s: t(`season.${rdy.next}`) }) })) : null;
    const now = JSON.stringify([stage, rdy?.next, ctx.settings.lang, r.practice, isHost, can, done, firstLeg, host?.name, others.map((p) => [p.name, p.ready])]);
    if (now === drawn) return;
    drawn = now;
    const had = foot.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.keep : undefined;
    // The last round of a walk around the farm is not over before the prizes.
    if (r.final && stage === 'sheet') { foot.replaceChildren(h('button', { class: 'plank red', attrs: { type: 'button' }, on: { click: () => turn('prizes') } }, h('span', { class: 'paint', text: t('toPrizes') }))); return; }
    const small = (k: Key, keep: string, fn: () => void, svg?: string): HTMLElement => h('button', { class: 'chip', attrs: { type: 'button', 'data-keep': keep }, on: { click: fn } }, svg ? icon(svg) : null, t(k));
    foot.replaceChildren(...[stage === 'prizes' ? small('toReport', 'report', () => turn('sheet')) : null, count, note ? h('p', { class: 'why', text: note }) : null, next, main,
      r.practice ? h('button', { class: 'plank teal', attrs: { type: 'button', 'data-keep': 'swap' }, on: { click: () => ctx.actions.swapRole() } }, h('span', { class: 'paint', text: t('swapRole') })) : null,
      r.practice || isHost ? small('toLobby', 'lobby', () => ctx.actions.toLobby()) : null, small('quit', 'quit', () => ctx.actions.leave(), GATE)].filter((c): c is HTMLElement => !!c));
    if (had) foot.querySelector<HTMLElement>(`[data-keep="${had}"]`)?.focus();
  }

  function draw(): void {
    if (!r) return;
    const v = r;
    el.dataset.stage = stage;
    el.replaceChildren(); // frees the photograph, so it can be moved instead of copied
    if (stage === 'photo') {
      el.replaceChildren(h('h2', { class: 'slip head', text: t('photoTitle') }), photo(v, true) ?? '', h('button', { class: 'chip skip', text: t('toReport'), attrs: { type: 'button' }, on: { click: toSheet } }));
      return;
    }
    if (stage === 'prizes') el.replaceChildren(h('div', { class: 'desk' }, prizes(v)), foot);
    else {
      const big = photo(v, false), side = big || v.strip ? h('div', { class: `album ${v.strip ? '' : 'bare'}` }, big, v.strip ? reel.el : null, reel.tools) : null;
      el.replaceChildren(h('div', { class: 'desk' }, side ?? '', sheet(v)), foot, reel.view);
    }
    acts();
  }
  function turn(to: 'sheet' | 'prizes'): void { clearTimeout(timer); if (!r || stage === to) return; reel.close(); stage = to; draw(); el.querySelector<HTMLElement>('.sheet')?.focus({ preventScroll: true }); }
  function toSheet(): void { turn('sheet'); }

  return {
    el,
    get open() { return !el.hidden; },
    set(next) {
      clearTimeout(timer);
      r = next; rdy = next ? rdy : null; clicked = false; drawn = '';
      el.hidden = !next;
      reel.set(next?.strip ?? 0);
      if (!next) { el.replaceChildren(); return; }
      stage = next.photo ? 'photo' : 'sheet';
      draw();
      if (next.photo) timer = window.setTimeout(toSheet, (PHOTO_TICKS / TICK_RATE) * 1000);
    },
    strip(s) { if (r) reel.add(s); },
    ready(o) { rdy = o; if (r && stage !== 'photo') acts(); },
    relang() { reel.relang(); draw(); },
  };
}
