# Lộ Đuôi! (Barnyard Alibis): game specification

[Play in a desktop browser](https://find-animals.alandev.io.vn) · 2–8 friends · private rooms · 1 farm in three sizes · 4 seasons · 10 species · Vietnamese and English

This describes the game as it is in the code, not as it was planned. What is planned next is in [UPGRADE_PLAN.en.md](UPGRADE_PLAN.en.md). Measurements are in [PLAYTEST.md](PLAYTEST.md), hosting is in [DEPLOY.md](DEPLOY.md), models are in [ART.md](ART.md).

**The idea.** One player is the Farmer and has a camera. Everybody else is one animal among up to a hundred and twenty real ones, on a farm with a lake, a cornfield and a market. Each of them has a private list of chores that real animals also seem to do. The hiders win when enough of the chores are done. The Farmer has to photograph enough impostors before that. A wrong photo jams the camera and costs a frame. An animal that never eats gets a loud stomach.

## 1. Round flow

| Phase | Length | What happens |
|---|---|---|
| Lobby | open | Everybody runs around the yard as an animal, with name tags and free changes of species. 34 NPCs keep them company. Nobody can be photographed. The host starts the round. |
| Loading | up to 12 s | Ends as soon as every connected player has loaded. |
| Preparation | 15 s | Hiders see their list and pick a species within 5 s, or the farm picks one. They start next to animals of that kind and can already move, act and change. The Farmer waits in a darkroom and receives nothing from the yard: only the clock, the number of hiders and of chores, their own card, and who is in the room. |
| Hunt | 220 to 255 s, in spring 30 s more | See the table below. |
| Results | open | The photo of the round stays for up to 8 s (each player can skip it), then the report. |

**Who wins.**

| Winner | When |
|---|---|
| Hiders, all together, including those who were caught | The chore bar is full, or the Farmer has used up the film |
| Farmer | Enough photos of hiders, or time runs out |

Sitting still is therefore no way to win. The bar is full before every list is, so that one unlucky list does not lose the evening for everybody. With the events switched off a little more is asked for, because there is more time for it. The table below says how much is enough. Only wrong photos and group portraits cost film, and a portrait never takes the last frame. Somebody who leaves does not count as a photo and takes their chores with them. The Farmer never needs more photos than there are hiders left to take.

| Players | Hiders | Chores each | Enough, of all | Enough without events | Photos needed | Film | Real animals | Hunt | Yard |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 2 | 1 | 3 | 3 of 3 | 3 | 1 | 3 | 50 | 220 s | small |
| 3 | 2 | 3 | 4 of 6 | 4 | 1 | 3 | 70 | 220 s | middle |
| 4 | 3 | 3 | 6 of 9 | 6 | 1 | 4 | 77 | 240 s | middle |
| 5 | 4 | 3 | 9 of 12 | 10 | 2 | 5 | 84 | 240 s | middle |
| 6 | 5 | 3 | 11 of 15 | 12 | 2 | 6 | 100 | 250 s | large |
| 7 | 6 | 3 | 13 of 18 | 15 | 3 | 7 | 110 | 250 s | large |
| 8 | 7 | 3 | 15 of 21 | 17 | 3 | 8 | 120 | 255 s | large |

**Who is the Farmer.** Picked at random among those who have farmed least, and not the same person twice in a row if somebody else is due.

**Two players: a duel.** Two legs with swapped roles. The faster catch wins. One catch beats none. A Farmer who won by the clock alone comes in behind every catch and ahead of a Farmer who lost. Two lost legs, or the same time, are a draw.

**After a photo that hits.** The hider is revealed by name to everybody and becomes a ghost: unseen, flying freely at up to 12 m/s, with the same list. Ghosts can do every chore in no costume at all, at half the speed. Their work leaves the same traces. They can also send six reactions, which only other ghosts see.

**Results.** Winner and why (photos, time, chores, film, or everybody left), how far the bar got, who was caught, when and as what, who got away and as what, photos taken and missed, and for two players the state of the duel. One picture is rebuilt in 3D with names on it:

1. the wrong photo that had the most hidden players in the frame, all of them named;
2. otherwise the last catch, with only the caught player named;
3. otherwise a portrait of a survivor.

**The strip.** Below it up to six small pictures of the evening appear in order, including what the trap cameras took. Whoever was in a picture and was not noticed is circled by name. Pictures can be enlarged, copied and saved. They are drawn in the browser and never leave it.

**Once around the farm.** With three players or more, one game lasts until everybody at the table has been the Farmer once. Points add up. If a round is called off, it is played again and nobody loses points. Newcomers get their turn, too. If all but two leave, the two play on to the prizes instead of starting a duel.

| For | Points |
|---|---:|
| Farmer: each hider photographed | 2 |
| Farmer: wins with photos / when time runs out | 4 / 2 |
| Hider: each of their own chores done | 1 |
| Hider: not photographed | 2 |
| Hider: the hiders win | 3 |

After every round up to three silly prizes are given out, such as for the longest time without moving or for walking into other people's photographs. At the end they count for the whole game. Nobody gets two, and a tie is no record. The host can switch this off and play single rounds.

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
| `E` | hold at the right place: do a chore. `A` and `D` when it sticks | throw grain |
| `R` | | get on or off the bicycle, climb the watchtower, straighten a trap camera |
| Right button | | hold to aim; on the watchtower: field glasses |
| Left button | | photograph, once in focus |
| `F` | card, once per round. Echo: hold to aim, let go to use. Before the hunt: swap it for the other one | same |
| `G` | | group portrait |
| `4` `5` | choose a prank, when two are offered | |
| `V` | talk | talk through the megaphone |
| `Esc` | give the mouse back. The round goes on | same |

Hiders have a third-person camera. The Farmer has a first-person one with visible hands and camera. The mouse is captured during play.

### Species

| | Walk / run, m/s | Radius, m | `1` | `2` | `3` | Only this one |
|---|---|---:|---|---|---|---|
| Chicken | 1.45 / 4.1 | 0.20 | **Peck** | Scratch | Cluck | fits through the holes in some fences |
| Duck | 1.3 / 3.3, swims 2.35 | 0.23 | Preen | **Dabble** | Quack | swims |
| Pig | 1.35 / 4.5 | 0.40 | **Root** | Roll | Oink | skids, and stays muddy for 45 s after a roll in the mud |
| Goat | 1.65 / 4.7 | 0.36 | **Chew** | Hop | Bleat | jumps onto single hay bales |
| Goose | 1.35 / 3.6, swims 2.6 | 0.26 | Hiss | **Graze** | Honk | swims |
| Sheep | 1.4 / 4.2 | 0.38 | **Graze** | Shake | Bleat | real sheep come when it calls |
| Cow | 1.15 / 3.6 | 0.62 | **Chew the cud** | Wallow | Moo | full 1.5 times as long, hides others behind it, gets muddy |
| Dog | 1.7 / 5.0 | 0.30 | **Eat** | Play bow | Bark | may carry things in its mouth |
| Cat | 1.5 / 5.2 | 0.20 | **Lap** | Wash, or jump up | Meow | climbs crates, tyres and machines, carries things, full 1.4 times as long |
| Rabbit | 1.5 / 5.6 | 0.19 | **Nibble** | Look around, or dive into a burrow | Thump | goes down one burrow and comes out of its partner, fits through holes |

Bold is the action that eats. It takes 1.6 to 2.4 s.

Every animal moves through the same function, whether a person, an NPC or a bot is inside. So these habits apply to all of them:

- Bodies walk where the nose points. They accelerate, brake and turn at the pace of their species.
- Actions need a full stop, and the animal brakes for one by itself. Running breaks an action off with a start.
- A sprint after more than 0.6 s of standing still begins with a flinch of 0.25 s. Getting up from sitting takes 0.25 s too, without the flinch.
- Whoever stands still for 8 s sits down.
- Each animal has one of four coats and a size between 93 and 108 %.

The Farmer moves freely in any direction and has none of these habits.

### Changing species

The change takes 0.8 s on the spot. For another 0.4 s the new animal can walk and run but not act. The next change is possible 12 s after the last one began. It leaves a burst of golden dust, and a hybrid call that carries up to about 17 m.

The wheel says in advance why a change would fail: same species, cooling down, busy jumping or in a burrow, too tight, or in the water. Standing on top of something counts as too tight. Whatever was in the mouth drops, and the mud is gone. Eating, other actions and sitting do not block a change, they are interrupted by it.

## 3. Hunger and food

Every animal has a stomach, players and NPCs alike. It starts over when the hunt begins. NPCs get a random delay of up to 12 s, so that they do not all growl together.

| Since the last meal | Effect |
|---|---|
| 35 s, cow and cat later | A private warning on the hider's screen |
| 40 s | The stomach growls. Anyone within about 15 m hears where it came from |
| every 10 s more | It growls again |

A meal counts when the eating action is carried through at a food spot that suits the species **and is not the one used last time**. The eating key lights up near food, or says "Same spot". Only the last spot is remembered, so two neighbouring ones are enough. Food never runs out.

| Food | For |
|---|---|
| Trough, grain, spill from a cart | all but cats |
| Chicken tray | chicken, duck, goose, rabbit |
| Grass | chicken, goat, goose, sheep, cow, rabbit |
| Dirt | chicken, pig |
| Hay | goat, sheep, cow, rabbit |
| Vegetable bed | pig, goat, rabbit |
| Bowl | dog, cat |
| Water | duck |

There are 33 places in the small yard, 84 in the middle one and 136 in the large one.

## 4. Chores

Everybody has three, seen by nobody else. Golden rings on the ground and arrows on the list show where. At least two species are needed for every list, so everybody has to change costume, and changing makes a noise.

**How.** Be there as the right animal and hold `E`. The animal does what real animals also do there. The view narrows. Now and then it sticks, and `A` or `D` has to be held for a moment, as the screen says. Letting go loses the progress of this step, not the steps before it.

| Chore | Species | One step takes | What it leaves behind |
|---|---|---|---|
| Lay an egg in a nest | chicken, duck, goose | 5 s | a warm egg |
| Steal carrots from three beds | pig, goat, rabbit | 3 s each | holes |
| Gnaw a gate rope | goat, rabbit | 6 s | a frayed rope |
| Push a fence post over | pig, goat, cow | 5 s | a leaning post |
| Carry the key from the porch to the gate | dog, cat | 2 s + the way + 3 s | an open padlock. The key can be seen in the mouth; real dogs and cats carry sticks |
| Dive in three places in the lake | duck, goose | 3 s each | bubbles |
| Wallow, then visit three places before the mud dries | pig, cow | 45 s in all | muddy tracks |
| Stand guard high up | goat, cat | 8 s | nothing, but everybody can see it |
| Call three sheep and lead them to a meeting sign | sheep | 2.5 s + the way | the flock has moved |
| Dig a burrow | pig, dog, rabbit | 2 × 5 s | a heap of earth, then a hole that works for rabbits |
| Pull the hay wagon across a path | cow | 6 s | the wagon stands elsewhere, in the way of bodies and views |
| Two bells at once, two people less than 3 s apart | any, from 3 players | 1.2 s | the whole farm hears it |

**Real animals do them, too.** They lay eggs, lean on posts and dig. A fifth to a quarter of all traces come from them, so a trace is a strong hint and never proof.

**The bar.** Everybody but the Farmer sees the shared bar at once. The Farmer's copy is brought up to date every 10 s, so that its jumps do not point at an animal. Nobody is told who did what.

## 5. The feed carts

Two carts on two routes, and only one in the small yard. A bell rings 8 s into the hunt and every 30 s after that for the first, 15 s later for the second. The cart then drives one way in 13 s and comes back on the next visit. It blocks bodies and views. It drops feed three times per crossing. Each pile lasts 21 to 25 s and is food for everybody.

- **The bell.** Most animals near the route react and gather there. Ducks go in line. Goats often climb a hay bale to watch. Of those lying down, more than half stay down. Cats do not care.
- **A spill.** Most within 12 m go and eat. Chickens usually run.

Nobody has to, but an animal that never looks up stands out.

## 6. Ten events

The first comes after about 25 s, then one every 28 to 35 s, drawn from a deck: everything comes once before anything comes twice. A loudspeaker announces each to everybody. Most real animals know what to do, each kind in its own way, and some never do. One mistake is a hint, not a proof. In the first round of a table only the five that explain themselves come: saucer, gust, sprinklers, burnt rice, overturned cart.

| Event | Length | What happens | What a hider should do |
|---|---:|---|---|
| **Three o'clock sharp** | 7 s | The bell strikes three times, then a camera exposes the whole yard for 1.5 s. Whoever moves is a blur, for everybody to see | Stand still from the third stroke |
| **Roll call** | 18 s | One species is called to a meeting sign. At the end everybody hears how many of them did not come, not which | Be within 6 m of the sign, if you are one |
| **Power cut** | 20 s | Dark. The Farmer has a torch | Lie down, or use the dark for chores |
| **Flying saucer** | 15 s | Hovers for 4 s, takes one animal from below it and puts it down 12 to 38 m away | Look up, step aside or not. If it takes you, carry on in the new place |
| **Fox** | 8 to 28 s, longer in a larger yard | Runs past as many small animals as it can. Whoever stays put in its way gets its feathers ruffled | Small ones run, large ones close in |
| **Country radio** | 17 s | 100 beats a minute, seven bars. The herd bobs on the "one" | Press an action on the "one" |
| **Gust** | 12 s | The pinwheels turn 3 s before it blows | Turn your back to the wind |
| **Sprinklers** | 13 s | Three places, 4.2 m around each | Duck, goose, pig and cow go in. Cat, chicken, sheep and rabbit get out |
| **Burnt rice** | 14 s | Everybody is hungry at once. Stomachs growl at the end | Eat |
| **Overturned cart** | 20 s | A heap of grain, food for everybody but cats | Go there, or use the crowd for a chore |

**Pranks.** When the bar reaches one third and two thirds, whoever finished that chore is offered two events for 12 s. The chosen one comes when the next event is due, not at once: an event out of turn would tell the Farmer that somebody has just finished a chore. Nobody is told who it was. Shortly before the end there is no offer any more.

## 7. The Farmer's tools

| Tool | Rule |
|---|---|
| Camera | Hold the right button to aim. Keep one animal in the centre for 0.45 s within 10 m, then shoot. Only the nearest animal counts. Walls, hay, corn, carts, dust and other animals block the shot. Without an animal in focus the shutter does not fire and nothing is lost. Aiming halves walking speed. |
| A hit | The camera is ready again after 1.2 s. |
| A miss | The film jams for 6 s and one frame is gone. The last frame is announced to everybody. The innocent animal stares into the lens for 2.6 s. Most real animals within 8 m scatter, the others look up. |
| Group portrait | Key `G`, every 20 s, costs one frame but never the last one. At least four animals have to be within 15 m in the picture. It tells the Farmer how many of them are people, not which. |
| Grain | Thrown up to 8 m, every 15 s, lies for 12 s. Real animals within 8 m may come. Chickens are the keenest, cats never come. |
| Bicycle | 8 m/s. It rattles, and everybody within about 30 m hears it. No photos from the saddle. Whoever gets off leaves it there. |
| Watchtower | Stands by the gate. From up there one sees over hay and corn, with field glasses, but cannot take photos. |
| Trap cameras | Two, on posts. Each takes a blurred picture every 20 s and sends it to the Farmer. Any animal can knock one askew in 1.5 s; then it only shows the sky until the Farmer straightens it. |

The Farmer walks at 2.7 m/s and runs at 4.9 m/s. Dogs, cats and rabbits are faster. Water halves that, so swimmers get away there.

Every single photograph is shown at once to everybody in the round. Trap pictures and group portraits go to the Farmer alone. If hidden players happen to be in one, nobody is told who. After the round the wrong photo with the most of them is shown large and with names, and the strip names them in the other pictures.

## 8. Cards

Everybody is dealt two cards of their role and keeps one of them. It can be swapped until the hunt starts. It works once. Echo, Entourage, Quick Fix and the Red Bow are not used up when they cannot work. The host can play without cards.

| Role | Card | Effect |
|---|---|---|
| Hider | Echo | Fakes the sound of a change, call and pop, at a point within 12 m that your animal can see. There is no golden dust, so a Farmer who is looking at the spot can tell. |
| Hider | Entourage | The nearest real animals within 18 m, up to four, follow you for 14 s. Your own kind first, strangers if there are too few. |
| Hider | Hay Fever | A cloud of dust, 2.1 m in radius, stays where you made it and blocks every photo through it for 2 s. Your sneeze carries 22 m. |
| Farmer | Quick Fix | Ends a jam at once. |
| Farmer | Red Bow | Ties a ribbon to the animal in front of you. Everybody sees it for a minute. If that animal changes into another, the ribbon falls off and lies there for 6 seconds. |
| Farmer | Quitting Time | A whistle. Most real animals within 12 m run a few steps toward the barn and look at its door. Some never listen. |

## 9. The herd

NPC minds can only press the keys a player has. Each one has its own energy, appetite, loyalty and oddness, and every species has a habit.

| Species | What real ones do often |
|---|---|
| Chicken | scratch, run to grain |
| Duck | walk in single file, preen, swim |
| Pig | wallow, root |
| Goat | climb hay and look around |
| Goose | walk up to the Farmer and hiss |
| Sheep | stay with other sheep, all day |
| Cow | chew, wallow, take their time |
| Dog | run after the Farmer, wag, carry sticks |
| Cat | sleep in the sun, ignore most things |
| Rabbit | freeze at a noise, dive into burrows |

- **Everyday life.** They graze, stay put for a while and lie down, follow a friend, run their errands, and stroll. They live in groups around their favourite places.
- **Things only a person would do.** They also walk in circles, run for no reason, turn on their heel, call three times in a row, or stare at the Farmer. That is deliberate, so that odd behaviour is a hint and never proof.
- **Reactions.** They notice the bell, spills, grain, a wrong photo and the whistle after a random delay of 0.1 to 2 s. A share of them ignores each one. Only a wrong photo is never ignored.
- **Getting around.** Walking maps per body size, with a light push so that bodies do not stack.

NPCs never change species. They do not flee from the Farmer as such, but most step aside when the Farmer runs or cycles at them. The cow does not.

## 10. The farm

| | Small, 2 players | Middle, 3 to 5 | Large, 6 to 8 |
|---|---|---|---|
| Size | 48 × 38 m | 85 × 69 m | 120 × 92 m |
| Burrows, pairs | 1 | 2 | 4 |

It is one farm. With fewer people the outer parts are fenced off with hurdles. Middle yard with gate and well, barn, coop, haystacks, mud hole, orchard, vegetable garden, a **lake with a stream** and three bridges, a **cornfield** that hides whoever is inside but shakes at the top when somebody moves, a **windmill**, a **market**, an **old machine yard**, and the **watchtower**.

Eleven more places lie round that in the large yard, each with its own colour and at least two kinds of chores:

| Where | What | In play |
|---|---|---|
| West | The **Farmer's house**, white boards and green shutters, behind a ranch gate with roses | The porch is open and has a roof. The highest thing in the west |
| West | The **duck pond** with a jetty, a rowing boat and a willow | Ducks and geese swim and dive |
| South-west | The **back yard**: greenhouse, log shed, hydrangeas, cabbage beds | Blocks the view |
| North-west | The **spruce wood** with birches and stumps | Branches down to the ground hide whoever stands behind, and small ones walk through below |
| North | **Silo and granary**, and the **water tower** | Landmarks |
| North | The **wheat**, behind a stone wall | Small ones disappear up to the neck, and the tips shake |
| North | The **bee meadow** by the stream | Open |
| North-east | The **sunflowers** | Hide everybody |
| East | The **lavender** | Low rows |
| East | **Hives and flour sacks** by the mill | Small things to stand behind |
| South-east | The **maples**, with buckets for the syrup | Shade, and a colour of their own |

Beyond the fence nobody goes: fields, a town with a white steeple, other people's cows and sheep (never nearer than 26 m, so that they are nobody's alibi), a hay cart, geese, swallows and a balloon.

Almost everything solid blocks views up to its height. Fences stop bodies but not cameras. Some have a hole for chickens, cats and rabbits.

## 11. The seasons

Every round has one: summer, autumn, winter, spring, and round again. Both legs of a duel have the same one, and a cancelled round is played again in its own. The lobby already shows the next. On the board the host can pin one season. It never changes during a round, and it has nothing to do with the real calendar.

| | Summer | Autumn | Winter | Spring |
|---|---|---|---|---|
| Light | noon, deep green | golden afternoon | early morning, blue and misty | soft, grey and pink |
| Trees and plants | dark crowns, a cherry tree in fruit, water lilies | orange, rust and yellow, daisies and asters | bare boughs, a rowan with red berries, rows of winter cabbage | apple and cherry blossom, a magnolia, tulips and daffodils |
| Put out by people | rows of drying hay, a rain barrel, a lemonade stand | jack-o'-lanterns that shine in the dark, wheat sheaves, corn | small fires in stone rings, barn lanterns, a hay rack | a flower cart, crates of tulips, a copper kettle over a fire |
| In the air | nothing | falling leaves | glittering frost | petals, drizzle |
| To hear | cicadas that all stop at once now and then. It means nothing | crickets, dry leaves, wild geese passing | low wind, the nearest fire | drips, frogs |

**What it does to the rules**

| Season | Rule |
|---|---|
| All | Real animals live by the season. Those that know about it (about two thirds, never all) go to its places when they have nothing to do: shade, mud and water in summer, hay and heaps of leaves in autumn, hay, barn and fires in winter, fresh earth, eaves and nests in spring. Never more than 44 % of the herd at once. At least a fifth of every species never cares, and it is the same ones all round. The rest of the day is as always |
| Autumn | **Heaps of leaves**: 5 in the small yard, 9 in the middle one, 14 in the large one. Chicken, duck, cat and rabbit disappear in the middle of one. They sink in, so that no head sticks out at the top. One sees 0.65 m deep into the leaves: nobody can be made out from 6 m, everybody from 1.5 m, and whoever lies off to one side sticks out there. A heap stirs when somebody in it moves, whoever that is. Nobody bumps into one |
| Winter | **Tracks**: where the ground is white, every foot leaves a mark for 20 s. Meadows are white. Paths, yards, and the ground under trees and roofs are not. Marks have no direction and no species, and people and animals leave the same. Every animal that stands for a moment melts a clean patch around itself, so a change of species cannot be read from the ground. The Farmer's boots melt nothing, so stopping to read a trail does not wipe it out. An Echo leaves no patch on frost, and that can give it away. Trails are still there after a dropped line |
| Autumn | **Wild geese** pass now and then, never during an event. Everybody hears them, and many of the herd look up |
| Winter | **Snowfall** takes the place of the sprinklers among the events: for 12 s old tracks vanish and new ones do not stay |
| Spring | **Showers**: the first after 16 to 40 s, then one every 100 to 115 s, so two in most rounds. Thunder comes 3 s ahead, the rain lasts 14 s. Changes, stomachs and footsteps carry only 60 % as far, for everybody. Most animals that hate water run for a roof, and a tree counts as one. Duck, goose, pig and cow stay out, and so does about one in eight of the others, the same ones all round. The strip at the top tells a hider when to run, when to stay, and when the place is dry. There are no sprinklers, and no shower begins during three o'clock, the roll call or the radio, or within 4 s of them. They may begin while it is raining already. Running for a roof costs time, so the hunt is 30 s longer |

Each rule can be switched off by itself in `src/shared/season.ts`. The look stays.

## 12. Presentation

- **Look.** Hand-painted wooden toys in the light of the season. All models come from Blender scripts in this repository and use vertex colours instead of image textures.
- **Sound.** Everything is synthesised in code. What the animals, the cart and the Farmer do is placed in space and fades with distance. The carts' bells and the farm bells are heard everywhere. Music plays in the menu, the lobby and the results, and during a round only when the country radio is on. A setting shows the direction of important sounds on screen. It is off by default.
- **Secrecy.** Inside a round nobody wears a name. Snapshots do not say who is human, IDs are shuffled, and only you are told which animal is yours.
- **Settings.** Language, five volumes, mouse speed, inverted mouse, less shake, softer flashes, sound directions, picture quality. Automatic quality only steps down.
- **Writing.** Both languages are written separately, with their own captions under the photos.

## 13. Practice alone

The same rules with three bots, as Farmer or as hider, running inside the browser. It is always a table of four: middle yard, 77 real animals, 240 s (270 s in spring), no duel. You keep your role until you swap it. Every round is in the next season, and the browser remembers where the year has got to. A hidden tab pauses the game. The bot Farmer receives only what a person in that seat would. In a room with friends the host can let bots take the empty chairs, see section 15.

## 14. Talking

People can talk to each other in the game. It runs over our own server and nothing is recorded. The microphone is off in every new room until you switch it on: **hold `V`** or **always on**. The host can close voices for everybody on the board by the gate while no round is running.

| Who talks | When | Who hears it |
|---|---|---|
| Anybody | Lobby, loading, results | Everybody |
| A hider | Prep and hunt | The other hiders and the ghosts, never the Farmer |
| The Farmer | Prep and hunt, only while `V` is held | Everybody, as a megaphone |
| A ghost | Until the results | Other ghosts |
| Somebody waiting for the next round | During a round | Others who wait |
| Two players alone | Always | Each other |

**Talking is calling.** The host can switch this off. While you talk in a round your animal opens its beak and mutters. That can be heard up to 8 m away. All other animals mutter every now and then too, about once in 20 s, and so does the animal of somebody who never talks. A muttering animal therefore proves nothing, but it is worth a look.

**Who decides.** The server, for every 20 ms, from the same roles the rules use. The Farmer's browser never receives a hider's voice, and nothing tells it that somebody talks. A seat's secret token opens the line, a newer window replaces an older one, and nobody can send more than 60 packets a second.

**On screen.** A line in the corner shows whether you are heard, by whom, and who is talking. In the lobby, at the results and in the pause there is a sheet with the switches and a volume for each person. What you set there is forgotten when you leave the page.

**Limits.** The sound travels in one ordered stream. On a bad line it comes late, up to about a fifth of a second more, and after a jam the old part is skipped. Talking needs Chrome, Edge or another browser with audio encoding, and a page with https. Others can listen where the browser can decode.

## 15. Rooms and connection

**The board by the gate.** Only the host can write on it, and only while no round is running: cards, events, voices, talking is calling, once around the farm, the season, and whether bots fill the table up to four, six or eight. Bots give way to people who join. With bots one person can also play alone in a room.

**The first minute.** Whoever is new finds three small lessons in the lobby: eat, change, do one chore. They come back in every lobby until all three have been done once in that browser.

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

## 16. Where the numbers live

| To change | Edit |
|---|---|
| Length of the phases, herd size, hunger, time and cooldown of a change, cart, camera, grain, cards, reconnecting | `src/shared/constants.ts` |
| Speeds, sizes and actions of the species, speed of the Farmer | `src/shared/species.ts` |
| Yards, food, places of the chores, cart routes, burrows | `src/shared/map.ts` |
| Chores: who, how long, where it sticks, how lists are made | `src/shared/chores.ts` |
| What changes in the yard (eggs, holes, posts, wagon, bicycle) | `src/shared/props.ts` |
| How movement and changing species work | `src/shared/body.ts` |
| Photos, meals, effects of cards | `src/shared/world.ts`, `src/shared/sight.ts` |
| Events: how long, where, who reacts how | `src/shared/happenings.ts`, `src/shared/npc.ts` |
| NPC behaviour | `src/shared/npc.ts` |
| Seasons: order, which rules count, length of the showers | `src/shared/season.ts` |
| Where each species likes to be in which season | `src/shared/habits.ts` |
| Tracks: how long, how dense, when they melt | `src/shared/tracks.ts`. Where the ground is white: `src/shared/frost.ts` |
| Places of the heaps of leaves | `LEAVES` in `src/shared/map.ts` |
| Colours of the year | `src/client/scene/seasons.ts` |
| Bots | `src/shared/bots.ts` |
| Order of the phases, duel, points, prizes, results, number of practice bots | `src/shared/room.ts`. The 8 s of the last photo are written here **and** in `constants.ts` |
| Texts | `src/client/ui/i18n.ts`, `src/client/ui/captions.ts` |
| Who hears whom, and the quality of the sound | `src/shared/voice.ts` |
| How far sounds carry | `src/client/audio/ranges.ts`. The server also cuts off changes, growls and sneezes in `src/shared/world.ts` |

Checks: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run test:rematch`. Measurements: `npm run balance`, `npm run perf`, `npm run loadtest`.

## 17. Known gaps

- **Balance between people is unknown.** The numbers for photos and film come from games between bots, see [PLAYTEST.md](PLAYTEST.md).
- **Cheating.** An animal keeps its ID when it changes species, and only people change. A modified client could use that to spot a player.
- **Untested:** the sound by ear, a mid-range laptop, other browsers than Chromium, phones, and a real group of friends.
- **Not there:** public matchmaking, text chat, progression, unlockable looks, touch controls, more than one farm, removing a player from a room.
