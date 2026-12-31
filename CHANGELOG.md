# Changelog

## 3.22.0 — 2026-12-31

### Datajack
- **The view stays still in a dungeon and along a street**: the picture and the menu keep one place and one size through steps,
  pages of text and choices, where they shrank and grew each time words came or went, the more so at a larger interface or
  text size. The boxes under the view all have the height of a full page, which leaves the view a little less room while walking.
- **The message box along a street and during a walk holds its words at a larger interface or text size**, where they ran out
  under it. A building's sign wider than the view goes on several lines.
- **A long message in a dungeon is read page by page**, like the rest of the story: what a square says, what looking around
  finds, and the sentence under a grid. A walk's movement buttons come back with the last page, and the log tells the whole
  message. A game made with an earlier Cyberdeck shows such a message whole
  until its story is imported and exported again.

### Cyberdeck
- **The same messages are cut into pages when a story is imported**: `[at H: "…"]`, `when observed`, `[every step: "…"]`,
  `[observe: otherwise "…"]` and the `> …` line under a grid can be as long as any sentence. Import a story again to cut its own.

## 3.21.0 — 2026-12-29

### Datajack
- **A language picked for a game gives it settings of its own**, in the game, in its card's Settings or with *Play in* on its card: they
  still said *the profile's*, though the language was the game's alone. Back on the profile's settings, the game's next new
  game plays in the profile's language; its own settings chosen again bring the language picked back.
- **A locked door that plays a scene plays it at once**, as Candlewick's riddle door asking its question, without the shake of a
  bump into a wall first, which 3.20.0 brought.
- **Hiding the text does nothing during a walk or along a street**, fights and scenes there included: the framed view is never covered
  by the text, and hiding took the party, the foes and the map away with it.
- **A dungeon fits a phone at a larger interface size**: at 125 % and 150 %, the gauges, the map and the party's cards draw
  smaller to stand whole beside the view, clear of the menu and the movement buttons, where they ran under them. Their text
  makes up for it, and the menu draws its buttons closer together to stay on one row. At a choice drawn below, such as a
  fight's moves, the menu stands just above the options, which leaves the view more room.
- **A click or a tap on a card or a gauge shows it large**, its name and its labels whole: the party's cards, the foes' and the
  bars in the stage's corners, in every game. Its border lights up under the pointer, as the corner map's does; a click
  anywhere, Escape or going back closes it. At a choice picked on cards, the cards offered are still picked by a click.
- **A long gauge label goes on several lines** in a corner of the stage, its numbers under it, where it was cut short. Beside a
  dungeon's view it takes two at most.
- A language that could not be kept says so and stays as it was; exporting a profile's progress leaves out a language set aside.

### Samples
- **The Candlewick Undercroft**: what Maud sells can be put on at her counter, where it waited for *Change gear* at camp.

## 3.20.0 — 2026-12-28

### Datajack
- **A game speaks one language throughout**: its menus, panels, maps and notices follow the language the story is played
  in, where they followed the interface's. The library keeps the interface's language, and so does a game in a language
  Datajack does not speak.
- **The language menu of a game's settings is the game's own**, the same choice as *Play in* on its card, where it changed
  the whole interface's. It applies from the next new game, which *New game* on the end screen now starts in the language picked.
- **A step is seen whole before what it reaches plays**: stepping onto a square that plays a scene, a fight or a way out, or bumping
  into a door that does, the view slides as for any other step, then the scene starts, where it cut in at once.
- **Several overlays on a character at once**: `[overlay: add Flames on Rat A]` lays one more picture over those there, and
  `[overlay: remove Flames on Rat A]` takes that one away, the others staying. `[overlay: Flames on Rat A]` still takes the place
  of them all, and `none` still clears them. Needs Datajack 3.20.
- **A street opens on the building the party comes out of**, a save resumed included, where it often went back to the first one.

### Cyberdeck
- The preview speaks the language of the story previewed, as Datajack does.
- The editor suggests `add` and `remove` in an overlay's tag.

### Samples
- **The Candlewick Undercroft**: leaving the inn or the cellars, the party stands before the inn or the undercroft door, not
  before Hesper's chandlery; carried home after a defeat, before the inn.
- **The Candlewick Undercroft**: a foe burning and dazzled shows both, its shell too, and so does a member of the party
  poisoned, burning or bound in silk at once, where only one of them showed.

## 3.19.0 — 2026-12-27

### Datajack
- **The story's map is now called Routes**, so that it can't be mistaken for a dungeon's: the button of the menu, of the
  end screen and of a game's panel in the library. **Map** is only ever the dungeon map, during a walk, with the routes a
  tab away.
- **A key each**: R opens the routes, anywhere, and M the dungeon map, during a walk only. Both can be changed in
  Settings, Controls; a player who had given R to something else keeps it there.
- **The small map in a dungeon's corner opens the whole map** when clicked or tapped, as the arrows on its corner show.

### Cyberdeck
- The preview's map is called **Routes** too, and opens with R.

## 3.18.3 — 2026-12-27

### Datajack
- **No dark patch in the middle of a room by candlelight**: with no wall right beside the party, the floor and ceiling
  straight ahead sank into an oval of black while they stayed lit on both sides. The light now falls off alike all across.
- **No bright edge beside the party's lane** where the light ends sooner than a wall beside it: the one passes smoothly
  into the other.

### Samples
- **The Candlewick Undercroft**: the backdrops of its four floors hold no dark of their own far ahead, the candle's light falling off in its place.

## 3.18.2 — 2026-12-27

### Datajack
- **All is black past the light** in a dungeon seen by a counter's count (`seeing {Candle} squares`): the floor and
  ceiling dim with the walls, the light falling off smoothly over the last squares it reaches, and a wall fading out
  leaves black behind it, where a lit floor showed going on to the horizon. In a room, the light falls off lane by lane,
  the floor staying lit up to a wall it shows, and what lies on the floor darkens with it. A written sight
  (`seeing 2 squares`) keeps the wall set's horizon.
- **The dungeon map marks what the party makes out**: the dimly lit square past the whole ones too, from three tenths of
  its light on, and with no light, the walls and shut doors right beside the party. Screen readers are told the same.

### Cyberdeck
- **A very large picture is pointed out** as it is added, in Cast & files and under the cover in Details: with more pixels
  than 3840×2160, it can slow a game down, or be too much for a phone. The file is kept as it is.

## 3.18.1 — 2026-12-27

### Datajack
- **Leaving a game asks first**, by Escape or by the ← button, in every game: *Stay* has the focus, and Escape again
  stays. Escape now asks during a walk, along a street and in a fight too, where it did nothing. A game that is over is
  left at once. Cyberdeck's preview asks only during a walk, along a street or in a fight.
- **A game left in the middle of a fight and continued keeps the foes' health bars**: a save left out a bar counting a
  foe card's own counter, `[gauge: HP of Rat A / 12 on Rat A]`. A save made before does not have them: they come back at the next fight.
- **The game waits behind an open panel**: opened from the menu, a panel left text being skipped passing by behind it, and
  a movement key still held kept the party walking under the map or the settings.
- **A panel opened as a chapter starts covers its title**, which was drawn over it.

### Samples
- **Candlewick: more lies flat on its floor**, staying put as the party turns: the rotten boards, broken over their hole,
  the ropes across the hive's crevice, the stairs down, and the dust of the first floor's moth once it is beaten.
- **Candlewick: the stairs between floors wind around a pillar**, so that they look right from every side.

## 3.18.0 — 2026-12-27

### Writing
- **Marks looked at again**: `also when observed`, among a mark's phrases (`[at C: play Sealed crate, once, also when
  observed]`): the scene or the line plays as the party arrives, as `once` and `only if` say, and again each time the
  camp looks around there, whatever they say. The scene picks its words by what was done: an offer made again, or what
  is left to see. Needs Datajack 3.18.
- **Pictures lying on the floor**: `[at W: show footprints on the floor]` lays a picture flat on its square, turning as
  the party does. It is drawn square, seen from above as the map is, north at its top. Needs Datajack 3.18.

### Cyberdeck
- **A page cut from a longer paragraph is no longer taken for dialogue missing its dash** when it is edited or opened in
  the Text view: `Level 2! Max HP: 12.`, cut after its first sentence, asked for a dash before *Max HP*. Nor
  is it when its chapter, exported as text, is imported back into its project.
  A dash forgotten before a character's name is still pointed out.
- **A story exported in a language where a square's line is not translated yet imports back**: `once`, written without
  the line, was refused.
- **Lines showing several counters are no longer cut in two when they fit.** Pages kept room for a number in the millions
  at every `{…}` of a counter; they now keep it for four digits, or as many as the counter starts with. A longer number may
  take a third line, which the text box grows to hold. Pages already in a project stay as they are until edited or imported again.

### Datajack
- **The Samples shelf waits for the library to be read**: opening it, a sample already installed no longer offers *Add to
  library* for a moment.

### Samples
- **Candlewick's level gained and Knee-Deep's rolls are told on one page**, where each took two.
- **Candlewick: nothing is lost by saying no.** Look around, at camp, plays again what a square held: the shrine's
  candle, the moths' eggs or Corin left behind are offered again, and what is done has a line of its own.
- **Candlewick: Corin's flasks are filled at the oil cellar** when the party comes back with him.
- **Candlewick: a bridge crossed in a hurry and lost to the beetle can be crossed again** for what lies behind it.
- **Candlewick: a new game keeps the party's level, money and equipment.** The story starts over, and what the cellars
  hold is there to find again. Erasing the game's progress starts from nothing.
- **Candlewick: the trail of wax lies on the floor**, leading east whichever way the party faces, and the old well has a
  reason to be tried.

## 3.17.3 — 2026-12-25

### Cyberdeck
- **Scenes a dungeon plays are no longer called unplayed**: the story's level counts the scene of a walk's menu and the
  one of `[every step]` as played, a scene's *Played from* lists the walks that lead to it, and the graph links a walk to its menu.
- **The Index points only at what is forgotten.** It no longer warns about:
  - values given by a copy, `[set: Bag = {Found}]`, or copied to another decision;
  - decisions and counters the player reads in the Journal or in the text;
  - the player's clock (`hour`, `now`, `time away`), and counters copied or compared with that never change;
  - a counter a list's size is compared with;
  - the one value left once every other is tested, such as *Yes* beside `[if: Again is No]`.
- **Counters only a list or a grid reads are kept** when the chapter that made them is removed.
- **The story's level keeps its panel in view** beside the cards as the page scrolls, as a chapter's does; in a
  narrow window, it slides in from the right for the card clicked, by its handle or Alt+P.
- **The tree's sideways scrollbar stays at the bottom of the window**, without scrolling down to the end of the tree.

### Samples
- Candlewick and Knee-Deep no longer count three things nothing read.

## 3.17.2 — 2026-12-25

### Both applications
- **Dungeons draw faster under a burning light**: the walls and objects at the edge of the light were darkened one by
  one, each on a picture as large as the view; they are now darkened together.
- **Pictures are ready in time on slow phones and computers**: the player stopped readying the pictures of the pages to
  come for the rest of the game after a few slow looks ahead, and each then showed late, over black. It now looks ahead
  a little at a time, and never stops.
- **Lighter autosaves, on phones above all**: at every page and every step of a walk, the autosave drew a small picture
  of the stage, which the graphics chip drew shape by shape: the more detailed the background, the longer the pause.
  The Load panel now draws it as it opens, and the pictures of saves no longer go through the graphics chip.

### Cyberdeck
- The message about an unknown style word also lists `fade-in`, `rise` and `glow`, and the one about something other than
  a declaration in Definitions names lists, dungeons and foes' stats.
- With no shortcut left for stepping into a tag, the hint beside one says to click inside it: it named no keys.

### Documentation
- README and guide checked against the applications: Sakura Week's pictures are drawn by a script of the repository, and
  the sample has its place in the list; the formats games are written in up to 3.17, what `[observe]` does, and what a
  save and a game archive hold are up to date.
- The guide's recipe *Affection deciding the route* works as written: its options raised no counter. Its samples link
  Sakura Week's French text.

## 3.17.1 — 2026-12-24

### Both applications
- **Dungeons take less memory in Firefox**, on phones above all: it kept the drawing of every wall and object seen since
  the game started, floor after floor. The pictures of the views left behind are now let go of, their memory given back.

### Samples
- **The Candlewick Undercroft**: the moves listed before a round starts follow the order the player set the party in,
  as the round asks for them.
- **The Candlewick Undercroft**: the walls of its four floors join without a seam, side by side, along a passage and
  around corners alike: a brick or a cell of the comb begun on one wall ends on the next, and the shade under the
  ceiling runs on from wall to wall.

### Cyberdeck
- The warning about a choice with more than eight options counts once an answer written several times under conditions,
  one wording for each case.

## 3.17.0 — 2026-12-24

### Both applications
- **A story reads the party's order**: `[sort: Marching = members of the party]` gives a list the names of the
  party's members, in the order the player set, so that a fight asks for their moves in it. A game using it is of
  story format 3.17, which needs Datajack 3.17.
- **Dungeons run smoothly on large screens and small machines**: a dungeon's view is drawn as one picture, where every
  wall, door and object in it was a picture of its own as large as the window, which a 4K screen or a weak phone could not
  hold. It is never larger than 1600 × 900, scaled up to the window, and the views one move away are drawn ahead while the
  party stands still. Authors have nothing to change; a picture that moves by itself still moves.
- In the party check, a card moved with the keyboard keeps the focus wherever it goes: moving one left and right in
  turn lost it, and the next arrow closed the check, then turned the view behind it. An arrow no longer closes the
  party check; Backspace, Page Up and Escape still do.
- Picking a member on cards standing beside the view, the down arrow goes from the lowest card to the button backing
  out: it went around to the top card, and only Tab reached the button.
- With the keys shown on the buttons, the arrows ← ↑ → ↓ stay inside their badges, whatever the computer's fonts.

### Samples
- **The Candlewick Undercroft**: each round asks for the members' moves in the order the player set the party in, and
  Back returns to the member before in that order. Who acts first in the round still goes by speed.

## 3.16.1 — 2026-12-22

### Both applications
- **A translated name on the box where players type a code or a number**: `[ask code: Riddle as Énigme
  = bougie]` and `[ask number: Bet as Mise = 10]` show *Énigme* and *Mise* on the field and in the
  log, while conditions still test `Riddle` and `Bet`, so progress is shared between languages. Without
  `as`, the field shows the decision's or counter's name, as before; an older Datajack does the same.
- A decision or counter whose own name holds ` as `, `Same as before`, stays whole in `[ask code]` and
  `[ask number]` when the story declares it so. Cyberdeck refuses to rename a decision to such a name,
  which a code asked for would read as a name and a field's name.

### Samples
- The Candlewick Undercroft in French names its riddle *Énigme*, not *Riddle*.

## 3.16.0 — 2026-12-22

### Both applications
- **A gauge of the whole party**: a gauge written `on the party`, `[gauge: XP / {Next XP} blue numbers
  on the party = Level {Level}]`, shows over the cards of the party check (the Party button,
  `[check party]`) and nowhere else, neither in a corner nor on a card. A game using one is of story
  format 3.16, which needs Datajack 3.16: an older Datajack says the game needs a newer one.
- **The party's order, set by the player**: in the party check, drag a card onto another's place, by
  mouse, finger or pen, or tap a card, then the card whose place it takes (tap it again to put it
  back); with the keyboard, press Enter on a card, move it with the arrows and press Enter again,
  Escape putting it back. The party's cards beside the view and in fights follow the order, every
  later `[party]` keeps it with a member joining last, and saves keep it.
- **Arrows go the way the options stand**: at a choice, the arrows move from option to option as
  they stand on the screen: left and right along a row (a fight's moves below the stage), up and
  down a column, in every direction over rows that wrap, round from one end to the other, as on a
  grid. The small button backing out (Back, Other move, Go on) is reached like any other, Escape
  still pressing it; picking a target on cards, the arrows reach it and come back up to the cards.
- At a choice, the left and right arrows no longer go back or on, so pressing left no longer says
  that game mode forbids going back. Backspace, Page Up, the wheel and the ◀ Back button still go
  back.
- On a grid (Knee-Deep's treasure chests), the arrows go round at the end of a row or column, and
  bring the focus back to the tiles after a click beside them. While a panel is open over a choice
  or a grid, the arrows stay with the panel.
- In Datajack's library, the arrow keys move between games the way they do in every other grid: round
  from the end of a row or a column.
- **A foe's picture takes the click as its card**: at a choice on the foes' cards, clicking a foe's
  picture on the stage, or its figure in a walk's or a street's view, picks that foe, as clicking
  its card does. The pointer over a card offered, or over its foe's picture, shows the rectangle on
  both. The keyboard and screen readers still pick on the cards.
- In the party check on a touch screen, a finger moving up or down scrolls the cards when they do not
  fit, and a finger moving sideways drags a card.
- The button backing out of a choice stays under the options, never faded or scrolled away: plainer
  than the options, with a back arrow and a larger area to tap. More options fit below the stage.
- At a choice on cards, the pointer moves the highlight, so that a single card or foe is marked and
  Enter picks it; a foe's picture wears the same rounded mark as its card.
- The party check's hint on reordering is larger and shorter.
- An option's words keep their non-breaking spaces, where the import turned them into plain ones: a
  French option no longer breaks before its colon.

### Samples
- **The Candlewick Undercroft**: the party's shared level and experience show in the Party view,
  where they stood on Wren's card and the French label was cut short.
- **The Candlewick Undercroft**: a move can be taken back before the round. From the second member
  on, Back to Wren (or Escape) returns to the previous member's move; once every move is picked, the
  round's moves are listed with Start the round, each line going back to that member's pick alone,
  Escape to the last. The list reads as changes, "Change Wren: strikes Moth", each line reopening that
  member's pick, Start the round first so that Enter starts it. The guide's fights section shows how a
  story does the same.
- **Knee-Deep**: options that only back out of a menu (leaving the shop or the tavern, Just looking,
  Nothing for now, Back to the shelves, turning down the bakery or a stamp) are small Back buttons that
  Escape, a right click or a two-finger tap press too, and the menu before opens again on the option
  picked there.

## 3.15.0 — 2026-12-21

### Both applications
- **A game of some chapters carries only what they reach**: an export with chapters left out carries the
  scenes and dungeons its chapters reach, followed as far as they lead (a scene playing another, a
  dungeon's marks and every step, a walk's Menu button), and only the pictures, music, sounds, voices
  and videos of those, where it carried every scene and dungeon with their files. A free prologue of a
  paid story holds nothing of the paid chapters' scenes or maps. The Export tab says how many scenes
  the game carries and names the dungeons it leaves out. The whole game carries everything, as before.
- Installing keeps every scene and dungeon installed: a newer prologue installed over the whole game
  takes nothing away, and an older whole game installed over a prologue adds what it lacked; saves and
  progress stay as they were. A game lacking a scene or dungeon its story leads to stops there, as at
  the end of the chapters installed.
- An archive leaving scenes or dungeons out is of archive format 2, which needs Datajack 3.15: an
  older Datajack says the game needs a newer one. Other archives still open in every Datajack.
- **Sight that fades**: a dungeon seeing as far as a counter with decimals, `seeing {Candle} squares`,
  lights the square past its whole squares by what is left over: at 2.4, two squares are lit and the
  third is drawn at four tenths of its light, so a candle burning down dims the view step by step
  where it dropped a whole square at once. The whole part is taken as before, decimals dropped, so a
  story lights the squares it always has, plus the dim one after them; below 1, the dark around the
  party lifts as the count climbs toward 1. The map marks only the squares seen whole. A sight
  written as a number, `seeing 3 squares`, is unchanged. Needs Datajack 3.15; earlier players show the
  whole squares alone.
- **Grammatical gender**: a value's words, or a character's name, end with its gender in the
  language of the text, `Moth as la teigne (feminine)`, `[character: Bryn (feminine)]`: masculine,
  feminine or neuter. A value without one takes the gender of the character it names, a foe's card
  included, so the party and the foes are marked once, on their characters. `{Foe: vaincu | vaincue}`
  shows the form agreeing with the value Foe holds, one form per gender in that order; a value with
  no gender, or several that differ, take the first. Archives, the text written back and renames keep
  them, and pages are cut for the widest form. A gender misspelt, `(féminin)`, is reported and read
  as words; so is an agreement naming a counter or a name asked for, with more forms than genders or
  an empty one. A game agreeing in gender is of story format 3.15, which needs Datajack 3.15: an
  older Datajack says the game needs a newer one.
- **A picture standing only while a condition holds**: `[at N: show Moth eggs only if Nest is not
  Burnt]`, the condition right after the picture's name with no comma, keeps the picture in its
  square only while the condition holds, read each time the view is drawn, near and far and in
  what screen readers hear, so that a thing taken or destroyed leaves the view. An `only if` after
  a comma still tells when the square's scene or line plays. Projects, archives and the text
  written back keep it. Needs Datajack 3.15; earlier players keep the picture standing.
- **Foes drawn larger**: `drawn twice as large`, or `drawn 1.5 times as large` (from 0.5 to 3),
  last in a kind's stats, `[stats: Queen has HP 60, Speed 3, drawn twice as large]`, grows its
  sprites standing in a walk's or a street's view, a boss towering over common foes: it takes as
  many shares of the view's width as its size, the other foes making room. Saves' pictures draw it
  the same. Needs Datajack 3.15; earlier players draw it at the usual size.
- Every foe standing in a walk's or a street's view stays under the foes' cards along the top of
  the view, where a tall picture reached behind them.
- `[if: Aim is Rat A]` holds while `Aim` holds the card Rat A, picked on the cards or copied from a
  decision that was, where it held only once `Aim` was set to a value named Rat A. Needs Datajack
  3.15.
- **A choice on cards keeps its question**: the page just before it, which asks it, stays in the
  text box, options backing out passed over; where an option was picked since, such as a fight's
  move, the prompt names it: "Wren strikes — pick one with the arrows and Enter, or click it." Over
  a framed view the prompt stands over the view, the page keeping the message box. A member of the
  party picked on the cards wears a green rectangle, a foe the red one.
- The prompt under a choice on cards, and the cards' label for screen readers, speak the story's
  language, as a walk's lines do, where they followed the interface's: a French story played under
  an English interface showed the prompt in English.
- **Pages end at a sentence end**: each page takes as much as fits, then ends at the last sentence
  end on it; with none, once the page is half full, after a `;`, a `:` or a spaced dash, then after
  a `,`, and otherwise at the last word that fits. A quotation (`« … »`, `“ … ”`) is broken inside
  only where no such pause comes before it, and a closing guillemet stays with the sentence it
  closes.
- **Names on two lines**: a long name on a party's or a foe's card takes two lines, where it was cut
  on one. A name longer still shows whole on the card under the pointer or highlighted by a choice
  on cards, over its picture, never over its gauges or out of the screen; screen readers read it
  once. The cards of a column beside a walk's view, and of a line of the Party screen, stand as tall
  as each other.
- Beside a walk's or a street's view, the left column holds the first half of the party and the
  right one the rest, each read from the top, so that the party reads from left to right as on its
  row and the Party screen, where its members went left and right in turn. A place no member fills
  stays empty, where a card's back stood.
- **Doors drawn open**: a door the party opens shows its doorway clear and the door swung back, and
  the view goes on through it. A wall set draws them with its `open door` pieces
  (`stone-open-door-front-1.png`), `open door front 0` being the doorway the party stands in; the
  engine's sketch draws those it lacks. An author's drawn view gives way to the composed one once
  the party opens a door straight ahead.
- A picture standing in the party's own square is drawn close in front of it, and screen readers
  hear it as here.
- In a dungeon too dark to see (a sight of 0), the walls one square around the party are dimly drawn
  under a dark veil closing in from the edges, where the view showed only the floor and the ceiling
  running into a void; pictures standing in squares stay unseen.
- The dungeon map is headed by the dungeon's name as players read it, in the story's language.

### Cyberdeck
- The Index's **Stats of foes** gives a kind drawn larger or smaller than usual a line after its
  stats: "Size: twice the usual", "Size: 1.5 times the usual" (« Taille : le double de la
  normale »).
- The words after ` as ` keep their commas and non-breaking spaces, where the import dropped both:
  a value's, `Ledger as the seals: white, green, gold`, and a character's; a name in the Journal,
  `[shown: … as …]`, keeps its non-breaking spaces, a comma starting the next name.
- An `only if` between commas on a square with no scene, line or way out to play under it changes
  nothing, and the import says so; on a square showing a picture, it suggests
  `show … only if …`.

### Samples
- **The Candlewick Undercroft**: the candle keeps the near squares longest. Each step burns a share of
  what is left, fast while the candle is tall and slowly as a stub: the fourth square fades over the
  first 18 steps, the third by step 46, and the last square stays lit until step 90, where the stub
  warns; it goes out at step 110, against 67 before. A flare, a soot sprite's snuff and the careful
  silk bridge take a share too, about as many steps whether the candle is tall or short. Hesper puts
  one spare candle in an empty satchel, where she topped it up to two.
- **The Candlewick Undercroft**: levels come slower, `Next XP` 15 times the level (225 experience to
  level 6), so that they follow the floors: level 2 to 3 in the deep vaults, 3 to 5 in the halls, 4
  to 6 in the hive, a fight giving one level at a time. The Wax Warden and the Moth Mother stand up
  to Wren's flare; common foes are still dazzled. The grub's silk says whose move it takes, this
  round's or the next, and names Garran only when he is about to cut that member free; Garran's
  binding tells the HP it gives back, or that there was no wound left, or that the member is down.
  A fight closes on the foe beaten last, in the singular, a boss falling first saying its own line
  as it falls; the Moth Mother's fight ends with the hive falling quiet and a word from every
  member, the Warden's with Garran's and Bryn's. Closing lines, the wax pennies found and wandering
  foes' arrivals take two or three turns of phrase in turn. Garran's binding and the will-o'-wick's
  lasting burn name the burning a member suffers, where they spoke of fire. The Moth Mother and the
  Wax Warden are drawn twice as large.
- **The Candlewick Undercroft** in French: the foes and the party are marked feminine or masculine,
  and the lines agree with them where they worded around it (foes beaten, blinded, cornered and set
  on fire, members bound, poisoned and set alight); foes' names take their article, « la teigne A ».
- **The Candlewick Undercroft**: things stand in their squares, a sealed crate, a tallow vat, the
  ledger's lectern, oil barrels, an old well, the hoist's cage, a nest of silk, the moth eggs, Pip's
  bundle and more; the eggs, the lamp heap, the shrine candle and Pip's bundle leave the view once
  used. The halls' furnace stands in its hall, the deep vaults show their stairs down at the
  Warden's post, and opened doors show their doorways. Members bound in silk, foes dazzled and
  beetles in their shell wear overlays of their own; the lane is drawn at dusk with its lamp dark,
  and at dawn after the hive, its lamps lit again once Corin is back. The puzzle doors have their sounds: the
  lock, the seals and the humming comb.
- **The Candlewick Undercroft**: walking the floors again reads smoothly. The seal and comb doors
  keep the party at the door after a wrong press and tell their intro once; the riddle door asks in
  short after a wrong answer. The cold furnace speaks once per state, the nursery waits for oil, the
  candle warns at a stub and when it goes out, camp's Look around has a line per floor, the ledger's
  seals and the comb's tune go in the journal under Clues, and a heavy purse is pointed back to
  Maud's.
- **The Candlewick Undercroft**: the trapdoor shows bolted when the party tries it before seeing
  Hesper, and the candle and spare candles are counted from her first candle on. The Moth Mother's
  chamber is the hive's dead end, where three squares past her could not be reached, and the
  sample's description counts the four floors.

## 3.14.1 — 2026-12-20

### Both applications
- **Foes standing in the view**: during a walk or a street, each card of the foes' row also stands
  in the view as its character, side by side on the floor in the row's order, scaled down when
  several, with the card's current picture, its poses and idle loops. A foe fades in as its card
  enters and out as it leaves. A shake, a flash, an overlay or a choice's highlight aimed at a card
  reaches its foe in the view too; a frame stays on the card. A character brought in with `[enter]`
  stands where it was put, with no second picture. Saves' pictures show the foes standing. Needs
  Datajack 3.14.1; earlier players show the cards alone.
- A gauge aimed at a card through a decision's value, `[gauge: HP of {Aim} / 12 on {Aim}]`, stays on
  its card in a game played from its archive, where it lost the card and the foes' cards showed no
  health bar.

### Samples
- **The Candlewick Undercroft**: the foes stand in the corridor during fights, posing for their
  attacks, and their cards show their health bars.
- **The Candlewick Undercroft**: the camp's *Change gear* goes straight to whose gear to change,
  where it showed the party full screen first; the Party button (P) still shows it.
- **The Candlewick Undercroft**: climbing back up between floors, by the stairs, the halls' hoist
  or the deep vaults' hatch, shows a picture of that way up, where it showed the last one seen: the
  hive's wax stairs after a visit to the hive.

## 3.14.0 — 2026-12-20

### Both applications
- **Several foes, each with its own counters**: `[stats: Rat has HP 12, Speed 4]` gives every card
  of a character in the foes' row its own counters, `HP of Rat A` (a lone card's `HP of Rat`), each
  starting at its stat as the card enters the row and working as any counter: tested, shown as
  `{HP of Rat A}`, in gauges, lists and saves. `[foes: add Rat]` or `[foes: add {Kind}]` adds one
  card at the end of the row, lettered as the whole row would be: a lone Rat becomes Rat A, its
  counters with it, as Rat B enters. A choice on foes with no option naming a card,
  `[choice: Aim on foes]` with only a `[cancel]` option say, offers every card of the row and keeps
  the one picked in its decision, `{Aim}` showing its name. Every tag aimed at a card takes the
  value: `[add: HP of {Aim} -{Damage}]`, `[if: HP of {Aim} <= 0]`, `[flash: red on {Aim}]`,
  `[shake: {Aim}]`, a frame, an overlay or a gauge `on {Aim}`, `[foes: remove {Aim}]`, each reading
  the card the value holds as it plays, so the party's turns and the foes' mix in one loop sorted by
  speed. `[if: no foes are left]` (or `foes are left`) tests the row. A stat named twice, or a line
  without numbers, is reported. Needs Datajack 3.14.
- **A card picked kept apart**: `[set: Marked = {Aim}]` copies the card a choice on the cards picked
  into another decision, which keeps it through later picks, `HP of {Marked}` and `on {Marked}`
  aiming at it until it is set again; saves keep it. Declared with a value for the time it holds no
  card, `[decision: Marked = nobody]`. A card copied into a counter or a place of a list is reported,
  with the decision to declare. Needs Datajack 3.14.
- A save finds a counter, a decision, a value, a list or a name asked for by the name it bore before
  a rename, so that a save made then loads its values.
- **Progress shared across languages**: a translation's choices, options, branches and pages count
  as the first language's they line up with in the story, so that the map, the pages read and the
  saves carry over when the player switches languages; a page a language has more of counts in that
  language only. A translation imported before shares them once its project opens in Cyberdeck, the
  previews' progress and saves following, and Datajack moves a profile's progress and saves along
  when a newer export of the game is installed.
- A card's picture with a frame laid on it is drawn inside the frame's edges, where the frame hid
  the picture's edges: a wide foe's nose, tail or ears.
- During a walk, a step's slide and a turn's swing play to their end, where a slow first frame cut
  the motion short and the view jumped to where it ends.

### Cyberdeck
- **Rename** on an Index entry: a decision or a counter opened in the Index, or one of a decision's
  values clicked, takes a new name. Every `{…}` showing it is written again in every language and
  the tags name it anew; saves made before still find it by its old name. A name another entry bears
  or bore, an empty one, or one the tags would not read back is refused with the reason, and
  **Undo** gives the old name back. Renaming a value lists the pictures named after it
  (`lair-rat` for `[bg: lair-{Foe}]`, a street's buildings, a grid's tiles, a foe or a card), which
  keep their names: the story stops finding them unless they are renamed too. The clock's counters,
  a dungeon's decision and foes' stats are not renamed there.
- The Index lists **Stats of foes**: each kind's stats with what its cards' counters start at, and
  how a card's counter is named. The suggestions in `[add]`, `[set]`, gauges and conditions offer the
  cards' counters, `HP of Rat A` and `HP of {Aim}`, and the Index counts a decision naming a card
  (`HP of {Aim}`, `on {Aim}`, `[foes: add {Kind}]`) as shown.

### Datajack
- **Games folders**: the desktop application installs the games it finds in a `Games` folder in
  its data folder, which *Open games folder* in the library opens (making it if needed), and, when
  Steam installed Datajack, in Steam's DLC folder. Each profile looks through the folders as its
  library opens, after its PIN when it has one, and again on *Look for new games*. A file it has
  not installed yet installs, and so does a file whose content changed, as a new release. The
  status line says how many games came ("No new games in the games folders." only when the player
  asked) and names the files that couldn't be installed.
- A game removed from the library stays out while its file is still in a games folder: the library
  lists it under *Removed from your library*, with *Install again* beside it. Removing a game that
  came from the player's own `Games` folder asks whether to move its file to the system's trash too
  (*Move to the trash* or *Keep the file*). Files placed by Steam are left to Steam.
- The About panel of the Steam build has no link to download Datajack elsewhere; other builds keep
  *Download the latest Datajack*.

### Samples
- **The Candlewick Undercroft** goes two floors deeper. Under the deep vaults lie the dipping halls
  (*Les salles de trempage*), the old chandlers' workshop of green glazed tile, cold tallow vats and
  a great rendering furnace, and below them the wax hive (*La ruche de cire*), a cavern of amber comb
  hung with silk, built by the moths from Hesper's stolen wax. Each floor has its own walls, its own
  stairs and its own music: a busy, bouncing loop for the halls and a slow, humming waltz for the
  hive. The Moth Mother waits at the bottom of the hive, and the Wax Warden, a figure of stacked
  candles, guards the vaults' way down; its wicks flare to mend it once, unless Corin's oil keeps it
  burning. Corin can light the halls' furnace, and its hoist then runs between the halls and the
  lane. On the way: a dipping vat, the chandlers' tally ledger, an oil cellar that refills Corin's
  flasks, a shrine candle to take or leave burning, a nursery of moth eggs to burn or leave, a silk
  bridge to cross with care (some light) or in a hurry (a tallow beetle), the lane's lost lamp wicks
  in a hoard, and Pip, the Lantern's missing cat, asleep in a cocoon. The ending in the lane says
  what the party found and chose. The party reaches level 6.
- **The Candlewick Undercroft**: fights of one to three foes, each with its own card, every foe
  acting in turn among the party by speed. Six new foes join the rats and moths, each with a move of
  its own: the soot sprite, which pinches the candle's wick; the Wax Warden; the ember bat, which
  always acts first, swoops on two members and shrugs off fire; the tallow beetle, whose shell takes
  the edge off every blow; the silk grub, whose silk costs a member a turn; and the will-o'-wick,
  which some blows pass through and which sets members alight. Corin's oil sets every foe it can
  burn alight, Wren's flare dazzles them all, Garran's binding stops poison, fire and silk, and the
  Moth Mother's dust storm hits the whole party every third turn. Foes bite, sting and beat their
  wings out loud, and a hit taken has its sound. No wandering foe comes in the three steps after a
  fight.
- **The Candlewick Undercroft**: spare candles in Wren's satchel, shown beside the candle gauge and
  lit at camp to restore the light. Hesper tops the satchel up to 2 at every visit and sells more,
  up to 3, at 4 wax pennies each; candles found below bring it to 6.
- **The Candlewick Undercroft**: the halls' seal door and the hive's comb door are pressed as
  choices: three coloured seals in the order the ledger gives, and a five-note tune the comb hums
  in a passage nearby. After three wrong tries at any door, a member offers to work it out; after
  two wrong answers to the carved door's riddle, Wren looks at the candle in his lantern.
- **The Candlewick Undercroft** is shaded in soft gradients. Its brick and vault walls brighten near
  the candle, its lane glows with lit windows and lamps, and its party cards and foes have shine
  and depth. Each foe has an idle loop that stays inside its frame and a pose for its attack.
  Burning characters stand in flickering flames and the poisoned in a drifting green haze, both
  still seen through them.
- **The Candlewick Undercroft** and **Sakura Week**: the French text shares the English one's places,
  so the map, the text already read and saved games carry over when the language changes.
- **Knee-Deep**: a game saved before 3.13 keeps the values of entries since renamed.

## 3.13.1 — 2026-12-20

### Both applications
- **A track played once**: `[music: victory, once]` plays a track once, not in a loop, then the
  music falls silent. It is still the music: the next `[music: …]` or `[music: stop]` cuts it, and a
  save loaded later restores nothing of it. The editor suggests `once` after a track and a comma.
- On a street, Enter goes into the building faced as the up arrow does, where it also moved on
  through the first line inside and sent the player back to the street at once.
- A foe's picture with a frame laid on it fits inside the frame whatever its shape, and the red
  rectangle around a targeted foe surrounds the frame whole, where it showed only along its top.
- Walking a dungeon, the views one move away are readied while the party stands, so that a view
  first met is drawn whole as the step or turn starts.
- `[observe]` says the line it finds, or its `otherwise` line, at once, on a page of the scene that
  observes, which then goes on: a camp's Look around shows what is found and offers the camp's menu
  again, where the line waited for the walk to resume.
- A game keeps its language whatever the interface speaks: the lines it writes among the story's
  (a walk's, a street's, the compass, the log's entries for codes and walks) follow the story's
  language, as « Fin. » does, so that switching the interface to another language mid-game changes
  the menus only. The player's drawing of a building with no picture writes its value's words in
  the story's language. Under the language menu of a game's settings, Datajack says the menus change
  at once and the story stays in its language until a new game.
- In a dungeon too dark to see (`seeing {Candle} squares` with the candle below 1), the map marks
  only the squares the party stands on, as the dark view shows nothing: a turn revealed the square
  ahead on the map. Back from a scene that lights the candle, the map marks at once what the view shows.
- Picking a target on cards from the keyboard: the cards take the focus as they appear and count as
  one stop, the arrows moving it from card to card. Tab goes on to the button backing out, which
  hides the red rectangle and leaves the arrows idle; Shift+Tab comes back to the cards. The focus
  started nowhere, so that Shift+Tab reached the way out to the library first. With the keys shown
  on the buttons, a button backing out shows Escape, and a walk's Menu button its key (E).
- A choice opens with an option already selected, which Enter or Space picks at once: the one
  picked last where the player asked for it, otherwise the first. Grids open on their first tile, as
  before. The options still wait a moment before taking a press, and a key held down from the page
  before picks nothing, on a grid too. Four options and one backing out are drawn compact, so that
  all five fit above the menu's buttons.
- Picking a card on the party reads "Pick one with the arrows and Enter, or click it.", fit for a
  healer or an outfitter as for a fighter.
- ☰ is named "Menu buttons" for screen readers, apart from a walk's Menu button.
- The menu's dimmed buttons keep their dark backing, legible over a bright picture, and a button
  focused from the keyboard has a ring around it. The movement buttons show their keys when keys
  are shown on the buttons, and an arrow key is drawn as large as a letter.
- The gauges in the top left corner and the panels' headings stay clear of the way out to the
  library.

### Samples
- **The Candlewick Undercroft**: the chandlery and the Lantern inn show their own rooms inside,
  back to the lane on the way out; the opening names Wren as Hesper's apprentice; in a fight, Bryn's
  moves offer her strike first, like everyone's; when she guards, her turn, and with it her guard's
  line, comes first in the round, so that the line reads in the order things happen: her guard always
  protected from the moment she picked it. Stairs up right behind the deep vaults' arrival lead back
  to the undercroft, at the top of the stairs down, and a hatch in the deep vaults' far corner climbs
  out to the lane; steps up or down stand in every way out. The undercroft door on the lane shows its
  picture, where the player drew a stand-in house signed "Door". The salve is kept while no one
  standing is hurt; the flare says it burns light, Garran's binding that it stops poison. The victory, inn and fall tunes, announced in 3.13.0, play,
  once each, cut by the next music; the rat's tail is drawn whole.
- **The Candlewick Undercroft**: a shared level (1 to 5) from the foes' experience, shown on Wren's
  card, the experience bar filling anew at each level and full at level 5, a level reached telling the
  new maximum HP and the strike bonus; wax pennies they leave, salve sold by Hesper, Maud's smithy next
  door selling two better weapons and armours per member, her menus showing the purse and what each
  member wears; gear put on at camp, the member being fitted framed and each offer naming what it
  replaces; a harder Moth Mother, striking twice a round.
- **The Cellar** has left the samples: the Candlewick Undercroft shows dungeons to walk.
- **Sakura Week**: its French speaks of the player character as a woman throughout.
- **Knee-Deep**: a blessing smaller than the inspiration the hero already holds says that inspiration
  doesn't stack and how many rolls are left, where the bard, the mushroom ring, the rude mirror, the
  bookshelf and Auntie Ember promised rolls they did not give; the bard and Saint Gravel's second
  wink no longer take gold for nothing, and the bard's sandwich poem, the mirror and the bookshelf
  play the blessing's sound. A new round of oddities starts once every one has been met, counted from
  the oddities seen themselves: a game saved before 3.13, whose count was lost to its renaming, met
  the last oddity left, often the bard, again and again until the count caught up. A new round never
  opens with the oddity the last one ended on. HP never goes above the maximum: the spare beard, the
  mushroom feast and King Fungus's crown keep it there, and a game saved with more HP than its maximum
  comes back to it on the way into the Delve.

## 3.13.0 — 2026-12-19

### Both applications
- **Dungeons to walk**: `[dungeon: Cellar]` draws a map one character per square, `[at K: …]`
  sentences say what its marked squares hold (a scene, a door, a locked door, a way out), and
  `[walk: Cellar from S facing east]` sends the party in: a framed view of what lies ahead above a
  message box, four buttons beside it that stay on screen, the arrows (held, they keep moving at a
  steady pace, and are rebindable) and swipes. A step slides the view and a turn swings it, a
  bump shakes it, all silently unless the dungeon gives sounds, and each view replaces the last for
  players who ask for less motion; screen readers hear what lies ahead and on either side.
  `[view: Cellar 2,2 facing east = cellar-corridor]` shows a picture drawn for a square and facing,
  and every other one is sketched by the player. A new mini game, **Cellar**, shows it. Needs
  Datajack 3.13.
- **Streets**: `[choice: Visit as a street of shopfront]` shows a choice one building at a time in
  the walk's frame, each the picture of `shopfront` named like its value (or one the player draws,
  the value written over its door), its option's text on a sign. Left and right turn past the
  buildings with the walk's turn; forward or Enter goes in, which picks it. Keys, swipes, screen
  readers, `, buttons stay` and *Remember the option I picked* work there as on any choice.
  Cyberdeck suggests it as the tag is typed and reports a street with a time or `below`. The
  **Cellar** mini game starts on a street above the cellar. Needs Datajack 3.13.
- **The dungeon map**: during a walk, the Map button opens the squares seen from above, doors and
  locks as the party knows them and its arrow, centred on the party and cropped so that any dungeon
  fits, with where it stands and the ways on said in words; the routes explored are one tab away.
  `[dungeon: Cellar, map top right]` keeps a small one in that corner during the walk. In
  Cyberdeck's preview, the **State** panel shows the party's square and facing and moves it there.
  Coming back from a mark's scene, the walk's message box starts empty.
- **Views composed from a wall set**: `[dungeon: Cellar, walls of stone]` composes every view not
  drawn from pieces of wall found by their file names (`stone-front-1.png`, `stone-left-0.png`,
  `stone-door-front-2.png`, `stone-backdrop.png`), a right-hand piece mirrored from the left one and
  any missing piece sketched by the player in the colours of stone. In a room wider than a corridor,
  the side walls one lane further out are drawn too (`stone-far-left-2.png`), so the room's walls
  stand where the backdrop showed. `seeing 2 squares` or `seeing
  {Candle} squares` sets how far the party sees (3 unless told), so a burning candle can narrow it;
  `[at B: show barrel]` stands a picture in a square, smaller with distance. Screen readers hear
  the pictures standing in the squares seen; Cast & files lists the pieces and pictures standing
  with the dungeon's views. During a walk, a notice shows under the view. The Cellar draws its
  walls in stone and a barrel, and has a small 3 × 3 room. Needs Datajack 3.13.
- **More for dungeons**: `[at R: "Something has been gnawing the candles."]` says a line as the
  party steps on a square, no scene played. `[every step: add Steps, set Danger = random 1 20,
  play Wandering foe, only if Danger is 1]` counts, draws and plays on each step forward or back,
  the square's own mark first, draws kept by saves. `[stop walking: Fled]` in a scene a mark plays
  ends the walk, the dungeon's decision holding the value; `[place party: Undercroft 6,2 facing
  west]` moves the party, for a pit or a teleport. `shown on the map` puts a mark's letter on the
  dungeon map and the corner map once seen, and `[step sound: footstep]`, `[bump sound: thud]` and
  `[door sound: creak]` give a walk its sounds, silent otherwise. Cyberdeck suggests them all, `walls of`,
  `seeing` and `show` included, and reports them. The **Cellar** counts its steps, sends a wandering
  rat now and then and hides a pit. Needs Datajack 3.13.
- **Place name and compass**: during a walk, the message box is headed by the place's name and a
  compass whose needle swings with each quarter turn (it snaps for players who ask for less
  motion). The name is the dungeon's, or the one written after it, `[dungeon: Cellar, named The
  cellar under the lane]`; `[at H: named The wax hoard]` renames the place from the moment the
  party steps on that square, and saves keep it. Each language's text names places in its own
  words. Screen readers hear the name when it changes. Cyberdeck suggests `named` and reports a
  name too long to show whole. The **Cellar** names its room. Needs Datajack 3.13.
- **Fight pieces**: `[party: Bryn, Ash hurt, Wren]` shows a party row, a card per character along
  the bottom edge of the stage, under the text box and the menu, with its picture and the gauges
  shown `on` it (`[gauge: HP / 30 numbers on Bryn = HP]`), off unless asked for;
  `[party: Bryn, Ash, Wren at the top]` runs it along the top edge instead. `[shake: Bryn]` and
  `[flash: red on Bryn]` aim the effect at one character's picture or card, the scene still, with a
  softer flash and no shake for players who ask for less motion. `[frame: Gilded on Wisp]` lays a
  picture around a character as a border and `[overlay: Sparkles on Wisp]` (or `behind Wisp`) one
  over or behind it, on the stage and on its card, one each per character. `[sort: Turns = places
  of Speed, highest first]` gives a turn order. Saves keep them all; Cyberdeck suggests and reports
  them. In **Battle**, the creature struck flashes red alone, and cheering one's creature on
  covers it in sparkles until its next hit, which lands half as hard again. Needs Datajack 3.13.
- **RPG menus**: `[foes: Rat, Rat, Bat]` shows a row of foes' cards along the top of the stage
  (along the top of the framed view during a walk), the rats lettered `Rat A` and `Rat B` for
  gauges, shakes, flashes, frames and overlays aimed at one; `[foes: remove Rat A]` takes one away,
  and screen readers hear the foes present. `[choice: Target on foes]` (or `on party`) is picked on
  the cards: the arrows move a red rectangle from card to card, around the foe's picture on the
  stage too, and Enter or a click picks; an option naming a foe gone is not offered. An option
  marked `[cancel]`, `> Back = Back [cancel]`, shows as a small button that Escape, the right
  button and a two-finger tap press too, and backing out opens the earlier choice on the option
  picked there. `[walk: Cellar from S facing east, menu Camp]` adds a Menu button that, with its own
  key (E), plays a camp scene and comes back to the walk. Cyberdeck suggests and
  reports them. In the **Cellar**, Wren fights the rats on their cards and makes camp. Needs
  Datajack 3.13.
- **The crawler's screen**: during a walk or a street, the party's cards stand in two columns
  beside the framed view, two per side, empty places showing a card's back, or stay out of sight
  with `[party: Bryn, Ash, hidden while walking]`; the gauges of the top corners and the corner
  map stay clear of the frame. The Party button beside Map (P unless rebound) and `[check party]`,
  from a camp menu say, show the party full screen, larger, with every gauge, until closed, four members side by side. A scene
  played from the walk, a fight say, plays inside the frame: the characters it brings in and the
  foes' cards stand over the view, its choices under it. `[bg]` waits for the walk or the street to
  end, the view standing on a plain surround. A frame laid on a character hugs what its picture
  draws, and the compass is larger. The cards start at the same height in both columns and stay
  there during fights, the corner map keeping its place when hidden; the columns are as wide as a
  card, so the view takes more of the width. A targeted foe's red rectangle hugs its picture,
  inside the view. The **Cellar**'s camp checks the party. Needs Datajack 3.13.
- **Characters named in each language**: `[character: Moth as Teigne]` gives a character the name
  players read in each language: on its name plate, its party or foe card, and the cards a choice on
  cards offers; tags and styles keep the written name. A translation names its characters in its own
  words; the **Candlewick**'s French text names « Teigne » and « Mère-Teigne ». Needs Datajack 3.13.
- **Place heading**: `[place: School rooftop]` names where the scene happens over the text box's
  first line, until `[place: none]`; during a walk, the dungeon's place name heads it. Screen
  readers hear it when it changes, saves keep it, and a translation names places in its own words.
  Needs Datajack 3.13.
- A timed choice whose buttons stay waits for the staging after a pick to end before its time runs
  again.
- **Buttons that stay**: `[choice: Action below, buttons stay]` keeps a choice's buttons on screen
  once an option is picked, when only staging (pictures, sounds, fades, waits, no text) leads back
  to the same choice: they show dimmed and take no press while that staging plays, each `[wait]`
  in turn, the option pressed keeping the focus. A page with text, or another choice, replaces
  them as any choice's, but for a pick leading straight to another choice, a target after an
  action: back at the first, its buttons stay as they would have. The Candlewick Undercroft's
  fights use them, between one party member's pick and the next. Needs Datajack 3.13.
- **Remember the option I picked**, a new setting in Accessibility, off by default: each choice
  opens on the option at the place the player picked last (the last option when there are fewer),
  as some role-playing games do, so that Enter repeats the last action. A held Enter or Space no
  longer presses an option as it repeats.
- While the player types a code, the page that asks for it (a riddle, a door's clue) stays in the
  text box with its speaker. The field asks for "your answer", and the Log says "right answer"
  or "wrong answer".
- A focused or pointed tile on an edge-to-edge grid shows a ring that stands out on any picture,
  and the OK button of a name, number or code field shows a ring when focused.
- Loading a save that leads into a loop shows that the story stopped, not a plain end.
- An archive that is not a game says so in plain words, and which file to choose.
- A game whose progress cannot be read stops before it starts and says why, and its progress is
  never written over; in Datajack its map and gallery stay shut, with a note saying why.
- The splash screen's hint to reload the page, shown if the application never starts, is written
  in English and in French, one line each.
- A story comparing a list's size with a counter (`[if: Cards size < {Cut}]`) asks for Datajack
  3.3, since Datajack 3.2.0 compared the size with 0. Blackjack asks for it too.
- Cyberdeck is now under the MIT License, from this version on. Versions already released stay in
  the public domain under the Unlicense.
- **Observe**: `when observed`, among a mark's phrases (`[at H: "A tally on the wall." when
  observed]`), keeps its scene or line for `[observe]`, which a camp's menu plays: the scene at
  once, or the line said once the walk resumes, kept by saves; `otherwise "Nothing here."` is said
  on a square with nothing to observe. Cyberdeck suggests and reports them. The **Cellar**'s camp
  looks around: a tally in The wax hoard, dust elsewhere. Needs Datajack 3.13.
- **More in each language**: a translation says its dungeon lines in its own words
  (`[at R: "…"]`, `[every step: "…"]`), the other languages' kept; `[decision: Foe = Rat as le rat
  | Moth as la teigne]` gives the words a value shows as in `{Foe}` and the Journal;
  `[shown: MikaBond as Complicité avec Mika]` names a Journal entry; and a game's name and
  description can be written per language, in Cyberdeck's Details tab while another language is
  shown, Datajack's library card showing those of its language. Needs Datajack 3.13.
- **Pictures joined to a value**: `[enter: attack-{Foe}-left]` and `[bg: lair-{Foe}]` show
  `attack-rat-left` and `lair-rat` while Foe holds rat, an entry made for each value. Needs Datajack
  3.13.
- **Codes**: `[ask code: Vault door = swordfish | sword fish]` asks the player for a code, up to 64
  characters, typed or pasted: a riddle's answer, a door's code, or a pass code that a game made
  elsewhere gives its winners. The decision named holds right or wrong and is tested like any
  decision. Case, accents, spaces and typography (curly apostrophes, guillemets, œ) do not count,
  unless the tag ends with `, exact`. The log says a code was entered, right or wrong, never what
  was typed; saves and the map keep only the result, and the map follows both answers. The import
  reports a code without an answer, an answer too long to type, and a test of a code never asked.
- `, edge to edge` in a grid choice, `[choice: Cell grid 9 × 9 from Board with tile, edge to edge,
  marking Flag]`, sets the tiles against each other with no space between them, each picture
  drawing its own border if it has one.
- A story that uses codes, edge-to-edge grids or buttons that stay needs Datajack 3.13: the story
  format is now 3.13. A story that uses none of them plays in the Datajack it needed before.
- On a grid that marks, a right click or a long press between two tiles does nothing: the text no
  longer hides when a click misses a tile.
- A picture tag naming a decision's value (`[bg: {Place}]`, `[enter: card1 {Card}]`,
  `[illustration: {Scene}]`) now also takes a decision that only a choice made, with no
  `[decision]` line: the tag makes an entry for each value of the choice's options, across every
  choice on that decision, whether the tag comes before or after them.
- A fade that changes nothing, a fade out to the colour already covering the screen or a fade in
  with nothing covering it, no longer holds the text for its duration.
- The text box draws in fonts that come with the applications, so a story's pages are cut the same
  on every computer: Gelasio, as wide as Georgia letter for letter, and Atkinson Hyperlegible for
  *A plainer, more readable font*. The Serif and *Wide and readable* looks draw in them too.
- Characters near or far stand where the author placed them: in games made before, they move by
  about an eighth of their width. Far characters slide in from, and out to, fully off the stage.
- The name over the text box stays put by default. A name set to slide, the former default, stays
  put too; *Slides to the speaker* chosen from now on is kept.
- A save's picture shows the game as it will look once loaded: upper-body characters at their
  height, far characters dimmed, and the stage's tint.
- The player speaks plainly: keys named as on the keyboard (Left Shift, Keypad +), shorter
  questions and notices, everyday words in settings and errors.
- A walk sees as far as the changes of its step leave it (`[every step: add Candle -0.06]`): the
  squares counted as seen take the sight after them.
- More is said in the player's or author's language, French included: a story that loops without
  showing anything, archive errors, and storage failures on the desktop. An archive that is not a
  game is "not a Datajack game" in both applications, and a game in a newer format says, in
  English as in French, that it needs a newer version. In French, the map's values and a spoken
  page's announcement put a no-break space before the colon.

### Cyberdeck
- **Dungeons in the editor**: a walk is a card of the storyboard drawing its dungeon small (marks
  by letter, ways out lit, the start outlined); the Graph forks a walk into its ways out and links
  it to the scenes its marks play; the Index lists dungeons with their marks, counts a mark's scene,
  conditions and way out as uses at each walk, and notes a dungeon nobody walks; Cast & files lists
  the views each dungeon is drawn with. A decision a mark tests stays in Definitions while the
  dungeon names it, and removing a scene a mark plays says which dungeons play it.
- Rename puts the focus in the name field, its text selected; Escape cancels, and the focus
  returns to Rename.
- The storyboard's block size field says "pages", and shows the limit in force again once it is
  left empty.
- A file named like a Word document that is not one is reported under its name, saying what the
  import takes (.docx or .txt).
- Screen readers announce the tag suggestions and the one chosen with the arrows.
- The notices of the projects screen and of an open project, the storyboard's hints and its
  question about unsaved changes follow a change of language at once.
- An import problem about a counter or a decision whose name holds a colon names it whole.
- Tag completion offers every directive, `ask code`, `list`, `shuffle`, `take` and
  `decision multi lasting` among them, and picks up new ones by itself.
- The editor speaks plainly: import problems say how to fix them, everyday words replace jargon,
  and the desktop application's question on closing reads "Your changes aren't saved".
- The guide reads more plainly: shorter sentences, steps for the longest paragraphs, and the word
  tag introduced where it is first used. A new section covers the player's name, codes and timed
  choices.
- Importing a text right after typing it no longer imports a text that still has errors, or
  reports what was there before.
- Projects that cannot be read are said, instead of a blank screen; a picture or cover that cannot
  be read no longer hides the others or shows the previous cover. The desktop application shows a
  project's pictures and sounds only when they are a kind it takes.
- A project renamed with an empty name is refused in the author's language; replacing a chapter
  with a text holding only scenes is no longer offered.
- A chapter added in the project's first language no longer shows "Not written in English yet"
  before its first page (projects saved before keep the mark until a page is added).
- Emptying the storyboard's block page limit, or setting it to 0, no longer breaks the grid's
  blocks or the stored settings.
- The preview's settings no longer offer "this game's own settings", which only Datajack has.
- In French, « Utiliser l’histoire d’exemple » loads a French sample story, and a file that is not
  a Word document, a card edited that left its chapter, and a backup that cannot be read are said
  in French.

### Datajack
- On the desktop, a game's progress that cannot be read from the disk is left as it is: a
  progress file is not merged into it, a language picked is not written over it, the game does
  not open, and the library says which game's progress could not be read.
- In French, sentences say « du profil Ana » and « du jeu … », not « de » before a name.
- A refused profile name goes away once another name is typed, and names the profile that has
  it, as that profile writes it.
- Loading a game's progress from a file says on the status line when the browser's storage
  cannot read or keep it.
- On the desktop, a save folder another profile already uses is refused even when written
  differently (a trailing slash, `..`), in the player's language, and a refused profile name
  follows a change of language.
- The profiles screen, the PIN dialog and the PIN notice in the library follow a change of
  language at once, and the French install report says « de Un rêve » for a chapter title starting
  with « Un ».
- Datajack's messages are clearer and read as spoken English: "Couldn’t open…", the steps when a
  PIN is forgotten, what erasing keeps.
- Datajack says why, instead of a blank or silent screen, when its profiles, a save folder or a
  folder choice cannot be read, when a game cannot be removed or its saves or progress erased, and
  when the browser refuses or fails to store a game. When the library cannot be read, it says so,
  not that a game could not be stored. A language picked for a game that could not be kept goes back
  to the one before, and says so.
- Importing a profile whose settings or PIN the browser refuses to store is rolled back, with a
  sentence saying so, never leaving an unlocked profile.

### Samples
- **The Candlewick Undercroft**, a new sample in English and French: a dungeon crawl in the manner
  of the old console role-playing games. Three adventurers shown as cards with their health: Wren
  the chandler's apprentice, Bryn the young watchwoman, and Garran, the retired sergeant who trained
  her (a heavy war-axe, binding wounds); Corin the lamplighter, found wrapped in moth silk down a
  dead-end corridor, may join as a fourth, with his pole and flasks of lamp oil that set the wax
  foes burning; Candlewick Lane above, a street of three buildings (a chandlery giving the quest and
  candles, an inn to rest, the door down); two floors below, walls of brick then old stone, each
  with corridors and a room, walked by the light of a candle that burns with every step and lights
  less and less far. Wandering rats and moths on the way, a moth in a room and the Moth Mother in
  her chamber: fights inside the view, in which each member picks a move from buttons that stay,
  then its target on the foes' cards (`[foes]`, `[choice: Action on foes]`, Back to back out), the
  quickest acting first (`[sort]`), the struck card shaking and flashing, and moth dust hazing the
  poisoned. A carved door asks a riddle, a rotten floor drops the party into a chamber, and a party
  that falls wakes at the inn. The party's cards stand beside the view; Enter or the Menu button
  makes camp, where jars of salve found on the way are shared, the party is looked over full screen
  and the square looked around. Each floor is named over the message box, in French too. Its
  pictures and sounds are made by `scripts/samples/candlewick_assets.py`, its foes breathing and
  flapping in a loop. Needs Datajack 3.13.
- **The Candlewick's music**, original and in the manner of the 16-bit role-playing games: a cheerful
  town theme for the lane, a curious loop for the undercroft and a tenser one for the deep, a driving
  fight theme, a bigger one for the Moth Mother, and short pieces for a won fight, a night at the inn
  and a fallen party; its steps are silent. The **Cellar** walks to a short loop of its own, its steps
  silent too. Each tune is
  written bar by bar as a score (`scripts/samples/candlewick_music.py`) and played by
  `scripts/samples/sample_music.py`: a pulse lead with a little vibrato, a counter-melody, a pad, a
  triangle bass and noise drums, with an echo and a small room, its loops joining without a gap.
- **Sakura Week** in French too: its whole story, the players picking the language on the game's
  card. Its Journal names the bonds in French too (*Complicité avec Mika*…), and the Candlewick's
  foes have French words for `{Foe}`. Each scene names its place over the text box, in each
  language's own words.
- The samples shelf of Datajack and Cyberdeck's samples list describe Sakura Week and The Candlewick
  Undercroft in French when the application speaks French, the latter as *Les Caves de la ruelle des
  Mèches*; the other samples keep their English words. A project made from a sample keeps its English name,
  and its French name and description for the library card.
- The release's downloads hold The Candlewick Undercroft (`Cyberdeck-3.13.0-sample-candlewick-undercroft.zip`),
  and Sakura Week's French text beside its English one.
- Minesweeper's introduction names the long press that flags a cell on a touch screen.
- **Riddles**, a new minigame: a sphinx's two riddles, answered in your own words and retried in a
  loop, and a pass code that opens the gate once in a later game.
- Minesweeper's cells touch, and the board it closes on says to pick any cell to go on.
- Blackjack: a 21 of three cards loses to the dealer's blackjack, as the rules now say.
- Virtual pet: after a nap, Pip wakes up on screen before saying it is wide awake.
- Sakura Week: Mochi meows in each of her moments, and a chapter no longer opens on a second of
  black screen before its text.
- In Knee-Deep, the foe's gauge drops on the page telling of your hit, and King Fungus's gauge
  rises on the page where his spores refresh him, not one page later.
- More in Knee-Deep:
  - The curiosity shelf never offers a keepsake already in the bag, such as the cat's portrait.
  - A night on the cot in Grizelda's back room, 10 gold, puts a new bargain on the curiosity shelf
    by morning, without a trip down the Delve.
  - Every roll says the total against what it needed, fleeing, talking a foe round and the wishing
    well among them, and every change of health or gold plays its sound.
  - What the hero cannot afford, Grizelda and Barnaby turn down in their own words; anywhere else,
    it is not offered.
  - Blessings raise the hero's inspiration, never lower it. The bard paid 5 gold gives 4 rolls,
    Saint Gravel's second wink, for 20 gold, gives 6, and the bookshelf 3; their words say so.
  - A game saved before this version keeps all its values.

## 3.12.0 — 2026-12-01

### Both applications
- An Interface size setting, at 100, 125 or 150 %, draws the text box, menu, choices, gauges and
  panels larger, while the pictures keep the stage. Text size stays beside it: the text is drawn at
  the larger of the two, as the setting's line says.
- A Menu buttons setting keeps the menu's buttons always shown, folded and unfolded by hand with
  ☰ (or B), or shown when needed, folding again once one is used or the story moves on. Their
  keys work all the same, and ☰ lights up while auto mode or skipping runs. Folded, the menu
  leaves its room to the gauges.
- A grid keeps clear of the gauges.
- A gauge is as wide as its name needs, from a width growing with the text, up to half the stage;
  a longer name ends with an ellipsis.
- Auto mode holds at a choice or a question and goes on once it is answered; only the end of the
  game or an input on a page stops it.
- Esc appears on the buttons only with *Show the keys on the buttons*, the setting formerly named
  *Show the keys on the menu's buttons*.

### Datajack
- A game's own settings are set aside, not forgotten, while it uses the profile's: chosen again,
  they come back.
- The settings screen fills the window, and its settings scroll from anywhere out to the screen's
  right edge.

## 3.11.0 — 2026-12-01

### Datajack
- The library shows its games as square cards in a grid. A click, Enter or Space on a card unfolds
  the game's card below its row, with Continue, New game and its other buttons; Escape folds it
  back. The grid is a single stop for Tab, the arrow keys, Home and End moving from card to card.
- A game without a cover, such as Rock, paper, scissors, shows its initial in the colours of the
  Appearance chosen, as on the samples shelf.

### Samples
- Battle: the quicker creature moves first, and each turn says which: Pyrrup before anyone,
  Fernling after everyone, yours first between two of a kind. A guard lasts until its creature acts
  again. Easier, and as fair for all three: Pyrrup has 37 HP and Fernling 43 (Ripplet still 40), a
  rest between gauntlet rounds heals 25 HP, and the gauntlet starts with 2 potions, as a duel does.
- Battle: Ripplet's tail stays in the picture when it is hit or faints, flicking up.
- Battle: a duel's foe is one not fought yet, until you have fought all three.
- Virtual pet: the time away counts from your last move in the game, or from leaving it. Continuing to its end screen,
  then starting a new game, no longer counts as a visit.

## 3.10.0 — 2026-11-24

### Cyberdeck
- The desktop application carries the guide: its About panel opens that copy in the system's
  browser, without an Internet connection. The guide's list of samples to download says it is
  online, for the latest version.
- An empty story level's "Or start without a text" begins with a capital, after a full stop.

### Datajack
- The About panel is for players: no links for authors, and, in the desktop application and the
  files opened in a browser (neither updates itself), one link, *Download the latest Datajack*,
  where a game asking for a newer Datajack sends them. Online or installed, it has no link.
- Installing an update names untitled chapters in the player's language and counts them: "added
  2 untitled chapters", « ajout de 2 chapitres sans titre ».

### Samples
- Knee-Deep's hero tips over on falling, to a boss too, and springs back up in the tavern
  whichever way the rescue comes.

### Both applications
- Save, Load and the map have keys: K, D and M, each closing what it opens, as L, J and O do. A
  new Accessibility setting, *Show the keys on the menu's buttons*, writes each button's first key
  beside its name.
- Keys follow the player's keyboard layout where the browser tells it (Chromium and the desktop
  applications): the default letters move to the keys printing them (on AZERTY, Auto mode is the
  key printed A) and keys are named as printed. Actions still on the US defaults of an earlier
  version move to the player's keyboard once; keys the player chose stay where they are, and a
  new default key another action already holds is left to it. Elsewhere, Settings says that keys
  are named as on a US keyboard.
- Keys act alone: with Ctrl, Alt or ⌘ held, they stay the browser's or the system's shortcuts
  (Ctrl+D bookmarks the page again). A key held down repeats only moving on and going back, so a
  panel or a mode no longer flickers on and off.
- The menu wraps onto a second row rather than leaving the stage when its buttons are long, in
  French or with long key names. Controls lists the actions in the menu's order.
- At the end of a game, Save does nothing (Load still works); while the end screen asks about a new
  game, other keys wait for the answer.

### Samples
- The mini games and Knee-Deep are in game mode from their first page: their introductions cannot
  be undone, saved or loaded, and their opening choices (Blackjack's rules and shoe, Knee-Deep's
  mode) are no longer points on the map.

## 3.8.1 — 2026-11-20

### Samples
- Knee-Deep: the Champion's Feast is on Barnaby's menu after any ending, game over included
  (Sightseeing aside); it no longer asks for a game without a single rescue.
- Battle: Rei's creature stands on its own platform again, at the back of the arena.

## 3.8.0 — 2026-11-20

### Both applications
- The end screen offers **New game**, first among its buttons: the story starts again from its
  first page, lasting values carried over, as from the library. It is one Tab away (not focused on
  arrival, so the key that read the last page cannot start a new game by accident), and always asks
  first: the autosave it replaces is where players come back to the end, or where the next
  chapters pick up a story to be continued. The question takes the focus on Cancel, which reads it
  out; Escape or Cancel puts it away and gives the focus back to New game.
- The player's panels take the keyboard focus as they open: the log on its list, where Space or
  Enter goes back nowhere, the first ↑, Home or End entering its lines and ↑/↓, Page Up/Down and
  Home/End moving from line to line, one Tab from Close; Save and Load on their first slot; the
  journal, the settings and full-screen text scroll with the arrows at once. Keys used in a panel
  stay the panel's, never acting on the story behind it, and Escape closes the state panel while it
  has the focus. Closing a panel opened by keyboard gives the focus back to its button; after a
  click, Space reads on as before.
- The map turns like a book's pages: Ctrl+→ (⌘+→ on a Mac), or the › strip at its edge, brings the last column in
  view to the left, so that every line can still be followed; Ctrl+← goes back, Ctrl+↑/↓ do the
  same by rows, taking the focus to the first card of the new page. Home and End go to the map's
  start and its last column.
- The map works from the keyboard: it opens with the focus on the card reached last, the arrows go
  from card to card, Tab goes through the card's buttons (its options' ▶ first), Enter plays from
  the card, and Escape closes the map from anywhere on it, as its close button says.
- For screen readers and the keyboard: full-screen text and the journal's entries have names; in
  Datajack's gallery, a locked illustration reads as one, and the illustration shown takes the focus
  and gives it back to its tile; in Cyberdeck, the question about unsaved changes focuses the first
  button that can be pressed, and Escape keeps editing.
- Scrollbars look the same everywhere: thin, tinted with the look's accent, stronger under the
  pointer. The stage and the map keep a light one over their dark screens, whatever the look.

### Datajack
- The library keeps its top buttons and the profile line on the right. In French, when they do not
  fit on one row, the profile line moves whole to a row of its own, rather than being left
  stranded at the bottom left. A long profile name wraps within a phone's screen.

### Knee-Deep
- Every new game first asks how to play: **the adventure**, as before, or **sightseeing**, for
  players who only want to see what the game holds: 2000 gold to spend, and the Rescue Gnomes
  carry you home for free, as often as it takes (no stamp, no gold lost, no *Gnomes Have a Policy*
  ending). Endings, trophies and blessings count as usual; a sightseeing game's gold does not carry
  over to the next game, and a boss beaten at level 1 is only recorded in the adventure.
- Barnaby's kitchen gains **the Champion's Feast**, 100 gold for three levels at once, once a
  game. It is on the menu for heroes who once reached an ending, the bakery aside, in the
  adventure without a single rescue.
- Every cheese brought home now also earns a **discount at Grizelda's**, 10% a cheese up to 30%,
  on everything she sells but the day's bargain and the humble hat. The Mayor mentions it, and
  Grizelda says so when you come in.

## 3.7.1 — 2026-11-19

### Both applications
- A splash screen, the application's icon and name, shows from the moment the page opens, while it
  loads: on a phone, the installed application no longer stays on a black screen for a while
  before its first screen appears. Datajack keeps it until its profiles are ready. Should the application
  fail to start, a line asking to reload the page appears after 15 seconds.
- Appearance: the plain box under the text now follows the text's colour, dark under light text and
  light under dark text, and goes as far as the text and the titles need to read (4.5:1). White text
  on a bright background no longer gets a near-white box.

### Knee-Deep
- Helping Sir Lorimer out of his tunnel takes a total of 8 or more to earn the potion, and says so;
  a lower total gets you sat on, for 2 damage. Any roll used to earn it.
- Backing away from Great-Uncle Flint leaves him in the Bedrock: he no longer follows you back to
  town, and the Bucket brings you back down to his floor whenever you like.
- Great-Uncle Flint is now the hardest fight of the Deep Delve, as the last boss should be: he
  was weaker than Gristle Goldgrin there (180 HP rather than 110, harder to hit, and he hits
  harder), and he warns you to bring potions before you choose to fight.
- In the *Long Overdue* ending, RENEWED is stamped on the side of the cheese wheel, inside its frame,
  rather than floating over the edge of the wheel.

## 3.7.0 — 2026-11-19

### Both applications
- `[shown while not zero: Inspired, Luck]` shows a counter in the players' journal only while it
  is not 0: a buff counting down, a bonus not yet earned. In the Index, a counter's *In the
  players' journal* menu offers it as **while not 0**. A story that uses it needs Datajack 3.7: the
  story format is now 3.7, its number matching the applications' again.
- `middle` beside a position is now the depth: `[move: marie 18% middle]` brings a character back
  from near or far. Alone, `middle` still means the centre, as before.
- A character drawn full body grows and shrinks around its feet, the lowest drawn line of its
  picture, when it comes nearer or goes farther: a picture with empty space under the feet no
  longer rises as it steps forward. Save pictures follow.
- An illustration now covers the characters on stage, as it always should have: they were drawn
  over it, unless a tint was on.
- `[transition: fade]`, `black` and `white` animate again, over the time asked for: a background
  change used to cut, or blink to black for a moment.
- A background change without a transition is a clean cut: the old background no longer lingers for
  a moment behind the new one, showing through while its picture is still loading.
- After `[fade out]`, what the story changes next, a background, a tint, a character, waits until the
  screen is covered, rather than showing while it darkens.

### Cyberdeck
- The import warns about a comma in a decision's value: tags read commas as spaces, so
  `The Lost Property, Again` is `The Lost Property Again`.

### Datajack
- A profile can have a **PIN**, a 4-digit code added, changed or removed from its own button next
  to the profile's name (*Add a PIN* until there is one). Entering the profile asks for it, at
  startup too, and so do erasing its saves or progress, and renaming, moving, exporting or removing it. Digits
  can be typed or tapped on large keys; after five wrong tries in a row, Datajack waits 30 seconds,
  then longer with each further one. A lock against other players, not against the browser's
  developer tools: a forgotten PIN cannot be recovered in Datajack, and *Forgot the PIN?* says what
  can be done.
- Each profile has its own **library**: games added, updated or removed in one profile leave the
  others alone, and a profile keeps the version it chose until it updates. Pictures and sounds two
  profiles share are stored once. Games installed before go into every profile.
- *Switch profile* now logs off: the next start shows the profiles instead of opening the last
  player's profile again.
- **Export to a file** saves a profile as one file (its games, saves, progress, settings, look,
  language and PIN), and **Import a profile** brings it back, on this device or another. An import
  always adds a new profile, never merging into or replacing one already there: when its name is
  taken, it offers the next free one, such as *Pascal 2*. The file is not encrypted; a zip locked
  with a password, a profile's or a game's, is refused with how to unlock it.
- Online, the note that a browser may erase what Datajack keeps now suggests exporting the profile.
- Removing a profile says its games go with it, and suggests exporting it first. *Erase what
  Datajack keeps…* in the library is now *Erase your games and saves…*.
- In French, the built-in games are now **Échantillons**.

### Samples
- **Sakura Week**: Mika and Mochi no longer stand in front of the pictures that already show them,
  nor stand up while the text has them asleep or in your lap.
- **Battle**: the three creatures line up on the stage, each named, to pick your partner; the one
  picked steps forward, the others step back, and you team up with it or see the others again.
- **Knee-Deep** grows:
  - The journal shows your to-hit and armour, your blessings (each saying what it gives), and
    Inspired and Luck while you have them.
  - Barnaby's kitchen is cheaper (the pie 15 gold, the rock cake 20), so a newcomer can afford a
    meal on the first day, and his bar pours **Anvil Ale**: two more on your next three rolls.
  - Grizelda sells a **Humble hat** that stops XP, for those who want to beat the bosses at
    level 1. The journal keeps which ones you have.
  - A new odd encounter, **the Lost Property**: a heap of everything ever dropped down the Delve,
    which cannot be talked to or run from. Slip past, or beat it for gold and plenty of XP; the
    first win ever earns Saint Gravel's thanks. Each win makes it come back bigger for the rest
    of the adventure, with a new name and entrance: a little more health, gold and XP every time,
    and now and then one more to its armour, to-hit and damage.
  - **The Deep Delve**: once you have won the cheese back, a new poster in the tavern offers a
    harder adventure with a sixth floor, someone even older than Ember, and a seventh ending.
  - A first game left before any ending now starts again with a short "back again" opening
    rather than the newcomer's introduction.
  - A game saved with Knee-Deep 3.6 keeps its to-hit and armour, now named *To hit* and *Armour
    class* in the journal.

## 3.6.3 — 2026-11-18

### Both applications
- The French interface has been rewritten throughout to read like natural French software, in
  Cyberdeck, Datajack and the player. Some English messages that were too terse to be clear were
  reworded too.

### Samples
- Every sample was proofread. **Blackjack** now explains the rules as the game plays them: a win
  pays as much as you bet, and a blackjack counts only on your first two cards. In **Sakura Week**,
  Hayashi's words on the porch now match how you liked her dango. The rest are small fixes to wording
  and grammar in Knee-Deep, Sakura Week and the minigames.

## 3.6.2 — 2026-11-17

### Both applications
- Online, a sample that cannot be loaded because the page is still an older version (kept on the
  device, while the site only has the latest version's samples) now says it comes with the new
  version, with a Reload button beside it. The page checks for a new version straight away, and
  the new-version bar comes back even after *Later*.

## 3.6.1 — 2026-11-17

### Both applications
- The map no longer leaves a point on its own when the player goes back a page after picking an
  option (the left arrow, Backspace, the mouse's back button, or the wheel turned up): the next
  choice is still joined to the option picked. Only going back to the choice itself undoes the pick.

### Samples
- **Knee-Deep** keeps more from one playthrough to the next. A boss beaten once gives its reward at
  the start of every later game: King Fungus's crown (+10 HP), Sir Rattlebones' shield (+1 armour)
  and a fresh golden parachute. So do the blessings marked "for good": the wishing well's 4 HP, the
  humming mushroom's 3 HP and Saint Gravel's wink (+1 on every swing); met again, they give
  something else instead of stacking. Barnaby's cellar now keeps the keepsake until the next ending,
  so quitting a game half-way no longer loses it, and choosing it offers **Back to the shelves**,
  each fighting item saying what it does.
- **Knee-Deep**'s next game starts with some of the last one's gold: half of it after an ending
  (Barnaby kept it behind the bar; the council borrowed the rest for bunting), a quarter after the
  Rescue Gnomes' policy or a game left unfinished.

## 3.6.0 — 2026-11-17

### Both applications
- The samples are built in, with nothing to download. **Datajack**'s library has a **Samples**
  shelf: each sample with its cover and description, **Add to library** to install it (nothing is
  installed until then), **In your library** once it is, and **Update** when the sample built into
  Datajack differs from the one added; saves are kept, and the sample is played from its own card
  like any game. **Cyberdeck**'s projects screen has **New project from a sample**: the sample opens
  as a new project of its own, never replacing or merging into yours; if a project has its name,
  **Open mine** opens it and **Fresh copy** makes *Name (2)*. In the web builds, a sample is fetched
  when picked, and kept for offline use from then on. Each sample's chapters, pages and entries keep
  their identifiers when its text is edited, so a save made before an update still finds its place.

### Datajack
- Each profile has its own **Appearance** and language: a child can play with Playground while a
  parent keeps Dusk. The profiles screen shows those of the profile played last, and no longer
  offers **Appearance**; its language menu still works before anyone is chosen. Existing profiles
  start with the look and language chosen until now, and so do new ones.

### Samples
- **Knee-Deep** carries something over from one playthrough to the next: a keepsake left in
  Barnaby's cellar, a bigger starting purse for every cheese returned, free meals for the hero, a
  Gold Card from the Rescue Gnomes for their best customer, trophies on the tavern wall, and a
  Mayor and a dragon who remember how the last game ended.
- Grizelda's curiosity shelf has a new bargain after every trip, one of nineteen: mostly cheap and
  silly, a few modestly useful.
- Three optional bosses for strong heroes, behind WANTED posters on the landings of floors 2, 3
  and 4: King Fungus the Fourth, Sir Rattlebones the Undefeated and Gristle Goldgrin, Chief
  Executive Goblin, each with a reward and a trophy.
- Barnaby's kitchen serves one treat at a time, good until the gnomes carry the hero home: a
  Quickstout that sometimes lets the hero act twice, a meat pie for harder hits, or a rock cake
  for a harder skin. Beating a boss again while carrying its trophy gives a hearty meal and a
  laugh instead of a second trophy.
- **Sakura Week**'s pictures are drawings (SVG) instead of PNG: as before on screen, sharp at any
  size, and its files shrink from 7.1 MB to 560 KB.

## 3.5.1 — 2026-11-17

### Both applications
- The About panel reads more easily, in English and French: how the application runs and where its
  data stays on two short lines, the install help as one line per browser, and plainer wording for
  the license and for the note that a browser may erase the data.

### Documentation
- The guide has a section on the logic itself, *Thinking it through*: a decision not made yet,
  how `and` and `or` combine (and without brackets), the order of `[else if]` tests, and a way out
  of every loop.

## 3.5.0 — 2026-11-17

### Both applications
- Three more **Appearance** presets: **Playground**, bright and sunny, for children (a sky, sun,
  mint and candy gradient under a white box, wide letters); **Forest**, dark green; **Ocean**, deep
  blue.

## 3.4.2 — 2026-11-16

### Both applications
- The **Look** setting is now called **Appearance**, the usual word, as in French.
- The map of what was played keeps every place an option led to: the same option leading to
  different points on different playthroughs (Sakura Week's Tuesday, rainy or not after the same
  afternoon) no longer leaves the earlier one with nothing leading to it.

## 3.4.1 — 2026-11-16

### Both applications
- Online, the site's root opens Datajack straight away, with no landing page: players needn't know
  Cyberdeck. Cyberdeck and the guide keep their addresses, given in the README.
- How to install the web builds, browser by browser, in the About panel of a web page, the guide and
  the README: Firefox on a computer installs no web page, and installing from a private window
  brings none of its data along.

### Samples
- **Knee-Deep**, a comic dungeon crawl: a tiny dwarf, a town to come back to, five floors of rooms
  drawn at random behind doors that hint at what they hold, fights decided by a twenty-sided die,
  chests picked from a grid, eighteen odd encounters, five endings. Its pictures, music and sounds
  are made by code (`scripts/samples/knee_deep_assets.py`). Also a download of its own beside each
  release.
- **Sakura Week** redrawn in a late-2000s chibi style, its pictures now made by code too
  (`scripts/samples/sakura_week_assets.py`).
- Every sample is online beside the applications, its text and its files linked from the guide.

## 3.4.0 — 2026-11-16

### Both applications
- A **Look** setting for Cyberdeck's and Datajack's own screens: a preset (Cyberpunk, the default,
  Graphite, Paper, Dusk, High contrast), or each part in depth: the background as one colour or a
  gradient from four corners, the font and its colour, the borders' colour and kind. A box under the
  text keeps it readable over any background, dark or light as the background is, and the setting
  shows the text's contrast, warning below 4.5:1, and the borders', warning below 3:1. The look is the application's alone: games, the
  preview, their settings and map keep the look their author gave them.
- The version at the foot of each first screen, with an **About** panel: version, how the
  application runs (desktop, files, web page or installed), licence, links to the guide and the
  repository.
- Online at https://pnguyen9.github.io/Cyberdeck/, both applications and the guide, published on
  each release. Online, the applications say that a browser may erase what a site keeps, and what to
  export to keep it safe.
- The web builds are installable (progressive web apps): they open offline once visited, and offer
  to reload when a newer version is online. Not in the desktop or double-click builds. Every web
  build uses relative paths, so it works from any folder of a web host.

### Datajack, the player
- Touch screens: a tap moves on, a long press hides the text (or marks a tile on a game board that
  marks), swiping right goes back and swiping left moves on. Keyboard and mouse play is unchanged.
- On phones and tablets, Datajack asks to turn the device sideways and offers full screen, locking
  the orientation where the browser allows it. The leave button's label, shown on hover with a
  mouse, is always shown on screens without one; a map point's journal is behind an **i** button.
- The map says which option each line follows: where a choice branches, each line carries the
  option's text (or its value, when the text is long) as it leaves the point, here and in
  Cyberdeck's preview. Lines no longer run through points: one with a choice in its way steps down
  below the row, runs under it and comes back up. The columns are wider apart to make room.

## 3.3.0 — 2026-11-11

### Stories
- `[gauge: HP / {MaxHP} bottom right numbers = {Hero}]`: a counter shown as a bar in a corner of the
  stage, out of a number or of another counter, sliding as the counter changes. Green, gold then red
  as it empties, or a colour of its own; its numbers if wished; named after `=`, values allowed.
  `[gauge: HP none]` takes it away, `[gauge: none]` every bar. Saves keep the bars. The bottom
  corners stay above the row of buttons, however large the text. Stories that use it need
  Datajack 3.3 (format 3.3).
- `[choice: Move below]`: the options side by side along the bottom of the stage, where the text box
  stands, leaving the pictures in view: a row of up to three, two by two for four, then three or four
  columns; options too many for the place scroll, none out of reach. A decision whose own name ends
  in *below* keeps it. Needs Datajack 3.3.

### Datajack, the player
- A picture shown for the first time no longer blinks: the pictures of the next stops are made ready
  while the current one is read, and a new expression replaces the one before only once it can be
  drawn, the old one staying until then.
- The map no longer starts a new point, alone at its left, when a game resumes at a choice reached
  just after an `[unset]`, as Sakura Week's first stop of each afternoon: closing the map, or playing
  from one of its points, did so. Points recorded before are joined.

### Samples
- **Battle**, a sixth mini game: one duel, or three foes in a row; three creatures, fire beating leaf,
  leaf water, water fire; strike, special move, guard or potion each turn, both creatures' HP as
  gauges and the moves along the bottom.

### Cyberdeck, the editor
- `[gauge]` and `below` are suggested while typing, each word of a gauge once and never two corners
  at odds; `[gauge]` is in Insert tag; a mistake in a gauge is named, a maximum or a word not
  understood; the Index lists the counters a gauge shows and the names in its label; the storyboard
  and the text export write them as typed.
- The preview's way back to the project is an arrow until pointed at, hiding less of the stage's
  corner.

## 3.2.1 — 2026-11-11

### Stories
- A list's size compared with a counter, `[if: Cards size < {Cut}]`, compares with what the counter
  holds: it was read as 0, so the test never held. Games using it need Datajack 3.2.1 to play it
  right; older ones still read 0.

### Datajack, the player
- Playing from a point of the map keeps the lasting values as the profile holds them now, the
  blackjack's money: it brought back what they held then, taking back what was won since or giving
  back what was lost.
- The map no longer tells points apart by lasting values: a second game begun with more money is
  the same choice, not a second start. Points recorded before are joined when the values match.

### Samples
- Blackjack's shoe is filled again between hands once a quarter is left, never during one: a card
  could show twice on the table, as two nines of hearts, with a single deck.
- Blackjack: five cards without going over 21 win at once, a five-card Charlie, rather than a sixth
  card drawn out of sight; the dealer's sixth to ninth cards fan out over the right of the hand.

### Cyberdeck, the editor
- The preview offers its map from the first page: before any choice is played, it opens on *Every
  path*; it waited for a choice to be reached.
- *Every path*: an option only other values open, as Sakura Week's evening with Sota, Hayashi, the
  cat or everyone, has its own ▶ that previews from a path where it is offered; *Play from here*
  offered only what the first path to the point could pick.
- *Every path*: a choice a loop asks again, the afternoon's second stop, is drawn after the first,
  with what its scenes ask; lines went back to the first, and an option leading elsewhere on another
  path left the choices it reached alone, unlinked.

## 3.2.0 — 2026-11-11

### Stories
- `[game mode]` … `[game mode: off]`: a part played as a game, where players cannot go back, save
  or load, so that a card drawn or a mine opened cannot be undone; the log and the journal can still
  be read. Its choices make no points on the map, which goes from the choice before it to the one
  after. Cyberdeck's preview lets the author go back anyway. Stories that use it need Datajack 3.2
  (format 3.2).
- `[no going back]` … `[no going back: off]`: a part played forward only, for a story whose choices
  are final: the same lock, its choices still points of the map, shown without *Play from here*.
- `: until an ending`, for either: the lock lifts once the player has reached an ending of the game.
- A grid's caption: a line under it, `> {Left} cells left to open`, shown in the text box while the
  grid waits, its values filled in each time.
- A grid that marks too, `, marking Flag`: a right click or F on a tile gives its number to `Flag`
  rather than to the picking counter. Players change those inputs in the settings, *Mark a tile of a
  game board*; elsewhere, F and the right click still go full screen and hide the text.
- `now`, the player's clock in seconds, beside `hour`, `weekday` and `time away`: a story keeps it
  when something starts and takes it away at the end, to time the player.

### Datajack, the player
- A game's own settings, from its card or its settings in the game: the profile's until the player
  chooses *its own*, starting from them, then changed for that game alone; back to the profile's,
  they are forgotten.
- Each game's card can erase that game's progress alone, its saves alone, or both, the game staying
  installed; *Erase what Datajack keeps…* still erases every game at once.
- A game removed can be installed again from the same file: picking it again did nothing.
- A timed choice goes on from the time it had left once a panel opened over it is closed: the log,
  the settings or the journal gave it the whole time again.
- An animated picture plays from its start each time it is shown, in Firefox too, which played it
  once per page and then showed its last frame: the stage now plays it frame by frame itself, for
  characters, backgrounds, illustrations and a grid's tiles, and so does the gallery, enlarged.
  Players who ask for less motion see where it ends at once.
- *Motion*, in the accessibility settings: less motion, as the system asks unless the player
  chooses, stands animated pictures still, changes pictures without turning, keeps the stage from
  shaking and softens flashes; a game's gallery follows it too.
- Hovering a choice on the map tells what the journal showed when it was reached.
- Paths reaching a choice with different stages, a scene having left a character on it, are one
  point of the map; points recorded before keep their place.
- The map records an option as soon as it is picked, and links it to the next choice even when the
  game was left, or the map opened, in between: it kept points with nothing picked, and lines missing.
- The map shows each option with the values of its moment, `Everything: 1,000.00 dollars`, rather
  than as written, `Everything: {Money} dollars`.

### Cyberdeck, the editor
- The preview's map shows *Every path* too, explored from the story itself, every option of every
  choice taken from the start, and the choices and endings only some values open searched for, the
  paths nearest to those values first: Sakura Week's six endings are all on it. Each point tells all
  its values; and the preview's Skip passes any text, read or not.
- The preview has the map, as Datajack shows players theirs: the routes its previews explored,
  previewing from any point, `[no going back]` or not.
- Upper-body characters, as most Japanese visual novels draw them, chosen in Cast & files for the
  project or for one character: drawn taller than the stage, whatever the file's size, the head near
  its top and the rest past its bottom; `near` zooms on the face, `far` shrinks from the bottom of
  the stage. Games that use it need Datajack 3.2.
- From a `[play]` to its scene and back: the play's panel opens the scene, and a scene's board says
  where it is played from, each a link to that `[play]`.
- A choice of many options keeps its card readable in the storyboard grid: the first options and how
  many more, rather than every line squeezed into the card.
- Each project can erase the progress of its previews alone, their saves alone, or both.
- A picture named `cover`, dropped in Cast & files alone or in a zip, becomes the game's cover when
  it has none: the samples' zips set their covers by themselves.
- An exported game carries the pictures of a grid's tiles: Pairs and Minesweeper, exported, showed
  their tiles without pictures, no tag naming them.

### Samples
- The mini games are played in game mode, from their first round.
- Minesweeper flags cells: a right click or F, picking then leaving them closed.
- Blackjack deals from a real shoe of 1, 2, 4, 6 or 8 decks, a list of the cards left, shuffled again
  when a quarter is left.
- Minesweeper tells the cells left to open under the board, the seconds a board cleared took, and
  keeps each level's best time, in the journal.

## 3.1.0 — 2026-11-10

### Stories
- A picture turns over, as a card does: `[card: {Hole} flip]` narrows the old picture to its edge,
  then widens the new one from it, in 0.4 s unless told (`flip 0.6s`), holding the text with `wait`.
  Players who ask for less motion see it change at once. Stories that use it need Datajack 3.1
  (format 3.1).
- `[wait]` holds the tags written after it too, before the text and inside it: `[card: back]
  [wait: 0.3] [card: ace]` shows the back, then the ace. Before, they all played at once and only
  the text waited.

### Datajack, the player
- The options of a choice share one width, the widest one's: a long option no longer stands out
  wider than the others.

### Cyberdeck, the editor
- After a picture's name in a tag, the suggestions offer `flip`, then `wait`.

### Samples
- Blackjack turns the dealer's hidden card over, rather than showing it face up at once.
- A short example in the guide, `docs/guide/examples/falling/`: a character falls, an animated WebP
  that plays once, each time it is shown, `[wait]` letting it finish before the next picture.

## 3.0.0 — 2026-11-10

### Datajack, the player
- Settings scroll when a category is taller than the screen: in Datajack, the language, last of the
  General settings, was out of reach.
- *Erase what Datajack keeps…*, below the games, removes every game, and if wished the profile's
  saves and progress (removing games alone keeps them, for when the games come back).
- The map tells paths apart by fewer values: only those that can still change what follows, tested
  ahead before the story gives them again. A number drawn just before each test of it, or a choice
  given again each round of a loop, no longer makes new points (progress recorded before keeps its
  points). Its lines cross less: each column is ordered after what leads to it and what it leads to,
  each point's lines leaving in the order of its options.
- *Progress to a file*, on a game's card, writes its progress (endings, map, gallery, read pages,
  lasting values) to carry to another computer or build; *Load a save or progress…* joins it to what
  the profile had reached.
- **Settings** in the library opens the profile's settings without starting a game: players find the
  accessibility settings before they need them.
- Settings, Accessibility: the name over the text box slides to the character speaking, as before,
  jumps there, or stays put at the left, middle or right, for players whom the moving name
  distracts. It no longer slides for players whose system asks for less motion.
- A game exported with only some of its chapters, played to the last one installed, says *To be
  continued…* rather than *The end.*, and the map no longer shows an end there: once the rest of the
  game is installed, the choice before links to what follows.
- `[to be continued: …]` gives the words of that moment, for the whole story or for a route: the last
  one passed counts. Stories that use it need Datajack 2.1 (format 2.1).

### Stories
- Counters with decimals: `[counter: Money = 1000.00]` counts in hundredths, exactly, and shows its
  number as the game's language writes numbers (`1,000.50`, `1 000,50`).
- `[ask number: Bet = 10, from 1 to {Money}]` asks the player for a number: the field takes a comma
  or a point, says what it understood, and refuses, saying why, a number out of bounds or with too
  many decimals.
- The player's clock, with nothing to declare: `hour` (0 to 23), `weekday` (1 for Monday to 7 for
  Sunday) and `time away` (minutes since the profile last played), tested and shown as counters.
- A picture named by a decision's value, `[enter: card1 {Card}]`, `[bg: {Place}]`: the one named like
  the value it holds as the tag plays, with no branch.
- `[set: Drawn = random not in Dealt]` draws a value of a decision, leaving out those another holds;
  `[set: Dealt = {Drawn}]` gives a decision the value named like another's.
- `[character: card1 = card]`: a character showing another's pictures.
- A counter counting with another: `[add: Money -{Bet}]`, `[add: Money {Bet} * 2.5]`,
  `[set: Score = {Points}]`, `[if: Money >= {Bet}]`.
- All of these need Datajack 2.1 (format 2.1).
- **Lists** (format 3.0): `[list: Board = 16 × none]`, places given, tested and shown by a number or
  a counter, `[add]` and `[take]` as a queue, `[shuffle]`, kept by saves.
- **A grid of picture buttons**, `[choice: Cell grid 4 × 4 from Shown with tile]`: each tile the
  picture its list's place names; the arrows and Enter, or the mouse, pick one.

### Cyberdeck, the editor
- The preview's **State** panel changes values by hand: decisions, counters, names, and memories and
  endings seen, which no single playthrough could give, to try a branch without playing to it.
- A **Text** view in the storyboard, beside Grid, Tree and Graph: the chapter, or the block opened,
  as the text it imports from, edited like a document and saved in place; pages and choices left as
  they were keep their identifiers, so that saves on them still resume there.
- *Restore a backup or a game…* makes a project again from a game exported, for an author who lost
  it: under the same identifier, players' saves still knowing the game, with the chapters and files
  the game carried; the chapters it left out are said.
- *Erase what Cyberdeck keeps…*, below the projects, erases the saves and progress of the previews,
  for a story played from a clean start, its lasting values back to what it declares; and if wished,
  every project too (on the desktop, to the system's trash).
- Exporting only some chapters, the author chooses what players see of those left out: their
  titles, only how many there are (the default, the titles giving nothing away), or nothing, the
  game seeming whole, for a story still being written or kept a mystery; the endings only those
  chapters lead to then go uncounted too, until they are installed.
- In the tree view, a long condition wraps inside its box, rather than running out of a pill's round
  ends.

### Samples
- A mini game, rock, paper, scissors, in `docs/sample/minigames/`, its sounds made by code.
- Sakura Week plays each extra scene of a character once before any comes back.
- A fifth mini game, Minesweeper: three levels or a board of one's own, the first cell never a
  mine, empty areas opened in turn; the grid sized by counters, `grid {Columns} × {Rows}`.
- A fourth mini game, Pairs: 16 tiles in a grid of picture buttons, the best number of turns kept.
- A third mini game, blackjack: a single deck or a six-deck shoe, bets chosen or typed, hit, stand
  and double down, the dealer's card turned over, cards and music made by code.
- A second mini game, a virtual pet: Pip, cared for or left to live its own life, gladder to see
  players the longer they were away, its pictures and sounds made by code.
- Sakura Week names the coming day at the end of each chapter, for a game exported a day at a time.

## 2.0.3 — 2026-11-06

### Datajack, the player
- *Save to a file*, in the Save panel, downloads the save again: clicking it closed the panel, which
  threw the file away before the browser could download it, so that nothing happened.
- The field for the player's name, and its OK button, glow when focused, rather than showing the
  browser's square ring, whose corners stuck out of the rounded field.
- The key chips of Settings, Controls, are drawn so that Firefox, zoomed and drawing with the
  graphics card, no longer leaves stray lines on them.

### Cyberdeck, the editor
- In the tree view, a column is never narrower than the block it holds: branches of a block inside a
  block no longer run into the next column.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-2.0.3-windows-x64.zip` and `Datajack-2.0.3-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-2.0.3-linux-x64.zip` and `Datajack-2.0.3-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-2.0.3-web.zip` and `Datajack-2.0.3-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-2.0.3-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html` in a browser, or read `docs/guide/guide.md`), the README, these changes
  and the licence.
- `Cyberdeck-2.0.3-sample-sakura-week.zip`: a sample story to try Cyberdeck with. Import
  `sakura-week.txt`, then drop `sakura-week-assets.zip` in Cast & files (and its `cover.png` in
  Details).
- `SHA256SUMS`: the checksum of each download.

## 2.0.2 — 2026-11-06

### Datajack, the player
- Choices with many options fit the screen: from five on, options are drawn closer; a list still too
  long scrolls in its place above the text box, its edges fading where more options lie, reached by
  the keyboard and the wheel. Six options used to run off the top of the screen and under the menu
  buttons.

### Cyberdeck, the editor
- The import points out a choice of more than eight options, which players see in a list that scrolls.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-2.0.2-windows-x64.zip` and `Datajack-2.0.2-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-2.0.2-linux-x64.zip` and `Datajack-2.0.2-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-2.0.2-web.zip` and `Datajack-2.0.2-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-2.0.2-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html` in a browser, or read `docs/guide/guide.md`), the README, these changes
  and the licence.
- `Cyberdeck-2.0.2-sample-sakura-week.zip`: a sample story to try Cyberdeck with. Import
  `sakura-week.txt`, then drop `sakura-week-assets.zip` in Cast & files (and its `cover.png` in
  Details).
- `SHA256SUMS`: the checksum of each download.

## 2.0.1 — 2026-11-06

### Cyberdeck, the editor
- Files are known by their extension, whatever type the browser or the system gives them: `.ogg`
  sounds and music dropped in Cast & files were refused in some browsers, said to have no entry of
  their name. A file of a kind Datajack does not play now says so.
- A `.zip` of files dropped in Cast & files goes in as if unzipped.
- Details says when a cover is far from 16:9, the shape the library shows it in, cutting the rest.
- French wording of 2.0 read again and made clearer, with some English alongside.
- A sample story, *Sakura Week*, with its files and a 16:9 cover, in `docs/sample`.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-2.0.1-windows-x64.zip` and `Datajack-2.0.1-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-2.0.1-linux-x64.zip` and `Datajack-2.0.1-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-2.0.1-web.zip` and `Datajack-2.0.1-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-2.0.1-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html` in a browser, or read `docs/guide/guide.md`), the README, these changes
  and the licence.
- `Cyberdeck-2.0.1-sample-sakura-week.zip`: a sample story to try Cyberdeck with. Import
  `sakura-week.txt`, then drop `sakura-week-assets.zip` in Cast & files (and its `cover.png` in
  Details).
- `SHA256SUMS`: the checksum of each download.

## 2.0.0 — 2026-11-05

A story in several languages, things the profile carries from one playthrough to the next, a journal
for players, and timed choices whose waiting is shown. A major version, because translating works
differently; nothing old stops working: Cyberdeck opens 1.x projects as stories of one language, and a
game of one language that uses none of what is new here keeps opening in Datajack 1.4. Datajack 2.0
reads every 1.x game.

### Cyberdeck, the editor
- Several languages in one game: one story, each language a text laid over it. The language of a text
  is what its first line says, `[import: story fr]`, or what the Import tab picks; chapters correspond
  by their place, scenes by their name, and a chapter a language has no text for yet shows hollow,
  its title standing in. **Story in**, at the top of the project, shows one language at a time, or adds
  one; the Export tab ships the languages that have every chapter chosen. Ending names are translated
  with `[ending: The Empty Room = La Chambre vide]`. Any language, picked by its name or its code;
  lines of languages written without spaces (Chinese, Japanese…) break between words.
- *Copy without the story* is gone: a translation is a language of the same project. A new project no
  longer asks for a language: its first text says it.
- `[forget: …]` takes a memory away, as `[remember]` gives it.
- `[counter lasting: …]` and `[decision lasting: …]`: values the profile keeps into the next
  playthrough.
- `[shown: …]` and `[shown after an ending: …]` choose what players see in their journal; the Index
  writes them too.
- Timed choices: any option may be the one waiting takes, and it is offered as the others.
- Text export may join the pages cut from one paragraph, to read as written (for a translator).

### Datajack, the player
- Plays a game in the language picked on its card, Datajack's own first when the game has it.
- The Journal (J): what the author shows of what the player holds, and the endings reached.
- Timed choices offer the option waiting takes, the time running out along it.
- Carries lasting values into the next playthrough, and forgets what the story forgets.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-2.0.0-windows-x64.zip` and `Datajack-2.0.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-2.0.0-linux-x64.zip` and `Datajack-2.0.0-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-2.0.0-web.zip` and `Datajack-2.0.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-2.0.0-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html` in a browser, or read `docs/guide/guide.md`), the README, these changes
  and the licence.
- `SHA256SUMS`: the checksum of each download.

## 1.4.0 — 2026-11-04

The story as a map, values and chance in the text, the look of the text box, auto mode and save
pictures. Projects of 1.3.0 open as they were; games using what is new here need Datajack 1.4, which
an older one says rather than failing.

### Cyberdeck, the editor
- The story is the storyboard's first level, replacing the Chapters tab: every chapter a card in
  playing order, those under the same `[only if]` framed together as a route, its condition set
  from the panel for one chapter or the whole route. Esc or ↑ Story goes up from a chapter.
- A Graph view draws the whole story as a map: chapters, choices and blocks forking and joining,
  loops, endings, and scenes linked to where they are played. From there, add a branch or an option,
  or move a branch. Usable from the keyboard as from the mouse.
- Blocks are made and edited from the storyboard: B adds an `[if]` written as text, E edits a
  block's own text, conditions and branches included.
- Values in the text: `{Hour}` shows a counter, `{Clues}` a decision's values, as `{Hero}` already
  showed a name; a `{…}` naming nothing known is reported, and `{{` writes a brace.
- Chance: `[set: Weather = random 1 6]` draws a counter's number.
- The text box and the name plate take the styles `text box` and `name plate` (or the classes
  `.text-box` and `.name-plate`), a frame each from `text-box.png` and `name-plate.png`, and each
  character a colour for their name.
- The preview's State button shows the decisions, counters and names on the page shown, what is
  remembered and the endings seen.
- Names nothing uses any more go away by themselves; those keeping a file are offered for removal
  in Cast & files.
- The Index and Cast & files are in folded sections with a filter by kind; the Index shows its
  warnings first, each with what to do, groups each name's places by use, finds values by search,
  and points out a value given but never tested.
- Suggestions add the space that follows; Alt+← and Alt+→ step into a tag beside the caret.
- Removing a chapter or a scene can be undone. The guide gains recipes for bigger stories, and a Markdown version, `docs/guide/guide.md`, readable
  on GitHub.

### Datajack, the player
- Auto mode (A, or Auto ▶): pages move on by themselves, waiting for a voice or for a reading time,
  with a speed of its own in Settings.
- Each save slot shows a picture of the stage as it was saved.
- Shows values and draws numbers in the text, frames and colours the text box and name plates.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-1.4.0-windows-x64.zip` and `Datajack-1.4.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-1.4.0-linux-x64.zip` and `Datajack-1.4.0-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-1.4.0-web.zip` and `Datajack-1.4.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-1.4.0-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html` in a browser, or read `docs/guide/guide.md`), the README, these changes
  and the licence.
- `SHA256SUMS`: the checksum of each download.

## 1.3.0 — 2026-10-28

The player's name, timed choices, accessibility, captions, and a start for translations. Projects of 1.2.0
open as they were; games using names, timed choices or captions need Datajack 1.3, which an older one says
rather than failing.

### Cyberdeck, the editor
- The player's name: `[ask: Hero = Alex]` asks for it, at most 12 characters, and `{Hero}` shows it
  in the text, in options and as a speaker, `— {Hero}: Hi.`; Alex until it is given. Pages are cut
  as if every name were as long as the longest allowed, so that they always fit.
- Timed choices: `[choice: Answer 10s]`, and an option ending with `[timeout]`, never shown, taken
  when time runs out.
- Video captions: a WebVTT file named like its video (`Opening.vtt`), dropped in Cast & files.
- Copy without the story, on the projects screen: a new project with another's files, characters
  and settings and none of its chapters, in a language of its own, to import a translation into.
- Restore as a copy, added in 1.2.0, is gone: a copy of a story is the same text imported under
  another name.

### Datajack, the player
- Asks for names and shows them; times choices with a bar running out.
- Settings has three categories: General, Accessibility and Controls. Accessibility sets the text
  size (the text box growing to hold it), a plainer font, a stronger contrast behind the text,
  pages and options read aloud, choices that wait for the player, even timed ones, and the
  captions of videos.
- Screen readers hear each page whole as it appears, rather than letter by letter as it is typed.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-1.3.0-windows-x64.zip` and `Datajack-1.3.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-1.3.0-linux-x64.zip` and `Datajack-1.3.0-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-1.3.0-web.zip` and `Datajack-1.3.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-1.3.0-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html`), the README, these changes and the licence.
- `SHA256SUMS`: the checksum of each download.

## 1.2.0 — 2026-10-28

Counting, voices and videos. Projects of 1.1.0 open as they were; a game keeps opening in older
Datajacks unless it uses what is new here, which needs Datajack 1.2: an older one says so rather
than failing.

### Cyberdeck, the editor
- Counters: `[counter: Trust = 2]` declares one, `[add: Trust]` or `[add: Trust -1]` changes it,
  `[set: Trust = 0]` gives it a value, and `[if: Trust >= 3]` tests it (`>`, `>=`, `<`, `<=`, `is`,
  `is not`). An `[add]` alone makes a counter starting at 0. Saves keep counters by name, going back
  undoes them, and the storyboard, Definitions and Index show them; typing a tag suggests them.
- Voices: `[voice: marie-01]` plays a line, one of the project's sounds, which stops as the player
  moves on and plays again when they come back to its page.
- Videos: `[video: Opening]` plays a `.webm` or `.mp4` over the whole screen, the text waiting for it;
  moving on passes it. Video files are dropped in Cast & files like the others.
- Restore as a copy: a backup comes back as a new project beside the one it was made from, named
  `… (copy)`.
- Preview from here takes the shortest way to the card.

### Datajack, the player
- Counts a game's counters, speaks its voices and plays its videos, the menus and text hidden and
  the music silent while one plays.
- Settings has a volume for voices; the music volume sets the videos' too.

### Downloads
As before, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-1.2.0-windows-x64.zip` and `Datajack-1.2.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-1.2.0-linux-x64.zip` and `Datajack-1.2.0-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-1.2.0-web.zip` and `Datajack-1.2.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-1.2.0-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html`), the README, these changes and the licence.
- `SHA256SUMS`: the checksum of each download.

## 1.1.0 — 2026-10-28

Quality of life for writing, and more freedom for how a story looks. Nothing written for 1.0.0
changes: projects open as they were, and games keep opening in Datajack 1.0 unless they use the new
style words or fonts below.

### Cyberdeck, the editor
- A story needs no text to start from: Start without a text, on a new project, opens an empty
  chapter in the storyboard; New chapter and New scene, in Chapters, add more.
- Nothing written is lost unasked: opening another card, another chapter or another tab, or
  pressing Esc, while a page has unsaved changes asks to save, discard or keep editing. The card
  being edited is marked.
- Alt+G goes to the storyboard from anywhere, on the selection (or the first card), and between a
  page being edited and its card. Alt+PageUp and Alt+PageDown change tabs; each tab may have keys.
- In a narrow window, the storyboard's panel slides over the board from the right edge instead of
  falling below it.
- Definitions: a decision or style declared in a chapter stays there, as a card, and goes with the
  chapter's text; those of no chapter are edited in the new Definitions tab. Either way, every
  chapter may use them. Declaring one twice is refused, saying where the first one is, and a
  declaration cannot drop a value still used elsewhere.
- Index: every decision and memory with every place it is given, emptied or tested. It points out
  what looks forgotten: a value tested but never given, a memory never remembered, an ending no
  path reaches, a scene never played, and what is declared but never used.
- In this view: the storyboard's panel lists the decisions and memories of the cards shown.
- The project's CSS, in Definitions: each class is a style. It is checked: only how text looks is
  kept, nothing is loaded from outside, the player's own buttons are never reached, and what is left
  out is listed with why. Pages holding a larger style are cut shorter so that they always fit;
  pages cut before a style grew are pointed out.
- Fonts: a font file dropped in Cast & files becomes a font the CSS may name. It is measured as it
  is added, so that pages in it are cut to fit, and every game carries it.
- Three style words that play as the text is typed: `fade-in`, `rise` and `glow`.
- `[style: Name = plain]` declares a style drawn by the CSS alone; the story's text export writes
  them, so that it imports back into a new project.
- In English and in French: Cyberdeck follows the system's language, or the one chosen on the
  projects screen or in a project's header.
- Title cards: each chapter's title over the stage as it starts, styled by the style
  `chapter title`; the ending's name takes the style `ending`.

### Datajack, the player
- Draws a game's CSS, fonts and title cards, and the new style words.
- In English and in French: the player's screens follow the system's language, or the one chosen
  on the profiles screen, in the library or in Settings. A game's own words, such as « Fin. » on
  its end screen, follow the language it is written in.
- Clear messages, in the player's language, when an archive cannot be installed.
### Downloads
As for 1.0.0, nothing to install: unpack a download and start the application inside.
- `Cyberdeck-1.1.0-windows-x64.zip` and `Datajack-1.1.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe` (*More info → Run anyway* the first time: they are not signed).
- `Cyberdeck-1.1.0-linux-x64.zip` and `Datajack-1.1.0-linux-x64.zip`: for Linux; start `cyberdeck`
  or `datajack`.
- `Cyberdeck-1.1.0-web.zip` and `Datajack-1.1.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `Cyberdeck-1.1.0-documentation.zip`: the illustrated guide for authors (open
  `docs/guide/index.html`), the README, these changes and the licence.
- `SHA256SUMS`: the checksum of each download.

## 1.0.0 — 2026-10-27

The first release: Cyberdeck to make visual novels, Datajack to play them.

### Cyberdeck, the editor
- Import a story from a Word document, a text file or a paste: narration, dialogue (`— Name: text`)
  and chapters (`# Title`), cut into pages of two lines automatically. Problems are listed as you
  type, line by line.
- Stage notes in brackets: backgrounds, music, sound effects, characters entering, moving and
  changing expression, positions and depth, animations, transitions, fades, shakes, flashes, tints,
  illustrations, named text styles and full-screen text.
- Branching without jumps: decisions, choices, `[if]` blocks, options offered only under a
  condition, loops for places the player comes back to, scenes written once and played anywhere,
  chapters of a single route, named endings, and memories kept across playthroughs.
- A storyboard of the chapter as cards, used with the mouse or the keyboard alone: blocks move as
  one, pages are edited in place with tags drawn as chips and suggestions as you type, unreachable
  pages are shown. A tree view sets the branches side by side.
- Cast & files: images and sounds go to the entries they are named after.
- Preview from the start or from any page, with the stage and decisions of a path that leads there.
- Export as a game archive, whole or only some chapters (each archive works on its own), and back
  to text, to edit in Word and import again.
- Backups of a project as one file; remappable shortcuts.
- In the browser, or as a desktop application keeping projects as folders.

### Datajack, the player
- A library of games per profile, updated by adding newer archives, with covers, credits, endings
  reached and a gallery of the illustrations seen.
- Autosave at every page, six slots, saves as files to carry to another computer, a log to go back
  to any line, skipping of text already read, and a map of the routes explored.
- Settings: text speed, music and sound volumes, full screen, and every key or mouse button.
- In the browser, or as a desktop application keeping saves as readable files.

### Downloads
Nothing to install: unpack a download and start the application inside.
- `Cyberdeck-1.0.0-windows-x64.zip` and `Datajack-1.0.0-windows-x64.zip`: for Windows; start
  `Cyberdeck.exe` or `Datajack.exe`. The applications are not signed, so Windows asks to confirm
  the first time: *More info → Run anyway*.
- `Cyberdeck-1.0.0-linux-x64.zip` and `Datajack-1.0.0-linux-x64.zip`: for Linux; start
  `cyberdeck` or `datajack`.
- `Cyberdeck-1.0.0-web.zip` and `Datajack-1.0.0-web.zip`: for any computer with a browser; open
  `index.html`, without a server.
- `SHA256SUMS`: the checksum of each download.
