// What is in the air: petals and drizzle, leaves, frost. Driven by the clock and by nothing else.
import type * as THREE from 'three';
import type { Season } from '../../shared/season.ts';
import type { Quality } from '../contracts.ts';

export interface AirFrame {
  season: Season; time: number; dt: number; camera: THREE.Camera;
  /** What the picture is about: as much is in the air there as anywhere. */
  focus: { x: number; z: number };
  /** 0..1: how hard it pours, how thick the snow comes down, how dark it is. */
  rain: number; snow: number; dark: number;
}
export class Air {
  constructor(private readonly scene: THREE.Scene) { void this.scene; }
  setQuality(_q: Quality): void { /* to come */ }
  update(_f: AirFrame): void { /* to come */ }
}
