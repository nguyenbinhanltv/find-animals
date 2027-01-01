// Stationery made in code: hand-cut paper, enamelled sign boards, deckled photo borders and
// wood, as SVG data URIs used for CSS border-image and backgrounds. The browser rasterises
// each one once, so nothing here costs anything per frame.
const INK = '#2F2118';

function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Corner = 'round' | 'notch' | 'cut';
interface Cut { seed: number; amp?: number; step?: number; r?: number; corner?: Corner }
type P = [number, number];

const f = (n: number): string => n.toFixed(1);

/** Closed smooth curve through points (quadratics through the midpoints). */
function smooth(pts: P[]): string {
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[pts.length - 1], pts[0]);
  let d = `M${f(start[0])} ${f(start[1])}`;
  pts.forEach((p, i) => { const m = mid(p, pts[(i + 1) % pts.length]); d += `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`; });
  return `${d}Z`;
}

/** A rectangle as a person with scissors would cut it. */
function cutRect(x: number, y: number, w: number, hh: number, { seed, amp = 1.3, step = 17, r = 9, corner = 'round' }: Cut): string {
  const rand = random(seed), pts: P[] = [], jit = (): number => (rand() - 0.5) * 2 * amp;
  const side = (ax: number, ay: number, bx: number, by: number): void => {
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n, j = i === 0 || i === n ? 0 : jit();
      pts.push([ax + (bx - ax) * t - ((by - ay) / len) * j, ay + (by - ay) * t + ((bx - ax) / len) * j]);
    }
  };
  const turn = (cx: number, cy: number, from: number): void => {
    if (corner === 'cut') return;
    for (let i = 1; i < 4; i++) {
      const a = corner === 'round' ? from + (i / 4) * (Math.PI / 2) : from - (i / 4) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  const R = Math.PI / 2, round = corner === 'round';
  side(x + r, y, x + w - r, y);
  if (round) turn(x + w - r, y + r, -R); else turn(x + w, y, Math.PI);
  side(x + w, y + r, x + w, y + hh - r);
  if (round) turn(x + w - r, y + hh - r, 0); else turn(x + w, y + hh, -R);
  side(x + w - r, y + hh, x + r, y + hh);
  if (round) turn(x + r, y + hh - r, R); else turn(x, y + hh, 0);
  side(x, y + hh - r, x, y + r);
  if (round) turn(x + r, y + r, Math.PI); else turn(x, y, R);
  return smooth(pts);
}

const uri = (w: number, hh: number, body: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}">${body}</svg>`)}")`;

const shadow = (d: string, dy = 6, blur = 5, o = 0.42): string =>
  `<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="${blur}"/></filter><path d="${d}" transform="translate(0 ${dy})" fill="${INK}" opacity="${o}" filter="url(#s)"/>`;

/** Cuts the middle out, so that the textured sheet behind shows right up to the rim. */
const rimOnly = (body: string): string => `<clipPath id="c"><path clip-rule="evenodd" d="M0 0H240V160H0ZM27 27V133H213V27Z"/></clipPath><g clip-path="url(#c)">${body}</g>`;

/** 240 × 160, 20 of shadow margin, slice 48. */
function paper(fill: string, edge: string, opts: Cut & { line?: string; shade?: number }): string {
  const d = cutRect(20, 20, 200, 120, opts);
  const line = opts.line ? `<path d="${cutRect(28, 28, 184, 104, { ...opts, amp: 0.7, seed: opts.seed + 9 })}" fill="none" stroke="${opts.line}" stroke-width="2.2"/>` : '';
  return uri(240, 160, `${rimOnly(`${shadow(d, 6, 5, opts.shade ?? 0.42)}<path d="${d}" transform="translate(0 2.4)" fill="${edge}"/><path d="${d}" fill="${fill}"/>`)}${line}`);
}

/** Painted board: thick lower edge, brush streaks, a cream pinstripe with notched corners. */
function board(fill: string, dark: string, light: string, stripe: string, seed: number): string {
  const d = cutRect(20, 18, 200, 118, { seed, amp: 1.4, r: 7 }), rand = random(seed + 3);
  let streaks = '';
  for (let i = 0; i < 13; i++) {
    const y = 26 + i * 8.6 + rand() * 4;
    streaks += `<path d="M${f(22 + rand() * 8)} ${f(y)}C80 ${f(y + rand() * 3 - 1.5)} 160 ${f(y + rand() * 3 - 1.5)} ${f(212 + rand() * 6)} ${f(y)}" stroke="${i % 2 ? dark : light}" stroke-width="${f(1 + rand() * 3)}" opacity="${f(0.1 + rand() * 0.2)}" fill="none"/>`;
  }
  return uri(240, 160, `${shadow(d, 11)}<path d="${d}" transform="translate(0 6)" fill="${dark}"/><path d="${d}" fill="${fill}"/>${streaks}` +
    `<path d="${cutRect(29, 27, 182, 100, { seed: seed + 5, amp: 0.6, r: 9, corner: 'notch' })}" fill="none" stroke="${stripe}" stroke-width="2.6" opacity=".92"/>`);
}

/** Sign-post arrow, 360 × 140. Only the middle stretches. */
function arrow(fill: string, dark: string, light: string, stripe: string, seed: number): string {
  const rand = random(seed), j = (a = 1.6): number => (rand() - 0.5) * 2 * a;
  const shape = (i: number, c: number): string =>
    `M${f(22 + i)} ${f(22 + i + j(c))}L120 ${f(20 + i + j(c))}L220 ${f(21 + i + j(c))}L${f(290 - i * 0.45)} ${f(20 + i)}L${f(338 - i * 1.35)} 66L${f(292 - i * 0.45)} ${f(112 - i)}L200 ${f(113 - i + j(c))}L100 ${f(111 - i + j(c))}L${f(21 + i)} ${f(112 - i + j(c))}L${f(24 + i)} 80L${f(20 + i)} 52Z`;
  const d = shape(0, 1.6);
  let streaks = '';
  for (let i = 0; i < 11; i++) {
    const y = 27 + i * 7.6 + rand() * 3;
    streaks += `<path d="M${f(24 + rand() * 6)} ${f(y)}C120 ${f(y + j(2))} 220 ${f(y + j(2))} ${f(296 - Math.abs(y - 66) * 0.3)} ${f(y)}" stroke="${i % 2 ? dark : light}" stroke-width="${f(1 + rand() * 3)}" opacity="${f(0.12 + rand() * 0.2)}" fill="none"/>`;
  }
  return uri(360, 140, `${shadow(d, 12)}<g stroke-linejoin="round"><path d="${d}" transform="translate(0 6)" fill="${dark}" stroke="${dark}" stroke-width="5"/><path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="5"/>${streaks}<path d="${shape(9, 0.5)}" fill="none" stroke="${stripe}" stroke-width="2.6"/></g>`);
}

/** Old photo paper with a deckled edge; the edges tile, so the waves keep their size. */
function deckle(fill: string, edge: string, shade: number): string {
  const wave = 10, pts: P[] = [], rand = random(77), push = (x: number, y: number): void => { pts.push([x, y]); };
  for (let i = 0; i < 20; i++) push(20 + i * wave + 2, 20 + (i % 2 ? 2.6 : 0) + rand() * 0.8);
  for (let i = 0; i < 12; i++) push(220 - (i % 2 ? 2.6 : 0) - rand() * 0.8, 20 + i * wave + 2);
  for (let i = 0; i < 20; i++) push(220 - i * wave - 2, 140 - (i % 2 ? 2.6 : 0) - rand() * 0.8);
  for (let i = 0; i < 12; i++) push(20 + (i % 2 ? 2.6 : 0) + rand() * 0.8, 140 - i * wave - 2);
  const d = smooth(pts);
  return uri(240, 160, rimOnly(`${shadow(d, 7, 5, shade)}<path d="${d}" transform="translate(0 1.6)" fill="${edge}"/><path d="${d}" fill="${fill}"/>`));
}

/** Sheet torn off a pad along the bottom. Bottom edge tiles. */
function torn(fill: string, edge: string): string {
  const rand = random(4242), pts: P[] = [[20, 20], [70, 19], [120, 20.6], [170, 19.4], [220, 20], [220.6, 60], [219.4, 100], [220, 138]];
  let bottom = '';
  for (let x = 214; x > 22; x -= 6) { const y = 138 + (x % 12 === 10 ? 4 : -3) + rand() * 5; bottom += `L${x} ${f(y)}`; }
  const d = `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}${bottom}L20 138L20.8 90L19.4 50Z`;
  return uri(240, 160, rimOnly(`${shadow(d, 7)}<path d="${d}" transform="translate(0 2.6)" fill="${edge}"/><path d="${d}" fill="${fill}"/>`));
}

const noise = (freq: string, matrix: string, size: number, seed: number): string =>
  uri(size, size, `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="${matrix}"/></filter><rect width="${size}" height="${size}" filter="url(#n)"/>`);

/** Constant colour, alpha from the noise. */
const speck = (r: number, g: number, b: number, gain: number, bias: number): string => `0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${gain} 0 0 0 ${bias}`;

const CREAM = '#F4E7C9', CREAM_EDGE = '#C9AD7C', STRIPE = '#F6E6C3';

export function installPaper(root: HTMLElement): void {
  const vars: Record<string, string> = {
    '--p-paper': paper(CREAM, CREAM_EDGE, { seed: 11 }),
    '--p-paper2': paper(CREAM, CREAM_EDGE, { seed: 523, amp: 1.7 }),
    '--p-lined': paper(CREAM, CREAM_EDGE, { seed: 31, line: '#A8402F', r: 10 }),
    '--p-ticket': paper('#F0CF7C', '#B98E36', { seed: 47, corner: 'notch', r: 13, line: '#7E2C25' }),
    '--p-yellow': paper('#F2C14E', '#B97F26', { seed: 61 }),
    '--p-red': paper('#A8402F', '#6E241D', { seed: 83 }),
    '--p-grey': paper('#D9CDB4', '#A89A7E', { seed: 97, shade: 0.3 }),
    '--p-glow': paper('#E5987F', '#8C3A2A', { seed: 19, shade: 0.6 }),
    '--b-red': board('#A8402F', '#6E241D', '#C25A44', STRIPE, 5),
    '--b-teal': board('#286D6A', '#17474A', '#3F8C86', STRIPE, 17),
    '--b-cream': board('#F0E0BC', '#B79A66', '#FFF6DF', '#A8402F', 29),
    '--a-red': arrow('#A8402F', '#6E241D', '#C25A44', STRIPE, 7),
    '--a-teal': arrow('#286D6A', '#17474A', '#3F8C86', STRIPE, 23),
    '--a-yellow': arrow('#E8B13A', '#A87420', '#F6CD6B', '#7E2C25', 41),
    '--p-photo': deckle('#FBF5E6', '#CFC0A0', 0.5),
    '--p-photo-red': deckle('#D98A76', '#7A2C22', 0.6),
    '--p-torn': torn('#F6EBD0', CREAM_EDGE),
    '--t-grain': noise('0.03 0.34', speck(0.5, 0.33, 0.18, 0.24, -0.095), 260, 3),
    '--t-wood': noise('0.11 0.006', speck(0.2, 0.1, 0.05, 1.7, -0.62), 256, 8),
  };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}
