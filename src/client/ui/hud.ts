// In-round display. update() runs every frame: it compares with the previous state and only
// touches the DOM for fields that changed.
//
// Secrecy: the farmer and spectator branches never read species, acting, hunger, food or
// morphCd, and the focus brackets are a pure function of `focus`. Nothing here may depend on
// which animal is in the frame.
import type { HudState } from '../contracts.ts';
import { HUNGER_GROWL, HUNGER_WARN, TICK_RATE } from '../../shared/constants.ts';
import { SPEC } from '../../shared/species.ts';
import type { Ctx, View } from './ctx.ts';
import { h, icon, key, mmss, setText, wiggle } from './dom.ts';
import { CALL, CAMERA, GATE, WHEEL, CAMERA_JAM, CARD, GRAIN, HUNGER, MORPH, mouse, REACTIONS, TAIL, VERBS } from './icons.ts';
import type { Key } from './i18n.ts';

export interface Hud extends View { update(s: HudState | null): void }

interface Tool { el: HTMLElement; ic: HTMLElement; label: HTMLElement; sweep: HTMLElement }
function tool(cap: string, cls = ''): Tool {
  const ic = icon(''), label = h('b'), sweep = h('i', { class: 'sweep' });
  return { el: h('div', { class: `tool ${cls}`.trim() }, key(cap), h('div', { class: 'face' }, ic, sweep), label), ic, label, sweep };
}
const JAM_FRAMES = 8;
/** How long the hunt keeps reminding you what your card does. */
const CARD_NOTE_MS = 15_000;
const pct = (v: number, steps: number): number => Math.round(Math.min(1, Math.max(0, v)) * steps) / steps;

export function createHud(ctx: Ctx): Hud {
  // --- top: clock and head count ---
  const clock = h('b', { class: 'num' }), clockTag = h('div', { class: 'hang clock' }, h('i', { class: 'string' }), clock);
  const count = h('b', { class: 'num' }), countWord = h('span'), pips = h('div', { class: 'pips' });
  const countTag = h('div', { class: 'hang count' }, h('i', { class: 'string' }), h('div', { class: 'row' }, count, countWord), pips);
  // Frames for mistakes. Everybody sees them run out, which is the point.
  const reelWord = h('span'), reel = h('div', { class: 'film reel' }), reelTag = h('div', { class: 'hang reeltag' }, h('i', { class: 'string' }), h('div', { class: 'row' }, reelWord), reel);
  const top = h('div', { class: 'top' }, countTag, clockTag, reelTag);

  // --- hider ---
  const verbs = [tool('1'), tool('2'), tool('3')], morph = tool('Q', 'morph'), hCard = tool('F', 'card');
  const note = h('span', { class: 'foodnote' }), hStamp = h('span', { class: 'stamp small' });
  hCard.el.append(hStamp);
  const belly = h('div', { class: 'belly', attrs: { role: 'status', hidden: true } });
  const hider = h('div', { class: 'tools hider' }, belly, ...verbs.map((v) => v.el), morph.el, hCard.el);

  // --- farmer ---
  const camIcon = icon(CAMERA), camState = h('b'), aimWord = h('span'), shootWord = h('span');
  const cam = h('div', { class: 'tool camera' }, h('div', { class: 'face' }, camIcon), h('div', { class: 'keys' }, camState, h('div', { class: 'row' }, icon(mouse('r')), aimWord, icon(mouse('l')), shootWord)));
  const grain = tool('E'), fCard = tool('F', 'card'), fStamp = h('span', { class: 'stamp small' });
  fCard.el.append(fStamp);
  const farmer = h('div', { class: 'tools farmer' }, cam, grain.el, fCard.el);
  const lens = h('div', { class: 'lens', attrs: { 'aria-hidden': 'true' } }, h('div', { class: 'finder' }, h('i'), h('i'), h('i'), h('i')), h('div', { class: 'reticle' }, h('i', { class: 'dot' }), h('i', { class: 'br a' }), h('i', { class: 'br b' }), h('i', { class: 'br c' }), h('i', { class: 'br d' })));
  const jamTitle = h('strong'), jamLine = h('span'), film = h('div', { class: 'film' }, ...Array.from({ length: JAM_FRAMES }, () => h('i')));
  const jam = h('div', { class: 'jam', attrs: { role: 'status', hidden: true } }, icon(CAMERA_JAM), h('div', {}, jamTitle, jamLine, film));

  // --- spectator ---
  const lensName = h('b'), lensSub = h('span');
  const through = h('div', { class: 'through' }, icon(CAMERA), h('div', {}, lensName, lensSub));
  const reactWords: HTMLElement[] = [];
  const spect = h('div', { class: 'tools spect', attrs: { role: 'group' } }, ...REACTIONS.map((svg, i) => {
    const word = h('span');
    reactWords.push(word);
    return h('button', { class: 'tool react', attrs: { type: 'button' }, on: { click: (e) => { ctx.actions.react(i); e.currentTarget instanceof HTMLElement && e.currentTarget.blur(); } } }, key(String(i + 1)), h('div', { class: 'face' }, icon(svg)), word);
  }));

  // The audience has a free mouse and no curtain, so the way out has to be on screen.
  const exits = [[GATE, 'leave', () => ctx.actions.leave()], [null, 'help', () => ctx.openHelp()], [WHEEL, 'settings', () => ctx.openSettings()]] as const;
  const exitWords = exits.map(() => h('span'));
  const aside = h('nav', { class: 'corner aside' }, ...exits.map(([svg, , fn], i) => h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: fn } }, svg ? icon(svg) : h('b', { class: 'q', text: '?', attrs: { 'aria-hidden': 'true' } }), exitWords[i])));

  // --- what the card does, for the first moments of the hunt ---
  const cardName = h('b'), cardText = h('p'), cardNote = h('div', { class: 'slip cardnote', attrs: { role: 'status', hidden: true } }, cardName, cardText);
  let noteFor = '', noteUntil = 0;
  function drawNote(s: HudState): void {
    const id = s.phase === 'hunt' && s.card && !s.cardUsed ? s.card : '';
    if (id !== noteFor) { noteFor = id; noteUntil = performance.now() + CARD_NOTE_MS; if (id) (s.role === 'farmer' ? fCard : hCard).el.append(cardNote); }
    if (id) { setText(cardName, ctx.t(`card.${id}` as Key)); setText(cardText, ctx.t(`cardx.${id}` as Key)); }
    const off = !id || performance.now() > noteUntil;
    if (cardNote.hidden !== off) cardNote.hidden = off;
  }

  const el = h('div', { class: 'hud', attrs: { hidden: true } }, lens, top, through, jam, hider, farmer, spect, aside);

  // Keys 1-6 heckle, but only while the audience seats are actually on screen.
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || el.hidden || p?.role !== 'spectator' || e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return;
    const i = Number(e.code.replace('Digit', '').replace('Numpad', '')) - 1;
    if (Number.isInteger(i) && i >= 0 && i < REACTIONS.length) { ctx.actions.react(i); wiggle(reactWords[i].parentElement, [{ transform: 'translateY(-.4rem)' }, { transform: 'none' }], { duration: 180 }); }
  });

  /** Previous state; null forces a full rewrite. */
  let p: HudState | null = null;

  function setCard(tl: Tool, stamp: HTMLElement, s: HudState): void {
    tl.el.hidden = !s.card;
    if (!s.card) return;
    tl.ic.innerHTML = CARD[s.card];
    setText(tl.label, ctx.t(`card.${s.card}` as Key));
    tl.el.classList.toggle('spent', s.cardUsed);
    setText(stamp, s.cardUsed ? ctx.t('spent') : '');
  }

  function drawHider(s: HudState): void {
    const t = ctx.t, eat = SPEC[s.species].eat;
    if (!p || s.species !== p.species) verbs.forEach((v, i) => {
      v.ic.innerHTML = i === 2 ? CALL : VERBS[s.species][i];
      setText(v.label, t(`verb.${s.species}.${i + 1}` as Key));
      v.el.classList.toggle('eat', i + 1 === eat);
    });
    if (!p || s.species !== p.species || s.food !== p.food) {
      verbs.forEach((v, i) => { v.el.classList.toggle('lit', i + 1 === eat && s.food === 1); v.el.classList.toggle('stale', i + 1 === eat && s.food === 2); });
      setText(note, s.food === 1 ? t('foodHere') : t('foodSame'));
      note.classList.toggle('old', s.food === 2);
      if (s.food) verbs[eat - 1].el.append(note); else note.remove();
    }
    if (!p || s.acting !== p.acting) verbs.forEach((v, i) => v.el.classList.toggle('doing', s.acting === i + 1));
    if (!p) { morph.ic.innerHTML = MORPH; setText(morph.label, t('morph')); }
    const cd = pct(s.morphCd, 120);
    if (!p || cd !== pct(p.morphCd, 120)) { morph.sweep.style.setProperty('--cd', String(cd)); morph.el.classList.toggle('cool', cd > 0); }
    if (!p || s.card !== p.card || s.cardUsed !== p.cardUsed) setCard(hCard, hStamp, s);
    if (!p || s.hunger !== p.hunger) {
      belly.hidden = s.hunger === 0;
      belly.classList.toggle('loud', s.hunger === 2);
      belly.style.setProperty('--warn', `${(HUNGER_GROWL - HUNGER_WARN) / TICK_RATE}s`);
      belly.replaceChildren(...(s.hunger ? [icon(HUNGER), h('div', {}, h('b', { text: t(s.hunger === 1 ? 'hunger1' : 'hunger2') }), h('span', { text: t(s.hunger === 1 ? 'hunger1x' : 'hunger2x') })), h('i', { class: 'fuse' })] : []));
    }
  }

  function drawFarmer(s: HudState): void {
    const t = ctx.t, jammed = s.jam > 0, was = p ? p.jam > 0 : false;
    if (!p) { grain.ic.innerHTML = GRAIN; setText(grain.label, t('grain')); setText(aimWord, t('aim')); setText(shootWord, t('shoot')); setText(jamTitle, t('jam')); }
    if (!p || s.ready !== p.ready || jammed !== was) {
      setText(camState, t(jammed ? 'cam.jam' : s.ready ? 'cam.ready' : 'cam.wind'));
      cam.classList.toggle('jammed', jammed);
      cam.classList.toggle('wind', !jammed && !s.ready);
    }
    if (!p || jammed !== was) { jam.hidden = !jammed; el.parentElement?.toggleAttribute('data-jam', jammed); lens.classList.toggle('dead', jammed); }
    const frames = Math.ceil(s.jam * JAM_FRAMES);
    if (!p || frames !== Math.ceil(p.jam * JAM_FRAMES)) {
      [...film.children].forEach((c, i) => c.classList.toggle('gone', i >= frames));
      if (jammed) setText(jamLine, t(s.jam > 0.62 ? 'jam.0' : s.jam > 0.25 ? 'jam.1' : 'jam.2'));
    }
    const cd = pct(s.grain, 120);
    if (!p || cd !== pct(p.grain, 120)) { grain.sweep.style.setProperty('--cd', String(cd)); grain.el.classList.toggle('cool', cd > 0); }
    if (!p || s.card !== p.card || s.cardUsed !== p.cardUsed) setCard(fCard, fStamp, s);
    if (!p || s.aim !== p.aim) { lens.classList.toggle('aim', s.aim); el.classList.toggle('aiming', s.aim); }
    const f = pct(s.focus, 60);
    if (!p || f !== pct(p.focus, 60)) { lens.style.setProperty('--f', String(f)); lens.classList.toggle('seek', f > 0); lens.classList.toggle('lock', f >= 1); }
  }

  function drawTop(s: HudState): void {
    const t = ctx.t, round = s.phase === 'hunt' || s.phase === 'prep';
    if (!p || s.seconds !== p.seconds || s.phase !== p.phase) {
      clockTag.hidden = s.seconds === null;
      if (s.seconds !== null) setText(clock, mmss(s.seconds));
      clockTag.classList.toggle('late', s.phase === 'hunt' && s.seconds !== null && s.seconds <= 15);
    }
    if (!p || s.film !== p.film || s.filmMax !== p.filmMax || s.phase !== p.phase) {
      reelTag.hidden = s.phase !== 'hunt' || s.filmMax === 0;
      setText(reelWord, t(s.film === 1 ? 'film1' : 'film', { n: s.film }));
      if (reel.childElementCount !== s.filmMax) reel.replaceChildren(...Array.from({ length: s.filmMax }, () => h('i')));
      [...reel.children].forEach((c, i) => c.classList.toggle('gone', i >= s.film));
      reelTag.classList.toggle('late', s.film <= 1);
      if (p && s.film < p.film) wiggle(reelTag, [{ transform: 'rotate(-5deg) scale(1.14)' }, { transform: 'rotate(3deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    }
    if (!p || s.left !== p.left || s.hiders !== p.hiders || s.need !== p.need || s.phase !== p.phase) {
      countTag.hidden = !round || s.hiders === 0;
      setText(count, String(s.need));
      setText(countWord, t(s.need === 1 ? 'need1' : 'need'));
      if (pips.childElementCount !== s.hiders) pips.replaceChildren(...Array.from({ length: s.hiders }, () => icon(TAIL)));
      [...pips.children].forEach((c, i) => c.classList.toggle('got', i >= s.left));
      if (p && s.left < p.left) wiggle(countTag, [{ transform: 'rotate(5deg) scale(1.12)' }, { transform: 'rotate(-3deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    }
  }

  function update(s: HudState | null): void {
    const on = !!s && s.phase !== 'results' && s.phase !== 'loading';
    if (!on) { if (!el.hidden) { el.hidden = true; el.parentElement?.removeAttribute('data-jam'); p = null; noteFor = ''; } return; }
    if (!p || s.role !== p.role) {
      p = null;
      el.hidden = false;
      el.dataset.role = s.role;
      el.classList.remove('aiming');
      hider.hidden = s.role !== 'hider'; farmer.hidden = lens.hidden = s.role !== 'farmer';
      spect.hidden = through.hidden = aside.hidden = s.role !== 'spectator';
      if (s.role !== 'farmer') { jam.hidden = true; el.parentElement?.removeAttribute('data-jam'); }
    }
    drawTop(s); drawNote(s);
    if (s.role === 'hider') drawHider(s);
    else if (s.role === 'farmer') drawFarmer(s);
    else if (s.role === 'spectator') {
      if (!p) exits.forEach(([, k], i) => setText(exitWords[i], ctx.t(k)));
      if (!p) { reactWords.forEach((w, i) => setText(w, ctx.t(`react.${i}` as Key))); spect.setAttribute('aria-label', ctx.t('reactions')); setText(lensSub, ctx.t('lensSub')); }
      if (!p || s.farmerName !== p.farmerName) setText(lensName, ctx.t('lens', { n: s.farmerName }));
    }
    // The caller may reuse one object every frame, so keep a copy.
    p = Object.assign(p ?? {} as HudState, s);
  }

  return { el, update, relang: () => { const s = p; p = null; if (s) update({ ...s }); } };
}
