// "Nobody Here But Us": a 32-bar waltz in D minor for banjo and tuba.
// Each bar is six eighths, written as note.length; r is a rest. The tune sneaks up on the fifth by
// semitones (G#-A, C#-D), which is what makes it sound as though it were hiding something.
import { Rng } from '../../shared/math.ts';
import type { Extra } from './bank.ts';

export type Mood = 'menu' | 'results';
/** t in beats from the start of the chorus; len (beats) only matters to the tuba, strings ring as long as they like. */
export interface Note { t: number; inst: Extra; midi: number; vel: number; len: number }
export const BARS = 32, BEATS = BARS * 3;
export const TEMPO: Record<Mood, number> = { menu: 114, results: 138 };

const A1 = ['D5.2 r.1 A4.1 D5.1 F5.1', 'E5.2 D5.2 r.2', 'C#5.2 r.1 A4.1 C#5.1 E5.1', 'G5.2 F5.1 E5.1 r.2', 'G#4.1 A4.3 r.2', 'Bb4.1 A4.1 G4.1 E4.1 r.2', 'F4.2 A4.2 D5.2', 'D5.3 r.3'];
const A2 = ['D5.2 r.1 A4.1 D5.1 F5.1', 'A5.2 F5.2 r.2', 'Bb4.2 r.1 G4.1 Bb4.1 D5.1', 'G5.2 D5.2 r.2', 'C#5.1 D5.1 C#5.1 A4.1 G4.1 E4.1', 'r.2 G#4.1 A4.1 r.2', 'D5.2 A4.2 F4.2', 'D4.3 r.3'];
const B = ['C5.2 A4.1 C5.1 F5.2', 'E5.2 C5.1 Bb4.1 G4.2', 'Bb4.2 G4.1 Bb4.1 E5.2', 'F5.2 C5.2 r.2', 'D5.2 Bb4.1 D5.1 G5.2', 'F5.2 D5.1 A4.1 r.2', 'E5.1 r.1 G#4.1 B4.1 E5.1 r.1', 'C#5.2 r.4'];
// Last eight: the tuba gets an idea, the banjo only answers. Bar 31 is silence, on purpose.
const A3 = ['r.6', 'r.2 A4.1 D5.1 F5.2', 'r.6', 'r.2 E5.1 G5.1 E5.2', 'r.6', 'r.2 C#5.1 E5.1 A4.2', 'r.6', 'r.4 D6.2'];
const LOW = ['D2.2 F2.2 A2.2', 'D3.2 r.4', 'C#2.2 E2.2 A2.2', 'C#3.2 r.4', 'G2.2 Bb2.2 D3.2', 'A2.2 G#2.1 A2.3', 'r.6', 'D2.2 r.2 D2.2'];

const CHORDS = [
  'Dm', 'Dm', 'A7', 'A7', 'A7', 'A7', 'Dm', 'Dm', 'Dm', 'Dm', 'Gm', 'Gm', 'A7', 'A7', 'Dm', 'Dm',
  'F', 'C7', 'C7', 'F', 'Gm', 'Dm', 'E7', 'A7', 'Dm', 'Dm', 'A7', 'A7', 'Gm', 'A7', 'Dm', 'Dm',
] as const;
/** [bass on one, bass on the other bar, chord tones] */
const VOICING: Record<(typeof CHORDS)[number], readonly [number, number, readonly number[]]> = {
  Dm: [38, 33, [62, 65, 69]], A7: [33, 40, [61, 64, 67]], Gm: [43, 38, [62, 67, 70]], F: [41, 36, [60, 65, 69]], C7: [36, 43, [60, 64, 70]], E7: [40, 35, [59, 62, 68]],
};
const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
/** The results screen plays it in the major, as if nothing had happened. */
const brighten = (m: number): number => (m % 12 === 5 || m % 12 === 10 || m % 12 === 0 ? m + 1 : m);

/** t in beats, len in eighths. */
export function parse(bar: string, size = 6): { t: number; midi: number; len: number }[] {
  const out: { t: number; midi: number; len: number }[] = [];
  let e = 0;
  for (const tok of bar.split(' ')) {
    const [n, l] = tok.split('.'), len = Number(l);
    if (n !== 'r') out.push({ t: e / 2, midi: PC[n.slice(0, -1)] + 12 * (Number(n.slice(-1)) + 1), len });
    e += len;
  }
  if (e !== size) throw new Error(`bar of ${e} eighths: ${bar}`);
  return out;
}

/** One chorus. Later passes thin out, ornament and re-dress the same tune. */
export function chorus(pass: number, mood: Mood): Note[] {
  const r = new Rng(pass * 977 + (mood === 'menu' ? 1 : 2)), out: Note[] = [];
  const tone = mood === 'results' ? brighten : (m: number): number => m;
  const put = (t: number, inst: Extra, midi: number, vel: number, len = 1): void => {
    // Late off-beats give the limp; a few milliseconds of slop keep it from sounding typed.
    const off = t % 1 > 0.4 ? 0.09 : 0;
    out.push({ t: Math.max(0, t + off + r.range(-0.012, 0.016)), inst, midi, vel: vel * r.range(0.88, 1.06), len });
  };
  const tune = [...A1, ...A2, ...B, ...A3], sparse = pass % 2 === 1;
  for (let b = 0; b < BARS; b++) {
    const at = b * 3, [bass, alt, chord] = VOICING[CHORDS[b]], last = b >= 24, inB = b >= 16 && b < 24;
    // Every other pass the banjo sits out the answers in the first phrase and lets the tuba think.
    const silent = sparse && b < 8 && b % 4 === 3;
    if (!silent) {
      for (const n of parse(tune[b])) {
        const accent = n.t === 0 ? 0.8 : n.t % 1 === 0 ? 0.66 : 0.54, up = sparse && inB ? 12 : 0, midi = tone(n.midi) + (n.midi + up <= 88 ? up : 0);
        if (n.len >= 2 && r.chance(0.16)) put(Math.max(0, at + n.t - 0.1), 'banjo', midi - 1, 0.3);
        put(at + n.t, 'banjo', midi, accent * (up ? 0.8 : 1));
      }
    }
    if (last) { for (const n of parse(LOW[b - 24])) put(at + n.t, 'tuba', tone(n.midi), 0.85, n.len / 2 * 0.86); }
    else if (b === 23) { put(at, 'tuba', 33, 0.8); put(at + 1, 'tuba', 35, 0.6); put(at + 2, 'tuba', 37, 0.7); }
    else put(at, 'tuba', tone(b % 2 ? alt : bass), 0.82, 0.8);
    const rest = b === 23 || b === 30 || (last && b % 2 === 0) || (sparse && b < 4);
    if (!rest) {
      for (const beat of [1, 2]) {
        if (beat === 2 && (b % 4 === 3 || r.chance(0.12))) continue;
        // Leave the G# alone: a chord under it turns the joke into a mistake.
        if (beat === 1 && (b === 13 || b === 29)) continue;
        chord.forEach((m, i) => put(at + beat + i * 0.02, 'banjoSoft', tone(m), beat === 1 ? 0.42 : 0.34));
      }
    }
    if (b % 8 === 3 || (b % 8 === 7 && !last)) put(at + 2, 'block', r.int(2), 0.5);
    if (b === 31) { put(at + 1, 'block', 0, 0.45); put(at + 1.5, 'block', 1, 0.5); }
    if (b === 15 || (sparse && b === 5)) put(at + 1, 'jawHarp', 0, 0.5);
    if (b === 28 && !sparse) put(at, 'jawHarp', 1, 0.4);
  }
  return out.sort((a, b) => a.t - b.t);
}
