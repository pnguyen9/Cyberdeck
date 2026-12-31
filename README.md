# Cyberdeck

A visual novel engine built around one idea: write the story as ordinary prose (in Word or any
text editor), import it, and get pages ready to play, without cutting dialogue by hand.

- **Cyberdeck**: the engine and editor, where stories are imported and arranged.
- **Datajack**: the player, which plays a published story in a browser or as a desktop app.

Authors start with the illustrated guide: the basics of the interface first, then each feature.
Read it online at <https://pnguyen9.github.io/Cyberdeck/guide/> (the latest version), or in this
repository: open [docs/guide/index.html](docs/guide/index.html) in a browser, or read
[docs/guide/guide.md](docs/guide/guide.md), the same guide as Markdown, where HTML is not shown as a
page (on GitHub, in an editor). This README is the complete reference.

A sample story to try it with, *Sakura Week*, is in [docs/sample/sakura-week](docs/sample/sakura-week):
import `sakura-week.txt`, then drop `sakura-week-assets.zip` in Cast & files: its `cover.svg` becomes
the game's cover.

**Online**, the latest version, nothing to download: Datajack at
<https://pnguyen9.github.io/Cyberdeck/> (or `…/datajack/`), Cyberdeck at
<https://pnguyen9.github.io/Cyberdeck/cyberdeck/> and the guide at
<https://pnguyen9.github.io/Cyberdeck/guide/>. Once opened they work offline, and the browser
installs them as applications (on a phone or a computer). What they keep stays in that browser: back up projects
and export Datajack profiles to files, since a browser may erase what a site keeps. The desktop builds
and the builds to open as files are on the [Releases](https://github.com/pnguyen9/Cyberdeck/releases)
page.

## Why this exists

I wanted a simple tool for making visual novels that needs no programming knowledge at all: one
that imports a story written in Word directly, with an interface intuitive enough to be used with
the mouse alone or the keyboard alone.

I wrote the initial specification, suggested some design ideas and made the decisions when asked.
However, the entire coding was done by Claude Code, which also brought up many features and ideas
common in visual novels that I was unaware of. Along the way, I decided that nothing should be hidden
from players: a game is plain JSON in an ordinary `.zip`, and a save is a readable JSON file. Anyone
may read the whole story without playing it, edit its content, or change a save. Cheating is
allowed and made easier.

## Packages

Like a JDK and a JRE: the engine contains the player, so that what an author previews is exactly
what players see.

| Package | Contents | Used by |
|---|---|---|
| `packages/core` (`@cyberdeck/core`) | The model and the interpreter: story format and its checks, text import and pagination, game archives, story runtime, stage state, save data. No interface. | both |
| `packages/stage` (`@cyberdeck/stage`) | What shows a story: the player view (stage, textbox and full-screen text, choices, music and sounds, log, map, save and load panels, settings), input bindings and player settings, the save store interface; the look both applications share for their own screens. Also, on each application's first screen, the offer of a new version at the top, and the version and the About panel at the foot. Vue components. | both |
| `packages/cyberdeck` (`@cyberdeck/cyberdeck`) | The engine: projects, import of text into them, cast and files, details, preview with the shared stage, export as a game, backups. | authors |
| `packages/datajack` (`@cyberdeck/datajack`) | The player: profiles, library of installed games, gallery of illustrations seen, desktop shell (Electron). | players |
| `packages/desktop` (`@cyberdeck/desktop`) | What both desktop builds share: the hardened Electron window, checked channels, safe file writing, the bundling settings and the packaging script. | both |
| `packages/messages` (`@cyberdeck/messages`) | The message compiler, run by `npm run messages`: each package's `messages/<language>.json` into typed modules under its `src/i18n/generated/`. Build tooling only; nothing ships it. | the build |

Datajack's build only takes from `core` what it uses: the importer and pagination stay out of
it.

## Vocabulary

One word for each thing, and one thing for each word, in the code, this README, the guide, the
interface and any discussion of the project. Where the code has a type for it, the type is named;
a new notion gets its word here before it gets code.

**Applications and what they handle**

| Word | Meaning | In the code |
|---|---|---|
| Cyberdeck | The engine and editor, where authors make games. | `packages/cyberdeck` |
| Datajack | The player application, where players install and play games. | `packages/datajack` |
| Author | Who makes a game, in Cyberdeck. | |
| Player | Who plays a game: in Datajack, or the author in Cyberdeck's preview. "The player" alone means the person; the application is Datajack. | |
| Project | Everything an author works on for one game: its chapters, scenes, definitions, entries and their files, details. | `ProjectDocument` (`project.json`) |
| Game | A project exported, as Datajack installs and plays it. | `GameManifest` (`game.json`), `PlayableStory` |
| Game archive | The `.zip` a game travels in, whole or with some of its chapters. | `GameArchive` |
| Release | The label an export carries, shown in libraries. | |
| Backup | A project folder zipped, which *Restore* reads back. | `ProjectBackup` |
| Library | The games installed in Datajack, each a card. Each profile has its own: a game added, updated or removed in one leaves the others alone; asset files two profiles have are stored once. | `GameLibrary` |
| Games folder | In Datajack's desktop build, a folder whose game archives install in each profile when it opens: the player's own `Games` folder (*Open games folder*), and in a Steam install the DLC folder (and the Workshop items, once Steam has given Datajack its identifier). Each profile remembers what it took by file and content hash; a game the player removed stays out until *Install again*. | `GamesFolder`, `chooseFolderGames`, `electron/gamesFolders.ts` |
| Sample | A story of `docs/sample` built into both applications: a shelf in Datajack's library to add games from, and *New project from a sample* in Cyberdeck. | `samples/<id>.<hash>.js`, `sampleBuild.ts` |
| Profile | One player in Datajack: their library, settings, saves, progress, memories and lasting values. | |
| PIN | Four digits a profile may be locked with, asked for before it opens, before its saves or progress are erased and before it is renamed, moved, exported or removed; only a salted hash is kept. | `ProfileLocks`, `PinDialog` |
| Profile file | The `.zip` a whole profile travels in: its games at its versions, saves, progress, settings, look, language and PIN; not encrypted. Importing one always adds a new profile. | `ProfileContents` (`datajack-profile.json`) |

**How the applications run**

| Word | Meaning | In the code |
|---|---|---|
| Version | Which version of Cyberdeck or Datajack runs, from `package.json`, shown at the foot of the first screen. Not a game's *release*. | `__APP_VERSION__` |
| Desktop build | An application in its own window (Electron), keeping what it holds in folders. | `HowItRuns` `'desktop'` |
| Double-click build | An application as files, its `index.html` opened in a browser, without a server. | `'files'`, `fileBuild.ts` |
| Web build | An application served by a web host, as a web page, or installed. | `'web'`, `webBuild.ts` |
| Online | The web builds of the latest version, with the guide, at `pnguyen9.github.io/Cyberdeck/`. | `scripts/pagesSite.mjs` |
| Installed | A web build installed from the browser (a progressive web app), in a window of its own. | `'installed'`, `manifest.webmanifest` |
| Kept offline | A web build's files kept on the device by its service worker, so that it opens without a network. | `serviceWorker.js`, `keepOffline` |
| New version | A version online newer than the one kept offline: the first screen offers to reload into it. | `AboutApp` |
| About panel | The application's version, how it runs and its licence, opened from the foot of the first screen. Cyberdeck's links to the licence, the guide and the repository; Datajack's, to the latest Datajack to download, on the desktop and from files; online or installed, to nothing, as it updates itself. | `AboutApp`, `aboutLinksOf` |

**The story as written**

| Word | Meaning | In the code |
|---|---|---|
| Story | A project's chapters in order and its scenes, in one or several languages. | |
| Chapter | Pages played in order, begun by `# Title`; played only when its `[only if]` is true, if it has one. | `ChapterDocument` |
| Route | Chapters following one another under the same `[only if]`. On the Routes screen, the paths a profile explored. | |
| Scene | Pages of no chapter, `# Scene: Name`, played where `[play]` names it, after which the story goes on. | `PlayNode` |
| Paragraph | One line of the text imported. | |
| Page | What the text box shows at once: a paragraph, or part of one too long for the box. | `StoredPage` |
| Cutting (pagination) | Splitting a paragraph into pages: at a sentence end where one fits, then after punctuation, then between words. | `paginate`, `PageLayout` (the box) |
| Narration | Text nobody speaks. | |
| Dialogue | Text a speaker says: a dash, a name, a colon. | |
| Speaker | The character named by a line of dialogue, shown on the name plate. | |
| Tag | Anything written in brackets, `[…]`. | |
| Directive | What a tag tells the story or the stage to do, `[enter: marie left]`; alone on its line, or inline, firing when the text reaches it. | `Directive`, `InlineDirective` |
| Keyword | A directive's first word (`bg`, `choice`, `add`). Any other first word names a character. | |
| Definition | A declaration of a decision, counter, list or style, in a chapter or in the Definitions tab. Belongs to the whole story wherever written. | `DefinitionNode` |
| Not declared | A decision or counter that no declaration made: a choice or an `[add]` did. | |
| Block | An `[if]` … `[end]` or a `[loop]` … `[end]`, moved and shown as a whole. | `ConditionNode`, `LoopNode` |
| Branch | One way through a condition block: its `[if]`, each `[else if]`, its `[else]`. | `ConditionBranch` |
| Condition | A test, `Trust >= 3 and Key is Found`, on a branch, an option or a chapter. | `Condition` |
| Choice | Where the player picks one of its options, which gives a decision its value. Timed, below, as a grid, as a street, or with buttons that stay. | `ChoiceNode`, `StoredChoice` |
| Option | One line of a choice, `> Text = Value`. | `ChoiceOption` |
| Buttons that stay | A choice whose buttons stay on screen once an option is picked, dimmed and taking no press, while the staging on the way back to that same choice plays, one `[wait]` after another. | `StoredChoice.buttonsStay`, `StagingPart`, `useHeldStaging` |
| Ending | Where a path stops, `[ending: Name]`; each profile counts those it reached. | `Ending`, `EndingNode` |
| Path | One way through the story, set by the options taken and the draws. | |
| Never reached | Pages no path can reach, reported at import and faded in the storyboard. | `StoryFlow` |
| Game mode | A part played forward only, its choices kept off the routes; `[no going back]` is the same with its choices among them. | `StageLock` |

**What the story keeps**

| Word | Meaning | In the code |
|---|---|---|
| Name | Anything the story knows by its name: a decision, counter, list, name asked for, memory or ending. One name, one thing. | `KnownNames` |
| Decision | A name and the values it may hold, kept for a playthrough. Holds one value at most, or several when `multi`. | `Decision` |
| Value | One of the values a decision may hold, `Accept`. | `DecisionValue` |
| Counter | A number the story counts with, whole or with decimals. | `Counter` |
| Clock counters | `hour`, `weekday`, `time away`, `now`: read from the player's clock, never set by the story. | `ClockValue` |
| List | Values in numbered places, from 1, under one name. | `StoryList` |
| Place | One numbered spot of a list, `Board 3`, or `Board Cell` by a counter. | `ListPlace` (how it is named) |
| Sort | A list given the places of another in order of what they hold, `[sort: Turns = places of Speed, highest first]`: a turn order. | `sortedPlaces` |
| Name asked for | What the player typed for `[ask]`, shown by `{Hero}`. | `AskedName` |
| Code | A word the player must find, `[ask code]`: a riddle's answer, a door's code, a pass code given by a game elsewhere. Its decision holds `right` or `wrong`; what was typed is kept nowhere. | `StoredAskCode` |
| Draw | A value picked at random; saves keep draws, so going back does not draw again. | |
| Playthrough | One play from *New game* on. Decisions and counters belong to it. | |
| Lasting | A decision or counter the profile carries from one playthrough to the next. | `LastingValues` |
| Memory | What a profile remembers for good, `[remember]`, in every later playthrough. | `Memory` |
| Shown | What the author lets players see in their journal, `[shown]`: always, while a counter is not zero, or once an ending is reached. | `ShownDeclaration` |
| Character words | The name players read for a character in one language, `[character: Moth as Teigne]`: on its plate and its card, the character itself still named as the story's tags name it. | `Character.named`, `shownCharacterName` |
| Value words | The words a decision's value shows as in one language, `[decision: Foe = Rat as le rat]`: in `{Foe}` and the Journal, the value itself still what the story reads. | `DecisionValue.shownAs`, `valueShown` |
| Gender | A value's or a character's grammatical gender in one language, written after its words or its name, `Moth as la teigne (feminine)`, `[character: Bryn (feminine)]`: masculine, feminine or neuter. A value without one takes the gender of the character it names. | `DecisionValue.gender`, `Character.gender`, `GENDERS` |
| Agreement | Words in braces that agree with the gender of a decision's value, `{Foe: vaincu \| vaincue}`: one form per gender, masculine, feminine then neuter, the first for a value of no gender. | `readAgreement`, `agreeingForm` |
| Former names | The names a counter, a decision, a value, a list or a name asked for bore before it was renamed, by which a save made then still finds it. The editor's **Rename**, on an Index entry, keeps the identifier, writes every `{…}` naming it again and adds the old name; renaming back takes it off. | `formerNames`, `entryNamed`, `renameEntry` |

**The stage**

| Word | Meaning | In the code |
|---|---|---|
| Stage | The picture the story plays on: background, characters, illustration, tint, fade, gauges. | `StageState` |
| Staging | The directives that change the stage, shown as chips between the storyboard's cards. | `StageCommand`, `StoredStage` |
| Background | The picture behind everything, `[bg]`. | `Background` |
| Character | Anyone named in the text who is not a keyword: a speaker, or a picture on the stage. | `Character` |
| Expression | One of a character's pictures, `smile`; `normal` unless told. | `Expression` |
| Sprite | The picture of a character's expression, as drawn: full body or upper body, facing a way. | `Framing`, `Facing` |
| Position | Where a character stands: automatic, a preset, or a percentage of the stage width. | `Placement`, `PositionPreset` |
| Depth | `near`, `middle` or `far`. | `Depth` |
| Illustration | A full-screen picture of a key moment (a CG), collected in the gallery. | `Illustration` |
| Text box | Where the text appears; `[text: full]` puts it over the whole screen instead. | |
| Name plate | The plate over the text box with the speaker's name. | |
| Title card | A chapter's title over the stage as it starts. | |
| Gauge | A counter shown as a bar on the stage, in a corner or on a party card, or over the party check for the whole party (`on the party`). | `GaugeOnStage` |
| Party row | Cards along the bottom edge of the stage (the top with `at the top`), one per character of the party, `[party: Bryn, Ash, Wren]`: its name, its picture and the gauges shown on it. During a walk or a street, the cards stand beside the framed view instead, the first half of the party in a column on the left and the rest on the right, or stay hidden (`hidden while walking`). | `StageState.party`, `partyPlace`, `besideColumns`, `PartyRow` |
| Party check | The party's cards full screen, larger, every gauge shown, the party's own gauges (`on the party`) over them, the view hidden behind them until closed: the Party button (or its key) during a walk, or `[check party]`, from a camp menu say. The player sets the party's order there. | `PlayerPanel` `party`, `PartyPanel` |
| Party order | The order the player set the party in from the party check, by character: the party's cards follow it, and each party the story sets after keeps it, a member joining last. A story reads it into a list with `[sort: Marching = members of the party]`. | `StageState.partyOrder`, `usePartyOrder` |
| Place heading | The name of where the scene happens, over the text box's first line: `[place: School rooftop]` until `[place: none]`, or during a walk the dungeon's place name. | `StageState.place`, `usePlaceHeading` |
| Card (party) | One character of the party row. | `PartyCard` |
| Foe | A card of the foes' row, `[foes: Rat, Rat, Bat]`, along the top of the stage (under the party's row there, along the top of the framed view during a walk or a street, where each card also stands in the view as a sprite): a character there more than once is lettered, `Rat A`, `Rat B`, the name tags and choices use; `[foes: remove Rat A]` takes one away. | `StageState.foes`, `FoeOnStage`, `foeCards` |
| Foe stats | The counters every card of a kind of foe gets, `[stats: Rat has HP 12, Speed 4]`: `HP of Rat A`, `Speed of Moth`, each starting at its stat as the card enters the row, kept by saves by name; `HP of {Aim}` is the counter of the card a decision's value names as it plays. Last, perhaps, how large its sprites stand in a walk's view, `drawn twice as large` (its size). | `FoeStats`, `foeCounters`, `foeSprites` |
| Target | A card a choice on cards offers, `[choice: Target on foes]` (or `on party`): an option naming it, picked by moving a rectangle over the cards with the arrows, red on the foes and green on the party, then Enter, or by a click on the card; a foe's picture on the stage wears the rectangle too. | `StoredChoice.onCards`, `useCardTargets` |
| Cancel (option) | The option of a choice marked `[cancel]`, `> Back = Back [cancel]`: a small button apart from the others, pressed by Escape, the right button or a two-finger tap too; the choice picked in before opens again on the option picked there. | `StoredChoiceOption.cancel` |
| Frame (character) | A picture laid around a character as a border, on the stage and on its card, `[frame: Gilded on Wisp]`. | `CharacterLayers.frame` |
| Overlay | A picture laid over a character, or behind it, scaled to its picture, `[overlay: Sparkles on Wisp]`; several at once with `add`. | `CharacterLayers.overlays` |
| Style | How words look, `[style: Whisper]`: properties, or a class of the project's CSS. | `TextStyle`, `StyleDeclaration` |
| Entry | Something the text names that takes a file: an expression, a background, a track, a sound, an illustration, a video, a frame. Made by being named, gone once nothing names it. | |
| Asset | The file given to an entry, matched by its file name. | `Asset` |

**Dungeons**

| Word | Meaning | In the code |
|---|---|---|
| Dungeon | A map drawn one character per square, `[dungeon: Cellar]` … `[end]`, among the definitions, with the decision named like it holding the way out taken. | `StoredDungeon` |
| Square | One character of a dungeon's map: rock, floor, a door or a mark; named by column and row from 1 at the top left, `4,2`. | `SquarePlace`, `DungeonSquare` |
| Mark | What the squares drawn with a capital letter hold, `[at K: play Old key, once]`: a scene, a line, a door, a way out, a picture standing there or lying on its floor (`show barrel`, `show footprints on the floor`, `only if` a condition holds when it says so); `shown on the map`, its letter on the dungeon map once seen. | `DungeonMark`, `DungeonMark.showCondition`, `standingCharacter` |
| Way out | A mark that leaves the dungeon, `[at X: way out = Stairs]`: the walk ends and the story goes on. | `DungeonMark.wayOutValueId` |
| Walk | Where the story waits while the party walks a dungeon, `[walk: Cellar from S facing east]`: one stop, each move changing it in place. | `StoredWalk`, `useWalk` |
| Step | A move of the party forward or back onto another square; a turn or a bump is none. `[every step: …]` counts, draws and plays on each. | `DungeonEveryStep`, `everyStepArrival` |
| Facing | The way the party looks: north, east, south or west. | `WalkFacing` |
| View | What the party sees from a square, facing one way: the picture the author drew for it, `[view: Cellar 2,2 facing east = cellar-corridor]`, else a view composed of the wall set's pieces, the farthest first, with the pictures standing in the squares seen. It is drawn as one picture whatever it is made of, no larger than the screen shows nor than 1600 × 900, and the views one move away are drawn ahead. | `DungeonView`, `walkScene`, `viewLayers`, `viewParts`, `createDungeonViews` |
| Wall set | The pictures a dungeon's views are composed of, `walls of stone`: a character whose pictures are the pieces, each a piece of wall drawn at its place on a full-stage transparent picture and found by its file name (`stone-front-1.png`); a right-hand piece is the left one mirrored unless drawn, and the engine's sketch draws any piece missing. | `StoredDungeon.wallSetId`, `wallPieceName` |
| Sight | How far the party sees, its own square not counted: 3 squares unless the dungeon says otherwise, `seeing 2 squares`, or a counter's count, `seeing {Candle} squares`, from 0 (too dark: the view sinks into the dark, the walls within reach dimly made out) to 5, its decimals lighting the square after the whole squares dimly (2.4: two squares lit, the third at four tenths). By a counter's count, all is black past the light; the dungeon map marks what is made out, a dim square from three tenths of its light on. | `dungeonSightReach`, `squaresMadeOut` |
| Move | A step forward or back, or a quarter turn, by the arrows, the buttons beside the view or a swipe; what it did (stepped, turned, bumped, opened, locked) is shown and said, and sounded when the dungeon gives sounds. | `WalkCommand`, `WalkOutcome` |
| Street | A choice shown one building at a time in the walk's frame, `[choice: Visit as a street of shopfront]`: each option a building, the picture of `shopfront` named like its value, turned past left and right; going in picks it. | `StoredChoice.streetCharacterId`, `useStreet` |
| Dungeon map | The squares seen of a dungeon from above, under the dungeon's name as players read it, the party an arrow pointing the way it faces, centred on it and cropped to fit: full screen from the Map button, its key or the corner map during a walk, the routes explored one tab away, and said in words (where the party stands, the ways on). | `mapSquares`, `useDungeonMap`, `DungeonMapPanel` |
| Camp menu | The scene a walk's Menu button plays, `[walk: Cellar from S facing east, menu Camp]`, opened by the button beside the movement buttons, or its own key (E); the walk comes back where it was once the scene is over, nothing said in the log. | `StoredWalk.menuSceneId`, `WalkPlay.openMenu` |
| Observe | What a camp's menu may do, `[observe]`: play the mark of the square the party stands on that plays `when observed`, or `also when observed`, else say the `otherwise` line. | `StoredObserve`, `DungeonMark.observed`, `DungeonMark.alsoObserved`, `observedAt` |
| Corner map | A few squares of the dungeon map around the party in a corner of the stage during a walk, when the dungeon asks for it: `[dungeon: Cellar, map top right]`. A click or a tap on it opens the dungeon map. | `StoredDungeon.mapCorner`, `DungeonCornerMap` |
| Place name | What players read over a walk's message box, beside a compass pointing the way the party faces: the dungeon's name, or the one it is `named` (`[dungeon: Cellar, named The cider cellar]`), until the party steps onto a square `named` otherwise (`[at H: named The apple store]`), from which on that name holds; each language's text names places in its own words; screen readers hear the name when it changes. | `StoredDungeon.named`, `DungeonMark.named`, `placeNameOf`, `useWalkPlace`, `WalkPlacePanel` |

**Editing, in Cyberdeck**

| Word | Meaning |
|---|---|
| Storyboard | The screen where a story is arranged, as cards. |
| Level | What the storyboard shows: the story's level (chapters and scenes), a chapter or scene, or a block opened. |
| Card | One chapter, page, choice or block in the storyboard. |
| Chip | A small element between cards (ending, memory, staging, definition…), and a tag drawn in the text being edited. |
| Lane | A branch of a block opened, laid out as a row. |
| Panel | The side of the storyboard showing the focused card in full. |
| Grid, Tree, Graph, Text | The storyboard's four views: cards in order; branches side by side; the whole story as a map; the level as the text it imports from. |
| Import | Text turned into chapters, pages at the end of a chapter, or a chapter replaced. |
| Text export | The story, or a chapter, written back in the syntax it imports from. |
| Preview | The story played in Cyberdeck from any page, with the **State** panel to change what it holds. |

**Playing, in Datajack**

| Word | Meaning | In the code |
|---|---|---|
| Stop | Where the player waits: a page, a choice, a question or an end. Going back, saving and the routes go from stop to stop. | `PlayerStep` |
| Going back | Returning to an earlier stop, undoing what came after (not memories). | |
| Save | A playthrough at a stop, as readable JSON. | `SaveData` |
| Slot | One of the six places for a save, beside the autosave. | `SlotSummary` |
| Autosave | The save made at every stop, which *Continue* resumes. | |
| Progress | What a profile reached in a game across playthroughs: choices, options taken, endings, pages read, memories, lasting values. | `ProgressData` |
| Routes | What a profile explored of a story, drawn as a map, each point a choice reached, from which to *Play from here*. | `ProgressMap`, `ProgressPoint` |
| Line (routes) | On the Routes screen, the way from an option taken to where it led, carrying that option where its point branches; it goes under a point in its way. | `MapEdge` |
| Page (routes) | What of the routes fits in view. Turning a page brings its last column (or row) to the start, so every line can still be followed. | `MapView` |
| Log | The pages and choices passed, a click going back to one. | `BacklogEntry` |
| Journal | What the author shows players of what they hold, and the endings reached. | `Journal` |
| Gallery | The illustrations a profile has seen. | |
| Skip, Auto | Passing text already read; moving on by itself. | |
| Settings | The profile's, or a game's own once chosen for it. | `PlayerSettings` |
| Close-up | A card or a gauge of the stage shown large over it, its name and labels whole, once clicked or tapped. | `useCloseUp`, `CloseUpPanel` |
| Interface size | How much larger a game's text box, menu, choices, gauges and panels are drawn, and Datajack's own screens; the stage's pictures keep their size. The text is drawn at this size or the text size, whichever is larger. Beside a dungeon's or a street's framed view, the gauges, the corner map and the party's cards draw smaller where the room is short, to stand clear of the menu, their text making up for it. | `PlayerSettings.interfaceScale` |
| Menu | The row of buttons over the text box while a story plays: Back, Log, Journal, Save, Load, Auto, Skip, Routes (Map, the dungeon map, during a walk), Party (during a walk with a party), Settings, and ☰ at its end, which folds and unfolds them unless they are always shown. | `PlayerView` |
| Menu buttons | How the menu shows its buttons: always shown; shown or folded by hand (the default), ☰ at the end of the row folding and unfolding them, as the player leaves them; or shown when needed, folded until ☰ unfolds them for one use. Folded, only ☰ is left, glowing while auto mode or skipping runs, and every key still works. | `PlayerSettings.menuButtons`, `menuFolded` |
| Remembered option | With *Remember the option I picked* on, the option at the place the player picked last, focused as a choice's options appear (the last option when there are fewer), so that Enter repeats the last action. | `PlayerSettings.rememberOption`, `useRememberedOption` |
| Keyboard layout | What the player's keyboard prints on each key, where the browser tells it: default letters and key names follow it. | `KeyboardLayout` |
| Tap, long press, swipe | What a finger does on a touch screen: a left click, a right click, going back (to the right) or moving on (to the left). | `TouchGesture` |
| Landscape request | On a phone or a tablet, the request to turn the device sideways, or the offer of full screen. | `LandscapeAsk` |

**Both applications**

| Word | Meaning | In the code |
|---|---|---|
| Appearance | How Cyberdeck's or Datajack's own screens look: background, borders, font, colours. Never a game's, which its author's CSS sets. | `AppLook` |
| Preset | A look ready to take: Cyberpunk (the default), Graphite, Paper, Dusk, Playground (bright, for children), Forest, Ocean, High contrast. | `LookPreset` |
| Readable box | A plain box under an application's text, dark under light text and light under dark text, so that a busy background never gets in the way. | `readableBox` |

## Development

Node 22.18 or later (`nvm use`; the message compiler runs TypeScript in Node directly), then:

```sh
npm install
npm test          # Vitest, every package
npm run typecheck # TypeScript, every package
npm run lint      # ESLint, the import cycles, then what nothing uses (knip)
npm run dev -w @cyberdeck/cyberdeck  # the engine, at http://localhost:5174
npm run dev -w @cyberdeck/datajack   # the player, at http://localhost:5173
```

Both desktop builds are Electron. Install scripts are disabled (`.npmrc`), so its binary is
downloaded explicitly once, from GitHub, checked against the checksums of the npm package:

```sh
node node_modules/electron/install.js
npm run desktop -w @cyberdeck/cyberdeck   # builds the page and the shell, then opens the window
npm run desktop -w @cyberdeck/datajack
```

Each application's Electron processes are bundled by Vite (`vite.electron.config.ts`) into
`dist-electron/main.js` and `preload.cjs`, the shared desktop code included.

VS Code's terminal sets `ELECTRON_RUN_AS_NODE=1`, which turns Electron into plain Node: prefix the
command with `ELECTRON_RUN_AS_NODE=` there.

TypeScript is held at 6: version 7 no longer offers the programming interface `vue-tsc` needs to
check `.vue` files.

Every build of a page goes through `webBuild.ts`: relative paths (`base: './'`), so that a build
works from any folder, and the version of the package's `package.json` as `__APP_VERSION__`. The web
build (`npm run build`) also writes `manifest.webmanifest` and `sw.js`, the service worker: the code
of `serviceWorker.js`, written by hand, after the list of the build's files and a cache name made of
the application, the version and a digest of the files. The page registers it only when served by
a web host: never on the development server, in the desktop build or in the double-click build, and
the double-click build has neither file. Each application's icon is `public/icon.svg`;
`node scripts/appIcons.mjs` draws it again as `icon-192.png` and `icon-512.png` with Chrome, to commit.

**Browser checks** drive the real applications in headless Chrome (and Firefox, for what it does differently), through the DevTools Protocol, with
no dependency: `npm run checks` (or `npm run checks -- storyboard-grid` for one) starts the
development server, runs each `checks/<name>.check.mjs` in a fresh profile and writes screenshots
and results to `checks/output/<name>/`. Chrome is `google-chrome` unless `CHROME` names another.
A check exporting `app = 'datajack'` opens Datajack's server instead; those of the desktop builds
(`cyberdeck-desktop`, `datajack-desktop`) build and start Electron with a home folder of their own,
and run only by name, with `npm run checks:desktop`, or with `npm run checks:all`, which runs every
check. The `online` check builds the site of
`npm run pages` and serves it under `/Cyberdeck/` as GitHub Pages does (port 4179): both
applications from their folders, their service workers, offline, and a new version offered.

A whole run splits the checks into groups that run at the same time, one for every two threads of
the machine (`--groups=<count>`, or
`CHECKS_GROUPS`, sets another count; checks named run in one group unless it is given), each with
its own browser on its own port offset, from `CHECKS_PORT_OFFSET` (0 by default) upward, and all
sharing one development server per application. The groups are balanced by each check's duration
in the last run, kept in `checks/output/durations.json`. In `npm run checks:all`, the desktop checks
make one group of their own, with the `online` check, since both build the applications into their
`dist/` folders. Each group writes its output to `checks/output/group-<number>.log`; the run prints
the checks of each group, a line as each group ends, then the failures with their lines. Stopping a
run (Ctrl-C or SIGTERM) stops every group, browser and server it started.
`checks/fixtures/story.docx` and `plain.docx` are `story.html` and `plain.html` saved by LibreOffice,
documents as a word processor writes them; `node checks/make-test-assets.mjs <folder>` writes backgrounds, sprites and a tone to
try the Cast & files screen with.
The guide's screenshots come from `checks/guide-images.check.mjs`: after a change to the
interface, `npm run guide:images` takes them again and copies them into `docs/guide/images/`. The
guide's words are written in `docs/guide/messages/en.json`, its structure (sections, screenshots, story
examples) in `docs/guide/guide.template.html`: `npm run guide` (also run by `guide:images` and `release`)
builds `docs/guide/index.html` and `docs/guide/guide.md` from them.

Import behaviour is specified by examples: each `packages/core/tests/import/<name>.txt` is imported
and compared with `<name>.expected.json`, written by hand **before** the code. To add a behaviour,
add a pair of files first, watch it fail, then make it pass.

## Word documents

A `.docx` opened in the Import tab is shown as the text it gives, to be checked before importing:
one line per paragraph, read without any dependency (a `.docx` is a ZIP of XML).

- **Heading 1** paragraphs (or **Title**) become chapters, `# …`, whatever the language of Word:
  the style is recognised by its built-in name, not its translated one.
- A dash typed at the start of a paragraph makes Word start a bulleted list and drop the dash: list
  items get a bullet back (`• `), so that `— Marie: …` stays dialogue.
- Text Word cut into pieces (formatting, spelling, revisions) is joined, tags included; deleted
  revisions, field codes, text boxes, comments and notes are left out; tabs and line breaks kept.
- Italics are kept, as `[style: italic]` … `[style: none]`, in prose only: never inside a tag, nor
  in headings, options, or lines of tags alone.

Checked with documents written by LibreOffice as well as built by hand in the tests.

## Building to show it, without a server

### Both applications as files, for any computer with a browser

```sh
npm run build:file -w @cyberdeck/cyberdeck   # → packages/cyberdeck/dist-file/
npm run build:file -w @cyberdeck/datajack    # → packages/datajack/dist-file/
```

Copy a `dist-file/` folder anywhere (a USB key, a zip sent by mail) and double-click its
`index.html`: the application opens from the file, offline, with no server and no installation.
Browsers refuse module scripts from files, so this build makes one classic script with relative
paths. It is checked in Chrome, the whole way: a game written and exported in Cyberdeck, installed
and played in Datajack, routes included.

What each application keeps (projects, profiles, installed games, saves) is stored by the browser,
for that computer and that browser: back up projects (Cyberdeck's *Back up*) before showing them
on another computer, and bring the game archive along to install it there.

#### Erasing what the web builds store

Each application erases what it keeps, from its first page: in Cyberdeck, *Erase what Cyberdeck
keeps…*, below the projects (the saves and progress of the previews, and every project if wished);
in Datajack, *Erase your games and saves…*, below the games (every game of the profile's library,
other profiles' libraries staying, and the profile's saves and progress if wished). That reaches only
the copy opened. For copies no longer at hand, or to erase everything at once, the browser's own
ways follow. They delete every project, profile, installed game and save of the copies concerned:
back up the projects to keep first (*Back up* in Cyberdeck), and save to a file the games worth
keeping.

**Put on a web host** (GitHub Pages, for instance), the applications are a site like any other: the
browser's own "clear site data" for that address erases them, the files kept offline with them.
Online, that address is `pnguyen9.github.io`, which both applications share: clearing it erases
both.

**Opened as files**, they are not listed among the sites of the browser's settings, and each browser
keeps them its own way:

- **Firefox** keeps each copy apart, by the path of its `index.html`: every version unzipped has its
  own data, which stays when the copy is deleted, and "Clear site data" does not reach it. With
  Firefox closed, delete the folders whose names start with `file++++` in the profile's
  `storage/default/` folder. `about:support` shows the profile folder (*Profile Folder*, *Open
  Folder*); it is usually:
  - Windows: `%APPDATA%\Mozilla\Firefox\Profiles\<profile>\storage\default\`
  - Windows, Firefox installed from the Microsoft Store (a WindowsApp):
    `%LOCALAPPDATA%\Packages\Mozilla.Firefox_n80bbvh6b1yt2\LocalCache\Roaming\Mozilla\Firefox\Profiles\<profile>\storage\default\`
  - macOS: `~/Library/Application Support/Firefox/Profiles/<profile>/storage/default/`
  - Linux: `~/.mozilla/firefox/<profile>/storage/default/`

  The folder names give each copy's path (`file++++home+me+Downloads+Cyberdeck-2.0.3-web+index.html`),
  so one can be erased and the others kept. For a copy still there, there is also a way from inside
  Firefox: open it, press F12, and in the *Storage* tab, right-click its database under
  *Indexed DB* to delete it.
- **Chrome, Edge, Brave and other Chromium browsers** keep every page opened as a file together,
  whatever its folder, Cyberdeck and Datajack alike. Open any of them (an old version will do), press
  F12, and in the *Application* tab, choose *Storage*, then *Clear site data*. Without any copy left,
  close the browser and delete the folder `file__0.indexeddb.leveldb` and the file
  `file__0.localstorage` (when there is one), in the profile's `IndexedDB` and `Local Storage`
  folders. `chrome://version` (or `edge://version`) shows the profile folder (*Profile Path*); for
  Chrome it is usually:
  - Windows: `%LOCALAPPDATA%\Google\Chrome\User Data\Default\`
  - macOS: `~/Library/Application Support/Google/Chrome/Default/`
  - Linux: `~/.config/google-chrome/Default/`

  Edge's is `Microsoft\Edge\User Data\Default` instead of `Google\Chrome\User Data\Default`
  (`~/.config/microsoft-edge/Default/` on Linux), Brave's `BraveSoftware/Brave-Browser/Default`, and
  Chromium's `~/.config/chromium/Default/` on Linux.
- **Safari** has not been tried. Its *Settings*, *Privacy*, *Manage Website Data…* lists what sites
  keep; when the copies are not listed there, *Remove All* erases the data of every site, which also
  signs out of all of them.

The desktop builds keep their projects and saves as folders on the disk (see
[Editing](#editing-cyberdeck) and [Profiles](#profiles)), deleted like any other folder.

The usual `npm run build` (in `dist/`) is for putting the applications on a web host, in any
folder; opened as files, it shows a blank page.

### Online, on GitHub Pages

<https://pnguyen9.github.io/Cyberdeck/> holds Cyberdeck in `cyberdeck/`, Datajack in `datajack/`,
the guide in `guide/` and the sample stories in `sample/`. Its root sends players straight to Datajack: Cyberdeck, for authors, is
reached by its own address, given here. The workflow `.github/workflows/pages.yml`
publishes them on each release tag (`v*`), or by hand from the *Actions* tab (*Pages → Run
workflow*): it installs, runs the tests and the type checks, then `npm run pages`, which builds both
web builds and assembles the site in `site/`, and publishes that folder. Once, in the repository's
settings: in *Pages*, *Source* must be *GitHub Actions*; in *Environments → github-pages →
Deployment branches and tags*, a tag rule `v*` must be added, since the environment otherwise
accepts the default branch alone and refuses the runs started by a release tag.

Only the latest version is online; older ones stay on the Releases page. The address never changes,
so what people keep in their browser stays from one version to the next: a version must always open
what older ones kept, and storage names keep their `cyberdeck:` and `datajack:` prefixes (the
databases are `cyberdeck-projects` and `datajack-library`), since every site of
`pnguyen9.github.io` shares one storage. The online applications say so at the foot of their first
screen: a browser may erase what a site keeps (Safari does after about seven days without a visit,
unless the application is installed), and exporting is the safety net.

Each web build is a progressive web app, installed from the browser, and it then opens in a window
of its own:
- Chrome, Edge, Chromium (Windows, macOS, Linux): the install button at the end of the address bar,
  or *Install* in the browser's menu.
- Android: *Add to home screen* (or *Install*) in the browser's menu.
- iPhone and iPad: *Share → Add to Home Screen*.
- Firefox on a computer installs no web page: use one of the browsers above, or the desktop build.

Install from an ordinary window. A private window forgets what a site keeps once it is closed, and
an application added from one does not bring that data along. The About panel of a web page gives
the same help.

Its service worker keeps the version's files on the device, so it opens offline; a built-in sample is kept
once it has been picked a first time.
When a newer version is online, the service worker downloads it beside the one running, and the
first screen (projects, library or profiles) offers *Reload*; *Later* keeps the running one until
the next visit. Each application's service worker and cache are its own (`cyberdeck-<version>-…`,
`datajack-<version>-…`), and a new version deletes only its own application's older cache.

### As desktop applications

```sh
node node_modules/electron/install.js             # once: downloads Electron's runtime
npm run package:desktop -w @cyberdeck/cyberdeck   # → packages/cyberdeck/release/Cyberdeck-<version>-<system>-<architecture>/
npm run package:desktop -w @cyberdeck/datajack    # → packages/datajack/release/Datajack-<version>-<system>-<architecture>/
npm run package:desktop:windows -w @cyberdeck/cyberdeck   # the same for Windows, from any system
npm run package:desktop:windows -w @cyberdeck/datajack
```

Each folder holds Electron's runtime with the application inside: start `cyberdeck` / `datajack`
on Linux, `Cyberdeck.exe` / `Datajack.exe` on Windows, `Cyberdeck.app` / `Datajack.app` on macOS.
Nothing is installed; deleting the folder removes the application (Cyberdeck's projects stay in
their folder, Datajack's profiles in the system's application data). A folder is made for the
system it is built on, unless one is named: the applications are the same JavaScript everywhere,
so a Windows folder only takes Electron's Windows runtime, downloaded once into
`node_modules/.cache/electron` and checked against the SHA-256 the electron package lists
(`unzip` must be installed on Linux or macOS). The applications are not signed: Windows asks
to confirm (*More info → Run anyway*), macOS too (right-click → *Open*). From VS Code's terminal,
start them as `ELECTRON_RUN_AS_NODE= ./cyberdeck` (see Development). Cyberdeck's folder also
holds a copy of the guide (`resources/app/guide`; on macOS, `Cyberdeck.app/Contents/Resources/app/guide`), which its About panel opens in the system's
browser, offline and of the same version; started from the repository (`npm run desktop`), it
opens the online guide.

Building a version again replaces its folder; those of other versions stay until deleted, by hand
or by `npm run release`, about 370 MB each.

### A release

A release is made on Linux, the only system that builds every download. Once, on that computer:

```sh
sudo apt install zip unzip   # zip keeps the Linux builds' executable bit; unzip opens Electron's runtimes
nvm install                  # the Node of .nvmrc
nvm use
npm install
node node_modules/electron/install.js
```

Then, for each release, from `main` with nothing left to commit:

1. **Check** everything passes:

   ```sh
   nvm use
   npm test
   npm run typecheck
   npm run checks:all      # browser checks (headless Chrome) and desktop builds' checks (Electron)
   ```

2. **Set the version** of the workspace and its six packages, and the lock, in one go (here 3.4.1;
   the packages depend on each other as `*`, so nothing else names it):

   ```sh
   npm version 3.4.1 --workspaces --include-workspace-root --no-git-tag-version
   ```

   When stories gain something an older Datajack cannot play, also raise `FORMAT_VERSION` in
   `packages/core/src/format/storyFormat.ts` to the release's `major.minor` (`'3.4'`), and say in
   the CHANGELOG which stories need the new Datajack.

3. **Write the changes**: a `## 3.4.1 — <date>` section at the top of `CHANGELOG.md`, and whatever
   this README and the guide (`docs/guide/messages/en.json` and `guide.template.html`, then `npm run guide`) must now say.

4. **Commit** as `3.4.1: <summary>`.

5. **Take the guide's screenshots again** if the interface changed, and commit them:

   ```sh
   npm run guide:images
   git add docs/guide
   git commit -m "Guide images for 3.4.1"
   ```

6. **Build the downloads**:

   ```sh
   npm run release   # → release/v3.4.1/
   ```

   It first deletes the downloads of earlier versions in `release/` and their application folders
   in `packages/cyberdeck/release/` and `packages/datajack/release/`, then builds into
   `release/v3.4.1/`:

   | File | Contents |
   |---|---|
   | `Cyberdeck-3.4.1-windows-x64.zip`, `Datajack-3.4.1-windows-x64.zip` | The desktop applications for Windows |
   | `Cyberdeck-3.4.1-linux-x64.zip`, `Datajack-3.4.1-linux-x64.zip` | The desktop applications for Linux |
   | `Cyberdeck-3.4.1-web.zip`, `Datajack-3.4.1-web.zip` | Both as files to open in a browser |
   | `Cyberdeck-3.4.1-documentation.zip` | The guide (HTML and Markdown) and its images, this README, the changes and the licence |
   | `Cyberdeck-3.4.1-sample-sakura-week.zip` | The sample story: its English and French texts and the zip of its files |
   | `Cyberdeck-3.4.1-sample-knee-deep.zip` | Knee-Deep, the dungeon crawl: its text and the zip of its files |
   | `Cyberdeck-3.4.1-sample-candlewick-undercroft.zip` | The Candlewick Undercroft, the walk through a dungeon: its English and French texts and the zip of its files |
   | `Cyberdeck-3.4.1-sample-mini-games.zip` | The mini games, each a text and the zip of its files |
   | `SHA256SUMS` | The checksum of each zip |

   The unzipped applications stay in `packages/*/release/` until the next release: start one there
   to try the build before publishing it.

7. **Tag and push**, the tag on the commit that bumped the version (the Pages workflow refuses a tag whose commit's
   `package.json` says another version):

   ```sh
   git tag -a v3.4.1 -m 3.4.1
   git push origin main v3.4.1
   ```

   Pushing the tag publishes the version online (see [Online, on GitHub Pages](#online-on-github-pages)):
   its workflow's run is in the *Actions* tab.

8. **Publish** on GitHub: *Releases → Draft a new release*, the tag `v3.4.1`, the title `3.4.1`, the
   CHANGELOG's section as the description, every file of `release/v3.4.1/` attached, then
   *Publish release*.

Once published, the folders of earlier versions in `release/` can be deleted: GitHub keeps their
files.

## Languages

Cyberdeck and Datajack speak English and French: each follows the system's language unless another
is chosen (Cyberdeck: the projects screen and a project's header; Datajack: the profiles screen,
the library and its Settings), and keeps the choice in the browser. In Datajack each profile
has its own; one that never chose takes the device's, which is the profile's played last and the one
the profiles screen speaks. While a game plays, all of Datajack speaks the language the story
is played in, whatever the interface's: the menus, the panels, the maps and the notices as well as the lines the game writes
among the story's, so that a game never reads in two languages. The library, the profiles and the routes opened from the library keep
the interface's language, and so does a game in a language Datajack does not speak. Cyberdeck's preview follows the story the same way.
The language menu of a game's own Settings, for a game in several languages, is the game's: the same choice as *Play in* on its card. A
language picked gives the game settings of its own; back on *the profile's*, it plays in the profile's language, when it has it. The choice
applies from the next new game, a game under way or saved keeping its language (or, outside `[game mode]`, taking the one played when loaded).
The story syntax itself is the same in every language. Each package with words of its own keeps
them in `messages/<language>.json`, compiled by `npm run messages`: another language is its code in `LOCALES`
(`packages/stage/src/i18n/locales.ts`) and one more file in each.

## Writing syntax (so far)

| You write | It becomes |
|---|---|
| A paragraph | Narration. Each line is its own paragraph, blank lines are ignored. |
| `— Marie: Hello.` or `- Marie : Bonjour.` | Dialogue spoken by Marie: a dash, then one to three capitalised words, then a colon. |
| `— ???: Who's there?` | Dialogue of a voice nobody knows yet, `???` being its name. |
| `Marie: Hello.` | Narration, with a warning: dialogue always starts with a dash and a name. |
| `— Hello.` | Narration, dash kept, with a warning: dialogue always names who speaks. |
| `# Chapter 1 — The Classroom` | Starts a chapter. |
| `[only if: Route is Marie]` right under a chapter heading | The chapter is played only when this is true, and skipped otherwise: the chapters of a route. |
| `# Scene: Caught`, then `[play: Caught]` anywhere | A scene: pages of no chapter, played where `[play]` names it, after which the story goes on, unless the scene ended it. Scenes may play scenes, never themselves. A scene imported with the name of one of the project replaces it. |
| `[import: story]` on the first line, `[import: story fr]` | Declares what the text is: `story`, `chapter` or `pages`; then, if wished, the language it is written in, as a standard code (`es`, `pt-BR`), which decides how its pages are cut and where it goes in a story of several languages. An unknown code is reported. |
| `[bg: rooftop]` alone on a line, or before the text | Applies when the next page appears. |
| `Wait, you mean [marie: surprised] the letter?` | Applies when the text reaches that point. |
| `[bg: rooftop]` (or `background`), `[transition: fade]` | Changes the background; a transition applies to the next background change: `fade` (cross-fade), `black` or `white` (through that colour), with a duration if wished (`[transition: black 1.5s]`, 0.8 s by default). Without one, the background changes at once. During a walk or a street, the view stands in its place, a plain surround around its frame: the background comes back once the walk or the street ends. |
| `[shake]`, `[shake: strong 0.4s]` | The stage trembles, lightly by default, for half a second. Played once, like a sound, also inside a sentence. |
| `[flash]`, `[flash: red 0.2s]` | A colour flashes over the stage: `white` (default), `red`, `black`. |
| `[shake: Bryn]`, `[shake: strong on Bryn]`, `[flash: red on Bryn]` | The shake or the flash aimed at one character: its picture on the stage, or its card in the party row, alone trembles or flashes in that colour, the rest of the scene still. Players who ask for less motion see a softer, slower flash and no shake. A character the story never showed is reported. Needs Datajack 3.13. |
| `[party: Bryn, Ash hurt, Wren]`, `[party: Bryn, Ash, Wren at the top]`, `[party: none]` | The party row: a card per character along the bottom edge of the stage, under the text box and the menu, which rise above it, in that order, each its name, its picture (an expression if told, `normal` else) and the gauges shown `on` it. `at the top` after the last character (or after a comma) runs it along the top edge instead, the gauges of the top corners under it. During a walk or a street, its cards stand beside the framed view instead, wherever they were told to stand: the first half of the party in a column on the left, the rest on the right, each read from the top, so the party keeps its order from left to right; `hidden while walking` after the last character (or after a comma, `at the top` too) keeps them out of sight there, the Party button still showing them. It hides with the text and the menu. Nothing unless the author asks for it; `none` takes it away. An expression tag changes the card's picture too. In the party check the player may set the party in another order, dragging a card onto another's place or lifting it with Enter and moving it with the arrows: every row and column of the party's cards follows it, and each `[party]` after keeps it, a member joining standing last (Datajack 3.16). Saves keep it. Needs Datajack 3.13. |
| `[foes: Rat, Rat, Bat]`, `[foes: remove Rat A]`, `[foes: none]` | The foes' row: a card per foe along the top edge of the stage (under the party's row when it runs there too), along the top of the framed view during a walk or a street, never over the text box or the menu, each as a party card: its name, its picture and the gauges shown `on` it. A character there more than once is lettered in order, `Rat A`, `Rat B`, the name `[gauge: … on Rat A]`, `[shake: Rat A]`, `[flash: red on Rat B]`, `[frame: Gilded on Rat B]`, `[overlay: … on Rat A]` and choices on foes use; `remove` takes those foes away, the others keeping their letters. During a walk or a street, each card also stands in the view as a sprite: its character's picture as the card shows it (poses and idle loops included), side by side on the floor in the row's order, under the cards, scaled down when several, a kind of foe whose stats say so drawn larger (`[stats: Queen has HP 60, drawn twice as large]`), fading in and out as its card enters or leaves; a shake, a flash, an overlay or a choice's highlight aimed at a card reaches its sprite too, a frame staying on the card. A character brought in with `[enter]` draws no second sprite. Screen readers hear the foes present. Saves keep it, and their pictures show the sprites. Needs Datajack 3.13; the sprites in the view need 3.14.1, earlier players showing the cards alone. |
| `[check party]` | Shows the party's cards full screen, larger, with every gauge on them, the view hidden behind, until the player closes them (Escape, the back gesture, the Close button); the story waits behind. During a walk the Party button beside Map (P unless rebound in Settings, Controls) does the same; it shows only while there is a party. Useful in a camp menu (`> Party = Party`, then `[check party]`). Nothing without a party. Needs Datajack 3.13. |
| `[place: School rooftop]`, `[place: none]` | Names where the scene happens: a heading over the text box's first line, from the next page on, until another `[place]` or `none`; screen readers hear it when it changes. During a walk, the dungeon's place name (its `named`) heads it instead. A translation names places in its own words. Over 40 characters is reported. Saves keep it. Needs Datajack 3.13. |
| `[frame: Gilded on Wisp]`, `[frame: none on Wisp]` | A picture laid around a character as a border: the picture of `Gilded` (an expression if told), stretched around the character's picture on the stage and on its party card, its corners kept as `text-box.png` keeps its own. One frame per character, kept through exits and entries until `none`. Saves keep it. Needs Datajack 3.13. |
| `[overlay: Sparkles on Wisp]`, `[overlay: Haze behind Wisp]`, `[overlay: none on Wisp]` | A picture laid over a character, or behind it with `behind`, scaled to its picture: sparkles, a spell, a glow. It takes the place of any there, on the stage and on its party card, and is kept until `none`, which clears them all. `[overlay: add Haze on Wisp]` lays one more over those there (one already there keeps its place), as many as wished, and `[overlay: remove Haze on Wisp]` takes that one away, the others staying: a foe burning and dazzled at once. Saves keep them. Needs Datajack 3.13; `add` and `remove` need 3.20. |
| `[fade out: 1s]`, `[fade out: white]` … `[fade in: 2s]` | The screen fades to black (or white) and stays so, text showing over it, until a fade in; the text waits for each fade (1 s by default), unless it changes nothing: a fade out to the colour already covering the screen, or a fade in with nothing covering it. Saves keep it. |
| `[style: Whisper = italic, small, grey]` | Declares a style, alone on its line: `italic`, `bold`, `small`, `large`, `grey`, `red`, `blue`, `green`, `gold`, `shaking`, and, appearing as they are typed, `fade-in`, `rise` and `glow` (which needs Datajack 1.1). The project's CSS adds whatever else a style looks like (see Styles and CSS). |
| `[style: Whisper]Don't tell anyone.[style: none]` | The words after it in that style, until `[style: none]`, another style, or the end of the paragraph. A property alone is a style without declaring it, `[style: italic]`, and so is a class of the project's CSS, `[style: ghost]`; `[style: Ghost = plain]` declares one with no property of its own, drawn by the CSS alone. |
| `[text: full]` … `[clear]` … `[text: box]` | Text over the whole screen, as in a book: pages pile up one under the other until `[clear]`, or a new screen after five; `[text: box]` brings the box back. Suits long narration. Going back and loading a save show each screen as it was. |
| `[tint: sepia]`, `night`, `grey`, `[tint: none]` | Colours the whole stage, for a memory or a night scene, until changed. Saves keep it. |
| `[music: calm]`, `[music: stop]` | Plays a track in a loop, or stops it. |
| `[music: victory, once]` | Plays a track once, not in a loop, then the music falls silent; the next music tag cuts it short, and a save keeps nothing of it. Needs Datajack 3.13.1. |
| `[illustration: Sunrise]` (or `[cg: …]`), `[illustration: none]` | A full-screen picture of a key moment over the stage, until taken away. Each profile keeps those it has seen, in any playthrough: Datajack's library shows them in the game's **Gallery**, the others locked. |
| `[sound: door]` | Plays a sound effect once, over the music; inside a sentence, when the text reaches it. Going back, loading a save and skipping play none. |
| `[voice: marie-01]— Marie: Hello.` | Plays a line spoken, one of the project's sounds, at the player's voice volume. It stops as the player moves on; going back to its page or loading a save there plays it again. Needs Datajack 1.2. |
| `[video: Opening]` | Plays a video (`.webm` or `.mp4`) over the whole screen, the music silent; the text waits until it ends, or until the player moves on, which passes it. A voice of the same page waits for it. Its captions, a WebVTT file named like it (`Opening.vtt`), show for players who ask for them (Datajack 1.3). Needs Datajack 1.2. |
| `[enter: marie]`, `[exit: marie]`, `[move: marie right]` | A character enters (`normal` expression unless told), leaves, moves. |
| `[enter: marie left smile]`, `[enter: marie 35%]` | Positions: presets (`far-left`, `left`, `center`, `right`, `far-right`, or the project's own) or a percentage of the stage width. |
| `[enter: marie slide-from-right 1.2s wait]`, `[exit: marie slide-to-left]`, `[move: marie right instant]` | Animations: `fade`, `instant`, `slide-from-left/right` (enter), `slide-to-left/right` (exit); a duration in `s` or `ms`; `wait` holds the text until the animation ends. |
| `[enter: marie facing-left]` | Forces the way a character looks. |
| `[enter: marie near]`, `[move: marie far]` | Depth: `near` is larger and in front, `far` smaller, behind and a little dimmer, `middle` by default. A move may change the depth alone, the position, or both; `middle` beside a position is the depth (`[move: marie 18% middle]`), alone it is the centre. Saves keep it. A character drawn full body grows and shrinks around its feet, the lowest drawn line of its picture, so that near or far it stands on the same line, however much empty space its file has below them. A character drawn upper body grows around its face when near, and shrinks from the bottom of the stage when far, so that nothing floats. |
| `[marie: surprised]` | Marie changes expression. Any name that is not a keyword is a character. |
| `[card: ace flip]`, `[card: {Drawn} flip 0.6s wait]` | The picture turns over, as a card does: the old one narrows to its edge, the new one widens from it, in 0.4 s unless told; `wait` holds the text until it is done. A picture named `flip` alone is still a picture. Players who ask for less motion see it change at once. Needs Datajack 3.1. |
| `[wait: 0.5]` | Pauses the text, in seconds, and the tags written after it: `[card: back] [wait: 0.3] [card: ace]` shows the back, then the ace. |
| `[decision: Confession = Accept \| Refuse]` | Declares a decision and its possible values. Optional: a choice declares its own. A value cannot hold a comma, which tags read as a space: `Yes, please` is `Yes please`, and the import warns. |
| `[decision: Foe = Rat as the wax rat \| Moth as the wax moth]` | The words a value shows as, in the language of the text: what `{Foe}` writes in a line and the Journal shows, the value itself still what conditions and choices read. A translation re-declares the decision with its own words, which change only its language's; a value without words shows as itself. A value cannot hold ` as `. The words run from ` as ` to the next `\|` or the end and are kept as written, commas and non-breaking spaces included (`Ledger as the seals: white, green, gold`, `Registre as les sceaux du registre : blanc, vert, or`), other spacing becoming one space; they cannot hold a `\|` or a `]`. Needs Datajack 3.13. |
| `[decision multi: Clues = Letter \| Key]` | A decision where several values can hold at once. |
| `[choice: Confession]` then `> Yes = Accept` lines | Offers a choice; the option picked becomes the decision's value. From five options on, they are drawn closer; a list longer than its place above the text box scrolls, its edges fading where more lie beyond, and past eight the import points it out. Without `= Value`, an option's value is its letter: `A`, `B`, `C`… |
| `> The library = Library [if: Visited is not Library]` | An option offered only while its condition is true. A choice none of whose options is offered is skipped; one with no option always offered is reported. |
| `[choice: Move below]`, `[choice: Move 10s below]` | The options side by side along the bottom of the stage, where the text box stands, rather than in a column over its middle: a row of up to three, two by two for four, then three or four columns; up and down step through them in order. A decision whose own name ends in `below` keeps it. Needs Datajack 3.3. |
| `[choice: Action below, buttons stay]` | Buttons that stay: once an option is picked, when only staging (pictures, sounds, fades, waits, no text) leads back to the same choice, as in a loop, its buttons stay on screen, dimmed and taking no press, while that staging plays, each `[wait]` in turn; the option pressed keeps the focus. A page with text, or another choice, replaces them as any choice's, but for a pick that leads straight to another choice (a target after an action): back at the first, its buttons stay through the staging as they would have. `, buttons stay` comes last, after the time and `below`. Needs Datajack 3.13. |
| `[stats: Rat has HP 12, Speed 4]`, `[foes: add {Kind}]`, `[choice: Aim on foes]`, `[if: no foes are left]` | Fights against several foes. `[stats]` gives every card of the character its own counters, `HP of Rat A` (a lone card, `HP of Rat`), each starting at its number as the card enters the row and working as any counter: tested, shown as `{HP of Rat A}`, in gauges, lists and saves; a stat named twice, or a line without numbers, is reported. Last, after the stats, `drawn twice as large` or `drawn 1.5 times as large` (from 0.5 to 3) draws the character's sprites standing in a walk's or a street's view that many times as large, a boss towering over common foes: it takes as many shares of the view's width as its size, the others making room, and like every foe stands clear of the foes' cards along the top of the view (Datajack 3.15; earlier players draw it at the usual size). `[foes: add Rat]` or `add {Kind}` adds one card at the end of the row, lettered as the whole row would be (a lone Rat becoming Rat A, its counters with it, as Rat B enters; else the letter after the last one there). A choice on foes with no option naming a card (a `[cancel]` one allowed) offers every card of the row and keeps the one picked in its decision; `{Aim}` then shows the card's name. A value names the card in every tag aimed at one: `[add: HP of {Aim} -{Damage}]`, `[if: HP of {Aim} <= 0]`, `[flash: red on {Aim}]`, `[shake: {Aim}]`, `[frame: … on {Aim}]`, `[overlay: … on {Aim}]`, `[gauge: HP of {Aim} / 12 on {Aim}]` (the card it held then), `[foes: remove {Aim}]`; `[if: Aim is Rat A]` holds while it holds that card (Datajack 3.15; earlier, only once set to the value by name). `[if: no foes are left]` (or `foes are left`) tests the row. Needs Datajack 3.14. |
| `[choice: Target on foes]`, `[choice: Healed on party]` | A choice picked on the cards of the foes' or the party's row: each option names a card by its text, `> Rat A = Rat A`, and an option naming no card in the row now (a foe taken away) is not offered, the one marked `[cancel]` always is. The arrows move a rectangle from card to card the way the cards stand, red on the foes and green on the party, round from the last to the first, and reach the button backing out too, around a foe's picture on the stage too when it stands there; Enter, Space or a click on a card picks it. The page just before, which asks it (« Pick whose gear to change. »), stays in the text box meanwhile; where an option was picked since, such as a move (« Wren strikes »), the prompt telling how to pick names it instead. Options backing out are passed over. It opens on its first card, or on the option it opens on (*Remember the option I picked*, backing out). `[if]` still filters the options; never with a time, `below` or a street (reported). Needs Datajack 3.13. |
| `> Back = Back [cancel]` | The option that backs out: a small button apart from the others, which Escape, the right button and a two-finger tap press too (rebindable in Settings, Controls), in game mode too. Picked, the choice the player picked in before, played again, opens on the option picked there, whatever *Remember the option I picked* says: backing out of a target returns to Attack. One per choice (more is reported); it works on any choice. Needs Datajack 3.13. |
| `[choice: Visit as a street of shopfront]` | A street: the options shown one at a time as buildings, in the framed view a walk shows, each the picture of `shopfront` named like its value (`shopfront-chandler.png` for `> The chandler's = Chandler`), else drawn by the player with the value written over its door, in the words it shows as (`[decision: … = Chandler as the chandlery]`); the option's text is the sign under it. Left and right turn to the building beside, with the walk's quarter turn, round from the last to the first; forward, Enter or the ▲ button go in, which picks the option, with the door's sound. The arrows (rebindable) and swipes turn and go in as in a walk; screen readers hear the sign and the building's place along the street. It opens on the building its decision holds, the one gone into last, so that the player comes out of it (`[set: Visit = Inn]` brings them out of another), after backing out by its `[cancel]` option on the one gone into before, else on its first, and takes `, buttons stay` (`[choice: Visit as a street of shopfront, buttons stay]`). A street has no time limit and is never `below`: the import reports either. Needs Datajack 3.13. |
| `[dungeon: Cellar]`, the map's rows, `[end]`; `[dungeon: Cellar, map top right]`, `[dungeon: Cellar, walls of stone, seeing {Candle} squares]`, `[dungeon: Cellar, named The cider cellar]` | A dungeon, drawn as seen from above, one character per square, spaces between them allowed: `#` rock, `.` floor, `+` a door, a capital letter a square its `[at]` sentence describes (a letter no sentence describes is floor, where a walk may start). Every row as long as the first. `, map top right` (top left, bottom left, bottom right) shows a small map of the squares around the party in that corner during a walk; the full dungeon map is always on the Map button. Among the definitions, written back with them; the decision named like the dungeon holds the way out taken. The import reports a map never closed or of rows of different lengths, a door not between two floors, a dungeon with no way out or one nobody reaches. After its name, between commas: `walls of stone`, the wall set its views are composed of (the pieces below), and `seeing 2 squares` or `seeing {Candle} squares`, how far the party sees (3 unless told; a counter's count read each time the walk is reached, from 0, too dark to see, to 5, its decimals lighting the next square dimly), and `named The cider cellar`, the place's name players read over the message box during a walk (the dungeon's name unless told; a translation names it in its own language, and writes the lines of its `[at]` and `[every step]` sentences in its own words too; over 40 characters is reported, as it shows cut short). Needs Datajack 3.13. |
| `stone-front-1.png`, `stone-left-0.png`, `stone-door-front-2.png`, `stone-open-door-front-2.png`, `stone-backdrop.png` | The pieces of the wall set `stone`, each a full-stage transparent picture (1600 × 900 or the same shape), drawn at 1600 × 900 at most, so larger files only make the game heavier, of one wall at its place in the view, found by their file names in Cast & files, all optional. Named by the face, the lane and how many squares on, the party's own square 0: `front 1` to `front 5`, the wall straight ahead at the near edge of that square; `front left 1` to `5` and `front far left 2` to `5`, the same wall one or two lanes to the left; `left 0` to `left 4`, the wall along the party's lane on the left of that square; `far left 1` to `4`, in a room, the same wall one lane further out; `door` before any of them for a closed door there (`door front 1`, `door left 0`), and `open door` for a door the party has opened, its doorway clear and the door swung back (`open door front 1`), `open door front 0` being the doorway the party stands in, facing the way through; `backdrop`, the floor and ceiling behind everything, drawn without a dark of its own far ahead when the sight is a counter's count, as the light falling off darkens it. A right-hand piece (`right 0`, `front right 1`, `front far right 2`, `far right 1`) is the left one mirrored unless drawn; a piece missing from the set is drawn by the engine's sketch, in the colours of stone. Needs Datajack 3.13. |
| `[at K: play Old key, once]`, `[at C: play Old crate, only if Crate is not Opened]`, `[at R: "Something has been gnawing the candles."]`, `[at L: door, locked until Key is Found, play Talking door]`, `[at X: way out = Stairs, shown on the map]`, `[at B: show barrel]`, `[at N: show Moth eggs only if Nest is not Burnt, play Nest]`, `[at W: show footprints on the floor]`, `[at H: named The wax hoard]` | What the squares drawn with a letter hold, in the dungeon written last above, in phrases between commas: `play` a scene as the party steps on the square (`once`: the first time only; `only if`: while a condition holds), coming back to the walk once it is over; a line between quotes, said in the walk's message box as the party steps on the square, no scene played, a longer one read page by page first, the movement buttons back with its last page (`{…}` values shown in it, `once` and `only if` as for a scene, never with `play`); `shown on the map`, the square's letter on the dungeon map and the corner map once the party has seen it; `door`, opened by a step into it and staying open, `locked until` a condition holds, its scene playing at each bump while locked; `way out = Value`, which ends the walk, the dungeon's decision taking that value; `show barrel`, a picture standing in the square (the character `barrel`'s picture, `barrel.png`, its name on a plate while it has no file), drawn as tall as the square one square on and smaller farther, the party walking past it, and close in front of the party on the square it stands on; `show Moth eggs only if Nest is not Burnt`, the picture standing there only while the condition holds, read each time the view is drawn (near or far, the screen readers' words too), so a thing taken or destroyed is gone from the view, apart from the `only if` after a comma that a scene or a line plays under (Datajack 3.15; earlier players keep the picture standing); `show footprints on the floor`, the picture lying flat on the square and turning as the party does, drawn square and seen from above as the map is, north at its top (Datajack 3.18); `named The wax hoard`, the place's name players read from the moment the party steps on the square until another named square renames it (saves keep it). Needs Datajack 3.13. |
| `[walk: Cellar from S facing east]`, `[walk: Cellar]` | The party walks the dungeon, from the first square drawn with the letter, facing north unless told; alone, it comes back where it left, facing as it was. The story waits there as at a choice: a framed view of what lies ahead above a message box, four buttons beside it (step forward, turn left, turn right, step back) that stay on screen from step to step, the arrows (up forward, down back, left and right turn, rebindable in Settings, Controls; held, they repeat at a steady pace) and swipes (up, down, left, right). A step slides the view, a turn swings it a quarter round, a bump shakes it, silently unless the dungeon gives sounds (below); players who ask for less motion see each view replace the last. Screen readers hear the way faced, what lies ahead and on either side, the pictures standing in the squares seen, and what each move did. A move is no stop: the autosave follows the party, and going back returns to where the walk began or came back from a mark. In `[game mode]`, a walk is no point of the routes. During a walk, the Map button, its key (M unless rebound) and a click or a tap on the corner map open the dungeon map: the dungeon's name as players read it (`named`), over the squares seen from above (rock, floor, doors closed, open, or with a lock until opened), the party's arrow, centred on the party and cropped to fit, where the party stands and the ways on said below it; the routes explored are one tab away. `, menu Camp` after the facing (or the dungeon alone, `[walk: Cellar, menu Camp]`) adds a Menu button beside the movement buttons: it, Enter, Space and its own key (E unless rebound) play the scene `Camp`, a camp or field menu, nothing said in the log, the walk coming back where it was once the scene is over; not while a move plays. A scene never written is reported. A scene played from the walk, a fight say, plays inside the framed view: the characters it brings in and the foes' cards stand in the frame, over the view, each card's foe standing on the floor too (see `[foes]`), its choices under it, the movement buttons and the message box hidden until the walk goes on. Needs Datajack 3.13. |
| `[every step: add Steps]`, `[every step: set Danger = random 1 20, play Wandering foe, only if Danger is 1]`, `[every step: "Water drips somewhere."]` | What each step in the dungeon written last above does, a step being a move forward or back onto another square (never a turn or a bump): `add` and `set` change counters as their tags do, draws included, kept by saves as every draw; then a scene to `play` or a line, under `only if` a condition, which only gates the scene or line. The changes come first on every step; the square's own mark then plays if it does something (a scene, a line, a door, a way out), and the step's scene or line only on a square that does nothing of its own. One per dungeon. Needs Datajack 3.13. |
| `[step sound: footstep]`, `[bump sound: thud]`, `[door sound: creak]` | The sounds of the dungeon written last above, played for each step, each bump into a wall or locked door, and each door opened, a walk being silent otherwise; files found in Cast & files like any sound. One each per dungeon. Needs Datajack 3.13. |
| `[stop walking: Fled]` | In a scene a mark or every step plays: the walk ends once the scene is over, the dungeon's decision holding the value, as a way out does, and the story goes on after the `[walk]`. The value is offered to every dungeon's decision. Elsewhere it does nothing. Needs Datajack 3.13. |
| `[at H: "Someone has scratched a tally into the wall." when observed]`, `[at E: play Old carving, once, when observed]`, `[at C: play Sealed crate, once, also when observed]`, `[observe: otherwise "Nothing here."]` | `when observed`, among a mark's phrases: its scene or line plays only when observed, never as the party steps on the square. `also when observed`: they play as the party steps there, as `once` and `only if` say, and again each time the square is observed, whatever they say, so that the scene can offer again what was turned down or tell what is left (Datajack 3.18). `[observe]`, in a scene the walk plays (a camp's menu, `, menu Camp`), observes the square the party stands on: its scene plays at once, as `[play]` would, or its line is said at once, on a page of the scene, which then goes on; on a square with nothing to observe, the `otherwise` line, if any, is said the same way; a longer line goes over several pages. For a mark only `when observed`, `once` and `only if` count as for any mark; a save made on the line resumes there. A door or a way out is never observed. Outside a walk, `[observe]` does nothing. Needs Datajack 3.13. |
| `[place party: Undercroft 6,2 facing west]` | Puts the party on a square of a dungeon, facing that way (as it faced, or north, unless told), for a pit or a teleport: the walk it is in goes on from there, nothing playing on the square it lands on; in another dungeon, that dungeon's next `[walk: Undercroft]` starts there. The square is written by column and row and must be floor. Needs Datajack 3.13. |
| `[view: Cellar 2,2 facing east = cellar-corridor]` | A view the author drew: the picture shown from that square, facing that way, a background waiting for its file in Cast & files, shown in place of the composed view until the party opens a door straight ahead, which the composed view then shows open; every other square and facing, and this one while its picture has no file, shows the view composed of the wall set's pieces. The square is written by column and row from 1 at the top left; a square the party never stands on (rock, a door) is reported. Needs Datajack 3.13. |
| `[choice: Answer 10s]` with `> Yes. = Accept [timeout]` or `> … = Silent [timeout]` | A timed choice: the option marked `[timeout]` is the one waiting takes, offered as the others, the time running out along it; any option may be it, so waiting may mean yes, and silence is an option written when there should be one. A timed choice has exactly one. Players may ask choices to wait for them (Settings, Accessibility): every outcome is then a button away. Needs Datajack 2.0. |
| `[ask: Hero = Alex]`, then `{Hero}` | Asks the player for a name, at most 12 characters, which `{Hero}` then shows in the text, in options and as a speaker, `— {Hero}: Hi.`; `Alex` until they give one, and if they give none. Pages are cut as if each name were as long as the longest allowed, so that they always fit. Saves keep it. Needs Datajack 1.3. |
| `It is {Hour} o'clock.`, `{Clues}`, `{{` | Shows a value the story keeps: a counter's number, a decision's values (separated by commas, nothing until it holds one), a name asked for. Each `{…}` must name something the story knows, or the import reports it; `{{` writes a brace. One name means one thing: a name asked for cannot also be a counter's or a decision's, in any chapter. Pages are cut as if each value were as wide as it may get (a name given, a counter of four digits, or as long as its first number when that is longer, a decision's widest value, those the text itself declares included); a counter grown longer may take one more line, which the text box grows to hold; and a page never breaks inside a `{…}`. Needs Datajack 1.4, except for names asked for. |
| `[if: Confession is Accept]` … `[else if: …]` … `[else]` … `[end]` | Plays the first branch whose condition is true. Conditions use `is`, `is not`, `and`, `or`. |
| `[loop]` … `[break]` … `[end]` | Plays what is inside again and again; `[break]`, usually in a branch, leaves the innermost loop and goes on after its `[end]`. A loop with nothing inside to leave it (no `[break]` or `[ending]`) is reported. |
| `[set: Clues = Letter]` | Sets a decision without a choice. |
| `[counter: Trust = 2]`, `[counter: Trust]` | Declares a counter, a whole number the story counts with, and what it starts at (0 when not given). Optional: an `[add]` makes the counter it names. |
| `[counter: Money = 1000.00]` | A counter with decimals: as many as its first number is written with, here hundredths (at most 4). It counts exactly, `0.1 + 0.2` being `0.30`; `{Money}` shows it as the game's language writes numbers, `1,000.50` or `1 000,50`; a number with more decimals than it keeps is reported. Saves keep it as it reads, `1000.5`. Needs Datajack 2.1. |
| `[gauge: HP / {MaxHP} bottom right numbers = {Hero}]`, `[gauge: HP none]`, `[gauge: none]` | A counter shown as a bar on the stage, out of a number or of what another counter holds, until taken away: in a corner (`top left` unless `top right`, `bottom left` or `bottom right`), sliding as the counter changes (at once for players who ask for less motion), green, gold then red as it empties unless given `green`, `blue`, `red`, `gold`, `purple` or `pink`; `numbers` writes what it holds out of what; after `=`, its name, values allowed, else the counter's. A new `[gauge]` for the same counter replaces it. Saves keep it. Needs Datajack 3.3. `on Bryn` after its looks, `[gauge: HP / 30 numbers on Bryn = HP]`, shows it on Bryn's card in the party row, in no corner, and `on Rat A` on that foe's card (Datajack 3.13). `on the party`, `[gauge: XP / {Next XP} blue numbers on the party = Level {Level}]`, gives it to the whole party: it shows over the cards of the party check (the Party button, `[check party]`) and nowhere else, neither in a corner nor on a card, for what the party shares, its experience say (Datajack 3.16; earlier players show it in a corner). |
| `[ask number: Bet = 10, from 1 to {Money}]` | Asks the player for a number, for a counter (made by it when not declared, with the decimals of the number proposed). The bounds are numbers or counters in braces, read when the number is asked; either may go. The field takes digits with one comma or point for decimals, whatever the language, spaces ignored, a minus only when the lowest bound is below zero; it says what it understood, and refuses what lies out of bounds or has too many decimals, saying why. Nothing typed takes the number proposed. `Bet as Mise = 10` names the field *Mise* for players, in a translation (Datajack 3.16.1; an older one shows the counter's name). Needs Datajack 2.1. |
| `[ask code: Vault door = swordfish \| sword fish]`, then `[if: Vault door is right]`; `, exact` at the end | Asks the player for a code, at most 64 characters, typed or pasted: a riddle's answer, a door's code, a pass code a game made elsewhere gives its winners. The decision named holds `right` when the code is one of the answers after `=` (separated by `\|`), `wrong` otherwise, and is tested, set and shown like any decision; case, accents and spaces do not count, unless `, exact` (for base64 codes). The story keeps the answers as written; the page asking stays in the text box while the player types; the log says the answer was right or wrong, never what was typed, and saves and the routes keep only the result. Retrying is a `[loop]` with a choice. A code without an answer, and a test of a code never asked, are reported. `Riddle as Énigme = …` names the field and the log's line *Énigme* for players, in a translation, the decision still `Riddle` (Datajack 3.16.1; an older one shows the decision's name); a name the story knows whole, ` as ` and all, stays whole. Needs Datajack 3.13. |
| `{hour}`, `[if: hour >= 22 or hour < 6]`, `weekday`, `time away`, `now` | Counters every story has, read from the player's clock as the story plays: `hour` (0 to 23), `weekday` (1 for Monday to 7 for Sunday), `time away` (minutes since the profile last played the game: its last choice or answer, or leaving it; 0 the first time), `now` (seconds since 1970, to time the player: `[set: Start = {now}]`, later `[set: Took = {now}]` and `[add: Took -{Start}]`; Datajack 3.2). Tested and shown as any counter, never changed by the story (reported if it tries), kept out of saves and of the points of the routes. A decision or a counter the story declares under one of these names is its own. A story using them plays differently depending on when it is played. Needs Datajack 2.1. |
| `[enter: card1 {Card}]`, `[card1: {Card}]`, `[bg: {Place}]`, `[illustration: {Scene}]` | A picture named by a decision's value: the one named like the value the decision holds as the tag plays, `queen-hearts` for `Card = queen-hearts`, with no branch. The tag makes an entry for each of the decision's values, each waiting for its file in Cast & files, and a game carries them all. Only decisions, in tags showing a picture; a name of one word, words joined before or after the value allowed (`[enter: attack-{Foe}-left]`, `[bg: lair-{Foe}]` show `attack-rat-left` and `lair-rat` while Foe holds rat; the joined name needs Datajack 3.13). A decision only a choice made works too, with the values of every choice on it, whether the tag comes before or after them. Needs Datajack 2.1. |
| `[set: Drawn = random]`, `[set: Drawn = random not in Dealt]` | Gives a decision one of its values drawn at random; `not in` leaves out those another decision holds, by name: a card dealt is not dealt again. Nothing left, nothing changes. Saves keep the draws, as for counters. Needs Datajack 2.1. |
| `[set: Dealt = {Drawn}]` | Gives a decision its value named like the one another holds: the card drawn joins those dealt. Needs Datajack 2.1. |
| `[character: card1 = card]` | A character showing another's pictures: where its own expression has no file, the one of the same name of `card` is shown, and its entries are made there, where the files go. Ten places on a card table, one deck of pictures; look-alikes. Needs Datajack 2.1. |
| `[character: Moth as Teigne]` | The name players read for a character in the language of the text: on its speaker's plate, on its card in the party's or the foes' row, and as the card's name a choice on cards offers (`> Teigne A = First`, in that text). Tags still name the character as the story does, `[foes: Moth]`, `[shake: Moth A]`, and its style is still `.moth`. A translation names it in its own words, which change only its language's; a character without words shows its own name. The words after ` as ` keep their commas and non-breaking spaces. Needs Datajack 3.13. |
| `[character: Bryn (feminine)]`, `Moth as la teigne (feminine)`, `{Foe: vaincu \| vaincue}` | Grammatical gender, for languages whose words agree with it. A value's words, or a character's name, end with its gender in the language of the text, `(masculine)`, `(feminine)` or `(neuter)`; a character's alone when its name stays as it is. A value without one takes the gender of the character it names, a foe's card included (`Moth A`), so the party's members and the foes are marked once, on their characters. In the text, the decision's name, a colon, then one form per gender in that order, parted by `\|`: `Et voilà {Foe} {Foe: vaincu \| vaincue}.` reads *vaincue* while Foe holds the moth; a value with no gender, or several that differ, take the first form, and two forms are enough for a language without neuter. A gender misspelt, `(féminin)`, is reported and read as words; an agreement naming a counter or a name asked for, with more forms than genders or an empty one, is reported. Needs Datajack 3.15. |
| `[list: Board = 16 × none]`, `[list: Hand = cat \| dog]`, `[list: Queue]` | A list: values in numbered places, from 1, under one name, declared with what it holds at first (a number of the same value, values with `\|`, or nothing). Lists are every chapter's, written back with the definitions. Saves keep them. Needs Datajack 3.0. |
| `[set: Board 3 = cat]`, `[set: Board Cell = {Animal}]`, `[set: Board 2 = {Board 1}]`, `[unset: Board]` | A place given a value: written, or in braces what a decision, a counter or another place holds; the place a number or a counter's name. A place past the end makes the list longer. `[unset]` empties it. |
| `[add: Queue = {Cell}]`, `[take: Cell = first of Queue]`, `last of` | A value added at the end; the first or last taken out, into a counter (as a number) or a decision (as the value of that name): a queue, to go through cells one after another without recursion. |
| `[shuffle: Deck]` | The places mixed, from the game's draws: a save resumed shuffles as the game would have. |
| `[sort: Turns = places of Speed, highest first]`, `lowest first` | A list given the numbers of another's places, from the one holding the highest number (or the lowest), places holding the same keeping their order and those holding no number coming last: with the party's speeds in `Speed`, `Turns 1` is the place of the quickest, the turn order of a fight. Needs Datajack 3.13. |
| `[sort: Marching = members of the party]` | A list given the names of the party's members, in the order the player set them in, or the order written while the player set none: a fight sorting it at the start of each round asks for the members' moves in the player's order, `[if: Marching 1 is Bryn]` testing who comes first. Needs Datajack 3.17. |
| `{Board 3}`, `{Board Cell}`, `{Board size}`, `[if: Board Cell is cat]`, `[if: Queue size > 0]`, `[set: Near = {Counts 2}]` | A place shown, tested, or read back into a counter as a number; `size`, how many values the list holds, compared with a number or a counter (`[if: Cards size < {Cut}]`, Datajack 3.3: the format cannot tell 3.2.1 from 3.2.0, which compares the size with 0). |
| `[choice: Cell grid 4 × 4 from Shown with tile]` | A choice shown as rows of picture buttons, numbered from 1, left to right then down, up to 30 × 24: each shows the picture of `tile` named like what its place of `Shown` holds (the value itself without one), and picking one gives `Cell` its number. The arrows move from tile to tile in every direction, round from the end of a row or a column, and bring the focus back to the tiles from elsewhere on the page; Enter or Space picks. The tile's entries are made for every value the story's lists may hold. A line under it, `> {Left} cells left to open`, is shown in the text box while the grid waits, its values filled in each time (Datajack 3.2); a longer one is read page by page first, the grid keeping its last page. `, marking Flag` at the end gives a second way to pick a tile, a right click or F, which gives its number to `Flag` and 0 to `Cell` (picking does the reverse): to mark a tile rather than open it (Datajack 3.2); between its tiles, a right click or a long press does nothing, so the text stays. `, edge to edge` after the tile sets the tiles against each other, with no space between them, each picture drawing its own border if it has one: `with tile, edge to edge, marking Flag` (Datajack 3.13). Needs Datajack 3.0. |
| `[counter lasting: Coins = 0]`, `[decision multi lasting: Bag = Key \| Lamp]` | A counter or a decision the profile keeps from one playthrough to the next: within one it behaves as any other, going back undoing what was added or taken, and a new playthrough starts with what the last one left. What the player carries, apart from what the game knows (`[remember]`). Needs Datajack 2.0. |
| `[shown: Bag, Coins]`, `[shown while not zero: Luck]`, `[shown after an ending: Trust, endings reached]` | What players see in their **Journal**: decisions while they hold something (a bag its items, until taken away), counters their number, and with `endings reached` the endings reached; always, or once the profile has reached any ending. `while not zero` shows a counter only while it is not 0; a decision named there shows as with `[shown]`, and the endings reached once there is one. Nothing unless the author says so. Lines among the definitions, names separated by commas; the Index writes them too. `while not zero` needs Datajack 3.7. |
| `[shown: MikaBond as Bond with Mika]` | The name players read in their Journal for a decision or a counter, in the language of the text: a translation writes its own (`[shown: MikaBond as Complicité avec Mika]`), the others' kept. The words keep their non-breaking spaces, but not a comma, which starts the next name. Needs Datajack 3.13. |
| `[add: Trust]`, `[add: Trust 2]`, `[add: Trust -1]` | Adds to a counter: 1, or the amount after its name. `[set: Trust = 0]` gives it a value. |
| `[add: Money -{Bet}]`, `[add: Money {Bet} * 2.5]`, `[set: Score = {Points}]`, `[if: Money >= {Bet}]` | A counter counting with another: adding, taking or setting what another holds, times a factor if wished, and comparing with it. Counters with different decimals count together exactly, the result rounded to what the counter keeps. Needs Datajack 2.1. |
| `[set: Weather = random 1 6]` | Gives a counter a whole number drawn between the two, both included, so that the same choices may lead elsewhere. A save keeps the draws, and going back does not draw again: a player cannot draw until it suits them. Needs Datajack 1.4. |
| `[if: Trust >= 3]`, `Trust < 2`, `Trust is 3`, `Trust is not 0` | Compares a counter with a number: `>`, `>=`, `<`, `<=`, `is`, `is not`; combines with the rest by `and` / `or`. |
| `[unset: Clues = Key]`, `[unset: Clues]` | Takes a value away from a decision, or every value: tests of it are no longer true, as if it had never been set. |
| `[ending: The Empty Room]`, `[ending: The Empty Room = La Chambre vide]` | Ends the path here: the player has reached this ending (named endings are counted). After `=`, what players read of it in the text's language, the name before it being how the story knows it. |
| `[no going back]` … `[no going back: off]`, `[no going back: until an ending]` | A part played forward only: as in game mode below, no going back, saving or loading, but its choices are points of the routes as usual, shown without *Play from here*, which would take the player back. `until an ending` lifts it once the player has reached an ending of the game: a second playthrough may go back, save, load and play from the routes. Needs Datajack 3.2. |
| `[game mode]` … `[game mode: off]`, `[game mode: until an ending]` | A part played as a game: there, players cannot go back, save or load (Back, the keys, the log's lines and the Save and Load buttons say why), so that a card drawn or a mine opened cannot be undone; the log and the journal can still be read, and the game keeps saving itself, to resume where it was left. Its choices make no points in the routes, which go from the choice before it to the one after. Cyberdeck's preview lets the author go back anyway. The mini games are played so. `until an ending` lifts the lock once the player has reached an ending, the routes still leaving the game out. Needs Datajack 3.2. |
| `[to be continued: Marie's story goes on in the next update.]` | What players read when the game runs out of the chapters it holds, a game exported with only some of them: the last one passed counts, so one at the start speaks for the whole story and one inside a route for that route. `[to be continued: none]` goes back to the default, *To be continued…*. Needs Datajack 2.1. |
| `[remember: The ghost's name]` | The profile remembers it for good, in every later playthrough; going back or loading an older save does not forget. |
| `[forget: The ghost's name]` | The profile forgets it, for good: a lasting flag the story can also clear, a key used up or a promise broken. Going back does not undo it either. Needs Datajack 2.0. |
| `[if: remembered The ghost's name]`, `[if: not seen ending Departure]` | Tests what the profile remembers, or the endings it has reached in any playthrough; combines with decisions by `and` / `or`. A memory or ending may be tested before the place naming it; one named nowhere is reported as a typo. |

Story directives must be alone on their line: those that declare, change, ask for or show what the story keeps
(`decision`, `counter`, `list`, `stats`, `character`, `set`, `add`, `unset`, `shuffle`, `sort`, `take`, `ask`, `ask number`,
`ask code`, `gauge`, `shown`), shape its path (`choice`, `if`, `else if`, `else`, `end`, `loop`, `break`, `play`, `only if`,
`ending`, `remember`, `forget`) or make a dungeon and its walk (`dungeon`, `at`, `view`, `every step`, `walk`,
`stop walking`, `place party`, `observe`, `step sound`, `bump sound`, `door sound`). Names are compared ignoring case.

**Decisions.** A decision is what the story remembers of a playthrough: a name and the values it
may take, `Confession` being `Accept` or `Refuse`. Until a choice or a `[set]` gives it one, a
decision holds no value: `[if: Confession is Accept]` is false and
`[if: Confession is not Accept]` is true. An ordinary decision holds one value at most, each new one
replacing the last, which suits an answer or a route. A `[decision multi: …]` gathers values, which
suits what the player found, met or visited: `Clues is Letter` is true once the letter is found,
whatever else is. `[unset]` takes a value away when the story needs it gone, a key lost or a
promise broken. Decisions belong to the playthrough: a new game starts without any, a save keeps
them, and going back undoes them. What must outlast the playthrough is a `[remember]`.

**Counters.** What a story counts goes in a counter rather than a decision: affection, trust,
money, the rounds of a fight. `[add: Affection]` after a kind word, `[add: Affection -1]` after a
cold one, then `[if: Affection >= 3]` where it matters. A counter starts at 0, or at what
`[counter: Affection = 2]` declares, and like decisions it belongs to the playthrough: a save keeps
it by name, going back undoes what was added. A loop may count its rounds and leave after the
third:

```text
[loop]
[add: Rounds]
The blades meet again.
[if: Rounds >= 3]
[break]
[end]
[end]
```

A name is a decision or a counter, never both. Counters are declared and kept like decisions
(Definitions, Index), and a game using them needs Datajack 1.2 or later.

**Definitions.** Decisions, counters and styles belong to the whole story, wherever they are declared: any
chapter may use them. A declaration written among a chapter's pages stays there, a card of the
storyboard and a line of the chapter's text export; one written above the first heading of a text
that has headings, as the whole story's export writes them, belongs to no chapter and lives in the
project's **Definitions** tab. A decision a choice makes without any declaration is made by use:
later choices may add values to it; so is a counter an `[add]` makes, starting at 0. A definition is declared once: another declaration of it is
refused, unless it replaces the first in place (editing its card, importing its chapter again).
A declaration may change the values of a decision, but never drop one still used elsewhere.

**Styles and CSS.** The Definitions tab also holds the project's CSS. Each class is a style:
`.ghost` draws `[style: ghost]`, and a declared style takes the class of its name too, spaces as
hyphens (`.whisper` for Whisper, `.chapter-title` for the style `chapter title`). Only how text
looks is kept: colours, fonts (the project's own, or those on the player's computer), sizes up to
1.5 times the text's, spacing, shadows, borders and padding up to a quarter of the text's size,
transforms, filters, transitions and animations with their `@keyframes`. Rules on anything but class names, positions, anything that loads or computes
(`url()`, `var()`, `attr()`, `@import`) and escapes are left out, and the tab lists what was left
out and why. The classes are renamed `author-<name>`, so that they reach the story's text, title
cards, text box and name plate, and never the player's own buttons and panels; players check a game's CSS again, and the
content security policy refuses anything from outside whatever happens. A paragraph holding a style
that draws text larger is cut into pages as if all of it were that large, so that its pages always
fit; pages cut before their style grew, or before a value they show grew longer, are listed in the tab, and editing one cuts it again.

**Title cards.** With *Show each chapter's title* on (Definitions), each chapter's title comes over
the stage as the chapter starts, before its text; moving on passes it, or it goes by itself. The
title takes the style `chapter title`, and the ending's name on the end screen the style `ending`:
declared like any style (`[style: Chapter title = gold, large, fade-in]`), or a class of the CSS.

**Text box and name plate.** The style `text box` draws the box the text is in, and `name plate`
the plate of the speaker's name: their colours, borders, rounded corners and shadows, declared as a
style or written as the classes `.text-box` and `.name-plate` of the CSS. A style or class named
after a character draws her plate alone (`.marie`), and a colour given to a character in Cast & files
colours her name. Two images, `text-box.png` and `name-plate.png` dropped in Cast & files, frame the
box and the plate, stretched by their edges so that their corners stay whole at any size. Stronger
contrast, in the player's settings, still puts a plain box behind the text, and the menus stay
Datajack's own. Needs Datajack 1.4.

**Branching.** A story is made of blocks, which keeps it readable however many routes it has. A
branch that reaches an `[ending]` stops there; one that does not
continues after its `[end]`. So routes that end their own way end inside their branch, and those
that share what follows simply do not end: the shared part, a common ending included, comes after
the block, in the branch holding it. Blocks go inside blocks as deep as the story needs.

```text
[if: Trust is Low]
The door stays shut.
[ending: Locked Out]
[else]
[if: Key is Found]
— Marie: You found it.
[ending: Together]
[end]
[end]
Nobody came. The night went on.
[ending: Alone]
```

Here *Locked Out* and *Together* end inside their branches; every other path reaches *Alone*.
A place the player comes back to, a hub or a retry, is a `[loop]` whose choice leads to a `[break]`;
the places already visited leave its choice when their options test a `[decision multi: …]` that each
visit `[set]`s:

```text
[decision multi: Visited = Library | Park]
[loop]
[choice: Where]
> The library = Library [if: Visited is not Library]
> The park = Park [if: Visited is not Park]
> Go home = Home
[if: Where is Library]
[set: Visited = Library]
Dust and silence.
[else if: Where is Park]
[set: Visited = Park]
Wind in the trees.
[else]
[break]
[end]
[end]
```

An ending reached from far apart, a bad end met in chapter 2 and again in chapter 5, is a **scene**:
pages of no chapter, written once under `# Scene: Name` and played wherever `[play: Name]` is.
Once the scene is over, the story goes on after the `[play]`, unless the scene ended it:

```text
# Chapter 2
[if: Answer is Lie]
[play: Caught]
[end]
The guard lets you pass.
# Scene: Caught
— Guard: Stop right there.
[ending: Caught]
```

In the storyboard, a `[play]` card's panel has **Open the scene**, and a scene's board says where it
is played from, each a link back to that `[play]` or walk.

A route that fills whole chapters, Marie's chapters 3 to 6 and Jules's 7 to 10, is a series of
chapters each under `[only if: Route is Marie]` or `[only if: Route is Jules]`: those of the other
route are passed by, and the story goes on with the next chapter played.

What no path can reach, after an ending or after a block whose branches, `[else]` included, all end, is
reported at import (*Never reached*) and shown faded in the storyboard. A block without `[else]`
can always be passed by.

After the character's name, the words of `enter`, `exit` and `move` may come in any order; an
unknown word in `enter` is the expression. Without a position, characters place themselves: the
first on the left looking right, the second on the right looking left, the third in the centre,
and nobody moves when someone leaves. Characters look towards the middle of the stage unless told
otherwise; a sprite is mirrored to do so only when the author has said which way it was drawn
looking (never for sprites drawn facing the viewer). Animations not written take the project
defaults: entrances and exits fade over 0.4 s, moves glide over 0.6 s.

Characters, expressions, backgrounds, music, sounds, illustrations and videos are created by being
named in the text, as are endings, memories and counters: nothing needs declaring but styles, lists,
dungeons, foes' stats and the decisions no choice makes. They go away once nothing names them any more (`calm` replaced by `loud`, the values of
options renamed), and no undo could bring them back; one with a file or a setting of the author's is
offered for removal in Cast & files instead, so that no file is lost unasked (removing it forgets the
undo steps that would bring back what named it). A
directive whose name looks like a misspelled keyword (`[backgound: …]`) is reported rather than
taken for a new character. Images and sounds are then given to these entries by file name:
`rooftop.jpg`, `marie-smile.png` (Marie's `smile`), `marie.png` (her `normal`), `calm.mp3`,
`door.wav`, `opening.webm` and its captions `opening.vtt`, the frames `text-box.png` and
`name-plate.png`; case, spaces, hyphens and underscores do not matter. An entry without a file shows as
a placeholder. An animated picture (WebP, GIF or PNG: a character, a background, an illustration, a
grid's tile, the gallery's picture enlarged) is played by the stage itself, frame by frame, from its
start each time it is shown, in every browser (Firefox, left to it, plays a
picture once per page); one that plays once stops on its last frame, which players who ask for less
motion see at once. `docs/guide/examples/falling/` makes a character fall that way, its pictures
made by `scripts/examples/falling_assets.py`; so does Knee-Deep's hero, who also springs back up. Browsers without `ImageDecoder` show the file as it is.
The browser checks run in Chrome; those exporting `firefox = true` run in a headless Firefox too.

A paragraph longer than the textbox is cut into several pages. Each page takes as much as fits, then
ends at the last sentence end on it; with none, once the page is half full, after a `;` `:` or spaced
dash, then after a `,`, and otherwise at the last word that fits. A quotation (`« … »`, `“ … ”`) is
broken inside only where no such pause comes before it.

## Editing (Cyberdeck)

A **project** holds the whole game. Its screens:

- **Storyboard**, first at the **story's level**: every chapter as a card in playing order, with its
  page count and endings; chapters following one another under the same `[only if]` framed together
  as a route, the condition written once. A chapter's panel opens it, previews from it, exports it as
  text, renames or removes it (Ctrl+Z puts it back), and sets its condition, for it alone or for its
  whole route. The arrows move the focus, Enter opens, Ctrl+Shift+arrows and Ctrl+X, Ctrl+V move
  chapters, Delete removes, N adds one, P previews. Scenes follow, with the chapters and scenes
  playing each, which removing one warns about; a scene exported as text and imported again replaces
  itself. **New chapter** and **New scene** begin one with no page yet (`Chapter 2`, `Scene 1`,
  renamed at will), to be written page by page: a story needs no text to start from. **Start without
  a text**, in the Import tab of a new project, does the same for its first chapter. **↑ Story**, or
  Esc at a chapter's top level, goes back up.

  Inside, the chapter, or scene, as a grid of cards, read left to right and top to bottom, like a
  slide sorter. Pages and choices are numbered; pages inside branches carry the branch letters and
  colour (12a, 12b, 12ab when nested), the main line resuming after the longest branch. Endings,
  memories, breaks, plays of a scene (▷), assignments, definitions (◇) and
  staging are chips between cards, each opening for editing like a page. Each condition, and each loop (↻, its
  pages numbered on the main line), is **one block**, which
  selects, drags and moves as a whole: small, it shows its branches inside its frame; holding more
  pages than the limit set above the grid (5 by default, kept in the browser), it is a single
  stacked card giving its routes and pages, so that it never passes for a page. A block says when
  paths end inside it (★ every path ends, ★ 1 path ends, ★ by each branch). Pages that no path
  reaches are faded, explained in the panel, counted on the blocks holding them (⚠ 1 never
  reached, even on a block shown as one card) and above the grid. **Enter** or a
  double-click opens a block: its branches become lanes, the path above the grid leads back
  (**Esc** goes up a level), and an empty branch shows a place to write its first page.
  Everything works without a mouse. The arrows move the focus (up and down by row, as laid out)
  without selecting; **Space** selects the focused element, and adds to the selection only next to
  it, in the same list: further away, it starts again from there, so that a selection always moves
  as one piece. Shift+arrows select a run, Ctrl+A the whole list, Esc lets go.
  **Ctrl+Shift+←/→** moves the selection one place, out of the block past the start or end of a
  branch; **Ctrl+Shift+↑/↓** moves it to the row above or below, into the next branch inside a
  block. **Ctrl+X** then **Ctrl+V** moves it anywhere in the chapter, after the focused element, at
  any level. With the mouse: click selects, Ctrl+click and Shift+click add, dragging moves (onto
  the path above, out of the block). Delete removes the selection; Ctrl+Z undoes. The panel beside
  the board shows the focused card in full, with its staging, or what a block holds, and **In
  this view** lists the decisions, counters, memories and dungeons the cards shown use: declared, given, emptied,
  tested, remembered, walked; a name there opens it in the Index. A walk is a card drawing its
  dungeon small, from above: floor, doors, marks by their letter, ways out lit and the start square
  outlined. In a window narrower than 1000 pixels,
  the panel slides over the board from the right edge, opened by a click on a card, an edit or
  **Alt+P**, and put away by its handle. **Alt+G** comes to the board from anywhere in the project,
  on the selection, or on the first card selected when there is none; from a page being edited,
  it goes to its card, and back. The
  **Tree** view shows each condition's branches side by side, to read the progression; its cards
  are edited, not moved. The **Graph** view draws the whole story as a map, laid out by itself:
  chapters one under the other, each choice and block forking into its branches and joining again,
  loops, endings where paths stop, each walk forking into its dungeon's ways out, and scenes apart,
  linked to each `[play]` that calls them and each walk whose marks, every step or menu play them. Drag or
  the arrows move it, the wheel or + and − zoom, Tab goes from box to box and Enter selects one and moves to
  its panel (Esc comes back); a box selected opens its
  card in the grid, adds a branch to its block or an option to its choice, or moves its branch.
  The **Text** view shows the level being worked on as the text it imports from, the whole chapter
  or the block opened in the grid, edited like a document with the tag editor's chips and
  suggestions; saving writes that part anew in place (pages and choices left as they were keep their
  identifiers, so saves made on them still resume there), its problems listed as in Import, and
  Ctrl+Z on the board puts the old text back. Leaving it with changes asks first.
  **B** adds a block after the focused card, written as text (`[if: ]`, `[else]`, `[end]`, ready for
  its condition); **E** edits a block's own text, its conditions and branches, as a page is edited,
  while Enter keeps opening it. A block's panel says how to do each.
  **Enter** on a card edits it, page or assignment, staging, ending, memory, break, as the text
  that imports into it, tags drawn as chips coloured by kind (red when the import would object,
  the reason shown under the text). Typing `[` suggests directives, then what each one takes as the
  tag goes: characters, expressions, positions, backgrounds, music, sounds, illustrations, scenes,
  styles, decisions and their values, endings and memories; **Insert tag** offers them by group,
  blocks (`[if]`, `[loop]`) written whole with the caret inside; a suggestion picked in the middle of a
  tag adds the space that follows. Backspace and Delete remove a chip whole and the arrows step over
  it, while a click into one, or **Alt+←** / **Alt+→** beside it, steps inside to change what it says;
  a line under the text says so whenever the caret is beside a tag. The text field stays underneath, so undo, copy and paste work as anywhere: problems show as you type, a page grown too long is
  cut as an import would, a new speaker becomes a character, and the page keeps its identifier so
  that saves on it stay valid. **N** writes new pages after the focused card the same way.
  **P** previews from the focused page or choice: Cyberdeck finds a way a player could get there
  (from the start of its chapter, then of the story, trying options at each choice), so that the
  preview opens with the stage and decisions of that path, as a save made there would. A page only
  reached through memories or endings of earlier playthroughs is previewed taking them as known.
  The preview's **State** button shows, beside the stage, each decision, counter and name as they
  stand on the page shown, what the profile remembers and the endings it has seen, and lets the
  author change any of them by hand to try what follows: a decision's value, a counter's number,
  a name, and memories and endings seen that no way through one playthrough could give (the cat
  knowing the player, as on a second playthrough). During a walk, it shows the party's square and
  facing too: typing a floor square (`4,2`) or picking a facing puts the party there, nothing playing on
  arrival, to try a part of a dungeon straight away. Memories and endings so changed are kept for the
  next previews, as a player's would be; the clock's counters stay as the clock reads them. The
  preview has the **Routes** too, from its first page, as Datajack shows players theirs: the routes the previews explored (before any, it opens on every path),
  previewing from any point of them, `[no going back]` or not; **Every path** shows the routes explored
  from the story itself, every option of every choice taken from the start, each choice from a few
  of the states it is reached in; a choice or an ending still missing, opened only by some values
  (Sakura Week's bonds of 2 or more), is searched for, the paths nearest to those values first, and
  its way drawn. The screen says when some are still missing, past a grid of picture buttons for
  instance. Each point tells, hovered, all its values, and previews from them; an option only other
  values open has its own ▶, previewing from a path where it is offered. A choice a loop asks again
  (a second stop of the afternoon) is drawn after the first, and an option leads to every place its
  paths went, so that every line goes forward and every point is reached by one.
  Ctrl+Enter saves, Esc cancels, Ctrl+Z undoes. The card being edited is marked (✎), the panel's
  title too while changes are not saved (●). Nothing written is thrown away unasked: opening
  another card, Esc, another chapter, another tab or leaving the project first asks to **Save**,
  **Discard** or **Keep editing**, and the browser asks before the page is closed.
- **Definitions**: the project's own decisions, counters, styles, lists, dungeons and foes' stats, edited as their declarations; those
  declared in chapters, each with where it is, to show or to **Move to Definitions**; those made
  by use, to declare here. Then the CSS of the styles, and title cards.
- **Index**: every decision, counter, memory and dungeon, by kind in sections folded until opened, with a
  filter by kind; each with its values (a dungeon its marks, `R` · `play Rats, once`) and every place that declares, gives, empties, tests or shows it
  (`Chapter 2 · page 7a`, `after 5`), grouped by use, a click away. A dungeon's marks use names at
  every walk of the dungeon, worded by their letter (`played by mark R`, `given Drain by mark D`). The search finds names and
  values: `Truth` finds the decision `Answer`. Below them, **Stats of foes** lists each kind's stats with what its
  cards' counters start at (`Rat` · `HP starts at 12 and Speed starts at 4`), each card counting in its own,
  `HP of Rat A`; a decision naming the card aimed at (`HP of {Aim}`, `on {Aim}`) counts as shown. First, what looks forgotten across the whole story,
  as an IDE would point it out, each with what to do: a decision or value tested but never given
  (that condition is never true), a memory tested but never remembered, an ending no path reaches, a
  scene never played; and, less pressing, a dungeon nobody walks, what is declared or given but never used (tested nor shown), a
  value given but never tested. A value or a counter copied, compared with, or read in the journal counts as used, and so does the
  last value left once a decision's others are tested. With nothing to look at, it says what it checked. A decision or a
  counter opened says whether players see it **in their journal**: never, always, a counter only
  while it is not 0, or once an ending is reached, the menu writing the `[shown]` line among the
  definitions. **Rename** on an opened decision or counter, or a click on one of a decision's values,
  renames it: the identifier stays, every `{…}` showing it is written again in every language, and the
  old name joins its former names, so that saves made before still find it. A name another entry bears
  (or bore), an empty one, or one the tags would not read back is refused with the reason; **Undo**
  gives the old name back. The clock's counters, a dungeon's decision and foes' stats are not renamed
  there. Pictures named after a value (`[bg: lair-{Foe}]`'s `lair-rat`, a street's buildings, a grid's
  tiles, a foe or a card named like it) keep their names: renaming a value lists them under the field,
  since the story stops finding them unless they are renamed too.
- **Shortcuts** (the header button, or `?`): every shortcut by screen; click one and press the new
  keys to change it, Cyberdeck asking before taking keys another action uses. Changes are kept in
  the browser; *Default* and *Reset every shortcut* bring the defaults back. **Alt+PageUp** and
  **Alt+PageDown** go to the previous and next tab; each tab may be given keys of its own there.
  Alt is left out of the defaults for single tabs: browsers keep Alt+digits for their own tabs.
- **Appearance** (on the projects screen and in the header): Cyberdeck's own look, kept in the browser.
  A preset (*Cyberpunk*, the default, *Graphite*, *Paper*, *Dusk*, *Playground*, bright
  and meant for children, *Forest*, *Ocean*, *High contrast*), or each part in
  depth: the background, one colour or a gradient from four corners; the readable box under the text,
  dark under light text and light under dark text; the font, the text's colour and the titles';
  the borders' colour and kind (solid, dashed, dotted, double, none). Colours are picked or typed as
  `#rrggbb`; the contrast of the text and titles is shown, with a warning under 4.5:1 (WCAG AA). The
  colours the screens give meaning to (errors, warnings, the storyboard's kinds) are darkened or
  lightened until they read on the background. The preview's stage is not touched: a game wears its
  author's look. The look is CSS custom properties (`--look-…`) set on the page's root
  (`packages/stage/src/look/`), which only the applications' own styles use.
- **Import**: paste text, or open a `.txt` or Word (`.docx`) document. Problems are listed as you type, against what the
  project already has: its characters, positions, decisions, endings, memories, scenes, styles and
  the classes of its CSS are known names, and where each decision and style is declared.
  **Import as** says where the text goes:
  - *New chapters*: each `# Title` becomes a chapter, after those of the project.
  - *Pages at the end of a chapter*, the chapter chosen in **Chapter**: the text continues it, its
    `# Title` lines ignored.
  - *In place of a chapter*: the text replaces the one chosen, which keeps its place and identifier,
    so that saves inside it resume at its start; the way back from an edit in Word.

  The text's first line chooses by default: `[import: chapter]` with the `# Title` of a chapter of
  the project replaces it, `[import: pages]` goes at the end of the last chapter, anything else
  makes new chapters. Scenes (`# Scene: Name`) go in whatever the choice, one named like a scene of
  the project replacing it.
- **Cast & files**: drop images, music, sounds and videos (illustrations, voices and frames
  included); each file goes to the entry it is named after, replacing the file it had (the old one
  is deleted). A file's kind is known by its extension, whatever type the system gives it (`.ogg`
  arrives as `audio/ogg`, `application/ogg` or nothing at all); a file Datajack does not play is
  said so, apart from one no entry is named after. A `.zip` of files goes in as if unzipped and its
  files dropped, its folders passed over and what systems add beside them left out. A picture of more
  pixels than 3840 × 2160 (an SVG apart) is pointed out with its size as it is added, since it can slow a game down or
  be too much for a phone; its file is kept as it is. Each kind is a section folded until opened, saying how many entries lack a file,
  with a filter by kind; names the story no longer uses but that keep a file come last, to remove.
  **Dungeons** lists the pictures each dungeon is drawn with, the views drawn for a square and
  facing (`View from 2,2, facing east`), which are backgrounds too, the pieces of its wall set
  (`front left 1`, `Piece of the wall set stone`) and the pictures standing in its squares
  (`barrel`, `Standing on the squares B`), which are pictures of characters too; none count as
  unused. A file named after a wall set and a piece (`stone-front-left-1.png`) adds that piece.
  Each character may be given a colour for its name. Characters say which way their sprites were
  drawn looking, and how they are drawn: *full body*, standing on the bottom of the stage, at most
  960 pixels of its 1080, or *upper body*, as most Japanese visual novels draw them, at 1300 pixels
  whatever the file's size, the head near the top and the rest past the bottom of the stage. The
  project chooses for all its characters, each one may differ (Datajack 3.2). A font file (`.woff2`, `.woff`, `.ttf`, `.otf`) becomes a font of its name, which
  the CSS names: `font-family: "Cinzel"` for `Cinzel.woff2`. It is measured as it is added, how
  much wider or narrower than the text box's font it draws text, and pages in it are cut by that.
  Every game archive carries all the project's fonts; the player loads them from the archive, as
  bytes, never from elsewhere.
- **Details**: description, credits and cover, shown in players' libraries. While a language other
  than the first is shown, two more fields give the game's name and description in that language,
  which a library in that language shows (Datajack 3.13); left empty, the first language's show.
  The cover is shown at 16:9, cut to fill it; Details says when an image is far from that shape, or very large. A picture named `cover`
  dropped in Cast & files, alone or in a zip, becomes the cover of a project that has none.
- **Export**: the release label, the chapters to include (of those left out, players see their
  titles, only how many there are, or nothing at all, as the author chooses) and, in a story of several languages, the
  languages players get (the first always; another only once it has a text for every chapter
  and scene the game carries, the tab naming those it lacks); and the whole story **as text**, in the
  language shown, its paragraphs one page each or as written. A game of some chapters carries only the scenes and
  dungeons those chapters reach, followed as far as they lead (a scene playing another, a dungeon's marks and every
  step, a walk's Menu button), and only the pictures, music, sounds, voices and videos of those: a free prologue
  holds nothing of the paid chapters' scenes or maps. The tab says how many scenes the game carries, and names the
  dungeons it leaves out. The whole game carries every scene and dungeon.

**Text export** writes the story back in the syntax it was written in, with everything changed in
Cyberdeck: each page its own paragraph (so that the import cuts pages where they were), or, chosen in
the Export tab, its **paragraphs as written**, the pages the import cut from one paragraph joined again
by its own rules in reverse (a page of narration, or of the same speaker, goes on the one before it
when the import could not have fitted its first sentence there), for a text that reads like the one
written, to send to a translator; directives
written before a page on their own lines, those fired during its text where the typewriter reaches
them, conditions as `and` / `or` without parentheses. Importing it gives the same story: the tests
export, import, export again and compare. The whole story declares its decisions first and can
become a new project; a chapter (*Export as text* in its panel, on the story's level) leaves them out and, edited in Word
or any editor, comes back with **Import → In place of a chapter**, chosen by default when an
`[import: chapter]` text bears the title of a chapter. The chapter keeps its place and identifier
(saves inside it resume at its start). Files are UTF-8 with the mark Word and Notepad recognise.

Brackets are for directives and notes outside the story; the text of a page has none. Since
dialogue always starts with a dash and a name, no line of prose is taken for it.

In the desktop build, projects are folders on the disk, in `Documents/Cyberdeck` unless the
author chooses another folder on the projects screen (a synced one, for instance):
`<project id>/project.json`, `chapters/<id>.json` and `assets/<asset id>`, each written beside the
old version and swapped in one move. Deleting a project moves its folder to the system's trash.
In the browser, projects live in IndexedDB (the browser is asked to keep them). In both,
**Back up** downloads the project folder zipped, and **Restore a backup or a game** reads it back, on
this computer or another. Given a game exported, it makes the project again, for an author who lost
it: under the same identifier, so that players' saves still know the game, with what the game
carries (its chapters, scenes and files, the names and definitions of the project); the chapters it
left out are said, to be imported again, and entries whose file it did not carry wait for one.

**Several languages.** A story has one structure, its chapters in order, its scenes and its names
(decisions and their values, counters, endings, memories), and each language is a text laid over it;
no language is the main one, the first is only the first written. A project with nothing yet takes
the language of its first text. The language of a text is what its first line says, `[import: story
fr]`, or what the Import tab's **Language of the text** picks (a field that opens every language,
narrowed as one types a name in the editor's language or the language's own, or a code; a regional
code, `pt-BR`, is taken typed in full). In it, chapters correspond by their place: a new chapter of a
text goes to the first place its language has no text for yet, then to a new place, which the other
languages then show hollow, the title it has standing in; scenes correspond by their name, which
`[play]` uses and players never see; names are the same in every language, so they are declared from
any. **Story in**, at the top of the project, shows the story in one of its languages, nothing of the
others, or begins a new one (**Add a language…**); **Remove this language** takes out one that has no
text yet, and while the story has one language, **Change the story's language…** sets it right. A whole
story in a language other than the first (`[import: story fr]`) lays its chapters over the story's by
their place, those already translated included; the Import tab says where chapters go before importing.
Text exports always write their language, so that a text sent to a translator comes back as a
translation. Removing a chapter removes it in every language, as its confirmation says.
What players reach counts in every language: an imported translation's choices, options, branches and pages
share the identifiers of the first language's they line up with by the story's structure (`withFirstLanguageIds`),
so that the routes, the pages read and the saves carry over when players switch; a page a language has more of counts
in that language only. A translation imported under identifiers of its own shares them once its project opens, and Datajack moves a
profile's progress and saves along when a newer export is installed.
Pages are cut by each language's rules; in languages written without spaces between words (Chinese,
Japanese, Thai…), lines break between the words the browser finds, never before a closing mark nor
after an opening one. The words players read that the player itself writes (the end, the endings
count) are in the interface's language when Datajack does not speak the story's.

## Game archives

A game travels as a `.zip` archive. The whole game and a few chapters of it are the same format,
so an author may offer either for download; installing an archive of a game already installed
merges it.

```
game.json                      the project: its languages, decisions, counters, lists, names asked
                               for, endings, memories, characters, foes' stats, backgrounds,
                               music, sounds, illustrations, videos and their captions, fonts,
                               positions, styles and their CSS, title cards, the order of
                               scenes, dungeons, what the journal shows, dates, description,
                               credits; the release;
                               every chapter of the game with whether this archive includes it;
                               the scenes and dungeons it leaves out; each asset file and its
                               SHA-256
chapters/<id>/chapter.json     each included chapter
scenes/<id>/scene.json         each scene the included chapters reach: every scene in an archive
                               of the whole game
assets/cover.png               the cover, in every archive of the game
assets/backgrounds/rooftop.webp
assets/characters/Marie/smile.png
assets/music/calm.ogg
assets/sounds/door.ogg
assets/illustrations/Sunrise.png
assets/videos/Opening.webm
assets/videos/Opening.vtt
assets/frames/text-box.png     the frames of the text box and the name plate, in every archive
assets/fonts/Cinzel.woff2      the project's fonts, in every archive
```

Assets are named after their entries; content used by several entries is stored once. Datajack
treats archives as untrusted: sizes are limited before anything is inflated, decompression stops
when an entry grows past the size it declares, checksums and SHA-256 are verified, paths that could
leave their folder are refused, and every field of every document is type-checked (unknown fields
are dropped, nesting is bounded). What only the editor needs, such as the file a chapter was
imported from, or where definitions are written, is not exported.

Each document says the format it is written in. An archive takes the oldest format that holds the
game, so that players who have not updated Datajack still play it: format 1.1, which Datajack 1.0
reads; 1.2, which Datajack 1.1 reads, when a style uses `fade-in`, `rise` or `glow` or the project
has fonts; 1.3, for Datajack 1.2, when the game uses counters, voices or videos; 1.4, for Datajack
1.3, when it asks for names or has captions; 1.5, for Datajack 1.4, when it draws
numbers, shows counters or decisions in its text (or writes `{{`), frames its text box or name plate,
or colours a character's name; 2.0, for Datajack 2.0, when it has several languages, times its
choices, forgets memories or keeps lasting values, which an older player would play wrongly; then, each for the Datajack of the
same number, 2.1 for decimals, numbers typed and pictures chosen by a decision, 3.0 for lists, 3.1 for pictures turned over,
3.2 for `[game mode]`, `[no going back]` and captioned or marked grids, 3.3 for gauges and options `below`, 3.7 for
counters the journal shows while not zero, 3.13 for dungeons, codes, parties and fights on cards, 3.14 for foes' stats and
cards named by a value, 3.15 for grammatical gender, 3.16 for a gauge `on the party`, 3.17 for `members of the party`
and 3.18 for marks `also when observed` and pictures `on the floor` (`FORMAT_RULES`, in `packages/core/src/archive/playerFormatVersion.ts`, has the whole list). A game
of one language that needs nothing newer than format 1.5 keeps opening in Datajack 1.4. An older Datajack
says a newer game needs an update rather than failing on it, and Datajack 1.0 shows a game's text
without the CSS and title cards it does not know of. Projects are written in the current format, 3.18 (`FORMAT_VERSION`), and
Datajack reads every format up to its own.

An archive leaving scenes or dungeons out (`leftOut` in `game.json`) is of archive format 2, which
Datajack 3.15 reads; an older Datajack refuses it, saying the game needs a newer Datajack, where it would
look for every scene's file and lose dungeons on merging. Every other archive stays of format 1.

When an archive is installed, the newer export (by date) brings the project, the release, the
chapter list and the scenes it carries; an older archive only adds chapters still missing. Scenes and
dungeons are kept as a union: those a newer archive leaves out stay as installed, and an older archive
adds the ones still missing, so a free prologue installed after the whole game takes nothing away. A
game that lacks a scene or dungeon its story leads to all the same stops there, as at the end of the
chapters installed. Asset files go first and
`game.json` last, so an interrupted install leaves the previous state intact.

Cyberdeck exports in three ways: the story as text (to edit and import again), the whole game,
and selected chapters; the last two are this archive, made from a project's *Export* tab.

## Playing (Datajack)

### Library

After the profile, Datajack opens the library: the installed games as square cards in a grid, their
cover or, without one, their initial. A click, Enter or Space on a card unfolds the game's card below
its row (Escape folds it back); the grid is a single stop for Tab, the arrow keys, Home and End moving
from game to game. The unfolded card shows the game's cover, description,
release and chapters (those not installed counted, named, or not mentioned, as the author chose),
*Continue* from the profile's autosave, *New game*, credits, the *Routes* and the *Gallery* of
illustrations seen, and removal (saves are kept). *Add a game…* or dropping an archive installs it.
**Settings** opens the profile's settings without starting a game, the same as in a game. A game's card has its own **Settings**: they are the profile's until the player chooses *its own* there (or in the game's settings), starting from the profile's; what changes then changes for that game alone, a slower text for one, a louder music for another, and going back to *the profile's* sets them aside, and choosing *its own* again brings them back. Each card can also **Erase…** its game's progress, its saves, or both. A game in several languages has **Play in** on
its card, and the same menu in the game's Settings: the language picked is kept for that game, by each profile; Datajack's own is taken first when
the game has it. A save resumes in the language it was played in; one loaded in another language from
the game's own Load panel resumes at the start of its chapter, with its decisions. On
the desktop, games live in the application's data folder (`library/profiles/<profile>/games/<game>/…`,
assets in `library/assets/<sha-256>.<extension>`, shared by every game); in the browser, in IndexedDB.

Each profile has its own library. A game added in one profile is not in the others'; added by two,
each has its own copy, at the version it installed: one profile updating it leaves the other's
version alone, until that one adds the newer archive too, and an archive is compared with the
profile's own copy only, so nothing tells a profile what the others have. Removing a game, or
erasing the games, empties that profile's library alone. The shelf's samples are added and updated
per profile in the same way. Only the asset files are shared, named by their content: the pictures
and sounds two profiles have are stored once, and deleted when no game of any profile uses them.
Removing a profile deletes its library, on the desktop too, where its saves stay. Games installed
before Datajack 3.7.0 go into every profile there was then; a profile made later starts empty. It is
no lock, any more than the PIN: the libraries are stored side by side, as files or in the browser.

At the foot of the library and of the profiles screen, as of Cyberdeck's projects screen: the
application's version and **About** (the version again, how it runs, the licence), and online, the note that a browser may erase what a site keeps, with what to
keep as files (in Datajack, the profile, exported to a file). A new version online is offered at the top of the same screens (see
[Online, on GitHub Pages](#online-on-github-pages)).

Cyberdeck's About panel links to the licence, the guide and the repository, for authors. Datajack's,
for players, links to one page on the desktop and from files: *Download the latest Datajack*, the project's latest
release on GitHub, where a player goes when a game says it needs a newer Datajack. Online or installed it links
to nothing, the page updating itself. A build sold in a store would pass `aboutLinks: 'none'` and show
no link either.

### Controls

| Action | Default inputs |
|---|---|
| Show the whole page, then move on | Space, Enter, → (but at a choice), left click, mouse forward button, wheel down |
| Go back one step (a choice can be picked again) | ← (but at a choice), Backspace, Page Up, mouse back button, wheel up, the ◀ Back button |
| Log of past pages and choices (click a line to go back to it) | L, the Log button |
| Journal: what the author shows of what the player holds, and the endings reached | J, the Journal button (when the story shows anything) |
| Save, Load | K, D, the Save and Load buttons |
| Routes taken, where the application offers them | R, the Routes button, the tab of the dungeon map |
| Dungeon map, during a walk | M, the Map button, a click or a tap on the corner map |
| The party's cards full screen, during a walk with a party | P, the Party button |
| Skip text already read | S, the Skip button |
| Auto mode: move on by itself, until any other input | A, the Auto ▶ button |
| Fold or unfold the menu's buttons, when they are not always shown | B, the ☰ button |
| Hide the text and the menu, to look at the picture (any input shows them again); during a walk or along a street, whose framed view nothing covers, it does nothing | H, right click |
| Settings | O, the Settings button |
| Full screen | F |
| Leave a panel, or the game, which asks first (*Stay* has the focus, and Esc stays too) unless the game is over. Cyberdeck's preview asks only during a walk, along a street or in a fight | Esc, the ← button |
| Mark a tile of a game board, on a grid that marks (Minesweeper's flags) | F, right click: there only, where they do not go full screen or hide the text; between its tiles, a right click does nothing |
| Step forward, step back, turn left, turn right, during a walk through a dungeon | ↑, ↓, ←, →: there only, held down to keep moving at a steady pace; the buttons beside the view |
| Open the menu in a dungeon, during a walk that has one (`, menu Camp`) | E: there only; the Menu button beside the movement buttons |
| Back out of a choice, at a choice with an option marked `[cancel]` | Escape, right click: there only, where they do not leave or hide the text; its small button |
| Move over the options of a choice, its grid's tiles or its cards, and pick one | ←, →, ↑, ↓ move the way the buttons stand on the screen (`boxToward` in `arrowNavigation.ts`): along a row or a column, round from its end to its other end, the small button backing out reached too; there only, where they do not go back or on. Enter or Space picks; a click |

**On a touch screen**, the keyboard and the mouse keep working as above; a finger is added beside
them, through pointer events of touch alone (`packages/stage/src/input/touchGestures.ts` decides,
`touchTracker.ts` follows the finger):

| Gesture | Does |
|---|---|
| Tap | What a left click does: shows the whole page, then moves on; presses a button, picks an option or a tile |
| Long press (half a second, the finger still) | What a right click does: hides the text by default; on a grid that marks, marks the tile, and does nothing between its tiles. iPhones and iPads send no menu event for it, so Datajack tells it itself, on every device, and the tap it ends with does not also move on |
| Swipe right (60 pixels or more, mostly sideways, within a second) | Goes back one step |
| Swipe left | Moves on |
| Swipe up, down, left or right, during a walk through a dungeon | Steps forward, steps back, turns left, turns right |
| Two-finger tap, at a choice with an option marked `[cancel]` | Picks that option, backing out |

A finger may wander 10 pixels and still tap, so that tapping a tile of a game board is never a swipe;
touches starting on a button, a field or a tile are theirs, never swipes. Over the stage, the
browser neither scrolls, zooms nor opens its menu; panels still scroll under a finger. On screens
without a mouse (`hover: none`), what showed only when pointed at is always shown: the leave
button's label, the values of a choice of the routes (its **i** button), and in **Controls**, what fingers do.

Datajack asks for landscape on a phone or a tablet (`hover: none` and `pointer: coarse`): held
upright, the game is covered by a request to turn the device sideways; sideways, a band offers
**Play in full screen**, after which the orientation is locked sideways where the browser allows it
(`screen.orientation.lock`, Chrome on Android); elsewhere (an iPhone's Safari has no full screen),
turning the device is asked. *Not now* holds for that game until Datajack is closed. Computers are
never asked, and Cyberdeck stays a computer application: its preview shares the stage's code, so
fingers work there too, while nothing changes for the mouse.

### Settings

The **Settings** screen has three categories. **General** sets the text speed (or each page shown
at once), the speed of auto mode, the volumes of the music (and videos), the sound effects and the voices, the menu
buttons, full screen and the language. *Menu buttons* are **Always shown**; **Shown or folded by hand** (the
default), ☰ at the end of the menu's row folding and unfolding them, folded or not as the player left
them, in the settings in use, the profile's or the game's own; or **Shown when needed**, folded from
the start, ☰ unfolding them for one use: using one of them, or moving the story on (not auto mode or
skipping moving it), folds them again. Folded, only ☰ is left where the row was, and the gauges on the
left go down to its row: a grid kept clear of those gauges gains the room they leave. ☰ glows, and
tells screen readers so, while auto mode or skipping moves the story, and every key of the menu still works. **Accessibility** sets the size of the interface (100, 125 or 150 %: the text box,
the menu, the choices, the gauges and the panels, a game's own CSS with them, and Datajack's library
and settings screens; the pictures keep the stage) and the size of the text alone (100, 125 or 150 %, the
text box growing to hold it; the text is drawn at the larger of the two sizes, so that it never
grows past 150 %, where a page cut for two lines still fits on the stage with the gauges), a plainer font (Atkinson Hyperlegible, made for legibility), a stronger contrast behind the text, pages and options read aloud by
the voice of the browser or the system (a page with a voice of its own is heard instead), timed
choices that wait for the player, the captions of videos that have them, and the name over the text
box: staying put at the left (the default), middle or right, sliding to the character speaking, or
jumping there, and *Motion*: as the system asks (the
default), less or all of it; with less, animated pictures stand still, pictures change without
turning, the stage does not shake and flashes are soft; and the keys written on the menu's buttons,
for players who play from the keyboard. Screen readers (NVDA,
JAWS, VoiceOver, Orca) read the game as they read any page: each page is announced whole as it
appears, never letter by letter as it is typed, and choices, the name asked for and every menu are
buttons and fields they reach. With one, reading aloud is best left off, or the text is heard
twice. **Controls** sets the inputs of every action: *Add a key* then
press a key or a mouse button, which leaves the action that had it; × removes one; *Back to default keys*
restores them.
Keys are bound by their place on the keyboard (`KeyboardEvent.code`). The default letters, and the
names of keys, follow the letters printed on the player's keyboard where the browser tells its
layout (Chromium and the desktop applications: on AZERTY, Auto mode is the key printed A); an
action still on the US defaults of an earlier version moves to those of the player's keyboard.
Firefox and Safari do not tell the layout: there, keys are placed and named as on a US keyboard,
and on another layout a name may differ from the letter printed on the key. *Show the keys on the
buttons*, in **Accessibility**, writes each menu button's first key beside its name, and Esc on
the buttons that close a panel or go back; without it, buttons show no keys, as on a phone. *Remember the
option I picked*, also in **Accessibility** and off by default, opens each choice on the option at the place
the player picked last, as some role-playing games do: the third picked, the next choice opens on its third,
or on its last when it has fewer, so that Enter repeats the last action. Only the player's own picks count
(a timed choice running out does not), the very first choice opens as usual, and the place is kept while the
game plays, never in a save. The option gets the keyboard's focus once the options take clicks, unless the
arrows already moved it; a mouse or a finger sees nothing change. Grid choices keep their own starting tile. Keys act
alone: with Ctrl, Alt or ⌘ held they stay the browser's shortcuts, and a key held down repeats only
moving on and going back. A default key another action already holds, the player's own choice, is
left to it. Datajack keeps the settings per
profile; Cyberdeck keeps the author's for its previews.

**Appearance**, in the library's header, sets the look of Datajack's own screens (profiles, library,
gallery) as in Cyberdeck (see Editing): presets or each part in depth, kept in the browser for each
profile (`datajack:look:<profile>`). A profile that never chose takes the device's (`datajack:look`),
the look of the profile played last, which the profiles screen shows without offering to change it.
Games, their settings and their routes keep their own look.

### Inputs

Inputs are a binding table (`packages/stage/src/input/bindings.ts`). Two clicks closer than 150 ms
count as one (a worn mouse), and options ignore clicks for 400 ms after appearing, so that
pressing on to get through text never picks one.

### Endings, routes and skipping

An `[ending: …]` names the ending on the end screen, with how many of the story's endings this
profile has reached. Each profile keeps, per game, its progress beside its saves, the values of
lasting counters and decisions with it
(`<game>/progress.json`): the choices reached, where each option taken led, the endings, the pages
read, and what it remembers. The story reads only the memories and endings, through `remembered` and
`seen ending` conditions; decisions stay per playthrough.

**Routes** (in the game, on the end screen and on the library card) shows those explored left to
right: each choice reached, its options (those not tried yet marked `?`), lines to where the tried
ones led, and the endings. Where a point branches, each line carries at its start the option it
follows: its text, or its value when the text is longer than 14 characters. A line skipping columns
with a point in its way steps down between the rows, runs under it and comes back up. Hovering a choice (on a touch screen, its **i** button) tells what the journal showed when it was reached, by
the same rule (nothing the author keeps from players). **Play from here** resumes the choice exactly
as it was reached, a new path for the autosave to follow. Two paths reaching the same choice merge
there when they agree on the decisions and counters the story still tests from there on,
whatever the stage shows (a scene may leave a character on it): otherwise characters could react
differently ahead, and they stay apart.

**Skip** (`S`) passes pages already read, and stops at new text, a choice or an end; in Cyberdeck's preview, it passes any text. **Auto** (`A`)
moves on by itself: a page with a voice waits for its line to end, another for a reading time
counted from the length of its text once it is all shown; videos are waited for, and so are choices
and the other questions, after which it goes on; the end, and any other input on a page, stop it.

### Profiles

The first start asks for a profile: a name and, on the desktop, a save folder (by default
`Documents/Datajack/<name>`, or any folder picked in the system dialog, a synced one for instance).
Datajack then opens the profile played last directly, unless the player left it with *Switch
profile*: the next start then shows the list, where profiles are renamed, moved or removed. Changing
the folder moves the saves there, keeping any save already in the new folder for the same game and
slot. Removing a profile forgets it, and deletes its library, settings and PIN; on the desktop its
save files stay where they are. Its confirmation suggests exporting it first, to keep a copy. In the browser, profiles and saves live in the browser's storage.

A profile may have a **PIN**, four digits, so that players sharing Datajack (parents and children,
say) keep out of each other's profile. The **Add a PIN** button, next to the profile's name in the
library (**PIN** with a padlock once there is one), sets it, changes it or removes it; changing or
removing it asks for the current one. The digits are typed on the keyboard or on the dialog's own,
and **OK** or Enter sends them; on a touch screen the system's keyboard stays closed. Datajack then
asks for the PIN before opening the profile (at startup too: a locked profile never opens without
it), and again before erasing its saves or progress, and before renaming, moving, exporting or
removing it on the profiles screen, where the profile shows a padlock. Erasing only the games asks nothing: they can
be added again, and removing a game keeps the saves. Five wrong PINs in a row make the
player wait 30 seconds, then each further wrong one 1 minute, 5 minutes, then 15 minutes each time,
until the right PIN starts the count again; the wait is kept with the lock, a restart does not end
it, and a clock put back does not lengthen it. Only a salted hash of the PIN is kept (PBKDF2), beside
the profile's settings in the page's storage, never the digits; nothing is encrypted. It is a lock
against people using Datajack, not against the browser's developer tools or someone reading the
disk. A forgotten PIN cannot be recovered in Datajack, so that a prank cannot be undone by another
(*Forgot the PIN?*, under the digits, says the way out): the only way out is erasing what the browser
keeps for Datajack, every profile and save with it (see *Erasing what the web builds store*). On the
desktop, deleting the `Local Storage` folder of Datajack's application data folder
(`~/.config/Datajack` on Linux, `%APPDATA%\Datajack` on Windows, `~/Library/Application
Support/Datajack` on macOS), Datajack closed, forgets every profile's PIN, with every profile's
settings, language and look; profiles and save files stay.

On the desktop, each save is a file, `<save folder>/<game>/<slot>.json`, written beside the old one
and swapped in one move, so that a crash never leaves half a save. The list of profiles is in the
application's data folder.

**Export to a file** on the profiles screen makes a **profile file**, one `.zip` to carry a profile to another
device or keep it safe: its name and identifier, the games of its library at the versions it has
(each a game archive, `games/<game>.zip`), its saves and the progress of every game
(`saves/<game>/<slot>.json`, those of games removed since included), its settings and each game's,
its look, its language, what the samples shelf installed, and its PIN's salted hash, so that the PIN
comes along (`datajack-profile.json` says what is where, with `profileFormat`). A profile with a PIN
asks for it first. The browser downloads the file; the desktop asks where to save it. **The file is
not encrypted**: anyone who has it can read its saves, and the PIN, which guards only Datajack's own
screens, does not protect it. Players may put a password on the zip themselves, and remove it before
importing: Datajack does not open zips locked with a password, and says so, for a game added too.

**Import a profile**, below *New profile*, reads a profile file, checks it whole (its games
included), says whose profile it holds and when it was exported, then, on **Import <name>**, makes a
new profile with all of it (on the desktop, in the save folder chosen as for a new profile); entering
it asks its PIN if it has one. An import **always adds a new profile**, with an identifier of its
own: it never merges into nor replaces a profile already on the device, even the one it was exported
from. When another profile has the file's name, the next free one is offered (*Pascal is already taken:
this one will be called Pascal 2, unless you choose another name.*), which the player may change; a name taken is refused,
as on creating a profile. If any part of it cannot be written (storage full, disk error), the new
profile is removed again and the device stays as it was. A file made by a newer Datajack, a damaged
one, a game chosen instead, or a profile too large for one file (over 2 GB, on export), is refused in
plain words.

### Saves

The game autosaves at every page and choice; Save and Load offer six slots more, each with a small
picture of the stage as it was saved. The Save panel also
offers the playthrough as a file (`<game> <date> <time>.json`), and the library's **Load a save or a
progress file…** (or dropping the `.json` on it) opens such a file in the current profile, on the web as
on the desktop, provided its game is installed. A game's card offers its progress as a file, **Export the progress**
(endings, routes, gallery, read pages, lasting values), to carry to another computer or another build,
nothing being online: loaded the same way, it joins what the profile had reached, its lasting values
and language taken over. Saves are plain
JSON with decisions, counters, names given, lists, the party's place in each dungeon, the language played in,
background, music, characters (with their depth), the party's and foes' cards, gauges, the cover of a fade, the
tint, the text mode (and in full-screen text, the pages already on the screen) and the illustration
shown, by name, plus the list of options picked and the small picture.
Loading a save whose page no longer exists (the story was updated) resumes at the start of its
chapter, or of the story, keeping the decisions. Save files are checked field by field before use.

### Security

The page runs only its own scripts and loads nothing from elsewhere (content security policy, as a
header on the desktop and a meta tag on the web). A game's CSS is checked before use and reaches
only the story's text, its text box and name plate (see Styles and CSS).

On the desktop it runs sandboxed, without Node, served from a private `datajack://` scheme;
navigation, new windows, web views and permission requests are refused. The About panel's one link,
to the latest release on `github.com/pnguyen9/Cyberdeck`, opens in the system's browser: the
desktop shell, shared with Cyberdeck, opens there any link to the project's own pages, on
`github.com/pnguyen9/Cyberdeck` and `pnguyen9.github.io/Cyberdeck/`, and ignores any other address. It reaches the disk only
through a short list of channels whose arguments the main process checks again: strings, bytes and
lists of strings only; identifiers that cannot leave their folder; asset files whose content matches
the SHA-256 in their name; and only save folders the player picked in the system dialog.

## Samples

`docs/sample/` holds stories to import, each a text and a zip of its files, dropped together in Cast &
files: **Sakura Week**, a week of school before a festival, in `sakura-week/`, **Knee-Deep**, a dungeon
crawl in `knee-deep/`, **The Candlewick Undercroft**, a crawler walked square by square, in
`candlewick/`, and seven mini games in `minigames/`, showing what conditions, loops, scenes,
counters and decisions can do beyond a story. Their pictures and sounds are made by
code, `scripts/samples/`, so that nothing is downloaded and all of it is as free as the rest of the
repository; only the sounds and music of Sakura Week have no script, its zip being their only source. A sample written in several languages has a text per language beside its own,
`candlewick.fr.txt`, imported after it as a translation (`translations` in `sampleArchives.ts`). Online, each is at `https://pnguyen9.github.io/Cyberdeck/sample/` and the same path
(`sample/knee-deep/knee-deep.txt`, for instance), linked from the guide.

The samples are also built into both applications, nothing to download: Datajack's library has a
**Samples** shelf (*Add to library*, *In your library*, *Update*: *Update* when the content built in
differs from what the shelf installed, saves kept), and Cyberdeck's projects screen has **New project
from a sample**, which always makes a new project (a fresh copy, *Name (2)*, when one has the name).
At build time `sampleBuild.ts` makes each sample into a game as an author would, with the editor's
own code (text imported, zip added, exported). Every identifier is made of what it names (a
chapter of its title, a page of its chapter and a hash of its own content, an entry of its name:
`scripts/samples/stableIds.ts`), so that editing a sample moves none of the others' and a save keeps
its place, or falls back to the start of its chapter. It writes `samples/<id>.<hash>.js`
(a classic script, the archive in base64, loaded by inserting it: that works from a double-clicked
file as well as from a server or Electron; the hash in its name keeps a cache from serving another
release's) and each cover beside it, and a small index the code imports (`virtual:samples`). A sample's
*same content* is the SHA-256 of the game as exported, without its date of export, not a release
number. The service worker keeps the covers, and each script the first time it is fetched. Pages are
cut with the width of each character in Georgia
(`scripts/samples/textWidths.ts`), since Node cannot measure text; `checks/sample-page-cuts.check.mjs`
imports each sample the normal way and compares every page's end.

- **Sakura Week** (`sakura-week/`), in English and French: a school week in April, from Monday to the
  cherry blossom festival on Saturday, a chapter a day, the first five ending on `[to be continued]`. The player, who
  gives their name (`[ask]`), has two stops to make each afternoon, one scene played every day
  (`[play: Afternoon]`): the library, the Art Club room, the sweet shop, or the riverbank when it doesn't rain, the
  weather drawn each morning (`random 1 6`). Each place has someone to know better, Sota, Mika, Hayashi or
  Mochi the cat, a bond apiece kept in a counter and shown in the journal; the bonds decide who may be joined on
  the evening of the festival, and so which of the six endings is reached. The pictures, chibi characters in
  a late-2000s anime look, are drawn by `scripts/samples/sakura_week_assets.py`.

- **Knee-Deep** (`knee-deep/`): a very small dwarf, named by the player, goes down into the Delve for
  the town's stolen Great Cheese Wheel; a comic dungeon crawl of half an hour or more, with the dice
  of tabletop games. A town to come back to (a shop of weapons, armour, potions, bombs and ropes; a
  tavern to rest, eat, drink and hear rumours), five floors of five rooms drawn at random, each room offering
  three doors that hint at what lies behind them: a fight, nine chests of which one may be opened (a
  grid over a shuffled list), or one of nineteen odd encounters, none met twice before all are, one of
  them a fight with the Lost Property that may be slipped past, and comes back bigger after each win
  (health, gold and XP times 1.1 a win, a loop; six names and entrances, one per size). Fights
  roll a twenty-sided die against armour (a natural 20 doubles the damage, a natural 1 fumbles):
  swing, heave, hide behind the beard, drink, throw a bomb, talk the monster round or run; fifteen
  monsters, each with its own lines, levels gained from experience. Fallen, the hero tips over (an
  animated picture, `dwarf-falling.webp`, that stops on its last frame) and springs back up in the
  tavern (`dwarf-rising.webp`), carried back
  to town for half their gold, three times; the fourth is an ending. Seven endings in all, four of
  them with the dragon at the bottom. Three optional bosses, stronger than the dragon, wait behind
  WANTED posters on the landings, each with a big move every third turn and its own trick. Once the
  dragon is beaten, a fourth poster offers the Deep Delve: tougher monsters and bigger rewards on
  every floor, and a sixth floor below the Hoard with an older, grumpier dragon and the seventh
  ending. A humble hat that stops all experience, for those who want to win at level 1. Every game
  first asks how to play: the adventure, or sightseeing, for those who only want to see what the
  game holds (2000 gold to spend, and free rescues, as often as it takes). The shop's
  curiosity shelf offers a new bargain after every trip, from nineteen, mostly cheap and silly. What
  carries over to the next playthrough, through `lasting` values and `[remember]`: one keepsake left
  in the tavern's cellar (picked from three shelves, with a way back between them), a bigger purse
  and a shop discount (10% a cheese, up to 30%) for every cheese returned, Barnaby's
  Champion's Feast (three levels at once) once a game has reached an ending, half the gold left (a quarter after a game over or a game left unfinished), the bosses' rewards and the trophies on the tavern wall, the blessings
  of four odd encounters (listed in the journal with what they give), what was won at level 1 and
  the Deep Delves cleared, and a town and a dragon that remember how the last game ended. Every number a counter, every monster's stats set by one scene
  (`[set: FoeName = The Gloop]`), the doors' hints decisions copied from one another
  (`[set: LeftHint = {Hint}]`), the pictures in a glossy cartoon style by
  `scripts/samples/knee_deep_assets.py`, the animated ones rendered from SVG frames through Chromium.

- **The Candlewick Undercroft** (`candlewick/`), in English and French: a dungeon crawl in the
  manner of the old console role-playing games, earnest rather than comic, played as a game
  (`[game mode]`). Wren the chandler's apprentice, Bryn, the youngest of the watch, and Garran, the
  retired sergeant who trained her, go down under Candlewick Lane to find out where the chandlery's
  wax goes. A fourth may join them (`[party: Wren, Bryn, Garran, Corin]`, the party's four places
  filled): Corin the lamplighter, hanging in a silk cocoon at the end of a dead-end corridor, freed
  after a fight with the moth guarding him or left there; three are enough to win, and with four the
  foes have more health. The lane is a street of four
  buildings (`as a street of shopfront`): the chandlery gives the quest, a fresh candle and twelve wax pennies, and
  sells jars of salve, Maud's smithy sells a better weapon and armour for each member, two of each (picked by member,
  then ware, the wares bought kept in a `decision multi` filled by copying the ware picked, `[set: Gear = {Ware}]`),
  put on at the counter or later at camp, the inn heals, the door leads down. The party shares a level, 1 to 6, reached with the experience of the foes beaten,
  who also leave wax pennies; each level adds health to every member and strength to every blow, the Party button showing
  the party's experience under the level reached (`[gauge: XP / {Next XP} blue numbers on the party = Level {Level}]`). Four floors, each a dungeon of corridors with
  its own wall set (`walls of brick`, `walls of vault`, `walls of tile`, `walls of comb`), its own music and a corner
  map; the candle burns a share of what is left with every step (`[every step: add Candle -{Candle} * 0.015, …]`), a
  counter with decimals, and the party sees as many squares as it holds (`seeing {Candle} squares`), four when fresh,
  the square after them dimmed by the decimals, the near squares lit longest. Spare candles, one from the chandlery
  whenever the satchel is empty, more sold there or found below, are lit at camp, and counted under the candle in the top left corner
  (`[gauge: Spare candles / 6 top left gold numbers = Spares]`). Every step may also draw a wandering fight of
  one to three foes, more often the deeper the floor (`random 1 12` on the first, `random 1 9` on the fourth). The
  first floor's room holds a wax moth, its east passage a carved door asking a riddle (`[at R: door, locked until
  Riddle is right, play Carved door]`, `[ask code]`, a drawn `[view]`) before the stairs down (a way out); on the
  second, a rotten floor drops the party into a wide chamber (`[place party]`), where the Wax Warden and a soot sprite
  guard the steps down (`[stop walking: Down]`), a hatch climbing back to the lane. The third, the old chandlers'
  dipping halls, has a seal door opened with the three waxes its ledger names, and a furnace that, lit with Corin's
  oil, drives a hoist back up to the lane; the fourth, a hive of stolen wax, ends in the Moth Mother's chamber behind
  a wall of comb that wants a hummed tune, and beating her ends the walk and the game (`[stop walking: Won]`). Each floor is named over the message box (`named The
  undercroft`, *Les caves* in French). The party are cards with their health (`[party]`,
  `[gauge: … on Wren]`), standing beside the view. A fight plays inside the view, the foes' cards over
  it with their health, one to three, added one by one (`[foes: add {Kind}]`, cards of one kind lettered, `Bat A`,
  `Bat B`), each taken away at 0 HP (`[foes: remove {Aim}]`), and the fight won once `no foes are left`; each card
  keeps its own stats (`HP of {Aim}`): each standing member picks a move from choices whose buttons
  stay (`, buttons stay`), then its target on the cards (`[choice: Action on foes]`, Garran's binding
  `on party`), with *Back* returning to the moves (`[cancel]`), a gold frame around
  the one picking (`[frame: chosen on Wren]`), then all act fastest first (`[sort: Turns = places of Speed, highest first]`, `[take]`), the foes
  by simple rules, named in the lines by their cards' names (`{Aim}`, `Wick as Will-o'-wick`), each with its own
  sound: a rat bites, a moth batters or poisons with its dust, ember bats swoop, tallow beetles shut their shells,
  silk grubs bind a member, who loses a turn, will-o'-wicks set one alight, and the Moth Mother, beside her two grubs,
  sends a storm of dust every third turn. Bryn shields the others, Wren flares the candle to dazzle every
  foe at the cost of some wax, Garran swings a heavy war-axe, last in the turn, or binds one
  member's wounds, and Corin strikes with his pole or throws lamp oil, a smaller hit that sets every
  foe burning for two rounds, flames laid on each burning card (`[overlay: flames on {Aim}]`), from three flasks the chandlery fills again; a crate holds jars of salve and pennies; jars are shared at camp, which E or the Menu button
  makes during the walk (`menu Camp`), the gear bought put on there, the member picked on the cards (`[choice: Outfit on party]`), weapons adding to strikes, armour taking off
  blows; and the square
  looked around (`[observe]`): in the first floor's room, a trail of wax drips lying on the floor (`show Wax drips on
  the floor`, `when observed`), and everywhere something happened, what was turned down offered again or what is left
  told of (`also when observed`). A new game starts the story over with the level, the money and the equipment of the
  last one, in `lasting` values, which a save loaded brings back as they were, where a memory (`[remember]`) would
  stay. The struck card shakes and flashes red (`[shake: Bryn]`, `[flash: red on Bryn]`), the
  poisoned under a green haze. A party that falls is carried back to the inn. The foes, in a
  bronze frame (`[frame: border on rat]`), breathe and flap in a loop, SVG animations, and lunge in
  their `attack` pose; all of it drawn by `scripts/samples/candlewick_assets.py` (the party and
  foes in `candlewick_people.py`, the lower floors' foes in `candlewick_foes.py`, walls, doors, floor and ceiling in
  `candlewick_walls.py`, the halls' furnace in `candlewick_furnace.py`, the other things standing in squares in
  `candlewick_curiosities.py`, those lying on their floors in `candlewick_floors.py`, the lane and its
  shopfronts in `candlewick_lane.py`, the smithy in `candlewick_smithy.py`, the stairs in `candlewick_steps.py`, the flame, haze, silk, dazzle and shell overlays in `candlewick_overlays.py`, the gradients
  shared with Knee-Deep in `gradients.py`, the view geometry in `dungeon_views.py`), with its strike, flare, shield and chime, the foes' bites, stings and wing beats, and the puzzle doors' lock, seals and humming comb; its steps are silent. Its music is original, in the
  manner of the 16-bit role-playing games, scored bar by bar in `candlewick_music.py` and played by
  `sample_music.py`, a small band of pulse lead, counter-melody, pad, triangle bass and noise drums with an echo
  and a room: a town theme for the lane, a loop per floor, a fight and a boss theme (`[music: battle]`,
  `[music: boss]`, the floor's loop coming back after a win), and short pieces played once,
  for a victory, a night at the inn and a fallen party (`[music: victory, once]`), cut by the next music.
- **Rock, paper, scissors** (`rock-paper-scissors/`): three choices against a random pick, text on a
  black screen, the score of this game and of every game played kept in the journal.
- **Riddles** (`riddles/`): a sphinx asks two riddles, the answers typed (`[ask code]`), several
  taken as right, capitals, accents and spaces aside; a wrong one lets the player think again or walk
  away (a `[loop]`). The gate opened gives a pass code, `, exact`, which opens it at once in a later
  game, and only once (`[remember]`). Its sounds are those of rock, paper, scissors.
- **A virtual pet** (`virtual-pet/`): Pip, a round chick. A timed choice is its clock: feed, play,
  pet, let it nap, or just watch it live its own little life; lasting hunger, mood and energy, kept
  between 0 and 10. Never dies, only sulks a while; gladder to see players the longer they were
  away (`time away`); its room tinted at night (`hour`).
- **Blackjack** (`blackjack/`): a shoe of 1, 2, 4, 6 or 8 real decks, a list of 52 cards each,
  shuffled, dealt from the front (`[take]`), shuffled again between hands once a quarter is left;
  $1,000.00 to start (a lasting counter with decimals), bets chosen or typed, hit, stand, double
  down, the dealer's hidden card turned over, blackjack paying 3 to 2, five cards without going over
  winning at once (a five-card Charlie). Fourteen places on the table show one shared deck
  (`[character: p1 = card]`), each card named by the card drawn (`[enter: p1 {Card}]`).
- **Pairs** (`pairs/`): 16 tiles, 8 animals drawn as shapes, shuffled; a grid of picture buttons
  (`[choice: Cell grid 4 × 4 from Shown with tile]`) over two lists, the deck and what is shown; a
  pair stays face up, two different animals turn back at the next pick; the best number of turns kept.
- **Minesweeper** (`minesweeper/`): beginner 9 × 9 with 10 mines, intermediate 16 × 16 with 40, expert
  30 × 16 with 99, or a board of one's own (9 to 30 columns, 9 to 24 rows, 10 mines to
  (columns − 1) × (rows − 1), typed with `[ask number]`); the grid sized by counters
  (`grid {Columns} × {Rows}`); the mines placed after the first pick, so that it is never one; each
  cell's count kept in a list, and an empty area opened through a queue (`[add]`, `[take]`). The text
  box under the board tells the cells left to open (a grid's caption); a board cleared says how many
  seconds it took (`now`), and the best time of each level is kept, in the journal. A right click or
  F flags a cell (`marking Flag`), which picking then leaves closed. The cells touch (`edge to edge`),
  each drawing its own raised or sunken border.
- **Battle** (`battle/`): one duel, or three foes in a row with HP carried over and a short rest
  between them. Three creatures, fire beating leaf, leaf water, water fire, picked from a line-up: the
  three side by side, the options along the bottom (`[choice: Mine below]`), the one picked stepping
  forward and the others back (`[move: fernling center near]`, `far`) until the player teams up with
  it or sees the others again, who shuffle back into line (`[move: fernling 50% middle]`; a `[loop]`
  left by `[break]`). Each turn strike, use a
  special move (three a battle), guard against the next hit, drink a potion or cheer one's creature
  on, sparkles staying over it until its next hit lands half as hard again, the foe choosing at
  random, a potion when low; the elements matter to special moves only. The quicker creature moves
  first, Pyrrup before Ripplet before Fernling, the foe's turn a scene played before yours or after
  it; a guard lasts until its creature acts again. A duel's foe is one not fought yet, until all three
  have been (`[decision multi lasting]`, `[set: Foe = random not in Fought]`). Both creatures' HP as bars
  (`[gauge]`), the moves along the bottom (`[choice: Action below]`), each side's poses through a
  scene choosing the right character, one scene working out any special move from who attacks whom
  (`[set: Attacker = {Mine}]`), hits shaking the screen; battles won and lost kept in the journal.

## License

Released under the [MIT License](LICENSE): anyone may use, change and redistribute it, in source
or built form, for any purpose, commercial or not, as long as the copyright and license notice
come with it. The builds include third-party code (Vue, and Electron in the desktop builds), which
keeps its own licenses; the desktop builds ship Electron's license files with it.

The story's text is drawn in two fonts shipped with both applications, so that pages read and are
cut the same on every computer: [Gelasio](https://github.com/SorkinType/Gelasio), as wide as Georgia
letter for letter, and, for the plainer font of the accessibility settings,
[Atkinson Hyperlegible](https://github.com/googlefonts/atkinson-hyperlegible). The applications' own
screens use them too when their look's font is the serif or the readable one. Both are under the SIL
Open Font License 1.1; their files and licences are in `packages/stage/src/fonts`, and every build
carries the licences in its `fonts` folder. They add about 250 kB to each build.
