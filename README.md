# Barnyard Alibis

A 3D hide-and-seek party game for 2–8 friends, played in the browser. One of you has a camera. Everybody else slips into one of ten species, mixes with up to a hundred and twenty real animals, and has to finish a list of chores before somebody takes the right photo.

In the game you can switch between English and Vietnamese. Its Vietnamese name is *Lộ Đuôi!*

| Farmer | Hider |
|---|---|
| ![The Farmer with the camera](docs/img/farmer.jpg) | ![A hider playing a pig](docs/img/hider.jpg) |
| ![Wrong photo, the film is jammed](docs/img/wrong.jpg) | ![Choosing a species to change into](docs/img/wheel.jpg) |
| ![Power cut, nothing left but a torch](docs/img/dark.jpg) | ![A flying saucer lifts an animal off the ground](docs/img/ufo.jpg) |

![The view toward the town in all four seasons: summer, autumn, winter, spring](docs/img/seasons.jpg)

Clips: [Farmer](docs/img/clip-farmer.mp4) · [Hider](docs/img/clip-hider.mp4)

## Run it

Play now: <https://find-animals.alandev.io.vn>

To run it on your own machine you need Node 22.12 or newer.

```bash
npm install
npm start
```

Open <http://localhost:8787>, press **Open a yard** and send the link to your friends. On your own, pick **Hider** or **Farmer** under **Solo practice**. Putting it on the internet with HTTPS: see [docs/DEPLOY.md](docs/DEPLOY.md).

The game starts in Vietnamese. **English** is one click away on the title screen.

## How to play

| | Hider | Farmer |
|---|---|---|
| Walk, run | `WASD`, `Shift` | `WASD`, `Shift` |
| Main job | `1` `2` act like the animal, `3` call | hold the right mouse button to aim, left button to shoot |
| Trick | hold `Q` to change species | `E` throws grain |
| Chores and tools | go to the right place and hold `E`; when it sticks, press `A` or `D` | `R` rides the bicycle, climbs the watchtower, straightens a trap camera |
| Card, works once | `F`; before the hunt `F` swaps it | `F`; before the hunt `F` swaps it |
| Only for your side | `4` `5` pick a prank | `G` takes a group portrait and counts the people in it |
| Talk | hold `V`, all hiders hear you | hold `V`, the whole farm hears the megaphone |

- A round lasts 6 to 10 minutes, depending on how many play. Every hider has five to eight chores of their own, such as laying an egg, stealing carrots, gnawing the gate rope or herding sheep. Each chore can only be done by some species, so you have to change. Not everything has to be finished: most of all the chores together are enough, and the hiders win. In a round for two the hider needs the whole list.
- About once a minute something happens to the whole farm, one thing at a time: three o'clock, roll call, a power cut, a flying saucer, a fox, country radio, a gust, sprinklers, burnt rice, an overturned cart. Real animals know what to do. Whoever gets it wrong stands out.
- Each round has a season: summer, autumn, winter and spring in turn, or the one the host has pinned. In autumn small animals can hide in heaps of leaves. In winter you leave tracks in the frost. In spring a shower muffles footsteps, stomachs and changes of species. Real animals live by the season, so standing in the wrong place gives you away too.
- After the round comes the strip of photos: the misses, the hits, and who stood right there in the frame without being noticed. With three or more people everybody is the Farmer once, points are added up, and there are prizes at the end. The host can switch this off on the board (**Once around the farm**).
- Once you are photographed you are a ghost: you fly around the farm and go on with the chores, at half the speed.
- About once a minute a hider has to eat, and in a **different** place from the last time. Otherwise the whole barn hears your stomach.
- A change of species leaves a ring of golden dust and a mixed-up call that everybody nearby can hear.
- A photo of a real animal jams the camera for 6 seconds and costs a frame of film.
- The Farmer wins with enough photos of hiders: one at a table of 2 to 4, two at 5 or 6, three at 7 or 8. The number is on the board. The Farmer also wins when time runs out. When the film runs out, the hiders win.
- Voice chat is built in and runs on the game's own server. Your mic is off until you press `V` for the first time or switch it on under **Talking**. The Farmer never hears the hiders, except in a round for two, where you both hear each other. When you speak, your animal calls too.
- Ping and frame rate are in the corner of the screen. Hold `Tab` for the details.

All the rules, down to every number: [docs/GAME_SPECS.md](docs/GAME_SPECS.md).

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Build and serve everything on one port (`PORT`, default 8787) |
| `npm run dev` | Server with reload + Vite on <http://localhost:5290> |
| `npm test` | Rules, rooms, prediction, and the real server over real sockets |
| `npm run test:e2e` | Two separate browsers play whole rounds (needs `npm run build` and `npx playwright install chromium`) |
| `npm run test:rematch` | Three rematches in one room, counting anything that piles up |
| `npm run typecheck` | TypeScript, strict |
| `npm run loadtest` | 8 players + 120 animals with simulated lag (`-- 25 50`: 25 seconds, 50 animals) |
| `npm run balance` | Strategy tournament between bots (`season=winter` plays it in the snow) |
| `npm run perf` | Frame cost of the busiest scene |
| `npm run assets` | Rebuild all models from the Blender scripts (Blender 5.x) |

## Where things are

```
src/shared/    rules, map, movement, sight, herd AI, rooms. Runs on the server AND in the browser
src/server/    HTTP + WebSocket around the rooms
src/client/    prediction, interpolation, camera, photos, UI, audio, scene
k8s/, deploy/  Kubernetes manifests, the Argo CD application, a check from outside
blender/       model sources: one script per asset, most with a .blend beside it, plus lib.py, hard.py and palette.py
public/models/ exported .glb
tests/         unit, net (real server), e2e (real browsers)
docs/          GAME_SPECS (the rules as they are), UPGRADE_PLAN (version 2), ART (asset contract), DEPLOY, PLAYTEST (measurements), CREDITS
```

How it fits together:

- **The server decides everything.** It runs at 20 Hz and consumes exactly one input per player per tick. Browsers send intentions, never positions.
- **People and animals go through the same function.** `stepAnimal` in `src/shared/body.ts` moves humans, NPCs, bots and the local prediction. NPC "minds" can only press the keys a player has.
- **Snapshots do not say who is human.** IDs are shuffled, the list is sorted by ID, and your own body is only marked in the copy sent to you.
- **Practice is the same game.** The `Room` class runs inside the page with bots. The bot farmer receives the same messages a person would and nothing else.

Every tunable number is in [src/shared/constants.ts](src/shared/constants.ts) and [src/shared/species.ts](src/shared/species.ts). What was measured, and what still needs real friends, is in [docs/PLAYTEST.md](docs/PLAYTEST.md).

## License

[Apache License 2.0](LICENSE): code, models, text and pictures. The bundled fonts keep their own licence, the SIL Open Font License 1.1; see [docs/CREDITS.md](docs/CREDITS.md).
