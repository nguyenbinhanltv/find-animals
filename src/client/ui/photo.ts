// Instant prints: the small one that slides out of the corner, and the big one that ends you.
import type { Print } from '../contracts.ts';
import type { Ctx } from './ctx.ts';
import { h } from './dom.ts';
import { caption } from './i18n.ts';

/** A canvas lives in one place only. Later users of the same picture get a copy. */
export function pictureOf(image: HTMLCanvasElement): HTMLCanvasElement {
  if (!image.isConnected) { image.removeAttribute('style'); return image; }
  const c = h('canvas');
  c.width = image.width; c.height = image.height;
  if (image.width && image.height) c.getContext('2d')?.drawImage(image, 0, 0);
  return c;
}

export const captionOf = (ctx: Ctx, kind: 'wrong' | 'caught' | 'survivor', p: Pick<Print, 'sp' | 'caption' | 'name'>): string => caption(kind, p.sp, p.caption, ctx.settings.lang, p.name);

export function createPrints(ctx: Ctx): { els: HTMLElement[]; print(p: Print): void; exposed(p: Print): void; clear(): void } {
  const tray = h('div', { class: 'prints', attrs: { role: 'status', 'aria-live': 'polite' } });
  const stage = h('div', { class: 'exposed', attrs: { hidden: true, role: 'alert' } });
  let n = 0, timer = 0;

  return {
    els: [tray, stage],
    print(p) {
      // Older prints make room at once: one picture, one joke at a time.
      for (const old of tray.children) old.classList.add('out');
      const lean = (n++ % 2 ? -1 : 1) * (p.ok ? 2.2 : 7 + (n % 3) * 2);
      const el = h('figure', { class: `snap ${p.ok ? 'ok' : 'wrong'}` }, pictureOf(p.image),
        p.ok && h('b', { class: 'named', text: p.name }),
        h('figcaption', { text: captionOf(ctx, p.ok ? 'caught' : 'wrong', p) }),
        h('span', { class: 'stamp', text: ctx.t(p.ok ? 'busted' : 'wrongTag') }));
      el.style.setProperty('--lean', `${lean}deg`);
      tray.append(el);
      setTimeout(() => el.classList.add('out'), p.ok ? 5200 : 4600);
      setTimeout(() => el.remove(), p.ok ? 5700 : 5100);
    },
    exposed(p) {
      clearTimeout(timer);
      stage.replaceChildren(h('figure', { class: 'snap big' }, pictureOf(p.image), h('figcaption', { text: captionOf(ctx, 'caught', p) })), h('strong', { class: 'stamp huge', text: ctx.t('busted') }), h('p', { class: 'slip', text: ctx.t('bustedSub') }));
      stage.classList.remove('out');
      stage.hidden = false;
      timer = window.setTimeout(() => { stage.classList.add('out'); timer = window.setTimeout(() => { stage.hidden = true; stage.replaceChildren(); }, 380); }, 3600);
    },
    clear() { clearTimeout(timer); stage.hidden = true; stage.replaceChildren(); tray.replaceChildren(); },
  };
}
