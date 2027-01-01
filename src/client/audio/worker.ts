// Synthesis thread: takes a name and a take, gives back samples.
import { render } from './bank.ts';
import type { SoundName } from './bank.ts';

export interface Job { name: SoundName; take: number }
export interface Made extends Job { ch: Float32Array<ArrayBuffer>[]; ms: number }

self.onmessage = (e: MessageEvent<Job>): void => {
  const t0 = performance.now(), { name, take } = e.data, ch = render(name, take);
  const out: Made = { name, take, ch, ms: performance.now() - t0 };
  self.postMessage(out, { transfer: ch.map((c) => c.buffer) });
};
