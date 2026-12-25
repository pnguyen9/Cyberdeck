# First-person dungeon crawling: a design proposal

The proposal the crawler was built from, written for the maintainer before any code and kept for its reasoning: the README
and the guide say what exists, which differs from it in places. It answers the hard parts of tempPlan's "First-person dungeon crawling"
section one by one: two or three options each, with how an author would write them, and a recommendation. The
questions to settle are gathered at the end, each with a proposed default.

Read "today", "yet" and "unreleased" below as of its writing, before Datajack 3.13. The tempPlan it cites was the plan of
that time, since deleted.

## The game in one paragraph

A party walks a dungeon square by square. Each step or turn shows a still view of what lies ahead; a short slide
or turn joins one view to the next. Squares hold what the author put there: a line of text, a picture standing in
the room, a scene to play (an event, a riddle, a fight), a door, a way out. Between dungeons, a town is a street of
buildings the player turns past. Fights are scenes, turn by turn, the quickest fighter first. The engine does the
geometry (where the party stands, what it sees, what it has already seen); the story does the rest with what it
already has: scenes, decisions, counters, lists, conditions.

The worked example throughout is an original one: **the Candlewick Undercroft**, the cellars under a chandler's
shop, where an apprentice goes down with one candle to find out why the shop's wax keeps vanishing.

---

## 1. How a dungeon is written

The layout belongs to the whole story, as a list does: a **dungeon** is declared once (in a chapter or the
Definitions tab), and a new directive, `[walk]`, is where the story sends the party into it. While the party walks,
the story waits at the walk as it waits at a choice; when the party leaves by a way out, the story goes on after
the `[walk]`, and the decision named like the dungeon holds which way out was taken. That makes a walk read like a
choice the player makes with their feet:

```text
[walk: Undercroft from S facing north]
[if: Undercroft is Trapdoor]
You push the trapdoor up into the shop, blinking.
[else if: Undercroft is Drain]
[play: Washed out]
[end]
```

`from` names a marked square and `facing` one of north, east, south, west. Without them (`[walk: Undercroft]`), the
party comes back where it left the dungeon last, the way it was facing: a trip to town and back resumes the crawl.

What differs between the options is how the squares themselves are written.

### Option A: a drawn map, one character per square (recommended)

The dungeon is drawn as it looks from above, one character per square, between `[dungeon]` and `[end]`. Rock is
`#`, floor is `.`, a door is `+`; a capital letter marks a square that holds something, and lines after the map
say what, one sentence each. Spaces between the characters are allowed, so the drawing keeps its proportions in
any font.

```text
[dungeon: Undercroft]
# # # # # # # # #
# S . . # . . . #
# . # . + . R . #
# . # . # . . . #
# C . . # # L # #
# # # . . . . D #
# # # # # T # # #
[end]
[at R: play Rats in the wax, once]
[at C: play Old crate, once]
[at L: door, locked until Brass key is Found]
[at D: way out = Drain]
[at T: way out = Trapdoor]
```

How it reads: `[at R: play Rats in the wax, once]` is "at R, play the scene *Rats in the wax*, once". A letter
may mark several squares (every barrel `B`); `once` makes a mark play the first time only; a mark may hold a
condition as an option does (`[at C: play Old crate, only if Crate is not Opened]`). A 3 × 3 room is nine dots
together; a corridor is a line of dots; walls and doors sit in squares of their own, between the floor squares
they separate.

- For: it is the picture of the dungeon, readable at a glance, and it says everything about walls without a single
  word; easy to fix by eye; easy to export back as text. It also makes the views easy to compose (part 2), since
  every square is either solid or open.
- Against: walls take a whole square, so two corridors side by side need rock between them; and a door is a square
  the party stands in, not a line between two squares.

### Option B: a drawn map with walls between squares

Each square is drawn with the wall lines around it, as on graph paper: `|` and `-` are walls, a gap is a way
through, `=` or `:` a door in the line.

```text
[dungeon: Undercroft, walls between squares]
+---+---+---+---+
| S         |   |
+   +---+ = +   +
|       | R     |
+---+---+---+---+
```

- For: thin walls and doors between two squares, as the brief describes them; denser dungeons.
- Against: much harder to type and to read in the text box of an editor; easy to break with one space too many;
  composing views needs walls on edges, twice the cases of option A.

### Option C: named squares with exits, written as sentences

Each square is a sentence naming its neighbours.

```text
[square: Shop stairs] north to Long cellar; east is a wall
[square: Long cellar] south to Shop stairs; east through a door to Wax store
[square: Wax store] plays Rats in the wax, once
```

- For: the most prose-like; perfect for a handful of places (a town, a small house).
- Against: a 10 × 10 dungeon is a hundred sentences, and nothing shows its shape; rooms wider than a square are
  sets of squares naming each other in four directions; mistakes (a way north with no way back south) are easy.

### Recommendation

**Option A.** It reads as a picture, the sentences under it read as prose, and the marks reuse what the story
already knows (scenes, conditions, decisions). Thin walls (option B) can come later as an extra symbol if a sample
needs them. A painter in Cyberdeck's storyboard (click squares to draw rock, floor, door and marks) can come later
too, writing the same text, so the text stays the one form a dungeon is stored and exported in.

What the import reports, as it reports a loop without a way out: a dungeon with no way out; a way out, a mark or a
`from` square nobody can reach; a letter with no `[at]` sentence or a sentence for a letter not on the map; a door
that is not between two floor squares; a map with rows of different lengths.

Squares are named by column and row, counted from 1 at the top left: `4,2` is the fourth column of the second row.
Authors write them only where a letter would not do (a view for one square, part 2; placing the party, part 3).

**Further sentences** under a dungeon, all optional, each a later phase:

- `[at B: show barrel]`: a picture standing in the square (part 2), seen from afar, shrinking with distance.
- `[at R: "Something has been gnawing the candles."]`: a line shown when the party steps on the square.
- `[step sound: footstep]`, `[bump sound: thud]`, `[door sound: creak]`: the dungeon's sounds (part 3).
- `[stop walking: Fled]`, in a scene a mark plays: the walk ends there, the dungeon's decision holding `Fled`
  (a fight lost, a trap that drops the party out).
- `[place party: Undercroft 6,2 facing west]`, in a scene: a pit, a teleporting mirror.

---

## 2. What the player sees from each square and facing

The view shows the party's own square and the squares ahead: up to three squares deep, and to the sides as far as
a room is wide. Whatever the option, the view is a stack of pictures on the stage, where the background goes;
characters (an enemy, someone met) still enter in front of it as they do today, and the text box, gauges and menu
stay where they are.

### Option A: drawn by the author, one picture per square and facing

Each open square makes four background entries, one per facing, named by the dungeon, the square and the facing:
`undercroft 4,2 north`. The author gives each a file in Cast & files, as for any background. One picture may serve
several squares when the view is the same:

```text
[view: Undercroft 2,2 to 2,4 facing south = long-corridor]
```

- For: any style at all, painted scenes, photographs; the engine does nothing but pick a picture; the smallest
  thing to build.
- Against: the count. A 10 × 10 dungeon with about 50 open squares needs **200 views**; even with sharing, 40 to
  60 distinct pictures and many `[view]` lines. Changing the map means redrawing the views around the change.

### Option B: composed from wall pieces, by distance and side

The author draws a **wall set**: a few pictures, each a piece of wall drawn at its place on a full-stage
transparent picture (the front wall two squares ahead, the left wall of the party's own square, a door one square
ahead…), plus one backdrop with the floor and ceiling. The engine stacks the pieces the layout calls for, the
farthest first, so every square and facing of any dungeon is drawn from the same set. The set is a character whose
expressions are the pieces, as a grid's tile is today:

```text
[dungeon: Undercroft with walls of brick, seeing 3 squares]
```

The pieces, named by what they are and how far: `front 1`, `front 2`, `front 3` (the wall straight ahead),
`left 0` to `left 2` (the side walls), `front left 1` to `front left 3` (the wall ahead in the next lane), and for
rooms, `front far left 2` and `3` (two lanes over); the same with `door`; `backdrop`. Right-hand pieces are the
left ones mirrored unless the author draws them.

- For: about **18 pictures** for any number of dungeons in the same style (11 walls with mirroring, 6 doors, 1
  backdrop), the map changed freely without redrawing; the look is that of the classic crawlers.
- Against: all squares look alike unless something stands in them; drawing pieces that line up takes care (the
  guide would give a template picture with the outlines to paint over); the engine needs the layout of the
  pieces, which the author never sees.

### Option C: both, the composed view by default and drawn views where wanted (recommended)

Views are composed from the wall set; a `[view]` line puts a drawn picture where the author wants one (the altar,
the first look at a great hall), and `[at B: show barrel]` stands a picture in a square: drawn at full size one
square ahead, smaller two and three squares ahead (the same file scaled, or `barrel 2`, `barrel 3` if the author
draws them).

```text
[dungeon: Undercroft with walls of brick]
…
[view: Undercroft 6,3 facing east = melted-altar]
[at B: show barrel]
```

For the 10 × 10 example: 18 pieces, a handful of drawn views (say 6) and a picture per kind of object (say 4):
**about 28 pictures**, against 200 for option A.

### Fallbacks

So that a dungeon plays from its first line, with no picture at all:

- The engine draws its own **sketch set**: walls and doors in plain lines on dark, worked out from the same layout,
  tinted by the game's colours. Any piece missing from the author's set is drawn from the sketch.
- A drawn view missing its file falls back to the composed view; a missing object picture, to its name on a plate,
  as missing pictures show today.
- Players who turn pictures off, or use a screen reader, get the view as words: "A corridor ahead, a door on the
  left two squares on; a barrel in front of you." The engine knows the layout, so the sentence is built from
  messages, in each language.

### Recommendation

**Option C, built in two steps.** The first playable slice (part 5) uses drawn views only (option A's mechanics, the
smallest engine change) with the sketch as a placeholder; the wall set comes next and becomes the default. The
sight depth is 3 squares unless the author says otherwise (`seeing 2 squares` for a dark place); a counter may set
it (`seeing {Candle} squares`), so a candle burning down narrows the view: logic, not programming.

---

## 3. How a step plays

### What the player sees, hears and keeps

- **A step forward:** the view slides towards the player (a quick zoom into the centre, about a fifth of a second),
  then the next view is shown; the step sound plays. Into a wall: no step, a bump sound and a small shake (the
  stage's existing `[shake]`). Into a closed door: it opens with its sound, and the next step passes it. Into a
  locked door: a short line in the text box ("Locked."), or the scene its mark plays (a talking door asks its
  riddle: below).
- **A turn:** the view slides sideways, the old view out and the new one in, as the camera turns.
- **A step back:** the reverse zoom.
- **Less motion:** players who ask for less motion (the existing setting) see each view replace the last at once;
  the shake becomes the existing still alternative.
- **On a marked square:** walking pauses, and the mark plays: a line, a scene (with its pages, choices, fights),
  then the walk resumes on the same square and facing. A mark that sends the party elsewhere or ends the walk does
  so.
- **The text box** is hidden while walking, as the stage under a grid is, unless the dungeon has a caption, which
  works as a grid's caption does today: `> {Candle} minutes of candle left`, refreshed at each step. Squares with a
  line show it there.
- **Music** is the story's (`[music: dripping-cellar]` before the walk); the dungeon only adds step, bump and door
  sounds.
- **Counting steps:** an `[every step: …]` sentence under the dungeon adds a counter on each step
  (`[every step: add Steps]`), so a candle burns down, food runs out, or wandering monsters show up after a draw.
  Logic the author writes with what exists: a counter, a condition, a scene.

The riddle door the tempPlan keeps for the crawler fits as written today, with nothing new but the `[at]` sentence:

```text
[at L: door, locked until Door's riddle is right, play Talking door]

# Scene: Talking door
— Door: What melts to give light, and is gone by morning?
[ask code: Door's riddle = candle | a candle | wax]
```

The door stays locked while the decision is not `right`; the scene plays each time the party bumps into it.

### Stops, going back, the log and saves

A walk can be thousands of steps; the history keeps 500 stops and the log is meant to be read. Three ways to treat
steps:

- **A. Every step is a stop.** Going back undoes steps one by one; the log lists them. Simple to explain, but the
  history fills with footsteps (500 steps of walking forget everything before), the log is unreadable, and Back
  becomes a second "step back" button.
- **B. The walk is one stop that changes in place (recommended).** Steps and turns are not stops: they change the
  walk's position, as typing changes a field. Stops are what squares play (their pages and choices) and the walk
  itself as the party starts or comes back to it. Going back from the walk returns to the stop before, with the
  position, the facing and what was seen as they were then: the last event, or the moment the walk began. The log
  gets one line as the walk starts ("Into the Undercroft"), one per mark played ("At 6,3, facing east"), then the
  pages of what it played, and one as the party leaves ("Out by the Trapdoor").
- **C. No going back during a walk.** The walk is in game mode on its own: simplest, but it takes away a feature
  the rest of the engine offers everywhere; an author who wants it writes `[game mode]` around the walk already.

**Saves** keep, per dungeon walked in this playthrough: the square and facing, the squares seen, the marks already
played (for `once`) and the doors opened. Small: the squares seen fit in a short line even for a large dungeon. The
autosave is written at every stop, and during a walk after each step, so *Continue* resumes on the very square;
saving to a slot works while walking, unless game mode forbids it.

**The routes map** (the Map button's map of choices) shows a walk as a point, its ways out as the lines leaving it,
as a choice's options are: the routes stay readable, and *Play from here* restarts the walk from where it began.

### The dungeon map

The squares seen are drawn as a map from above, by the same component that draws a grid of picture buttons edge to
edge today, without picking: floor, wall, door (closed, open, locked), squares never seen left dark, the party an
arrow pointing the way it faces. The map is **centred on the party and cropped** to the squares that fit, so a
dungeon larger than the screen still fits; it scrolls as the party walks.

Options for where it shows:

- **In a corner, always** (a few squares around the party), the author choosing the corner, as for a gauge:
  `[dungeon: Undercroft with walls of brick, map top right]`.
- **On demand**, full screen: during a walk, the Map button and its key open the dungeon map first, with the routes
  map one tab away.
- **Both (recommended)**, the corner map off unless the author asks for it, the full map always reachable. Tiles
  are drawn by the engine; an author may give their own, as `with tile` does for grids (`map tiles of parchment`).
  A mark may show on the map once seen (`[at T: way out = Trapdoor, shown on the map]`).

Cyberdeck's preview adds the walk to the **State** panel: the dungeon, the square and the facing, which the author
may change to jump straight to the square they are testing.

---

## 4. What exists, what is new

| Piece | Exists today | New |
|---|---|---|
| Movement buttons (forward, step back, turn left, turn right) | Buttons along the bottom of the stage (`[choice: … below]`); focus and Enter on buttons; the bindings system | A walk stop showing four buttons (and their keys) that move the party, not options of a decision |
| Keyboard arrows | Left and right go back and on through pages; up and down step through choices; a grid takes the arrows | During a walk, the arrows move: up forward, down step back, left and right turn; held, they repeat at the step's pace, one press waiting at most. Keys rebindable in Settings, Controls |
| Touch | Taps, long press, swipes (right goes back, left moves on) | During a walk, the buttons on screen; swipes left and right turn, up steps forward, down steps back. Going back stays in the menu |
| Views | Backgrounds, transitions, animated pictures, characters by depth | The view composed from the layout (wall set, sketch set, drawn views, objects scaled by distance), slide and turn animations |
| Dungeon map | The grid of picture buttons, edge to edge (`GridMenu`); the routes map | A read-only map of squares seen, centred and cropped, with the party's arrow |
| Towns, a street turned past | A choice; a picture named by a decision's value (`[bg: {Shop}]`) | A choice shown one option at a time as a street: left and right slide to the next building, forward or Enter goes in |
| Enemies in a frame, idle loop | Characters; animated WebP, GIF or PNG looping; the author's CSS; the text box's frame pictures | A frame picture around a character, given like the text box's (`frame.png`), if the CSS is not enough |
| Attack effects | `[shake]`, `[flash: red]`, sounds, `[move]` | Effects aimed at one portrait (below) |
| Party portraits with health | Gauges in the stage's corners | A row of party portraits along the top or bottom, each with its gauges |
| Shake or flash on a portrait | Shake and flash of the whole stage | `[shake: Bryn]`, `[flash: red on Bryn]` aimed at one portrait |
| Fights turn by turn, order by speed | Scenes, loops, counters, lists, draws, conditions; the Battle sample already plays the quicker creature first | Sorting a list by numbers, so the order is one line (below); no fight engine |
| Riddles typed | `[ask code]` | Nothing: a mark plays the scene that asks |

**Towns**, written as a choice with one more word, and the building pictures named by the values:

```text
[choice: Visit as a street of shopfront]
> The chandler's = Chandler
> The well = Well
> Back to the cellar = Cellar
```

Each building is the `shopfront` picture named like its value (`shopfront Chandler`), as a grid's tiles are named
today; the option's text is the sign read under it.

**Turn order**, one new directive that sorts. Fighters are places of lists, the same place in each list being the
same fighter (`Names 2` is Bryn, `Speed 2` her speed); the sort writes their places, quickest first:

```text
[list: Names = Bryn | Ash | Gloop]
[list: Speed = 7 | 4 | 5]
[sort: Turns = places of Speed, highest first]
```

`Turns` now holds `1 | 3 | 2`; a `[loop]` takes the first place out (`[take: Who = first of Turns]`, as today)
and plays that fighter's turn. Options weighed: a fight engine with stats built in (against the "logic, never
programming" line and the engine's text-first nature: rejected); fighters as counters named `Bryn speed` sorted by
a name pattern (a new naming rule to learn: rejected); the sort over lists (recommended: one small directive, every
fight stays the author's).

**What changes the game format.** A new kind of stop (the walk), the dungeon among the project's definitions, new
commands (aimed shake and flash, sort), a new choice presentation (the street) and new fields in saves. An older
Datajack must refuse such a game and say it is newer: each is added to the format rule of the version that ships
it. As decided on 2026-12-19, the crawler joins 3.13, still unreleased, so the existing 3.13 rule (edge-to-edge
grids, codes) gains these and the README says "Needs Datajack 3.13" for each. Saves keep their format number: the
new fields are optional, and only a 3.13 game writes them.

---

## 5. A phased plan

Each task is sized for one agent and follows CLAUDE.md's order: presenter and test, then the view, then the words in
English and French, the README row and Vocabulary entry, the guide, a sample or check, a CHANGELOG line. Each is
committed and checked before the next starts. **Gate** marks a task that needs the maintainer's answers first.

**Phase 0, decisions (gate).** The maintainer answers the questions below; the answers go into tempPlan with the
syntax fixed, so every later task starts from settled words.

**Phase 1, the two smaller features**, useful on their own, and needed by the walk:

1. **Buttons that stay** (gate: the wording). A choice option, `[choice: Action below, buttons stay]`: its buttons
   stay on screen, unpressable, while only staging plays until the same choice comes back; a page with text or
   another choice replaces them. Presenter and test, view, docs, a change to the Battle sample to show it.
2. **Remember the selected button.** A player setting in Settings, Controls, off by default: when a choice's buttons
   appear again, the one at the same place is selected, so Enter repeats the last action. Presenter and test, view,
   docs.

**Phase 2, the smallest playable slice: a 5 × 5 dungeon, drawn views, no fights.**

3. **The dungeon in core** (gate: part 1). Reading `[dungeon]` … `[end]` and the `[at]` sentences (play, once,
   condition, door, locked until, way out), storing it among the definitions, writing it back as text, the
   import's reports. Tests in core. No player yet.
4. **The walk in core.** The `[walk]` stop: moving, turning, bumping, doors, marks played and returned from, ways
   out setting the decision, going back as in part 3 option B, the save fields, the routes map's point, the 3.13
   format rule. Tests over a story held in memory.
5. **The walk on the stage.** The walk presenter (position, the four commands, keys, touch, holding a key),
   drawn views by square and facing with the sketch as placeholder, the slide and turn and their less-motion
   alternative, step and bump sounds, the buttons kept on screen (task 1). A small sample dungeon (5 × 5, a door,
   a line, a way out) and a browser check walking it, saving and loading on a square, going back.

At this point a dungeon is playable end to end, with pictures or without.

**Phase 3, the crawler proper:**

6. **The dungeon map.** The full-screen map from the Map button during a walk and the optional corner map; squares
   seen, doors, the arrow; centred and cropped. Preview's State panel shows and sets the position.
7. **Composed views** (gate: the list of pieces and how they are named). Wall sets, the sketch set as fallback,
   mirroring, sight depth (from a counter too), drawn views over them, objects standing in squares scaled by
   distance, the view described in words for screen readers. The guide's template picture for drawing pieces.
8. **Dungeon sentences beyond the slice.** Lines on squares, `[every step]`, `[stop walking]`, `[place party]`,
   `shown on the map`, the dungeon's sounds.
9. **Cyberdeck.** The dungeon as a card in the storyboard drawn as a small map; the Graph's box for a walk with its
   ways out; Cast & files listing drawn views and wall-set pieces; the Index listing dungeons and marks. (A painter
   for the map is a later idea, not in this plan.)

**Phase 4, towns and fights:**

10. **The street** (gate: the wording). A choice shown as a street, turning past buildings.
11. **Fight pieces** (gate: which of these, part 4). The sort directive; the party row of portraits with gauges;
    shake and flash aimed at a portrait; a frame picture around an enemy.

**Phase 5, the sample and closing:**

12. **An original crawler sample**, its pictures and sounds made by code as Knee-Deep's are: the Candlewick
    Undercroft, two floors and a street above, a riddle door, a few fights in the turn order, a candle that burns
    down with the steps and narrows the sight. Its browser check.
13. **Docs and the version.** README rows and Vocabulary (dungeon, walk, square, facing, mark, way out, wall set,
    view, dungeon map, street), the guide's crawler page and pictures, CHANGELOG, then CLAUDE.md's "Finishing a
    version" for 3.13 (reviews since v3.12.0, French reread, `npm run release`), and only then the Knee-Deep
    playtest.

Tasks 1 and 2 can run in parallel (independent); every later task builds on the one before.

---

## Questions for the maintainer

Each with the proposed default.

1. **How is a dungeon written?** Default: a drawn map, one character per square (`#` rock, `.` floor, `+` door,
   capital letters for marks), with `[at X: …]` sentences under it (part 1, option A). Thin walls between squares
   left for later.
2. **How does the story enter and leave a dungeon?** Default: `[walk: Undercroft from S facing north]`; the walk
   waits like a choice; the decision named like the dungeon holds the way out taken; `[walk: Undercroft]` alone
   resumes where the party left.
3. **What draws the views?** Default: composed from a wall set, drawn views and objects on top where wanted, the
   engine's sketch set for anything missing (part 2, option C), with the first slice on drawn views only.
4. **How far does the party see?** Default: 3 squares, set per dungeon, a counter allowed.
5. **Is every step a stop?** Default: no; the walk is one stop that changes in place, going back returns to the last
   event or the walk's start, the log has a line per entry, mark and way out (part 3, option B).
6. **Where does the dungeon map show?** Default: full screen from the Map button during a walk, routes map one tab
   away; a corner map only when the author asks for it; tiles drawn by the engine.
7. **Which keys and gestures move?** Default: arrows (up forward, down step back, left and right turn) during a walk
   only, rebindable; swipes turn and step; no sidestep for now.
8. **Wording of "buttons that stay"?** Default: `, buttons stay` at the end of a choice line.
9. **"Remember the selected button": per choice or one for all?** Default: per decision (the same choice coming
   back), off by default, in Settings, Controls.
10. **How are towns written?** Default: `[choice: Visit as a street of shopfront]`, buildings named by the values.
11. **What does the engine add for fights?** Default: only the pieces (the sort directive, a party row of portraits
    with gauges, shake and flash aimed at a portrait, a frame picture); no fight engine, fights stay scenes.
12. **Does the crawler ship in 3.13?** Default: yes, as decided on 2026-12-19: its format needs join the 3.13 rule,
    and the CHANGELOG section stays unreleased until the whole version is done.
13. **What is the sample?** Default: the Candlewick Undercroft (above), assets made by code, in English and French.
