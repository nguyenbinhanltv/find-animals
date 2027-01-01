// End of a round: first the photograph, then the paperwork.
import { PHOTO_TICKS, TICK_RATE } from '../../shared/constants.ts';
import type { PlayerInfo } from '../../shared/protocol.ts';
import type { ResultView } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, mmss, type Child } from './dom.ts';
import { CHECK, GATE, HAT, LIST, SPECIES_HEAD } from './icons.ts';
import { caption, type Key } from './i18n.ts';
import { pictureOf } from './photo.ts';

export interface ReadyOpts { canRematch: boolean; isHost: boolean; players: PlayerInfo[]; meId: string }
export interface Results extends View { set(r: ResultView | null): void; ready(o: ReadyOpts): void; readonly open: boolean }

type Label = NonNullable<ResultView['photo']>['labels'][number];
interface Box { x: number; y: number; w: number; h: number }
const W = 400, H = 300, SIZE = 19;
const NS = 'http://www.w3.org/2000/svg';

/** A circle drawn by somebody in a hurry: not round, and it overshoots its own start. */
function scrawl(cx: number, cy: number, r: number, seed: number): string {
  const a0 = -2.2 + seed * 0.7, n = 22, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * (Math.PI * 2 + 0.6), k = r * (0.93 + 0.15 * t + 0.05 * Math.sin(a * 2 + seed));
    pts.push([cx + Math.cos(a) * k * 1.08, cy + Math.sin(a) * k]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < n; i++) { const [x, y] = pts[i], [u, v] = pts[i + 1]; d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + u) / 2).toFixed(1)} ${((y + v) / 2).toFixed(1)}`; }
  return d;
}

/** Put each name next to its circle where it covers nobody, preferring above, then below, then the sides. */
function place(labels: Label[]): { x: number; y: number; r: number; cx: number; cy: number; name: string }[] {
  const taken: Box[] = labels.map((l) => { const r = Math.max(13, l.r * W); return { x: l.x * W - r, y: l.y * H - r, w: r * 2, h: r * 2 }; });
  const over = (a: Box): number => taken.reduce((s, b) => s + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
  return labels.map((l) => {
    const cx = l.x * W, cy = l.y * H, r = Math.max(13, l.r * W), w = l.name.length * SIZE * 0.5 + 6, hh = SIZE * 1.15;
    const spots: [number, number][] = [[cx - w / 2, cy - r - hh - 4], [cx - w / 2, cy + r + 5], [cx + r + 7, cy - hh / 2], [cx - r - w - 7, cy - hh / 2], [cx + r * 0.6, cy - r - hh], [cx - r * 0.6 - w, cy + r]];
    let best: Box | null = null, cost = Infinity;
    for (const [x0, y0] of spots) {
      const b = { x: Math.min(W - w - 5, Math.max(5, x0)), y: Math.min(H - hh - 4, Math.max(4, y0)), w, h: hh }, c = over(b);
      if (c < cost - 1) { best = b; cost = c; }
    }
    const b = best ?? { x: 5, y: 5, w, h: hh };
    taken.push(b);
    return { x: b.x + w / 2, y: b.y + hh * 0.78, r, cx, cy, name: l.name };
  });
}

function marks(labels: Label[]): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'marks');
  place(labels).forEach((l, i) => {
    const d = scrawl(l.cx, l.cy, l.r, i);
    for (const cls of ['halo', 'pen']) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d); path.setAttribute('class', cls); path.setAttribute('pathLength', '1'); path.style.animationDelay = `${0.9 + i * 0.35}s`;
      svg.append(path);
    }
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', l.x.toFixed(1)); text.setAttribute('y', l.y.toFixed(1)); text.setAttribute('font-size', String(SIZE)); text.style.animationDelay = `${1.2 + i * 0.35}s`;
    text.textContent = l.name;
    svg.append(text);
  });
  return svg;
}

export function createResults(ctx: Ctx): Results {
  const el = h('section', { class: 'results', attrs: { hidden: true } }), foot = h('footer', { class: 'acts' });
  /** What the buttons currently say. They are rebuilt only when that changes: a button replaced mid-click never fires. */
  let drawn = '';
  let r: ResultView | null = null, rdy: ReadyOpts | null = null, stage: 'photo' | 'sheet' = 'sheet', timer = 0, clicked = false;
  const t = ctx.t;

  const wonByMe = (v: ResultView): boolean | null => (v.role === 'waiting' ? null : (v.winner === 'farmer') === (v.role === 'farmer'));

  function photo(v: ResultView, big: boolean): HTMLElement | null {
    const p = v.photo;
    if (!p) return null;
    const all = p.labels.map((l) => l.name), names = all.length < 3 ? all.join(t('and')) : t('gang');
    return h('figure', { class: `snap ${big ? 'hero' : 'clipped'}` }, big ? null : h('i', { class: 'paperclip' }),
      h('div', { class: 'pic' }, pictureOf(p.image), marks(p.labels)), h('figcaption', { text: caption(p.kind, p.sp, p.caption, ctx.settings.lang, names || undefined) }));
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

  function sheet(v: ResultView): HTMLElement {
    const w = verdict(v), mine = wonByMe(v);
    const caught = v.caught.map((c) => h('li', {}, icon(SPECIES_HEAD[c.sp]), h('b', { text: c.name }), h('small', { text: c.gone ? t('gone') : t('claimed', { sp: t(`sp.${c.sp}` as Key).toLowerCase() }) }), h('i', { class: 'dots' }), h('span', { class: 'num', text: t('at', { t: mmss(c.ms / 1000) }) })));
    const free = v.free.map((c) => h('li', {}, icon(SPECIES_HEAD[c.sp]), h('b', { text: c.name }), h('small', { text: t('claimed', { sp: t(`sp.${c.sp}` as Key).toLowerCase() }) })));
    return h('article', { class: 'sheet', attrs: { tabindex: -1 } },
      h('header', {}, h('p', { text: t('farm') }), h('h2', { text: t('report') })),
      h('div', { class: 'verdict' }, h('strong', { text: w.head }), h('span', { text: [t(`why.${v.why}`, { n: v.got, m: v.need, d: v.done, t: v.total }), mine === null || v.duel ? '' : t(mine ? 'youWon' : 'youLost')].filter(Boolean).join(' ') })),
      h('span', { class: `stamp ${w.farmerRed ? '' : 'green'}`, text: w.stamp }),
      v.total > 0 && h('div', { class: 'chorebar' }, icon(LIST), h('div', {}, h('span', { text: t('bar') }), h('div', { class: 'notches' }, ...Array.from({ length: v.total }, (_, i) => h('i', { class: i < v.done ? 'in' : '' })))), h('b', { class: 'num', text: `${v.done}/${v.total}` })),
      duel(v), roll('caughtH', 'nobodyCaught', caught), roll('freeH', 'nobodyFree', free),
      h('p', { class: 'sums' }, h('span', {}, icon(HAT), t('lensMan', { n: v.farmerName })), h('span', { text: v.shots === 0 ? t('shotsNone') : t(v.misses ? 'shots' : 'shotsClean', { s: v.shots, m: v.misses }) })));
  }

  function acts(): void {
    if (!r) return;
    const host = rdy?.players.find((p) => p.host), me = rdy?.players.find((p) => p.id === rdy?.meId), others = rdy?.players.filter((p) => !p.host && !p.bot && p.connected) ?? [];
    const firstLeg = !!r.duel && r.duel.done === 1, can = rdy?.canRematch ?? false, isHost = rdy?.isHost ?? r.practice;
    const done = !isHost && (clicked || !!me?.ready);
    const main = h('button', { class: 'plank red', attrs: { type: 'button', 'data-keep': 'main' }, on: { click: () => { clicked = true; ctx.actions.rematch(); acts(); } } }, done ? icon(CHECK) : null, h('span', { class: 'paint', text: t(isHost ? (firstLeg ? 'rematchLeg' : 'rematch') : 'ready') }));
    main.disabled = done || (!can && !r.practice);
    const note = r.practice || !rdy ? '' : done ? t('waitHost', { n: host?.name ?? '…' }) : isHost && !can ? t('waitReady') : '';
    const count = !r.practice && others.length > 0 ? h('div', { class: 'readies', attrs: { role: 'status' } },
      h('b', { text: t('readyCount', { n: others.filter((p) => p.ready).length, m: others.length }) }),
      h('ul', {}, ...others.map((p) => h('li', { class: p.ready ? 'yes' : '' }, p.ready && icon(CHECK), p.name)))) : null;
    const now = JSON.stringify([ctx.settings.lang, r.practice, isHost, can, done, firstLeg, host?.name, others.map((p) => [p.name, p.ready])]);
    if (now === drawn) return;
    drawn = now;
    const had = foot.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.keep : undefined;
    const small = (k: Key, keep: string, fn: () => void, svg?: string): HTMLElement => h('button', { class: 'chip', attrs: { type: 'button', 'data-keep': keep }, on: { click: fn } }, svg ? icon(svg) : null, t(k));
    foot.replaceChildren(...[count, note ? h('p', { class: 'why', text: note }) : null, main,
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
    el.replaceChildren(h('div', { class: 'desk' }, photo(v, false) ?? '', sheet(v)), foot);
    acts();
  }
  function toSheet(): void { clearTimeout(timer); if (!r || stage === 'sheet') return; stage = 'sheet'; draw(); el.querySelector<HTMLElement>('.sheet')?.focus({ preventScroll: true }); }

  return {
    el,
    get open() { return !el.hidden; },
    set(next) {
      clearTimeout(timer);
      r = next; rdy = next ? rdy : null; clicked = false; drawn = '';
      el.hidden = !next;
      if (!next) { el.replaceChildren(); return; }
      stage = next.photo ? 'photo' : 'sheet';
      draw();
      if (next.photo) timer = window.setTimeout(toSheet, (PHOTO_TICKS / TICK_RATE) * 1000);
    },
    ready(o) { rdy = o; if (r && stage === 'sheet') acts(); },
    relang: draw,
  };
}
