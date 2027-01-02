// Fills the sound cache in the background: in a worker when there is one, otherwise in idle slices.
import { ALL_SPECIES, SPECIES_KEYS } from '../../shared/species.ts';
import { BANK, hybridTake, HYBRID_TAKES, NAMES, OF_SEASON, render } from './bank.ts';
import type { SoundName } from './bank.ts';
import { SR } from './dsp.ts';
import type { Job, Made } from './worker.ts';

const id = (name: SoundName, take: number): string => `${name}.${take}`;
/** What the player can hear first comes first. */
const FIRST: readonly SoundName[] = ['uiTick', 'uiOpen', 'uiGood', 'uiBad', 'stamp', 'wind', 'insects', 'banjo', 'banjoSoft', 'tuba', 'block', 'jawHarp', 'countdown', ...SPECIES_KEYS, 'darkroom'];
/** Nothing of this happens in the first half minute of a hunt, so it waits until every change of costume is ready. The tune is the longest job of all. */
const LAST: readonly SoundName[] = ['bow', 'groupShot', 'prank', 'speaker', 'stroke', 'exposure', 'powerOff', 'powerOn', 'crash', 'lid', 'rumble', 'whoosh', 'gale', 'hissOn', 'spray', 'hissOff', 'yap', 'trot', 'feathers', 'saucerIn', 'saucer', 'saucerLift', 'saucerDrop', 'saucerOut', 'onBeat', 'offBeat', 'radio'];
/** Nobody makes snow in summer. fetch() has them made when it is time. */
const LATER: ReadonlySet<SoundName> = new Set(Object.values(OF_SEASON).flat());
/** Short, because what is wanted at once has to wait for whatever is already on its way. */
const IN_FLIGHT = 2;

const takes = (names: readonly SoundName[]): Job[] => names.flatMap((name) => Array.from({ length: BANK[name].takes }, (_, take) => ({ name, take })));

export class Loader {
  /** Synthesis time so far, ms. */
  spent = 0;
  private bufs = new Map<string, AudioBuffer>();
  private queue: Job[] = [];
  private waiting = new Map<string, ((b: AudioBuffer) => void)[]>();
  private worker: Worker | null = null;
  private flying = new Map<string, Job>();
  private idle = false; private begun = false;

  constructor() {
    const line = (names: readonly SoundName[]): void => { this.queue.push(...takes(names)); };
    line([...FIRST, ...NAMES.filter((n) => n !== 'hybrid' && !FIRST.includes(n) && !LAST.includes(n) && !LATER.has(n))]);
    // Ninety changes of costume in two takes would be 33 MB. One take of each lies ready, and heard() swaps it for the other.
    for (const a of ALL_SPECIES) for (const b of ALL_SPECIES) if (a !== b) this.queue.push({ name: 'hybrid', take: hybridTake(a, b, 0) });
    line(LAST);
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
    if (this.flying.has(k)) return;
    const i = this.queue.findIndex((j) => j.name === name && j.take === take);
    if (i >= 0) this.queue.splice(i, 1);
    // Without a worker a change of costume cannot wait for an idle moment: a few milliseconds now, or never.
    if (!this.worker && name === 'hybrid') { this.make({ name, take }); return; }
    this.queue.unshift({ name, take });
    if (this.worker) this.pump(); else this.slice();
  }

  /** A season's own sounds: behind what can be heard at once, ahead of all that can wait. */
  fetch(names: readonly SoundName[]): void {
    let i = 0;
    this.queue.forEach((j, n) => { if (FIRST.includes(j.name)) i = n + 1; });
    this.queue.splice(i, 0, ...takes(names).filter((j) => { const k = id(j.name, j.take); return !this.bufs.has(k) && !this.flying.has(k) && !this.queue.some((q) => q.name === j.name && q.take === j.take); }));
    if (this.worker) this.pump(); else if (this.begun) this.slice();
  }
  /** Gone until next year. Whoever still plays one of them keeps it until they have finished. */
  drop(names: readonly SoundName[]): void {
    for (const j of takes(names)) this.bufs.delete(id(j.name, j.take));
    this.queue = this.queue.filter((j) => !names.includes(j.name) || this.waiting.has(id(j.name, j.take)));
  }

  /** This change has been heard. The next one of its kind will use the other take, so that is what is worth keeping. */
  heard(a: number, b: number, v: number): void {
    const take = hybridTake(a, b, (v + 1) % HYBRID_TAKES);
    this.bufs.delete(id('hybrid', hybridTake(a, b, v)));
    if (this.bufs.has(id('hybrid', take)) || this.flying.has(id('hybrid', take)) || this.queue.some((j) => j.name === 'hybrid' && j.take === take)) return;
    this.queue.push({ name: 'hybrid', take });
    if (this.worker) this.pump(); else this.slice();
  }

  /** Without a worker nothing is rendered until the player has clicked something. */
  start(): void { this.begun = true; if (!this.worker) this.slice(); }

  private pump(): void {
    while (this.worker && this.flying.size < IN_FLIGHT && this.queue.length) {
      const j = this.queue.shift() as Job;
      this.flying.set(id(j.name, j.take), j);
      this.worker.postMessage(j);
    }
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
      if (j) this.make(j);
      this.slice();
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 }); else setTimeout(run, 30);
  }
  private make(j: Job): void { const t0 = performance.now(), ch = render(j.name, j.take); this.store(j, ch, performance.now() - t0); }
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
  /** Which of the takes of this pair. */
  hybrid(a: number, b: number): number {
    const k = `hybrid${a}${b}`, v = ((this.last.get(k) ?? -1) + 1) % HYBRID_TAKES;
    this.last.set(k, v);
    return v;
  }
}
