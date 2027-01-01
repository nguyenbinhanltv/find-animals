// Model loading. A missing file never stops the game: callers fall back to stand-ins.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { SPECIES_KEYS } from '../shared/species.ts';

export interface Gait { walk: number; run: number; aimWalk?: number }
export interface Assets {
  animals: (GLTF | null)[];
  farmer: GLTF | null; camera: GLTF | null; cart: GLTF | null; kit: GLTF | null;
  gait: Record<string, Gait>;
}

export async function loadAssets(progress: (p: number) => void): Promise<Assets> {
  const loader = new GLTFLoader();
  const names = [...SPECIES_KEYS, 'farmer', 'camera', 'cart', 'kit'];
  let done = 0;
  const tick = (): void => progress(++done / (names.length + 1));
  const one = async (n: string): Promise<GLTF | null> => {
    try { return await loader.loadAsync(new URL(`models/${n}.glb`, document.baseURI).href); } catch (e) { console.warn(`model ${n} unavailable, using a stand-in`, e); return null; } finally { tick(); }
  };
  const meta = fetch(new URL('models/anim.json', document.baseURI)).then((r) => r.json() as Promise<Record<string, Gait>>).catch(() => ({})).finally(tick);
  const [list, gait] = await Promise.all([Promise.all(names.map(one)), meta]);
  return { animals: list.slice(0, 4), farmer: list[4], camera: list[5], cart: list[6], kit: list[7], gait };
}

export function skinnedMeshes(o: THREE.Object3D): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  o.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) out.push(c as THREE.SkinnedMesh); });
  return out;
}
