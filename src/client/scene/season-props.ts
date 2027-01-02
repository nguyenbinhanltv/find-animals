// What people put out for the season: a pot on the fire, straw on the path, lanterns, racks of hay. For show only: nobody can bump into it.
import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Yard } from '../../shared/map.ts';
import type { Season } from '../../shared/season.ts';

export class SeasonProps {
  constructor(private readonly scene: THREE.Scene, private readonly load: (s: Season) => Promise<GLTF | null>) { void this.scene; void this.load; }
  /** Nobody waits for it: what has not arrived yet turns up when it does. */
  set(_s: Season, _yard: Yard): void { /* to come */ }
  update(_dt: number, _time: number, _dark: number): void { /* to come */ }
}
