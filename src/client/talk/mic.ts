// From the microphone to packets worth sending.
import { BITRATE, FRAME_MS, RATE } from '../../shared/voice.ts';
import { Framer, loudness, Speech } from './signal.ts';

const WORKLET = `registerProcessor('ld-mic', class extends AudioWorkletProcessor {
  process(inputs) { const x = inputs[0][0]; if (x) this.port.postMessage(x.slice()); return true; }
});`;
/** Frames kept from before somebody was noticed to speak, so that words keep their first letter. */
const BEFORE = 4;

export const canTalk = (): boolean => typeof AudioEncoder !== 'undefined' && typeof AudioWorkletNode !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export class Mic {
  /** 0..1, for the little meter. */
  level = 0;
  /** Is this frame on its way to somebody? */
  live = false;
  private ctx: AudioContext | null = null; private stream: MediaStream | null = null; private enc: AudioEncoder | null = null;
  private readonly speech = new Speech(); private early: Float32Array<ArrayBuffer>[] = [];
  private t = 0; private startAt = -1;
  private gone = false;

  /**
   * `gate`: what the keys and the rules say. 'auto' lets the voice itself decide.
   * `send`: one encoded frame, and whether it opens a sentence.
   */
  constructor(private readonly gate: () => 'on' | 'auto' | 'off', private readonly send: (sound: Uint8Array, start: boolean) => void, private readonly lost: () => void) {}

  /** Asks for the microphone. Throws what the browser throws. */
  async open(): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (this.gone) { for (const t of stream.getTracks()) t.stop(); return; }
    this.stream = stream;
    for (const t of stream.getTracks()) t.addEventListener('ended', () => { if (!this.gone) this.lost(); });
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (this.gone) return;
    const framer = new Framer(ctx.sampleRate, (f) => this.frame(f)), node = new AudioWorkletNode(ctx, 'ld-mic', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
    node.port.onmessage = (e) => framer.push(e.data as Float32Array);
    // Nothing is played back; the connection only keeps the browser pulling.
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
    await ctx.resume().catch(() => { /* the next gesture */ });
  }

  private encoder(): AudioEncoder {
    if (this.enc?.state === 'configured') return this.enc;
    const e = (this.enc = new AudioEncoder({
      output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); const start = this.startAt >= 0 && c.timestamp >= this.startAt; if (start) this.startAt = -1; this.send(b, start); },
      error: (x) => console.warn('voice encoder', x),
    }));
    // Browsers that do not know the last two lines skip them.
    e.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: BITRATE, opus: { frameDuration: FRAME_MS * 1000, application: 'voip', signal: 'voice' } } as AudioEncoderConfig);
    return e;
  }

  private frame(x: Float32Array<ArrayBuffer>): void {
    if (this.gone) return;
    const db = loudness(x), heard = this.speech.hear(db), gate = this.gate(), on = gate === 'on' || (gate === 'auto' && heard);
    this.level += (Math.max(0, Math.min(1, (db + 58) / 46)) - this.level) * 0.35;
    if (!on) { this.live = false; this.early.push(x); if (this.early.length > BEFORE) this.early.shift(); return; }
    if (!this.live) {
      this.live = true; this.startAt = this.t;
      // A key marks the beginning by itself.
      if (gate === 'auto') for (const y of this.early) this.encode(y);
      this.early.length = 0;
    }
    this.encode(x);
  }
  private encode(x: Float32Array<ArrayBuffer>): void {
    const e = this.encoder();
    // A machine this far behind has other worries.
    if (e.encodeQueueSize > 25) return;
    const d = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: x.length, numberOfChannels: 1, timestamp: this.t, data: x });
    this.t += FRAME_MS * 1000; e.encode(d); d.close();
  }

  close(): void {
    this.gone = true; this.live = false; this.level = 0;
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    if (this.enc && this.enc.state !== 'closed') this.enc.close();
    this.ctx?.close().catch(() => { /* already */ });
    this.stream = null; this.enc = null; this.ctx = null;
  }
}
