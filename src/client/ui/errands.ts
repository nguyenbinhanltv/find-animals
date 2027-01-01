// The paper in a hider's pocket: who has to do what, where it goes on, what E would do here, and the
// job itself with its dark edges. Ghosts carry the same paper.
import { CHORE_WHO, type ChoreKind } from '../../shared/chores.ts';
import { wrap } from '../../shared/math.ts';
import type { SpotKind } from '../../shared/map.ts';
import { ALL_MASK, ALL_SPECIES } from '../../shared/species.ts';
import type { ChoreLine, HudState, WorkLine } from '../contracts.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, key, replay, setText } from './dom.ts';
import { ARROW, CHORE, GHOST, HERE, LIST, SPECIES_HEAD, TICK, TRAPCAM, MOUTH } from './icons.ts';
import type { Key } from './i18n.ts';

/** Small heads of everybody who can do it, or the word for "anybody". */
export function whoCan(ctx: Ctx, k: ChoreKind): HTMLElement {
  return h('span', { class: 'able' }, ...(CHORE_WHO[k] === ALL_MASK ? [h('i', { text: ctx.t('help.anyone') })] : ALL_SPECIES.filter((s) => CHORE_WHO[k] & (1 << s)).map((s) => icon(SPECIES_HEAD[s]))));
}

/** The job a place belongs to. */
const JOB_OF: Partial<Record<SpotKind, ChoreKind>> = { nest: 'egg', bed: 'carrots', rope: 'rope', post: 'post', porch: 'key', latch: 'key', deep: 'dive', wallow: 'mud', print: 'mud', high: 'guard', meet: 'flock', herd: 'flock', dig: 'dig', wagon: 'wagon', bell: 'bells' };
/** Would it count, or is it only theatre? Theatre is allowed: real animals do it all day. */
function wanted(use: SpotKind, list: readonly ChoreLine[]): boolean {
  const l = list.find((c) => c.k === JOB_OF[use] && !c.done);
  return !!l && (use === 'high' || (l.way ? l.way.metres < (use === 'wagon' ? 3.2 : use === 'nest' || use === 'dig' ? 1 : use === 'meet' || use === 'wallow' ? 3.4 : 2.3) : use === 'herd'));
}
const artOf = (k: SpotKind): string => (k === 'trap' ? TRAPCAM : k === 'stick' ? MOUTH[1] : CHORE[JOB_OF[k] ?? 'egg']);

interface Row { k: ChoreKind; el: HTMLElement; boxes: HTMLElement; sub: HTMLElement; way: HTMLElement; needle: HTMLElement; far: HTMLElement; done: boolean | null; can: boolean | null; left: number; of: number; near: boolean | null; rad: number; m: number }
/** An arrow that trembles with every step is worse than one that is two degrees off. */
const TURN = (2 * Math.PI) / 180;

export interface Errands {
  readonly list: HTMLElement; readonly offer: HTMLElement; readonly job: HTMLElement; readonly edges: HTMLElement; readonly mouth: HTMLElement;
  /** `p`: what was on screen before, null = write everything anew. */
  update(s: HudState, p: HudState | null): void;
  hit(k: ChoreKind, done: boolean): void;
}

export function createErrands(ctx: Ctx): Errands {
  const t = ctx.t;
  // --- the list ---
  const head = h('h2'), say = h('p', { class: 'say' }), rowsEl = h('ul'), list = h('section', { class: 'errands', attrs: { hidden: true } }, h('i', { class: 'tape' }), head, say, rowsEl);
  let rows: Row[] = [], spoken = '';

  function build(s: HudState): void {
    const ghost = s.role === 'spectator';
    list.classList.toggle('haunts', ghost); say.hidden = true;
    head.replaceChildren(icon(ghost ? GHOST : LIST), t(ghost ? 'ghost' : 'mine'));
    rows = s.chores.map((c) => {
      const boxes = h('span', { class: 'boxes' }), sub = h('small'), needle = icon(ARROW, 'arrow'), far = h('b', { class: 'num' }), way = h('div', { class: 'heading', attrs: { hidden: true } }, needle, far);
      return { k: c.k, boxes, sub, way, needle, far, el: h('li', {}, icon(CHORE[c.k]), h('div', {}, h('b', {}, t(`job.${c.k}` as Key), boxes), sub), way, h('i', { class: 'tick', html: TICK })), done: null, can: null, left: -1, of: -1, near: null, rad: NaN, m: -1 };
    });
    rowsEl.replaceChildren(...rows.map((r) => r.el));
  }

  function drawList(s: HudState, p: HudState | null): void {
    if (!p || rows.length !== s.chores.length || s.chores.some((c, i) => c.k !== rows[i].k)) { spoken = ''; build(s); list.hidden = !s.chores.length || s.phase === 'results' || s.phase === 'lobby'; }
    const line = s.role !== 'spectator' ? '' : s.chores.every((c) => c.done) ? 'ghostDone' : 'ghostx';
    if (line !== spoken) { spoken = line; say.hidden = !line; if (line) setText(say, t(line)); }
    s.chores.forEach((c, i) => {
      const r = rows[i];
      if (c.done !== r.done) { r.done = c.done; r.el.classList.toggle('done', c.done); }
      if (c.can !== r.can) { r.can = c.can; r.el.classList.toggle('cannot', !c.can); r.sub.replaceChildren(c.can ? t(`jobx.${c.k}` as Key) : whoCan(ctx, c.k)); }
      if (c.left !== r.left || c.of !== r.of) {
        r.left = c.left; r.of = c.of;
        r.boxes.replaceChildren(...(c.of > 1 ? Array.from({ length: c.of }, (_, n) => h('i', { class: n < c.of - c.left ? 'full' : '' })) : []));
        r.boxes.setAttribute('aria-label', `${c.of - c.left}/${c.of}`);
      }
      const near = c.way ? c.way.metres < 1.6 : null;
      if (near !== r.near) { r.near = near; r.way.hidden = near === null; r.needle.innerHTML = near ? HERE : ARROW; r.rad = NaN; if (near) r.needle.style.transform = ''; }
      if (!c.way) return;
      const m = Math.round(c.way.metres);
      if (m !== r.m) { r.m = m; setText(r.far, t('metres', { n: m })); }
      if (!near && !(Math.abs(wrap(c.way.angle - r.rad)) <= TURN)) { r.rad = c.way.angle; r.needle.style.transform = `rotate(${r.rad.toFixed(3)}rad)`; }
    });
  }

  // --- what E would do ---
  const offerWord = h('b'), offerHold = h('span'), offerNote = h('small'), offer = h('div', { class: 'offer', attrs: { role: 'status', hidden: true } }, offerHold, key('E'), offerWord, offerNote);
  let offered = '';
  function drawOffer(s: HudState, p: HudState | null): void {
    const use = s.work ? null : s.use, yes = !!use && (s.role === 'spectator' || wanted(use, s.chores)), now = use ? `${use}${yes}` : '';
    if (p && now === offered) return;
    offered = now; offer.hidden = !use;
    if (!use) return;
    setText(offerHold, t('help.hold')); setText(offerWord, t(`use.${use}`)); setText(offerNote, yes || use === 'trap' ? '' : t('forShow'));
    offer.classList.toggle('mine', yes);
  }

  // --- the job ---
  const edges = h('div', { class: 'edges', attrs: { 'aria-hidden': 'true' } }, h('i'), h('i'));
  const jobArt = h('span', { class: 'ic' }), jobName = h('strong'), jobSay = h('span', { class: 'jobsay' }), fill = h('i', { class: 'pulled' }), knot = h('i', { class: 'knot' });
  const yank = (k: 'A' | 'D'): HTMLElement => h('div', { class: `yank ${k === 'A' ? 'l' : 'r'}` }, h('i', { class: 'point' }), h('kbd', { class: 'cap' }, h('i', { class: 'juice' }), h('span', { text: k })));
  const left = yank('A'), right = yank('D');
  const job = h('div', { class: 'job', attrs: { hidden: true } }, h('div', { class: 'jobhead' }, jobArt, h('div', {}, jobName, jobSay)), h('div', { class: 'haul' }, left, h('div', { class: 'rope' }, fill, knot), right));
  let was: WorkLine | null = null, shown = 0, knotted = '', juice = 0;
  function drawJob(s: HudState, p: HudState | null): void {
    const w = s.work;
    if (!p) was = null;
    if (!w) { if (was || !p) { was = null; job.hidden = true; edges.classList.remove('in'); } return; }
    if (!was || was.kind !== w.kind) {
      jobArt.innerHTML = artOf(w.kind); const name = t(`use.${w.kind}`); setText(jobName, name[0].toUpperCase() + name.slice(1)); setText(jobSay, t('keepOn'));
      job.hidden = false; edges.classList.add('in'); shown = -1; knotted = '-'; juice = -1;
      left.classList.remove('now'); right.classList.remove('now'); job.classList.remove('stuck');
    }
    const k = Math.round(w.k * 250) / 250;
    if (k !== shown) { shown = k; fill.style.transform = `scaleX(${k})`; }
    const n = w.next ? `${w.next.k.toFixed(3)}${w.next.way}` : '';
    if (n !== knotted) { knotted = n; knot.hidden = !w.next; if (w.next) { knot.style.left = `${(w.next.k * 100).toFixed(1)}%`; knot.classList.toggle('l', w.next.way < 0); } }
    if (!was || was.pull !== w.pull) {
      left.classList.toggle('now', w.pull < 0); right.classList.toggle('now', w.pull > 0); job.classList.toggle('stuck', w.pull !== 0);
      setText(jobSay, t(w.pull < 0 ? 'pull.l' : w.pull > 0 ? 'pull.r' : 'keepOn'));
    }
    const j = Math.round(w.pulled * 20) / 20;
    if (j !== juice) { juice = j; job.style.setProperty('--juice', String(j)); }
    was = { ...w };
  }

  // --- between the teeth ---
  const mouthIc = icon(''), mouthName = h('b'), mouthSay = h('small'), mouth = h('div', { class: 'tool mouth', attrs: { role: 'status', hidden: true } }, mouthSay, h('div', { class: 'face' }, mouthIc), mouthName);

  return {
    list, offer, job, edges, mouth,
    update(s, p) {
      drawList(s, p); drawOffer(s, p); drawJob(s, p);
      if (!p || s.mouth !== p.mouth) { const m = MOUTH[s.mouth]; mouth.hidden = !m; if (m) { mouthIc.innerHTML = m; setText(mouthName, t(s.mouth === 2 ? 'mouth.2' : 'mouth.1')); setText(mouthSay, t('inMouth')); } }
    },
    hit(k, done) { const r = rows.find((q) => q.k === k); if (r) { r.el.classList.remove('hit', 'won'); replay(r.el, done ? 'won' : 'hit'); } },
  };
}
