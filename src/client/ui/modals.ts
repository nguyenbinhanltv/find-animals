// Settings and help as native dialogs (focus trap, Esc and inert background for free), and the
// "click to play" curtain.
import type { Quality, Settings } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, setText, type Child } from './dom.ts';
import { CHORE_KINDS } from '../../shared/chores.ts';
import { HAPS, WET } from '../../shared/happenings.ts';
import { SEASONS } from '../../shared/season.ts';
import { ALL_SPECIES } from '../../shared/species.ts';
import { whoCan } from './errands.ts';
import { BIKE, CALL, callOf, CARD, CHORE, CROSS, GATE, GHOST, GRAIN, GROUP, HAP, HAT, HORN, LIST, MIC, MORPH, mouse, RAIN, SEASON, SPECIES_HEAD, TAIL, TRAPCAM, VERBS, WHEEL } from './icons.ts';
import type { Key } from './i18n.ts';

const PAGES = ['rules', 'events', 'chores', 'herd', 'seasons'] as const;

export interface Modals extends View { settings(): void; help(): void; paused(on: boolean): void; readonly open: boolean; readonly curtain: HTMLElement }

export function createModals(ctx: Ctx): Modals {
  const t = ctx.t, box = h('dialog', { class: 'modal' });
  let what: 'settings' | 'help' | null = null, page: (typeof PAGES)[number] = 'rules';

  const closer = (): HTMLElement => h('button', { class: 'x', attrs: { type: 'button', 'aria-label': t('close') }, on: { click: () => box.close() } }, icon(CROSS));
  box.addEventListener('close', () => { what = null; });
  // A click on the dimmed yard closes the sheet, as everybody expects.
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  box.addEventListener('keydown', (e) => e.stopPropagation());

  function slider(k: 'master' | 'sfx' | 'ambience' | 'music' | 'voice' | 'sensitivity', min: number, max: number, step: number): HTMLElement {
    const show = (v: number): string => (k === 'sensitivity' ? `${v.toFixed(1)}×` : `${Math.round(v * 100)}`);
    const out = h('output', { text: show(ctx.settings[k]) }), id = `ld-${k}`;
    const input = h('input', { attrs: { id, type: 'range', min, max, step }, on: { input: () => { const v = Number(input.value); setText(out, show(v)); fill(); ctx.change({ [k]: v }); } } });
    const fill = (): void => input.style.setProperty('--v', String((Number(input.value) - min) / (max - min)));
    input.value = String(ctx.settings[k]);
    fill();
    return h('div', { class: 'opt' }, h('label', { text: t(`set.${k}`), attrs: { for: id } }), input, out);
  }
  function toggle(k: 'invertY' | 'reducedShake' | 'reducedFlash' | 'cues' | 'netInfo'): HTMLElement {
    const id = `ld-${k}`, input = h('input', { attrs: { id, type: 'checkbox', role: 'switch' }, on: { change: () => ctx.change({ [k]: input.checked }) } });
    input.checked = ctx.settings[k];
    return h('div', { class: 'opt' }, h('label', { text: t(`set.${k}`), attrs: { for: id } }), input);
  }
  function choice<V extends string>(label: string, name: string, now: V, options: [V, string][], pick: (v: V) => void): HTMLElement {
    return h('div', { class: 'opt', attrs: { role: 'radiogroup', 'aria-label': label } }, h('span', { text: label }), h('div', { class: 'seg' }, ...options.map(([v, text]) => {
      const input = h('input', { attrs: { type: 'radio', name, value: v, id: `ld-${name}-${v}` }, on: { change: () => pick(v) } });
      input.checked = v === now;
      return h('label', {}, input, h('span', { text }));
    })));
  }

  function drawSettings(): void {
    const s: Settings = ctx.settings, group = (k: Key, ...kids: Child[]): HTMLElement => h('fieldset', {}, h('legend', { text: t(k) }), ...kids);
    box.replaceChildren(h('div', { class: 'sheet set' }, h('header', {}, icon(WHEEL), h('h2', { text: t('settings'), attrs: { id: 'ld-dlg', tabindex: -1, autofocus: true } }), closer()),
      h('div', { class: 'cols' },
        h('div', {}, group('set.sound', slider('master', 0, 1, 0.05), slider('sfx', 0, 1, 0.05), slider('ambience', 0, 1, 0.05), slider('music', 0, 1, 0.05), slider('voice', 0, 1, 0.05)), group('set.play', slider('sensitivity', 0.2, 3, 0.1), toggle('invertY'))),
        h('div', {}, group('set.comfort', toggle('reducedShake'), toggle('reducedFlash'), toggle('cues')),
          group('set.look', choice<Quality | 'auto'>(t('set.quality'), 'quality', s.quality, [['auto', t('q.auto')], ['low', t('q.low')], ['medium', t('q.medium')], ['high', t('q.high')]], (quality) => ctx.change({ quality })), toggle('netInfo'),
            choice(t('lang'), 'lang', s.lang, [['vi', 'Tiếng Việt'], ['en', 'English']], (lang) => ctx.change({ lang }))))),
      h('button', { class: 'plank teal', attrs: { type: 'button' }, on: { click: () => box.close() } }, h('span', { class: 'paint', text: t('done') }))));
  }

  function drawHelp(): void {
    const line = (keys: Child[], svg: string | null, text: string): HTMLElement => h('li', {}, h('span', { class: 'keys' }, ...keys), svg ? icon(svg) : null, h('span', { text }));
    const walk = (): HTMLElement => line([...['W', 'A', 'S', 'D'].map(key), h('span', { text: t('help.move') }), key('Shift')], null, t('help.run'));
    const held = ctx.card, hold = (k: string): Child[] => [h('span', { text: t('help.hold') }), key(k)];
    const tabs = h('div', { class: 'seg tabs', attrs: { role: 'radiogroup', 'aria-label': t('help') } }, ...PAGES.map((p) => {
      const input = h('input', { attrs: { type: 'radio', name: 'ld-page', value: p, id: `ld-page-${p}` }, on: { change: () => { page = p; drawHelp(); document.getElementById(`ld-page-${p}`)?.focus(); } } });
      input.checked = p === page;
      return h('label', {}, input, h('span', { text: t(`help.${p}`) }));
    }));
    const rules = (): Child[] => [
      held ? h('div', { class: 'perk' }, icon(CARD[held]), h('p', {}, h('b', { text: t(`card.${held}` as Key) }), ' ', t(`cardx.${held}` as Key)), key('F')) : null,
      h('div', { class: 'cols' },
        h('section', { class: 'side h' }, h('h3', {}, icon(TAIL), t('hider')), h('p', { class: 'creed', text: t('help.h') }),
          h('ul', {}, walk(), line(hold('E'), LIST, t('help.use')), line([key('A'), key('D')], null, t('help.pull')), line([key('1'), key('2')], VERBS[0][0], t('help.acts')), line([key('3')], CALL, t('help.call')), line(hold('Q'), MORPH, t('help.morph')), line([key('F')], CARD.echo, t('help.card')), line(hold('V'), MIC, t('help.talk'))),
          h('p', { text: t('help.h2') }), h('p', { text: t('help.h1') }), h('p', { class: 'extra' }, icon(GHOST), t('help.h3'))),
        h('section', { class: 'side f' }, h('h3', {}, icon(HAT), t('farmer')), h('p', { class: 'creed', text: t('help.f') }),
          h('ul', {}, walk(), line([icon(mouse('r'), 'ms')], null, t('help.aim')), line([icon(mouse('l'), 'ms')], null, t('help.shoot')), line([key('R')], BIKE, t('help.hand')), line([key('E')], GRAIN, t('help.grain')), line([key('G')], GROUP, t('help.group')), line([key('F')], CARD.quickfix, t('help.card')), line(hold('V'), HORN, t('help.horn')), line(hold('Tab'), null, t('help.net'))),
          h('p', { text: t('help.f2') }), h('p', { text: t('help.f1') }), h('p', { class: 'extra' }, icon(TRAPCAM), t('help.f3'))))];
    const events = (): Child[] => [h('p', { class: 'creed', text: t('help.events1') }), h('ul', { class: 'almanac day' }, ...([...HAPS, 'snow'] as const).map((k) => h('li', {}, icon(HAP[k]), h('div', {}, h('b', { text: t(`hap.${k}`) }), h('span', { text: t(`hap.${k}.x`) })))))];
    const chores = (): Child[] => [h('p', { class: 'creed', text: t('help.chores1') }), h('ul', { class: 'almanac' }, ...CHORE_KINDS.map((k) => h('li', {}, icon(CHORE[k]), h('div', {}, h('div', { class: 'row' }, h('b', { text: t(`job.${k}`) }), whoCan(ctx, k)), h('span', { text: t(`jobx.${k}`) })))))];
    const herd = (): Child[] => [h('p', { class: 'creed', text: t('help.herd1') }), h('ul', { class: 'almanac' }, ...ALL_SPECIES.map((sp) => h('li', {}, icon(SPECIES_HEAD[sp]), h('div', {}, h('b', { text: t(`sp.${sp}`) }), h('span', { text: t(`blurb.${sp}`) }),
      h('div', { class: 'tricks' }, ...[...VERBS[sp], callOf(sp)].map((svg, i) => h('span', {}, icon(svg), t(`verb.${sp}.${i + 1}` as Key))))))))];
    const heads = (list: readonly number[]): Child[] => list.map((sp) => h('span', { class: 'head', attrs: { role: 'img', 'aria-label': t(`sp.${sp}` as Key) } }, icon(SPECIES_HEAD[sp])));
    const seasons = (): Child[] => [h('p', { class: 'creed', text: t('help.seasons1') }), h('ul', { class: 'almanac year' }, ...SEASONS.map((s) => h('li', {}, icon(SEASON[s]), h('div', {}, h('b', { text: t(`season.${s}`) }), h('span', { text: t(`seasonx.${s}`) }))))),
      h('div', { class: 'wets' }, icon(RAIN), h('span', {}, h('b', { text: t('seasonx.run') }), ...heads(ALL_SPECIES.filter((sp) => !(WET & (1 << sp))))), h('span', {}, h('b', { text: t('seasonx.stay') }), ...heads(ALL_SPECIES.filter((sp) => WET & (1 << sp)))))];
    box.replaceChildren(h('div', { class: 'sheet rules' }, h('header', {}, h('b', { class: 'q', text: '?' }), h('h2', { text: t('help'), attrs: { id: 'ld-dlg', tabindex: -1, autofocus: true } }), tabs, closer()),
      ...(page === 'rules' ? rules() : page === 'events' ? events() : page === 'chores' ? chores() : page === 'herd' ? herd() : seasons()),
      h('button', { class: 'plank teal', attrs: { type: 'button' }, on: { click: () => box.close() } }, h('span', { class: 'paint', text: t('done') }))));
  }

  // --- curtain ---
  const big = h('strong'), sub = h('span'), play = h('button', { class: 'veil', attrs: { type: 'button' }, on: { click: () => ctx.actions.resume() } }, h('span', { class: 'plank red' }, big), sub);
  const mk = (svg: string | null, fn: () => void): { b: HTMLButtonElement; s: HTMLElement } => { const s = h('span'); return { s, b: h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: fn } }, svg ? icon(svg) : h('b', { class: 'q', text: '?' }), s) }; };
  const a = mk(WHEEL, () => ctx.openSettings()), b = mk(null, () => ctx.openHelp()), c = mk(GATE, () => ctx.actions.leave());
  const curtain = h('div', { class: 'paused', attrs: { hidden: true } }, play, h('nav', { class: 'corner' }, c.b, b.b, a.b));
  const curtainText = (): void => { setText(big, t('paused')); setText(sub, t('pausedSub')); setText(a.s, t('settings')); setText(b.s, t('help')); setText(c.s, t('leave')); };
  curtainText();

  const show = (w: 'settings' | 'help'): void => {
    what = w;
    if (w === 'settings') drawSettings(); else drawHelp();
    box.setAttribute('aria-labelledby', 'ld-dlg');
    if (!box.open) { document.exitPointerLock?.(); box.showModal(); }
  };
  return {
    el: box, curtain,
    settings: () => show('settings'), help: () => show('help'),
    paused(on) { if (curtain.hidden === !on) return; curtain.hidden = !on; if (on) play.focus({ preventScroll: true }); },
    get open() { return box.open; },
    relang() {
      curtainText();
      if (!what) return;
      const id = document.activeElement?.id;
      show(what);
      if (id) document.getElementById(id)?.focus();
    },
  };
}
