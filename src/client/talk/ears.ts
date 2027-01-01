// Everybody else's voices: one decoder, one store and one fader per person, all in the middle of the head.
// A voice that came from a direction would point at an animal.
import { CH, RATE, type Channel, type Spoken } from '../../shared/voice.ts';
import { Jitter } from './signal.ts';

export const canListen = (): boolean => typeof AudioDecoder !== 'undefined' && typeof AudioContext !== 'undefined';
/** A mouth counts as open for this long after its last frame (ms). */
const LINGER = 260;

interface Mouth { dec: AudioDecoder; jit: Jitter; gain: GainNode; queue: { seq: number; start: boolean }[]; ch: Channel; at: number; vol: number }

export class Ears {
  private readonly ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE });
  private readonly out: GainNode; private readonly ways = new Map<Channel, AudioNode>();
  private readonly mouths = new Map<number, Mouth>();
  /** Frames played, for the tests. */
  played = 0;

  constructor(volume: number) {
    const c = this.ctx, lim = c.createDynamicsCompressor();
    // Eight friends laughing at once.
    lim.threshold.value = -14; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.2; lim.connect(c.destination);
    this.out = c.createGain(); this.out.gain.value = volume; this.out.connect(lim);
    this.ways.set(CH.open, this.out); this.ways.set(CH.team, this.out);
    this.ways.set(CH.ghost, this.grave()); this.ways.set(CH.horn, this.horn());
    for (const ev of ['pointerdown', 'keydown'] as const) addEventListener(ev, this.wake, { capture: true, passive: true });
    this.wake();
  }
  private readonly wake = (): void => { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { /* the next gesture */ }); };

  /** A megaphone: no bass, no treble, too much of the middle, and the barn answers. */
  private horn(): AudioNode {
    const c = this.ctx, hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), drive = c.createGain(), clip = c.createWaveShaper(), echo = c.createDelay(0.5), back = c.createGain(), mix = c.createGain(), curve = new Float32Array(1025);
    hp.type = 'highpass'; hp.frequency.value = 520; hp.Q.value = 0.9; lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 1.1; drive.gain.value = 3.2;
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 512 - 1) * 2.4) * 0.72;
    clip.curve = curve; echo.delayTime.value = 0.17; back.gain.value = 0.24; mix.gain.value = 0.8;
    hp.connect(lp).connect(drive).connect(clip).connect(mix).connect(this.out); mix.connect(echo).connect(back).connect(this.out);
    return hp;
  }
  /** The dead sound a little further away. */
  private grave(): AudioNode {
    const c = this.ctx, lp = c.createBiquadFilter(), a = c.createDelay(0.2), b = c.createGain(), loop = c.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 3600; a.delayTime.value = 0.083; b.gain.value = 0.3; loop.gain.value = 0.35;
    lp.connect(this.out); lp.connect(a).connect(b).connect(this.out); a.connect(loop).connect(a);
    return lp;
  }

  volume(v: number): void { this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  /** 0 = muted, 1 = as it comes, up to 2. */
  level(seat: number, v: number): void { const m = this.mouths.get(seat); if (m && m.vol !== v) { m.vol = v; m.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04); } }

  hear(s: Spoken, vol: number, now: number): void {
    let m = this.mouths.get(s.seat);
    if (!m || m.dec.state === 'closed') { m = this.mouth(s, vol); this.mouths.set(s.seat, m); }
    if (m.ch !== s.ch) { m.gain.disconnect(); m.gain.connect(this.ways.get(s.ch) ?? this.out); m.ch = s.ch; }
    this.level(s.seat, vol); m.at = now;
    // Muted people are not worth the arithmetic.
    if (vol <= 0) return;
    m.queue.push({ seq: s.seq, start: s.start });
    try { m.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: s.seq * 20_000, data: s.sound })); } catch { m.queue.pop(); }
  }
  private mouth(s: Spoken, vol: number): Mouth {
    const gain = this.ctx.createGain(); gain.gain.value = vol; gain.connect(this.ways.get(s.ch) ?? this.out);
    const m: Mouth = { gain, jit: new Jitter(), queue: [], ch: s.ch, at: 0, vol, dec: new AudioDecoder({ output: (d) => this.play(m, d), error: (e) => { console.warn('voice decoder', e); m.queue.length = 0; } }) };
    m.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
    return m;
  }
  private play(m: Mouth, d: AudioData): void {
    const q = m.queue.shift(), n = d.numberOfFrames;
    if (q && this.ctx.state === 'running') {
      const at = m.jit.take(this.ctx.currentTime, q.seq, q.start);
      if (at !== null) {
        const buf = this.ctx.createBuffer(1, n, d.sampleRate), src = this.ctx.createBufferSource();
        d.copyTo(buf.getChannelData(0), { planeIndex: 0, format: 'f32-planar' });
        src.buffer = buf; src.connect(m.gain); src.start(at); this.played++;
      }
    }
    d.close();
  }

  /** Who is speaking right now, and how it gets here. */
  speaking(now: number): Map<number, Channel> { const out = new Map<number, Channel>(); for (const [seat, m] of this.mouths) if (now - m.at < LINGER) out.set(seat, m.ch); return out; }
  forget(seats: ReadonlySet<number>): void { for (const [n, m] of this.mouths) if (!seats.has(n)) { if (m.dec.state !== 'closed') m.dec.close(); m.gain.disconnect(); this.mouths.delete(n); } }
  close(): void { this.forget(new Set()); for (const ev of ['pointerdown', 'keydown'] as const) removeEventListener(ev, this.wake, { capture: true }); this.ctx.close().catch(() => { /* already */ }); }
}
