import * as THREE from 'three';
import './main.css';
import { createAudio } from './audio.ts';
import { loadAssets, loadFox } from './assets.ts';
import type { UiActions } from './contracts.ts';
import { Game } from './game.ts';
import { LOOK } from './scene/farm.ts';
import { createUi } from './ui/index.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!, hud = document.querySelector<HTMLElement>('#ui')!, tags = document.querySelector<HTMLElement>('#tags')!;
const query = new URLSearchParams(location.search);

// The UI exists before the game does; its buttons reach the game once it is there.
let game: Game | null = null;
const late = <K extends keyof UiActions>(k: K) => ((...a: unknown[]) => (game?.actions[k] as ((...x: unknown[]) => void) | undefined)?.(...a)) as UiActions[K];
const actions: UiActions = { host: late('host'), join: late('join'), practice: late('practice'), start: late('start'), rematch: late('rematch'), swapRole: late('swapRole'), toLobby: late('toLobby'), leave: late('leave'), pick: late('pick'), react: late('react'), settings: late('settings'), resume: late('resume'), click: late('click'), mic: late('mic'), hearLevel: late('hearLevel'), hearLevelOf: (n) => game?.actions.hearLevelOf(n) ?? 1, board: late('board'), keep: late('keep'), prank: late('prank') };
const ui = createUi(hud, actions);
ui.loading(0);

async function main(): Promise<void> {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch {
    hud.textContent = 'Trình duyệt này không mở được WebGL2. / This browser cannot start WebGL2.'; hud.classList.add('fatal'); return;
  }
  renderer.toneMapping = LOOK.toneMapping; renderer.toneMappingExposure = LOOK.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(LOOK.clear);
  renderer.info.autoReset = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.05, LOOK.far);
  scene.fog = new THREE.Fog(LOOK.fogColor, LOOK.fogNear, LOOK.fogFar); camera.rotation.order = 'YXZ';
  const fit = (): void => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / Math.max(1, innerHeight); camera.updateProjectionMatrix(); };
  fit(); addEventListener('resize', fit);

  // The sign is painted with a web font; wait for it, but not forever.
  const font = Promise.race([document.fonts.load('800 64px Grandstander', 'LỘ ĐUÔI'), new Promise((r) => setTimeout(r, 2500))]);
  const assets = await loadAssets((p) => ui.loading(p * 0.95));
  await font;
  game = new Game({ renderer, scene, camera, assets, ui, audio: createAudio(), tags });
  if (query.has('debug')) { game.noLock = query.get('debug') === 'nolock'; (window as unknown as { game: Game }).game = game; }
  game.boot((query.get('room') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4));
  const loop = (now: number): void => { requestAnimationFrame(loop); game!.frame(now); };
  // Compile shaders behind the curtain so the first step does not hitch.
  game.frame(performance.now());
  requestAnimationFrame((t) => { loop(t); ui.loading(null); void loadFox().then((f) => { if (f) game!.fox(f); }); });
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
}
void main();
