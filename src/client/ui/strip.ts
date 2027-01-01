// The evening on one strip: small prints under the big one, each of them large on request, and the way out of the
// browser for all of them. Copying and saving happens right here; no picture goes anywhere.
import type { StripShot } from '../contracts.ts';
import type { Ctx } from './ctx.ts';
import { h, icon, setText } from './dom.ts';
import { ARROW, CROSS } from './icons.ts';
import { caption } from './i18n.ts';
import { marks, place, scrawl, SIZE, W, type Label } from './marks.ts';
import { pictureOf } from './photo.ts';

interface Shot { image: HTMLCanvasElement; labels: readonly Label[]; says: string; kind: StripShot['kind'] | '' }
export interface Reel {
  /** The small prints, the buttons below them, and the enlargement over everything. */
  readonly el: HTMLElement; readonly tools: HTMLElement; readonly view: HTMLElement;
  /** So many will come. 0 throws all of them away. */
  set(n: number): void;
  /** The big picture of the day; it lies in front of the others. */
  first(s: Omit<Shot, 'kind'>): void;
  add(s: StripShot): void;
  /** 0 = the big one, then the strip. */
  open(i: number): void; close(): void; relang(): void;
}

/** Names on a print as wide as a thumb. */
const MINI = 40, FRAME = 1200, TOLD_MS = 2400;

// ---------------------------------------------------------------- darkroom work
/** One print with a white border, circles, names and the line under it, as it lay on the table. */
function framed(g: CanvasRenderingContext2D, s: Shot, x: number, y: number, w: number): number {
  const pad = w * 0.045, iw = w - pad * 2, ih = iw * 0.75, k = iw / W, foot = w * 0.15, hh = pad + ih + foot;
  g.save(); g.translate(x, y);
  g.shadowColor = 'rgba(30,14,6,.5)'; g.shadowBlur = w * 0.02; g.shadowOffsetY = w * 0.008; g.fillStyle = '#FBF5E6'; g.fillRect(0, 0, w, hh); g.shadowColor = 'transparent';
  g.drawImage(s.image, pad, pad, iw, ih);
  g.save(); g.translate(pad, pad); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
  const size = w < FRAME * 0.7 ? SIZE * 1.3 : SIZE;
  place(s.labels, size).forEach((l, i) => {
    const path = new Path2D(scrawl(l.cx, l.cy, l.r, i));
    g.strokeStyle = 'rgba(251,245,230,.85)'; g.lineWidth = 7; g.stroke(path); g.strokeStyle = '#B3281A'; g.lineWidth = 3.4; g.stroke(path);
    g.font = `400 ${size}px 'Patrick Hand'`; g.textAlign = 'center'; g.strokeStyle = '#FBF5E6'; g.lineWidth = 5; g.strokeText(l.name, l.x, l.y); g.fillStyle = '#9E2114'; g.fillText(l.name, l.x, l.y);
  });
  g.restore();
  // Two lines at most, and never wider than the picture.
  g.fillStyle = '#2F2118'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let px = w * 0.05; const lines = (): string[] => { g.font = `400 ${px}px 'Patrick Hand'`; const out: string[] = ['']; for (const word of s.says.split(' ')) { const next = `${out.at(-1)} ${word}`.trim(); if (g.measureText(next).width > iw && out.at(-1)) out.push(word); else out[out.length - 1] = next; } return out; };
  let all = lines(); while (all.length > 2 && px > w * 0.03) { px *= 0.92; all = lines(); }
  all.forEach((l, i) => g.fillText(l, w / 2, pad + ih + foot * 0.5 + (i - (all.length - 1) / 2) * px * 1.12));
  g.restore();
  return hh;
}
const sheetOf = (w: number, hh: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = h('canvas'); c.width = Math.round(w); c.height = Math.round(hh); return [c, c.getContext('2d')!]; };
const fonts = (text: string): Promise<unknown> => Promise.all([document.fonts.load("400 40px 'Patrick Hand'", text), document.fonts.load("800 40px 'Grandstander'", text)]).catch(() => null);
async function single(s: Shot): Promise<HTMLCanvasElement> {
  await fonts(s.says + s.labels.map((l) => l.name).join(''));
  const m = FRAME * 0.03, [c, g] = sheetOf(FRAME + m * 2, FRAME * (0.045 + 0.91 * 0.75 + 0.15) + m * 2);
  wood(g, c); framed(g, s, m, m, FRAME);
  return c;
}
async function album(list: readonly Shot[], title: string): Promise<HTMLCanvasElement> {
  await fonts(title + list.map((s) => s.says + s.labels.map((l) => l.name).join('')).join(''));
  const cols = list.length === 4 ? 2 : Math.min(3, list.length), w = 720, gap = 36, head = 110, rows = Math.ceil(list.length / cols), ph = w * (0.045 + 0.91 * 0.75 + 0.15), [c, g] = sheetOf(cols * (w + gap) + gap, head + rows * (ph + gap) + gap / 2);
  wood(g, c);
  g.fillStyle = '#FBF1DA'; g.font = "800 54px 'Grandstander'"; g.textBaseline = 'middle'; g.fillText(title, gap, head * 0.58, c.width - gap * 2);
  list.forEach((s, i) => framed(g, s, gap + (i % cols) * (w + gap), head + Math.floor(i / cols) * (ph + gap), w));
  return c;
}
function wood(g: CanvasRenderingContext2D, c: HTMLCanvasElement): void {
  g.fillStyle = '#8A603A'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(40,20,8,.55)';
  for (let y = 170; y < c.height; y += 170) g.fillRect(0, y, c.width, 3);
}
const blobOf = (c: HTMLCanvasElement): Promise<Blob> => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
function save(b: Blob, name: string): void {
  const url = URL.createObjectURL(b), a = h('a', { attrs: { href: url, download: `${name}.png` } });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 20_000);
}

// ---------------------------------------------------------------- the strip itself
export function createReel(ctx: Ctx): Reel {
  const t = ctx.t, el = h('ol', { class: 'strip' }), tools = h('div', { class: 'stripacts' }), view = h('div', { class: 'bigview', attrs: { hidden: true, role: 'dialog', 'aria-modal': 'true', tabindex: -1 } });
  let lead: Shot | null = null, shots: { s: StripShot; big: Shot }[] = [], frames: HTMLElement[] = [], at = -1, home: HTMLElement | null = null;

  const nameOf = (s: StripShot): string => { const n = s.labels.map((l) => l.name); return n.length < 3 ? n.join(t('and')) : t('gang'); };
  const shotOf = (s: StripShot): Shot => ({ image: s.image, labels: s.labels, kind: s.kind, says: caption(s.kind, s.sp, s.caption, ctx.settings.lang, nameOf(s) || undefined) });
  const list = (): Shot[] => [...(lead ? [lead] : []), ...shots.map((x) => x.big)];

  const say = (b: HTMLButtonElement, key: 'copiedPic' | 'savedPic' | 'picFail', back: 'copyPic' | 'saveStrip'): void => { setText(b, t(key)); setTimeout(() => setText(b, t(back)), TOLD_MS); };
  const chip = (k: 'copyPic' | 'saveStrip', fn: (b: HTMLButtonElement) => void): HTMLButtonElement => { const b: HTMLButtonElement = h('button', { class: 'chip', text: t(k), attrs: { type: 'button' }, on: { click: () => fn(b) } }); return b; };
  /** The clipboard gets a promise, because some browsers only listen during the click itself. */
  async function copy(b: HTMLButtonElement, s: Shot | undefined): Promise<void> {
    if (!s) return;
    const png = single(s).then(blobOf);
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); say(b, 'copiedPic', 'copyPic'); } catch {
      try { save(await png, 'lo-duoi'); say(b, 'savedPic', 'copyPic'); } catch { say(b, 'picFail', 'copyPic'); }
    }
  }
  async function saveAll(b: HTMLButtonElement): Promise<void> {
    const all = shots.length ? shots.map((x) => x.big) : list();
    if (!all.length) return;
    try { save(await blobOf(await album(all, `${t('game')} ${t('strip')}`)), 'lo-duoi-strip'); say(b, 'savedPic', 'saveStrip'); } catch { say(b, 'picFail', 'saveStrip'); }
  }
  const drawTools = (): void => { tools.replaceChildren(chip('copyPic', (b) => void copy(b, list()[0])), ...(frames.length ? [chip('saveStrip', (b) => void saveAll(b))] : [])); };

  function fill(i: number): void {
    const x = shots[i], li = frames[i];
    if (!x || !li) return;
    const pic = h('div', { class: 'pic' }, pictureOf(x.big.image), marks(x.big.labels, MINI));
    li.className = `got ${x.big.kind}`;
    li.replaceChildren(h('button', { class: 'mini', attrs: { type: 'button', 'aria-label': `${t('strip.big', { n: i + 1 })}: ${x.big.says}` }, on: { click: () => open(i + (lead ? 1 : 0)) } }, pic, h('span', { class: 'told' }, h('b', { text: t(`strip.${x.s.kind}`) }), h('small', { text: x.big.says }))));
  }

  function enlarge(): void {
    const all = list(), s = all[at];
    view.hidden = !s;
    if (!s) { view.replaceChildren(); return; }
    const c = h('canvas'); c.width = s.image.width; c.height = s.image.height; c.getContext('2d')?.drawImage(s.image, 0, 0);
    const go = (d: 1 | -1): HTMLElement => h('button', { class: `flip ${d < 0 ? 'l' : 'r'}`, attrs: { type: 'button', 'aria-label': t(d < 0 ? 'strip.prev' : 'strip.next') }, on: { click: () => move(d) } }, icon(ARROW));
    view.setAttribute('aria-label', s.says);
    view.replaceChildren(h('figure', { class: 'snap large' }, h('div', { class: 'pic' }, c, marks(s.labels)), h('figcaption', { text: s.says }), s.kind && h('span', { class: `stamp ${s.kind === 'wrong' || s.kind === 'caught' ? '' : 'green'}`, text: t(`strip.${s.kind}`) })),
      ...(all.length > 1 ? [go(-1), go(1)] : []), h('div', { class: 'bigacts' }, h('b', { class: 'num', text: `${at + 1}/${all.length}` }), chip('copyPic', (b) => void copy(b, s)), h('button', { class: 'chip', attrs: { type: 'button' }, on: { click: close } }, icon(CROSS), t('close'))));
  }
  const move = (d: 1 | -1): void => { const n = list().length; if (at >= 0 && n) { at = (at + d + n) % n; enlarge(); view.focus({ preventScroll: true }); } };
  function open(i: number): void { home = document.activeElement as HTMLElement | null; at = i; enlarge(); if (at >= 0) view.focus({ preventScroll: true }); }
  function close(): void { if (at < 0) return; at = -1; enlarge(); if (home?.isConnected) home.focus({ preventScroll: true }); }
  view.addEventListener('click', (e) => { if (e.target === view) close(); });
  addEventListener('keydown', (e) => {
    if (at < 0 || document.querySelector('dialog[open]')) return;
    if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'ArrowRight') move(1); else if (e.key === 'Escape') close(); else return;
    e.preventDefault(); e.stopPropagation();
  }, true);

  return {
    el, tools, view,
    set(n) {
      at = -1; enlarge(); lead = null; shots = [];
      frames = Array.from({ length: n }, () => h('li', {}, h('div', { class: 'mini' }, h('div', { class: 'pic' }), h('span', { class: 'told' }, h('b', { text: t('strip.wait') })))));
      el.style.setProperty('--n', String(n)); el.replaceChildren(...frames); drawTools();
    },
    first(s) { lead = { ...s, kind: '' }; drawTools(); },
    add(s) { if (shots.length < frames.length) { shots.push({ s, big: shotOf(s) }); fill(shots.length - 1); } },
    open, close,
    relang() { shots = shots.map(({ s }) => ({ s, big: shotOf(s) })); frames.forEach((f, i) => { if (shots[i]) fill(i); else { const b = f.querySelector('b'); if (b) setText(b, t('strip.wait')); } }); drawTools(); if (at >= 0) enlarge(); },
  };
}
