// The marks in the frost, drawn: one mesh, one call, room for all of them.
import type * as THREE from 'three';
import type { Tracks } from '../../shared/tracks.ts';

export class Scuffs {
  constructor(private readonly scene: THREE.Scene) { void this.scene; }
  /** `tracks` null: no frost today. `tick`: the moment that is being drawn. */
  update(_tracks: Tracks | null, _tick: number): void { /* to come */ }
}
