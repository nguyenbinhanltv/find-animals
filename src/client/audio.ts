// Sound. Everything is synthesised at start-up; there are no audio files.
import type { AudioApi } from './contracts.ts';
import { Engine } from './audio/engine.ts';

const nothing = (): void => { /* no WebAudio here */ };
const SILENT: AudioApi = { unlock: nothing, volumes: nothing, listener: nothing, play: nothing, loop: nothing, scene: nothing, season: nothing, rain: nothing, geese: nothing, radio: nothing };

export function createAudio(): AudioApi {
  if (typeof AudioContext === 'undefined' || typeof AudioBuffer === 'undefined' || typeof document === 'undefined') return SILENT;
  return new Engine();
}
