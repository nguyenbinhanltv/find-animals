// Heaps of leaves. From afar they hide whoever is in them, from close by they give way to the eye, just like the rules say.
import type * as THREE from 'three';
import type { Collider } from '../../shared/map.ts';

export class LeafPiles {
  constructor(private readonly scene: THREE.Scene) { void this.scene; }
  /** Nothing in the list: another season. */
  set(_heaps: readonly Collider[]): void { /* to come */ }
  /** `list`: everybody who moves about. Whoever is in a heap makes it breathe. */
  update(_dt: number, _time: number, _camera: THREE.Camera, _list: readonly { x: number; z: number; speed: number }[]): void { /* to come */ }
}
