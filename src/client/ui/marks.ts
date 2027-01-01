// Red pen on photographs: a circle around everybody who should have been noticed, and a name next to it.
export interface Label { name: string; x: number; y: number; r: number }
export interface Spot { x: number; y: number; r: number; cx: number; cy: number; name: string }
interface Box { x: number; y: number; w: number; h: number }
/** The paper the circles are drawn on. Everything else is scaled from it. */
export const W = 400, H = 300, SIZE = 19;
const NS = 'http://www.w3.org/2000/svg';

/** A circle drawn by somebody in a hurry: not round, and it overshoots its own start. */
export function scrawl(cx: number, cy: number, r: number, seed: number): string {
  const a0 = -2.2 + seed * 0.7, n = 22, pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * (Math.PI * 2 + 0.6), k = r * (0.93 + 0.15 * t + 0.05 * Math.sin(a * 2 + seed));
    pts.push([cx + Math.cos(a) * k * 1.08, cy + Math.sin(a) * k]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < n; i++) { const [x, y] = pts[i], [u, v] = pts[i + 1]; d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + u) / 2).toFixed(1)} ${((y + v) / 2).toFixed(1)}`; }
  return d;
}

/** Put each name next to its circle where it covers nobody, preferring above, then below, then the sides. */
export function place(labels: readonly Label[], size = SIZE): Spot[] {
  const taken: Box[] = labels.map((l) => { const r = Math.max(13, l.r * W); return { x: l.x * W - r, y: l.y * H - r, w: r * 2, h: r * 2 }; });
  const over = (a: Box): number => taken.reduce((s, b) => s + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
  return labels.map((l) => {
    const cx = l.x * W, cy = l.y * H, r = Math.max(13, l.r * W), w = l.name.length * size * 0.5 + 6, hh = size * 1.15;
    const spots: [number, number][] = [[cx - w / 2, cy - r - hh - 4], [cx - w / 2, cy + r + 5], [cx + r + 7, cy - hh / 2], [cx - r - w - 7, cy - hh / 2], [cx + r * 0.6, cy - r - hh], [cx - r * 0.6 - w, cy + r]];
    let best: Box | null = null, cost = Infinity;
    for (const [x0, y0] of spots) {
      const b = { x: Math.min(W - w - 5, Math.max(5, x0)), y: Math.min(H - hh - 4, Math.max(4, y0)), w, h: hh }, c = over(b);
      if (c < cost - 1) { best = b; cost = c; }
    }
    const b = best ?? { x: 5, y: 5, w, h: hh };
    taken.push(b);
    return { x: b.x + w / 2, y: b.y + hh * 0.78, r, cx, cy, name: l.name };
  });
}

/** `size`: of the writing. Small prints need big letters. */
export function marks(labels: readonly Label[], size = SIZE): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', size > SIZE ? 'marks mini' : 'marks');
  place(labels, size).forEach((l, i) => {
    const d = scrawl(l.cx, l.cy, l.r, i);
    for (const cls of ['halo', 'pen']) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d); path.setAttribute('class', cls); path.setAttribute('pathLength', '1'); path.style.animationDelay = `${0.9 + i * 0.35}s`;
      svg.append(path);
    }
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', l.x.toFixed(1)); text.setAttribute('y', l.y.toFixed(1)); text.setAttribute('font-size', String(size)); text.style.animationDelay = `${1.2 + i * 0.35}s`;
    text.textContent = l.name;
    svg.append(text);
  });
  return svg;
}
