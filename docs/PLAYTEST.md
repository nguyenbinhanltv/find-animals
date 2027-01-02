# Play-test notes

Measured on 2 January 2027, with the big farm, ten species, chores, the ten events and the four seasons. Where it says "before the seasons", the numbers are from the version of that morning. Every number comes from a script in this repository, so it can be repeated. Everything here was played by scripts and bots. **No group of friends has played it yet.**

**Machine:** Intel i5-12400F, GeForce RTX 3060 Ti, 32 GB, Windows 11, Node 24, Chromium from Playwright. Other programs were busy during all measurements, so timings are on the pessimistic side and vary between runs. This is a desktop, not the mid-range laptop the targets are about.

## What was run

| Check | Command | Result |
|---|---|---|
| Rules, rooms, prediction, who hears whom, real server over sockets | `npm test` | 590 of 590 passed |
| Two people in two separate browser processes, three stories | `npm run test:e2e` | all three passed |
| Six rounds in one room, counting leftovers | `npm run test:rematch -- 6` | nothing piled up |
| Saucer, three o'clock, power cut and radio in two browsers, a family portrait, and the strip afterwards | `node --import tsx tests/e2e/events.ts` | passed |
| Broken lines: a tab without network, a farmer who comes back, a new server | `line.ts` and `move.ts` in `tests/e2e` | passed |
| Four people with (simulated) microphones, one of them refused | `node --import tsx tests/e2e/talk.ts` | the hiders heard each other, the Farmer received not one packet |
| A chore from the list, the photograph, life as a ghost, bicycle, tower and field glasses, with real keys | `node --import tsx tests/e2e/farm.ts` | passed |
| Awkward moments: double clicks, dropped line, late arrival, server gone | `node --import tsx tests/e2e/ui.ts` | passed |
| What a season does to the rules, in a real page: animals in heaps of leaves through the lens, the words during a shower, trails after a broken line, practice through the year, no new shader at a change of season | `node --import tsx tests/e2e/almanac.ts` | passed |
| Real mouse capture (pointer lock) | `node --import tsx tests/e2e/pointer.ts` | passed |

The three stories cover: create a room, join by link, a catch, results, switched roles, the duel verdict; a wrong photo, a reload in mid-hunt, the clock running out; the farmer leaving, and practice in both roles. Blocked shots, photos during a transformation, animals standing in front of each other, a card used twice, and a hider who never comes back are covered by `npm test`.

## Frame rate

`npm run perf`: 107 animals on the largest farm, 1920×1080, seen by a hider.

| quality | processor | FPS | slowest 5 % of frame gaps | script per frame, median / p95 | draw calls | triangles |
|---|---|---|---|---|---|---|
| high | full | 120 | 8.4 ms | 3.2 / 3.9 ms | 67 | 316k |
| medium | full | 120 | 8.4 ms | 3.2 / 4.1 ms | 74 | 322k |
| low | full | 119 | 8.4 ms | 3.4 / 4.4 ms | 69 | 234k |
| high | 4× slower | 31 | 58 ms | 24.3 / 50.1 ms | 127 | 543k |
| medium | 4× slower | 30 | 58 ms | 25.3 / 44.3 ms | 122 | 517k |
| low | 4× slower | 52 | 33 ms | 15.4 / 24.5 ms | 58 | 220k |

During each of the ten events, one after the other, high quality stayed at 120 FPS. The power cut costs most: 134 calls and 550k triangles.

- Calls and triangles depend on where the hider happens to stand. Looking over the whole farm they reach 155 calls and 605k triangles, and the machine still holds 113 FPS.

- The screen runs at 120 Hz, so about 118 is the ceiling.
- On the slowed processor three times as many triangles were in view as in the run before the events, which gave 42 / 28 / 67 FPS. The two runs cannot be compared directly.
- The slowed rows only slow the processor. The graphics card stays a 3060 Ti, so they say nothing about integrated graphics.
- **The 60 FPS laptop target is not proven.** It needs a run on a real laptop.

Initial load: **3.05 MB** over the wire in 30 requests (target: about 3 MB). The fox already loads after the title page. So must everything that comes next.

### The wide map

The tables above and the seasons below are from the map of 96 × 76 m. This is the one of 120 × 92 m, with 127 animals, at 1920×1080, on the same machine:

| season, seen by | high | medium | low | draw calls and triangles on high |
|---|---:|---:|---:|---|
| summer, a hider | 120 FPS | 120 FPS | 120 FPS | 143, 825k |
| summer, a hider, once more | 120 FPS | 120 FPS | 120 FPS | 51, 342k |
| winter, a hider | 113 FPS | 120 FPS | 120 FPS | 55, 350k |
| spring, a hider, a few hours earlier | 118 FPS | 114 FPS | 120 FPS | 76, 498k |

- During the ten events high quality stayed at 119 to 120 FPS in summer and 112 to 120 in winter.
- While another program worked on the same graphics card, high quality in summer gave 95 FPS, and 87 to 103 during the events. In another busy run the page crashed. It did not happen in the four runs after that, and the cause was not found.
- On a processor slowed down four times the three qualities gave between 35 and 52 FPS. The graphics card was still a 3060 Ti.
- The first download is **2.70 MB** in 33 requests.

### The seasons

Six pages stood side by side, one of them the version from before the seasons, and took turns in front of the same four views of the large farm (`node --import tsx tests/e2e/cost.ts <old dist folder>`). Whole frame, with the graphics card made to finish it, high quality, 1920×1080, average of the four views:

| | fastest quarter of the frames | median | against before, median |
|---|---:|---:|---:|
| before the seasons | 11.5 ms | 14.7 ms | |
| summer | 12.6 ms | 15.0 ms | +2 % |
| autumn | 11.4 ms | 13.9 ms | −6 % |
| winter | 12.3 ms | 15.2 ms | +3 % |
| spring | 12.5 ms | 14.7 ms | 0 % |
| spring, while it pours | 12.4 ms | 14.5 ms | −1 % |

- **The plan wanted less than 5 % more frame time per season. That is likely, and not proven.** The computer was busy with other work, and the herd stands somewhere else each time, which alone makes 27 or 62 draw calls out of the same view. In the fastest quarter the differences run from −1 to +10 %.
- `SEASON=winter npm run perf`, and the others, on the same busy computer: 97 to 104 FPS in autumn and spring, 92 to 103 in winter with one dip to 78. That is not comparable with the 120 above.
- The plants and props of a season add up to 9 % more triangles on the large farm in autumn and spring.
- Nothing new is compiled when the season changes: 41 shader programs all year round.
- The first download is 3.26 MB now, measured the same way as 3.18 MB before the seasons.

## Network

`npm run loadtest`: 8 players and 100 real animals over real sockets with added delay.

| line | down | corrections of one's own body, p95 | jumps of other animals, per minute |
|---|---:|---:|---:|
| 15 ± 4 ms | 13.4 KB/s | 0 cm, worst 4 cm | 0 |
| 60 ± 35 ms with 220 ms stalls | 12.9 KB/s | 0 cm, worst 24 cm | 47 |

The server used at most 3 % of its time budget on one core in this run, and 5 % in an earlier one.

Jumps are counted over the whole herd. On the bad line most of them are small and happen in the moment after a stall, when about 45 walking animals are put right. In simulated time, where the speed of this machine does not matter, the same line gives 14 a minute.

**With the seasons** the traffic stays between 13 and 15 KB/s. A tick of the server takes less than 1 ms on average in every season and event, 4 ms in the slowest hundredth, out of 50 (`SEASON=autumn node --import tsx scripts/ticks.ts`). One load test in autumn ran while other programs held the processor, and there the server fell a second behind. Repeated a few minutes later it used 5 %.

**Does a bad line give a player away?** A body that hesitates while walking would. NPCs hesitate on purpose 4 times per minute of walking; players on either line did not once in this run, and at most 1.3 times in earlier ones. Stutter therefore does not mark the players. The reverse is worth watching for: somebody who never hesitates could stand out to a very patient farmer.

**Voices.** With eight people talking without a pause, each listener received 19 KB/s of voices on average and 22 KB/s at most, 153 KB/s for the whole table. People who take turns cost a fraction of that, because silence is not sent. Measured with `npm run loadtest -- 25 0 8` on one machine, so it says nothing about how a bad line sounds.

## Balance

`npm run balance`: bots on both sides with the real rules, whole rounds, no browser. With 100 rounds a percentage can easily be 10 points off.

- *still*: hiders stand in place. *perform*: they eat, follow the herd, answer the bell, work through their lists, and change when it is safe.
- *spray*: the Farmer photographs whatever is nearest. *observe*: waits for evidence.

**Two sides that both know what they are doing** (*perform* against *observe*), rounds of 6 to 10 minutes, January 2027, 16 to 30 rounds for every number. Farmer wins:

| players | enough chores | photos needed | hunt | summer | autumn | winter | spring |
|---:|---|---:|---:|---:|---:|---:|---:|
| 2 | 5 of 5 | 1 | 6 min | 43 % | 56 % | 63 % | 50 % |
| 3 | 9 of 14 | 1 | 7 min | 42 % | 56 % | 50 % | 38 % |
| 4 | 17 of 21 | 2 | 7 min | 33 % | 44 % | 50 % | 63 % |
| 5 | 23 of 28 | 2 | 8 min | 38 % | 50 % | 56 % | 44 % |
| 6 | 31 of 40 | 2 | 9 min | 38 % | 56 % | 38 % | 50 % |
| 7 | 35 of 48 | 2 | 9 min | 40 % | 56 % | 50 % | 38 % |
| 8 | 47 of 56 | 3 | 10 min | 55 % | 63 % | 50 % | 56 % |

**These are first numbers.** With so few rounds one of them can easily be 20 points off, and the targets were chosen from these same rounds, which flatters them. The aim is 35 to 65 %. The real baseline, 400 rounds for every number, comes once the yard is smaller (step 5 of wave I).

Spring rounds are 30 s longer than the table says, because everybody spends two showers under a roof. On a day without events the hiders need up to two chores more at some tables. In summer the Farmer then won 54, 58, 45 and 50 % with three, five, six and eight players.

In a round 20 to 45 % of the hiders are caught, in a duel 31 to 63 %. With up to three players most of the Farmer's wins come from photos. With eight it is mostly the clock: 6 to 19 % of the rounds end with enough photos in autumn, winter and spring.

**Two ways to play badly:**

| players | 2 | 4 | 6 | 8 |
|---|---:|---:|---:|---:|
| Farmer photographs everything, hiders play well | 3 % | 7 % | 3 % | 0 % |
| Farmer watches, hiders stand still | 87 % | 100 % | 97 % | 100 % |

(30 rounds each, summer, wide map, Farmer wins. Measured with rounds of four minutes and three chores each, not repeated since.)

**What this says.** Both sides have to do something. Photographing at random runs out of film, and standing still loses nearly always. Between two sides that play properly it is close to even at every size of table.

**How the numbers were found.** Every table size got its own number of chores and its own clock. For that the bots played several hundred whole rounds (`scripts/pace.ts`) in which the moment of every chore and every catch was written down. Any bar and any clock can be judged from such a list afterwards, without playing again.

**What it does not say.** Bots are not people, who laugh, panic and watch better than this Farmer does. With seven and eight players the Farmer wins mostly on time and hardly ever with enough photos, and only an evening with friends can tell whether that feels right.

### The seasons on the smaller map

`npm run balance -- 400 2000 2,4,7 perform observe season=winter`, and the same for the others. Farmer wins:

| players | summer | autumn | winter | spring | furthest apart |
|---:|---:|---:|---:|---:|---:|
| 2 | 55 % | 54 % | 57 % | 61 % | 7 points |
| 4 | 55 % | 59 % | 59 % | 62 % | 7 points |
| 7 | 47 % | 55 % | 52 % | 52 % | 8 points |

400 rounds per cell, and 800 for seven players in summer and spring. Such a number can be 5 points off, with 800 rounds 3 or 4. The aim was 35 to 65 % everywhere and no two seasons more than 10 points apart at the same table. Autumn, spring and winter were measured with the final rules. Nothing that changed after the summer and winter rounds touches those two seasons.

**How the numbers were found.** At first the Farmer won 66 to 70 % of all rounds in spring. Without rain it was 53 or 54 %, and a Farmer who pays no attention to who gets wet won just as often. So it was the time that the hiders spent under a roof. Showers were 18 seconds in every minute, now they are 14 seconds about every two minutes. With seven players that still left 60 % against 47 % in summer, over 800 rounds, and nearly all of it on time. So a round in spring is 12 seconds longer. In autumn the bot hiders napped in every other heap of leaves instead of doing their chores. They do that less now, which is a change of the bots and not of the rules.

**Two tests that a rule had to pass.**

| | 2 players | 4 players | 7 players | had to be |
|---|---:|---:|---:|---|
| Winter: a Farmer who only follows marks in the frost wins (`npm run balance -- g8`) | 9 % | 22 % | 6 % | under 50 % |
| Autumn: hiders who lie in a heap of leaves all round lose (`npm run balance -- g9`) | 92 % | 99 % | 97 % | over 90 % |

100 rounds per cell.

A Farmer who only follows trails that begin where something has just happened won 61 / 57 / 50 % with 2, 4 and 7 players, in an earlier run of 100 rounds each. That is no better than the ordinary Farmer. Most of it is the clock: one who never takes a picture already won 56 / 36 / 55 % against the same hiders.

**Errands.** Real animals do every kind of chore about as often as in a round without seasons, within 7 %. The gate latch is the exception, with about two thirds.

**What this does not say.** Bots do not see coats against the frost, and they find a heap of leaves no prettier than any other place. Whether people read trails better than bots do is open.

## Decisions that differ from the brief's defaults

- **A miss costs 6 seconds and a frame.** The brief had 8 seconds and no film. With a flat jam alone, photographing everything won about half of all duels; a jam that grew with every miss stopped that, but left a farmer standing around for 17 seconds.
- **Some are enough.** The brief asks for every hider. See above.

## Found while measuring, and fixed

- Every animal body left a small texture on the graphics card when it was thrown away: 34 more after each round. Now the count stays the same.
- The first room, and the first round for two, made the server work out its walking maps on the spot and froze every other room for a few hundred milliseconds. That now happens before the server accepts visitors.
- After a rematch an animal could be missing from somebody's screen for most of a round. The filter that sends only news compared it with an animal of the round before that happened to have the same number.
- Behind a tunnel all visitors looked like one address and would have shared one limit of 32 connections (64 now). See `ADDRESS_HEADER` in [DEPLOY.md](DEPLOY.md).
- In the large yard in autumn five of the 19 heaps of leaves hid people but were not drawn. The drawing had room for 14, from before the farm was made wider. It now takes the number from the map.
- In the small yard the third carrot bed and the post of one trap camera had been cleared away with what stood close to the hurdles. Thieves were sent to an empty place, and one could walk through the camera. A test now checks that something stands wherever somebody is sent.
- Three more limits dated from the narrower farm. From the corners of the large yard the mountains were cut off in the middle of the picture, the arrows for the farm bell and the saucer did not reach the far corner, and at three o'clock whoever moved more than 75 m away was named but not drawn as a blur.

## Known limits

- **The seasons have been looked at in pictures and played by scripts, not by people.** A rabbit with the pale coat is about a quarter harder to see on the pale meadow of autumn and winter than in summer.
- **Twice a browser tab crashed during these tests,** once in winter and once in autumn, both times while the computer was short of memory. 48 further rounds, old version and new side by side, went through without a crash, and the page takes as much memory after four rounds as the old one (417 against 407 MB). The cause is not known for certain.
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
7. Does anybody look at the trails in winter? Does the rain feel like a chance or like a break?
8. Which season does the group ask for again, and which one does somebody want to skip? Every rule has a switch in `src/shared/season.ts`.
