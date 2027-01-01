// The name of the game, lettered by hand on the gate board.
import * as THREE from 'three';
import '@fontsource/grandstander/800.css';
import { Rng, TAU } from '../../shared/math.ts';
import { brushTexture, patchPaint } from './paint.ts';

const H = 416;
const FONT = (px: number): string => `800 ${px}px Grandstander, "Arial Rounded MT Bold", sans-serif`;

export class Sign {
  readonly group = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly tex: THREE.CanvasTexture;
  private readonly mat: THREE.MeshLambertMaterial;
  private text = '';
  /** Canvas width: the board's proportions at a fixed height. */
  private readonly w: number;

  /** `face` is the paintable front of the board, `backZ` the plane of its rear. */
  constructor(face: THREE.Box3, backZ: number) {
    const bw = face.max.x - face.min.x, bh = face.max.y - face.min.y;
    this.w = Math.round(H * bw / bh);
    this.canvas.width = this.w; this.canvas.height = H * 2;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // Same light and chalky shade as the board it is painted on.
    brushTexture();
    this.mat.onBeforeCompile = (s) => patchPaint(s, 0.8, 0.4);
    for (const side of [0, 1]) {
      const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.5 + (side ? 0 : 0.5));
      const m = new THREE.Mesh(g, this.mat);
      m.scale.set(bw, bh, 1);
      m.position.set((face.max.x + face.min.x) / 2, (face.max.y + face.min.y) / 2, side ? backZ - 0.008 : face.max.z + 0.008);
      m.rotation.y = side ? Math.PI : 0;
      m.receiveShadow = true; m.renderOrder = 1; m.name = 'sign';
      this.group.add(m);
    }
  }

  setTitle(text: string): void {
    if (text === this.text) return;
    this.text = text;
    this.paint();
    // The first paint may use the fallback face; repaint as soon as the real one is in.
    void document.fonts.load(FONT(100), text).then(() => { if (this.text === text) this.paint(); }).catch(() => undefined);
  }

  private paint(): void {
    const W = this.w, ctx = this.canvas.getContext('2d')!, text = this.text, rng = new Rng(text.length * 97 + 5);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H * 2);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    // Fit the words between the two ornaments.
    const room = W - 560, gap = 0.02, cut = text.indexOf(' ');
    // A long name takes two lines; one line of it would be too small to read from the road.
    const rows = text.length > 10 && cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
    let px = rows.length > 1 ? 190 : 300;
    ctx.font = FONT(px);
    const width = (row: string): number => [...row].reduce((s, ch) => s + ctx.measureText(ch).width + px * gap, 0);
    px = Math.min(px, px * room / Math.max(...rows.map(width)));
    ctx.font = FONT(px);
    const total = Math.max(...rows.map(width));
    const letters: { ch: string; x: number; y: number; rot: number; k: number }[] = [];
    rows.forEach((row, i) => {
      let x = (W - width(row)) / 2 + 14;
      const y = H * 0.535 + px * (0.33 + (i - (rows.length - 1) / 2) * 0.94);
      for (const ch of row) {
        const cw = ctx.measureText(ch).width;
        letters.push({ ch, x: x + cw / 2, y: y + rng.range(-0.022, 0.022) * px, rot: rng.range(-0.035, 0.035), k: rng.range(0.97, 1.04) });
        x += cw + px * gap;
      }
    });
    const draw = (ox: number, oy: number, how: (ch: string, half: number) => void): void => {
      for (const l of letters) {
        ctx.save(); ctx.translate(l.x + ox, l.y + oy); ctx.rotate(l.rot); ctx.scale(l.k, l.k);
        how(l.ch, ctx.measureText(l.ch).width / 2);
        ctx.restore();
      }
    };
    const s = Math.max(0.72, px / 260);
    // Mustard drop shade, dark outline, barn-red body, and one lighter stroke along the top of each letter.
    ctx.strokeStyle = '#d99a2b'; ctx.lineWidth = 20 * s;
    for (let i = 13; i > 0; i -= 2) draw(i * s, i * 1.1 * s, (c, h) => ctx.strokeText(c, -h, 0));
    ctx.strokeStyle = '#4b1d18'; ctx.lineWidth = 17 * s;
    draw(0, 0, (c, h) => ctx.strokeText(c, -h, 0));
    const body = ctx.createLinearGradient(0, -px * 0.85, 0, px * 0.05);
    body.addColorStop(0, '#d2553c'); body.addColorStop(0.45, '#bd4631'); body.addColorStop(1, '#97352a');
    ctx.fillStyle = body;
    draw(0, 0, (c, h) => ctx.fillText(c, -h, 0));

    this.duck(ctx, (W - total) / 2 - 140, H * 0.54, 1.1);
    this.sprig(ctx, (W + total) / 2 + 124, H * 0.52, 1.1);
    this.wear(ctx, rng, 0, W);

    // Behind the board: the same duck, seen leaving. Nobody asked for it.
    this.duckBehind(ctx, W / 2, H * 1.5, 1.3);
    this.wear(ctx, rng, H, W);
    this.tex.needsUpdate = true;
  }

  /** A dignified duck in profile, facing the words. Flat sign-painter shapes. */
  private duck(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number): void {
    const shape = (): void => {
      ctx.beginPath();
      ctx.moveTo(-104, -22);                                  // tail tip
      ctx.bezierCurveTo(-88, 2, -70, 6, -48, -2);             // back
      ctx.bezierCurveTo(-14, -18, 12, -20, 24, -40);          // up the neck
      ctx.bezierCurveTo(28, -62, 20, -78, 30, -94);
      ctx.bezierCurveTo(44, -118, 84, -112, 84, -80);         // head
      ctx.bezierCurveTo(84, -60, 68, -52, 66, -34);
      ctx.bezierCurveTo(66, -8, 84, 8, 78, 36);               // breast
      ctx.bezierCurveTo(70, 72, 8, 78, -34, 66);              // belly
      ctx.bezierCurveTo(-80, 52, -100, 18, -104, -22);
      ctx.closePath();
    };
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    for (const [ox, oy, c] of [[9, 10, '#d99a2b'], [0, 0, '#2f7c78']] as const) {
      ctx.save(); ctx.translate(ox, oy);
      ctx.fillStyle = c === '#d99a2b' ? c : '#de8a35';
      ctx.beginPath(); ctx.moveTo(78, -88); ctx.quadraticCurveTo(108, -86, 122, -72); ctx.quadraticCurveTo(104, -62, 78, -66); ctx.fill();
      ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle;
      for (const fx of [-14, 22]) { ctx.beginPath(); ctx.moveTo(fx, 66); ctx.lineTo(fx + 2, 98); ctx.lineTo(fx + 26, 100); ctx.stroke(); }
      ctx.fillStyle = c; shape(); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#9ed3c6'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-58, 18); ctx.bezierCurveTo(-30, 46, 20, 40, 36, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-40, 14); ctx.bezierCurveTo(-20, 28, 6, 26, 16, 8); ctx.stroke();
    ctx.fillStyle = '#f6eedd'; ctx.beginPath(); ctx.arc(60, -85, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b211b'; ctx.beginPath(); ctx.arc(61, -84, 4.5, 0, TAU); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#173f3e'; ctx.beginPath(); ctx.moveTo(48, -97); ctx.lineTo(73, -93); ctx.stroke();
    ctx.restore();
  }

  private duckBehind(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number): void {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    const egg = (x: number, y: number, rx: number, ry: number, c: string, a = 0): void => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, TAU); ctx.fill(); };
    const shade = '#5a3a20';
    for (const [o, body, foot] of [[9, shade, shade], [0, '#3c918a', '#e0913c']] as const) {
      ctx.save(); ctx.translate(o, o);
      for (const s of [-1, 1]) { egg(s * 40, 108, 30, 9, foot, s * 0.12); ctx.fillStyle = foot; ctx.fillRect(s * 34 - 5, 84, 10, 24); }
      egg(0, 24, 104, 74, body); egg(0, -88, 40, 38, body); ctx.fillStyle = body; ctx.fillRect(-25, -82, 50, 60);
      ctx.restore();
    }
    // Folded wings, then the tail: a pale fan with one proud curl, dead centre.
    ctx.strokeStyle = '#9ed3c6'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 84, -6); ctx.quadraticCurveTo(s * 78, 46, s * 46, 72); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s * 66, 2); ctx.quadraticCurveTo(s * 62, 36, s * 42, 52); ctx.stroke(); }
    for (const a of [-0.62, 0.62, -0.32, 0.32, 0]) { ctx.save(); ctx.translate(0, 58); ctx.rotate(a); egg(0, -44, 15, 46, '#f6e7c6'); ctx.strokeStyle = '#c99a55'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, -66); ctx.stroke(); ctx.restore(); }
    ctx.strokeStyle = '#f6e7c6'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(2, -20); ctx.bezierCurveTo(0, -60, 42, -62, 38, -36); ctx.bezierCurveTo(36, -24, 20, -28, 24, -40); ctx.stroke();
    ctx.restore();
  }

  /** Barley sprig that closes the line on the right. */
  private sprig(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number): void {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.lineCap = 'round';
    for (const [o, stem, ear] of [[7, '#e7cf9a', '#e7cf9a'], [0, '#5f7440', '#d08f27']] as const) {
      ctx.save(); ctx.translate(o, o);
      for (const a of [-0.42, 0, 0.42]) {
        ctx.save(); ctx.translate(0, 96); ctx.rotate(a);
        ctx.strokeStyle = stem; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(a * 20, -60, 0, -120); ctx.stroke();
        ctx.fillStyle = ear;
        for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 9, -104 - i * 15, 7, 11, s * 0.5, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.ellipse(0, -184, 6, 12, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** Dry-brush scuffs that let the wood through. */
  private wear(ctx: CanvasRenderingContext2D, rng: Rng, y0: number, W: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out'; ctx.lineCap = 'round'; ctx.strokeStyle = '#000';
    ctx.beginPath(); ctx.rect(0, y0, W, H); ctx.clip();
    for (let i = 0; i < 230; i++) {
      const x = rng.next() * W, y = y0 + rng.next() * H, l = rng.range(14, 90);
      ctx.globalAlpha = rng.range(0.08, 0.4); ctx.lineWidth = rng.range(0.8, 2.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + rng.range(-2, 2)); ctx.stroke();
    }
    ctx.restore();
  }

  dispose(): void {
    for (const c of this.group.children) (c as THREE.Mesh).geometry.dispose();
    this.mat.dispose(); this.tex.dispose();
  }
}
