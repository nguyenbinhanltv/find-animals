// What one recipient still has to be told. A hundred animals twenty times a second is too much for a
// weak line, and most of it is not news: a goat that has been chewing keeps chewing.
// The choice looks at nothing but distance and what everybody can see, so it gives nobody away.
import { GONE_AFTER, NEAR_RANGE, QUIET_EVERY } from './constants.ts';
import type { SnapAnimal } from './protocol.ts';
import { Act } from './species.ts';

/** Would the recipient, left alone with the old news, still be right? Shared with the client's guess in timeline.ts. */
export function asExpected(old: SnapAnimal, now: SnapAnimal, ticks: number): boolean {
  return now.speed === 0 && old.speed === 0 && now.x === old.x && now.z === old.z && now.y === old.y && now.yaw === old.yaw
    && now.act === old.act && now.sp === old.sp && now.mud === old.mud && now.swim === old.swim && now.mouth === old.mouth
    && now.actT === later(old, ticks) && now.call === Math.max(0, old.call - ticks) && now.hush === Math.max(0, old.hush - ticks);
}
/** How far its performance is after so many ticks. Doing nothing takes no time. */
export const later = (a: SnapAnimal, ticks: number): number => (a.act === Act.None ? a.actT : Math.min(255, a.actT + ticks));

export class Gate {
  private readonly told = new Map<number, { tick: number; a: SnapAnimal }>();
  private at = -1;
  /** Forget everything: the next message is complete. */
  clear(): void { this.told.clear(); }

  pick(all: readonly SnapAnimal[], tick: number, ear: { x: number; z: number } | null): SnapAnimal[] {
    const out: SnapAnimal[] = [];
    // The clock went back: another yard, in which the same number is another animal.
    if (tick < this.at) this.clear();
    this.at = tick;
    for (const a of all) {
      const o = this.told.get(a.id);
      if (o) {
        const age = tick - o.tick, far = !ear || (a.x - ear.x) ** 2 + (a.z - ear.z) ** 2 > NEAR_RANGE * NEAR_RANGE;
        if (age < QUIET_EVERY && (asExpected(o.a, a, age) || (far && age < 2))) continue;
        o.tick = tick; o.a = a;
      } else this.told.set(a.id, { tick, a });
      out.push(a);
    }
    if (this.told.size > all.length) for (const [id, o] of this.told) if (tick - o.tick > GONE_AFTER) this.told.delete(id);
    return out;
  }
}
