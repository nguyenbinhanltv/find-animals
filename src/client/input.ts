// Keyboard and mouse, including pointer lock. Turns hardware into intent; knows nothing about rules.
export class Input {
  readonly keys = new Set<string>();
  /** Latched until the next simulation step so quick taps are never lost. */
  private taps = new Set<string>();
  aim = false; private shot = false; private steady = false;
  dx = 0; dy = 0;
  locked = false; drag = false;
  /** Play-tests in a window that cannot hold the pointer. */
  pretend = false;
  /** UI has the keyboard. */
  muted: () => boolean = () => false;
  /** `lost`: the key was not let go, the window lost it. */
  onKey: (code: string, down: boolean, lost?: boolean) => void = () => {};
  onLock: (on: boolean) => void = () => {};
  onGesture: () => void = () => {};
  onCanvas: () => void = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      this.onGesture();
      if (this.muted() || e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey) return;
      if (['Space', 'Tab', 'Quote', 'Slash'].includes(e.code) && document.activeElement === document.body) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code); this.taps.add(e.code); this.onKey(e.code, true);
    });
    addEventListener('keyup', (e) => { if (this.keys.delete(e.code)) this.onKey(e.code, false); });
    addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    canvas.addEventListener('mousedown', (e) => {
      this.onGesture();
      if (e.button === 2) this.aim = true;
      if (e.button === 0) { if (this.locked || this.pretend) { this.shot = true; this.steady = this.aim; } else { this.drag = true; this.onCanvas(); } }
    });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.aim = false; if (e.button === 0) this.drag = false; });
    addEventListener('contextmenu', (e) => { if (e.target === canvas || this.locked) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.drag) return;
      // Some browsers emit a huge bogus delta right after locking.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.dx += e.movementX; this.dy += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.aim = false; this.shot = false; }
      this.onLock(this.locked);
    });
  }
  private release(): void { for (const k of [...this.keys]) { this.keys.delete(k); this.onKey(k, false, true); } this.taps.clear(); this.aim = this.shot = this.drag = false; }

  lock(): void {
    // A play-test must not take hold of the mouse of whoever is working on this machine.
    if (this.pretend || this.locked || !this.canvas.requestPointerLock) return;
    // Raw input where supported; plain lock otherwise. Rejections (too soon after Esc) leave the curtain up.
    const p = this.canvas.requestPointerLock({ unadjustedMovement: true }) as unknown as Promise<void> | undefined;
    p?.catch?.((e: DOMException) => { if (e.name === 'NotSupportedError') void (this.canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); });
  }
  unlock(): void { if (document.pointerLockElement) document.exitPointerLock(); }

  held(...codes: string[]): boolean { if (this.muted()) return false; for (const c of codes) if (this.keys.has(c) || this.taps.has(c)) return true; return false; }
  /** Call after each simulation step. */
  stepped(): void { this.taps.clear(); this.shot = false; }
  get shooting(): boolean { return this.shot; }
  /** Pressed while aiming; still counts if the right button is let go in the same breath. */
  get fired(): boolean { return this.shot && this.steady; }
  motion(): [number, number] { const m: [number, number] = [this.dx, this.dy]; this.dx = this.dy = 0; return m; }
}
