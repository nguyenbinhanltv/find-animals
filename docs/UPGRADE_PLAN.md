# Barnyard Alibis: version 2 specification and plan

Started 1 January 2027. This is the working document for version 2: what is being built, in which order, and with which numbers. The rules of the version that is live now are in [GAME_SPECS.md](GAME_SPECS.md).

**Sizes:** S is a few functions. M is one system on both the server and the browser. L is several systems or a lot of new content. Every rule number is a starting value and will be tuned with bot tournaments.

## Status

| Wave | Content | Size | State |
|---|---|---|---|
| **A** | Ping, dropped connections, limited film, load test with 107 animals | M | Done |
| **B** | Voice chat, self-hosted | M | Done |
| **C** | Bigger farm, bigger herd, ten species | L | Done |
| **D** | Tasks, new win rules, ghosts | L | Done, together with C |
| **E** | Ten events | L | Done |
| **F** | Photo strip, match scoring, new cards, tutorial | M | Done, together with E |
| **G** | Four seasons | L | Done, both releases in one. What came out differently is at the end of section 8 |
| **H** | A wider, more beautiful map that stays a Western farm | L | Done. The owner approved it both times |
| **I** | Fixes from the playtest, two Farmers, bare-handed rounds, cutscenes for a catch, roles and species from the hat | L | Approved as a whole on 2 January 2027. Steps 1 and 3 are built. See section 10 |

Each wave ends with tests, a play-through in a real browser, a pull request and a merge into `main`, which deploys it.

**Why in this order.** A is small and useful at once, and its load test decides how far C can go. B depends on nothing else. C comes before D and E because chores and events need its map, and D ships together with C. E needs all species and areas. F is finish, and was meant to wait until a real group had played. G and H need the species, the chores and the events: G so that a season has something to change, H to fill the new land. I needs all species and the final map for its movements and camera angles.

**Decided on 1 January 2027**

| Question | Decision |
|---|---|
| Who wins when time runs out? | The Farmer, from wave D on. Before that it was the hiders |
| Where does voice run? | On our own cluster, through the game server. No outside service, no key, no fee |
| "Talking is calling" | On by default. The host can switch it off |
| The six new species | Goose, sheep, water buffalo, dog, cat, rabbit |

## 1. What the game becomes

A farm 2.6 times as large, with about 100 animals of ten species. Hiders can no longer sit still until the clock runs out: their team has a **list of chores to finish**, and chores mean walking into the open, changing species and leaving traces. Every half minute something happens to the whole farm. The hiders plan over voice, but an animal whose player talks a lot makes a lot of noise.

These parts depend on each other:
- A bigger farm and a bigger herd make searching harder. The bot Farmer already wins only 0–5 % of rounds with three or more players.
- Chores pull hiders out of cover, which gives the Farmer something back.
- So the bigger farm must not ship without the chores.

## 2. Wave A: foundation

### A1. Ping and smoothness (S)

- **Corner of the screen:** `38 ms · 60 FPS` with a coloured dot. Green up to 80 ms, amber up to 150 ms, red above. It can be switched off in the settings.
- **Hold `Tab`:** ping, jitter, late packets and FPS. Voice has a line of its own in the corner.
- **Names the culprit:** "The connection is slow" is a different message from "This computer is struggling, try a lower picture quality".
- **In the lobby** everybody's ping is shown. **During a round** you see only your own. A ping that jumps at the moment an animal hesitates would give that player away.

### A2–A6

| # | Work | Size |
|---|---|---|
| A2 | **A dropped connection does not ruin the round.** The animal of a dropped player goes on living like a real one for up to 30 seconds and is handed back on return. If the Farmer drops, the yard pauses for up to 30 seconds. | M |
| A3 | **Updating the game does not throw people out.** Today every push to `main` ends all rooms, even if only a document changed. | S |
| A4 | **Limited film, and enough photos win.** Numbers in section 5. A wrong photo costs one frame and a jam of 6 seconds. | M |
| A5 | **An anonymous round log** that shows whether the rules are balanced. No names, room codes, network addresses or voice. | S |
| A6 | **Load test with 107 animals** of the four existing species before the new ones go in. | M |

**Targets for A6:** 60 FPS on an ordinary computer, at least 30 FPS with the processor slowed down four times, less than 20 KB/s per player. Today 40 animals give 41 FPS (slowed down) and 13.7 KB/s. Without changes, 107 animals would need about 30 KB/s. The measures:
- Animals far away are animated less often, use simpler meshes and cast no real shadow. Animals outside the picture are not animated at all.
- Positions of animals near the recipient are sent 20 times a second, farther ones 10 times, motionless ones 4 times. The choice depends only on what everybody can see, so it reveals nothing.
- If that is not enough, the herd shrinks to 70–80. The number of species does not.

## 3. Wave B: voice chat

### Who hears whom

| When | Channel |
|---|---|
| Lobby and results | **Common channel**: everybody talks to everybody |
| Preparation and hunt, hiders | **Team channel**, clear everywhere on the map |
| Hunt, Farmer | Hears no hider. Holding the talk key uses the **megaphone**, which the whole farm hears |
| Photographed | **Ghost channel**: ghosts hear the hiders, the living do not hear the ghosts |
| Two-player rounds | The two hear each other throughout, as there is no team to keep secrets with |

**Talking is calling.** While a hider talks, their animal moves its mouth and makes the sound of its species, audible within about 8 m. Real animals call often too, so this is a hint and not proof. Talking while the Farmer is near becomes a risk worth weighing.

**Voice carries no direction and no distance.** Otherwise the Farmer would only have to listen to know which animal is a person.

### Controls

- Hold `V` to talk, or leave the microphone open. It is off when you enter a room.
- Volume and mute for each person. Indicators show who is talking in the lobby and within the hider team. The Farmer does not see that hiders are talking.
- Groups on Discord can switch voice off for the whole room. Nothing is recorded or stored.

### How it is built

The game sits behind a Cloudflare Tunnel. Cloudflare's documentation does not list UDP among the service types for a public hostname [1], and browser voice (WebRTC) needs UDP to sound right. Voice therefore uses a **second WebSocket to the game server**, separate from the game's own connection, so that a stuck voice packet does not hold up the game.

```
microphone → noise suppression (browser) → speech detection → Opus, 20 ms frames, 24 kbit/s
  → WebSocket /voice → game server: may this listener hear this speaker right now?
  → listener: jitter buffer (60–200 ms) → Opus decoder → speakers
```

- **The server decides** for every packet, from role and phase. A browser never receives a packet it is not allowed to hear.
- **Entry** only with the secret token of a seat in a room.
- **Limits:** packet size and packets per second per speaker. A listener who cannot keep up loses packets and never delays the others.
- **Silence is not sent.**

| Way | Good | Bad | Verdict |
|---|---|---|---|
| **Relay on our own server, over WebSocket** | Works through the existing tunnel. No account, key, fee or open port. The server already knows who may hear whom. | Runs over TCP: on a bad connection voice stutters or lags more than WebRTC would. Uses the cluster's upload bandwidth. | **Chosen** |
| Cloudflare Realtime SFU | One stream up per player, tolerant of packet loss [2]. | Needs a secret key and outgoing traffic from the cluster. 1,000 GB a month free together with TURN, then USD 0.05 per GB [3]. | Fallback if the relay does not sound good enough |
| LiveKit on our own cluster | Full WebRTC quality | UDP ports have to be opened to the internet [4], bypassing the tunnel | Later, if needed |
| Player to player | No server for the voices | Eight players mean seven uploads each. One study found this fine up to about four people [6]. Players learn each other's network addresses. About 15–30 % of connections still need a relay server (old figures, about 2015–2017) [7] | No |
| LiveKit Cloud | Quick to set up | 5,000 free minutes [5], about 10 hours for a room of eight | No |

**Bandwidth (measured):** one talking player costs about 3 KB/s for each listener. With eight people talking at once, each received 19–22 KB/s and the server sent 153 KB/s for that room.

**Mandatory test:** the Farmer's browser receives no voice packet from a hider and does not learn that one is talking.

## 4. Wave C: bigger farm, bigger herd, ten species

### C1. Map (L)

| Players | New yard | Compared with today's large yard (59 × 47 m) | Real animals |
|---:|---|---|---:|
| 2 | 48 × 38 m | 0.7 times (today's duel yard is 36.5 × 29.4 m) | 50 |
| 3–5 | 76 × 60 m | 1.6 times | 70–84 |
| 6–8 | 96 × 76 m | 2.6 times | 90–100 |

It is one map. With fewer players some gates stay closed. For comparison, the other game (see section 11) has a yard of 64 × 52 m and 70–98 animals.

| Area | Purpose |
|---|---|
| Middle yard, barn, coop, hay field, mud hole, vegetable garden, orchard | Kept, with more room |
| **Big lake and stream** | The stream divides the farm and has two bridges. Swimmers can take the short cut |
| **Cornfield** | Blocks the view but can be walked through. The tops shake |
| **Windmill** | Visible from everywhere, for orientation |
| **Market** | Stalls and crates, many hiding places and chores |
| **Old machine yard** | Broken tractor, tyres, places to climb for cats and goats |
| **Rabbit burrows** | Three connected pairs that only rabbits fit through. Coming out raises dust |

Real animals live in groups around these places instead of being spread evenly, so there is always something to compare with. Two feed carts run on two routes.

**New equipment for the Farmer**
- **Bicycle:** 8 m/s, about 12 seconds across the farm instead of 20. It rattles, and no photos from the saddle.
- **Two trap cameras:** mounted on posts. Each sends a blurred picture every 20 seconds. Hiders can knock them askew.
- **Watchtower:** a long view, but no photos from up there.

### C2. Ten species (L)

Every species has a habit that the real ones show often. Whoever wears the costume has to remember the habit.

| Species | Habit to imitate | Strength | Weakness |
|---|---|---|---|
| Chicken | Scratches, runs to grain | Fits through gaps in fences | Often in the open |
| Duck | Walks in single file, preens | Swims | Slow on land |
| Pig | Rolls in mud | Fast | Skids in turns, mud is easy to remember |
| Goat | Climbs hay to look at the cart | Jumps onto things | Easy to see up there |
| **Goose** | Walks up to the Farmer and hisses | Swims, gets in the Farmer's way | Must not dodge |
| **Sheep** | Always follows other sheep | Disappears in the flock | Suspicious when alone |
| **Buffalo** | Chews the cud, wallows | Stays full 1.5 times as long, hides friends behind it | Large and slow |
| **Dog** | Runs after the Farmer, wags | May stay close to the Farmer | Has to stay close to the Farmer |
| **Cat** | Sleeps in the sun, ignores most events | Climbs roofs, fences, machines | Only three places to eat |
| **Rabbit** | Freezes at a noise | The fastest, uses burrows | Given away by moving when it should freeze |

Body values (metres, metres per second, seconds):

| | Goose | Sheep | Buffalo | Dog | Cat | Rabbit |
|---|---|---|---|---|---|---|
| Radius | 0.26 | 0.38 | 0.62 | 0.30 | 0.20 | 0.19 |
| Walk / run | 1.35 / 3.6 | 1.4 / 4.2 | 1.15 / 3.6 | 1.7 / 5.0 | 1.5 / 5.2 | 1.5 / 5.6 |
| Key `1` | Hiss | Graze, eats | Chew the cud, eats | Eat | Lap, eats | Nibble, eats |
| Key `2` | Graze, eats | Shake the fleece | Wallow | Play bow and wag | Wash, or jump up | Stand up and look, or enter a burrow |
| Key `3` | Honk | Bleat | Low | Bark | Meow | Thump a foot |

- Every species needs a model, about ten animations, sounds, texts in two languages, and habits for real animals and bots. Models are made by the Blender scripts in this repository, without paid services.
- The wheel on `Q` gets ten slices. It has to be tried whether picking stays quick and accurate.
- The first download should stay below 3 MB. It is 1.54 MB now.

## 5. Wave D: chores

### New win rules

| Winner | When |
|---|---|
| **Hiders** | The chore bar is full, or the Farmer is out of film |
| **Farmer** | Enough photos, or time runs out before the bar is full |

The biggest change: **when time runs out, the Farmer wins**. Sitting still is no longer a way to win.

| Players | Chores each | Photos needed | Film (wrong photos allowed) | Hunt |
|---:|---:|---|---:|---:|
| 2 | 3 | 1 of 1 | 3 | 220 s |
| 3 | 3 | 1 of 2 | 3 | 220 s |
| 4 | 3 | 1 of 3 | 4 | 240 s |
| 5 | 3 | 2 of 4 | 5 | 240 s |
| 6 | 3 | 2 of 5 | 6 | 250 s, on the map of wave H |
| 7 | 3 | 3 of 6 | 7 | 250 s, on the map of wave H |
| 8 | 3 | 3 of 7 | 8 | 255 s, on the map of wave H |

These are the tuned numbers. The first draft had four chores each for small groups and hunts from 120 seconds. Bots on both sides showed that nobody finishes that.

**The bar is full before every list is.** One unlucky list must not lose the evening for everybody, so about three quarters of all chores are enough. Every table size has its own number, found with bots on both sides: 3 of 3, 4 of 6, 6 of 9, 9 of 12, 11 of 15, 13 of 18 and 15 of 21 for two to eight players. Without the events of wave E up to two more are asked for.

Wave A uses the photo and film columns with today's hunt times and without chores. Running out of time then still means that the hiders win. Two-player rounds stay a pair with swapped roles.

### Doing a chore

1. Everybody has a private list and an arrow that only they can see.
2. Be at the right place as the right species and hold `E`. The animal does something that real animals also do there.
3. A small game of 4–8 seconds appears, such as hitting a rhythm or pulling in the right direction. The view narrows, so the Farmer is easy to miss. It can be broken off, at the cost of the progress made.
4. A finished chore leaves a **trace** in the yard. Real animals cause a fifth to a quarter of all traces. The plan said one third, but players turned out to be quicker than sheep.

| # | Chore | Species | Trace |
|---|---|---|---|
| 1 | **Lay an egg** in a nest | Chicken, duck, goose | A warm egg |
| 2 | **Steal carrots**, three from three beds | Rabbit, pig, goat | Holes in the bed |
| 3 | **Gnaw the gate rope** | Goat, rabbit | Frayed rope, rattling gate |
| 4 | **Push a fence post over** | Buffalo, goat, pig | A tilted post |
| 5 | **Carry the key** from the porch to the gate | Dog, cat | The key is visible in the mouth. Real dogs carry sticks |
| 6 | **Dive for things in the lake**, three spots | Duck, goose | Bubbles |
| 7 | **Mud disguise:** wallow, then reach three points before the mud dries | Pig, buffalo | Mud tracks |
| 8 | **Stand guard** high up for 8 seconds | Cat, goat | None, but everybody can see it |
| 9 | **Lead the flock:** bring three sheep to a meeting point | Sheep | The whole flock has moved |
| 10 | **Dig a burrow**, two times 5 seconds | Rabbit, dog, pig | A heap of earth. Opens another burrow for rabbits |
| 11 | **Pull the hay cart** across a path | Buffalo | The cart stands elsewhere |
| 12 | **Two bells at once:** two people at opposite ends, less than 3 seconds apart | Any | The whole farm hears it. Needs voice |

- Every list needs at least two species, so everybody has to change costume during the round, and changing makes a noise.
- Chore 12 does not appear in two-player rounds.
- **Mischief:** when the bar reaches one third and two thirds, whoever finished that chore picks one of two events. It comes when the next event is due, because an event out of turn would tell the Farmer that a chore has just been finished.

### Ghosts

A photographed hider becomes a ghost: flies freely, unseen, and continues their own chores at half speed. Everybody keeps playing until the end, and each capture slows the hiders down without wiping out that share of the work.

## 6. Wave E: ten events

The first event comes after about 25 seconds, then one every 28–35 seconds, drawn from a deck so that they neither repeat nor can be predicted. Some real animals always get it wrong, so that one mistake stays a hint.

| # | Event | The farm | What a hider has to do | Size |
|---|---|---|---|---|
| 1 | **Three o'clock sharp** | The bell strikes three, a camera exposes the whole yard | Stand still after the third stroke. Whoever moves is a blur in the picture | M |
| 2 | **Roll call** | The loudspeaker calls one species to a meeting point | Be there within 18 seconds if you are one | M |
| 3 | **Power cut** | Dark for 20 seconds, the Farmer has only a torch | Lie down like the others, or use the dark for chores | M |
| 4 | **Flying saucer** | Flies over, lifts one animal and drops it elsewhere | Look up like the herd. If it takes you, carry on in the new place | M |
| 5 | **Fox** | Chases small animals | Small ones run home, large ones close in | M |
| 6 | **Country radio** | 15 seconds of music, the herd bobs along | Keep the rhythm. Off the beat is noticeable | M |
| 7 | **Gust** | Pinwheels turn, straw flies | Read the pinwheel and turn your back to the wind | S |
| 8 | **Sprinklers** | Water in three areas | Duck, goose, pig and buffalo run in. Cat, chicken, sheep and rabbit run out | S |
| 9 | **Burnt rice** | Everybody is hungry at once | Eat within 14 seconds | S |
| 10 | **Overturned cart** | A huge heap of grain | Rush to it, or use the crowd for a chore | S |

Always on: **mind the boots**. Animals step aside when the Farmer runs at them, each species in its own way.

## 7. Wave F: finish

| # | Feature | Size |
|---|---|---|
| F1 | **Photo strip** after the round. Friends who were in the picture unnoticed are circled. Pictures can be copied | M |
| F2 | **Once around the farm:** everybody is the Farmer once, then the scores are added up and silly prizes handed out | M |
| F3 | **Group portrait:** a photo of at least four animals tells how many of them are people, not which | M |
| F4 | **Choose one of two cards.** Echo and Entourage are repaired, and the Red Bow marks one suspicious animal | M |
| F5 | **The first minute:** practise eating, changing and one chore in the lobby | M |
| F6 | **Host board:** cards, voice, "talking is calling", bots for missing players | M |

## 8. Wave G: four seasons

**The idea:** the same farm and the same rules, in another coat every round. The season is obvious at first sight, and the animals live differently in it. Hiders have to live by the season like everybody else.

**Size:** L, in two releases. Release 1 changes how the farm looks and no rule. Release 2 adds habits and rules.

### Decisions

| Question | Decision | Why |
|---|---|---|
| Who picks the season? | By default it goes round: **summer, autumn, winter, spring**, one per round. The host can fix one | If seasons followed the real calendar, many people would play for a whole week and see only one. Summer comes first because today's balance was measured in that setting |
| Change during a round? | No | Four minutes are too short to learn the rules again |
| The two legs of a duel | Same season | The times have to be comparable |
| Is winter snow or frost? | **Hoar frost:** white roofs, hay and grass tips. Yard, roads and the ground under trees stay bare | On an all-white farm white coats vanish and dark ones stand out |
| Can the frozen lake be walked on? | Not yet. Thin ice and mist at the rim only | It needs new walking maps and new braking for every animal, and takes the diving chore from ducks and geese |
| What if a season upsets the balance? | Its rule is switched off, its look stays | Look and rule have separate switches |

### Look and sound

| | Spring | Summer | Autumn | Winter |
|---|---|---|---|---|
| **Light** | Soft morning, drizzle | Noon, green and clear | Golden afternoon, as today | Early morning, bluish, thin mist |
| **Plants** | Apple and cherry blossom, a magnolia at the gate, tulips and daffodils | Dark green crowns, water lilies on the lake, one cherry tree full of fruit | Maples in orange and rust, leaves on the ground, yellow daisies | Bare branches, one rowan with red berries, rows of winter cabbage |
| **Props** | A copper kettle on a wood fire, a cart with tulips and daffodils | Cut hay drying on the paths, a rain barrel with a tin dipper | Carved pumpkins on the gate and the posts, wheat sheaves | An iron fire barrel, full hay racks |
| **In the air** | Petals, drizzle | Nothing, clear sky | Leaves | Frost dust, flakes when it snows |
| **Sound** | Light rain, dripping eaves, frogs | Cicadas that all stop at once | Crickets, dry leaves, wild geese passing | No insects, low wind, a crackling fire |
| **On the briefing** | Watch who runs from the rain. | Find some shade. | Any heap of leaves may be breathing. | Do not lie alone. |

The corn keeps its height and its cover in every season and only changes colour. It hides the whole south of the farm, and the balance depends on it.

### Animals by season

No species gets a new key. A season only changes **where animals rest, where they stand, and when**.

| Species | Spring | Summer | Autumn | Winter |
|---|---|---|---|---|
| Chicken | Scratches wet soil | Dust bath in the shade | Picks grain from the straw | Lies close together on straw |
| Duck | Preens in the rain | On the water at noon | Single file to the stubble | Circles in the open water |
| Goose | Guards the nest | Along the shore | Everybody looks up when wild geese pass | In a group by the ice |
| Pig | Roots in soft earth | Wallows, then rests in the shade | Roots under the trees | Piles up in the barn |
| Goat | Runs from the rain | High up where there is a breeze | Eats the leaf heaps | Stays on the bales |
| Sheep | Under a roof when it rains | All under one tree | Spreads out to graze | Tight together at the hay |
| Buffalo | Ignores the rain | Long wallow, hardly walks | Chews by the sheaves | Lies by the fire barrel |
| Dog | Chases about, muddy | Lies under a tree | Carries sticks, rolls in leaves | Runs in circles |
| Cat | Under the eaves | Stretched out on cool stone | In the sun on a tray | Curled up by the fire barrel |
| Rabbit | Nibbles shoots | In the burrow at noon | Near the vegetables | Livelier, digs more |

Starting values: 70 % of the animals choose a seasonal place to rest, at most 45 % of the herd is there at once, and at least 20 % of each species ignore the season. Behaving differently is therefore suspicious and never proof.

### Rules by season

At most one rule each. Every rule gives both sides something.

| Season | Rule | For the hiders | For the Farmer |
|---|---|---|---|
| **Summer** | None. It is the base for comparison | | |
| **Winter** | **Marks in the frost.** Whoever crosses white grass leaves a dark scuff for 20 seconds, boots included | They see where the Farmer has just been. Marks get lost in the herd, and bare ground keeps none | Follows marks away from a place where something has just happened |
| **Autumn** | **Leaf piles.** Small animals inside cannot be seen from far away | New places to hide | Sees them from 2–4 m. Real animals lie in leaves too |
| **Spring** | **Showers.** About 18 seconds in every minute, with thunder first. Changes, growls and footsteps carry only 60 % as far | A change in the rain is rarely heard | Real animals run for shelter, except duck, goose, pig and buffalo. Whoever stands in the wrong place shows |

**How the marks stay fair**
- Every species leaves **the same mark at the same spacing**. A goat trail that turns into a chicken trail would be proof.
- Marks follow from positions that everybody can see. The server sends nothing extra, and the list of marks holds no animal id.
- About 1.5 m around every change of costume, and around every animal that has rested for a while, stays free of marks.
- Snowfall of 12 seconds replaces the sprinklers and covers all marks.

First simulation, one run per farm: 45–48 % of the herd is moving and leaves 82–149 marks a second. A simple tracker that starts 6 seconds after an animal has left finds the right one about 60 % of the time, and about half the time after 12 seconds. A trail is a hint and not the answer. People may track better than that.

### Steps

**First, a hole to close (done with waves C and D).** Ids and starting places came from a 32-bit seed. A modified client could try all seeds and learn who was added last, which are the people. Real rooms now throw dice from the operating system (`src/server/dice.ts`).

**Release 1: the year is visible**

| # | Step | Size | Needs | Accepted when |
|---|---|---|---|---|
| G1 | **The season number.** `src/shared/season.ts`, one field each in the phase message, the host board and the round report. The results screen names the next season | S | C–F | Two rooms in different seasons do not mix in one process. A late joiner gets the right season. The same seed plays the same round in all four |
| G2 | **Trees, grass, light.** Recoloured in the shader by a colour key, without repainting the ground. Crowns become a mesh of their own so that winter can drop them. Sky, fog and light from a table | M | G1 | No new shader program and no frame over 20 ms at a change. Within 5 % of today's frame time per season. A tap on the host board recolours the lobby at once |
| G3 | **Winter surface.** White on what looks up, not under roofs. Bare ground comes from one shared map. Ice at the rim is a picture only | M | G2 | White no lighter than about `#C9D6E4`. All 40 coats pass a contrast limit on four grounds at 10 and 30 m |
| G4 | **Air.** One mesh for petals, drizzle, leaves and flakes, driven by the clock | S | G2 | One draw call. The same amount near the animals at every quality |
| G5 | **Sound, words and two props per season** | M | G1 | Growls as audible as today. Shown a picture without text, 9 of 10 people name the season. At most 150 KB per season, and the first download does not grow |

The first download is 3.05 MB today, which is right at the limit of about 3 MB. The fox already loads after the title screen, and all seasonal props have to do the same.

**Release 2: the year is played.** It should start after one real evening with chores and events.

| # | Step | Size | Needs | Accepted when |
|---|---|---|---|---|
| G6 | **Habits.** Seasonal rest places per yard as data, and a wider search for them | M | G1 | Nobody gets stuck. Each chore's share of traces from real animals stays within 25 % of today |
| G7 | **Bots that read traces.** `balance.ts` takes a season, and each side can be told to ignore it | M | G6 | A base of 400 rounds per table size without season rules |
| G8 | **Marks in the frost.** `src/shared/tracks.ts`, 20 s, about half the yard, cleared when the hunt starts. A mesh of its own with room for 4,096 | M | G3, G7 | No extra bytes. A person and an animal on the same path leave the same marks. A Farmer who only follows marks wins under 50 % |
| G9 | **Leaf piles.** 5, 9 or 14 per farm, never beside a chore. Start with radius 1.1 m, height 0.7 m and 0.7 m of see-through depth | M | G6, G7 | Every small animal can be photographed from 1.5 m and is hidden from 6 m. A hider who lies in one all round wins under 10 % |
| G10 | **Showers** | S–M | G6, G7 | Both sides hear equally far, and the signs for people who cannot hear shrink as well. No shower starts within 4 s of an event that needs ears |
| G11 | **Verdict.** 150 rounds per cell as a first look, then 400 per season and table size | M | G8–G10 | The Farmer wins 35–65 % in every season. No two seasons are more than 10 points apart at the same table size |

Winter comes before autumn and spring because it is the riskiest and the most wanted. If time runs short, release 1 plus G6 already gives the farm four real seasons.

### Built differently

| Planned | Built | Why |
|---|---|---|
| Release 2 after a real evening | Both releases at once | The owner asked for the whole wave. Every rule has its own switch in `src/shared/season.ts`, so an evening with friends can still undo one without touching the look |
| The herd lies down by an iron fire barrel | The barrel stands outside the fence. Inside, where the herd lies down, are small fires in rings of field stones, and barn lanterns hang on the gate and the barn | Everything there is now what a Western family farm puts out |
| One sees 0.7 m into a heap | 0.65 m, and small animals sink up to 26 cm into the leaves | The head of a hen stuck out of the top and was seen from everywhere |
| At least 20 % of each species ignore the season | As planned, and it is the same ones all round. About one in eight never minds the rain either | An animal that keeps changing its mind would look like a person |
| Geese look up when wild geese pass | Everybody hears them and many species look up, as a small event of its own | Otherwise only the sound would have been there |
| 18 seconds of rain in every minute | 14 seconds, every two minutes or so, and the round is 12 seconds longer (30 on the map of wave H) | Everybody spent so long under a roof that the bot hiders did not finish their chores, and the Farmer won 65–70 % |
| Snow replaces the sprinklers in winter | And there are no sprinklers in spring either | A lawn sprinkler in the rain makes no sense |
| Petals, leaves and frost have one draw call | One for the air, two for all props of a season | The parts that shine in the dark need a material of their own |

**Errands.** Real animals do each kind of chore as often as before, within 25 %, with one exception: the gate latch is tried about a third less often.

**Not shown yet.** That a season costs less than 5 % more frame time (the measurements lie between −6 and +3 %, on a computer that was busy with other things), and that 9 of 10 people name the season from a picture, because nobody has been asked. Numbers: [PLAYTEST.md](PLAYTEST.md).

### Later, and never

- **Later:** a sack coat for the buffalo (real: below 12 °C they are dressed in sacks or blankets), rice fields that change colour outside the fence, ice that can be walked on.
- **Never:** seasons by the real calendar, a change in mid-round, footprints per species, animals that pant in the sun (only people at work would), snowfall that blocks the view (only honest screens would go blind), firecrackers, altars, Santa.

### Not known yet

- Bots do not see coats, frost or bare crowns. A tournament can call a season fair that is not. The coats were checked against the ground by calculation, but not by people.
- How well people follow marks, and whether they enjoy it.

## 9. Wave H: a wider map that stays a Western farm

**State on 2 January 2027:** the owner rejected the style of the first version (a communal hall, bamboo, lotus and flooded rice lost in a Western farm) and then approved the whole plan below, including the buffalo becoming a dairy cow. The six main models and the dairy cow were approved by pictures the same day. Steps 1 to 6 are done on the version joined with the seasons. Balance: 90 rounds for every table size and every season, and the Farmer wins between 36 and 64 %. To get there a hunt takes 250 s with six or seven players and 255 s with eight, and 30 s more in spring for the time under a roof. First download 2.70 MB. All numbers are in `PLAYTEST.md`. Step 7: the owner approved it the second time the same evening.

### H1. The original plan

Wave C set one farm in three sizes (48 × 38, 76 × 60, 96 × 76 m): middle yard, red barn, coop, hay field, mud hole, vegetable garden, apple orchard, lake and stream, cornfield, windmill, market, old machine yard, rabbit burrows. All of it is a Western farm.

This wave was asked for three things: **wider, tidier, more beautiful**. Nobody asked for another setting. The first version took a Vietnamese village as its model only because the text in the game is Vietnamese. That was a wrong guess.

### H2. Review of the first version

| | |
|---|---|
| **Style** | Failed. 97 of the 715 objects in the yard are Eastern, and they fill nearly all of the new land in the west and north. Limestone peaks, tiled houses, palms and bamboo stand all round the horizon, so they are in view from everywhere |
| **Layout** | Usable. Three sizes, loops, the third bridge, cover and collisions all work. Kept |
| **Density of animals** | Thin. On the large yard one animal per 110 m² instead of 73 m², because the area grew by 51 % and the herd stayed at 100 |
| **Distances** | Across the large yard about 25 seconds at a run instead of 20, and 15 by bicycle instead of 12. Acceptable, but it should not grow further |
| **Trees** | Repetitive. One apple tree stands 32 times in the yard and again beyond the fence. The leaves of the sunflowers look like green lumps |
| **Beyond the fence** | Far more depth than before, but the fields are all yellow and the haystacks identical |
| **Speed** | Good. 118–120 FPS with 107 animals, RTX 3060 Ti, 1920 × 1080, high quality |
| **First download** | 3.29 MB, over the limit of about 3 MB |
| **Balance** | No verdict yet. Bots have played 47 rounds over six room sizes; the Farmer won 40–63 % |

### H3. The rule of style

**One question for everything:** put it next to the red barn and the windmill. Does it need explaining? Then it goes.

- **The model:** a wooden farm in New England. Red barn, white clapboard house, wooden fences, low stone walls, maples and spruces, rolling hills.
- **Not used:** curved roofs, village gates, bamboo, areca, banana, palms, banyan, lotus, flooded rice, limestone peaks, clay jars, mud huts with thatch, straw stacks on a pole, sampans.
- **The text in the game stays Vietnamese first.** Only the pictures are Western.

Sources for this list: the [Michigan](https://www.miplace.org/4aa9a1/contentassets/2ffaed1087314174b767633a78b31c1e/agricultural-landscape-of-michigan.pdf) inventory of farm landscapes names farmhouse, barns, outbuildings, fields, lanes, hedgerows, landmark trees and wood lots. The [NRCS](https://www.nrcs.usda.gov/conservation-basics/land/forests/agroforestry-systems/farmstead-windbreak) describes windbreaks planted close to the house. [Vermont farm pictures](https://newengland.com/travel/vermont/red-and-white/) give the pair of red barn and white house. The makers of [New World](https://www.creativebloq.com/3d/video-game-design/designing-the-creative-cultural-mix-of-new-world-aeternums-environments-has-meant-its-developers-have-to-be-magicians) give each region its own palette, light and shapes, so that the map is varied and still holds together.

### H4. District by district

Places, collision sizes and paths stay almost as they are, so the rules need no new work.

| Where | Now | Becomes | In play |
|---|---|---|---|
| West | Communal hall | **The Farmer's house**: white clapboard, green shutters, brick chimney, a deep porch one can walk into | The porch is cover with a roof. The tall landmark of the west |
| West | Village gate | **Wooden ranch gate** with a hanging sign and climbing roses | Way in to the house |
| West | Lotus pond | **Duck pond**: short jetty, rowing boat, willow, cattails, water lilies | Ducks and geese swim and dive |
| West | Banyan | **Old oak** with a tyre swing | Shade, a place where animals gather |
| West | Two thatched huts | **Greenhouse** and **log shed** | Block the view |
| West | Bananas, areca, jars, stone well | **Hydrangeas, poplars, milk cans, a hand pump** | Small cover |
| North-west | Bamboo grove | **Spruces and birches**, stumps, mushrooms | Branches down to the ground hide whoever stands behind, as the bamboo does now |
| North | Flooded rice | **Wheat field**, dry and golden, with a scarecrow | Small animals are half hidden, the tops shake |
| North | Silo, water tower, sacks | Kept | Tall landmarks of the north |
| North-east | Sunflowers | Kept, new leaves | Tall cover |
| East | Tea rows | **Lavender** beside the beehives | Low rows, the colour of the east |
| South-east | Crape myrtles | **Maples** in red and orange with sap buckets | The colour of the south-east corner, changes with the seasons |

### H5. Beyond the fence

| Now | Becomes |
|---|---|
| Tiled hamlet | **A small town**: white clapboard houses, red barns, one white church steeple as a landmark |
| Bamboo, palms | Rows of poplars against the wind, maples, oaks |
| Limestone peaks | Soft blue mountains in several layers |
| Flooded fields | Wheat, maize, pasture with low stone walls |
| Buffaloes | Dairy cows and sheep, never closer than 26 m, so that nobody takes them for animals in the yard |
| Straw stacks on poles, sampan | Round hay bales, a horse cart |
| Egrets, kites | Swallows, wild geese in a V, one hot-air balloon |
| Power line, smoke, standing crops | Kept |

### H6. More beautiful, tidier

1. Four kinds of tree in the yard instead of one: apple, oak, maple, spruce. Each turned and tinted.
2. Wild flowers and tall grass in clusters at corners, fence posts and the water's edge. The middle of a meadow stays open.
3. Stone walls and rows of trees divide the districts, so that players know where they are without a map.
4. Fields beyond the fence in three colours with verges and cart tracks. No haystack twice in one view.
5. Five "postcard" views have to look good in a photograph: the porch, the duck pond, the spruces, the wheat, and the town from the watchtower.

### H7. Steps

| # | Work | Done when |
|---|---|---|
| 1 | **Clear out.** Everything Eastern leaves the map, the models, the horizon and the documents | Nothing on the list of H3 is left |
| 2 | **Six main models:** house, ranch gate, oak, spruce, wheat, maple | **The owner sees pictures and approves, first time** |
| 3 | **The other models**, duck pond, lavender, sunflower leaves, beyond the fence | Tables H4 and H5 are complete |
| 4 | **Dressing** after H6 | The five postcards hold |
| 5 | **Play:** the herd of the large yard grows from 100 to about 120, every new district has at least two chores | Bots play 60 rounds or more per size, the Farmer wins 35–65 % |
| 6 | **Checks:** tests, a play-through in the browser, FPS, download, joined with the seasons | At least 110 FPS on the machine above, first download at most 3.2 MB |
| 7 | **The owner plays the whole thing and approves, second time**, then it is merged | The owner agrees |

### H8. Decided

The seasonal props become Western as well; that is done in wave G. Three tropical trees by the gate (a flame tree in summer, a red cotton tree in spring, a tropical almond in winter) were replaced when the two were joined: a cherry tree in fruit, a magnolia, and a rowan full of red berries. The lotus is a water lily now. Through the year spruces stay green with a little frost on top, while maples are fresh green in spring, coloured in autumn and bare in winter.

The water buffalo becomes a dairy cow: another shape, name, icon and voice, the same rules, sizes and speeds. In the source and in file names it is still `buffalo`, where no player ever sees it.

## 10. Wave I: two Farmers, bare-handed rounds, roles and species from the hat

Asked for by the owner on 2 January 2027. **Approved as a whole the same day.** Steps 1 and 3 are built. In 1,000 simulated calendars nothing overlaps or comes within 45 s, and the thickest crowd is about 8 animals instead of 26 (5 players). Rounds last 6 to 10 minutes, with longer lists than planned, see I5. Grabbing used to be on the list of things not to do, because it would replace the photograph. It is done now because rounds with the camera stay as they are beside it.

Added on the same day: up to two Farmers, a female Farmer, and chance decides who farms and who is an animal. Then came what the owner and the team found when they played, see I5. Those fixes go first, because they mend the version that is live.

### I1. The owner's choices

| Question | Decision |
|---|---|
| Picking a species | Random at the start of a round only. During the round `Q` still changes into any species |
| Can somebody who has been grabbed get away? | No. Grabbed is caught |
| Grabbing a real animal | Costs some strength. With none left the Farmer has lost |
| Cutscene | The whole room watches, the round stands still |
| When are there two Farmers? | From 6 players. Tables of 2 to 5 keep one |
| The female Farmer | Two Farmers are always a man and a woman. A single one is drawn at random. Equally strong, only looks and sounds differ |
| How two Farmers talk | By radio, and hiders close by overhear it. The megaphone for the whole farm has a key of its own |
| Who farms | Entirely random, drawn afresh every round |
| Practice alone | The role can still be chosen. Species and kind of round are random |
| Size of the yard | About a third smaller, back to what it was before it was widened |
| Time is up | The rule stays: if the shared bar is not full, the hiders have lost. It is announced more clearly |
| Length of a round | 6 to 10 minutes, by number of players |
| Length of a match | 4 rounds, the host can change it |

### I2. A bare-handed round

Every round draws one of two kinds: **Camera**, as today, or **Bare Hands**. Everybody knows which as soon as preparation begins.

1. **Sneak.** Hold the right button: both hands up, half the speed, and the boots carry 5 m instead of 14.
2. **Lunge.** Left button: 1.6 m forward, then a grab at whatever is nearest the centre within 1.2 m of reach. A miss costs 0.9 s of stumbling and no strength.
3. **Struggle.** Whatever is held thrashes about for exactly 1.5 s. Real animals and people do it in the same way, so nobody knows yet.
4. **The truth.**
   - *A real animal* hits back. The Farmer lands on the seat of his trousers, is dazed for 6 s and loses some strength. Everybody sees it on the spot, the round goes on.
   - *A player:* the cutscene, and then that player is a ghost as today.

| Rule | Camera | Bare Hands |
|---|---|---|
| Reach | 10 m, 0.45 s of focus | about 2.8 m with the lunge |
| Mistakes allowed | 3 to 8 frames | 3 to 8 parts of strength |
| A mistake | film jams for 6 s | dazed for 6 s |
| Catches needed, chores, clock, points | the same | the same |
| Group portrait (`G`) | yes | no, there is no camera |
| Grain, bicycle, watchtower, two trap cameras | yes | yes. No lunging from the saddle or the tower |
| Quick Fix | ends a jam | ends the daze |
| Hay Fever | dust blocks the picture | dust blocks the lunge, and the Farmer sneezes |
| Red Bow, Quitting Time, Echo, Entourage | as today | as today |

The highest place to climb is a crate of 1.5 m, so he can reach all of them. Only somebody inside a burrow, or in the saucer's beam, is out of reach.

**The draw.** Half and half, and never more than two of a kind in a row. Both legs of a duel are the same kind, and a round that was called off is played again in kind. The host can pin one on the board, as with the seasons.

### I3. Roles and species from the hat

For both kinds of round. Everybody turns over two cards at the start: the first says **Farmer** or **animal**, the second which animal.

**Roles.** Drawn afresh every round, with the same chance for everybody and no memory of the round before. Today only those who have farmed least are in the draw. Four things follow:

- **Length of a match.** "Once around the farm" ends when everybody has farmed once. That no longer works. Instead there is a fixed number of rounds: 4, one for each season. The host can choose 2, 4, 6 or 8 on the board. Its new name is "A day at the farm".
- **Points.** Not everybody farms equally often any more, so both roles must be worth the same on average. Bots measure it, then the points are set.
- **Duels for two.** The first leg is random, the second swaps, as today. A duel asks who is the faster catcher, so each has to farm exactly once.
- **Tables with bots.** The first Farmer is always a person, the second is drawn from everybody, bots included. If only people were drawn, two people with four bots would be the two Farmers forever. Somebody alone with bots gets either role half of the time.

**Species.** The rack of ten at the start goes away. Ten cards are shuffled instead and stop at yours, in about 2 s.

- **Nobody is stuck.** Drawn blindly, 25 to 43 % of all draws would be a species that can do none of its owner's chores. So only those are in the hat that can do at least one.
- **No repeats.** Not the species of the round before.
- **`Q` is locked until the hunt begins.** Otherwise everybody would change during the 15 s of preparation, and the draw would mean nothing. Changing in the hunt is heard and seen, as today.
- In the lobby species stay free.

### I4. Two Farmers

| Players | Farmers | Hiders | Catches needed | Film or strength of the side |
|---:|---:|---:|---:|---:|
| 2 to 5 | 1 | 1 to 4 | as today | as today |
| 6 | 2 | 4 | 2 | 6 |
| 7 | 2 | 5 | 3 | 7 |
| 8 | 2 | 6 | 3 | 8 |

These are first numbers, taken over from today by table size. Step 11 sets them with bots.

- **Shared:** film or strength, catches needed, winning and losing. What one wastes, both pay for. It is shared so that nobody runs out and then sits idle.
- **Their own:** card, grain, and the time of a jam or a daze. While one is dazed the other goes on.
- **Both lunge at the same animal:** the first one gets it, the other misses.
- **Lunging at one's partner:** both fall over, no strength is lost.
- **Seeing each other:** name and direction of the partner at the edge of the screen.
- **Lost connection:** if one drops out the other plays on and the yard does not stop. It stops, as today, only when both are gone.

**Talking, in rounds with two Farmers**

| Key | Who hears it |
|---|---|
| Hold `V`: radio | The partner, the ghosts, and every hider within 8 m of the speaker |
| Hold `B`: megaphone | The whole farm |

The server decides who may hear, so the browser of somebody far away receives nothing. With a single Farmer nothing changes: `V` is the megaphone.

**The female Farmer.** The same eye height, speed, reach and collision as the man. Western farm style: a bandana round her head, a braid, a checked shirt with the sleeves rolled up, dungarees, rubber boots. Shape and colours have to differ enough to tell the two apart from afar. They share one skeleton, so every movement and cutscene is made once and works for both.

### I5. Fixes from the playtest

The numbers under "today" were measured on 2 January 2027 in simulated rounds, at tables of 5 and of 8.

| What was said | Today | Will be |
|---|---|---|
| The farm is too wide | 120 × 92 m for 6 to 8 players, 85 × 69 m for 3 to 5 | 96 × 76 m and 76 × 60 m. The yard for two stays |
| Animals crowd in the middle and rush at food | The thickest crowd is 23 to 26 animals within 5 m. Nearly always there is one of 15 or more | No grain carts. Without them it is 9 to 11 already |
| The grain cart butts in at night | A bell every 15 s. A cart drives through every single event | No cart drives any more |
| Unfinished chores should lose | Already the rule, but hard to notice | The rule stays and is announced |
| Two Farmers for 6 to 8 players | Not there yet | See I4 |
| Rounds of 6 to 10 minutes | About 4 minutes | 6 to 10 minutes |
| Events come too close together | 16 s of quiet between two | 45 to 60 s of quiet |
| Events run over each other | The cart runs over all of them. Showers in spring meet some as well | One calendar, one thing at a time |

**No more grain carts.** Both carts, their bells and the grain along the road go. The event **Overturned Cart** stays, because it comes once a round at most, but it moves: somewhere on the farm, not on the road through the middle.

**Spreading the herd**

- **A heap of food calls 8 animals at most.** Others see the crowd and pass. This goes for the Farmer's grain and for the Overturned Cart, too.
- **Homes by area.** Even without carts the middle holds 1.8 times its share of the ground. From now on no area may hold more than 1.5 times.
- **Slower hunger.** Stomachs growl after 70 s instead of 40, then every 15 s instead of 10. Left as it is, a round of 10 minutes would take 15 meals.
- **Fewer animals on less ground.** First numbers: 60, 66 and 72 for 3, 4 and 5 players, 80, 85 and 90 for 6, 7 and 8. Today it is 70 to 84 and 100 to 120.

**One calendar for everything**

- The ten events, showers, wild geese and pranks stand in one queue. One ends, 45 to 60 s are quiet, then comes the next.
- The first comes after about 40 s instead of 25.
- A round of 6 minutes has about 5 of them, one of 10 minutes about 9. There are ten events in the deck, so none comes twice in a round.
- While a cutscene plays or the yard stands still, so does the calendar.
- Tools and cards are not in it, because players choose when to use them.

**Time and chores**, as built in step 3:

| Players | Hunt | Chores each (planned) | Enough, of all (planned) | Photos needed (before) |
|---:|---:|---:|---:|---:|
| 2 | 6 min | 5 (4) | 5 of 5 (4 of 4) | 1 |
| 3 | 7 min | 7 (5) | 9 of 14 (7 of 10) | 1 |
| 4 | 7 min | 7 (5) | 17 of 21 (10 of 15) | 2 (1) |
| 5 | 8 min | 7 (5) | 23 of 28 (15 of 20) | 2 |
| 6 | 9 min | 8 (6) | 31 of 40 (18 of 24) | 2 |
| 7 | 9 min | 8 (6) | 35 of 48 (22 of 30) | 2 (3) |
| 8 | 10 min | 8 (7) | 47 of 56 (30 of 42) | 3 |

The planned lists were too short. Without carts nobody has to run from a bell every 15 s, and with slower hunger there is more time to work, so with seven players the hiders were done long before the clock and the Farmer won 7 % at most. The table counts one Farmer. Steps 6 and 11 set the numbers from 6 players on anew. No list has the same kind of chore twice.

**Time running out.** With 2 minutes and with 1 minute left the hiders read: "1 minute left, 4 chores missing", and the same through the last 30 s. For those the clock changes colour and ticks. The results say it plainly: "Time is up with 4 of 31 chores still missing. The hiders have lost." The Farmer sees only the clock, and a bar that is 10 s late, as today.

**A smaller yard.** Farmhouse, duck pond and one wheat field move inside the fence, because they matter to play. Spruce wood, sunflowers, lavender and the maple grove become scenery beyond it: in sight, out of reach. The smaller yard has only 7 carrot beds and 4 places to dive left, enough for two people and for one, so both need more.

As built in step 2:

- The house turned round. It stands at the west fence and looks east at the barn, so the middle yard sees it as well. The duck pond lies in the south-west corner behind the market, and the stream leaves the yard under the fence at both ends.
- There are 15 carrot beds in the large yard and 11 in the middle one. Of the 13 places to dive, 9 are in the lake and 4 in the duck pond.
- Every animal belongs to one of 24 areas. Newcomers move to where the fewest live for the size of the ground. Whoever looks for food or a place to lie down avoids full areas, unless it is really hungry. Everybody is counted where they stand, people too, so the crowd says nothing about who is who.
- On average over four seasons the fullest area holds 1.5 times its share of the ground. Before it was 4.9 times, at the east bank of the lake. The thickest crowd within 5 m is 7 animals in the middle yard and 6 in the large one.
- Sheep are left out of this. They stay a flock, because a hider who is a sheep has a chore that needs one, and a lost sheep looks for the others.
- Ducks and geese no longer push at the railing of a bridge. The walking map took the planks for the water below them.
- In rounds of two in summer the Farmer now wins 63 % of 200 rounds, before it was 55 %. At the other tables 11 to 24 rounds each gave 38 to 67 %. Step 5 measures it properly.
- Single rounds scatter. At one moment an area may hold more. A test holds the average: `tests/unit/spread.test.ts`. To measure it: `npx tsx scripts/spread.ts`.

### I6. Cutscenes

About 5 s, played in the real scene at the place of the catch. When everybody presses `Space` it is skipped. All of them share one joke, which is the name of the game: **the false tail comes off in the Farmer's hand.**

| Second | What happens |
|---|---|
| 0 to 0.8 | Freeze. They look at each other |
| 0.8 to 3.2 | The species' own number, see below |
| 3.2 to 4.2 | The tail comes off. Both look at it, then at each other |
| 4.2 to 5 | A wooden sign drops: "**Tess**, claimed to be a pig". The ghost rises |

| Species | Its number |
|---|---|
| Chicken | Bursts like a pillow. What is left is a bald chicken in dotted shorts, covering its chest |
| Duck | Squeaks like a rubber duck when squeezed. The Farmer squeezes twice more, to be sure |
| Pig | Slippery as soap. Shoots up three times, and lands in his arms the last time |
| Goat | Calmly eats the straw hat, then a sleeve, then the bib of his overalls |
| Goose | The neck grows, goes round him twice and ties itself in a bow |
| Sheep | The fleece comes off like a jumper. A bald sheep shivers |
| Cow | He cannot lift it. It gets bored and picks him up instead |
| Dog | Licks his face until he drips, then hands him the leash |
| Cat | There is always more of it, like dough |
| Rabbit | Out of the straw hat like a conjuring trick. He bows, nobody claps |

Four endings take turns: a ghost with wings, a wheelbarrow, a stamp on the forehead, a mugshot beside a ruler. Ten species by four endings make 40 combinations, seen three times a round at most. Whichever Farmer made the catch is the one on screen.

**A wrong grab** has its own short number on the spot: chicken, duck and goose slap with their wings; goat, sheep and cow kick backwards; the pig sits him down; the dog licks; the cat takes his hat; the rabbit kicks off from his belly.

No fainting goats and no dogs playing dead: those belong to another game.

### I7. How it is built

- **The server** draws the kind of round and decides who was grabbed. The browser only acts it out. The rewinding behind the camera is used again, so that on a slow line the lunge still gets what its owner saw.
- **Secrets:** during the 1.5 s of struggle no message may say that it is a person. This gets its own test.
- **Standing still** uses what exists for a Farmer who has lost the connection: clock, hunger, rain and events all wait. A chore in progress loses nothing. After the cutscene there are 1.5 s to find one's hands again.
- **Two catches at once** play one after the other. A struggle that is still going on is frozen meanwhile.
- **Two Farmers in the code:** rules, screens, bots, movement prediction and voice are all written for exactly one Farmer, in about 20 files. This is the heaviest part of the wave, and so it comes before the bare-handed rules.
- **The camera** tries many places around the catch and takes one that no wall or tree blocks. If there is none, a canvas backdrop comes down.
- **New movements** are made in Blender as before: the Farmer sneaks, lunges, holds, falls and gets up; every species gets one struggle and one number. The files for cutscenes load after the title page.
- **The photo of the round** stays: the wildest moment of the struggle is taken from outside and goes into the strip.
- **Bots** have to learn to lunge, to avoid it, and to share the yard with a partner. Without that nothing can be balanced, and practice alone would be broken.
- **Words:** about 50 lines in each language speak of pictures, film or the camera. Each needs a second version.

### I8. Steps

Steps 1 to 4 mend the version that is live. Each is released as soon as it is done, without waiting for the rest. One exception, decided by the owner on 2 January 2027: step 1 waits and is released together with step 3. Step 3 sets time, chores and targets anew, so the targets of step 1 are not tuned any further.

| # | Work | Size | Done when |
|---|---|---|---|
| 1 | **Built.** No grain carts, one calendar, a limit for every heap of food | M | In 1,000 simulated rounds no two things overlap or come within 45 s of each other. The thickest crowd is 10 animals or fewer on average |
| 2 | **Built**, approved by the owner on 3 January 2027. Smaller yard, herd spread out | L | No area holds more than 1.5 times its share of the ground. **The owner sees the new yard from above before it is released** |
| 3 | **Built.** Rounds of 6 to 10 minutes: chores, hunger, time running out | M | Bots play to the end at every table size. Whoever loses on time can read why |
| 4 | **Roles and species from the hat**, 4 rounds a match, points set anew | M | Everybody has the same chance. Nobody gets a useless species. The two roles are at most 1 point apart per round on average |
| 5 | **A new baseline.** Balance of camera rounds, 400 rounds per cell. It replaces the one still owed from wave H, because yard, time and herd have all changed | S | The Farmer wins 35–65 %. Two seasons are at most 10 points apart |
| 6 | **Two Farmers:** rules, radio, bots. For now the man twice, in two colours | L | Tables of 6 to 8 can play a whole round. Somebody far away receives no packet of the radio |
| 7 | **Rules for Bare Hands** and the bots, without the looks | L | A whole round can be played, and no secret leaks |
| 8 | **Movements:** sneak, lunge, struggle, fall, and one cutscene as a sample, the pig | L | **The owner sees clips, sketches of the female Farmer and of the other nine cutscenes, and approves, first time** |
| 9 | **The female Farmer, the other nine cutscenes**, four endings, sounds | L | Table I6 is complete with either Farmer. The camera has a free view everywhere on the map |
| 10 | **Words and screens:** strength, partner, radio, help, results, the board, both languages | M | Nothing says "photo" any more in a bare-handed round, or speaks of a single Farmer when there are two |
| 11 | **Balance** of both kinds, four seasons, every table size | M | The Farmer wins 35–65 %. The two kinds are at most 10 points apart at the same table size |
| 12 | **Checks**, then **the owner plays it and approves, second time** | M | At least 110 FPS on the machine above, first download at most 3.2 MB (now 2.70). Merged only after the owner agrees |

### I9. Not known yet

1. **Is the Farmer too weak?** He has to come close instead of standing 10 m away, and cats, dogs and rabbits are faster than he is. But running away is a confession. The bots will tell in step 11. The first numbers to turn are the lunge and the strength, not the chores.
2. **Too many interruptions?** Three times 5 s at most, at tables of 7 and 8. If that feels long, every cutscene after the first is cut to 3 s.
3. **How long is it funny?** Forty combinations wear out, too. More endings are cheap, more numbers are not.
4. **Will somebody never get to farm?** With an entirely random draw, yes. Over a match of 4 rounds the chance of never being the Farmer is 20, 32 and 41 % at tables of 3, 4 and 5, then 20, 26 and 32 % at tables of 6, 7 and 8. If a group minds, random but shared out evenly is a small change.
5. **Are two Farmers too strong?** Not known. There is one more to catch, but one hider fewer, and the two share their film or strength. Bots tried it on 2 January 2027, but only for a few rounds per table size, far too few to conclude anything. Step 11 measures it properly.
6. **Are long rounds still tense?** A smaller yard, more time and fewer animals all help the Farmer. So do more chores. Step 5 measures it. If it tips over, the number of chores that is enough changes first, and only then the herd.
7. **What do hiders lose with the carts?** A crowd to blend into, and cover that moves. If they get much weaker there will be more places to hide, not a cart again.

## 11. Not included

| What | Why |
|---|---|
| Meetings and votes as in Among Us | There is one hunter, so nobody to argue about |
| Voice that gets quieter with distance | It would point at the animal that is a person |
| A round-up of all species at once, fainting goats, dogs playing dead, backfiring tractors | Signature features of the other game |

## 12. Technical design

**Kept from version 1**
- One deterministic simulation in `src/shared` runs on the server, in practice mode in the browser, and ahead of the server for your own animal.
- The server decides everything at 20 steps a second. Browsers send key presses only.
- The minds of real animals can only press keys that a player has too.
- **No message says who is a person.** Every new feature gets its own leak test.

**Changes**

| Part | Change |
|---|---|
| Species | Ids 0–9: chicken, duck, pig, goat, goose, sheep, buffalo, dog, cat, rabbit. About 20 files that name four species now read a table |
| Map | `small: boolean` becomes one of three sizes. Corn is a new kind of obstacle: it blocks the view, not the way |
| Snapshots | 4 bits for the species, coarser positions so that 96 m fit into the same bytes, rates depending on distance (section 2) |
| Protocol version | Goes up with every release that changes messages. An old page is told to reload |
| Rendering | Shared simplified meshes for distant animals, no animation outside the picture |
| Server | `/voice` beside `/ws`. When told to stop it finishes running rounds first |

## 13. Risks

1. **Weak computers.** 107 animals are almost three times as many as today. The load test in wave A answers this before the new species go in.
2. **Too much to remember.** Ten species, twelve chores and ten events are a lot for newcomers. The first round of every group has only the five easiest events: what they ask for can be seen in the yard.
3. **Balance starts over.** Old win rates no longer apply. Bots have to learn chores, species and events, or practice mode breaks as well.
4. **Secrets.** Chores, voice, ghosts and ping could each give a player away.
5. **Voice over TCP.** It is the simplest way to host it ourselves and may stutter on bad Wi-Fi. If a real group finds it poor, the fallback is Cloudflare's relay.

## 14. Release targets

- Each side wins 35–65 % of rounds at every group size, measured over at least 150 bot rounds per size.
- A Farmer who observes clearly beats one who photographs at random.
- Sitting still almost never wins.
- All existing tests still pass, and the targets of A6 hold.

Bots cannot tell whether it is fun. That needs a real group of friends, and how voice and sounds come across needs human ears.

## Sources

**Measurements of the game:** bots on both sides, current rules, 1 January 2027, 38–127 rounds per row. Frame rates and network figures are from [PLAYTEST.md](PLAYTEST.md). Figures for 107 animals are estimates until A6 is done.

**Voice,** read on 1 January 2027:
1. [Cloudflare Tunnel: supported protocols](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/routing-to-tunnel/protocols/). The page lists what is supported and does not mention UDP.
2. [Cloudflare Realtime SFU](https://developers.cloudflare.com/realtime/sfu/)
3. [Cloudflare Realtime pricing](https://developers.cloudflare.com/realtime/sfu/platform/pricing/)
4. [LiveKit: ports to open](https://docs.livekit.io/transport/self-hosting/ports-firewall/)
5. [LiveKit pricing](https://livekit.com/pricing)
6. [KTH study of WebRTC](https://www.kth.se/social/files/56143db5f2765422ae79942c/WebRTC.pdf), read only through a search summary
7. [webrtcHacks](https://webrtchacks.com/usage-stats/) and [Twilio](https://twilio.com/en-us/stun-turn), read only through search summaries

**Four seasons,** read on 2 January 2027. Only sources that were opened:
1. [PUBG: eye strain from white snow, and the cure](https://www.pubg.com/en-asia/news/1357)
2. [Project Winter: a player used footprints to frame somebody else](https://wccftech.com/review/project-winter-paranoia-keep-you-warm/)
3. [Hunt: Showdown: rain covers steps for both sides](https://huntshowdown.com/news/behind-the-storm-technical-design-of-thundershower-in-hunt-showdown)
4. [Don't Starve Together: the host picks the season](https://dontstarve.wiki.gg/wiki/World_Customization/Don't_Starve_Together)
5. [Company of Heroes 2: random blizzards and deep snow are disliked](https://www.coh2.org/topic/41297/title/post/402254)
6. [HNUE Journal of Science: frost days in Sơn La over 40 years](https://vjol.info.vn/DHSPHN/article/download/83331/71777/)
7. [Đại Đoàn Kết: coats for buffalo below 12 °C](https://daidoanket.vn/nhung-ngay-gia-ret-10174915.html)
8. [VTC News: flowers of Hanoi by month](https://vtcnews.vn/12-mua-hoa-ruc-ro-o-ha-noi-ar899990.html)
9. [RSPCA: rabbits are often livelier in winter](https://www.rspca.org.uk/adviceandwelfare/pets/rabbits/winter)
