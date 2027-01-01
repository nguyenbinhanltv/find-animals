// Who may hear whom, and what a voice packet looks like. The server asks this for every single packet;
// a browser never gets one it may not play.
import type { Phase, Role } from './protocol.ts';

/** How a voice reaches a listener. 0 = not at all. */
export const CH = { none: 0, open: 1, team: 2, ghost: 3, horn: 4 } as const;
export type Channel = (typeof CH)[keyof typeof CH];

/** `pair`: a round for two. There is no team to keep secrets with, so the two hear each other throughout. */
export function channel(phase: Phase, pair: boolean, from: Role, to: Role): Channel {
  if (phase !== 'prep' && phase !== 'hunt') return CH.open;
  // Those who wait for the next round must not become the Farmer's ears, or the hiders'.
  if (from === 'waiting') return to === 'waiting' ? CH.open : CH.none;
  // Whatever the Farmer says goes through the megaphone over the whole farm.
  if (from === 'farmer') return CH.horn;
  if (to === 'waiting') return CH.none;
  if (pair) return CH.open;
  if (from === 'hider') return to === 'farmer' ? CH.none : CH.team;
  // The dead know too much.
  return to === 'spectator' ? CH.ghost : CH.none;
}

// --- Packets --------------------------------------------------------------------
// client → server: flags u8, sequence u16, sound
// server → client: seat u8, flags u8 (channel in the upper half), sequence u16, sound
export const FRAME_MS = 20, RATE = 48_000, FRAME = (RATE * FRAME_MS) / 1000, BITRATE = 24_000;
/** Four times what a frame at our bit rate needs. */
export const SOUND_MAX = 256, HEAD_UP = 3, HEAD_DOWN = 4;
/** First frame after a silence. */
export const START = 1;

export interface Spoken { seat: number; ch: Channel; start: boolean; seq: number; sound: Uint8Array<ArrayBuffer> }

export function packUp(seq: number, start: boolean, sound: Uint8Array): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(HEAD_UP + sound.length);
  b[0] = start ? START : 0; b[1] = (seq >> 8) & 255; b[2] = seq & 255; b.set(sound, HEAD_UP);
  return b;
}
/** What the server makes of it for one kind of listener; null = not a voice packet. */
export function relay(up: Uint8Array, seat: number, ch: Channel): Uint8Array<ArrayBuffer> | null {
  if (up.length <= HEAD_UP || up.length > HEAD_UP + SOUND_MAX) return null;
  const b = new Uint8Array(up.length + 1);
  b[0] = seat; b[1] = (up[0] & START) | (ch << 4); b.set(up.subarray(1), 2);
  return b;
}
export function unpack(data: ArrayBuffer): Spoken | null {
  const b = new Uint8Array(data);
  if (b.length <= HEAD_DOWN) return null;
  return { seat: b[0], ch: (b[1] >> 4) as Channel, start: !!(b[1] & START), seq: (b[2] << 8) | b[3], sound: b.slice(HEAD_DOWN) };
}
