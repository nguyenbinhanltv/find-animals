# Lộ Đuôi! (Barnyard Alibis): version 2 specification and plan

Started 1 January 2027. This is the working document for version 2: what is being built, in which order, and with which numbers. The rules of the version that is live now are in [GAME_SPECS.md](GAME_SPECS.md). A Vietnamese version is in [UPGRADE_PLAN.md](UPGRADE_PLAN.md).

**Sizes:** S is a few functions. M is one system on both the server and the browser. L is several systems or a lot of new content. Every rule number is a starting value and will be tuned with bot tournaments.

## Status

| Wave | Content | Size | State |
|---|---|---|---|
| **A** | Ping, dropped connections, limited film, load test with 107 animals | M | In progress on `upgrade/foundation` |
| **B** | Voice chat, self-hosted | M | Designed |
| **C** | Bigger farm, bigger herd, ten species | L | Models in progress, code designed |
| **D** | Tasks, new win rules, ghosts | L | Designed. Ships together with C |
| **E** | Ten events | L | Specified |
| **F** | Photo strip, match scoring, new cards, tutorial | M | Specified |

Each wave ends with tests, a play-through in a real browser, a pull request and a merge into `main`, which deploys it.

**Decided on 1 January 2027**

| Question | Decision |
|---|---|
| Who wins when time runs out? | The Farmer, from wave D on. Until then the hiders, as today |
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
- **Hold `Tab`:** ping, jitter, late packets, FPS and, from wave B, the state of voice.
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
| Player to player | No server | Eight players mean seven uploads each, and players learn each other's network addresses | No |
| LiveKit Cloud | Quick to set up | 5,000 free minutes [5], about 10 hours for a room of eight | No |

**Bandwidth (calculated, not measured):** one talking player costs about 4 KB/s for each listener. In the worst case of eight people talking at once, each receives about 28 KB/s and the server sends about 220 KB/s for that room.

**Mandatory test:** the Farmer's browser receives no voice packet from a hider and does not learn that one is talking.

## 4. Wave C: bigger farm, bigger herd, ten species

### C1. Map (L)

| Players | New yard | Compared with today's large yard (59 × 47 m) | Real animals |
|---:|---|---|---:|
| 2 | 48 × 38 m | 0.7 times (today's duel yard is 36.5 × 29.4 m) | 50 |
| 3–5 | 76 × 60 m | 1.6 times | 70–84 |
| 6–8 | 96 × 76 m | 2.6 times | 90–100 |

It is one map. With fewer players some gates stay closed.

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
| 2 | 4 | 1 of 1 | 3 | 120 s |
| 3 | 4 | 1 of 2 | 3 | 200 s |
| 4 | 4 | 1 of 3 | 4 | 200 s |
| 5 | 3 | 2 of 4 | 5 | 220 s |
| 6 | 3 | 2 of 5 | 6 | 220 s |
| 7 | 3 | 3 of 6 | 7 | 240 s |
| 8 | 3 | 3 of 7 | 8 | 240 s |

Wave A uses the photo and film columns with today's hunt times and without chores. Running out of time then still means that the hiders win. Two-player rounds stay a pair with swapped roles.

### Doing a chore

1. Everybody has a private list and an arrow that only they can see.
2. Be at the right place as the right species and hold `E`. The animal does something that real animals also do there.
3. A small game of 4–8 seconds appears, such as hitting a rhythm or pulling in the right direction. The view narrows, so the Farmer is easy to miss. It can be broken off, at the cost of the progress made.
4. A finished chore leaves a **trace** in the yard. Real animals cause about one third of all traces.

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
- **Mischief:** when the bar reaches one third and two thirds, whoever finished that chore picks one of two events, which happens at once.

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

## 8. Not included

| What | Why |
|---|---|
| Meetings and votes as in Among Us | There is one hunter, so nobody to argue about |
| Voice that gets quieter with distance | It would point at the animal that is a person |
| Grabbing and struggling | It would replace the photograph, which is what this game is about |
| A round-up of all species at once, fainting goats, dogs playing dead, backfiring tractors | Signature features of the other game |

## 9. Technical design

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

## 10. Risks

1. **Weak computers.** 107 animals are almost three times as many as today. The load test in wave A answers this before the new species go in.
2. **Too much to remember.** Ten species, twelve chores and ten events are a lot for newcomers. The first round of every group uses only the four easy species and four events.
3. **Balance starts over.** Old win rates no longer apply. Bots have to learn chores, species and events, or practice mode breaks as well.
4. **Secrets.** Chores, voice, ghosts and ping could each give a player away.
5. **Voice over TCP.** It is the simplest way to host it ourselves and may stutter on bad Wi-Fi. If a real group finds it poor, the fallback is Cloudflare's relay.

## 11. Release targets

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
