# Lộ Đuôi! (Barnyard Alibis): game specification

**English** · [Tiếng Việt](GAME_SPECS.md)

[Play in a desktop browser](https://find-animals.alandev.io.vn) · 2–8 friends · private rooms · 1 farm in three sizes · 4 seasons · 10 species · Vietnamese and English

State of 2 January 2027: waves A to H of the plan, network protocol 7. This describes the game as it is in the code, not as it was planned. What was planned and why is in [UPGRADE_PLAN.en.md](UPGRADE_PLAN.en.md). Measurements are in [PLAYTEST.md](PLAYTEST.md), hosting is in [DEPLOY.md](DEPLOY.md), models are in [ART.md](ART.md).

**The idea.** One player is the Farmer and has a camera. Everybody else is one animal among up to a hundred and twenty real ones, on a farm with a lake, a cornfield and a market. Each of them has a private list of chores that real animals also seem to do. The hiders win when enough of the chores are done. The Farmer has to photograph enough impostors before that. A wrong photo jams the camera and costs a frame. An animal that never eats gets a loud stomach.

## 1. Round flow

| Phase | Length | What happens |
|---|---|---|
| Lobby | open | Everybody runs around the yard as an animal, with name tags and free changes of species. 34 NPCs keep them company. Nobody can be photographed. The host starts the round. |
| Loading | up to 12 s | Ends as soon as every connected player has loaded. |
| Preparation | 15 s | Hiders see their list and pick a species within 5 s, or the farm picks one that can do their first chore. They start next to animals of that kind and can already move, act and change. Chores cannot be started yet, so this is the time to find the way to the first one. The Farmer waits in a darkroom and receives nothing from the yard. |
| Hunt | 220 to 255 s, in spring 30 s more | See the table below. |
| Results | open | The photo of the round stays for up to 8 s (each player can skip it), then the report. |

In the darkroom the Farmer knows only the clock, the season, the number of hiders and of chores, how many photos are needed, how much film there is, which round of the game it is, their own two cards, and who is in the room.

**Who wins.**

| Winner | When |
|---|---|
| Hiders, all together, including those who were caught | The chore bar is full, or the Farmer has used up the film |
| Farmer | Enough photos of hiders, time runs out, or all hiders have gone home |

Sitting still is therefore no way to win.

- **The bar.** From three players on it is full before every list is, so that one unlucky list does not lose the evening for everybody. In a round for two the hider needs the whole list. With the events switched off, tables of five or more are asked for one or two chores more, because there is more time for them.
- **The film.** Only wrong photos and group portraits cost film, and a portrait never takes the last frame.
- **Leaving.** Somebody who leaves does not count as a photo, not even if they had already been photographed. The chores they have finished stay on the bar, the unfinished ones are no longer asked for. The Farmer never needs more photos than there are hiders left to take.

| Players | Hiders | Chores each | Enough, of all | Enough without events | Photos needed | Film | Real animals | Hunt | Yard |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 2 | 1 | 3 | 3 of 3 | 3 | 1 | 3 | 50 | 220 s | small |
| 3 | 2 | 3 | 4 of 6 | 4 | 1 | 3 | 70 | 220 s | middle |
| 4 | 3 | 3 | 6 of 9 | 6 | 1 | 4 | 77 | 240 s | middle |
| 5 | 4 | 3 | 9 of 12 | 10 | 2 | 5 | 84 | 240 s | middle |
| 6 | 5 | 3 | 11 of 15 | 12 | 2 | 6 | 100 | 250 s | large |
| 7 | 6 | 3 | 13 of 18 | 15 | 3 | 7 | 110 | 250 s | large |
| 8 | 7 | 3 | 15 of 21 | 17 | 3 | 8 | 120 | 255 s | large |

**Who is the Farmer.** Picked at random among those who have farmed least, and not the same person twice in a row if somebody else is due. Bots always hide as long as there are two people at the table. Somebody who is alone with bots is the Farmer first, and after that a bot and the person take turns.

**Two players: a duel.** Two legs with swapped roles. The faster catch wins. One catch beats none. A Farmer who won by the clock alone comes in behind every catch and ahead of a Farmer who lost. Two lost legs, or the same time, are a draw.

**After a photo that hits.** The hider is revealed by name to everybody and becomes a ghost: unseen, and with the same list.

- **Flying.** 7 m/s, with `Shift` 12 m/s.
- **Working.** Ghosts can do every chore in no costume at all, at half the speed, and have to pull when it sticks. Their work leaves the same traces. They do not have to wallow or to gather sheep: at the places that are left of these two chores they hold `E` for 5 s each.
- **Reactions.** Six of them, with `1` to `6`. Only other ghosts see them.

**Results.** Winner and why (photos, time, chores, film, or everybody left), how far the bar got, who was caught, when and as what, who got away and as what, photos taken and missed, and for two players the state of the duel. One picture is rebuilt in 3D with names on it:

1. the wrong photo that had the most hidden players in the frame, all of them named;
2. otherwise the last catch, with only the caught player named;
3. otherwise a portrait of a survivor.

**The strip.** Below it up to six small pictures of the evening appear in order: the Farmer's photos, the group portraits, and trap pictures, but only those in which a hider happened to be. Up to two places are kept for the trap pictures, more if the Farmer took few photos. In wrong photos, trap pictures and group portraits every hider who was not noticed is circled by name. In a photo that hit, only the one who was caught is circled. Pictures can be enlarged, copied and saved. They are drawn in the browser and never leave it.

**Once around the farm.** With three players or more, one game lasts until every person at the table has been the Farmer once. Points add up. If a round is called off, it is played again and nobody loses points. Newcomers get their turn, too. If all but two leave, the two play on to the prizes instead of starting a duel. Bots fill chairs and collect points, but it is never their turn: two people with bots play a game of two rounds. One person alone with bots plays single rounds.

| For | Points |
|---|---:|
| Farmer: each hider photographed | 2 |
| Farmer: wins with photos / when time runs out or everybody has gone home | 4 / 2 |
| Hider: each of their own chores done | 1 |
| Hider: not photographed | 2 |
| Hider: the hiders win | 3 |

After the last round there is a prize giving with everybody's points in one table. Whoever has the most is top of the farm, and if several are level they share it. The host can switch this off and play single rounds.

**Silly prizes.** After every round except a duel up to three are given out. At the end of a game they count for the whole game. Nobody gets two, and a tie is no record. The prizes after a round go to hiders only.

| Prize | For the most | At least |
|---|---|---:|
| Best Supporting Animal | wrong photos one was in without anybody noticing | 1 |
| Employee of the Month | chores done | 2 |
| Walking Wardrobe | changes of species | 3 |
| Village Loudspeaker | calls | 5 |
| Long-Distance Livestock | metres walked | 150 |
| Garden Ornament | seconds in a row without moving | 15 |
| Talking Stomach | growls of the stomach | 2 |

**Again.** After the photo's 8 s the host can start the next round. If all guests are ready and the host does nothing, it starts by itself after another 10 s. The host can also take everybody back to the lobby. That ends a game of once around the farm, and its points are gone. Only a duel is remembered: its second leg is still to come. The lobby shows next to each name how many rounds that person has won, on either side.

## 2. Controls and movement

| Input | Hider | Farmer |
|---|---|---|
| `WASD` or arrows | move, relative to the camera | same |
| `Shift` | run | run, not while aiming |
| Mouse | look. The animal only turns with it while it walks | look |
| `1` `2` | the two actions of the species | |
| `3` | call | |
| Hold `Q` | wheel: move the mouse to a species, let go to change. Let go in the middle to change nothing | |
| `E` | hold at the right place: do a chore. `A` and `D` when it sticks | throw grain |
| `R` | | get on or off the bicycle, climb the watchtower, straighten a trap camera |
| Right button | | hold to aim; on the watchtower: field glasses |
| Left button | | photograph, once in focus |
| `F` | card, once per round. Echo: hold to aim, let go to use. Before the hunt: swap it for the other one | same |
| `G` | | group portrait |
| `4` `5` | choose a prank, when two are offered | |
| `V` | talk | talk through the megaphone |
| `Tab` | hold: how good the line is | same |
| `Esc` | give the mouse back. The round goes on | same |

- **Preparation.** A click or the keys `1` to `9` and `0` pick the species. There and on the wheel a mark shows which ones can do your chores.
- **Ghosts.** `WASD` and `Shift` fly, `E` works, `1` to `6` send a reaction. While two pranks are offered, `4` and `5` choose between them instead.

Hiders have a third-person camera. The Farmer has a first-person one with visible hands and camera. The mouse is captured during the round, for hiders as soon as they have picked a species. In the lobby it is free until you click the yard or open the wheel.

### Species

| | Walk / run, m/s | Radius, m | `1` | `2` | `3` | Only this one |
|---|---|---:|---|---|---|---|
| Chicken | 1.45 / 4.1 | 0.20 | **Peck** | Scratch | Cluck | fits through the holes in some fences |
| Duck | 1.3 / 3.3, swims 2.35, fast 2.7 | 0.23 | Preen | **Dabble** | Quack | swims |
| Pig | 1.35 / 4.5 | 0.40 | **Root** | Roll | Oink | skids, and stays muddy for 45 s after a roll in the mud |
| Goat | 1.65 / 4.7 | 0.36 | **Chew** | Hop | Bleat | jumps onto low things |
| Goose | 1.35 / 3.6, swims 2.6, fast 3.0 | 0.26 | Hiss | **Graze** | Honk | swims |
| Sheep | 1.4 / 4.2 | 0.38 | **Graze** | Shake | Baa | can gather a flock with `E`. The call on `3` does not do that |
| Cow | 1.15 / 3.6 | 0.62 | **Chew** | Wallow | Moo | full 1.5 times as long, hides others behind it, gets muddy |
| Dog | 1.7 / 5.0 | 0.30 | **Eat** | Play bow | Bark | carries things in its mouth |
| Cat | 1.5 / 5.2 | 0.20 | **Lap** | Wash, or jump up | Meow | climbs higher than the goat, fits through holes, carries things, full 1.4 times as long |
| Rabbit | 1.5 / 5.6 | 0.19 | **Nibble** | Look around, or dive into a burrow | Thump | goes down one burrow and comes out of its partner, fits through holes |

Bold is the action that eats. It takes 1.6 to 2.4 s.

- **Climbing.** Goats get onto single hay bales, tyres, stumps, stone walls, flour sacks and the bonnet of the tractor, from up to 2.1 m away. Cats can do all that, and also crates, stacks of bales, woodpiles and milk cans.
- **Burrows.** A dive takes 2 s and starts within 1 m of the hole. For 1.2 s of it nobody can see or photograph the rabbit.
- **In the mouth.** Dogs and cats pick up a stick under a tree by holding `E` for 1 s, and keep it for 30 to 60 s.

Every animal moves through the same function, whether a person, an NPC or a bot is inside. So these habits apply to all of them:

- Bodies walk where the nose points. They accelerate, brake and turn at the pace of their species.
- Actions need a full stop, and the animal brakes for one by itself. Running breaks an action off with a start.
- A sprint after more than 0.6 s of standing still begins with a flinch of 0.25 s. Getting up from sitting takes 0.25 s too, without the flinch.
- Whoever stands still for 8 s sits down.
- Each animal has one of four coats and a size between 93 and 108 %.

The Farmer moves freely in any direction and has none of these habits.

### Changing species

The change takes 0.8 s on the spot. For another 0.4 s the new animal can walk and run but not act. The next change is possible 12 s after the last one began. It leaves a burst of golden dust, and a hybrid call that carries up to about 17 m.

The wheel says in advance why a change would fail:

- it is the same species, or the last change is less than 12 s ago;
- you are busy jumping, in a burrow, or in the beam of the saucer;
- there is too little room. On top of something only a climber can appear: goat and cat can change into each other on low things such as a hay bale, nothing else can;
- you are in the water and the new species cannot swim. Duck and goose can change into each other while swimming.

The mud is gone after a change. Whatever was in the mouth drops, except between dog and cat, and a dropped key hangs on its hook again. Eating, other actions and sitting do not block a change, they are interrupted by it.

## 3. Hunger and food

Every animal has a stomach, players and NPCs alike. It starts over when the hunt begins. NPCs get a random delay of up to 12 s, so that they do not all growl together.

| Since the last meal | Cow | Cat | Effect |
|---|---:|---:|---|
| 35 s | 52.5 s | 49 s | A private warning on the hider's screen |
| 40 s | 60 s | 56 s | The stomach growls. Anyone within about 15 m hears where it came from |
| every 10 s more | 15 s | 14 s | It growls again |

Changing species does not fill the stomach. The time runs on and is measured by the appetite of the new species, so a cow that has not eaten for 50 s growls as soon as it is a chicken.

A meal counts when the eating action is carried through at a food spot that suits the species **and is not the one used last time**. The eating key lights up near food, or says "Same spot". Only the last spot is remembered, also through a change of species, so two neighbouring ones are enough. Food never runs out.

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

There are 33 places in the small yard, 84 in the middle one and 136 in the large one. Only these count, not every bit of grass or water: clover with small white flowers, patches of bare earth, loose hay, and for ducks the shores, the stream and the buckets. One has to be within 1 to 2 m. Cats have the smallest choice with 4, 7 and 12 bowls, then dogs with 7, 13 and 22 places. Rabbits have the largest with 17, 51 and 82.

## 4. Chores

Everybody has three, seen by nobody else. An arrow on the list shows the way and the distance. Golden rings mark the places on the ground, but only within 45 m and only while you are a species that can do the chore. Otherwise the list shows who can. At least two species are needed for every list, so everybody has to change costume, and changing makes a noise.

**How.** Be there as the right animal and hold `E`. The animal does what real animals also do there. The view narrows. It sticks up to three times in a step, most often at the rope and the wagon and never on guard or at the bells. Then `A` or `D`, as the screen says, has to be held for 0.2 s. Letting go loses the progress of this step, not the steps before it.

| Chore | Species | One step takes, without sticking | What it leaves behind |
|---|---|---|---|
| Lay an egg in a nest | chicken, duck, goose | 5 s | a warm egg |
| Steal carrots from three beds | pig, goat, rabbit | 3 s each | holes |
| Gnaw a gate rope | goat, rabbit | 6 s | a frayed rope |
| Push a fence post over | pig, goat, cow | 5 s | a leaning post |
| Carry the key from the porch of the tool shed in the west to the main gate, about 40 m | dog, cat | 2 s + the way + 3 s | an open padlock. The key can be seen in the mouth |
| Dive in three places in the lake, in the large yard perhaps in the duck pond | duck, goose | 3 s each | bubbles |
| Wallow, then visit three places before the mud dries | pig, cow | 45 s in all | muddy tracks |
| Stand guard high up | goat, cat | 8 s | nothing, but everybody can see it |
| Call three sheep and lead them to a meeting sign | sheep | 2.5 s + the way | the flock has moved |
| Dig a burrow | pig, dog, rabbit | 2 × 5 s | a heap of earth, then a hole that works for rabbits |
| Pull the hay wagon across a path | cow | 6 s | the wagon stands elsewhere, in the way of bodies and views |
| Two bells at once, two people less than 3 s apart | any, from 3 players | 1.2 s | the whole farm hears it |

- **Two players** have nine of the twelve: the small yard has no key, no hay wagon and no bells.
- **Mud.** Press `2` in the mud hole and then simply walk over the three places.
- **Sheep.** At least three other sheep have to be within 9 m when you call with `E`. Up to four then follow you for 45 s. The sign counts as soon as you arrive with three of them. If that takes too long, call again. If you change species on the way, they lose interest.
- **Guard.** Not only the marked place counts, but any single bale, tyre stack or tractor bonnet, and for a cat any crates as well. Stumps, stone walls, flour sacks, stacks of bales, woodpiles and milk cans do not count.
- **Bells.** About two rounds in three have them, always on the lists of two people. They stand 87 m apart. If everybody else who was hiding has left the game, one bell is enough.
- **Nobody meets by accident.** No two hiders are sent to the same nest, bed, rope, post, diving place or digging place. Only the key, the mud, the wagon and the meeting signs may be on several lists.
- **For show.** Any fitting animal can do this work without having it on the list. It leaves the same trace, but nothing counts, and the screen says so beforehand. Only at the porch there is just a stick for it, not the key.
- **Work can be heard.** Gnawing, digging and pushing up to about 9 m, the result up to about 14 to 17 m, the rolling wagon up to 25 m.

**Real animals do them, too.** They lay eggs, lean on posts and dig. A fifth to a quarter of all traces come from them, so a trace is a strong hint and not yet proof. The key is the one exception: real dogs and cats only ever take a stick there, so a key in the mouth, a missing key and an open padlock always come from a hider.

**The bar.** Everybody but the Farmer sees the shared bar at once. The Farmer's copy is brought up to date every 10 s, so that its jumps do not point at an animal. Nobody is told who did what.

## 5. The feed carts

Two carts on two routes, and only one in the small yard. The first goes from the barn across the middle of the yard to the well, the second along the east bank of the lake. The routes are only about 23 and 20 m long and the same in every yard; the outer parts of the farm have none.

A bell rings 8 s into the hunt and every 30 s after that for the first, 15 s later for the second. The cart then drives one way in 13 s and comes back on the next visit. It blocks bodies and views. It drops feed three times per crossing. Each pile lasts 21 to 25 s and is food for everybody but cats.

- **The bell.** Most animals within 19 m of the middle of the route react and gather there. Ducks go in line. Goats often climb a hay bale to watch. Most rabbits freeze. Of those lying down, more than half stay down. Cats do not care.
- **How many that are.** One bell reaches about half of the herd in the small yard, a quarter to a third in the middle one and about one in six in the large one. Everybody further away goes on as before.
- **A spill.** Most within 12 m go and eat. Chickens usually run.

Nobody has to, but near a route an animal that never looks up stands out.

## 6. Ten events

The first comes after about 25 s, then one every 28 to 35 s, drawn from a deck: everything comes once before anything comes twice. None begins in the last 12 s, so a hunt that lasts to the end sees six to eight of them, in spring with six or more players now and then nine, never all ten. A loudspeaker announces each to everybody. Most real animals know what to do, each kind in its own way, and some never do. One mistake is a hint, not a proof. In the first round of a table only the five that explain themselves come: saucer, gust, sprinklers, burnt rice, overturned cart.

**The strip at the top** says in one line what your species should do now, how many seconds are left, and which way the sign, the grain or the nearest sprinkler is. During a gust it shows the wind, during the radio the beat. The Farmer's strip says what to watch for.

| Event | Length | What happens | What a hider should do |
|---|---:|---|---|
| **Three o'clock** | 7 s | The bell strikes three times, then a camera exposes the whole yard for 1.5 s. Whoever moves is a blur, for everybody to see | Stand still from the third stroke. Actions, chores and a change of species count as moving, except an action that had begun before |
| **Roll call** | 18 s | One species is called to a meeting sign. At the end everybody hears how many of them did not come, not which | Be within 6 m of the sign, if you are one |
| **Power cut** | 20 s | Dark. Hiders see about 20 m, the Farmer 9 m and up to 24 m in the beam of a torch | Lie down, or use the dark for chores |
| **Flying saucer** | 15 s | 4 s after the announcement it takes the animal nearest below it, if there is one within 3.4 m, and puts it down 12 to 38 m away at 11.5 s | Look up, step aside or not. If it takes you, carry on in the new place |
| **Fox** | 8 to 36 s, usually 13 in the small yard, 17 in the middle one, 19 in the large one | Runs past as many small animals as it can. Whoever stays put in its way gets its feathers ruffled | Small ones run, large ones close in and face it. A goose stays and hisses, a dog gives chase, a cat climbs onto something |
| **Country radio** | 17 s | 100 beats a minute, seven bars. The herd bobs on the "one" | Listen for the first bar, then press `2` or `3` on every "one". A sound that only you hear says whether you were on the beat |
| **Gust** | 12 s | The pinwheels turn 3 s before it blows | Turn your back to the wind |
| **Sprinklers** | 13 s | Three places, 4.2 m around each | Duck, goose, pig and cow go in. Cat, chicken, sheep and rabbit get out |
| **Burnt rice** | 14 s | Everybody is hungry at once. Stomachs growl at the end | Eat |
| **Overturned cart** | 20 s | A heap of grain on the way of a cart, food for everybody but cats. It lies there for 6 s longer | Go there, or use the crowd for a chore |

**Pranks.** When the bar reaches one third and two thirds, whoever finished that chore is offered two events for 12 s, ghosts included. Without a choice the farm takes one of the two. It comes when the next event is due, not at once: an event out of turn would tell the Farmer that somebody has just finished a chore. Nobody is told who it was. Shortly before the end there is no offer any more.

## 7. The Farmer's tools

| Tool | Rule |
|---|---|
| Camera | Hold the right button to aim. Keep one animal in the centre for 0.45 s within 10 m, then shoot. Only the nearest animal counts. Walls, hay, corn, carts, dust and other animals block the shot. Corn and wheat can be seen through for 1.5 m, so whoever stands at the edge can be photographed. Without an animal in focus the shutter does not fire and nothing is lost. Aiming halves walking speed. |
| A hit | The camera is ready again after 1.2 s. |
| A miss | The film jams for 6 s and one frame is gone. The last frame is announced to everybody. The innocent animal stares into the lens for 2.6 s. Most real animals within 8 m scatter, the others look up. |
| Group portrait | Key `G`, every 20 s, costs one frame but never the last one. At least four animals have to be within 15 m in the picture. It tells the Farmer how many of them are people, not which. |
| Grain | Thrown up to 8 m, every 15 s, lies for 12 s. Not from the saddle and not from the watchtower, and walls and haystacks stop the throw. Real animals within 8 m may come. Chickens are the keenest, cats never come. |
| Bicycle | 8 m/s. It rattles, and everybody within about 30 m hears it. No photos from the saddle. Whoever gets off leaves it there. |
| Watchtower | Stands by the gate. From up there one sees over hay and corn, with field glasses, but cannot take photos. |
| Trap cameras | Two, on posts, by the lake and west of the gate in every yard. The first picture comes 10 s into the hunt, then they take turns every 10 s, so each one takes a blurred picture every 20 s and sends it to the Farmer. They see 17 m. The flash can be noticed within about 34 m. Any animal can knock one askew in 1.5 s, and real ones sometimes do; then it only shows the sky until the Farmer straightens it. |

The Farmer walks at 2.7 m/s and runs at 4.9 m/s. The boots can be heard up to about 14 m, louder when running. Dogs, cats and rabbits are faster. Water halves the speed, so swimmers get away there.

Every single photograph is shown at once to everybody in the round. Trap pictures and group portraits go to the Farmer alone. If hidden players happen to be in one, nobody is told who. After the round the wrong photo with the most of them is shown large and with names, and the strip names them in the other pictures.

## 8. Cards

Everybody is dealt two cards of their role and keeps one of them. It can be swapped until the hunt starts. It works once. Echo, Entourage, Quick Fix and the Red Bow are not used up when they cannot work. The host can play without cards.

| Role | Card | Effect |
|---|---|---|
| Hider | Echo | Fakes the sound of a change, call and pop, at a point within 12 m that your animal can see. There is no golden dust, so a Farmer who is looking at the spot can tell. |
| Hider | Entourage | The nearest real animals within 18 m, up to four, follow you for 14 s. Your own kind first, and if there are too few, strangers that are no bigger than you. If you change species, they leave you after about a second. |
| Hider | Hay Fever | A cloud of dust, 2.1 m in radius, stays where you made it and blocks every photo through it for 2 s. Your sneeze carries 22 m. |
| Farmer | Quick Fix | Ends a jam at once. |
| Farmer | Red Bow | Ties a ribbon to the animal in front of you, up to 12 m away, but not from the saddle or the watchtower. Everybody sees it for a minute, or until the hider who wears it is caught. A wrong photo does not take it off. If that animal changes into another, the ribbon falls off and lies there for 6 seconds. |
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

- **How many of each.** Every species is there in every round, but the numbers are drawn anew: 3 to 7 of each with two players, usually 5 to 12 with three to five, 8 to 14 with six to eight. So counting heads proves nothing.
- **Everyday life.** They graze, stay put for a while and lie down, follow a friend, run their errands, and stroll. They live in groups around their favourite places.
- **Things only a person would do.** They also walk in circles, run for no reason, turn on their heel, call three times in a row, or stare at the Farmer. That is deliberate, so that odd behaviour is a hint and never proof.
- **Reactions.** They notice the bell, spills, grain, a wrong photo and the whistle after a random delay of 0.1 to 2 s. A share of them ignores each one. Only a wrong photo is never ignored.
- **Getting around.** Walking maps per body size, with a light push so that bodies do not stack.

NPCs never change species. They do not flee from the Farmer as such, but most step aside when the Farmer runs or cycles at them. The cow does not, and the goose turns round and hisses instead.

## 10. The farm

| | Small, 2 players | Middle, 3 to 5 | Large, 6 to 8 |
|---|---|---|---|
| Size | 48 × 38 m | 85 × 69 m | 120 × 92 m |
| Burrows, pairs | 1 | 2 | 4 |
| Bridges | 2 | 2 | 3 |
| What is in it | gate, well, haystacks, mud hole, a **lake with a stream**, the **watchtower** | also barn, coop, orchard, vegetable garden, a **windmill**, a pasture, two **cornfields** | also a **market**, an **old machine yard**, and the eleven places below |

It is one farm in the style of New England: red barn, white boards, wooden fences, low stone walls. With fewer people the outer parts are fenced off with hurdles.

| Where | What | In play |
|---|---|---|
| West | The **Farmer's house**, white boards and green shutters, behind a ranch gate with roses | The porch is open and has a roof. The highest building in the west |
| West | The **duck pond** with a jetty, a rowing boat and a willow | Ducks and geese swim and dive |
| South-west | The **back yard**: greenhouse, log shed, hydrangeas, two carrot beds | Blocks the view |
| North-west | The **spruce wood** with birches and stumps | Branches down to the ground hide whoever stands behind. Nobody can walk through them |
| North | The **silo** with flour sacks, barrels and crates at its foot, and the **water tower** | Landmarks |
| North | The **wheat**, behind a stone wall | Small ones disappear up to the neck, and the tips shake |
| North | The **bee meadow** by the stream | Open |
| North-east | The **sunflowers** | Hide everybody |
| East | The **lavender** | Low rows |
| East | **Hives and flour sacks** by the mill | Small things to stand behind |
| South-east | The **maples**, with buckets for the syrup | Shade, and a colour of their own |

- **The stream** cuts the farm in two from the north fence to the south fence. Animals that cannot swim get across only on the bridges, except rabbits: in every yard a pair of burrows joins both banks. Ducks and geese swim, and the Farmer wades through at half speed.
- **Corn and wheat.** Nobody bumps into them. Corn hides whoever is inside, but shakes at the top when somebody moves. One sees 1.5 m deep into both.
- **Views.** Almost everything solid blocks views up to its height. Fences stop bodies but not cameras. Some have a hole for chickens, cats and rabbits.
- **Beyond the fence** nobody goes: fields, neighbouring farms, a town with a white steeple, other people's cows and sheep (never nearer than about 30 m, so that they are nobody's alibi), and a hay cart. A flock of geese and a balloon circle in the distance and swallows circle the roofs, except in winter.

## 11. The seasons

Every round has one: summer, autumn, winter, spring, and round again. Both legs of a duel have the same one, and a cancelled round is played again in its own. The lobby already shows the next. On the board the host can pin one season. It never changes during a round, and it has nothing to do with the real calendar.

| | Summer | Autumn | Winter | Spring |
|---|---|---|---|---|
| Light | noon, deep green | golden afternoon | early morning, blue and misty | soft, grey and pink |
| Trees and plants | dark crowns, a cherry tree in fruit, water lilies | orange, rust and yellow, daisies and asters | bare boughs, a rowan with red berries, rows of winter cabbage | apple and cherry blossom, a magnolia, tulips and daffodils |
| Put out by people | rows of drying hay, a rain barrel, a lemonade stand | jack-o'-lanterns that shine in the dark, wheat sheaves, corn | small fires in stone rings, barn lanterns, a hay rack | a flower cart, crates of tulips, a copper kettle over a fire |
| In the air | nothing | falling leaves | glittering frost | petals, drizzle |
| To hear | cicadas that all stop at once now and then. It means nothing | crickets, dry leaves, wild geese passing | low wind, the nearest fire | drips, frogs |

What people put out is for show: nobody can bump into it or hide behind it. Only the winter fires matter to the herd. They burn in 3 places in the small yard, 6 in the middle one and 7 in the large one.

**What it does to the rules**

| Season | Rule |
|---|---|
| All | Real animals live by the season. Those that know about it (about two thirds, never all) go to its places when they have nothing to do. Never more than 44 % of the herd at once. At least a fifth of every species never cares, and it is the same ones all round. The rest of the day is as always |
| Autumn | **Heaps of leaves**: 5 in the small yard, 13 in the middle one, 19 in the large one. Chicken, duck, cat and rabbit disappear in the middle of one. They sink in, so that no head sticks out at the top. One sees 0.65 m deep into the leaves: nobody can be made out from 6 m, everybody from 1.5 m, and whoever lies off to one side sticks out there. A heap stirs when somebody in it moves, whoever that is. Nobody bumps into one |
| Autumn | **Wild geese** pass after 14 to 40 s and then every 42 to 85 s, never during an event. Everybody hears them, and many of the herd look up |
| Winter | **Tracks**: where the ground is white, every foot leaves a mark for 20 s. Meadows are white. Paths, yards, and the ground under trees and roofs are not. Marks have no direction and no species, and people and animals leave the same. Every animal that stands for a moment melts a clean patch around itself, so a change of species cannot be read from the ground. The Farmer's boots melt nothing, so stopping to read a trail does not wipe it out. An Echo leaves no patch on frost, and that can give it away. Trails are still there after a dropped line |
| Winter | **Snowfall** takes the place of the sprinklers among the events: for 12 s old tracks vanish and new ones do not stay |
| Spring | **Showers**: the first after 16 to 40 s, then one every 100 to 115 s, and none begins in the last 6 s. That makes three in a round that goes the full time, with two or three players sometimes only two. Thunder comes 3 s ahead, the rain lasts 14 s. Changes, stomachs and footsteps carry only 60 % as far, for everybody. Most animals that hate water run for a roof, and a tree counts as one. Duck, goose, pig and cow stay out, and so does about one in eight of the others, the same ones all round. The strip at the top tells a hider when to run, when to stay, and when the place is dry. There are no sprinklers, and no shower begins during three o'clock, the roll call or the radio, or within 4 s of them. They may begin while it is raining already. Running for a roof costs time, so the hunt is 30 s longer |

**Where those that live by the season go**, never farther than 24 m:

| Species | Summer | Autumn | Winter | Spring |
|---|---|---|---|---|
| Chicken | shade, bushes, barn | haystacks, leaves | barn, haystacks, fires | bare earth |
| Duck | lake, shore | haystacks, leaves, shore | lake, shore | shore, lake |
| Pig | mud, shade, barn | shade, leaves | barn, haystacks, fires | bare earth, mud |
| Goat | high places, shade | leaves, high places | high places, haystacks | eaves, shade |
| Goose | shore, lake | open ground, leaves | shore | nests, shore |
| Sheep | shade, barn | grass, apart from each other | haystacks, corners of the yard, close together | shade, eaves |
| Cow | mud, shade, shore | haystacks | fires, haystacks | grass, mud |
| Dog | shade, barn, bushes | leaves, shade | open ground, fires | open ground, bare earth |
| Cat | well and mill, barn, high places | sunny cushions, leaves, high places | fires, barn | eaves, barn, shade |
| Rabbit | burrows, bushes, shade | vegetable beds, leaves | haystacks, grass | grass, vegetable beds |

With the events switched off on the board there is no snowfall, but geese and showers still come. Each rule can be switched off by itself in `src/shared/season.ts`. The look stays.

## 12. Presentation

- **Look.** Hand-painted wooden toys in the light of the season. Animals, the Farmer, buildings, trees and most things come from Blender scripts in this repository. Blossom and bare boughs, flowers, heaps of leaves, birds, the ground and some small things are built in code. Everything uses vertex colours or patterns computed in the browser: no image file is loaded.
- **Sound.** Everything is synthesised in code. What the animals, the cart and the Farmer do is placed in space and fades with distance. The carts' bells and the farm bells are heard everywhere. Music plays in the menu, the lobby and the results, and during a round only when the country radio is on.
- **Secrecy.** Inside a round nobody wears a name. Snapshots do not say who is human, IDs are shuffled, and only you are told which animal is yours.
- **Title page.** Type a name of up to 16 characters or let the dice pick one, choose the language, and open a yard, join one with its code, or practise alone.
- **How to play.** A sheet with five pages: rules, events, chores, animals and seasons. It opens from the title page, in the lobby and in the pause.
- **Settings.** Language (Vietnamese until you change it), five volumes, mouse speed, inverted mouse, less shake, softer flashes, the direction of important sounds on screen (off at first), ping and frames per second, and picture quality (automatic, light, medium, high). Less shake and softer flashes are on from the start if the system asks for reduced motion. Automatic quality starts at high and only steps down: below 48 frames per second, then below 36.
- **Writing.** Both languages are written separately, with their own captions under the photos.

## 13. Practice alone

The same rules with three bots, as Farmer or as hider, running inside the browser. It is always a table of four: middle yard, 77 real animals, 240 s (270 s in spring), no duel. All ten events can come from the first round on. There are no points and no prizes, and the next round can start at once. You keep your role until you swap it.

Every round is in the next season, and the browser remembers where the year has got to. With `?season=winter` (or `summer`, `autumn`, `spring`) at the end of the address every practice round stays in that season. A hidden tab pauses the game. The bot Farmer receives only what a person in that seat would. In a room with friends the host can let bots take the empty chairs, see section 15.

## 14. Talking

People can talk to each other in the game. It runs over our own server and nothing is recorded. The microphone is off in every new room until you switch it on: **hold `V`** or **always on**. The first press of `V` chooses "hold `V`", and the browser asks for permission. "Always on" sends only while the browser notices that you speak, and stops 0.4 s after you do. The host can close voices for everybody on the board in the lobby.

| Who talks | When | Who hears it |
|---|---|---|
| Anybody | Lobby, loading, results | Everybody |
| A hider | Prep and hunt | The other hiders and the ghosts, never the Farmer |
| The only hider of a round, as with two players | Prep and hunt | The Farmer, too |
| The Farmer | Prep and hunt, only while `V` is held | Everybody, as a megaphone |
| A ghost | Until the results | Other ghosts |
| Somebody waiting for the next round | During a round | Others who wait |

**Talking is calling.** The host can switch this off. While you talk, in the lobby as well as in a round, your animal opens its beak and mutters. That can be heard up to 8 m away. All other animals mutter every now and then too, about once in 20 s, and so does the animal of somebody who never talks. A muttering animal therefore proves nothing, but it is worth a look.

**Who decides.** The server, for every 20 ms, from the same roles the rules use. As soon as there are two hiders or more, the Farmer's browser never receives a hider's voice, and nothing tells it that somebody talks. A seat's secret token opens the line, and a newer window replaces an older one. A second of speech is 50 packets. Nobody can send more than 60 a second for long, with up to 150 in one go.

**How it travels.** Voices have a WebSocket of their own (`/voice`), so that a voice stuck on a bad line never holds up the game. They are sent as Opus, mono, about 24 kbit/s, in pieces of 20 ms. The server passes them on and does not decode them.

**On screen.** A line in the corner shows whether you are heard, by whom, and who is talking. In the lobby, at the results and in the pause there is a sheet with the switches and a volume for each person, from off to twice as loud. What you set there is forgotten when you leave the page. Whoever sets the overall volume or the friends' voices to zero in the settings closes the line altogether: they hear nobody, and nobody hears them.

**Limits.** The sound travels in one ordered stream. On a bad line it comes late, up to about a fifth of a second more, and after a jam the old part is skipped. Talking needs Chrome, Edge or another browser with audio encoding, and a page with https. Others can listen where the browser can decode.

## 15. Rooms and connection

Rooms are private. They have a code of four letters and an invite link. There are no accounts, and apart from one line without names after every round (see "What the server keeps") nothing is stored on the server. A room holds eight people, including those who wait for the next round; bots do not count. If a name is taken, a number is added.

**The board by the gate.** It hangs in the lobby, and only the host can write on it. There is no board at the results: a host who wants to change something between two rounds takes everybody back to the lobby.

| On the board | In a new room |
|---|---|
| Cards, events, voice chat, talking is calling, once around the farm | on |
| Season | in turn; or pinned to one |
| Bots fill up to | none; or four, six or eight |

Bots take their seats when the host starts a round, leave them again in the lobby, and give way to people who join. With bots one person can also play alone in a room.

**The first minute.** Whoever is new finds three small lessons in the lobby: eat, change, do one chore. They come back in every lobby until all three have been done without reloading the page in between. Then that browser never shows them again.

**Coming back.** A browser that loses the line reconnects by itself, and reloading the tab works too. Within 30 s you get the same seat, animal, card and wins back. After that the seat is gone.

The server notices a closed tab at once. If a hider's line says nothing for 2.5 s during a round, the animal carries on by itself until the line speaks again. Any line that says nothing for 9 s is cut. Only then does the yard stand still for a Farmer whose line has gone silent. The browser gives up on a silent server after 4 s and dials again.

| What happens | Result |
|---|---|
| Somebody joins during a round or its results | They wait for the next one. They see the clock, the player list, the code, the board and the next season, but nothing of what happens in the yard. |
| A hider loses the connection | Their animal goes on living like any other and can be photographed, for 30 s per round, all gaps together. After that it just stands still. The Farmer is not told that the line is down. If nobody is back within 30 s, the seat is given up: everybody reads that this person went home, and it does not count as a photo. |
| The Farmer loses the connection during the hunt | The yard and the clock stand still and everybody sees why, for at most 30 s per round. It goes on 1.5 s after the Farmer is back. If nobody comes, the round is cancelled and everybody is back in the lobby. |
| Somebody leaves on purpose | The same, without the 30 s. |
| Somebody only switches to another tab or window | They keep their seat. Their animal, or the Farmer, stands still, and the round goes on. |
| The tab is duplicated, so that the same seat is open twice | The newer tab gets the seat, and the older one goes back to the title. |
| The last hider is gone before the hunt starts | The round is cancelled. |
| The host leaves or loses the connection | The next connected player becomes the host at once. A host who comes back in time gets the role back. |
| One person sits alone in a lobby for 30 min | The room closes. |
| Everybody has gone | The room closes at once, or within 30 s after the last line was lost. Its code no longer works. |
| The server is replaced by a new version | Running rounds are finished first, for up to 5 minutes, and broken off after that. A table in the lobby moves to the new server at once, one at the results 16 s after the end of the round. It keeps its code and, as a rule, its host. Wins, points, the board and the order of the seasons start from the beginning. |
| The server crashes | All rooms are lost. |

**How good is the line?** A corner shows the time to the server and back, and the frames per second. It can be switched off in the settings. Hold `Tab` for more: jitter and late messages. If something is wrong for more than 3 s, a hint appears by itself and says whether the network or the computer is the problem: more than 200 ms, more than 15 % late messages, or fewer than 28 frames per second. In the lobby everybody sees everybody's number. During a round nobody does, since a bad line could give a hider away.

**What is sent.** Animals within 16 m of you are sent 20 times per second, those further away 10 times, and those that do nothing but what was expected 4 times. Who is human plays no part in it.

**What the server keeps.** After every finished round it writes one line without names, addresses or codes: date and time, season, number of players, who won and why, how long it took, photos needed, taken and missed, film, chores done, when and as what hiders were caught, as what the others got away, which cards were kept and whether they were used, how many left, lost connections, and how long the yard stood still. Cancelled rounds and practice leave no line.

**What the browser keeps.** Your name, your settings, whether the three lessons are done, and the season of the last practice. The seat is remembered only as long as the tab is open.

**Technology.** TypeScript throughout. Three.js and Web Audio in the browser, Node and WebSockets on the server. One process runs all rooms at 20 steps per second and decides everything. Browsers send key presses and the view direction, predict their own body, and draw everybody else about 0.1 s in the past, up to 0.35 s on a shaky line. The server judges a photo by what the Farmer saw, up to 0.4 s back.

**Limits.**

| What | Limit |
|---|---:|
| Rooms per process | 200 by default, 20 on the live site |
| Rooms kept open by one address | a tenth of that, but at least 3. So 3 on the live site |
| Connections of one address (two per player: game and voice) | 64 |
| Wrong codes from one address | 10 a minute |
| New rooms from one address | 20 a minute |
| Messages on one line | 90 a second for long, then it is cut |

## 16. Where the numbers live

| To change | Edit |
|---|---|
| Length of the phases, herd size, hunger, time and cooldown of a change, cart, camera, grain, cards, reconnecting | `src/shared/constants.ts` |
| Speeds, sizes and actions of the species, speed of the Farmer | `src/shared/species.ts` |
| Yards, food, places of the chores, cart routes, burrows, heaps of leaves (`LEAVES`) | `src/shared/map.ts` |
| Chores: who, how long, where it sticks, how lists are made | `src/shared/chores.ts` |
| What changes in the yard (eggs, holes, posts, wagon, bicycle) | `src/shared/props.ts` |
| How movement and changing species work | `src/shared/body.ts` |
| How deep one sees into corn and wheat | `src/shared/collide.ts` |
| Photos, meals, effects of cards | `src/shared/world.ts`, `src/shared/sight.ts` |
| Events: how long, where, who reacts how. When showers and wild geese come | `src/shared/happenings.ts`, `src/shared/npc.ts` |
| NPC behaviour | `src/shared/npc.ts` |
| Seasons: order, which rules count, length of the showers, extra time in spring | `src/shared/season.ts` |
| Where each species likes to be in which season | `src/shared/habits.ts` |
| Tracks: how long, how dense, when they melt | `src/shared/tracks.ts`. Where the ground is white: `src/shared/frost.ts` |
| Colours of the year | `src/client/scene/seasons.ts` |
| What people put out in each season | `src/client/scene/season-props.ts` |
| What lies and moves beyond the fence | `src/client/scene/land.ts`, `src/client/scene/outland.ts`, `src/client/scene/life.ts` |
| Models | `blender/*.py`, then `npm run assets`. See [ART.md](ART.md) |
| Bots | `src/shared/bots.ts` |
| Order of the phases, duel, points, prizes, results, number of practice bots | `src/shared/room.ts`. The 8 s of the last photo are written here **and** in `constants.ts` |
| Cards of each role, what the board starts with, how far bots fill up | `src/shared/protocol.ts` |
| Number of rooms, when a silent line is cut, how long somebody may sit alone in a room, how long an update waits for running rounds | `src/server/index.ts` |
| Keys | `src/client/game.ts`, `src/client/ui/hud.ts`, `src/client/ui/prep.ts` |
| What the settings start with | `src/client/ui/settings.ts` |
| Texts | `src/client/ui/i18n.ts`, `src/client/ui/captions.ts` |
| Who hears whom, and the quality of the sound | `src/shared/voice.ts` |
| How far sounds carry | `src/client/audio/ranges.ts`. The server also cuts off changes, growls and sneezes in `src/shared/world.ts` |

Checks: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run test:rematch`. Measurements: `npm run balance`, `npm run perf`, `npm run loadtest`.

## 17. Known gaps

- **Five heaps of leaves cannot be seen.** In autumn the large yard has 19 by the rules, but the browser draws only the first 14. The other five still hide whoever lies in them. The limit is `HEAPS` in `src/client/scene/leaves.ts`.
- **One carrot bed is missing in the small yard.** It stands so close to the hurdles that it is cleared away with the other things there, while the food and the chore stay. The small yard has exactly three beds, so everybody who steals carrots there is sent to a place where nothing can be seen. The same happens to the post of one trap camera: one can walk through it. Both are decided at the end of the object list in `src/shared/map.ts`.
- **Balance between people is unknown.** The numbers for photos and film come from games between bots, see [PLAYTEST.md](PLAYTEST.md).
- **Cheating.** An animal keeps its ID when it changes species, and only people change. A modified client could use that to spot a player.
- **Untested:** the sound by ear, a mid-range laptop, other browsers than Chromium, phones, and a real group of friends.
- **Not there:** public matchmaking, text chat, progression, unlockable looks, touch controls, more than one farm, removing a player from a room.
