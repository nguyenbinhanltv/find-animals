// What the Farmer owns besides the camera: two boxes on posts that take pictures by themselves, and
// field glasses for the watchtower. Nothing in here knows what is in any picture.
import type { HudState } from '../contracts.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, key, setText, wiggle } from './dom.ts';
import { PIN, TRAPCAM } from './icons.ts';
import { pictureOf } from './photo.ts';

export interface Gear {
  readonly box: HTMLElement; readonly glasses: HTMLElement; readonly offer: HTMLElement;
  update(s: HudState, p: HudState | null): void;
  trap(i: number, image: HTMLCanvasElement | null): void;
  clear(): void;
}
/** How long a picture hangs there, and how many at once. */
const HANG_MS = 6000, HANG_MAX = 2;

/** Everything black but two round holes that overlap. Cut once, shown often. */
const GLASSES = '<svg viewBox="-800 -450 1600 900" preserveAspectRatio="xMidYMid slice" focusable="false"><path fill-rule="evenodd" d="M-2400 -1500H2400V1500H-2400ZM0 -232A372 372 0 1 0 0 232A372 372 0 1 0 0 -232Z"/></svg>';

export function createGear(ctx: Ctx): Gear {
  const t = ctx.t;
  const title = h('b'), lamps = h('div', { class: 'lamps' }), line = h('div', { class: 'hooks' }), box = h('section', { class: 'traps', attrs: { hidden: true } }, h('div', { class: 'lampbox' }, title, lamps), line);
  const glasses = h('div', { class: 'glasses', html: GLASSES });
  const word = h('b'), offer = h('div', { class: 'offer', attrs: { role: 'status', hidden: true } }, key('R'), word);
  let n = -1, bent = 0;

  return {
    box, glasses, offer,
    update(s, p) {
      if (!p || s.askew.length !== n) {
        n = s.askew.length; box.hidden = !n || s.phase !== 'hunt'; setText(title, t('traps'));
        lamps.replaceChildren(...s.askew.map((_, i) => h('span', { class: 'unit' }, icon(TRAPCAM), h('b', { class: 'num', text: String(i + 1) }), h('i'))));
        bent = 0;
      }
      if (!p || s.phase !== p.phase) box.hidden = !n || s.phase !== 'hunt';
      for (let i = 0; i < n; i++) {
        if (s.askew[i] === ((bent >> i) & 1) > 0) continue;
        bent ^= 1 << i;
        const el = lamps.children[i] as HTMLElement;
        el.classList.toggle('off', s.askew[i]); el.title = s.askew[i] ? t('trapAskew') : '';
        if (p) wiggle(el, [{ transform: 'rotate(-14deg)' }, { transform: 'rotate(10deg)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
      }
      if (!p || s.hand !== p.hand) { offer.hidden = !s.hand; if (s.hand) setText(word, t(`hand.${s.hand}`)); }
    },
    trap(i, image) {
      const el = h('figure', { class: `peek ${image ? '' : 'sky'}` }, h('i', { class: 'peg', html: PIN }), h('div', { class: 'pic' }, image ? pictureOf(image) : h('div', { class: 'blank' })), h('figcaption', { text: t(image ? 'trap' : 'trapSky', { n: i + 1 }) }));
      line.append(el);
      const old = [...line.children].filter((c) => !c.classList.contains('out'));
      for (const c of old.slice(0, Math.max(0, old.length - HANG_MAX))) c.remove();
      setTimeout(() => el.classList.add('out'), HANG_MS); setTimeout(() => el.remove(), HANG_MS + 400);
    },
    clear: () => line.replaceChildren(),
  };
}
