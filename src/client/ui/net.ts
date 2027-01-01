// The small print in the corner: how long the line is and how fast the pictures come. Hold Tab for more.
import type { NetInfo } from '../contracts.ts';
import type { Ctx, View } from './ctx.ts';
import { h, setText } from './dom.ts';

export interface Net extends View { set(n: NetInfo | null): void; open(on: boolean): void }
/** ms: fine below the first, bearable below the second. */
const GOOD = 80, FAIR = 150;

export function createNet(ctx: Ctx): Net {
  const dot = h('i', { class: 'dot' }), line = h('span', { class: 'num' }), word = h('em', { attrs: { role: 'status' } });
  const rows = (['net.ping', 'net.jitter', 'net.late', 'net.fps'] as const).map((k) => ({ k, name: h('dt'), val: h('dd', { class: 'num' }) }));
  const title = h('b'), more = h('div', { class: 'netmore', attrs: { hidden: true } }, title, h('dl', {}, ...rows.flatMap((r) => [r.name, r.val])));
  const el = h('div', { class: 'net', attrs: { hidden: true } }, h('div', { class: 'netline' }, dot, line), word, more);
  let n: NetInfo | null = null, held = false;

  function draw(): void {
    const on = !!n && (ctx.settings.netInfo || held || n.trouble !== '');
    if (el.hidden === on) el.hidden = !on;
    if (!n || !on) return;
    const t = ctx.t, grade = n.local ? 'none' : n.ping === null ? 'wait' : n.ping <= GOOD ? 'good' : n.ping <= FAIR ? 'fair' : 'bad';
    if (dot.dataset.grade !== grade) dot.dataset.grade = grade;
    setText(line, `${n.local ? '' : n.ping === null ? '… ms · ' : `${n.ping} ms · `}${n.fps || '…'} FPS`);
    setText(word, n.trouble ? t(`net.${n.trouble}`) : '');
    if (more.hidden === held) more.hidden = !held;
    if (!held) return;
    setText(title, t('net.title'));
    const vals = [n.local ? t('net.none') : n.ping === null ? '…' : `${n.ping} ms`, n.local ? t('net.none') : `± ${n.jitter} ms`, n.local ? t('net.none') : `${n.late} %`, String(n.fps || '…')];
    rows.forEach((r, i) => { setText(r.name, t(r.k)); setText(r.val, vals[i]); });
  }
  return { el, set(next) { n = next; draw(); }, open(on) { if (on === held) return; held = on; draw(); }, relang: draw };
}
