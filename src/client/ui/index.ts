import '@fontsource/grandstander/latin-700.css';
import '@fontsource/grandstander/vietnamese-700.css';
import '@fontsource/grandstander/latin-800.css';
import '@fontsource/grandstander/vietnamese-800.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/patrick-hand/vietnamese-400.css';
import './ui.css';
import type { Settings, UiActions, UiApi } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import type { CardId } from '../../shared/protocol.ts';
import { h, setSteady } from './dom.ts';
import { createHud } from './hud.ts';
import { setLang, t, type Key, type Vars } from './i18n.ts';
import { createMenu } from './menu.ts';
import { createModals } from './modals.ts';
import { createNet } from './net.ts';
import { createNotes } from './notes.ts';
import { installPaper } from './paper.ts';
import { createPrints } from './photo.ts';
import { createBrief, createDarkroom, createLoading, createPicker, createWaiting } from './prep.ts';
import { createResults } from './results.ts';
import { createTalk } from './talk.ts';
import { loadSettings, saveSettings } from './settings.ts';
import { createWheel } from './wheel.ts';

export function createUi(root: HTMLElement, actions: UiActions): UiApi {
  const ui = h('div', { class: 'ld' });
  let settings: Settings = loadSettings(), card: CardId | null = null;
  const comfort = (): void => { ui.classList.toggle('soft', settings.reducedFlash); ui.classList.toggle('steady', settings.reducedShake); setSteady(settings.reducedShake); };
  installPaper(ui);
  setLang(settings.lang);

  const ctx: Ctx = {
    actions,
    get settings() { return settings; },
    get card() { return card; },
    t: (key: Key, vars?: Vars) => t(key, settings.lang, vars),
    toast: (key, name) => notes.toast(key, name),
    change(patch) {
      const lang = settings.lang;
      settings = { ...settings, ...patch };
      saveSettings(settings);
      comfort();
      if (settings.lang !== lang) { setLang(settings.lang); for (const v of views) v.relang(); }
      actions.settings(settings);
    },
    openSettings: () => modals.settings(),
    openHelp: () => modals.help(),
  };

  const notes = createNotes(ctx), menu = createMenu(ctx), hud = createHud(ctx), wheel = createWheel(ctx), prints = createPrints(ctx), results = createResults(ctx), modals = createModals(ctx), net = createNet(ctx), talk = createTalk(ctx);
  const loading = createLoading(ctx), waiting = createWaiting(ctx), picker = createPicker(ctx), brief = createBrief(ctx), dark = createDarkroom(ctx);
  const views: View[] = [menu, hud, wheel, results, modals, loading, waiting, picker, brief, dark, net, talk, { el: ui, relang: notes.relang }];
  const blink = h('div', { class: 'blink', attrs: { 'aria-hidden': 'true' } });

  ui.append(hud.el, ...notes.els, modals.curtain, menu.el, waiting.el, brief.el, picker.el, wheel.el, ...prints.els, results.el, dark.el, talk.el, talk.line, net.el, blink, loading.el, modals.el);
  comfort();
  root.append(ui);
  // A button that the mouse has pressed does not keep the keyboard: the arrow keys walk.
  let mouse = false; addEventListener('pointerdown', () => { mouse = true; }, true); addEventListener('keydown', () => { mouse = false; }, true);
  ui.addEventListener('click', (e) => { if (mouse && e.target instanceof HTMLInputElement && e.target.type === 'radio') e.target.blur(); if (e.target instanceof Element && e.target.closest('button:not(:disabled), input[type=checkbox], input[type=radio]')) actions.click(); });
  // Clicking into the yard must give the keyboard back to the animal, even if the game cancels the default action.
  addEventListener('pointerdown', (e) => { const a = document.activeElement; if (a instanceof HTMLInputElement && ui.contains(a) && !(e.target instanceof Element && e.target.closest('.ld input, .ld label'))) a.blur(); }, true);
  // The darkroom hides the curtain, so a click in there has to re-lock the pointer itself.
  dark.el.addEventListener('click', () => { if (!modals.curtain.hidden) actions.resume(); });

  /** The sign-post and the running round exclude each other; whoever speaks last wins. */
  const mode = (m: 'menu' | 'round' | 'results'): void => {
    if (m !== 'menu') menu.hide();
    if (m !== 'results' && results.open) results.set(null);
    ui.dataset.mode = m;
  };

  return {
    get settings() { return settings; },
    get lang() { return settings.lang; },
    title(o) { mode('menu'); hud.update(null); prints.clear(); menu.title(o); },
    lobby(o) { mode('menu'); menu.lobby(o); },
    pings: (ms) => menu.pings(ms),
    voice: (v) => talk.set(v), voicePeople: (l, id) => talk.people(l, id),
    net: (n) => net.set(n), netOpen: (on) => net.open(on), hold: (o) => notes.hold(o),
    loading: (p) => loading.set(p),
    waiting: (s) => waiting.set(s),
    picker(s, helps) { if (s !== null) mode('round'); ui.toggleAttribute('data-picking', s !== null); picker.set(s, helps); },
    darkroom(o) { if (o) mode('round'); dark.set(o); },
    brief(o) { if (o) mode('round'); brief.set(o); },
    speaker: (k, sp) => hud.happen.speaker(k, sp), upshot: (k, n, of, mine) => hud.happen.upshot(k, n, of, mine),
    group: (of, n, image) => hud.group(of, n, image), strip: (s) => results.strip(s),
    hud(s) { card = s && !s.cardUsed ? s.card : null; if (s && (s.phase === 'hunt' || s.phase === 'prep') && ui.dataset.mode !== 'round') mode('round'); hud.update(s); },
    wheelOpen(c, b, helps) { ui.toggleAttribute('data-wheel', true); wheel.open(c, b, helps); }, wheelMove: (x, y) => wheel.move(x, y),
    wheelBlocks: (c, b) => wheel.update(c, b),
    wheelClose(cancel) { ui.toggleAttribute('data-wheel', false); return wheel.close(cancel); },
    print: (p) => prints.print(p), exposed: (p) => prints.exposed(p),
    trap: (i, image) => hud.trap(i, image), chore: (k, done) => hud.chore(k, done),
    flash() {
      const soft = settings.reducedFlash;
      blink.classList.toggle('soft', soft);
      blink.animate([{ opacity: soft ? 0.7 : 1 }, { opacity: soft ? 0.5 : 0.85, offset: 0.18 }, { opacity: 0 }], { duration: soft ? 700 : 430, easing: 'ease-out' });
    },
    toast: (k, n) => notes.toast(k, n), offline: (on) => notes.offline(on), cue: (k, a, n) => notes.cue(k, a, n), reaction: (f, i) => notes.reaction(f, i),
    results(r) { if (r) { mode('results'); hud.update(null); prints.clear(); } results.set(r); },
    resultsReady: (o) => results.ready(o),
    paused: (on) => modals.paused(on),
    get busy() { const a = document.activeElement; return modals.open || (a instanceof HTMLElement && ui.contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')); },
  };
}
