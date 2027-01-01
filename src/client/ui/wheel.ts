// Hold-Q species wheel. Driven by mouse travel because the pointer is locked.
import type { MorphBlock } from '../../shared/body.ts';
import { ALL_SPECIES, type Species } from '../../shared/species.ts';
import { wrap } from '../../shared/math.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, setText } from './dom.ts';
import { LIST, SPECIES_HEAD } from './icons.ts';
import type { Key } from './i18n.ts';
import type { ToastArg } from './notes.ts';

export interface Wheel extends View { open(current: Species, blocks: readonly MorphBlock[], helps?: number): void; update(current: Species, blocks: readonly MorphBlock[]): void; move(dx: number, dy: number): void; close(cancel?: boolean): Species | null }

/** Mouse travel in px: inside `DEAD` nothing is chosen; beyond `MAX` it stops adding up, so coming back is always the same distance. */
const DEAD = 36, MAX = 120;
/** One slice. A chosen one holds on a little past its edge, or a shaky hand would flicker between two. */
const N = ALL_SPECIES.length, STEP = (Math.PI * 2) / N, GRIP = 0.07;
/** Rings of the plate, out of 200. */
const R0 = 88, R1 = 196;

const REFUSAL = { same: 'morphSame', cooldown: 'morphCooldown', busy: 'morphBusy', fit: 'morphFit', water: 'morphWater' } as const satisfies Record<Exclude<MorphBlock, ''>, ToastArg>;

/** Ring slice centred on "up"; the others are the same one rotated. */
const slice = (r0: number, r1: number): string => {
  const a = STEP / 2 - 0.012, b = STEP / 2 - 0.026, s = (r: number, k: number): string => `${(200 + Math.sin(k) * r).toFixed(1)} ${(200 - Math.cos(k) * r).toFixed(1)}`;
  return `M${s(r0, -b)}L${s(r1, -a)}A${r1} ${r1} 0 0 1 ${s(r1, a)}L${s(r0, b)}A${r0} ${r0} 0 0 0 ${s(r0, -b)}Z`;
};

export function createWheel(ctx: Ctx): Wheel {
  const hint = h('span', { class: 'whint' }), cancel = h('span');
  const spokes = ALL_SPECIES.map((sp) => {
    const name = h('b'), svg = h('div', { class: 'wedge', style: `transform:rotate(${sp * (360 / N)}deg)`, html: `<svg viewBox="0 0 400 400" focusable="false"><path class="lid" d="${slice(R0, R1)}"/></svg>` });
    const at = (k: number): string => (50 + k * 36.2).toFixed(2);
    return { el: h('div', { class: 'spoke' }, svg, h('div', { class: 'who', style: `left:${at(Math.sin(sp * STEP))}%;top:${at(-Math.cos(sp * STEP))}%` }, icon(SPECIES_HEAD[sp]), name, icon(LIST, 'helps'))), name };
  });
  const needle = h('i', { class: 'needle' }), hubName = h('strong'), hubWhy = h('em');
  const el = h('div', { class: 'wheel', attrs: { hidden: true, 'aria-live': 'polite' } }, h('div', { class: 'plate' }, ...spokes.map((s) => s.el), h('div', { class: 'hub' }, hubName, hubWhy, cancel), needle), hint);

  let current: Species = 0, blocks: readonly MorphBlock[] = [], helps = 0, x = 0, y = 0, over: Species | null = null;
  const blockOf = (i: number): MorphBlock => (i === current ? 'same' : blocks[i] ?? '');

  function text(): void {
    setText(cancel, ctx.t('wheelCancel'));
    // One reason for all of them is said once, below; otherwise the hub says it about the one you point at.
    const all = blockOf(current === 0 ? 1 : 0), shut = all !== '' && ALL_SPECIES.every((i) => i === current || blockOf(i) === all);
    setText(hint, ctx.t(shut ? `toast.${REFUSAL[all]}` : 'wheelHint')); hint.classList.toggle('shut', shut);
    spokes.forEach((s, i) => {
      const b = blockOf(i);
      setText(s.name, ctx.t(`sp.${i}` as Key));
      s.el.classList.toggle('same', b === 'same');
      s.el.classList.toggle('blocked', !!b && b !== 'same');
      s.el.classList.toggle('can', (helps & (1 << i)) !== 0);
    });
    hub();
  }
  function hub(): void {
    const b = over === null ? '' : blockOf(over);
    setText(hubName, over === null ? '' : ctx.t(`sp.${over}` as Key));
    setText(hubWhy, over === null ? '' : b ? ctx.t(`block.${b}` as Key) : helps & (1 << over) ? ctx.t('pickHelp') : '');
    hubWhy.classList.toggle('no', !!b);
  }
  function aim(): void {
    const d = Math.hypot(x, y), a = Math.atan2(x, -y), was = over;
    if (d < DEAD) over = null;
    else if (over === null || Math.abs(wrap(a - over * STEP)) > STEP / 2 + GRIP) over = ((Math.round(a / STEP) + N) % N) as Species;
    // The needle touches the rim at the very moment something is chosen.
    needle.style.transform = `rotate(${a.toFixed(3)}rad) translateY(calc(var(--hub) * ${(-Math.min(1, d / DEAD)).toFixed(3)}))`;
    if (was === over && !el.hidden) return;
    spokes.forEach((s, i) => s.el.classList.toggle('over', i === over));
    el.classList.toggle('none', over === null);
    hub();
  }
  return {
    el,
    open(c, b, can = 0) { current = c; blocks = b; helps = can; x = y = 0; over = null; text(); aim(); el.hidden = false; },
    update(c, b) { if (el.hidden || (c === current && b.every((q, i) => q === blocks[i]))) return; current = c; blocks = b; text(); },
    move(dx, dy) { if (el.hidden) return; x += dx; y += dy; const d = Math.hypot(x, y); if (d > MAX) { x *= MAX / d; y *= MAX / d; } aim(); },
    close(cancel = false) {
      if (el.hidden) return null;
      el.hidden = true;
      if (over === null || cancel) return null;
      const b = blockOf(over);
      if (!b) return over;
      ctx.toast(REFUSAL[b]); // the caller only sees null, so the reason has to be given here
      return null;
    },
    relang: text,
  };
}
