import type { Gendered } from './grammaticalGender'
import type { StyleProperty } from './textStyles'
import { NOTHING_SHOWN, type ShownToPlayers } from './shownToPlayers'
import {
    DEFAULT_POSITION_PRESETS,
    DEFAULT_STAGE_DEFAULTS,
    type Asset,
    type Background,
    type Character,
    type FoeStats,
    type FontEntry,
    type Frames,
    type Framing,
    type GaugeColor,
    type GaugePlace,
    type Illustration,
    type InlineStageCommand,
    type MusicTrack,
    type PositionPreset,
    type SoundEffect,
    type StageCommand,
    type StageDefaults,
    type VideoClip,
} from './stageFormat'

export * from './stageFormat'
export * from './shownToPlayers'
/**
 * Version of the stored documents, shared by Cyberdeck projects and Datajack games.
 *
 * A minor version adds things; a reader refuses a document of a newer minor or major version than its
 * own, so a game's archive names the oldest format that holds the game (`playerFormatVersion`). A major
 * version changes the structure.
 */
export const FORMAT_VERSION = '3.18'

/**
 * True when this version of the code can read a document written in `version`: any version up to
 * its own, every earlier major one included.
 */
export function isSupportedFormatVersion(version: string): boolean {
    const [currentMajor = 0, currentMinor = 0] = FORMAT_VERSION.split('.').map(Number)
    const parsedVersion = /^(\d+)\.(\d+)$/.exec(version)

    if (parsedVersion === null) {
        return false
    }
    const major = Number(parsedVersion[1])

    return major >= 1 && (major < currentMajor || (major === currentMajor && Number(parsedVersion[2]) <= currentMinor))
}

/** Dates are ISO 8601 strings, in UTC. */
export interface Audited {
    createdAt: string
    updatedAt: string
}

/** A value may have a grammatical gender, `Moth as la teigne (feminine)`; absent, it takes the gender of the character it names. */
export interface DecisionValue extends Gendered {
    id: string
    name: string
    /**
     * `[decision: Foe = Rat as le rat]`: the words players read for the value where the text shows it, `{Foe}`, and in
     * the Journal, by language code, as each language's text writes them. Absent, they read its name. Since 3.13.
     */
    shownAs?: Record<string, string>
    /**
     * The names it had before the author renamed it, oldest first: a save made under one of them finds it still.
     * Since 3.14.
     */
    formerNames?: string[]
}

/** Something the player decided. Renaming it or its values keeps every reference, which use identifiers. */
export interface Decision {
    id: string
    name: string
    /** Several values can hold at once (clues found), instead of exactly one (an answer). */
    multiple: boolean
    values: DecisionValue[]
    /**
     * Declared nowhere: a choice made it, with the values of its options, which later choices may
     * extend. A declared decision lives where its declaration is, a `definition` node of a chapter,
     * or in the project's definitions when no node declares it. Since 1.2.
     */
    implicit?: true
    /** Its values are kept by the profile from one playthrough to the next. Since 2.0. */
    lasting?: true
    /**
     * The names it had before the author renamed it, oldest first: a save made under one of them finds it still.
     * Since 3.14.
     */
    formerNames?: string[]
}

/**
 * A numbered row of values under one name, `[list: Board = 16 × none]`, its places counted from 1:
 * names, as a decision's values are, read back as numbers by counters. Since 3.0.
 */
export interface StoryList {
    id: string
    name: string
    /** What it holds when a game starts. */
    initial: string[]
    /**
     * The names it had before the author renamed it, oldest first: a save made under one of them finds it still.
     * Since 3.14.
     */
    formerNames?: string[]
}

/** A place in a list: a number, or what a counter holds. */
export type ListPlace = { type: 'number'; number: number } | { type: 'counter'; counterId: string }

/** A value given to or tested in a list: written as such, or what a decision, a counter or another place holds. */
export type ListValue =
    | { type: 'text'; text: string }
    | { type: 'decision'; decisionId: string }
    | { type: 'counter'; counterId: string }
    | { type: 'item'; listId: string; place: ListPlace }

/**
 * `[set: Board 3 = cat]`, `[add: Queue = {Cell}]`, `[shuffle: Board]`, `[unset: Board]`. Since 3.0.
 * `[sort: Turns = places of Speed, highest first]`: the list given the places of another, ordered by the
 * numbers they hold, the same numbers keeping their order. Since 3.13.
 * `[sort: Marching = members of the party]`: the list given the names of the party's members, in the order the
 * player set. Since 3.17.
 */
export interface StoredListChange {
    type: 'list'
    id: string
    listId: string
    change:
        | { type: 'set'; place: ListPlace; value: ListValue }
        | { type: 'add'; value: ListValue }
        | { type: 'shuffle' | 'clear' | 'members' }
        | { type: 'places'; fromListId: string; order: SortOrder }
}

/** Which numbers come first in a sort. */
export type SortOrder = 'highest' | 'lowest'

/** `[take: Cell = first of Queue]`: the first or last value of a list, taken out of it into a counter or a decision. Since 3.0. */
export interface StoredTake {
    type: 'take'
    id: string
    listId: string
    end: 'first' | 'last'
    into: { type: 'counter'; counterId: string } | { type: 'decision'; decisionId: string }
}

/**
 * `[dungeon: Undercroft]` … `[end]`: a map the party walks square by square, drawn from above, with the
 * `[at X: …]` sentences under it saying what its marked squares hold. Since 3.13.
 *
 * Squares are counted from 1 at the top left, column then row: `4,2` is the fourth square of the second
 * row. A walk reads a square as `rows[row - 1][column - 1]` (`dungeonSquare` in `format/dungeons.ts`).
 */
export interface StoredDungeon {
    id: string
    name: string
    /** The decision named like the dungeon: leaving by a way out gives it that way out's value. */
    decisionId: string
    /**
     * The map, top row first, one character per square: `#` rock, `.` floor, `+` door, a capital letter a
     * square its mark describes. Every row is as long as the first; beyond the map is rock.
     */
    rows: string[]
    /** What the letters drawn on the map stand for, one mark per letter. */
    marks: DungeonMark[]
    /** `[view: Undercroft 4,2 facing north = cellar-door]`: the pictures drawn for a square and facing. Absent when none. */
    views?: DungeonView[]
    /** `[dungeon: Undercroft, map top right]`: the corner of the stage where a small map follows the party during a walk. Absent when none. */
    mapCorner?: GaugePlace
    /**
     * `, named The old cellar`: the place's name players read during a walk, by language code, as each language's text
     * writes it (`placeNameOf`). Absent, players read the dungeon's name.
     */
    named?: Record<string, string>
    /**
     * `, walls of stone`: the character whose pictures are the pieces the views are composed of (`format/wallSets.ts`).
     * Absent, the engine's own sketch draws every piece.
     */
    wallSetId?: string
    /** `, seeing 2 squares`: how far the party sees, its own square not counted. Absent, `DEFAULT_SIGHT`. */
    sight?: number
    /** `, seeing {Candle} squares`: the counter whose count is how far the party sees, in place of `sight`. */
    sightFrom?: string
    /** `[every step: add Steps, play Wandering foe, only if Danger is 1]`: what each step forward or back does. Absent when nothing. */
    everyStep?: DungeonEveryStep
    /** `[step sound: footstep]`, `[bump sound: thud]`, `[door sound: creak]`: the project's sounds replacing the engine's own. */
    sounds?: DungeonSounds
}

/** The moments a dungeon may give a sound of its own: a step, a bump into rock or a locked door, a door opening. */
export const DUNGEON_SOUND_KINDS = ['step', 'bump', 'door'] as const
export type DungeonSoundKind = typeof DUNGEON_SOUND_KINDS[number]
/** The directive giving a dungeon's sound for each moment: `step sound`, `bump sound`, `door sound`. */
export const DUNGEON_SOUND_DIRECTIVES: Readonly<Record<DungeonSoundKind, string>> = {
    step: 'step sound',
    bump: 'bump sound',
    door: 'door sound',
}
/** The sound a dungeon gives a moment, by the moment: a sound of the project. */
export type DungeonSounds = Partial<Record<DungeonSoundKind, string>>

/**
 * `[every step: set Danger = random 1 20, play Wandering foe, only if Danger is 1]`: what each step forward or back
 * does, a turn or a bump being no step. The changes play first, in the order written, then the scene or the line,
 * while the condition holds and the square stepped onto plays nothing of its own.
 */
export interface DungeonEveryStep {
    /** `add Steps`, `set Danger = random 1 20`: changes to counters and decisions, as `[add]` and `[set]` make them. */
    changes: StoredNode[]
    /** `play Wandering foe`: the scene played after the changes. */
    sceneId?: string
    /**
     * `"The candle gutters."`: a line said in the box under the view, in place of a scene, by language code, as each
     * language's text writes it.
     */
    line?: Record<string, string>
    /** `only if Danger is 1`: the scene plays, or the line is said, only while this holds; the changes always play. */
    condition?: StoredCondition
}

/** A picture drawn by the author for what the party sees from a square, facing one way: a background of the project. */
export interface DungeonView {
    /** The square as authors write it, `4,2`. */
    square: string
    facing: WalkFacing
    backgroundId: string
}

/**
 * `[at R: play Rats in the wax, once]`: what every square drawn with a letter holds. A mark is floor
 * unless it is a door.
 */
export interface DungeonMark {
    /** The capital letter drawn on the map, on as many squares as the author wishes. */
    letter: string
    /** `play Rats in the wax`: the scene played as the party steps onto the square, or bumps into it locked for a door. */
    sceneId?: string
    /** `once`: the scene plays the first time only. */
    once?: true
    /** `only if Crate is not Opened`: the mark plays its scene, or opens its way out, only while this holds. */
    condition?: StoredCondition
    /** `door`: the square is a door; `locked until …` keeps it shut while the condition does not hold. */
    door?: { lockedUntil?: StoredCondition }
    /** `way out = Drain`: stepping onto it ends the walk, the dungeon's decision holding this value of it. */
    wayOutValueId?: string
    /** `show barrel`: the character whose picture stands in the square, seen from afar and smaller with distance. */
    showCharacterId?: string
    /** `show Moth eggs only if Nursery is not Burnt`: the picture stands in the square only while this holds. Since 3.15. */
    showCondition?: StoredCondition
    /** `show Wax drips on the floor`: the picture, drawn from above with north at its top, lies flat on the square. Since 3.18. */
    showOnFloor?: true
    /**
     * `"Something has been gnawing the candles."`: a line said in the box under the view as the party arrives, where
     * a scene would play, in place of one, by language code, as each language's text writes it.
     */
    line?: Record<string, string>
    /** `shown on the map`: once seen, the square shows its letter on the dungeon map. */
    onMap?: true
    /** `when observed`: the scene or the line plays only when the party observes the square, `[observe]`, never on arrival. */
    observed?: true
    /**
     * `also when observed`: the scene or the line plays on arrival as `once` and `only if` tell, and each time the party
     * observes the square, whatever they tell. Since 3.18.
     */
    alsoObserved?: true
    /**
     * `named The wax store`: from the moment the party steps onto the square, players read this as the place's name, by
     * language code, until another named square renames it.
     */
    named?: Record<string, string>
}

/** The ways the party may face in a dungeon, north being the top of the map, in the order turning right goes. */
export const WALK_FACINGS = ['north', 'east', 'south', 'west'] as const
export type WalkFacing = typeof WALK_FACINGS[number]

/**
 * `[walk: Undercroft from S facing north]`: the party walks a dungeon, the story waiting there as at a
 * choice until it leaves by a way out; the dungeon's decision then holds that way out, and the story goes
 * on after the walk. Without `from`, the party resumes where it left the dungeon, the way it faced. Since 3.13.
 */
export interface StoredWalk {
    type: 'walk'
    id: string
    dungeonId: string
    /** `from S facing north`: the letter the party starts on (its first square, reading the map row by row) and the way it faces. */
    from?: { letter: string; facing: WalkFacing }
    /** `, menu Camp`: the scene a Menu button and its key play during the walk, which resumes once it is over. */
    menuSceneId?: string
}

/**
 * `[stop walking: Fled]`, in a scene a walk's mark or step plays: the walk is over once the scene ends, the dungeon's
 * decision holding the value named like this, and the story goes on after the walk. Nothing happens outside a walk.
 * Since 3.13.
 */
export interface StoredStopWalking {
    type: 'stopWalking'
    id: string
    /** The value's name, which every dungeon's decision is given: the dungeon walked is the one stopped. */
    value: string
}

/**
 * `[place party: Undercroft 6,2 facing west]`: the party stands on a floor square of a dungeon, facing that way or as
 * it faced, nothing playing where it lands: a pit, a teleporting mirror. A walk of that dungeon resumes there. Since 3.13.
 */
export interface StoredPlaceParty {
    type: 'placeParty'
    id: string
    dungeonId: string
    /** The square as authors write it, `6,2`. */
    square: string
    facing?: WalkFacing
}

/**
 * `[observe]`, `[observe: otherwise "Nothing here."]`, in a scene a walk plays (its Menu button's, most often): the party
 * observes its square. A mark there playing when observed plays its scene now, as `[play]` would, or has its line
 * said now, on a page of the scene; on any other square that page says `otherwise`, when written. Nothing happens
 * outside a walk. Since 3.13.
 */
export interface StoredObserve {
    type: 'observe'
    id: string
    /** `otherwise "Nothing here."`: the line said where nothing is to be observed. */
    otherwise?: string
}

/** The largest grid: Minesweeper's expert board. */
export const MAXIMUM_GRID = { columns: 30, rows: 24 } as const

/**
 * `[choice: Cell grid 4 × 4 from Shown with tile]`: a choice shown as rows of picture buttons. The
 * buttons are numbered from 1, left to right and top to bottom. Each one shows the picture of
 * `characterId` named like the value at its place in the list, or the value itself when there is no
 * such picture. Picking a button gives the counter its number. Since 3.0.
 */
export interface StoredGrid {
    type: 'grid'
    id: string
    /** Shown in the text box while the grid waits, its values filled in as it is shown. Since 3.2. */
    caption?: string
    /**
     * A tile marked rather than picked, with a right click or F, gives its number to this counter and
     * sets the picking counter to 0. A tile picked sets this counter to 0. Since 3.2.
     */
    markCounterId?: string
    /** The tiles touch, with no space between them, each picture drawing its own border if it has one. Since 3.13. */
    edgeToEdge?: true
    counterId: string
    columns: number
    rows: number
    /** A size read from counters as the grid is shown, `grid {Columns} × {Rows}`, in place of `columns`, `rows`. */
    columnsFrom?: string
    rowsFrom?: string
    listId: string
    characterId: string | null
}

/** What the player's clock tells a story: the hour, the day of the week, the minutes since the profile last played. */
export type ClockValue = 'hour' | 'weekday' | 'timeAway' | 'now'

/**
 * Counters every story has without declaring them. A story tests and shows them like any other
 * counter, but never changes them:
 * - `hour`: 0 to 23;
 * - `weekday`: 1 for Monday to 7 for Sunday;
 * - `time away`: the minutes since the profile last played the game, 0 the first time;
 * - `now`: the seconds since 1970, to time the player. Since 3.2.
 *
 * A counter or a decision the story declares under one of these names hides the clock's.
 */
export const CLOCK_COUNTERS: readonly { clock: ClockValue; name: string }[] = [
    { clock: 'hour', name: 'hour' },
    { clock: 'weekday', name: 'weekday' },
    { clock: 'timeAway', name: 'time away' },
    { clock: 'now', name: 'now' },
]

/**
 * A number the story counts with, `[counter: Trust = 2]`: added to, set, and compared. One never
 * changed holds `initial`. Since 1.3.
 */
export interface Counter {
    id: string
    name: string
    /**
     * In the counter's units: a counter with decimals counts in hundredths (`decimals` 2) or the like,
     * so that every number it holds, adds or is compared with is a whole number of them. Amounts of
     * `count` nodes and `counter` conditions are in the same units.
     */
    initial: number
    /**
     * The decimals it counts with, such as two for `[counter: Money = 1000.00]`. None when absent.
     * Since 2.1.
     */
    decimals?: number
    /** A value the player's clock gives rather than the story, read as the story plays: see `CLOCK_COUNTERS`. Since 2.1. */
    clock?: ClockValue
    /** Declared nowhere: an `[add]` made it, starting at 0. */
    implicit?: true
    /** Its number is kept by the profile from one playthrough to the next. Since 2.0. */
    lasting?: true
    /**
     * The names it had before the author renamed it, oldest first: a save made under one of them finds it still.
     * Since 3.14.
     */
    formerNames?: string[]
}

/**
 * A name the player gives, `[ask: Hero = Alex]`, which the text shows wherever it writes `{Hero}`.
 * `defaultName` stands in until the player gives one, and when they give none. Since 1.4.
 */
export interface AskedName {
    id: string
    name: string
    defaultName: string
    /**
     * The names it had before the author renamed it, oldest first: a save made under one of them finds it still.
     * Since 3.14.
     */
    formerNames?: string[]
}

/** An ending of the story, named by `[ending: …]`. Players see how many they have reached. */
export interface Ending {
    id: string
    name: string
    /** What players read of it in the project's other languages, by code: `[ending: The Empty Room = La Chambre vide]`. Since 2.0. */
    translations?: Record<string, string>
}

/** Something a profile remembers across playthroughs once `[remember: …]` is reached. */
export interface Memory {
    id: string
    name: string
}

/**
 * A named style of text, made of properties the player knows. A style named after a property is
 * that property alone. Since 1.1.
 */
export interface TextStyle {
    id: string
    name: string
    properties: StyleProperty[]
    /** Declared nowhere: named after a single property (`italic`), or after a class of the project's CSS. Since 1.2. */
    implicit?: true
}

/** What players see of the game before playing it: on its library card, its title screen, its credits. */
export interface GameDetails {
    /** A few lines presenting the story. */
    description: string
    /** Free text: who wrote, drew and composed, and the licences of borrowed music or art. */
    credits: string
    coverAssetId: string | null
    /**
     * The game's name and description in the story's other languages, by language code: what players see on its
     * library card and title screen when they read the game in that language. Either absent, they see the story's own.
     * Since 3.13.
     */
    inLanguages?: Record<string, GameWordsInLanguage>
}

/** The game's name and description in one of the story's other languages. */
export interface GameWordsInLanguage {
    name?: string
    description?: string
}

/** `project.json`, at the root of the project folder named after `id`. */
export interface ProjectDocument extends Audited {
    formatVersion: string
    id: string
    name: string
    /** The first language of the story, the one it was started in, for sentence boundaries and typography. */
    locale: string
    /** Every language the story is written in, the first one first. Since 2.0. */
    languages: string[]
    chapterOrder: string[]
    /** Scenes: pages of no chapter, played wherever a `[play]` names them. Stored as chapters are. Since 1.1. */
    sceneOrder: string[]
    decisions: Decision[]
    /** Since 1.3. */
    counters: Counter[]
    /** Since 3.0. Absent in older documents. */
    lists?: StoryList[]
    /** Since 3.13. Absent in documents without one. */
    dungeons?: StoredDungeon[]
    /** `[stats: Rat has HP 12, Speed 4]`: the counters each foe's card of a character gets. Since 3.14. Absent when none. */
    foeStats?: FoeStats[]
    /**
     * How the characters' pictures are drawn, unless a character says otherwise. Absent for full body.
     * Since 3.2.
     */
    characterFraming?: Framing
    /** Since 1.4. */
    askedNames: AskedName[]
    endings: Ending[]
    memories: Memory[]
    styles: TextStyle[]
    characters: Character[]
    backgrounds: Background[]
    music: MusicTrack[]
    sounds: SoundEffect[]
    illustrations: Illustration[]
    /** Since 1.3. */
    videos: VideoClip[]
    /** Since 1.2. */
    fonts: FontEntry[]
    assets: Asset[]
    positions: PositionPreset[]
    stageDefaults: StageDefaults
    details: GameDetails
    /** The author's CSS for the styles: checked by `checkAuthorCss` wherever it is used. Since 1.2. */
    css: string
    /** Each chapter's title shown over the stage as it starts. Since 1.2. */
    chapterTitleCards: boolean
    /** Asset identifiers of the frames, null for none. Since 1.5. */
    frames: Frames
    /** What the window of what players collected shows. Since 2.0. */
    shown: ShownToPlayers
}

/** `chapters/<id>.json`. */
export interface ChapterDocument extends Audited {
    formatVersion: string
    id: string
    title: string | null
    /** Absent for a chapter created in the editor. */
    importedFrom?: { fileName: string | null; importedAt: string }
    /**
     * The chapter is played only when this holds, and passed by otherwise. Absent for a chapter always
     * played. Since 1.1.
     */
    condition?: StoredCondition
    nodes: StoredNode[]
    /**
     * Its text in the project's other languages, by code. A language absent here is hollow in it.
     * Since 2.0.
     */
    translations?: Record<string, ChapterTranslation>
    /**
     * No text in the project's first language yet: the chapter came from another one, whose title stands
     * in. Since 2.0.
     */
    hollow?: true
}

/** A chapter's text in one of the project's other languages. Since 2.0. */
export interface ChapterTranslation {
    title: string | null
    nodes: StoredNode[]
    importedFrom?: { fileName: string | null; importedAt: string }
}

export interface StoredPage {
    type: 'page'
    id: string
    kind: 'narration' | 'dialogue'
    /** Null for narration, and for dialogue that names nobody. */
    speakerId: string | null
    text: string
    commandsBefore: StageCommand[]
    inlineCommands: InlineStageCommand[]
    /** Parts of the text in a style, `end` excluded. Absent when there are none. Since 1.1. */
    styles?: { start: number; end: number; styleId: string }[]
}

export interface StoredStage {
    type: 'stage'
    id: string
    commands: StageCommand[]
}

export interface StoredChoice {
    type: 'choice'
    id: string
    decisionId: string
    options: StoredChoiceOption[]
    /**
     * The time the player has to pick, after which the option marked `timeout` is taken. Since 1.4.
     * Since 2.0, that option is also offered like the others.
     */
    timeLimitMs?: number
    /** The options side by side along the bottom of the stage, leaving its middle to the pictures. Since 3.3. */
    below?: true
    /**
     * Once an option is picked, the buttons stay on screen, unpressable, while the staging played on the way back
     * to this same choice plays: its pictures, sounds, fades and waits. A page or another choice replaces them.
     * Since 3.13.
     */
    buttonsStay?: true
    /**
     * The options shown one at a time as the buildings of a street, turned past left and right: each the picture of
     * this character named like the option's value, the option's text as its sign. Since 3.13.
     */
    streetCharacterId?: string
    /**
     * `[choice: Target on foes]`: the options are the cards of that row, each named by an option's text (`Rat A`),
     * picked on the cards themselves; an option naming no card there is not offered, but for the one that cancels.
     * Since 3.13. With no option naming a card, `[choice: Aim on foes]`, every card of the row is offered, and the one
     * picked is the decision's value (`cardValueId`). Since 3.14.
     */
    onCards?: CardRow
}

/** The rows of cards a choice may be picked on: the party's or the foes'. */
export type CardRow = 'party' | 'foes'

export interface StoredChoiceOption {
    id: string
    text: string
    valueId: string
    /** Offered only while this holds. Always offered when null. */
    condition: StoredCondition | null
    /** Never shown: taken when the time of a timed choice runs out. Since 1.4. */
    timeout?: true
    /**
     * `[cancel]`: pressed by Escape, the right button or a two-finger tap too, and shown as a small Back button. One per
     * choice. Since 3.13.
     */
    cancel?: true
}

export type CounterOperator = '=' | '!=' | '<' | '<=' | '>' | '>='

export type StoredCondition =
    | { type: 'is'; decisionId: string; valueId: string; negated: boolean }
    /** `Board Cell is cat`: what a place of a list holds. Since 3.0. */
    | { type: 'listItem'; listId: string; place: ListPlace; value: ListValue; negated: boolean }
    /**
     * `Queue size > 0` tests how many values a list holds. Since 3.0.
     *
     * With `otherCounterId`, the size is compared with what a counter holds, as in
     * `Cards size < {Cut}`, in place of `amount`. Since 3.3 (Datajack 3.2.1 reads it, but format 3.2 cannot
     * tell 3.2.0, which compares the size with 0, from 3.2.1).
     */
    | { type: 'listSize'; listId: string; operator: CounterOperator; amount: number; otherCounterId?: string }
    /**
     * The counter compared with `amount`: `Trust >= 3`. Since 1.3.
     *
     * `otherCounterId`: compared with what another counter holds, `Money >= {Bet}`, in place of `amount`. Since 2.1.
     */
    | { type: 'counter'; counterId: string; operator: CounterOperator; amount: number; otherCounterId?: string }
    | { type: 'remembered'; memoryId: string; negated: boolean }
    | { type: 'endingSeen'; endingId: string; negated: boolean }
    /** `no foes are left`: the foes' row holds no card. Since 3.14. */
    | { type: 'noFoes'; negated: boolean }
    | { type: 'and' | 'or'; conditions: StoredCondition[] }

export interface StoredConditionNode {
    type: 'condition'
    id: string
    branches: { id: string; condition: StoredCondition | null; nodes: StoredNode[] }[]
}

export interface StoredSet {
    type: 'set'
    id: string
    decisionId: string
    valueId: string
}

/** Takes a value away from a decision, or every value when `valueId` is null: tests of it no longer hold. */
export interface StoredUnset {
    type: 'unset'
    id: string
    decisionId: string
    valueId: string | null
}

/**
 * Changes a counter in one of three ways. Since 1.3, and `random` since 1.5.
 * - `[add: Trust -1]` adds `amount` to it.
 * - `[set: Trust = 3]` gives it `amount`.
 * - `[set: Weather = random 1 6]` gives it a value drawn from `amount` to `maximum`.
 */
export interface StoredCount {
    type: 'count'
    id: string
    counterId: string
    operation: 'add' | 'set' | 'random'
    amount: number
    /** `[add: Money -{Bet}]`, `[set: Score = {Points}]`: another counter's value times `factor`, in place of `amount`. Since 2.1. */
    from?: { counterId: string; factor: number }
    /** `[set: Near = {Board 3}]`: the number a place of a list holds, in place of `amount`. Since 3.0. */
    fromItem?: { listId: string; place: ListPlace }
    /** For `random`: the highest number drawn, `amount` the lowest. */
    maximum?: number
}

/** The path ends here: the player has reached this ending. */
export interface StoredEnding {
    type: 'ending'
    id: string
    endingId: string
}

/**
 * Where a decision, a counter or a style is declared, when the author keeps its declaration in a chapter: the
 * declaration is written there on export, and the storyboard shows it there. It plays nothing, and
 * games leave it out. Since 1.2.
 */
export interface StoredDefinition {
    type: 'definition'
    id: string
    /** `counter` since 1.3. */
    kind: DefinitionKind
    definedId: string
}

export type DefinitionKind = 'decision' | 'counter' | 'style'

/** Asks the player for a name: the story stops until they give one. Since 1.4. */
export interface StoredAsk {
    type: 'ask'
    id: string
    askedNameId: string
}

/**
 * `[set: Drawn = random]` gives the decision one of its values, drawn at random, as `[set]` would.
 * `[set: Drawn = random not in Dealt]` leaves out the values whose names another decision holds, so
 * that a card dealt is not dealt twice. When nothing is left to draw, nothing changes. Since 2.1.
 */
export interface StoredDraw {
    type: 'draw'
    id: string
    decisionId: string
    notInDecisionId: string | null
}

/**
 * `[set: Dealt = {Drawn}]`: the decision is given its value named like the one another decision
 * holds, as `[set]` would give it: the card drawn joins those dealt. Since 2.1.
 */
export interface StoredCopy {
    type: 'copy'
    id: string
    decisionId: string
    fromDecisionId: string
}

/** A bound of a number asked for: a number, in the units of the counter asked for, or what another counter holds. */
export type StoredAskBound = { type: 'amount'; amount: number } | { type: 'counter'; counterId: string }

/**
 * `[ask number: Bet = 10, from 1 to {Money}]`: the player types a number for a counter, which the
 * field keeps within its bounds. Amounts in the counter's units. Since 2.1.
 */
export interface StoredAskNumber {
    type: 'askNumber'
    id: string
    counterId: string
    /** `Bet as Mise`: the name players read on the field, in the chapter's language; the counter's own name without it. Since 3.16.1. */
    shownAs?: string
    defaultAmount: number
    minimum: StoredAskBound | null
    maximum: StoredAskBound | null
}

/**
 * `[ask code: Vault door = swordfish | sword fish]`: the player types a code, and the decision is given
 * its value `right` when the code is one of the answers, `wrong` otherwise. The answers are kept as
 * written. Unless `exact`, case, accents and spaces do not count. Since 3.13.
 */
export interface StoredAskCode {
    type: 'askCode'
    id: string
    decisionId: string
    /** `Riddle as Énigme`: the name players read on the field, in the chapter's language; the decision's own name without it. Since 3.16.1. */
    shownAs?: string
    rightValueId: string
    wrongValueId: string
    answers: string[]
    exact?: true
}

/**
 * How a gauge shows: out of a number, in the counter's units, or out of what another counter holds.
 * A null `label` shows the counter's name.
 */
export interface GaugeLook {
    maximum: StoredAskBound
    place: GaugePlace
    color: GaugeColor | null
    numbers: boolean
    label: string | null
    /**
     * `on Bryn`: the bar stands on that character's party card, `[party]`, not in a corner of the stage; with
     * `letter`, on that foe's card, `on Rat A` (`[foes]`). Since 3.13. With `cardFrom`, on the card a decision's
     * value names as the gauge is shown, `on {Aim}`. Since 3.14.
     */
    characterId?: string
    letter?: string
    cardFrom?: string
    /**
     * `on the party`: the bar belongs to the whole party and stands in the party check only, `[check party]` or the
     * Party button, neither in a corner nor on a card. Since 3.16.
     */
    onParty?: true
}

/**
 * `[gauge: HP / {MaxHP} top right = {Name}]`: a counter shown on the stage as a bar, which follows
 * what the counter holds until it is taken away. A null `shown` takes the bar away. A null
 * `counterId` takes every bar away. Since 3.3.
 */
export interface StoredGauge {
    type: 'gauge'
    id: string
    counterId: string | null
    shown: GaugeLook | null
}

/**
 * From this point on, the profile remembers this in every playthrough. With `forget`, it stops
 * remembering it. Forgetting since 2.0.
 */
export interface StoredRemember {
    type: 'remember'
    id: string
    memoryId: string
    forget?: true
}

/** Plays its nodes again and again, until a `[break]` inside leaves it. Since 1.1. */
export interface StoredLoop {
    type: 'loop'
    id: string
    nodes: StoredNode[]
}

/** Plays a scene, then goes on after this node unless the scene ended the story. Since 1.1. */
export interface StoredPlay {
    type: 'play'
    id: string
    sceneId: string
}

/** Leaves the innermost loop, going on after it. Since 1.1. */
export interface StoredBreak {
    type: 'break'
    id: string
}

export type StoredNode =
    | StoredPage
    | StoredStage
    | StoredChoice
    | StoredConditionNode
    | StoredLoop
    | StoredBreak
    | StoredPlay
    | StoredSet
    | StoredUnset
    | StoredCount
    | StoredDraw
    | StoredCopy
    | StoredListChange
    | StoredTake
    | StoredGrid
    | StoredAsk
    | StoredAskNumber
    | StoredAskCode
    | StoredWalk
    | StoredStopWalking
    | StoredPlaceParty
    | StoredObserve
    | StoredGauge
    | StoredDefinition
    | StoredEnding
    | StoredRemember

/** A list of nodes inside a block: a branch of a condition, or the body of a loop, which bears the loop's identifier. */
export interface InnerList {
    id: string
    nodes: StoredNode[]
}

/**
 * Where identifiers and dates come from: an application passes one over its clock, tests and scripts
 * a fixed one to get predictable documents.
 */
export interface Environment {
    createId: () => string
    now: () => string
}

export function createProject(settings: { name: string; locale: string }, environment: Environment): ProjectDocument {
    const now = environment.now()

    return {
        formatVersion: FORMAT_VERSION,
        id: environment.createId(),
        name: settings.name,
        locale: settings.locale,
        languages: [settings.locale],
        chapterOrder: [],
        sceneOrder: [],
        decisions: [],
        counters: [],
        askedNames: [],
        endings: [],
        memories: [],
        styles: [],
        characters: [],
        backgrounds: [],
        music: [],
        sounds: [],
        illustrations: [],
        videos: [],
        fonts: [],
        assets: [],
        positions: [...DEFAULT_POSITION_PRESETS],
        stageDefaults: DEFAULT_STAGE_DEFAULTS,
        details: { description: '', credits: '', coverAssetId: null },
        css: '',
        chapterTitleCards: false,
        frames: { textBox: null, namePlate: null },
        shown: NOTHING_SHOWN,
        createdAt: now,
        updatedAt: now,
    }
}
