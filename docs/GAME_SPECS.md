# Lộ Đuôi! (Barnyard Alibis): game specification

[Play in a desktop browser](https://find-animals.alandev.io.vn) · 2–8 friends · private rooms · 1 farm in two sizes · 4 species · Vietnamese and English

This describes the game as it is in the code, not as it was planned. What is planned next is in [UPGRADE_PLAN.en.md](UPGRADE_PLAN.en.md). Measurements are in [PLAYTEST.md](PLAYTEST.md), hosting is in [DEPLOY.md](DEPLOY.md), models are in [ART.md](ART.md).

**The idea.** One player is the Farmer and has a camera. Everybody else is a chicken, duck, pig or goat in a yard full of real ones. The Farmer has to photograph enough impostors before time or film runs out. A wrong photo jams the camera and costs a frame. Hiders have to live like livestock, because an animal that never eats gets a loud stomach.

## 1. Round flow

| Phase | Length | What happens |
|---|---|---|
| Lobby | open | Everybody runs around the full yard as an animal, with name tags and free changes of species. 14 NPCs keep them company. Nobody can be photographed. The host starts the round. |
| Loading | up to 12 s | Ends as soon as every connected player has loaded. |
| Preparation | 15 s | Hiders pick a species within 5 s, or the farm picks one. They start next to animals of that kind and can already move, act and change. The Farmer waits in a darkroom and receives nothing from the yard: only the clock, the number of hiders, their own card, and who is in the room. |
| Hunt | 90, 135 or 180 s | See the table below. |
| Results | open | The photo of the round stays for up to 8 s (each player can skip it), then the report. |

**Who wins.** The Farmer wins with enough photos of hiders. The hiders win together, including those who were caught, when time runs out first or the Farmer has used up the film. Only wrong photos cost film. Somebody who leaves does not count as a photo, but the Farmer never needs more photos than there are hiders left to take. Both numbers are on screen for everybody all round.

| Players | Hiders | Photos needed | Film | NPCs | Hunt | Yard | Cart visits |
|---:|---:|---:|---:|---:|---:|---|---:|
| 2 | 1 | 1 | 3 | 16 | 90 s | small | 3 |
| 3 | 2 | 1 | 3 | 24 | 135 s | full | 5 |
| 4 | 3 | 1 | 4 | 24 | 135 s | full | 5 |
| 5 | 4 | 2 | 5 | 24 | 135 s | full | 5 |
| 6 | 5 | 2 | 6 | 32 | 180 s | full | 6 |
| 7 | 6 | 3 | 7 | 32 | 180 s | full | 6 |
| 8 | 7 | 3 | 8 | 32 | 180 s | full | 6 |

**Who is the Farmer.** Picked at random among those who have farmed least, and not the same person twice in a row if somebody else is due.

**Two players: a duel.** Two legs with swapped roles. The faster catch wins. One catch beats none. No catch in either leg, or the same time, is a draw.

**After a photo that hits.** The hider is revealed by name to everybody and moves to the audience. They watch through the Farmer's lens and can send six reactions, which only the audience sees.

**Results.** Winner and why (photos, time, film, or everybody left), who was caught, when and as what, who got away and as what, photos taken and missed, and for two players the state of the duel. One picture is rebuilt in 3D with names on it:

1. the wrong photo that had the most hidden players in the frame, all of them named;
2. otherwise the last catch, with only the caught player named;
3. otherwise a portrait of a survivor.

Wins are counted per player and per round for as long as they stay in the room. Winning a duel as a whole adds nothing.

**Again.** After the photo's 8 s the host can start the next round. If all guests are ready and the host does nothing, it starts by itself after another 10 s. The host can also take everybody back to the lobby.

## 2. Controls and movement

| Input | Hider | Farmer |
|---|---|---|
| `WASD` or arrows | move, relative to the camera | same |
| `Shift` | run | run, not while aiming |
| Mouse | look. The animal only turns with it while it walks | look |
| `1` `2` | the two actions of the species | |
| `3` | call | |
| Hold `Q` | wheel: move the mouse to a species, let go to change | |
| Right button | | hold to aim |
| Left button | | photograph, once in focus |
| `E` | | throw grain |
| `F` | card, once per round. Echo: hold to aim, let go to use | card, once per round |
| `Esc` | give the mouse back. The round goes on | same |

Hiders have a third-person camera. The Farmer has a first-person one with visible hands and camera. The mouse is captured during play.

### Species

| | Chicken | Duck | Pig | Goat |
|---|---|---|---|---|
| Walk / run, m/s | 1.45 / 4.1 | 1.3 / 3.3, swims 2.35 / 2.7 | 1.35 / 4.5 | 1.65 / 4.7 |
| Body radius, m | 0.20 | 0.23 | 0.40 | 0.36 |
| `1` | **Peck**, 1.7 s | Preen, 1.9 s | **Root**, 2.0 s | **Chew**, 2.0 s |
| `2` | Scratch, 1.6 s | **Dabble**, 1.8 s | Roll, 2.4 s | Hop, 1.1 s on the spot, 0.65 s onto a bale |
| `3` | Cluck | Quack | Oink | Bleat |
| Only this one | fits through the holes in some fences | swims in the pond | skids, and stays muddy for 25 s after a roll in the mud | jumps onto single hay bales up to 2.1 m away |

Bold is the action that eats.

Every animal moves through the same function, whether a person, an NPC or a bot is inside. So these habits apply to all of them:

- Bodies walk where the nose points. They accelerate, brake and turn at the pace of their species.
- Actions need a full stop, and the animal brakes for one by itself. Running breaks an action off with a start.
- A sprint after more than 0.6 s of standing still begins with a flinch of 0.25 s. Getting up from sitting takes 0.25 s too, without the flinch.
- Whoever stands still for 8 s sits down.
- Each animal has one of four coats and a size between 93 and 108 %.

The Farmer moves freely in any direction and has none of these habits.

### Changing species

The change takes 0.8 s on the spot. For another 0.4 s the new animal can walk and run but not act. The next change is possible 12 s after the last one began. It leaves a burst of golden dust, and a hybrid call that carries up to about 17 m.

The wheel says in advance why a change would fail: same species, cooling down, busy jumping onto a bale, too tight, or in the water. A goat on top of a bale counts as too tight. Eating, other actions and sitting do not block a change, they are interrupted by it.

## 3. Hunger and food

Every animal has a stomach, players and NPCs alike. It starts over when the hunt begins. NPCs get a random delay of up to 12 s, so that they do not all growl together.

| Since the last meal | Effect |
|---|---|
| 35 s | A private warning on the hider's screen |
| 40 s | The stomach growls. Anyone within about 15 m hears where it came from |
| every 10 s more | It growls again |

A meal counts when the eating action is carried through at a food spot that suits the species **and is not the one used last time**. The eating key lights up near food, or says "Same spot". Only the last spot is remembered, so two neighbouring ones are enough. Food never runs out.

| Food | For | Full yard | Small yard |
|---|---|---:|---:|
| Trough | all | 4 | 2 |
| Chicken tray | chicken, duck | 2 | 0 |
| Grass | chicken, goat; one spot in the full yard also pig | 9 | 3 |
| Dirt | chicken, pig | 7 | 2 |
| Water | duck | 9 | 6 |
| Spill from the cart, grain | all | temporary | temporary |

## 4. The feed cart

The only scheduled event. A bell rings 8 s into the hunt and every 30 s after that. The cart then crosses the yard one way in 13 s, on a path of about 23 m, and comes back on the next visit. It blocks bodies and views, also while it is parked at either end. It drops feed three times per crossing. Each pile lasts 21 to 25 s and is food for everybody.

- **The bell.** Most animals within 19 m of the middle of the route react and gather there. Ducks go in line. Goats often climb a hay bale to watch. Of those lying down, more than half stay down.
- **A spill.** Most within 12 m go and eat. Chickens usually run.

Nobody has to, but an animal that never looks up stands out.

## 5. The Farmer's tools

| Tool | Rule |
|---|---|
| Camera | Hold the right button to aim. Keep one animal in the centre for 0.45 s within 10 m, then shoot. Only the nearest animal counts. Walls, hay, the cart, dust and other animals block the shot. Without an animal in focus the shutter does not fire and nothing is lost. Aiming halves walking speed. |
| A hit | The camera is ready again after 1.2 s. |
| A miss | The film jams for 6 s and one frame is gone. The last frame is announced to everybody. The innocent animal stares into the lens for 2.6 s. Most real animals within 8 m scatter, the others look up. |
| Grain | Thrown up to 8 m, every 15 s, lies for 12 s. Real animals within 8 m may come. Chickens are the keenest, goats the least. |

The Farmer walks at 2.7 m/s and runs at 4.9 m/s, faster than any animal on land. The pond halves that, so a duck swimming at full speed gets away there.

Every print is shown at once to everybody in the round. If a wrong photo happens to have hidden players in it, nobody is told. After the round only the one with the most of them is shown with names.

## 6. Cards

Everybody gets one random card of their role per round. It works once, during the hunt. Echo, Entourage and Quick Fix are not used up when they cannot work. Cards cannot be switched off.

| Role | Card | Effect |
|---|---|---|
| Hider | Echo | Fakes the sound of a change, call and pop, at a point within 12 m that your animal can see. There is no golden dust, so a Farmer who is looking at the spot can tell. |
| Hider | Entourage | The nearest real animals of your kind within 12 m, up to three, follow you for 4 s. |
| Hider | Hay Fever | A cloud of dust, 2.1 m in radius, stays where you made it and blocks every photo through it for 2 s. Your sneeze carries 22 m. |
| Farmer | Quick Fix | Ends a jam at once. |
| Farmer | Quitting Time | A whistle. Most real animals within 12 m run a few steps toward the barn and look at its door. Some never listen. |

## 7. The herd

NPC minds can only press the keys a player has. Each one has its own energy, appetite, loyalty and oddness.

- **Everyday life.** They graze, stay put for 12 to 32 s and lie down after the first 8, follow a friend, keep to the hobbies of their species, and stroll.
- **Things only a person would do.** They also walk in circles, run for no reason, turn on their heel, call three times in a row, or stare at the Farmer. That is deliberate, so that odd behaviour is a hint and never proof.
- **Reactions.** They notice the bell, spills, grain, a wrong photo and the whistle after a random delay of 0.1 to 2 s. A share of them ignores each one. Only a wrong photo is never ignored.
- **Getting around.** Walking maps per body size, with a light push so that bodies do not stack.

NPCs never change species and do not flee from the Farmer as such. Nothing keeps them with their own kind: they are often on their own.

## 8. The farm

| | Full yard, 3 players or more | Small yard, 2 players |
|---|---|---|
| Playable area | 59 × 47 m | 36.5 × 29.4 m |
| Areas | yard, barn, coop, haystack row, mud pen, pond, orchard, kitchen garden | yard, haystack row, mud pen, pond |
| Food spots | 31 | 13 |

The barn has two doors. Almost everything solid blocks views up to its height: haystacks, bales, hedges, sunflowers, crates, bushes, trees, the coop and the barn walls. Fences stop bodies but not cameras. Some have a hole for chickens.

## 9. Presentation

- **Look.** Hand-painted wooden toys in late-afternoon light. All models come from Blender scripts in this repository and use vertex colours instead of image textures.
- **Sound.** Everything is synthesised in code. What the animals, the cart and the Farmer do is placed in space and fades with distance. Only the bell is heard everywhere. Music plays in the menu, the lobby and the results, never during a round. A setting shows the direction of important sounds on screen. It is off by default.
- **Secrecy.** Inside a round nobody wears a name. Snapshots do not say who is human, IDs are shuffled, and only you are told which animal is yours.
- **Settings.** Language, five volumes, mouse speed, inverted mouse, less shake, softer flashes, sound directions, picture quality. Automatic quality only steps down.
- **Writing.** Both languages are written separately, with their own captions under the photos.

## 10. Practice alone

The same rules with three bots, as Farmer or as hider, running inside the browser. It is always a table of four: full yard, 24 NPCs, 135 s, no duel. You keep your role until you swap it. A hidden tab pauses the game. The bot Farmer receives only what a person in that seat would. Bots cannot be added to a room with friends.

## 11. Talking

People can talk to each other in the game. It runs over our own server and nothing is recorded. The microphone is off in every new room until you switch it on: **hold `V`** or **always on**. The host can close voices for everybody while no round is running.

| Who talks | When | Who hears it |
|---|---|---|
| Anybody | Lobby, loading, results | Everybody |
| A hider | Prep and hunt | The other hiders and the photographed ones, never the Farmer |
| The Farmer | Prep and hunt, only while `V` is held | Everybody, as a megaphone |
| A photographed hider | Until the results | Other photographed ones |
| Somebody waiting for the next round | During a round | Others who wait |
| Two players alone | Always | Each other |

**Talking is calling.** While you talk in a round your animal opens its beak and mutters. That can be heard up to 8 m away. All other animals mutter every now and then too, about once in 20 s, and so does the animal of somebody who never talks. A muttering animal therefore proves nothing, but it is worth a look.

**Who decides.** The server, for every 20 ms, from the same roles the rules use. The Farmer's browser never receives a hider's voice, and nothing tells it that somebody talks. A seat's secret token opens the line, a newer window replaces an older one, and nobody can send more than 60 packets a second.

**On screen.** A line in the corner shows whether you are heard, by whom, and who is talking. In the lobby, at the results and in the pause there is a sheet with the switches and a volume for each person. What you set there is forgotten when you leave the page.

**Limits.** The sound travels in one ordered stream. On a bad line it comes late, up to about a fifth of a second more, and after a jam the old part is skipped. Talking needs Chrome, Edge or another browser with audio encoding, and a page with https. Others can listen where the browser can decode.

## 12. Rooms and connection

Rooms are private. They have a code of four letters and an invite link. There are no accounts and nothing is stored on the server.

**Coming back.** A browser that loses the line reconnects by itself, and reloading the tab works too. Within 30 s you get the same seat, animal, card and wins back. After that the seat is gone.

The server notices a closed tab at once. A line that says nothing for 2.5 s counts as gone until it speaks again, and is cut after 9 s. The browser gives up on a silent server after 4 s and dials again.

| What happens | Result |
|---|---|
| Somebody joins during a round or its results | They wait for the next one and see only the clock and the player list. |
| A hider loses the connection | Their animal goes on living like any other, for at most 30 s per round, and can be photographed. The Farmer is not told. After 30 s it counts as gone, marked "went home", which is not a photo. |
| The Farmer loses the connection during the hunt | The yard and the clock stand still and everybody sees why, for at most 30 s per round. It goes on 1.5 s after the Farmer is back. If nobody comes, the round is cancelled and everybody is back in the lobby. |
| Somebody leaves on purpose | The same, without the 30 s. |
| The last hider is gone before the hunt starts | The round is cancelled. |
| The host leaves or loses the connection | The next connected player becomes the host at once. A host who comes back in time gets the role back. |
| One person sits alone in a lobby for 30 min | The room closes. |
| The server is replaced by a new version | Running rounds are finished first, for up to 5 minutes. A table in the lobby or at the results moves to the new server by itself and keeps its code. Wins start at zero. |
| The server crashes | All rooms are lost. |

**How good is the line?** A corner shows the time to the server and back, and the frames per second. Hold `Tab` for more: jitter, late messages, and a hint whether the line or the graphics card is the problem. In the lobby everybody sees everybody's number. During a round nobody does, since a bad line could give a hider away.

**What is sent.** Animals within 16 m of you are sent 20 times per second, those further away 10 times, and those that do nothing but what was expected 4 times. Who is human plays no part in it.

**What is kept.** After a round the server writes one line without names, addresses or codes: number of players, who won and why, photos, misses, the seconds of the catches, lost connections.

**Technology.** TypeScript throughout. Three.js and Web Audio in the browser, Node and WebSockets on the server. One process runs all rooms at 20 steps per second and decides everything. Browsers send key presses and the view direction, predict their own body, and draw everybody else about 0.1 s in the past, up to 0.35 s on a shaky line. The server judges a photo by what the Farmer saw, up to 0.4 s back.

**Limits.** 200 rooms per process by default, 20 on the live site. One address may keep a tenth of that open, but at least 3.

## 13. Where the numbers live

| To change | Edit |
|---|---|
| Length of the phases, herd size, hunger, time and cooldown of a change, cart, camera, grain, cards, reconnecting | `src/shared/constants.ts` |
| Speeds, sizes and actions of the species, speed of the Farmer | `src/shared/species.ts` |
| Yard, food spots, cart route | `src/shared/map.ts` |
| How movement and changing species work | `src/shared/body.ts` |
| Photos, meals, effects of cards | `src/shared/world.ts`, `src/shared/sight.ts` |
| NPC behaviour | `src/shared/npc.ts` |
| Bots | `src/shared/bots.ts` |
| Order of the phases, duel, results, number of practice bots | `src/shared/room.ts`. The 8 s of the last photo are written here **and** in `constants.ts` |
| Texts | `src/client/ui/i18n.ts`, `src/client/ui/captions.ts` |
| Who hears whom, and the quality of the sound | `src/shared/voice.ts` |
| How far sounds carry | `src/client/audio/ranges.ts`. The server also cuts off changes, growls and sneezes in `src/shared/world.ts` |

Checks: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run test:rematch`. Measurements: `npm run balance`, `npm run perf`, `npm run loadtest`.

## 14. Known gaps

- **Balance between people is unknown.** The numbers for photos and film come from games between bots, see [PLAYTEST.md](PLAYTEST.md).
- **Only one event.** The cart comes at the same times, on the same route and drops feed at the same three points in every round. Anybody who has played once knows it in advance.
- **Cheating.** An animal keeps its ID when it changes species, and only people change. A modified client could use that to spot a player.
- **Untested:** the sound by ear, a mid-range laptop, other browsers than Chromium, phones, and a real group of friends.
- **Not there:** public matchmaking, text or voice chat, progression, unlockable looks, touch controls, more than one farm, room options, removing a player from a room.
