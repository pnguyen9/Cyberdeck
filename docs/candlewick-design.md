# The Candlewick Undercroft: four floors, nine foes

The plan for the sample's second half: two new floors under the deep vaults, six new kinds of foe, fights of one to
three foes, and spare candles. The story text follows this plan, but for the changes listed at the end; the pictures
and music it names are made by `scripts/samples/candlewick_*.py`.

## The way down

The chandlers' cellars go further down than anyone remembers. Each floor is older than the one above it, and the
moths' trail of stolen wax leads through all of them.

| Floor | English | French | Walls | Music | Mood |
|---|---|---|---|---|---|
| 1 | The undercroft | Les caves | `brick`: warm red brick | `undercroft` | Curious, close, homely |
| 2 | The deep vaults | Les voûtes profondes | `vault`: grey stone blocks | `deep` | Older and quieter, a first worry |
| 3 | The dipping halls | Les salles de trempage | `tile`: green glazed tiles, cream grout | `halls` | A busy workshop, long cold, full of odd machines |
| 4 | The wax hive | La ruche de cire | `comb`: amber wax comb, silk hanging in the doors | `hive` | Hushed and golden, beautiful and a little eerie |

Each floor's palette stays apart from the others under the same candle: warm red, cool grey, sea green, honey
gold.

### The ending moves to floor 4

The Moth Mother's chamber, lined with Hesper's wax, moves to the bottom of the hive. Her scene, her fight and the
`[stop walking: Won]` that ends the walk go with her. The ending in the lane gains two lines when the party found
them: the lane's lamp wicks brought home from the hive's hoard (the reason the lamps went dark), and Pip the cat.

Floor 2 keeps its shape. Its `Q` becomes the **Wax Warden**, the old chandlers' watchman, set on the stairs down by
the moths' wax: the fight plays at `Q` while the Warden stands, and beaten, `Q` is the way down to floor 3 (the
writer picks the engine's phrasing: a way out at `Q` once `Warden is Beaten`, or a `D` square beside it locked until
then). `Q` shows the stairs down lying on its floor (`downstairs.svg`), as every floor's way down does. `H` stays the shaft
back up to the lane.

### The lane's loop

Lane → floor 1 (`D`) → floor 2 (`Q` once the Warden is beaten) → floor 3 (`D`, behind the seal door) → floor 4.
Ways back to the lane: floor 2's shaft `H`, and floor 3's hoist `X` once its furnace is lit. From the lane, the
trapdoor leads to floor 1, and the hoist, once working, down to floor 3. Each stairway between floors shows its own
picture (`stairs.svg` down to the vaults, `stairs-tile.svg` to the halls, `stairs-comb.svg` to the hive).

## Floor 3: The dipping halls (Les salles de trempage)

**Setting.** The old chandlers' workshop, where the lane's candles were made for two hundred years: halls of glazed
green tile, cold vats of tallow, racks of wicks hung like harp strings, pewter moulds by the hundred, and a great
rendering furnace gone cold. The moths have stripped it of wax; ember bats roost in the furnace flues, and tallow
beetles graze the drips.

**Palette.** Walls of sea-green glazed tile (`#3f8a78`) with cream grout (`#d6c8a0`), a floor of worn oak boards
(`#5a4430`), a soot-dark ceiling (`#151a18`), doors painted green with iron bands (`#3c5a40`).

**Mood.** Busy and inventive: everything here was built to do something, and most of it still almost works.

```
# # # # # # # # # # #
# U S . . V # X . . #
# . # # # . # # # . #
# T . F # . . . R B #
# # # . # # # . # . #
# M . . . P . . # K #
# . # # # # # . # . #
# W . . . . # E # D #
# # # # # # # # # # #
```

40 open squares, 30 before the seal door.

| Mark | What happens |
|---|---|
| `U` | Way out up to the deep vaults. |
| `S` | Where the stairs from floor 2 arrive, facing east. |
| `V` | **The dipping vat** (once). A rack of wicks hangs over a vat of cold tallow; Wren turns the crank and the rack dips, again and again, until a candle hangs on every wick. One comes out whole: a spare candle. |
| `T` | **The tally ledger** (read each time the party steps there). The chandlers' book, open on a lectern: "Tallow for the lane, bayberry for the feast, beeswax for the altar.", a seal beside each wax: white, green, gold. The clue to the seal door, kept in the journal under Clues once read. |
| `F` | **The rendering furnace** (`great-furnace.svg`, standing in its square). Cold. With Corin in the party and a flask of oil, he lights it (`Furnace = Lit`): the halls warm up and the hoist's boiler hisses. Without Corin, Garran notes it needs lamp oil. Each of those lines is said once: crossing the cold furnace again says nothing until Corin has oil. |
| `M` | **The drying racks** (fight, once): a wax moth and two ember bats burst from the racks. |
| `P` | **The moulds** (curious, once). A hundred pewter moulds; in one, a candle shaped like a little old woman with Hesper's nose. Corin: "That's her grandmother. She made one every year. For luck. Sorry, I'll put it back." 15 pennies under the bench. |
| `W` | **The oil cellar** (once, and whenever Corin's flasks are not full). Barrels of lamp oil: Corin's flasks are filled again (`Oil = 3`). |
| `E` | **The echo well** (when observed). To learn how deep it goes, Wren drops a chip of tile, which rings for a long time; then, far below, something hums, like bees: something lives down there. |
| `R` | **The seal door** (locked until `Seals is Open`). Three wax seals in a row, gold, white and green, pressed as choices in the ledger's order. After three wrong tries, Bryn offers to press them. |
| `B` | **The beetle larder** (fight, once): two tallow beetles over a heap of wax scraps. Loot: 12 pennies. |
| `X` | **The hoist** (way out to the lane, locked until `Furnace is Lit`). A cage on chains that once lifted wax to the chandlery's cellar. |
| `K` | **The shrine candle** (choice, once). A stub that has burned for a hundred years before the chandlers' mark. Take it (a spare candle) or leave it burning (a line at the ending: Hesper goes down to see it). Taken, its niche is gone from the view (`show Candle niche only if Shrine is not Take`). |
| `D` | Way out down to the hive. |

Wandering foes: `random 1 10`, after the 3 safe steps.

## Floor 4: The wax hive (La ruche de cire)

**Setting.** A natural cavern under the halls, rebuilt by the moths from a month of stolen wax: every wall a comb of
honey-gold cells, doorways hung with curtains of grey silk, the air warm and still. At its heart, the Moth Mother.

**Palette.** Walls of amber comb (`#c8922c`) with brown wax between the cells (`#4a2c10`), a floor of trodden silk
(`#6a6258`), a ceiling of dark comb (`#24160a`), doors of hanging silk (`#cfc8bc`).

**Mood.** Wonder before worry: the hive is lovely, and every square of it is Hesper's wax.

```
# # # # # # # # # # #
# G . . . # # U S . #
# . # # . # # # # . #
# W . L . . E . . . #
# # # . # # # . # N #
# C . . . B # . # # #
# . # # # # # # # # #
# . . . R . Q # # # #
# # # # # # # # # # #
```

35 open squares, 32 before the comb door; the Moth Mother's chamber is the floor's dead end.

| Mark | What happens |
|---|---|
| `U` | Way out up to the halls. |
| `S` | Where the stairs arrive, facing west. |
| `N` | **The nursery** (choice, until made). Moth eggs on the comb, each the size of a plum, warm. Burn them with a flask of Corin's oil, or leave them; the ending says which. Without oil, Corin (or Garran) says so and the party may come back later. Burnt, the eggs are gone from the view (`show Moth eggs only if Nursery is not Burn`). |
| `E` | **The hum**, on the passage west, heard each time the party passes. The comb itself hums a tune: the same five notes, over and over. The clue to the comb door, kept in the journal under Clues. |
| `G` | **The grub nest** (fight, once): two silk grubs and a will-o'-wick. |
| `W` | **The weeping candle** (curious, once). A candle as tall as Garran, its wax running down into the comb like tears; the moths built the hive around it. Words on it in the chandlers' letters: "Light is a thing you give away." |
| `L` | **The lamp hoard** (once). The wicks and oil of every lamp in the lane, carried down by the moths: a spare candle, `Oil = 3`, and `Lamps = Found` for the ending, after which the heap is gone from the view. |
| `C` | **The sleepy cocoon** (once). A small silk bundle snoring: Pip, the inn's cat, missing a fortnight and fat on wax. Bryn carries her. `Pip = Found`, after which the bundle is gone from the view. |
| `B` | **The silk bridge** (choice, once). A crevice spanned by ropes of silk. Cross carefully (Garran tests each rope: nothing happens) or hurry (a tallow beetle drops from the rope: fight). |
| `R` | **The comb door** (locked until `Hum is Open`): a wall of comb that opens when its tune is tapped back, five choices of "dum" or "dee" (French « dom » or « di »). After three wrong tries, Garran offers to hum it. |
| `Q` | **The Moth Mother** (fight, once, shown on the map): the Mother and two silk grubs. Won: the walk ends. |

Wandering foes: `random 1 9`, after the 3 safe steps.

## The foes

Nine kinds. Damage is before armour (`ward`); the fourth figure in HP is what
a fourth member adds, as the story's `Kind stats` scene does.

| Foe | French | Floors | HP | Speed | Damage | Threat | Big move | XP / pennies |
|---|---|---|---|---|---|---|---|---|
| Wax rat | le rat de cire | 1, 2 | 12 (+3) | 4 | 2–4 | Comes in pairs; cheap to beat, wears the party down. | **Frenzy**: its first turn below half HP, it bites twice. | 4 / 2–4 |
| Wax moth | la teigne de cire | 1, 2, 3 | 18 (+4) | 8 | 2–4 | Quick; its dust poisons. | **Choking dust** (1 in 2): 1 damage and poisoned. | 9 / 4–7 |
| Soot sprite | le lutin de suie | 2, 3 | 10 (+2) | 9 | 1–3 | Goes for the light, not the party. | **Snuff** (1 in 3): pinches the candle's wick, `Candle -{Candle} * 0.1`, no damage. Dazzled by Wren's flare, it flees its turn as other foes do. | 5 / 2–3 |
| Wax Warden | le Gardien de cire | 2 (guardian) | 60 (+12) | 2 | 6–9 | Slow and heavy; every blow hurts. | **Relight**: the first time it falls below half HP, its wicks flare and it heals 15, unless it is burning (Corin's oil keeps the wax from setting). | 30 / 20 |
| Ember bat | la chauve-souris de braise | 3 | 9 (+2) | 10 | 2–3 | Comes in threes and always acts first; fireproof: oil and burning do it no harm. | **Swoop** (1 in 3): strikes two members, 2–3 each. | 3 / 2–3 |
| Tallow beetle | le scarabée de suif | 3, 4 | 26 (+5) | 3 | 3–5 | Its shell takes 2 off every blow. | **Shell up** (1 in 3): shut tight, blows deal half until its next turn. Burning ignores the shell. | 10 / 5–8 |
| Silk grub | la larve à soie | 4 | 16 (+3) | 5 | 1–3 | Harmless alone; ties the party up. | **Bind** (1 in 3): wraps a member in silk; they lose their next turn. Garran's Bind cuts them free at once. | 6 / 2–4 |
| Will-o'-wick | le feu follet | 4 | 14 (+3) | 7 | 3–5 | One blow in three passes through it, unless it is dazzled. | **Kindle** (1 in 3): sets a member alight, 2 damage at the end of each round for 2 rounds (the `flames` overlay on the member's card). | 8 / 4–6 |
| Moth Mother | la Mère-Teigne | 4 (end) | 160 (+30) | 6 | 8–11 | Wings like sails. | **Dust storm** every third turn: 3 damage to everyone standing, and all poisoned. | ending |

The soot sprite, the ember bat and the will-o'-wick each bend one of the party's own tools: the sprite the candle
(and Wren's flare), the bat Corin's oil, the wick Wren's flare again (a dazzled wick can be hit). The beetle rewards
oil, the grub Garran's bind. No new party move is needed.

### Pictures

Each foe has an idle picture that loops (`ember-bat.svg`) and an `attack` pose (`ember-bat-attack.svg`), drawn on the
same 640 by 810 stage and cut to the same box. The idle loop starts at its widest and stays inside the still
picture's drawn box at every frame: the engine measures that box once, from the first frame, and hugs it with the
card frame.

| Foe | Idle loop | Attack |
|---|---|---|
| Soot sprite `sprite` | A puff of soot with ember eyes and stubby arms, its wisps flickering, bobbing down towards its shadow. | Lunging, arms out, a pinch of smoke. |
| Wax Warden `warden` | A tall figure of stacked candles, a pillar for a body and three lit wicks for a head; the flames flicker, the body settles. | Arm of candles brought down, wax flying. |
| Ember bat `bat` | A soot-black bat, wings glowing ember-red inside, beating; dips towards its shadow. | Swooping, claws first. |
| Tallow beetle `beetle` | A glossy dome of creamy tallow on six legs, its legs ticking and feelers waving inward. | Reared up, mandibles wide. |
| Silk grub `grub` | A plump, pale, segmented grub, its segments squashing in a ripple. | Reared, spitting strands of silk. |
| Will-o'-wick `wick` | A blue-green flame with a black wick for a spine and a sly little face, flickering. | Flaring wide, sparks flying. |

### Fights per floor

One to three foes, never more HP in a fight than the party can take down in about three rounds at the level they
are likely to have there (floor 1 level 1–2, floor 2 level 2–3, floor 3 level 3–4, floor 4 level 4–6).

| Floor | Wandering (each equally likely) | Set fights |
|---|---|---|
| 1 | rat · rat, rat · moth | `M` moth · cocoon moth |
| 2 | rat, rat · moth, rat · sprite, rat · sprite, sprite | `Q` Wax Warden and a soot sprite |
| 3 | bat, bat, bat · beetle · beetle, sprite · moth, bat | `M` moth, bat, bat · `B` beetle, beetle |
| 4 | grub, grub · wick · wick, grub · beetle, wick · moth, moth, grub | `G` grub, grub, wick · `B` beetle (if hurried) · `Q` Moth Mother, grub, grub |

**Levels.** With four floors the party reaches the level cap of 5 on floor 3. Raise it to 6 (`Level >= 6`), with
`Next XP` growing so that the levels follow the floors (see below), and floor 4's fights still pay. At level 6 the party
has Might 5 and max HP Wren 33, Bryn 55, Garran 48, Corin 35.

**The Mother.** At level 5–6 with the smithy's better gear the party deals about 50 a round: 160 (+30) and two
grubs that bind make five or six rounds, with a storm every third turn, enough to need a salve jar or two.

## Light: candles and spares

A candle lights `seeing {Candle} squares`: its whole part in squares, and the square after them dimmed by the fraction
left. In a first-person view the near squares fill most of the screen, so the candle burns to keep them longest: each
step takes 0.015 of what is left (`add Candle -{Candle} * 0.015`), fast while the candle is tall, slowly as a stub. A
fresh candle, 4.00, walked without a flare:

| Steps | Whole squares lit | The square after them |
| --- | --- | --- |
| 0 | 4 | none |
| 1–18 | 3 | the fourth, fading |
| 19–46 | 2 | the third, fading |
| 47–90 | 1 | the second, fading |
| 91–109 | 0 | the first, fading, the dark closing in |
| 110 | out | dark |

- **Black past the light.** The floor, the ceiling and the walls along the lane fade smoothly to black, and nothing shows
  behind them; a wall facing the party stays lit, and the floor up to it. The map marks what
  is made out: the fading square from three tenths of its light on, and in the dark the walls and doors within reach.
- **The stub warns, then goes out.** At 1 the candle is a stub, and `Each step` says so once (light a spare at camp, or
  head back up without one). At 0.80 it gutters out: `Each step` sets `Candle` to 0 and says so, and the dark comes,
  19 steps after the warning. `Candle warned` remembers what was said, back to 0 with each fresh candle.
- **What else burns light takes a share too**, so it costs about as many steps tall or short: Wren's flare an eighth
  of what is left (`-{Candle} * 0.12`, about 8 steps), the soot sprite's snuff and the careful crossing of the silk
  bridge a tenth (`-{Candle} * 0.1`, about 7 steps).
- **`Spare candles`**, shown beside the candle gauge. Hesper puts one in the satchel when it is empty (`Spare candles
  < 1`), and sells more at 4 pennies each, buying up to 3; candles found on the floors bring the satchel to 6 at most,
  the gauge's maximum.
- **Found below**: one at the dipping vat and one at the shrine if taken (floor 3), one in the lamp hoard (floor 4).
- **At camp**: "Light a spare candle ({Spare candles} left)" sets `Candle` back to 4.00, offered while spares are
  left.

A whole floor with its way back takes 45 steps on floors 1 and 2, about 60 on floors 3 and 4: a candle sees a floor
through with two squares lit for most of it, and the next floor with one. A party that leaves the lane with a fresh
candle and Hesper's spare, and finds the floors' candles, holds 5: a straight run lights one or two spares, a party
that wanders twice as far about three, and the shrine's candle is the one a careful party can leave burning. The ways
back up (floor 2's shaft, floor 3's hoist) keep a party that runs short from being stranded: the lane is never more
than one floor away, and Hesper fills an empty satchel again.

## Music

`halls` (floor 3) and `hive` (floor 4), scored in `scripts/samples/candlewick_music.py` beside the other floors'
loops, in the same 16-bit spirit:

- `halls`: G major with a bright mixolydian F, 112 beats a minute, a bouncing bass and a busy arpeggio, like a
  workshop's machines starting up one after another.
- `hive`: A minor in three, 84 beats a minute, a slow waltz bass under a shimmering arpeggio and a lead that hums;
  the bridge turns to the major before the hive's minor brings it round.

## What the story changed from this plan

Found while writing the story and playing it through (the core test's seeded runs and a scripted run of every floor):

- **Floor 2's way down is `Q` itself.** The Warden's mark plays its fight, and once it is beaten the same mark ends the
  walk with `[stop walking: Down]`. Coming back up from the halls, the party starts on `Q` facing north.
- **The hoist is a mark, `X`**, ending the walk with `[stop walking: Lane]` once the furnace is lit. On the lane, the
  undercroft door then offers the steps or the hoist, so no new shopfront is needed.
- **The hive's arrival faces east**, along the passage: west faces the stairs up.
- **The silk bridge leads somewhere:** a ledge with 10 pennies and a jar of salve. Crossing carefully burns a tenth of the
  candle; hurrying drops a tallow beetle into a fight. Light or blood, the player's pick.
- **Doors a child or a non-native player can open:** the seal door and the comb door are pressed as choices, not typed:
  white, green, gold for the ledger's waxes, and the hum `dum dee dee dum dee`. The floor 1 riddle stays a typed word
  (`candle`, French `bougie`); after two wrong answers Wren looks at the candle in his lantern. After three wrong tries
  at any door, a member offers to work it out.
- **Wren's flare dazzles every common foe**, each losing its next turn, since foes come in groups now. The bosses, the
  Wax Warden and the Moth Mother, stand up to it: the Warden has three flames of its own, and the Mother drinks the light
  in. The Moth Mother acts once a round, her two grubs beside her; her dust storm takes 3.
- **The Warden leaves no spare candle.** With it, a straight run finished with five spares unlit; without it, the
  found candles are the vat's, the shrine's (if taken) and the hoard's.
- **Foes in a fight:** up to three cards. Each card's stats carry what its kind does (`Armour`, `Ghost`,
  `Fireproof`, `Wicks`) and what it goes through (`Burning`, `Dazzled`, `Spent`, `Shell`); the story keeps each place
  in the row in `First foe`, `Second foe`, `Third foe` with its kind, and each member's target as the place it names.
  The kind of the foe beaten last, `Last kind`, picks the line that ends the fight; a boss beaten while other foes stand has its own line as it falls.
- **A member bound in silk** loses one move: the one picked this round when its turn is still to come, else the next
  (it skips picking it). The grub's line says which. Garran's bind cuts the silk, and also puts out the burning a
  will-o'-wick sets on its target, but Garran acts last: the line names him only when he is about to bind that member
  this round, after the member's move is played. A member's move is marked `Done` once played (`Wren action = Done`),
  which is how the line knows.
- **Moves are asked in the party's order.** Each round starts by reading the order the player set
  (`[sort: Marching = members of the party]`): `Picker` is a place in `Marching`. Who acts first still goes by speed.
  `Confirm moves` lists the moves in that order too: it writes each member's line once per place, shown only at the
  place the member holds in `Marching`.
- **Moves are taken back before the round starts.** From the second member on, `Back to Wren` (Escape) goes back to
  the member before; once every move is picked, `Confirm moves` lists them (`Plan`) under `Start the round`, first so
  that Enter plays it. Each move reads as an edit (`Change Wren: strikes Moth`, « Changer Wren : frappe la teigne »)
  that reopens that member's pick alone and comes straight back to the list. The last member's line and `Back to
  Garran` lead to the same pick but are kept both: the line edits that move and returns, while `[cancel]` steps back
  through the members as on every pick, so Escape keeps walking back one member at a time. With four members the five
  options sit in three columns below. The options read from the values' names: `Wren action`'s
  (`strikes`, `flares`) and `Wren aim`'s, which also holds the moves without a foe (`the candle`, `the others`, the
  member bound, `every foe`). A move is kept only once picked whole, target included, so backing out of a target leaves
  the move picked before; the target is named (`Name aim`) as it is kept, so the French list gives its article.
- **Garran's bind tells what it heals**: the HP it gives back, never past the member's maximum, or that there was no
  wound left, or that the member is down.
- **Levels: `Next XP` is 15 times the level** (15, 30, 45, 60, 75: 225 experience from level 1 to 6). A fight gives
  one level at a time, the Warden's included. Once at level 6 the line of wax pennies after a fight no longer counts
  experience.
- **Bosses end on a victory of their own.** The Warden: Garran and Bryn's words over it. The Moth Mother: no wax pennies
  counted, the hive falling quiet and a word from every member before the walk ends.
- **The fights' lines change.** The line closing a fight (by the kind beaten last), the wax pennies found after it and
  each wandering foe's arrival have two or three turns of phrase, taken in turn as fights are won (`Told`, 1 to 3), so
  no fight reads like the one before.
- **French foe names take their article** in the fights' lines (« la teigne A », « le rat »), from the French words of
  `Acting` (capitalised, starting its lines) and `Aim`; a foe picked on its card is turned back into `Aim`'s own value
  (`Name aim`) so that it reads so too. No line makes a participle agree with a member or a foe it cannot know.
- **Walking the floors again.** The doors pressed as choices keep the party at the door after a wrong press, the
  presses offered again at once, and tell their intro in full only the first time; the riddle door asks in short after a
  wrong answer. The cold furnace speaks once per state, and the nursery waits for oil (`Nursery = Later`) instead of
  deciding for the party. Camp's Look around has a line of its own on each floor.
- **Everything can be looked at again.** Every square that plays a scene, doors and ways out aside, plays it `also when
  observed`. Refused, an offer is made again (the shrine's candle, the eggs, Corin's cocoon); done, the scene has a line
  for what is left. `Camp is Look` tells such a scene it is being looked at, where a step would leave the floor (the
  Warden's stairs, the hoist). A party that falls in a fight begun from camp leaves the camp's loop.
- **The level, the money and the equipment are lasting.** A new game starts the story over with them; salve, candles,
  Corin and what was done on each floor start fresh. They are `lasting` values, not memories: going back or loading a
  save brings them back as they were. The opening hands out the starting gear only where nothing better is worn (its
  `edge` or `ward` still 0), as Corin's does when he joins again.
- **The candle warns before it fails.** Every step plays `Each step`, which says once when the candle burns down to 1
  (a stub: light a spare at camp, or head back up without one) and once when it goes out, then plays the floor's
  wandering foes. `Candle warned` remembers what was said, back to 0 with each fresh candle.
- **Clues in the journal.** `Clues`, shown in the journal, holds the ledger's seal order and the comb's tune once the
  party has read or heard them.
- **A heavy purse.** Arriving on the halls or the hive with 30 pennies or more, Garran points the party back to Maud's,
  by the hoist once the furnace is lit, by the vaults' shaft before.
- **A member bound in silk** skips picking a move and loses the turn; Garran's bind cuts it, and also puts out the
  burning a will-o'-wick sets on its target.

Seeded runs of a party that frees Corin, camps for salve and candles, takes the straight way through every floor (about
125 steps) and clears the Moth Mother's grubs before her (the core tests' autoplay): over 30 seeds, level 2–3 on the
deep vaults, 3–5 in the halls (mostly 3–4) and 4–6 in the hive, mostly 5 when it meets the Moth Mother; a party that
wanders reaches 6 there. Buying no gear and never going back to the inn, 2 runs in 30 fall to the Moth Mother. One or
two spare candles lit, two or three left; a party that wanders twice as far lights about three.
