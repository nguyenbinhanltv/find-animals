# Play-test notes

Measured on 2 January 2027, with the big farm, ten species and chores. Every number comes from a script in this repository, so it can be repeated. Everything here was played by scripts and bots. **No group of friends has played it yet.**

**Machine:** Intel i5-12400F, GeForce RTX 3060 Ti, 32 GB, Windows 11, Node 24, Chromium from Playwright. Other programs were busy during all measurements, so timings are on the pessimistic side and vary between runs. This is a desktop, not the mid-range laptop the targets are about.

## What was run

| Check | Command | Result |
|---|---|---|
| Rules, rooms, prediction, who hears whom, real server over sockets | `npm test` | 245 of 245 passed |
| Two people in two separate browser processes, three stories | `npm run test:e2e` | all three passed |
| Three rematches in one room, counting leftovers | `npm run test:rematch` | nothing piled up |
| Broken lines: a tab without network, a farmer who comes back, a new server | `line.ts` and `move.ts` in `tests/e2e` | passed |
| Four people with (simulated) microphones, one of them refused | `node --import tsx tests/e2e/talk.ts` | the hiders heard each other, the Farmer received not one packet |
| A chore from the list, the photograph, life as a ghost, bicycle, tower and field glasses, with real keys | `node --import tsx tests/e2e/farm.ts` | passed |
| Awkward moments: double clicks, dropped line, late arrival, server gone | `node --import tsx tests/e2e/ui.ts` | passed |
| Real mouse capture (pointer lock) | `node --import tsx tests/e2e/pointer.ts` | passed |

The three stories cover: create a room, join by link, a catch, results, switched roles, the duel verdict; a wrong photo, a reload in mid-hunt, the clock running out; the farmer leaving, and practice in both roles. Blocked shots, photos during a transformation, animals standing in front of each other, a card used twice, and a hider who never comes back are covered by `npm test`.

## Frame rate

`npm run perf`: 107 animals on the largest farm, 1920×1080, seen by a hider.

| quality | processor | FPS | slowest 5 % of frame gaps | script per frame, median / p95 | draw calls | triangles |
|---|---|---|---|---|---|---|
| high | full | 119 | 8.5 ms | 2.6 / 3.9 ms | 34 | 187k |
| medium | full | 120 | 8.4 ms | 2.4 / 3.0 ms | 20 | 117k |
| low | full | 119 | 8.5 ms | 2.1 / 2.7 ms | 15 | 67k |
| high | 4× slower | 42 | 92 ms | 9.5 / 68.8 ms | 31 | 180k |
| medium | 4× slower | 28 | 117 ms | 16.2 / 97.3 ms | 30 | 166k |
| low | 4× slower | 67 | 25 ms | 11.3 / 20.3 ms | 13 | 63k |

- Calls and triangles depend on where the hider happens to stand. Looking over the whole farm they reach 155 calls and 605k triangles, and the machine still holds 113 FPS.

- The screen runs at 120 Hz, so about 118 is the ceiling.
- Medium below high on the slowed processor makes no sense as a property of the settings. It is most likely the other programs on the machine.
- The slowed rows only slow the processor. The graphics card stays a 3060 Ti, so they say nothing about integrated graphics.
- **The 60 FPS laptop target is not proven.** It needs a run on a real laptop.

Initial load: **2.92 MB** over the wire in 30 requests (target: about 3 MB). The next models have to load later.

## Network

`npm run loadtest`: 8 players and 100 real animals over real sockets with added delay.

| line | down | corrections of one's own body, p95 | jumps of other animals, per minute |
|---|---:|---:|---:|
| 15 ± 4 ms | 13.7 KB/s | 0 cm | 0 |
| 60 ± 35 ms with 220 ms stalls | 13.3 KB/s | 0 cm, worst 20 cm | 68 |

The server used at most 5 % of its time budget on one core.

Jumps are counted over the whole herd. On the bad line most of them are small and happen in the moment after a stall, when about 45 walking animals are put right. In simulated time, where the speed of this machine does not matter, the same line gives 14 a minute.

**Does a bad line give a player away?** A body that hesitates while walking would. NPCs hesitate on purpose 4 times per minute of walking; players on either line did not once in this run, and at most 1.3 times in earlier ones. Stutter therefore does not mark the players. The reverse is worth watching for: somebody who never hesitates could stand out to a very patient farmer.

**Voices.** With eight people talking without a pause, each listener received 19 KB/s of voices on average and 22 KB/s at most, 153 KB/s for the whole table. People who take turns cost a fraction of that, because silence is not sent. Measured with `npm run loadtest -- 25 0 8` on one machine, so it says nothing about how a bad line sounds.

## Balance

`npm run balance`: bots on both sides with the real rules. At 30 rounds a percentage can easily be 15 points off.

- *still*: hiders stand in place. *perform*: they eat, follow the herd, answer the bell, and change when it is safe.
- *spray*: the farmer photographs whatever is nearest. *observe*: waits for evidence.

**Before** (every hider has to be found, no limit on wrong photos), the watching farmer against performing hiders won 4 / 2 / 0 / 0 / 3 % with 3 / 4 / 5 / 6 / 8 players. Longer rounds, earlier hunger and a shorter jam changed nothing. The cause was the goal itself: a bot that is right a third of the time will not be right six times in a row.

**Now** (one to three photos needed, film for three to eight mistakes, 6 s jam):

| players | hiders | farmer | rounds | farmer wins | out of film | photos per round | of them good |
|---:|---|---|---:|---:|---:|---:|---:|
| 3 | still | spray | 30 | 20 % | 80 % | 2.8 | 7 % |
| 3 | still | observe | 30 | 70 % | 0 % | 1.3 | 53 % |
| 3 | perform | spray | 30 | 20 % | 80 % | 3.0 | 7 % |
| 3 | perform | observe | 30 | **53 %** | 3 % | 1.5 | 36 % |
| 4 | still | spray | 30 | 17 % | 83 % | 3.7 | 4 % |
| 4 | still | observe | 30 | 90 % | 0 % | 1.2 | 73 % |
| 4 | perform | spray | 30 | 17 % | 83 % | 3.6 | 5 % |
| 4 | perform | observe | 30 | **57 %** | 0 % | 1.7 | 34 % |
| 5 | still | spray | 30 | 20 % | 80 % | 5.1 | 12 % |
| 5 | still | observe | 30 | 77 % | 0 % | 2.5 | 68 % |
| 5 | perform | spray | 30 | 3 % | 97 % | 5.5 | 11 % |
| 5 | perform | observe | 30 | **27 %** | 3 % | 2.6 | 40 % |
| 7 | still | spray | 30 | 20 % | 80 % | 7.6 | 18 % |
| 7 | still | observe | 30 | 93 % | 0 % | 3.8 | 78 % |
| 7 | perform | spray | 30 | 13 % | 87 % | 7.6 | 14 % |
| 7 | perform | observe | 13 | **69 %** | 0 % | 4.6 | 50 % |

**What this says.** Photographing everything now runs out of film in four rounds of five and never wins more than one in five. Standing still is the worst thing a hider can do. A patient farmer and hiders who act well are close to even at 3, 4 and probably 7 players. Five players favour the hiders, but 27 % of 30 rounds is also compatible with 40 %.

**What it does not say.** Rounds for eight are missing: the machine managed four of them. Bots are not people, who laugh, panic and watch better than this farmer does.

## Decisions that differ from the brief's defaults

- **A miss costs 6 seconds and a frame.** The brief had 8 seconds and no film. With a flat jam alone, photographing everything won about half of all duels; a jam that grew with every miss stopped that, but left a farmer standing around for 17 seconds.
- **Some are enough.** The brief asks for every hider. See above.

## Found while measuring, and fixed

- Every animal body left a small texture on the graphics card when it was thrown away: 34 more after each round. Now the count stays the same.
- The first room, and the first round for two, made the server work out its walking maps on the spot and froze every other room for a few hundred milliseconds. That now happens before the server accepts visitors.
- After a rematch an animal could be missing from somebody's screen for most of a round. The filter that sends only news compared it with an animal of the round before that happened to have the same number.
- Behind a tunnel all visitors looked like one address and would have shared one limit of 32 connections (64 now). See `ADDRESS_HEADER` in [DEPLOY.md](DEPLOY.md).

## Known limits

- **Nobody has listened to the sound.** It is synthesised in code and its timing and range are tested, but how it sounds is unchecked. The same goes for the voice chat: packets arrive, are decoded and played, in Chromium with a recording instead of a microphone.
- A modified client could work out who is human in one case: an animal that changes species keeps its ID in the snapshots, and NPCs never change. Hiding that would need new IDs on every change.
- The jokes were not read by anyone outside the project, in either language.
- Not tried with a screen reader, on a phone, or in Firefox or Safari.
- The end-of-round photo and the farmer's own view differ slightly in eye height: the model's eyes are at 1.46 m, the camera at 1.62 m.
- While the camera is jammed and the farmer is walking, the others do not see the stuck paper.

## For the first evening with friends

1. Do hiders actually perform, or do they find a corner?
2. **Who wins more often?** The server writes one line per round, see [DEPLOY.md](DEPLOY.md). Far from half and half is worth a change of `NEED` or `FILM` in `src/shared/constants.ts`.
3. Is the growl heard, and does it lead the farmer to the right place?
4. Does anybody recognise a friend by how smoothly they walk?
5. Is 6 seconds of jam funny or just long? Does the last frame feel tense?
6. How loud is everything?
