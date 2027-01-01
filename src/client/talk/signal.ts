// The arithmetic of talking: cutting sound into frames, noticing speech, and choosing when to play what arrived.
// No browser in here, so all of it can be tested.
import { FRAME, FRAME_MS, RATE } from '../../shared/voice.ts';

/** Takes sound in any size and rate and hands out frames of exactly 20 ms at 48 kHz. */
export class Framer {
  private readonly out = new Float32Array(FRAME);
  private n = 0; private at = 0; private last = 0;
  private readonly step: number;
  constructor(rate: number, private readonly emit: (frame: Float32Array<ArrayBuffer>) => void) { this.step = rate / RATE; }
  push(x: Float32Array): void {
    if (this.step === 1) { for (const v of x) this.put(v); return; }
    // Straight lines between samples: speech has nothing up there that would mind.
    while (this.at < x.length) { const i = Math.floor(this.at), k = this.at - i, a = i ? x[i - 1] : this.last; this.put(a + (x[i] - a) * k); this.at += this.step; }
    this.at -= x.length; this.last = x[x.length - 1] ?? this.last;
  }
  private put(v: number): void { this.out[this.n++] = v; if (this.n === FRAME) { this.n = 0; this.emit(this.out.slice()); } }
}

export const loudness = (x: Float32Array): number => { let s = 0; for (const v of x) s += v * v; return 10 * Math.log10(s / x.length + 1e-10); };

/** Is somebody speaking? Louder than the room usually is, for longer than a click. */
export class Speech {
  /** What the room sounds like with nobody talking, in dBFS: the quietest moment of the last three seconds. People who talk breathe; fans do not. */
  floor = -60; private loud = 0; private hold = 0;
  private readonly lows = [0, 0, 0]; private n = 0;
  constructor(private readonly tail = 400) {}
  hear(db: number): boolean {
    if (this.n++ % 50 === 0) { this.lows.shift(); this.lows.push(0); }
    this.lows[2] = Math.min(this.lows[2], db);
    // Not above -36: a long note is still somebody singing.
    this.floor = Math.max(-75, Math.min(-36, ...this.lows));
    this.loud = db > Math.max(this.floor + 9, -52) ? this.loud + 1 : 0;
    if (this.loud >= 2) this.hold = this.tail / FRAME_MS; else if (this.hold > 0) this.hold--;
    return this.hold > 0;
  }
  reset(): void { this.loud = this.hold = 0; }
}

/** Seconds. */
const LEAST = 0.06, MOST = 0.2, STEP = FRAME_MS / 1000;
/** This much more than wanted in store, and the excess is thrown away. */
const TOO_LATE = 0.18;

/**
 * When to play a frame. The line is a TCP stream: nothing is lost or reordered, but everything can come late at once.
 * So: keep a little in store, keep more when it was not enough, and catch up by skipping when a jam dissolves.
 */
export class Jitter {
  private next = 0; private seq = -1;
  /** Seconds in store at the start of a sentence. */
  want = LEAST;
  skipped = 0; ran = 0;
  /** `now`, and the answer, on the clock of the loudspeaker. null = do not play this one. */
  take(now: number, seq: number, start: boolean): number | null {
    const gap = this.seq < 0 ? 1 : (seq - this.seq) & 0xffff; this.seq = seq;
    if (start || now - this.next > 1) { if (start && this.next) this.want = Math.max(LEAST, this.want - 0.004); this.next = now + this.want; }
    // Frames the server left out for us are a pause, not a splice.
    else if (gap > 1 && gap < 15) this.next += (gap - 1) * STEP;
    if (this.next < now + 0.004) { this.ran++; this.want = Math.min(MOST, this.want + 0.03); this.next = now + this.want * 0.6; }
    else if (this.next > now + this.want + TOO_LATE) { this.skipped++; return null; }
    const at = this.next; this.next += STEP;
    return at;
  }
}
