// Model loading. A missing file never stops the game: callers fall back to stand-ins.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Season } from '../shared/season.ts';
import { SPECIES_KEYS } from '../shared/species.ts';

export interface Gait { walk: number; run: number; aimWalk?: number }
export interface Assets {
  animals: (GLTF | null)[];
  farmer: GLTF | null; camera: GLTF | null; cart: GLTF | null;
  /** Props: the old yard, the landmarks of the big farm, small things, the house with its fields and trees. Nodes by name, see docs/ART.md. */
  kit: GLTF | null; kit2: GLTF | null; kit3: GLTF | null; kit4: GLTF | null;
  gait: Record<string, Gait>;
}

/** A visitor, not a suspect. Nobody waits for it: it comes after the title page, and until then a cousin stands in. */
export const loadFox = (): Promise<GLTF | null> => new GLTFLoader().loadAsync(new URL('models/fox.glb', document.baseURI).href).catch(() => null);

/** What is put out for one season. It comes when that season does, and never before the title page. */
export const loadSeason = (s: Season): Promise<GLTF | null> => new GLTFLoader().loadAsync(new URL(`models/${s}.glb`, document.baseURI).href).catch(() => null);

export async function loadAssets(progress: (p: number) => void): Promise<Assets> {
  const loader = new GLTFLoader();
  const names = [...SPECIES_KEYS, 'farmer', 'camera', 'cart', 'kit', 'kit2', 'kit3', 'kit4'], n = SPECIES_KEYS.length;
  let done = 0;
  const tick = (): void => progress(++done / (names.length + 1));
  const one = async (n: string): Promise<GLTF | null> => {
    try { return await loader.loadAsync(new URL(`models/${n}.glb`, document.baseURI).href); } catch (e) { console.warn(`model ${n} unavailable, using a stand-in`, e); return null; } finally { tick(); }
  };
  const meta = fetch(new URL('models/anim.json', document.baseURI)).then((r) => r.json() as Promise<Record<string, Gait>>).catch(() => ({})).finally(tick);
  const [list, gait] = await Promise.all([Promise.all(names.map(one)), meta]);
  return { animals: list.slice(0, n), farmer: list[n], camera: list[n + 1], cart: list[n + 2], kit: list[n + 3], kit2: list[n + 4], kit3: list[n + 5], kit4: list[n + 6], gait };
}

export function skinnedMeshes(o: THREE.Object3D): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  o.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) out.push(c as THREE.SkinnedMesh); });
  return out;
}
