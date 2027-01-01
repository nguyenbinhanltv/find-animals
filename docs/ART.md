# Lộ Đuôi! — art and asset contract

**Look.** A hand-painted wooden farm set in honey-coloured afternoon light. Rounded, chunky, slightly wonky forms, as if carved and then painted with a flat brush. Muted grass, warm dirt, clean backgrounds behind animal heads. Short legs, round bodies, *tiny serious eyes*. The joke is dignity: animals look like they are taking this very seriously. Never cute-mascot eyes, never glossy plastic, never realistic fur.

**Palette.** `blender/palette.py`. Barn red left, turquoise tower far, pond green-blue right, yellow cart crossing.

**Technique.** No image textures. Colour is vertex colour (linear, `COLOR_0`), with painted-in variation: darker undersides, warmer tops, brushy noise, a slightly lighter edge on planks. The client adds a brush-stroke overlay and lighting in the shader (`paintMaterial`).

**Units.** 1 unit = 1 m, origin at ground level under the centre, scale applied. Blender models face **-Y**, which becomes **+Z** in glTF and in the game (yaw 0 = +Z).

**Files.**
| file | contents |
|---|---|
| `public/models/chicken.glb`, `duck.glb`, `pig.glb`, `goat.glb` | one skinned mesh, one armature, all clips |
| `public/models/farmer.glb` | skinned farmer holding his camera, clips |
| `public/models/camera.glb` | first-person camera prop |
| `public/models/cart.glb` | feed cart, nodes `cart`, `wheelFL/FR/BL/BR`, `bell` |
| `public/models/kit.glb` | all static props, one top-level node per `Kind` in `src/shared/map.ts` |
| `public/models/anim.json` | `{ "<species>": { "walk": m/s, "run": m/s } }` ground speed at which the clip plays with planted feet at timeScale 1 |

**Animal mesh.** ≤ 2 600 triangles, a single mesh and material, smooth-blended body, crisp eyes/beak/horns. Four coats: vertex colour sets `COLOR_0`…`COLOR_3`, same geometry.

**Bones.** `root`, `body`, `neck`, `head`, `jaw`, `tail`, `eyeL`, `eyeR`, then legs (`legFL`…`legBR` + `shin…`, or `legL/legR` + `footL/footR`), `wingL/wingR`, `earL/earR`. The client overlays `Call` on bones whose name starts with `neck`, `head`, `jaw`, `ear`.

**Clips (30 fps, in place).** `Idle` (loop, ≥ 5 s, breathing, blinks, one or two fidgets), `Walk` (loop), `Run` (loop), `Act1`, `Act2`, `Call`, `Startle`, `Caught`, `Rest` (loop: sitting down, eyes closed), `Stare` (loop: dead-eyed stare into the lens), plus `Swim` (duck), `Skid` (pig), `Hop` (goat). Durations and the moment of the peak come from `SPEC` in `src/shared/species.ts`. Every action has anticipation, a readable peak and a recovery, and starts and ends in the Idle pose. Feet do not slide: during stance a foot moves backward at constant speed.
