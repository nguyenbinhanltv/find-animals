# Barnyard Alibis: art and asset contract

**Look.** A hand-painted wooden farm, painted for honey-coloured afternoon light. That is autumn; the other seasons light and tint the same colours differently (`src/client/scene/seasons.ts`). Rounded, chunky, slightly wonky forms, as if carved and then painted with a flat brush. Muted grass, warm dirt, clean backgrounds behind animal heads. Short legs, round bodies, *tiny serious eyes*. The joke is dignity: animals look like they are taking this very seriously. Never cute-mascot eyes, never glossy plastic, never realistic fur.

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
| `public/models/summer.glb`, `autumn.glb`, `winter.glb`, `spring.glb` | what people put out for the season; one file each, fetched only when its season comes, never before the title page |
| `public/models/anim.json` | `{ "<species>": { "walk": m/s, "run": m/s } }` ground speed at which the clip plays with planted feet at timeScale 1 |

**Animal mesh.** ≤ 2 600 triangles, a single mesh and material, smooth-blended body, crisp eyes/beak/horns. Four coats: vertex colour sets `COLOR_0`…`COLOR_3`, same geometry.

**Bones.** `root`, `body`, `neck`, `head`, `jaw`, `tail`, `eyeL`, `eyeR`, then legs (`legFL`…`legBR` + `shin…`, or `legL/legR` + `footL/footR`), `wingL/wingR`, `earL/earR`. The client overlays `Call` on bones whose name starts with `neck`, `head`, `jaw`, `ear`.

**Clips (30 fps, in place).** `Idle` (loop, ≥ 5 s, breathing, blinks, one or two fidgets), `Walk` (loop), `Run` (loop), `Act1`, `Act2`, `Call`, `Startle`, `Caught`, `Rest` (loop: sitting down, eyes closed), `Stare` (loop: dead-eyed stare into the lens), plus `Swim` (duck), `Skid` (pig), `Hop` (goat). Durations and the moment of the peak come from `SPEC` in `src/shared/species.ts`. Every action has anticipation, a readable peak and a recovery, and starts and ends in the Idle pose. Feet do not slide: during stance a foot moves backward at constant speed.

## The six newcomers

Same factory (`blender/lib.py`), same rules as above. One script per animal, one GLB per animal, ≤ 2 400 triangles and ≤ 330 KB, four coats that are easy to tell apart at 15 m. Dimensions and timings are a contract with `SPEC` in `src/shared/species.ts`: the hit spheres are `[forward, up, radius]` in metres and have to lie inside the visible body.

| | goose | sheep | cow (`buffalo` in files and code) | dog | cat | rabbit |
|---|---|---|---|---|---|---|
| who it is | the landlord | a committee member without opinions | a retired minister | the only one who enjoys working here | the owner of the farm | a witness |
| top of head | 0.86 m | 0.86 m | 1.42 m, blunt horns to 1.5 m | 0.74 m | 0.42 m | 0.34 m, ears to 0.52 m |
| nose to tail | 0.75 m | 1.05 m | 2.3 m | 0.95 m | 0.6 m + tail | 0.42 m |
| body radius | 0.26 | 0.38 | 0.62 | 0.3 | 0.2 | 0.19 |
| walk / run m/s | 1.35 / 3.6 | 1.4 / 4.2 | 1.15 / 3.6 | 1.7 / 5.0 | 1.5 / 5.2 | 1.5 / 5.6 |
| hit spheres | `-.16,.34,.24` `.08,.36,.23` `.23,.77,.13` | `-.24,.5,.33` `.12,.52,.33` `.46,.68,.19` | `-.55,.86,.5` `.12,.9,.5` `.86,1.05,.33` | `-.2,.42,.22` `.1,.44,.22` `.36,.6,.18` | `-.12,.22,.15` `.06,.23,.14` `.22,.33,.12` | `-.08,.17,.15` `.05,.19,.14` `.15,.28,.12` |
| `Act1` s (peak) | 1.6 (0.8) **hiss**: neck low and long, wings half open | 2.0 (1.3) **graze**, swallowed at the peak | 2.4 (1.5) **chew the cud** from a mouthful of grass, jaw goes sideways | 1.7 (1.0) **eat** off the ground, tail stays busy | 1.8 (1.1) **lap** with great reluctance | 1.6 (1.0) **nibble**, very fast, body still |
| `Act2` s (peak) | 1.8 (1.0) **graze and sift** with the bill on the ground | 1.4 (0.7) **shake** the whole fleece | 2.6 (1.3) **wallow**: kneel, sink, roll the flank, get up | 1.6 (0.8) **play bow**, then wag | 1.9 (1.0) **wash** a raised hind leg or a paw, maintaining eye contact | 1.5 (0.7) **periscope**: up on the hind legs, ears up, dead still |
| `Call` s | 1.0 honk, neck up | 1.1 baa, tongue out | 1.5 moo, chin up | 0.8 two barks | 0.9 meow | 0.7 **thump** of a hind foot (the only silent mouth on the farm) |
| extra clip | `Swim` 1.0 loop | none | none | none | `Hop` 0.65, airborne from 0.2 | `Burrow` 0.6, dives head first into a hole at its feet until nothing is left above ground |
| coats | white, grey greylag, brown-saddled, buff | cream, black face, chocolate, grey badger | black-and-white patches, fawn with a dark face, red-brown with a white face, rare dark one with a white belt | tan village dog, black with tan, white with patches, brindle | ginger tabby, black, calico, grey | brown, grey, white, black and white Dutch |

`fox.glb` is no suspect, only a visitor: the dog's build, narrower, orange with a white bib, a big brush of a tail. Clips `Idle`, `Walk` (1.4 m/s), `Run` (5.4 m/s), `Sniff` (1.2 s), one coat.

**Props.** `kit2.glb` (`blender/kit2.py`, landmarks), `kit3.glb` (`blender/kit3.py`, small things and visitors) and `kit4.glb` (`blender/kit4.py`, the Farmer's house, his gate and the trees round them) follow `kit.py`: one top-level node per name, painted vertex colour, no textures, built with `hard.py`. Triangles are counted per frame on weak laptops: landmarks ≤ 1 800, things that stand around in numbers ≤ 350. `kit4.glb` has limits of its own: the house ≤ 2 800, a tile of wheat ≤ 1 300, the willow ≤ 950, greenhouse and log shed ≤ 800; what stands in rows or is instanced less (lavender ≤ 420, birch ≤ 340, stone wall ≤ 170, lupine ≤ 70). Its second half (church to balloon) is made for 15 m and more: flat windows, no small parts, church ≤ 520, a house in town ≤ 260.

Footprints are `width (x) × depth (z) × height` in metres, centred on the origin, ground at 0; they are the collision volumes in `src/shared/map.ts`, so nothing that looks solid may stick out further than 5 cm. The front is +Z.

| `kit2.glb` | |
|---|---|
| `bridge` | 3.0 × 6.4, walked along z. The deck is flush with the ground (top at 0.03, the water below is sunk), posts and rails at x = ±1.55 up to 0.85 |
| `corn` | 4.0 × 1.0 × 2.1, one row of ripe maize with cobs, dense enough to hide a pig behind it |
| `windmill` | round tower, radius 2.1 at the foot, 8.5 high, whitewashed stone, turquoise cap. Hub at (0, 7.3, 2.05) |
| `windmillSails` | four lattice sails of 4.1, pivot at its own origin, turns about z |
| `stallRed`, `stallBlue` | market stall: counter 3.0 × 1.1 × 1.0 with goods on it, four posts, striped awning from 2.2 to 2.75. One sells vegetables, the other pots and fish |
| `tractor` | 1.5 × 2.7, a rusted yellow-and-red wreck on flat tyres. The bonnet is a flat place to stand at 1.05 (front half), seat and steering wheel behind |
| `tyres` | three old tyres, radius 0.62, flat top at 0.72 |
| `harrow` | 2.2 × 1.1 × 0.7, rusty, weeds growing through |
| `hayWagon` | 1.7 × 3.0 × 1.8, two big wheels, piled with hay, shafts pointing to +z beyond the footprint at 0.5 high |
| `watchtower` | four legs at ±1.1, platform 2.6 × 2.6 at 3.0, railing, small roof up to 5.3, ladder on the +z side |
| `shed` | 3.2 × 2.4 × 2.7 tool shed with a roofed porch on +z (the porch is the front 1.0 m, open), a hook with nothing on it, tools on the wall |
| `sideGate` | posts at x = ±1.3, a 2.4 wide slatted gate leaf between them, 1.1 high |
| `gateRope` | the rope that ties the leaf to the right-hand post at 0.75, three turns and a bow, pivot at the knot |

| `kit3.glb` | |
|---|---|
| `burrow` | a mound of earth, radius 0.7, 0.34 high, dark hole on +z big enough for a rabbit |
| `bike`, `bikeWheel`, `bikeBars` | a farmer's upright bicycle, 1.75 long along z without wheels (axles at z = ±0.56, y = 0.33); one wheel of radius 0.33 about its own origin turning about x; the handlebars with bell and basket alone, for the rider's own view, origin at the stem |
| `trapcam` | a wooden box camera on a strapped post, 1.3 high, lens towards +z at 1.15 |
| `bellPost`, `bellSwing` | post 1.95 high with a bracket; the brass bell, pivot at the top of the bell, hangs at (0, 1.72, 0.3) |
| `nest`, `egg` | straw nest radius 0.42, 0.2 high; one egg 0.06, standing |
| `carrotBed`, `carrot`, `carrotHole` | raised bed 3.0 × 0.9 × 0.16 with six tufts of leaves; a pulled carrot 0.24 with leaves, lying; a small crater radius 0.12 |
| `loosePost` | fence post 1.05 high, 0.13 thick, crumbled earth at its foot, pivot on the ground |
| `rubPost` | scratching post radius 0.13, 1.15 high, wound with sisal, polished by generations |
| `key`, `stick` | a big brass key 0.2, a stick 0.5 with two leaves; pivot in the middle, long side along x (carried across the mouth) |
| `loudspeaker` | pole 3.1 high, two grey horns |
| `sprinkler` | 0.45 high on a tripod, pivot of the head at 0.42 |
| `pinwheel`, `pinwheelVanes` | pole 1.7; eight paper vanes radius 0.42 in farm colours, pivot at own origin, turns about z, sits at (0, 1.62, 0.1) |
| `ufo` | tin flying saucer 4.2 across with a glass dome and rivets, obviously made from farm equipment; origin at the middle |
| `grainHeap` | spilled grain radius 1.7, 0.75 high |
| `dirtHeap` | fresh earth radius 0.34, 0.2 high |
| `meetSign` | post with a blank notice board 1.0 × 0.55 at 1.5, a paw print painted at the top |
| `bowl` | enamel bowl radius 0.2 with scraps |
| `cushion` | a sunny sack, radius 0.42, 0.14 high, dented by a cat |
| `redBow` | satin bow 0.26 wide, pivot at the knot |

| `kit4.glb` | |
|---|---|
| `house` | the Farmer's home: body 9.0 × 3.8 at z = −3.0 … 0.8, eaves 5.0, ridge 7.2 along x, chimney at (2.65, −1.0) up to 8.3; open porch to z = 3.0, deck flush at 0.04, posts 0.24 square (feet 0.29) at x = ±4.2, ±1.5, z = 2.75, roof from 2.7; bench and rocking chair against the wall, not beyond z = 1.25 |
| `ranchGate` | walked through along z: timber posts 0.42 on fieldstone feet 0.6 square at x = ±1.9, crossbeam at 3.4, low truss to 4.4, hanging board with a horseshoe from 2.64 up, lantern at (1.9, 2.3, 0.44), roses on the −x post |
| `oak` | white oak, root flare within radius 0.95, domed crown from 3 to 8.7, radius 4.6; tyre swing at x = 2.7, z = 0, from 0.43 to 1.13 high |
| `spruce` | 7 high, branches to the ground within radius 0.95, blocks sight up to 2.2 |
| `wheat` | tile 4 × 2.5, 0.6 to 0.8 high: six ragged rows along x, repeats in x and z, the ground shows between the rows |
| `maple` | sugar maple in autumn, trunk radius 0.3, crown radius 2.2, 5.5 high, sap bucket on +z at 0.9 |
| `beehive` | painted box hive on legs, 0.6 × 0.6 × 1.05, entrance on +z |
| `sacks` | six grain sacks in two layers, 1.5 × 1.0 × 0.75, flat top |
| `pole` | electricity pole 7 high, arm along x, insulators at x = −0.72 and 0.86, y ≈ 6.75 |
| `greenhouse` | 5.1 × 3.7, ridge along x at 3.2, fieldstone wall to 0.5, opaque painted panes, door in the +x gable, one roof pane up on +z |
| `logShed` | 5.1 × 3.7 × 3.1, open to +z between three posts; logs to 2.0 (x < −0.1) and 1.2 (x > −0.1), chopping block with axe at (1.4, 1.2) |
| `pump` | 1.5 × 0.8; cast-iron pump at x = −0.5 up to 1.32, stone trough x = −0.23 … 0.75, rim 0.55, water 0.47 |
| `milkCans` | bench 1.5 × 0.85, top at 0.31, three cans up to 1.0 |
| `hydrangea` | bush, radius 0.6, 1.05 high, leaves to the ground, 16 flower heads |
| `poplar` | Lombardy poplar 8.8 high, trunk radius 0.2, crown from 1.3, widest (0.8) at 3 |
| `lavender` | row 4.0 × 0.9 × 0.7, six cushions along x, repeats in x |
| `birch` | 6.6 high, trunk radius 0.17, crown radius 1.5 from 2.9 |
| `stump` | radius 0.38, 0.42 high, flat top, mushrooms on the +x +z side |
| `willow` | 6.4 high, trunk radius 0.4, crown radius 2.95, strands down to 0.85 – 2.2 |
| `jetty` | 1.3 wide, z = −2.2 (water) … 0.8 (bank), top at 0.16, piles to −0.75, mooring posts at x = ±0.55, z = −2.02 up to 0.75 |
| `rowboat` | 1.1 × 2.7, bow to +z, origin at the waterline: hull to −0.15, rim 0.4 – 0.47 |
| `stoneWall` | 2.0 (x) × 0.5 × 0.8 dry-stone wall, flat ends at x = ±1: pieces touch |
| `lupine` | three flower spikes, 0.55 high, near white: tint with an instance colour |
| `church` | body 6 × 10 (z), tower on +z, spire to 14.75, vane 15.05, steps to z = 6.9 |
| `townHouse1` `townHouse2` | white house with porch on +z (7 × 5.2, porch to z = 4.65, ridge 6.5); red saltbox (6.8 × 5.7, ridge 6.3, long slope to −z) |
| `roundBale` | axis along x, 1.3 high, 1.2 long |
| `farCow` `farSheep` | grazing, head to +z; 1.4 and 0.85 high |
| `horseCart` | horse at z = 0.3 … 2.5, two-wheeled hay cart behind it to −2.6, load to 2.3 |
| `balloon` | 9 high, radius 3.3, origin under the basket (basket 0.8 high, a duck in it) |
**Plants of the season.** Trees, flowers, lilies and cabbages are built in code when the page loads (`src/client/scene/farm-trees.ts` and its neighbours), so they cost no download. The orchard has dark crowns in summer, orange, rust and yellow ones in autumn, bare boughs in winter, and apple and cherry blossom in spring. One tree by the gate is the star of its season: a cherry full of fruit, a sugar maple, a rowan with red berries, a magnolia. A winter tree must look like an oak or an apple tree: a short trunk, boughs that fork, and no fat stem with a tuft on top. The trunks stand in the same places in every season, because the rules know them. Crowns and plants of a season may add at most 30 000 triangles to the large yard, about 5 % of its heaviest view (`tests/unit/trees.test.ts`). The props come on top, at most 42 000 (`tests/unit/season-props.test.ts`).

**Props of the season.** What a family farm in the West puts out: `blender/seasons_props.py` builds all four files, each under 150 KB before anybody compresses it. Corners are stored in shorts and normals in bytes (`KHR_mesh_quantization`, which three.js reads by itself), and most shade is painted by hand so that corners that meet are one corner. Otherwise the same rules as the kits. Where things stand is decided in `src/client/scene/season-props.ts`, not here. Nobody can bump into any of it, so it only ever stands outside the fence, hangs above 2.2 m, sticks in something solid, or lies flatter than 3 cm. The one exception is `fireRing`, which the herd lies down round. `tests/unit/season-props.test.ts` measures every corner. A node whose name ends in `Lit` is the part of its neighbour that shines by itself in the dark. Fire, smoke and halos are drawn by the client, and everything of a season together is two draw calls.

| `summer.glb` | |
|---|---|
| `hayRows` | cut hay drying in four flat rows, 4.6 × 3, nowhere higher than 0.03, with the rake beside it |
| `rainBarrel` | open barrel on two beams, radius 0.45, 1.2 high, half a lid, tin dipper hooked over the rim, tap and bucket |
| `lemonade` | lemonade stand 1.9 × 0.9 × 2.55: striped boards and awning, a sign with lemons and no words, jug, three glasses, a crate of lemons at x = 1.3 |

| `autumn.glb` | |
|---|---|
| `jackBig`, `jackTall` + `…Lit` | carved pumpkins, 0.84 × 0.62 and 0.6 × 0.6, with a face on either side (+Z and −Z), and never the same two. By day the cuts are dark with a pale edge, at night they are all one sees. Not to be mistaken for `pumpkin` in `kit.glb`, which has leaves, no face, and lies on the ground inside the fence: these never do |
| `jackLamp`, `jackLampLit` | a smaller one on a cord; the origin is the knot, its middle 0.42 below |
| `pole` | hewn pole 3.3 high with an iron hook, things hang at (0.42, 3.45, 0). Also in `winter.glb` |
| `garland` | one metre of cord along x with maple leaves and wheat, the client stretches it |
| `shock` | corn stalks stood up to dry and tied, radius 0.75, 2.2 high |
| `sheaf` | one sheaf of wheat with a red band, radius 0.5 at the ears, 1.2 high |
| `bunch`, `cobs` | a handful of wheat and three cobs in their husks, hanging, 0.66 and 0.62 long, origin at the nail |
| `strawBale` | 1.25 × 0.72 × 0.6, a seat for pumpkins |

| `winter.glb` | |
|---|---|
| `fireBarrel`, `fireBarrelLit` | oil drum with holes, radius 0.36, 1.05 high, burning logs sticking out; chopping block with an axe at x = 1, split wood at x = −1.1; what glows through the holes and over the rim |
| `fireRing`, `fireRingLit` | a small fire burning down in a ring of field stones, radius under 0.5 and nothing above 0.25; thin cracks that glow. Stands in the open at `EMBERS` of `src/shared/habits.ts`, without a collider, so it has to stay this small |
| `hayRack` | two trestles and five hewn poles hung with hay, 3.5 × 1.5 × 2.2 |
| `hayLoft` | hay on poles under the platform of `watchtower`, everything above 2.2, free on the side of the ladder |
| `hayBundle` | a tied bundle on a hook, 1.35 from the nail down |
| `stormLamp`, `stormLampLit` | red barn lantern, 0.72 long, hangs from its origin |

| `spring.glb` | |
|---|---|
| `flowerCart` | two-wheeled cart with a shelf and a striped roof, 2.7 × 1.3 × 2.45, and nothing on it |
| `tulipsRed`, `tulipsPink`, `daffodils` | a painted crate 0.64 × 0.38 × 0.24 with thirteen flowers, 0.65 high with them. On the cart, on the beam of the gate, in the hatch of the barn |
| `pail`, `hanger` | zinc pail with yellow tulips, 0.7 high, and the two cords it hangs by, nail 0.95 above its foot |
| `swag` | green and tulips on a string, 1.6 wide along x, 0.3 deep |
| `kettle`, `kettleLit` | copper kettle on a chain under a tripod of 2.35 over a wood fire, syrup in bottles and a pail of sap on a bench at x = 1.7, firewood at x = −1.5; the embers |
