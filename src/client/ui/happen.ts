// What the day brings: one strip of paper under the chore bar with what the loudspeaker says and, in bold,
// what to do about it now. And the two tickets for whoever may decide what comes next.
//
// Secrecy: for the Farmer all of this is a function of the event alone. What came of it is a number, never a name.
import { DRY, type HapKind } from '../../shared/happenings.ts';
import { CAT, CHICKEN, DOG, DUCK, GOOSE, RABBIT, type Species } from '../../shared/species.ts';
import type { HapLine, HudState } from '../contracts.ts';
import { spWords } from './captions.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, key, setText, wiggle } from './dom.ts';
import type { Key } from './i18n.ts';
import { ARROW, HAP, RAIN, THUNDER } from './icons.ts';
import { rainWord } from './season.ts';

export interface Happen {
  readonly strip: HTMLElement; readonly tickets: HTMLElement;
  /** `p`: what was on screen before, null = write everything anew. */
  update(s: HudState, p: HudState | null): void;
  speaker(k: HapKind, sp: Species): void;
  upshot(k: HapKind, n: number, of: number, mine: boolean): void;
  clear(): void;
}

const LINES = 3, SAY_MS = 9000, UPSHOT_MS = 5000, BEATS = 4, FUSE = 60;
/** Degrees. Arrows that tremble with every step are harder to read than arrows that are a little off. */
const TURN = 4;
const SMALL: readonly Species[] = [CHICKEN, DUCK, RABBIT, CAT];
const turned = (rad: number): number => Math.round((rad * 180) / Math.PI / TURN) * TURN;

/** What it means for the one who reads it. */
function advice(s: HudState, l: HapLine): Key {
  const { k, mine } = l, sp = s.species;
  if (s.role === 'farmer') return `hap.${k}.f`;
  if (s.role !== 'hider') return 'hap.ghost';
  if (k === 'heap') return sp === CAT ? 'hap.heap.cat' : 'hap.heap.do';
  if (k === 'fox') return sp === GOOSE ? 'hap.fox.goose' : sp === DOG ? 'hap.fox.dog' : SMALL.includes(sp) ? 'hap.fox.small' : 'hap.fox.do';
  if (k === 'sprinkler') return !mine ? 'hap.sprinkler.no' : DRY & (1 << sp) ? 'hap.sprinkler.dry' : 'hap.sprinkler.do';
  if (k === 'roll' || k === 'ufo') return mine ? `hap.${k}.do` : `hap.${k}.no`;
  return `hap.${k}.do`;
}

export function createHappen(ctx: Ctx): Happen {
  const t = ctx.t;
  const art = icon(''), say = h('p', { class: 'say' }), now = h('b', { class: 'now' }), secs = h('b', { class: 'num tminus', attrs: { 'aria-hidden': 'true' } });
  const needle = icon(ARROW, 'arrow'), far = h('b', { class: 'num', attrs: { 'aria-hidden': 'true' } }), way = h('div', { class: 'heading', attrs: { hidden: true } }, needle, far);
  const vane = icon(ARROW, 'arrow'), wind = h('div', { class: 'vane', attrs: { hidden: true } }, icon(HAP.gust, 'mill'), vane);
  const beats = h('div', { class: 'beats', attrs: { hidden: true } }, ...Array.from({ length: BEATS }, () => h('i')));
  const paper = h('div', { class: 'happen', attrs: { role: 'status', hidden: true } }, h('i', { class: 'string' }), h('i', { class: 'string' }), art, wind, h('div', { class: 'words' }, say, now), way, beats, secs);
  // Rain keeps no appointments: it may come down on top of any of the others, so it has a strip of its own.
  const drops = icon(''), sky = h('b', { class: 'sky' }), does = h('b', { class: 'now' }), dry = h('b', { class: 'num tminus', attrs: { 'aria-hidden': 'true' } });
  const shower = h('div', { class: 'rainy', attrs: { role: 'status', hidden: true } }, drops, h('div', { class: 'words' }, sky, does), dry), strip = h('div', { class: 'strips' }, paper, shower);

  let said: { k: HapKind; sp: Species; n: number; until: number } | null = null, result: { k: HapKind; key: Key; n: number; of: number; mine: boolean; until: number } | null = null;
  let wet = ''; let turn = Math.floor(Math.random() * LINES), last: HapLine | null = null, shown = '', spoken = '', wayDeg = NaN, windDeg = NaN, beat = -2, metres = -1;

  const speech = (): string => (said ? t(`hap.${said.k}.s${said.n}` as Key, spWords(said.sp, ctx.settings.lang)) : '');

  function draw(s: HudState): void {
    const at = performance.now(), l = s.hap;
    if (result && (at > result.until || (l && l.k !== result.k))) result = null;
    const r = result, k = r?.k ?? l?.k ?? null, mode = r ? `up${r.key}${r.n}/${r.of}` : l ? `${l.k}${l.sp}${advice(s, l)}` : '';
    if (mode !== shown) {
      const fresh = !shown || !k || !last || last.k !== k;
      shown = mode; paper.hidden = !mode;
      if (k) {
        art.innerHTML = HAP[k];
        paper.className = `happen on-${k} ${r ? 'upshot' : s.role === 'farmer' ? 'watch' : ''} ${(r ?? l)?.mine ? 'mine' : 'quiet'}`;
        setText(now, r ? t(r.key, { n: r.n, of: r.of }) : t(advice(s, l!), spWords(l!.sp, ctx.settings.lang)));
        if (!fresh) wiggle(paper, [{ transform: 'rotate(-1.2deg)' }, { transform: 'rotate(.8deg)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
      }
      spoken = '-';
    }
    last = l;
    if (!k) { said = null; return; }
    // The joke makes room again once it has been read.
    const line = !r && said && said.k === k && at < said.until ? speech() : '';
    if (line !== spoken) { spoken = line; say.hidden = !line; setText(say, line); }
    drawAside(r ? null : l);
  }

  function drawRain(s: HudState): void {
    const r = s.rain, key = rainWord(s.role, s.species, !r?.soon, r?.dry), now = r ? `${r.soon > 0 ? 'soon' : 'now'} ${key}` : '';
    if (now !== wet) {
      wet = now; shower.hidden = !r;
      if (r) { drops.innerHTML = r.soon > 0 ? THUNDER : RAIN; shower.className = `rainy ${s.role === 'farmer' ? 'watch' : key === 'rain.run' ? 'mine' : 'quiet'}`; setText(sky, t(r.soon > 0 ? 'rain.soon' : 'rain.now')); setText(does, t(key)); }
    }
    if (r) setText(dry, String(r.soon || r.left));
  }

  function drawAside(l: HapLine | null): void {
    const left = l ? String(l.left) : '';
    secs.hidden = !l; setText(secs, left); secs.classList.toggle('late', !!l && l.left <= 3);
    // Nobody needs the way to a meeting they are not invited to.
    const to = l && (l.mine || l.k !== 'roll') ? l.way : null;
    if (way.hidden !== !to) way.hidden = !to;
    if (to) {
      const d = turned(to.angle), m = Math.round(to.metres);
      if (d !== wayDeg) { wayDeg = d; needle.style.transform = `rotate(${d}deg)`; }
      if (m !== metres) { metres = m; setText(far, t('metres', { n: m })); }
    }
    const blows = l?.k === 'gust';
    if (wind.hidden !== !blows) wind.hidden = !blows;
    if (blows) {
      const d = l.wind === null ? NaN : turned(l.wind);
      if (!Object.is(d, windDeg)) { windDeg = d; wind.classList.toggle('still', Number.isNaN(d)); if (!Number.isNaN(d)) vane.style.transform = `rotate(${d}deg)`; }
    } else windDeg = -1;
    const plays = l?.k === 'radio';
    if (beats.hidden !== !plays) beats.hidden = !plays;
    const b = plays && l.beat >= 0 ? Math.min(BEATS - 1, Math.floor(l.beat * BEATS)) : -1;
    if (b !== beat) { beat = b; [...beats.children].forEach((c, i) => c.classList.toggle('on', i === b)); beats.classList.toggle('wait', b < 0); }
  }

  // --- who did the most work decides what comes next ---
  const ask = h('b'), hint = h('small'), faces = [0, 1].map((i) => {
    const ic = icon(''), name = h('strong');
    return { ic, name, el: h('button', { class: 'prank', attrs: { type: 'button' }, on: { click: () => ctx.actions.prank(i as 0 | 1) } }, key(String(i + 4)), ic, name, h('i', { class: 'fuse' })) };
  });
  const tickets = h('div', { class: 'pranks', attrs: { role: 'group', hidden: true } }, h('div', { class: 'ask2' }, ask, hint), ...faces.map((f) => f.el));
  let pair = '', fuse = -1;
  function drawTickets(s: HudState): void {
    const q = s.prank, now = q ? `${q.a},${q.b}` : '';
    if (now !== pair) {
      pair = now; tickets.hidden = !q; fuse = -1;
      if (q) { setText(ask, t('prank')); setText(hint, t('prankx')); [q.a, q.b].forEach((k, i) => { faces[i].ic.innerHTML = HAP[k]; setText(faces[i].name, t(`hap.${k}`)); }); }
    }
    if (!q) return;
    const f = Math.ceil(q.left * FUSE) / FUSE;
    if (f !== fuse) { fuse = f; tickets.style.setProperty('--fuse', f.toFixed(3)); tickets.classList.toggle('late', f < 0.3); }
  }

  return {
    strip, tickets,
    update(s, p) {
      if (!p) { shown = spoken = pair = wet = '-'; metres = -1; }
      draw(s); drawRain(s); drawTickets(s);
    },
    speaker(k, sp) { turn = (turn + 1) % LINES; said = { k, sp, n: turn, until: performance.now() + SAY_MS }; result = null; },
    upshot(k, n, of, mine) {
      const key: Key | null = k === 'three' ? (mine && n > 0 ? 'up.three.me' : n > 1 ? 'up.three.n' : n ? 'up.three.1' : 'up.three.0')
        : k === 'roll' ? (!of ? 'up.roll.none' : n ? 'up.roll.n' : 'up.roll.0') : k === 'ufo' ? (mine ? 'up.ufo.me' : n ? 'up.ufo.n' : 'up.ufo.0') : k === 'fox' && mine ? 'up.fox.me' : null;
      if (key) result = { k, key, n, of, mine, until: performance.now() + UPSHOT_MS };
    },
    clear() { said = result = last = null; paper.hidden = shower.hidden = tickets.hidden = true; shown = spoken = pair = wet = '-'; },
  };
}
