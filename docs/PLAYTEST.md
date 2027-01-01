# Play-test notes

Measured on 1 January 2027. Every number comes from a script in this repository, so it can be repeated. Everything here was played by scripts and bots. **No group of friends has played it yet.**

**Machine:** Intel i5-12400F, GeForce RTX 3060 Ti, 32 GB, Windows 11, Node 24, Chromium from Playwright. Other programs kept the processor at 96–100 % during all measurements, so timings are on the pessimistic side and vary between runs. This is a desktop, not the mid-range laptop the targets are about.

## What was run

| Check | Command | Result |
|---|---|---|
| Rules, rooms, prediction, real server over sockets | `npm test` | 75 of 75 passed |
| Two people in two separate browser processes, three stories | `npm run test:e2e` | all three passed |
| Three rematches in one room, counting leftovers | `npm run test:rematch` | nothing piled up, also over eight rounds |
| Awkward moments: double clicks, dropped line, late arrival, server gone | `node --import tsx tests/e2e/ui.ts` | passed |
| Real mouse capture (pointer lock) | `node --import tsx tests/e2e/pointer.ts` | passed |

The three stories cover: create a room, join by link, a catch, results, switched roles, the duel verdict; a wrong photo, a reload in mid-hunt, the clock running out; the farmer leaving, and practice in both roles. Blocked shots, photos during a transformation, animals standing in front of each other, a card used twice, and a hider who never comes back are covered by `npm test`.

## Frame rate

`npm run perf`: 8 players and 32 NPCs, whole yard in view, 1920×1080, seen by a hider.

| quality | processor | FPS | slowest 5 % of frame gaps | script per frame, median / p95 | draw calls | triangles |
|---|---|---|---|---|---|---|
| high | full | 118 | 8.4 ms | 3.6 / 6.0 ms | 90 | 278k |
| medium | full | 81 | 8.6 ms | 3.8 / 9.2 ms | 80 | 247k |
| low | full | 116 | 8.5 ms | 2.6 / 6.0 ms | 26 | 89k |
| high | 4× slower | 41 | 58 ms | 17.7 / 51.4 ms | 91 | 283k |
| medium | 4× slower | 44 | 58 ms | 15.5 / 49.8 ms | 78 | 260k |
| low | 4× slower | 33 | 67 ms | 17.8 / 52.5 ms | 25 | 88k |

- The screen runs at 120 Hz, so about 118 is the ceiling.
- Medium below high at full speed, and low below medium on the slowed processor, make no sense as a property of the settings. Both are most likely the other programs on the machine.
- The slowed rows only slow the processor. The graphics card stays a 3060 Ti, so they say nothing about integrated graphics.
- **The 60 FPS laptop target is not proven.** It needs a run on a real laptop.

Initial load: **1.54 MB** over the wire in 22 requests (target: under 15 MB).

## Network

`npm run loadtest`: 8 players and 32 NPCs over real sockets with added delay, 36 seconds.

| line | down | snapshot gap p50 / p95 / max | correction p50 / p95 / max | visible jumps per minute |
|---|---|---|---|---|
| 15 ± 4 ms | 13.7 KB/s | 49 / 80 / 200 ms | 0 / 0 / 8.1 cm | 1.3 |
| 60 ± 35 ms with 220 ms stalls | 13.3 KB/s | 49 / 104 / 326 ms | 0 / 0 / 26.0 cm | 1.7 |

Peak server load was 4 % of its time budget.

**Does a bad line give a player away?** A body that hesitates while walking would. NPCs hesitate on purpose 8.4 times per minute of walking; players on either line did so 0 times. Stutter therefore does not mark the players. The reverse is worth watching for: somebody who never hesitates could stand out to a very patient farmer.

## Balance

`npm run balance`: bots on both sides, 40 rounds per row, real rules. With 40 rounds a percentage can easily be 10 to 15 points off.

- *still*: hiders stand in place. *perform*: they eat, follow the herd, answer the bell, and change when it is safe.
- *spray*: the farmer photographs whatever is nearest. *observe*: waits for evidence.

| players | hiders | farmer | farmer wins | hiders caught | photos per round |
|---|---|---|---|---|---|
| 2 | still | spray | 33 % | 33 % | 5.2 |
| 2 | still | observe | **78 %** | 78 % | 1.3 |
| 2 | perform | spray | 20 % | 20 % | 5.0 |
| 2 | perform | observe | 25 % | 25 % | 0.9 |
| 4 | still | spray | 18 % | 49 % | 9.4 |
| 4 | still | observe | 28 % | 57 % | 2.5 |
| 4 | perform | spray | 5 % | 24 % | 8.9 |
| 4 | perform | observe | 3 % | 23 % | 2.3 |
| 7 | still | spray | 3 % | 38 % | 13.8 |
| 7 | still | observe | 15 % | 70 % | 5.5 |
| 7 | perform | spray | 0 % | 23 % | 12.6 |
| 7 | perform | observe | 0 % | 36 % | 5.3 |

**What this says.** Standing still is the worst thing a hider can do at every table size. Photographing everything never beats watching against hiders who stand still, and wins at most a third of its rounds. Both dull strategies lose, which is what the rules were tuned for.

**What it does not settle.** With three or more hiders who perform, the bot farmer almost never gets everybody. Three changes were tried, 40 rounds each, farmer wins / hiders caught against performing hiders, watching farmer:

| change | 4 players | 7 players |
|---|---|---|
| as shipped | 3 % / 23 % | 0 % / 36 % |
| hunger warns at 25 s, growls at 30 s, every 8 s | 5 % / 33 % | 0 % / 30 % |
| a third more time (180 s and 240 s) | 0 % / 28 % | 0 % / 48 % |
| first jam 5 s instead of 8 s | 0 % / 18 % | 3 % / 40 % |

None of them changes the outcome beyond chance, so the numbers stay as the brief gave them. The cause is the rule itself: everybody has to be caught, and a bot that is right a third of the time will not be right three times or six times in a row. People laugh, panic and make mistakes that these hiders do not make, and a person watches better than this farmer does. If the farmer still loses every evening, the next thing to change is the goal for big tables (for example, all but one), not the hunger or the jam.

## Decisions that differ from the brief's defaults

- **Jams get longer.** 8 seconds for the first wrong photo as specified, then 3 seconds more for each further miss in a row, up to 17. A hit resets it. With a flat 8 seconds, photographing everything won about half of all duels.

## Found while measuring, and fixed

- Every animal body left a small texture on the graphics card when it was thrown away: 34 more after each round. Now the count stays the same.
- The first room, and the first round for two, made the server work out its walking maps on the spot and froze every other room for a few hundred milliseconds. That now happens before the server accepts visitors.
- Behind a tunnel all visitors looked like one address and would have shared one limit of 32 connections. See `ADDRESS_HEADER` in [DEPLOY.md](DEPLOY.md).

## Known limits

- **Nobody has listened to the sound.** It is synthesised in code and its timing and range are tested, but how it sounds is unchecked.
- A modified client could work out who is human in one case: an animal that changes species keeps its ID in the snapshots, and NPCs never change. Hiding that would need new IDs on every change.
- The jokes were not read by anyone outside the project, in either language.
- Not tried with a screen reader, on a phone, or in Firefox or Safari.
- The end-of-round photo and the farmer's own view differ slightly in eye height: the model's eyes are at 1.46 m, the camera at 1.62 m.
- While the camera is jammed and the farmer is walking, the others do not see the stuck paper.

## For the first evening with friends

1. Do hiders actually perform, or do they find a corner?
2. **Can a farmer facing three or more good hiders win at all?** The bots say hardly ever. This is the first thing to look at.
3. Is the growl heard, and does it lead the farmer to the right place?
4. Does anybody recognise a friend by how smoothly they walk?
5. Is 8 seconds of jam funny or just long? And 17?
6. How loud is everything?
