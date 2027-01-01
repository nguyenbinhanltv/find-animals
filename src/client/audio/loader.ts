// Fills the sound cache in the background: in a worker when there is one, otherwise in idle slices.
import { BANK, hybridTake, HYBRID_TAKES, NAMES, render } from './bank.ts';
import type { SoundName } from './bank.ts';
import { SR } from './dsp.ts';
import type { Job, Made } from './worker.ts';

const id = (name: SoundName, take: number): string => `${name}.${take}`;
/** What the player can hear first comes first. */
const FIRST: readonly SoundName[] = ['uiTick', 'uiOpen', 'uiGood', 'uiBad', 'stamp', 'wind', 'insects', 'banjo', 'banjoSoft', 'tuba', 'block', 'jawHarp', 'countdown', 'chicken', 'duck', 'pig', 'goat', 'darkroom'];
const IN_FLIGHT = 3;

export class Loader {
  /** Synthesis time so far, ms. */
  spent = 0;
  private bufs = new Map<string, AudioBuffer>();
  private queue: Job[] = [];
  private waiting = new Map<string, ((b: AudioBuffer) => void)[]>();
  private worker: Worker | null = null;
  private flying = new Map<string, Job>();
  private idle = false;

  constructor() {
    for (const name of [...FIRST, ...NAMES.filter((n) => !FIRST.includes(n))]) {
      for (let take = 0; take < BANK[name].takes; take++) if (name !== 'hybrid' || (take & 3) !== ((take >> 2) & 3)) this.queue.push({ name, take });
    }
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'audio-synth' });
      this.worker.onmessage = (e: MessageEvent<Made>): void => { const m = e.data; this.flying.delete(id(m.name, m.take)); this.store(m, m.ch, m.ms); this.pump(); };
      this.worker.onerror = (): void => this.fallBack();
      this.pump();
    } catch { this.worker = null; }
  }

  get done(): boolean { return this.queue.length === 0 && this.flying.size === 0; }
  get size(): number { return this.bufs.size; }
  get(name: SoundName, take = 0): AudioBuffer | undefined { return this.bufs.get(id(name, take)); }
  has(name: SoundName): boolean { for (let t = 0; t < BANK[name].takes; t++) if (!this.bufs.has(id(name, t))) return false; return true; }

  /** Moves a sound to the front of the queue and reports when it exists. */
  want(name: SoundName, take: number, cb: (b: AudioBuffer) => void): void {
    const k = id(name, take), have = this.bufs.get(k);
    if (have) { cb(have); return; }
    const list = this.waiting.get(k);
    if (list) { list.push(cb); return; }
    this.waiting.set(k, [cb]);
    const i = this.queue.findIndex((j) => j.name === name && j.take === take);
    if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
  }

  /** Without a worker nothing is rendered until the player has clicked something. */
  start(): void { if (!this.worker) this.slice(); }

  private pump(): void {
    while (this.worker && this.flying.size < IN_FLIGHT && this.queue.length) {
      const j = this.queue.shift() as Job;
      this.flying.set(id(j.name, j.take), j);
      this.worker.postMessage(j);
    }
    // Everything is cached: give the thread and its heap back.
    if (this.worker && this.done) { this.worker.terminate(); this.worker = null; }
  }
  private fallBack(): void {
    this.worker?.terminate();
    this.worker = null;
    this.queue.unshift(...this.flying.values());
    this.flying.clear();
    this.slice();
  }
  private slice(): void {
    if (this.idle || !this.queue.length) return;
    this.idle = true;
    const run = (): void => {
      this.idle = false;
      const j = this.queue.shift();
      if (j) { const t0 = performance.now(), ch = render(j.name, j.take); this.store(j, ch, performance.now() - t0); }
      this.slice();
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 }); else setTimeout(run, 30);
  }
  private store(j: Job, ch: Float32Array<ArrayBuffer>[], ms: number): void {
    const b = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: SR }), k = id(j.name, j.take);
    ch.forEach((c, i) => b.copyToChannel(c, i));
    this.bufs.set(k, b);
    this.spent += ms;
    this.waiting.get(k)?.forEach((cb) => cb(b));
    this.waiting.delete(k);
  }
}

/** A take other than the last one, so that nothing repeats back to back. */
export class Shuffle {
  private last = new Map<string, number>();
  take(name: SoundName): number {
    const n = BANK[name].takes, prev = this.last.get(name) ?? -1;
    if (n < 2) return 0;
    let t = Math.floor(Math.random() * (prev < 0 ? n : n - 1));
    if (prev >= 0 && t >= prev) t++;
    this.last.set(name, t);
    return t;
  }
  hybrid(a: number, b: number): number {
    const k = `hybrid${a}${b}`, v = ((this.last.get(k) ?? -1) + 1) % HYBRID_TAKES;
    this.last.set(k, v);
    return hybridTake(a, b, v);
  }
}
