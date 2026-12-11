import type { StyleProperty } from './textStyles'
import { idsReadBy } from './lists'
import { omit } from '../omit'
/**
 * Version of the stored documents, shared by Cyberdeck projects and Datajack chips.
 *
 * A minor version adds optional things that older readers may ignore. A major version changes the
 * structure, and older readers must refuse the document.
 */
export const FORMAT_VERSION = '3.7'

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

export interface DecisionValue {
    id: string
    name: string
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
}

/** A place in a list: a number, or what a counter holds. */
export type ListPlace = { type: 'number'; number: number } | { type: 'counter'; counterId: string }

/** A value given to or tested in a list: written as such, or what a decision, a counter or another place holds. */
export type ListValue =
  | { type: 'text'; text: string }
  | { type: 'decision'; decisionId: string }
  | { type: 'counter'; counterId: string }
  | { type: 'item'; listId: string; place: ListPlace }

/** `[set: Board 3 = cat]`, `[add: Queue = {Cell}]`, `[shuffle: Board]`, `[unset: Board]`. Since 3.0. */
export interface StoredListChange {
    type: 'list'
    id: string
    listId: string
    change:
    | { type: 'set'; place: ListPlace; value: ListValue }
    | { type: 'add'; value: ListValue }
    | { type: 'shuffle' }
    | { type: 'clear' }
}

/** `[take: Cell = first of Queue]`: the first or last value of a list, taken out of it into a counter or a decision. Since 3.0. */
export interface StoredTake {
    type: 'take'
    id: string
    listId: string
    end: 'first' | 'last'
    into: { type: 'counter'; counterId: string } | { type: 'decision'; decisionId: string }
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
}

/**
 * A name the player gives, `[ask: Hero = Alex]`, which the text shows wherever it writes `{Hero}`.
 * `defaultName` stands in until the player gives one, and when they give none. Since 1.4.
 */
export interface AskedName {
    id: string
    name: string
    defaultName: string
}

/** A file of the project: an image or a sound, stored as `assets/<id>` whatever its original name. */
export interface Asset {
    id: string
    /** As the author named it, shown in the editor only. */
    fileName: string
    mediaType: string
    byteSize: number
}

/** `assetId` is null until the author gives the entry a file: the player then shows a placeholder. */
export interface Expression {
    id: string
    name: string
    assetId: string | null
}

export type Facing = 'left' | 'right'

export interface Character {
    id: string
    /** Shown as the speaker, as first written: `Marie`. */
    name: string
    expressions: Expression[]
    /**
   * The way the sprites were drawn looking, so that the player can mirror them to face another
   * character. Null for sprites facing the viewer, or that must not be mirrored (a badge, a hair
   * parting): they are shown as drawn.
   */
    drawnFacing: Facing | null
    /** The colour of the name on their plate, `#rrggbb`. Absent for the plate's own colour. Since 1.5. */
    nameColor?: string
    /** How the character's pictures are drawn, when not as the project's: see `Framing`. Since 3.2. */
    framing?: Framing
    /**
   * The character whose pictures it shows, `[character: card1 = card]`: an expression with no file
   * of its own shows that character's of the same name. Look-alikes, cards on a table. Since 2.1.
   */
    picturesFrom?: string
}

/** The file an expression shows: its own, or that of the expression of the same name of the character it takes its pictures from. */
export function expressionAssetId(
    characters: readonly Character[],
    character: Character | undefined,
    expression: Expression | undefined,
): string | null {
    if (expression === undefined) {
        return null
    }

    if (expression.assetId !== null || character?.picturesFrom === undefined) {
        return expression.assetId
    }
    const lender = characters.find(candidate => candidate.id === character.picturesFrom)
    const name = expression.name.trim().toLowerCase()

    return lender?.expressions.find(candidate => candidate.name.trim().toLowerCase() === name)?.assetId ?? null
}

/** Picture frames of the text box and the name plate: images of the project, stretched by their edges. Since 1.5. */
export interface Frames {
    textBox: string | null
    namePlate: string | null
}

/**
 * What players may see of what they hold, in the window of what they collected. Since 2.0.
 * Decisions and counters are listed by identifier, shown always or once the profile has reached an
 * ending. Since 3.7, counters may also be shown while they are not zero. Only projects that have
 * such counters keep that list. The endings reached may be shown too. Nothing is shown unless the
 * author says so.
 */
export interface ShownToPlayers {
    always: string[]
    afterAnEnding: string[]
    whileNotZero?: string[]
    endings: EndingsShownWhen | null
}

/** When a decision or a counter is shown: always, once an ending is reached, or while it is not zero, which only a counter can be. */
export type ShownWhen = 'always' | 'afterAnEnding' | 'whileNotZero'
/** When the endings reached are shown: always, or once there is one. */
export type EndingsShownWhen = 'always' | 'afterAnEnding'

export const NOTHING_SHOWN: ShownToPlayers = { always: [], afterAnEnding: [], endings: null }

/** The counters shown while they are not zero, none in a project from before 3.7. */
export function shownWhileNotZero(shown: ShownToPlayers): readonly string[] {
    return shown.whileNotZero ?? []
}

/** What players may see, with a decision or a counter moved to `when`: never (null), always, after an ending, or while not zero. */
export function withShown(shown: ShownToPlayers, id: string, when: ShownWhen | null): ShownToPlayers {
    const always = shown.always.filter(candidate => candidate !== id)
    const afterAnEnding = shown.afterAnEnding.filter(candidate => candidate !== id)
    const others = shownWhileNotZero(shown).filter(candidate => candidate !== id)
    const whileNotZero = when === 'whileNotZero' ? [...others, id] : others
    const rest = omit(shown, 'whileNotZero')

    return {
        ...rest,
        always: when === 'always' ? [...always, id] : always,
        afterAnEnding: when === 'afterAnEnding' ? [...afterAnEnding, id] : afterAnEnding,
        ...(whileNotZero.length === 0 ? {} : { whileNotZero }),
    }
}

/** In `[shown: …]`, the name that means the endings reached rather than a decision or a counter. */
export const ENDINGS_REACHED = 'endings reached'

/** A named spot on the stage, like a CSS position: `x` is the percentage of the stage width at the character's centre. */
export interface PositionPreset {
    id: string
    name: string
    x: number
}

/**
 * Positions every project starts with. Their identifiers are fixed, so that automatic layout can
 * rely on them.
 */
export const DEFAULT_POSITION_PRESETS: readonly PositionPreset[] = [
    { id: 'position-far-left', name: 'far-left', x: 10 },
    { id: 'position-left', name: 'left', x: 25 },
    { id: 'position-center', name: 'center', x: 50 },
    { id: 'position-right', name: 'right', x: 75 },
    { id: 'position-far-right', name: 'far-right', x: 90 },
]

export type AnimationKind =
  | 'instant'
  | 'fade'
  | 'slide-from-left'
  | 'slide-from-right'
  | 'slide-to-left'
  | 'slide-to-right'

/** How a character enters, leaves or moves. Null fields take the project default, so that changing a default changes every scene. */
export interface AnimationSpec {
    kind: AnimationKind | null
    durationMs: number | null
    /** Holds the text until the animation ends. */
    wait: boolean
}

export interface StageDefaults {
    enter: { kind: AnimationKind; durationMs: number }
    exit: { kind: AnimationKind; durationMs: number }
    move: { durationMs: number }
}

export const DEFAULT_STAGE_DEFAULTS: StageDefaults = {
    enter: { kind: 'fade', durationMs: 400 },
    exit: { kind: 'fade', durationMs: 400 },
    move: { durationMs: 600 },
}

/** Where a character stands: chosen by the player (`auto`), a preset, or an exact percentage of the stage width. */
export type Placement =
  | { type: 'auto' }
  | { type: 'preset'; presetId: string }
  | { type: 'exact'; x: number }

export interface Background {
    id: string
    name: string
    assetId: string | null
}

export interface MusicTrack {
    id: string
    name: string
    assetId: string | null
}

/**
 * A full-screen picture of a key moment, shown over the stage. Players collect those they have seen
 * in a gallery. Since 1.1.
 */
export interface Illustration {
    id: string
    name: string
    assetId: string | null
}

/**
 * A font the project's CSS may name, `font-family: "Cinzel"`: named after its file, created when the
 * file is added. `widthScale` is how much wider than the text box's font it draws text, measured
 * when added, so that pages in it are cut to fit. Since 1.2.
 */
export interface FontEntry {
    id: string
    name: string
    assetId: string | null
    widthScale: number
}

/** A sound effect, played once where it is named: a door, a phone, footsteps. Since 1.1. */
export interface SoundEffect {
    id: string
    name: string
    assetId: string | null
}

/** A video played over the whole screen where it is named: an opening, a cutscene. Since 1.3. */
export interface VideoClip {
    id: string
    name: string
    assetId: string | null
    /** Its captions, a WebVTT file shown over it when the player wants them. Since 1.4. */
    captionsAssetId?: string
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
}

/**
 * How characters' pictures are drawn.
 * - `fullBody`: head to feet, standing on the bottom of the stage, at most as tall as the stage.
 * - `upperBody`: as most Japanese visual novels draw them. The picture has a set height, taller than
 *   the stage, with the head near the top and the rest going past the bottom. `near` and `far` zoom
 *   around the face, where `fullBody` zooms from the feet.
 */
export type Framing = 'fullBody' | 'upperBody'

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

/** How close to the player a character stands: nearer is larger and in front. Since 1.1. */
export type Depth = 'near' | 'middle' | 'far'

export type ShakeStrength = 'light' | 'strong'
export type FlashColor = 'white' | 'red' | 'black'
export type FadeColor = 'black' | 'white'
/** A filter over the whole stage: sepia for a memory, night, grey. */
export type TintName = 'sepia' | 'night' | 'grey'

/** What a page or a stage node does to the stage, by identifier. Null durations take the player's defaults. */
export type StageCommand =
  /**
   * `from` is the decision whose value names the background, as in `[bg: {Place}]`. `backgroundId`
   * is then the background of its first value. Since 2.1.
   */
  | { type: 'background'; backgroundId: string; from?: string }
  /**
   * Announces how the next background appears: `fade`, through `black` or `white`. Players treat
   * names they do not know as a cut.
   */
  | { type: 'transition'; name: string; durationMs: number | null }
  /** Null stops the music. */
  | { type: 'music'; musicId: string | null }
  /** Played once, over the music. It changes nothing on stage. */
  | { type: 'sound'; soundId: string }
  /** A line spoken, one of the project's sounds: played like a sound, but stopped as the player moves on. Since 1.3. */
  | { type: 'voice'; soundId: string }
  /** Played over the whole screen. The text waits until it ends or the player skips it. Since 1.3. */
  | { type: 'video'; videoId: string }
  /** Played once, like a sound: the stage trembles, or a colour flashes over it. */
  | { type: 'shake'; strength: ShakeStrength; durationMs: number | null }
  | { type: 'flash'; color: FlashColor; durationMs: number | null }
  /**
   * The screen covered with a colour (`out`) or uncovered (`in`). The text waits for the fade.
   * Since 1.1.
   */
  | { type: 'fade'; direction: 'out' | 'in'; color: FadeColor; durationMs: number | null }
  /** Holds until changed. Null removes it. Since 1.1. */
  | { type: 'tint'; tint: TintName | null }
  /**
   * What players read when the game runs out of the chapters installed, until another one says
   * otherwise. Null for the default text.
   */
  | { type: 'continued'; text: string | null }
  /**
   * A part played as a game, until turned off. The player cannot go back, save or load, and the map
   * shows no points for it. With `untilEnding`, the lock lifts once the player has reached an ending
   * of the game. Since 3.2.
   */
  | { type: 'gameMode'; on: boolean; untilEnding?: true }
  /** A part played forward only: no going back, saving or loading, the map recorded as usual. Since 3.2. */
  | { type: 'noGoingBack'; on: boolean; untilEnding?: true }
  /** Text in a box at the bottom, or over the whole screen, pages piling up until cleared. Since 1.1. */
  | { type: 'textMode'; mode: 'box' | 'full' }
  /** Starts a new screen of full-screen text. Since 1.1. */
  | { type: 'clear' }
  /** Shown over the whole stage until another one, or null to take it away. Since 1.1. */
  | { type: 'illustration'; illustrationId: string | null; from?: string }
  /**
   * When `facing` is null, the player turns the character towards the middle of the stage. When
   * `depth` is null, the character stands at the middle depth.
   */
  | {
      type: 'enter'
      characterId: string
      expressionId: string
      placement: Placement
      facing: Facing | null
      depth: Depth | null
      animation: AnimationSpec
      from?: string
  }
  | { type: 'exit'; characterId: string; animation: AnimationSpec }
  /** A null placement or depth keeps the current one. At least one of them is given. */
  | { type: 'move'; characterId: string; placement: Placement | null; depth: Depth | null; animation: AnimationSpec }
  /** `turn`: the picture turns over to the new one, as a card does, holding the text if `wait`. Since 3.1. */
  | { type: 'expression'; characterId: string; expressionId: string; from?: string; turn?: PictureTurn }
  /** Pauses the typewriter, and holds the tags written after it until it is over. */
  | { type: 'wait'; seconds: number }

/** A command written after some text: it runs when the typewriter reaches `offset` in the page text. */
export type InlineStageCommand = StageCommand & { offset: number }

/** A picture turning over, `[card: {Drawn} flip 0.4s wait]`: how long it takes, and whether the text waits for it. */
export interface PictureTurn {
    durationMs: number
    wait?: true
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
}

export interface StoredChoiceOption {
    id: string
    text: string
    valueId: string
    /** Offered only while this holds. Always offered when null. */
    condition: StoredCondition | null
    /** Never shown: taken when the time of a timed choice runs out. Since 1.4. */
    timeout?: true
}

export type CounterOperator = '=' | '!=' | '<' | '<=' | '>' | '>='

export type StoredCondition =
  | { type: 'is'; decisionId: string; valueId: string; negated: boolean }
  /** The counter compared with `amount`: `Trust >= 3`. Since 1.3. */
  /** `Board Cell is cat`: what a place of a list holds. Since 3.0. */
  | { type: 'listItem'; listId: string; place: ListPlace; value: ListValue; negated: boolean }
  /**
   * `Queue size > 0` tests how many values a list holds. Since 3.0.
   *
   * With `otherCounterId`, the size is compared with what a counter holds, as in
   * `Cards size < {Cut}`, in place of `amount`. Readers before 3.2.1 compare it with 0.
   */
  | { type: 'listSize'; listId: string; operator: CounterOperator; amount: number; otherCounterId?: string }
  /** `otherCounterId`: compared with what another counter holds, `Money >= {Bet}`, in place of `amount`. Since 2.1. */
  | { type: 'counter'; counterId: string; operator: CounterOperator; amount: number; otherCounterId?: string }
  | { type: 'remembered'; memoryId: string; negated: boolean }
  | { type: 'endingSeen'; endingId: string; negated: boolean }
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
    defaultAmount: number
    minimum: StoredAskBound | null
    maximum: StoredAskBound | null
}

/** The corners of the stage a gauge stands in. Bars in the same corner stack. */
export const GAUGE_PLACES = ['top left', 'top right', 'bottom left', 'bottom right'] as const
export type GaugePlace = typeof GAUGE_PLACES[number]
/** Where a gauge stands when its tag names no corner. */
export const DEFAULT_GAUGE_PLACE: GaugePlace = 'top left'
/**
 * A gauge's own colour. Without one, the gauge goes from green to gold to red as it empties, as
 * health does.
 */
export const GAUGE_COLORS = ['green', 'blue', 'red', 'gold', 'purple', 'pink'] as const
export type GaugeColor = typeof GAUGE_COLORS[number]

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
  | StoredGauge
  | StoredDefinition
  | StoredEnding
  | StoredRemember

/** A list of nodes inside a block: a branch of a condition, or the body of a loop, which bears the loop's identifier. */
export interface InnerList {
    id: string
    nodes: StoredNode[]
}

/** The stage commands a node gives: a page's, before its text and inside it, or a stage node's. */
export function commandsOf(node: StoredNode): readonly StageCommand[] {
    return node.type === 'page' ? [...node.commandsBefore, ...node.inlineCommands] : node.type === 'stage' ? node.commands : []
}

/** The lists a block holds: a condition's branches or a loop's body. None for other nodes. */
export function innerListsOf(node: StoredNode): readonly InnerList[] {
    return node.type === 'condition' ? node.branches : node.type === 'loop' ? [node] : []
}

/** The block with each of its lists transformed. Other nodes are returned as they are. */
export function mapInnerLists<Node extends StoredNode>(node: Node, transform: (list: InnerList) => StoredNode[]): Node {
    if (node.type === 'condition') {
        return { ...node, branches: node.branches.map(branch => ({ ...branch, nodes: transform(branch) })) }
    }

    if (node.type === 'loop') {
        return { ...node, nodes: transform(node) }
    }
    return node
}

/** Every node, those inside branches and loops included, in reading order. */
export function flattenStoredNodes(nodes: readonly StoredNode[]): StoredNode[] {
    return nodes.flatMap(node => [node, ...innerListsOf(node).flatMap(list => flattenStoredNodes(list.nodes))])
}

/** The decisions and counters a condition tests, by identifier. */
export function testedIdsIn(condition: StoredCondition): string[] {
    switch (condition.type) {
        case 'is':
            return [condition.decisionId]
        case 'counter':
            return condition.otherCounterId === undefined ? [condition.counterId] : [condition.counterId, condition.otherCounterId]
        case 'listItem':
            return [condition.listId, ...idsReadBy(condition.place, condition.value)]
        case 'listSize':
            return condition.otherCounterId === undefined ? [condition.listId] : [condition.listId, condition.otherCounterId]
        case 'remembered':
        case 'endingSeen':
            return []
        case 'and':
        case 'or':
            return condition.conditions.flatMap(testedIdsIn)
    }
}

/** Every decision and counter some condition of the documents tests, by identifier: the others change nothing of where the story goes. */
export function testedIdsOf(documents: readonly ChapterDocument[]): Set<string> {
    return new Set(documents.flatMap(document => [
        ...(document.condition === undefined ? [] : testedIdsIn(document.condition)),
        ...flattenStoredNodes(document.nodes).flatMap(node => node.type === 'condition'
            ? node.branches.flatMap(branch => branch.condition === null ? [] : testedIdsIn(branch.condition))
            : node.type === 'choice' ? node.options.flatMap(option => option.condition === null ? [] : testedIdsIn(option.condition)) : []),
    ]))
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
