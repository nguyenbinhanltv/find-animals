// What a hider's own screen knows about the list in their pocket: where it goes on, what E would do here, how far it has got.
import { workAt, GHOST, type AnimalBody, type GhostBody, type StepEnv } from '../shared/body.ts';
import { CHORE_WHO, HAUNT, HERD_SPOT, hitch, nextHitch, WORK, type WorkDef } from '../shared/chores.ts';
import { PULL_TICKS } from '../shared/constants.ts';
import type { Spot } from '../shared/map.ts';
import { dist, wrap, yawTo } from '../shared/math.ts';
import type { JobView } from '../shared/protocol.ts';
import { CHICKEN, type Species } from '../shared/species.ts';
import type { ChoreLine, WorkLine } from './contracts.ts';

interface Here { x: number; z: number }

/** Where a place is now. The hay wagon does not stay where the map has put it. */
function where(s: Spot, env: StepEnv): Here | null { return s.kind === 'wagon' ? env.props.wagon(env.tick) : s; }

/** Places that are still to be visited, nearest first. */
function places(j: JobView, env: StepEnv, me: Here): { s: Spot; at: Here; d: number }[] {
  const out: { s: Spot; at: Here; d: number }[] = [];
  for (const id of j.at) {
    const s = env.map.spots.find((q) => q.id === id), at = s && where(s, env);
    if (s && at) out.push({ s, at, d: dist(at.x, at.z, me.x, me.z) });
  }
  return out.sort((a, b) => a.d - b.d);
}

/** `yaw`: where the camera looks. `sp`: today's costume, null for a ghost. */
export function choreLines(jobs: readonly JobView[], env: StepEnv, me: Here, yaw: number, sp: Species | null): ChoreLine[] {
  return jobs.map((j) => {
    const p = j.done ? undefined : places(j, env, me)[0];
    return { k: j.k, done: j.done, left: j.left, of: j.of, can: sp === null || (CHORE_WHO[j.k] & (1 << sp)) !== 0, way: p ? { angle: -wrap(yawTo(me.x, me.z, p.at.x, p.at.z) - yaw), metres: p.d } : null };
  });
}

/** Rings on the ground around the places one could go to next. */
export function choreMarks(jobs: readonly JobView[], env: StepEnv, me: Here, sp: Species | null): { x: number; z: number; r: number }[] {
  const out: { x: number; z: number; r: number }[] = [];
  for (const j of jobs) if (!j.done && (sp === null || CHORE_WHO[j.k] & (1 << sp))) for (const p of places(j, env, me)) if (p.d < 45) out.push({ x: p.at.x, z: p.at.z, r: Math.max(0.6, Math.min(p.s.r, 3.2)) });
  return out;
}

/** Species that could do something about what is still open. */
export const helpers = (jobs: readonly JobView[]): number => jobs.reduce((m, j) => (j.done || j.k === 'bells' ? m : m | CHORE_WHO[j.k]), 0);

function line(s: Spot, w: WorkDef, sp: Species, t: number, pulled: number): WorkLine {
  const n = nextHitch(w, s.id, sp, t);
  return { kind: s.kind, k: Math.min(1, t / w.ticks), pull: hitch(w, s.id, sp, t), pulled: Math.min(1, pulled / PULL_TICKS), next: n && { k: n.at / w.ticks, way: n.way } };
}

/** What a body could do here, and what it is doing. */
export function bodyWork(b: AnimalBody, env: StepEnv): { use: Spot | null; work: WorkLine | null } {
  const use = workAt(b, env);
  if (!b.work) return { use, work: null };
  const s = b.work === HERD_SPOT.id ? HERD_SPOT : env.map.spots.find((q) => q.id === b.work), w = s && WORK[s.kind];
  return { use, work: s && w ? line(s, w, b.sp, b.workT, b.pulled) : null };
}

/** The same for somebody without a body: only the own list, and nobody asks for a costume. Mirrors World.haunts(). */
export function ghostWork(g: GhostBody, jobs: readonly JobView[], env: StepEnv): { use: Spot | null; work: WorkLine | null } {
  let use: Spot | null = null, bd: number = GHOST.reach + 0.8;
  for (const j of jobs) if (!j.done) for (const p of places(j, env, g)) if (p.d < bd) { bd = p.d; use = p.s; }
  const s = g.work ? env.map.spots.find((q) => q.id === g.work) : undefined;
  return { use, work: s ? line(s, WORK[s.kind] ?? HAUNT, CHICKEN, g.workT, g.pulled) : null };
}
