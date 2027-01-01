// Hold-Q species wheel. Driven by mouse travel because the pointer is locked.
import type { MorphBlock } from '../../shared/body.ts';
import { ALL_SPECIES, type Species } from '../../shared/species.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, setText } from './dom.ts';
import { SPECIES_HEAD } from './icons.ts';
import type { Key } from './i18n.ts';
import type { ToastArg } from './notes.ts';

export interface Wheel extends View { open(current: Species, blocks: readonly MorphBlock[]): void; update(current: Species, blocks: readonly MorphBlock[]): void; move(dx: number, dy: number): void; close(cancel?: boolean): Species | null }

/** Mouse travel in px: inside `DEAD` nothing is chosen; beyond `MAX` it stops adding up, so coming back is always the same distance. */
const DEAD = 38, MAX = 110;

const REFUSAL = { same: 'morphSame', cooldown: 'morphCooldown', busy: 'morphBusy', fit: 'morphFit', water: 'morphWater' } as const satisfies Record<Exclude<MorphBlock, ''>, ToastArg>;

/** Ring slice centred on "up"; the others are the same one rotated. */
const slice = (r0: number, r1: number): string => {
  const a = Math.PI / 4 - 0.035, b = Math.PI / 4 - 0.1, s = (r: number, k: number): string => `${(200 + Math.sin(k) * r).toFixed(1)} ${(200 - Math.cos(k) * r).toFixed(1)}`;
  return `M${s(r0, -b)}L${s(r1, -a)}A${r1} ${r1} 0 0 1 ${s(r1, a)}L${s(r0, b)}A${r0} ${r0} 0 0 0 ${s(r0, -b)}Z`;
};

export function createWheel(ctx: Ctx): Wheel {
  const title = h('strong', { class: 'whead' }), hint = h('span', { class: 'whint' }), cancel = h('span');
  const spokes = ALL_SPECIES.map((sp) => {
    const name = h('b'), why = h('em'), svg = h('div', { class: 'wedge', style: `transform:rotate(${sp * 90}deg)`, html: `<svg viewBox="0 0 400 400" focusable="false"><path class="under" d="${slice(80, 190)}"/><path class="lid" d="${slice(80, 190)}"/></svg>` });
    return { el: h('div', { class: 'spoke', attrs: { 'data-dir': sp } }, svg, h('div', { class: 'who' }, icon(SPECIES_HEAD[sp]), name, why)), name, why };
  });
  const needle = h('i', { class: 'needle' });
  const el = h('div', { class: 'wheel', attrs: { hidden: true, 'aria-live': 'polite' } }, title, h('div', { class: 'plate' }, ...spokes.map((s) => s.el), h('div', { class: 'hub' }, cancel), needle), hint);

  let current: Species = 0, blocks: readonly MorphBlock[] = [], x = 0, y = 0, over: Species | null = null;

  function text(): void {
    setText(title, ctx.t('wheel')); setText(hint, ctx.t('wheelHint')); setText(cancel, ctx.t('wheelCancel'));
    spokes.forEach((s, i) => {
      const b = i === current ? 'same' : blocks[i] ?? '';
      setText(s.name, ctx.t(`sp.${i}` as Key));
      setText(s.why, b ? ctx.t(`block.${b}` as Key) : '');
      s.el.classList.toggle('same', b === 'same');
      s.el.classList.toggle('blocked', !!b && b !== 'same');
    });
  }
  function aim(): void {
    const d = Math.hypot(x, y);
    over = d < DEAD ? null : ((Math.round(Math.atan2(x, -y) / (Math.PI / 2)) + 4) % 4) as Species;
    spokes.forEach((s, i) => s.el.classList.toggle('over', i === over));
    el.classList.toggle('none', over === null);
    needle.style.transform = `rotate(${Math.atan2(x, -y).toFixed(3)}rad) translateY(${(-Math.min(1, d / MAX) * 3.6).toFixed(2)}rem)`;
  }
  return {
    el,
    open(c, b) { current = c; blocks = b; x = y = 0; text(); aim(); el.hidden = false; },
    update(c, b) { if (el.hidden || (c === current && b.every((q, i) => q === blocks[i]))) return; current = c; blocks = b; text(); },
    move(dx, dy) { if (el.hidden) return; x += dx; y += dy; const d = Math.hypot(x, y); if (d > MAX) { x *= MAX / d; y *= MAX / d; } aim(); },
    close(cancel = false) {
      if (el.hidden) return null;
      el.hidden = true;
      if (over === null || cancel) return null;
      const b = over === current ? 'same' : blocks[over];
      if (!b) return over;
      ctx.toast(REFUSAL[b]); // the caller only sees null, so the reason has to be given here
      return null;
    },
    relang: text,
  };
}
