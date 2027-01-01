// Bench for the audio engine: every sound on a button, all ninety changes of costume in a table,
// a source that can be dragged or sent walking, scene switching, the country station with a clock
// that can be knocked, and a spectrogram of whatever was played last.
import { createAudio } from '../src/client/audio.ts';
import { Engine } from '../src/client/audio/engine.ts';
import { BANK, hybridTake, NAMES, TAPE } from '../src/client/audio/bank.ts';
import type { SoundName } from '../src/client/audio/bank.ts';
import { BAR, BARS, BEAT, TUNE } from '../src/client/audio/country.ts';
import { loudness, peakOf } from '../src/client/audio/dsp.ts';
import { Music } from '../src/client/audio/music.ts';
import { RANGE } from '../src/client/audio/ranges.ts';
import type { AudioScene, Sfx } from '../src/client/contracts.ts';
import { ALL_SPECIES, SPECIES_KEYS } from '../src/shared/species.ts';

const audio = createAudio() as Engine;
Object.assign(window, { audio, Music, RANGE, NAMES, hybridTake, loudness, peakOf });
const $ = <E extends HTMLElement>(id: string): E => document.getElementById(id) as E;
const button = (to: HTMLElement, text: string, fn: (b: HTMLButtonElement) => void, title = ''): void => {
  const b = document.createElement('button');
  b.textContent = text; b.title = title;
  b.onclick = (): void => { audio.unlock(); fn(b); };
  to.append(b);
};
const src = { x: -3, z: 4 }, param = { voice: 0.5, yaw: 0, gain: 1, zoom: 5.5 };
let flat = false;

// ---------------------------------------------------------------- buttons
const draw = (name: SoundName, take: number): void => {
  const b = audio.bank.get(name, take);
  if (b) spectrogram(b.getChannelData(0), `${name}.${take}`, name in RANGE ? `full to ${RANGE[name as Sfx].carry} m, gone at ${RANGE[name as Sfx].gone} m` : '');
};
const at = (): { x?: number; z?: number } => (flat ? {} : { x: src.x, z: src.z });
for (const s of ['menu', 'yard', 'darkroom', 'results', 'off'] as AudioScene[]) button($('scenes'), s, (b) => {
  audio.scene(s);
  for (const k of $('scenes').children) k.setAttribute('aria-pressed', String(k === b));
});
const loops = ['cart', 'bike', 'wagon', 'jamWhirr', 'water', 'saucer', 'spray', 'wind', 'pant'] as const, on = new Set<(typeof loops)[number]>();
const GROUPS: readonly (readonly [string, readonly Sfx[]])[] = [
  ['Calls', SPECIES_KEYS],
  ['Acts', ['peck', 'scratch', 'preen', 'dip', 'root', 'roll', 'chew', 'thump', 'hiss', 'shake', 'cud', 'gulp', 'pant', 'lap', 'lick', 'nibble', 'sniff', 'startle', 'growl', 'sneeze', 'burrow']],
  ['Feet, wings, water', ['hoof', 'pad', 'boots', 'flap', 'splash', 'swim', 'squelch', 'skid']],
  ['Work, one stroke', ['gnaw', 'dig', 'shove', 'creak']],
  ['Jobs done', ['egg', 'pluck', 'snap', 'topple', 'jingle', 'latch', 'bubbles', 'heap', 'groan']],
  ['About the farm', ['ring', 'bell', 'whistle', 'flash', 'knock', 'mend', 'mount', 'ladder', 'bikeBell', 'grain', 'spill', 'burst', 'hay']],
  ['The camera', ['shutter', 'printOk', 'printBad', 'jam', 'fixed', 'focusTick', 'focusLock', 'dry', 'caught']],
  ['The whole yard, flat', ['speaker', 'stroke', 'exposure', 'powerOff', 'powerOn', 'lid', 'rumble', 'whoosh', 'prank', 'onBeat', 'offBeat']],
  ['The whole yard, somewhere', ['saucerIn', 'saucerLift', 'saucerDrop', 'saucerOut', 'yap', 'feathers', 'hissOn', 'hissOff', 'crash', 'bow', 'groupShot']],
  ['Flat', ['choreStep', 'choreDone', 'barUp', 'uiTick', 'uiOpen', 'uiGood', 'uiBad', 'countdown', 'stamp', 'win', 'lose']],
];
/** What the place makes by itself: not on the game's list of sounds, so straight to the loudspeaker. */
const internal = ['wind', 'insects', 'darkroom', 'banjo', 'banjoSoft', 'tuba', 'jawHarp', 'block', 'bird', 'cow', 'vane', 'drip'] as const;
const group = (title: string): HTMLElement => { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = title; $('shots').append(h, d); return d; };
const known = new Set<string>(['hybrid', 'radio', ...Object.values(TAPE), ...internal, ...GROUPS.flatMap(([, l]) => l)]), rest = NAMES.filter((n) => !known.has(n)) as Sfx[], turn = new Map<string, number>();
for (const [title, list] of [...GROUPS, ...(rest.length ? [['Not sorted yet', rest] as const] : [])]) {
  const d = group(title);
  for (const n of list) button(d, n, () => { audio.play(n, { ...(/flat/i.test(title) ? {} : at()), voice: param.voice, gain: param.gain }); draw(n, 0); }, `${BANK[n].takes} takes, ${BANK[n].lufs} LUFS, gone at ${RANGE[n].gone} m`);
}
const raw = group('The place itself, one take after another');
for (const n of internal) button(raw, n, () => {
  const take = turn.get(n) ?? 0, b = audio.bank.get(n, take), ctx = audio.probe.ctx;
  turn.set(n, (take + 1) % BANK[n].takes);
  if (b && ctx) { const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); draw(n, take); }
});
for (const a of ALL_SPECIES) {
  const row = document.createElement('tr'), th = document.createElement('th');
  th.textContent = SPECIES_KEYS[a]; row.append(th);
  for (const b of ALL_SPECIES) {
    const td = document.createElement('td');
    // The take that was heard is thrown away at once, so the picture has to come first.
    if (a !== b) button(td, SPECIES_KEYS[b], () => { draw('hybrid', hybridTake(a, b, 0)); draw('hybrid', hybridTake(a, b, 1)); audio.play('hybrid', { ...at(), a, b, gain: param.gain }); });
    row.append(td);
  }
  $('hybrids').append(row);
}
for (const l of loops) button($('loops'), l, (b) => { if (on.has(l)) on.delete(l); else { on.add(l); draw(TAPE[l], 0); } b.setAttribute('aria-pressed', String(on.has(l))); });

// ---------------------------------------------------------------- the country station
/** When its first beat was, by the clock on the wall; what has been done to that clock, and since when it stands. */
const show = { from: 0, stood: 0 };
const radioAt = (now: number): number | null => { const t = show.from ? ((show.stood || now) - show.from) / 1000 : null; return t !== null && t > TUNE ? null : t; };
const since = (s: number) => (): void => { Object.assign(show, { from: performance.now() - s * 1000, stood: 0 }); draw('radio', 0); };
button($('radio'), 'play', since(0)); button($('radio'), 'late, from bar 4', since(3 * BAR + 0.4)); button($('radio'), 'off', () => { show.from = 0; });
for (const ms of [40, 120, -400]) button($('radio'), `${ms > 0 ? '+' : ''}${ms} ms`, () => { show.from -= ms; }, 'Knocks the clock. Below 60 ms nothing should happen.');
button($('radio'), 'stand still', (b) => { const now = performance.now(); if (show.stood) { show.from += now - show.stood; show.stood = 0; } else show.stood = now; b.setAttribute('aria-pressed', String(!!show.stood)); });
/** Press on the "one" and find out. */
addEventListener('keydown', (e) => { const t = radioAt(performance.now()); if (e.code !== 'Space' || t === null) return; e.preventDefault(); const off = ((t + BAR / 2) % BAR) - BAR / 2; audio.play(Math.abs(off) < 0.15 ? 'onBeat' : 'offBeat'); $('beat').dataset.off = `${off > 0 ? 'late' : 'early'} by ${Math.abs(off * 1000).toFixed(0)} ms`; });

const vol = { master: 0.8, sfx: 1, ambience: 0.8, music: 0.6 };
const slider = (name: string, min: number, max: number, v: number, fn: (v: number) => void): void => {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output');
  Object.assign(i, { type: 'range', min: String(min), max: String(max), step: '0.01', value: String(v) });
  o.textContent = v.toFixed(2);
  i.oninput = (): void => { o.textContent = Number(i.value).toFixed(2); fn(Number(i.value)); };
  l.append(name, i, o); $('sliders').append(l);
};
for (const k of ['master', 'sfx', 'ambience', 'music'] as const) slider(k, 0, 1, vol[k], (v) => { vol[k] = v; audio.volumes(vol); });
slider('voice', 0, 1, 0.5, (v) => { param.voice = v; });
slider('gain', 0, 2, 1, (v) => { param.gain = v; });
slider('yaw', -3.14, 3.14, 0, (v) => { param.yaw = v; });
slider('map, px/m', 1.1, 8, param.zoom, (v) => { param.zoom = v; });
$<HTMLInputElement>('flat').onchange = (e): void => { flat = (e.target as HTMLInputElement).checked; };

// ---------------------------------------------------------------- map: listener in the middle, +Z up, so -X is on the right
const map = $<HTMLCanvasElement>('map');
map.onpointerdown = map.onpointermove = (e): void => { if (e.buttons) { src.x = -(e.offsetX - 210) / param.zoom; src.z = -(e.offsetY - 150) / param.zoom; } };
function paintMap(): void {
  const g = map.getContext('2d')!, M = param.zoom;
  g.clearRect(0, 0, 420, 300); g.save(); g.translate(210, 150);
  g.strokeStyle = '#3b2a1c44'; g.fillStyle = '#3b2a1c'; g.font = '11px sans-serif';
  for (const d of [8, 16, 30, 60, 96]) { g.beginPath(); g.arc(0, 0, d * M, 0, 7); g.stroke(); g.fillText(`${d} m`, 2, -d * M + 11); }
  g.save(); g.rotate(-param.yaw); g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 7); g.lineTo(-7, 7); g.fill(); g.restore();
  g.fillStyle = '#a8402f'; g.beginPath(); g.arc(-src.x * M, -src.z * M, 6, 0, 7); g.fill(); g.restore();
}

// ---------------------------------------------------------------- spectrogram
function spectrogram(x: Float32Array, title: string, note: string): void {
  const c = $<HTMLCanvasElement>('spec'), g = c.getContext('2d')!, N = 1024, W = c.width, H = c.height - 50, img = g.createImageData(W, H), top = 7000 / 44100 * N;
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let px = 0; px < W; px++) {
    const o = Math.floor(px / W * x.length) - N / 2;
    for (let i = 0; i < N; i++) { re[i] = (x[o + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; }
    fft(re, im);
    for (let y = 0; y < H; y++) {
      const k = Math.floor((1 - y / H) * top), v = Math.max(0, Math.min(1, (20 * Math.log10(Math.hypot(re[k], im[k]) + 1e-6) + 45) / 75)), j = (y * W + px) * 4;
      img.data[j] = 29 + 226 * v; img.data[j + 1] = 20 + 200 * v * v; img.data[j + 2] = 16 + 150 * v ** 4; img.data[j + 3] = 255;
    }
  }
  g.clearRect(0, 0, W, c.height); g.putImageData(img, 0, 0);
  g.fillStyle = '#e9b44c';
  for (let px = 0; px < W; px++) { let p = 0; for (let i = Math.floor(px / W * x.length), e = Math.min(x.length, i + x.length / W); i < e; i++) p = Math.max(p, Math.abs(x[i])); g.fillRect(px, H + 25 - p * 24, 1, p * 48 + 1); }
  g.fillStyle = '#fff3da'; g.font = '20px sans-serif'; g.fillText(`${title}   ${(x.length / 44100).toFixed(2)} s   ${loudness(x as Float32Array<ArrayBuffer>).toFixed(1)} LUFS   peak ${peakOf(x as Float32Array<ArrayBuffer>).toFixed(2)}   ${note}`, 10, 24);
}
function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= n; len <<= 1) for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
    const a = -2 * Math.PI * k / len, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + len / 2, tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c;
    re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
  }
}

// ---------------------------------------------------------------- frame
let meter: AnalyserNode | null = null, hold = 0;
const wave = new Float32Array(2048);
function frame(t: number): void {
  requestAnimationFrame(frame);
  if ($<HTMLInputElement>('walk').checked) { const a = t / 1600, d = 9 + 7 * Math.sin(t / 5200); src.x = Math.sin(a) * d; src.z = Math.cos(a) * d; }
  audio.listener(0, 1.5, 0, param.yaw);
  for (const l of loops) if (on.has(l) || audio.probe.ctx) audio.loop(l, l, src.x, 0.5, src.z, on.has(l) ? param.gain : 0);
  const tune = radioAt(performance.now());
  audio.radio(tune);
  $('beat').textContent = tune === null ? 'Space bar: nod on the one.' : `bar ${Math.floor(tune / BAR) + 1} of ${BARS}   ${[0, 1, 2, 3].map((q) => (Math.floor(tune / BEAT) % 4 === q ? (q ? '●' : '◆') : '·')).join(' ')}   ${$('beat').dataset.off ?? ''}`;
  paintMap();
  const p = audio.probe;
  if (p.ctx && p.out && !meter) { meter = p.ctx.createAnalyser(); meter.fftSize = 2048; p.out.connect(meter); }
  if (meter) {
    meter.getFloatTimeDomainData(wave);
    const k = peakOf(wave), g = $<HTMLCanvasElement>('meter').getContext('2d')!;
    hold = Math.max(k, hold * 0.985);
    g.fillStyle = '#1d1410'; g.fillRect(0, 0, 840, 40); g.fillStyle = k > 0.9 ? '#d9502f' : '#8fae4b'; g.fillRect(0, 8, k * 840, 24); g.fillStyle = '#fff3da'; g.fillRect(hold * 840 - 2, 4, 4, 32);
  }
  $('status').textContent = `${p.ctx?.state ?? 'locked'}   ${p.bank.size} sounds ready, ${p.bank.spent.toFixed(0)} ms of synthesis${p.bank.done ? ' (done)' : '…'}   ${p.voices()} voices   played ${p.stats.played}, stolen ${p.stats.stolen}, culled ${p.stats.culled}, late ${p.stats.missed}`;
}
requestAnimationFrame(frame);
