import type { CardRow, DungeonSounds, GaugeColor, GaugePlace, ShownWhen, SortOrder, WalkFacing } from '../format/storyFormat'
import type { Gender } from '../format/grammaticalGender'

/**
 * Result of importing a text (pasted or from a Word document) into chapters.
 *
 * This is a draft: nodes have no identifiers yet and names (characters, backgrounds…) are not
 * checked against the project. The editor assigns identifiers when it stores the draft.
 */

export type ImportKind = 'story' | 'chapter' | 'pages'

export const IMPORT_KINDS: readonly ImportKind[] = ['story', 'chapter', 'pages']

/** A bracketed instruction such as `[enter: marie left smile]`: name `enter`, arguments `marie`, `left`, `smile`. */
export interface Directive {
    /** Lower-cased, so writers can type `[BG: …]` or `[bg: …]`. */
    name: string
    arguments: string[]
    /** What follows the colon as written, commas included: for the few directives listing names or giving words to read, and decisions. */
    written?: string
    /** `[at R: …]`: the mark named before the colon, as written. */
    mark?: string
}

/** A directive written after some text: it fires when the typewriter reaches `offset` in the page text. */
export interface InlineDirective extends Directive {
    offset: number
}

export interface PageNode {
    type: 'page'
    /** Line of the input the node comes from, starting at 1. A long paragraph gives several pages with the same line. */
    sourceLine: number
    kind: 'narration' | 'dialogue'
    /** Null for narration, and for dash dialogue that names nobody. */
    speaker: string | null
    text: string
    /** Applied when the page appears, before its text is shown. */
    directivesBefore: Directive[]
    inlineDirectives: InlineDirective[]
    /**
     * Parts of the text in a named style, from `[style: …]` to `[style: none]` or the end of the
     * paragraph. Absent when there are none.
     */
    styles?: StyleSpan[]
}

/** Characters `start` to `end` (excluded) of the page text, in the style of that name. */
export interface StyleSpan {
    start: number
    end: number
    style: string
}

/** `[style: Whisper = italic, small, grey]`: a style any text may then use by name. */
export interface StyleDeclaration {
    sourceLine: number
    name: string
    properties: string[]
}

/** Directives with no page to attach to: at the end of a chapter or branch, or before a choice or a block. */
export interface StageNode {
    type: 'stage'
    sourceLine: number
    directives: Directive[]
}

export interface ChoiceOption {
    sourceLine: number
    text: string
    /** Written after `=`, or the option's letter (`A`, `B`…) when the writer gave none. */
    value: string
    /** `[if: …]` on the option's line: it is offered only while this holds. */
    condition?: Condition
    /** `[timeout]` on the option's line: offered as the others, and taken when the time of the choice runs out. */
    timeout?: true
    /** `[cancel]` on the option's line: pressed by Escape, the right button or a two-finger tap too, shown as a small Back button. */
    cancel?: true
}

/** Offers options to the player. The one picked becomes the value of `decision`. */
export interface ChoiceNode {
    type: 'choice'
    sourceLine: number
    decision: string
    options: ChoiceOption[]
    /** `[choice: Answer 10s]`: the time the player has to pick. */
    timeLimitMs?: number
    /** `[choice: Answer below]`: the options side by side along the bottom of the stage. */
    below?: true
    /** `[choice: Action below, buttons stay]`: picked, its buttons stay on screen while the staging after the pick plays. */
    buttonsStay?: true
    /** `[choice: Visit as a street of shopfront]`: the options shown one at a time as buildings, each the picture of `shopfront` named like its value. */
    street?: string
    /** `[choice: Target on foes]`: the options picked on the cards of that row, each named by an option's text. */
    onCards?: CardRow
}

/**
 * `[ask: Hero = Alex]`: the player gives a name, which `{Hero}` then shows. It shows Alex until they
 * do.
 */
export interface AskNode {
    type: 'ask'
    sourceLine: number
    name: string
    defaultName: string | null
}

/** `[add: Queue = {Cell}]`: a value added at the end of a list. */
export interface ListAddNode {
    type: 'listAdd'
    sourceLine: number
    list: string
    value: string
}

/** `[choice: Cell grid 4 × 4 from Shown with tile]`. */
export interface GridNode {
    type: 'grid'
    sourceLine: number
    counter: string
    /** A number, or a counter in braces read as the grid is shown. */
    columns: number | string
    rows: number | string
    list: string
    character: string | null
    /** The line under it, `> {Left} cells left`: shown in the text box while the grid waits. */
    caption?: string
    /** `, marking Flag`: the counter a tile marked rather than picked gives its number. */
    marking?: string
    /** `, edge to edge`: the tiles touch, with no space between them. */
    edgeToEdge?: true
}

/** `[shuffle: Board]`. */
export interface ShuffleNode {
    type: 'shuffle'
    sourceLine: number
    list: string
}

/** `[sort: Turns = places of Speed, highest first]`: a list given the places of another, ordered by their numbers. */
export interface SortNode {
    type: 'sort'
    sourceLine: number
    list: string
    from: string
    order: SortOrder
}

/** `[sort: Marching = members of the party]`: a list given the names of the party's members, in the party's order. */
export interface SortMembersNode {
    type: 'sortMembers'
    sourceLine: number
    list: string
}

/** `[take: Cell = first of Queue]`, `last of`. */
export interface TakeNode {
    type: 'take'
    sourceLine: number
    into: string
    end: 'first' | 'last'
    list: string
}

/** A bound of a number asked for: a number written, or what a counter holds when it is asked. */
export type AskBound = { type: 'amount'; amount: number } | { type: 'counter'; counter: string }

/** `[ask number: Bet = 10, from 1 to {Money}]`: the player types a number, kept by a counter. */
export interface AskNumberNode {
    type: 'askNumber'
    sourceLine: number
    counter: string
    /** `Bet as Mise`: the name players read on the field, in the text's language. */
    shownAs?: string
    defaultAmount: number
    /** The decimals the number proposed is written with: those of a counter it makes. */
    decimals: number
    minimum: AskBound | null
    maximum: AskBound | null
}

/**
 * `[ask code: Vault door = swordfish | sword fish]`: the player types a code, and the decision is
 * given `right` or `wrong`. `, exact` at the end makes case, accents and spaces count.
 */
export interface AskCodeNode {
    type: 'askCode'
    sourceLine: number
    decision: string
    /** `Riddle as Énigme`: the name players read on the field, in the text's language. */
    shownAs?: string
    answers: string[]
    exact: boolean
}

/**
 * `[walk: Undercroft from S facing north]`: the party walks the dungeon, from the first square drawn with
 * the letter, facing that way; `[walk: Undercroft]` resumes where it left. `, menu Camp` names the scene its Menu
 * button plays.
 */
export interface WalkNode {
    type: 'walk'
    sourceLine: number
    dungeon: string
    from?: { letter: string; facing: WalkFacing }
    menu?: string
}

/** `[stop walking: Fled]`, in a scene a walk plays: the walk ends once the scene does, its dungeon's decision holding the value. */
export interface StopWalkingNode {
    type: 'stopWalking'
    sourceLine: number
    value: string
}

/**
 * `[observe]`, `[observe: otherwise "Nothing here."]`, in a scene a walk plays (its Menu button's, most often): the party
 * observes its square, playing what a mark there plays only when observed, else saying the line written after
 * `otherwise`.
 */
export interface ObserveNode {
    type: 'observe'
    sourceLine: number
    otherwise?: string
}

/** `[place party: Undercroft 6,2 facing west]`: the party moved onto a square of a dungeon, facing that way or as it faced. */
export interface PlacePartyNode {
    type: 'placeParty'
    sourceLine: number
    dungeon: string
    /** The square as authors write it, `6,2`. */
    square: string
    facing?: WalkFacing
}

/**
 * `[gauge: HP / {MaxHP} top right = {Name}]`: a counter shown as a bar on the stage. A null `shown`
 * takes the bar away, and a null `counter` takes every bar away.
 */
export interface GaugeNode {
    type: 'gauge'
    sourceLine: number
    counter: string | null
    /** `on`: the character on whose party card the bar stands; `onParty`, `on the party`: the bar stands in the party check. */
    shown: { maximum: AskBound; place: GaugePlace; color: GaugeColor | null; numbers: boolean; label: string | null; on?: string; onParty?: true } | null
}

export type Condition =
    | { type: 'is'; decision: string; value: string; negated: boolean }
    /** `remembered X`: the profile remembers it, from this playthrough or an earlier one. */
    | { type: 'remembered'; memory: string; negated: boolean }
    /** `seen ending X`: the profile has reached this ending in some playthrough. */
    | { type: 'endingSeen'; ending: string; negated: boolean }
    /** `no foes are left`: the foes' row holds no card; `foes are left`, negated, some. */
    | { type: 'noFoes'; negated: boolean }
    /**
     * `Trust >= 3`: a counter compared with a number. `Trust is 3` reads as `is`, a decision's test,
     * until the name is known to be a counter's.
     */
    | { type: 'compare'; counter: string; operator: '<' | '<=' | '>' | '>='; amount: number; other?: string }
    | { type: 'and' | 'or'; conditions: Condition[] }
    /** Kept so that the branch still appears in the preview. The import reports it as an error. */
    | { type: 'invalid'; text: string }

export interface ConditionBranch {
    sourceLine: number
    /** Null for `[else]`. */
    condition: Condition | null
    nodes: StoryNode[]
}

/** `[if]`, `[else if]`…, `[else]`, `[end]`: the first branch whose condition holds is played. */
export interface ConditionNode {
    type: 'condition'
    sourceLine: number
    branches: ConditionBranch[]
}

/**
 * `[set: Mood = Happy]`. Once the name is known to be a counter's, it is also a counter's new value,
 * as in `[set: Trust = 3]`.
 */
export interface SetNode {
    type: 'set'
    sourceLine: number
    decision: string
    value: string
}

/** `[add: Trust 2]`, `[add: Trust -1]`, `[add: Trust]` for one more. */
export interface AddNode {
    type: 'add'
    sourceLine: number
    counter: string
    amount: number
    /** `[add: Money -{Bet}]`, `[add: Money {Bet} * 2.5]`: what another counter holds, times a factor, instead of `amount`. */
    from?: CounterValue
}

/** Another counter's value, times a factor: `{Bet}`, `-{Bet}`, `{Bet} * 1.5`. */
export interface CounterValue {
    counter: string
    factor: number
}

/**
 * Where a `[decision: …]`, `[counter: …]` or `[style: X = …]` is written, among the pages of a chapter: its
 * declaration lives there. Written before the first heading of a text that has headings, it is
 * none of its chapters', and no node marks it.
 */
export interface DefinitionNode {
    type: 'definition'
    sourceLine: number
    kind: 'decision' | 'counter' | 'style'
    name: string
}

/** `[unset: Clues = Key]` takes a value away. `[unset: Clues]` leaves the decision with none. */
export interface UnsetNode {
    type: 'unset'
    sourceLine: number
    decision: string
    value: string | null
}

/** `[ending: Name]`: the path ends here, and the player has reached this ending. */
export interface EndingNode {
    type: 'ending'
    sourceLine: number
    name: string
    /** `[ending: The Empty Room = La Chambre vide]`: what players read of it in the text's language. */
    shownAs?: string
}

/**
 * `[remember: Name]`: the profile remembers it for good, across every later playthrough.
 * `[forget: Name]` takes it away again.
 */
export interface RememberNode {
    type: 'remember'
    sourceLine: number
    name: string
    forget?: true
}

/** `[loop]` … `[end]`: plays its nodes again and again, until a `[break]` inside leaves it. */
export interface LoopNode {
    type: 'loop'
    sourceLine: number
    nodes: StoryNode[]
}

export interface BreakNode {
    type: 'break'
    sourceLine: number
}

/** `[play: Caught]`: plays the scene of that name, then goes on here unless it ended the story. */
export interface PlayNode {
    type: 'play'
    sourceLine: number
    scene: string
}

export type StoryNode =
    | PageNode
    | StageNode
    | ChoiceNode
    | ConditionNode
    | LoopNode
    | BreakNode
    | PlayNode
    | SetNode
    | AddNode
    | ListAddNode
    | ShuffleNode
    | SortNode
    | SortMembersNode
    | TakeNode
    | GridNode
    | AskNode
    | AskNumberNode
    | AskCodeNode
    | WalkNode
    | StopWalkingNode
    | PlacePartyNode
    | ObserveNode
    | GaugeNode
    | UnsetNode
    | DefinitionNode
    | EndingNode
    | RememberNode

/**
 * `[decision: Confession = Accept | Refuse]`, or `[decision multi: …]` when several values can hold at
 * once. `lasting` after either keeps its values from one playthrough to the next.
 */
export interface DecisionDeclaration {
    sourceLine: number
    name: string
    values: string[]
    /** `Rat as le rat`: the words players read for a value in the text's language, by the value's name as written. */
    shownAs?: Record<string, string>
    /** `Moth as la teigne (feminine)`: a value's grammatical gender in the text's language, by the value's name as written. */
    gender?: Record<string, Gender>
    multiple: boolean
    lasting: boolean
}

/**
 * `[counter: Trust = 2]`, or `[counter: Trust]` starting at 0. `[counter lasting: …]` keeps its
 * number from one playthrough to the next.
 */
/** `[stats: Rat has HP 12, Speed 4]`: the character as written, and each stat with its number, as a counter declares it. */
export interface FoeStatsDeclaration {
    sourceLine: number
    character: string
    stats: { name: string; initial: number; decimals: number }[]
    /** `drawn twice as large`: how many times as large its sprites are drawn. Absent for the usual size. */
    size?: number
}

export interface CounterDeclaration {
    sourceLine: number
    name: string
    initial: number
    /** The decimals it counts with, as its first number is written: `1000.00` two. */
    decimals: number
    lasting: boolean
}

export interface ImportedChapter {
    /** Null when the text starts with content before any `#` heading. A scene's name for a scene. */
    title: string | null
    sourceLine: number
    /** `[only if: …]` right under the heading: the chapter is played only when it holds. */
    condition?: Condition
    nodes: StoryNode[]
}

export type ImportProblemCode =
    | 'unknownImportKind'
    | 'unknownLanguage'
    | 'misplacedImportKind'
    | 'emptyDirective'
    | 'unclosedBracket'
    | 'emptyDialogue'
    | 'controlDirectiveWithText'
    | 'invalidDecision'
    | 'missingDecisionName'
    | 'optionOutsideChoice'
    | 'emptyOption'
    | 'emptyChoice'
    | 'invalidCondition'
    | 'elseWithoutIf'
    | 'endWithoutIf'
    | 'unclosedIf'
    | 'invalidSet'
    | 'invalidUnset'
    | 'decisionValueStillUsed'
    | 'definitionStillUsed'
    | 'notADefinition'
    | 'noJumps'
    | 'everyOptionConditional'
    | 'missingSceneName'
    | 'onlyIfMisplaced'
    | 'branchAfterElse'
    | 'invalidStyle'
    | 'styleWithoutText'
    | 'unknownStyle'
    | 'duplicateStyle'
    | 'unknownScene'
    | 'duplicateScene'
    | 'sceneCallsItself'
    | 'missingEndingName'
    | 'dashWithoutSpeaker'
    | 'speakerWithoutDash'
    | 'chapterHeadingInEdit'
    | 'missingMemoryName'
    | 'unknownEnding'
    | 'unknownMemory'
    | 'unknownDecision'
    | 'unknownDecisionValue'
    | 'duplicateDecision'
    | 'invalidCounter'
    | 'invalidStats'
    | 'invalidAdd'
    | 'unknownCounter'
    | 'counterNeedsNumber'
    | 'counterTooPrecise'
    | 'invalidAskNumber'
    | 'invalidAskCode'
    | 'codeWithoutAnswer'
    | 'codeTooLong'
    | 'codeNeverAsked'
    | 'invalidGauge'
    | 'gaugeMaximum'
    | 'gaugeWord'
    | 'clockReadOnly'
    | 'tagValueNotHere'
    | 'invalidSharedPictures'
    | 'invalidList'
    | 'unknownList'
    | 'invalidTake'
    | 'invalidSort'
    | 'invalidGrid'
    | 'invalidStreet'
    | 'invalidCardChoice'
    | 'severalCancels'
    | 'tagValueNeedsDecision'
    | 'cardNeedsDecision'
    | 'duplicateCounter'
    | 'counterNamedLikeDecision'
    | 'unsetCounter'
    | 'invalidAsk'
    | 'unknownValue'
    | 'askedNameTaken'
    | 'nameIsAsked'
    | 'unknownShown'
    | 'manyOptions'
    | 'timedChoiceWithoutTimeout'
    | 'timeoutWithoutTime'
    | 'severalTimeouts'
    | 'timeoutOutsideOption'
    | 'invalidStageDirective'
    | 'looksLikeStageKeyword'
    | 'aimedAtNewCharacter'
    | 'commaInValue'
    | 'misspeltGender'
    | 'invalidAgreement'
    | 'unreachable'
    | 'breakOutsideLoop'
    | 'unclosedLoop'
    | 'endlessLoop'
    | 'invalidDungeon'
    | 'invalidMapCorner'
    | 'placeNameTooLong'
    | 'markConditionUnused'
    | 'invalidDungeonPhrase'
    | 'dungeonSentenceWithoutDungeon'
    | 'dungeonSentenceTwice'
    | 'invalidEveryStep'
    | 'invalidDungeonSound'
    | 'invalidStopWalking'
    | 'invalidPlaceParty'
    | 'invalidObserve'
    | 'placePartyNotOnFloor'
    | 'unclosedDungeon'
    | 'duplicateDungeon'
    | 'emptyDungeon'
    | 'unknownSquare'
    | 'raggedDungeon'
    | 'invalidMark'
    | 'markWithoutDungeon'
    | 'markNotDrawn'
    | 'markSaidTwice'
    | 'markWithoutSentence'
    | 'noWayOut'
    | 'wayOutUnreachable'
    | 'doorNotBetweenFloors'
    | 'invalidWalk'
    | 'unknownDungeon'
    | 'unknownWalkStart'
    | 'invalidFacing'
    | 'invalidView'
    | 'viewNotOnFloor'

/**
 * The message shown to the writer is built by the interface from `code`, so that it can be
 * translated. `subject` carries the offending value when there is one. `suggestion` carries what
 * was probably meant.
 */
export interface ImportProblem {
    severity: 'error' | 'warning'
    code: ImportProblemCode
    line: number
    subject?: string
    suggestion?: string
    /** For a value given to a decision or a counter (`Trust: many`): the two apart, which the subject joins with `: `. */
    nameAndValue?: NameAndValue
}

/** A decision or a counter, and a value written for it. */
export interface NameAndValue {
    name: string
    value: string
}

export interface ImportResult {
    /** Declared by `[import: …]` on the first line, null when the writer left it to the interface. */
    kind: ImportKind | null
    /**
     * The language the text says it is written in, as in `[import: story fr]`, as a standard code. Null
     * when it says none.
     */
    language: string | null
    decisions: DecisionDeclaration[]
    counters: CounterDeclaration[]
    styles: StyleDeclaration[]
    chapters: ImportedChapter[]
    /** `# Scene: Name`: pages of no chapter, played wherever a `[play: Name]` is. */
    scenes: ImportedChapter[]
    /**
     * `[shown: Bag, Trust]`, `[shown after an ending: …]`, `[shown while not zero: …]`: what players
     * may see, `endings reached` among the names for the endings.
     */
    shown: ShownDeclaration[]
    /** `[list: Board = 16 × none]`: lists, with what they hold at first. */
    lists?: { sourceLine: number; name: string; items: string[] }[]
    /** `[dungeon: Undercroft]` … `[end]`, with the `[at X: …]` sentences under it. */
    dungeons?: DungeonDeclaration[]
    /** `[character: card1 = card]`: a character showing another's pictures. */
    sharedPictures?: { sourceLine: number; name: string; from: string }[]
    /**
     * `[character: Moth as Teigne]`: the name players read for a character in the text's language, and its grammatical
     * gender there, `[character: Moth as Teigne (feminine)]`, `[character: Bryn (feminine)]`.
     */
    characterNames?: { sourceLine: number; name: string; shownAs?: string; gender?: Gender }[]
    /** `[stats: Rat has HP 12, Speed 4]`: the counters each foe's card of a character gets. */
    foeStats?: FoeStatsDeclaration[]
    problems: ImportProblem[]
}

export interface ShownDeclaration {
    sourceLine: number
    names: string[]
    /** `MikaBond as Bond with Mika`: the words players read for a name in the text's language, by the name as written. */
    shownAs?: Record<string, string>
    /** `[shown]` always, `[shown after an ending]` once an ending is reached, `[shown while not zero]` while a counter is not 0. */
    when: ShownWhen
}

/** `[dungeon: Undercroft]`, the map's rows up to `[end]`, and the `[at X: …]` sentences written after it. */
export interface DungeonDeclaration {
    sourceLine: number
    name: string
    /** The rows as drawn, their spaces left out, each with its line. */
    rows: { sourceLine: number; squares: string }[]
    marks: MarkSentence[]
    /** `[view: Undercroft 4,2 facing north = cellar-door]`, written anywhere after the map. */
    views: ViewSentence[]
    /** `, map top right` after the name: where the corner map shows. */
    mapCorner?: GaugePlace
    /** `, named The old cellar`: the place's name players read during a walk, in the language of the text. */
    named?: string
    /** `, walls of stone`: the wall set's name, a character whose pictures are the pieces of the views. */
    wallSet?: string
    /** `, seeing 2 squares`: how far the party sees, a number, or a counter's name for `seeing {Candle} squares`. */
    sight?: number | string
    /** `[every step: …]`, written anywhere after the map. */
    everyStep?: EveryStepSentence
    /** `[step sound: footstep]`, `[bump sound: thud]`, `[door sound: creak]`: the sounds' names. */
    sounds?: DungeonSounds
}

/** `[every step: add Steps, set Danger = random 1 20, play Wandering foe, only if Danger is 1]`, each part a phrase between commas. */
export interface EveryStepSentence {
    sourceLine: number
    /** `add Steps`, `set Danger = random 1 20`: read as `[add]` and `[set]` are, in the order written. */
    changes: (AddNode | SetNode)[]
    /** `play Wandering foe`: a scene's name. */
    play?: string
    /** `"The candle gutters."`. */
    line?: string
    /** `only if …`. */
    condition?: Condition
}

/** `[view: Undercroft 4,2 facing north = cellar-door]`: the picture shown from a square, facing one way. */
export interface ViewSentence {
    sourceLine: number
    /** The square as authors write it, `4,2`. */
    square: string
    facing: WalkFacing
    /** The background's name. */
    picture: string
}

/**
 * `[at L: door, locked until Brass key is Found, play Talking door]`: what the squares drawn with a
 * letter hold, each part a phrase between commas.
 */
export interface MarkSentence {
    sourceLine: number
    letter: string
    /** `play Rats in the wax`: a scene's name. */
    play?: string
    /** `once`: the scene plays the first time only. */
    once?: true
    /** `only if …`. */
    condition?: Condition
    /** `door`. */
    door?: true
    /** `locked until …`, after `door`. */
    lockedUntil?: Condition
    /** `way out = Drain`: the value the dungeon's decision takes as the party leaves there. */
    wayOut?: string
    /** `show barrel`: the name of the character whose picture stands in the square. */
    show?: string
    /** `only if …` after the picture's name, `show Moth eggs only if Nursery is not Burnt`: when the picture stands there. */
    showCondition?: Condition
    /** `on the floor` after the picture's name, `show Wax drips on the floor`: the picture lies flat on the square. */
    showOnFloor?: true
    /** `named The wax store`: the place's name players read from the square on, in the language of the text. */
    named?: string
    /** `"Something has been gnawing the candles."`: the line said on arrival, as written between the quotation marks. */
    line?: string
    /** `shown on the map`. */
    onMap?: true
    /** `when observed`, after its scene or its line: they play only when the party observes the square, `[observe]`. */
    observed?: true
    /** `also when observed`: they play on arrival, and again each time the party observes the square. */
    alsoObserved?: true
}
