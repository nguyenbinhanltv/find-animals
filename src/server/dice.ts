import { randomFillSync } from 'node:crypto';

/** Everybody can see every animal's number and where it starts. With a small seed behind them, a patient
 *  cheat tries all seeds until one fits and then knows who was added last: the people. These have no seed. */
const box = new Uint32Array(2048); let at = box.length;
export function dice(): number {
  if (at === box.length) { randomFillSync(box); at = 0; }
  return box[at++] / 2 ** 32;
}
