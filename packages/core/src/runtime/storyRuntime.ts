import type { CardRow, ChapterDocument, ProjectDocument, StageCommand, StoredCondition, StoredNode, StoredPage } from '../format/storyFormat'
import { dungeonsOf } from '../format/dungeons'
import { pageWithValues, withValues, type ValueOf } from '../format/textValues'
import { withValueChosen } from '../format/valueTags'
import { scaleOf } from '../format/counterNumbers'
import { isRightCode } from '../format/codes'
import { valuesReader, type HeldValues } from './storyValues'
import { chaptersInOrder, leadsOutOfGame, scenesOf, type PlayableStory } from './playableStory'
import {
    applyStageCommand,
    createStageContext,
    EMPTY_STAGE,
    showPage,
    waitMillisecondsOf,
    withGauge,
    type StageContext,
    type StageState,
} from './stageState'
import { CUE_TYPES, splitAtFirstWait, type Cue } from './cues'
import { withHeldChange, type HeldChange } from './heldChanges'
import { holdsStagingBack, nothingHeld, StagingRecorder, stayingChoiceAfter } from './heldStaging'
import { passWalkPlaying, playObservedScene, playWalkScene, walkPlaying, type Frame } from './frames'
import { cardsOffered, countersAsFoesEnter, gaugeWithCardChosen, withCardsChosen } from './foeCards'
import { resumedSnapshot, resumePointOf, runtimeStateOf, type RestoreOutcome, type RuntimeState } from './runtimeState'
import { RuntimeHistory, type BacklogEntry, type WalkEvent } from './runtimeHistory'
import type { PlayerSnapshot, PlayerStep } from './playerSnapshot'
import { ProfileValues, type LastingValues, type ProfileMemory } from './profileValues'
import { ClockCounters, type PlayerClock } from './clockCounters'
import { PlaythroughValues, withNameGiven } from './playthroughValues'
import { isValueNode, playValueNode } from './valueNodes'
import { followFlowNode, isFlowNode, type FlowContext } from './flowNodes'
import { isQuestionNode, questionStep, within } from './questionSteps'
import { gaugesShown, type ShownGauge } from './shownGauges'
import type { WalkCommand, WalkOutcome } from './dungeonWalk'
import { WalkPlay } from './walkPlay'
import { inPartyOrder } from './partyOrder'
import { pagesById, screenfulPagesOf } from './screenfulPages'

export type { Cue } from './cues'
export type { HeldChange } from './heldChanges'
export { splitAtFirstWait } from './cues'

const START_SNAPSHOT: PlayerSnapshot = {
    step: { type: 'end', endingId: null },
    stage: EMPTY_STAGE,
    decisions: {},
    counters: {},
    names: {},
    seed: 0,
    choices: [],
}

/**
 * How many nodes may play in a row, without reaching a page or a choice, before the story is
 * declared looping. It leaves room for a game that works through a whole board between two picks,
 * such as an expert Minesweeper counting and opening 480 cells. A real loop is still found in a
 * fraction of a second.
 */
const MAXIMUM_SILENT_NODES = 200_000

/**
 * A story that cannot be played on: `storyLoops` when it loops without showing any page or choice. Its
 * message names the code, for code and tests; the player words the problem.
 */
export class RuntimeError extends Error {
    constructor(readonly code: 'storyLoops') {
        super(`Story stopped: ${code}`)
        this.name = 'RuntimeError'
    }
}

/**
 * Plays a story: walks its nodes, evaluates conditions, records decisions and keeps the stage
 * state, stopping at each page and choice for the interface.
 *
 * Every change produces a new snapshot rather than modifying the previous one.
 */
export class StoryRuntime {
    private readonly chapters: ChapterDocument[]
    /** What `{…}` may name, by name normalised: a name the player gives, a counter, a decision. */
    private readonly readValues: (held: HeldValues) => ValueOf
    private readonly stageContext: StageContext
    private chapterIndex = -1
    private readonly scenes: ReadonlyMap<string, ChapterDocument>
    /** Every page of the story, for the screens of full-screen text: made when first needed. */
    private storyPages: ReadonlyMap<string, StoredPage> | undefined
    private frames: Frame[] = []
    /**
     * One-off effects reached since the interface last took them. There are none while coming back to
     * a stop already played.
     */
    private queuedCues: Cue[] = []
    /** The staging tags played with no text since the story last moved on. */
    private readonly staging = new StagingRecorder()
    /** What is held back on the way to a choice whose buttons stay: see `playStagingPart` and `HeldBack`. */
    private held = nothingHeld()
    private isReplaying = false
    private appliedInlineCommandCount = 0
    /** The tags before the page's text written after a `[wait]`: they play once the wait is over. */
    private pendingCommandsBefore: readonly StageCommand[] = []
    /** The stage as the page found it, before its tags played. */
    private pageStartStage: StageState = EMPTY_STAGE
    private currentSnapshot: PlayerSnapshot = START_SNAPSHOT
    private readonly history = new RuntimeHistory()
    private readonly profile: ProfileValues
    private readonly values: PlaythroughValues
    private readonly flowContext: FlowContext
    private readonly walks: WalkPlay
    private readonly counterNames: ReadonlyMap<string, string>
    private readonly clockCounters: ClockCounters
    private readonly project: ProjectDocument

    constructor(story: PlayableStory) {
        this.project = story.project
        this.clockCounters = new ClockCounters(story.project)
        this.counterNames = new Map(story.project.counters.map(counter => [counter.id, counter.name]))
        this.chapters = chaptersInOrder(story)
        this.scenes = scenesOf(story)
        this.readValues = valuesReader(story.project)
        this.profile = new ProfileValues(story.project)
        this.values = new PlaythroughValues(story.project, this.profile)
        this.flowContext = { holds: condition => this.holds(condition), scenes: this.scenes }
        this.walks = new WalkPlay({
            project: story.project,
            snapshot: () => this.currentSnapshot,
            setSnapshot: snapshot => { this.currentSnapshot = snapshot },
            values: this.values,
            stopAt: (step, walkEvent) => { this.setStep(step, walkEvent) },
            playMarkScene: (sceneId, walkId) => { playWalkScene(this.frames, this.scenes.get(sceneId), walkId) },
            withValues: text => this.withValues(text),
            walkPlaying: passes => (passes ? passWalkPlaying : walkPlaying)(this.frames, this.currentSnapshot.dungeons),
            playObservedScene: (sceneId, observeId) => { playObservedScene(this.frames, this.scenes.get(sceneId), observeId) },
            showPage: page => { this.showPageNode(page) },
            resumes: () => this.isReplaying,
            moveOn: () => { this.isReplaying = false },
            playUntilStop: () => { this.playUntilStop() },
        })
        this.stageContext = createStageContext(story.project)
    }

    /** Positions and animation defaults of the story, for the interface to time the text with animations. */
    get context(): StageContext {
        return this.stageContext
    }

    /**
     * The stage as the current page found it, before the tags written before its text played: what the typewriter
     * times them from. Coming back to a page, the stage it showed then: its fades are over and hold nothing.
     */
    get stageBeforePage(): StageState {
        return this.pageStartStage
    }

    get snapshot(): PlayerSnapshot {
        return this.currentSnapshot
    }

    /** Whether there is a stop to go back to, or, at a walk, a place the party stood on when the walk was reached. */
    get canGoBack(): boolean {
        return this.history.canGoBackFrom(this.currentSnapshot)
    }

    /** The chapter being played, including a scene it plays. Null before the start. */
    get currentChapter(): ChapterDocument | null {
        return this.chapters[this.chapterIndex] ?? null
    }

    /** Gives the runtime what the profile already remembers and the endings it has reached, from its progress. */
    useMemory(memory: ProfileMemory) {
        this.profile.useMemory(memory)
    }

    /** Memories of the profile, those `[remember]` added during this game included. */
    get memoryIds(): string[] {
        return this.profile.memoryIds
    }

    /** Memories this game took away, so that the profile forgets them as well. */
    get forgottenMemoryIds(): string[] {
        return this.profile.forgottenMemoryIds
    }

    /**
     * Gives the runtime the player's clock, and how long the profile was away from the game, in
     * minutes: the clock's counters read them as the story plays. Without it, they hold 0.
     */
    useClock(clock: PlayerClock) {
        this.clockCounters.use(clock)
    }

    /** Gives the runtime the lasting values the profile kept, which the next `start` begins with. */
    useLasting(values: LastingValues) {
        this.profile.useLasting(values)
    }

    /** What the lasting decisions and counters hold now, for the profile to keep. */
    get lastingValues(): LastingValues {
        return this.profile.lastingOf(this.currentSnapshot)
    }

    /**
     * Changes a value by hand, as an author testing the story may. The value may be a decision, a
     * counter, a name given or where the party of the walk shown stands. It may also be what the profile remembers or the endings it has seen,
     * which no single playthrough could give. The page shown stays as it is, and what follows reads
     * the new value.
     */
    change(change: HeldChange) {
        if (change.type === 'memory' || change.type === 'ending') {
            this.profile.change(change)
        } else if (change.type === 'party') {
            this.walks.place(change)
        } else {
            this.currentSnapshot = withHeldChange(this.currentSnapshot, change, this.values, this.clockCounters)
        }
    }

    /** Endings the profile has reached, those of this game included. */
    get endingIds(): string[] {
        return this.profile.endingIds
    }

    /** What the story was about to play is given up: it starts, resumes or goes back, `isReplaying` a stop already played. */
    private moveElsewhere(isReplaying: boolean) {
        this.walks.forgetArrival()
        this.isReplaying = isReplaying
        this.queuedCues = []
        this.held = nothingHeld()
    }

    /** Plays from the start of the story, its draws from `seed`. */
    start(seed: number) {
        this.moveElsewhere(false)
        this.chapterIndex = -1
        this.frames = []
        this.history.clear()
        this.currentSnapshot = { ...START_SNAPSHOT, seed, ...this.profile.startingValues() }
        this.playUntilStop()
    }

    exportState(): RuntimeState {
        return runtimeStateOf(this.currentSnapshot, this.chapters[this.chapterIndex], this.frames)
    }

    /**
     * Resumes a playthrough. When the saved page no longer exists (the story was updated), resumes
     * at the start of its chapter, or failing that of the story, keeping the decisions made. There
     * is nothing to go back to before the restored stop.
     */
    restoreState(state: RuntimeState): RestoreOutcome {
        this.moveElsewhere(true)
        this.history.clear()
        const point = resumePointOf(state.page, this.chapters, this.scenes, dungeonsOf(this.project), state.dungeons)

        this.chapterIndex = point.chapterIndex
        this.frames = point.frames
        this.currentSnapshot = resumedSnapshot(state, point)
        this.playUntilStop()
        return point.outcome
    }

    /**
     * The gauges on the stage as they show now: each counter's share of its maximum, from 0 to 1, its
     * label with the values in it, and its numbers when it shows them.
     */
    gaugesShown(): ShownGauge[] {
        const reading = { values: this.values, held: this.currentSnapshot, counterNames: this.counterNames, valueOf: this.valueOf() }

        return gaugesShown(this.currentSnapshot.stage, reading)
    }

    /** Past stops, oldest first, with the option picked at each choice. */
    backlog(): BacklogEntry[] {
        return this.history.backlog()
    }

    /** Goes back to a past stop of the backlog in one move. */
    backTo(stopIndex: number) {
        while (this.history.currentStopIndex > stopIndex && this.canGoBack) {
            this.back()
        }
    }

    /**
     * Returns to the previous stop as it was when reached: stage, decisions and page. Going
     * back past a choice undoes it, so that the player may pick another option. At a walk, the party
     * first goes back to where it stood when the walk was reached: as it began, or as it came back from a mark.
     */
    back() {
        if (!this.canGoBack) {
            return
        }
        this.moveElsewhere(true)
        const previousStop = this.history.back(this.currentSnapshot)

        if (previousStop !== undefined) {
            // The order the player set the party in is theirs, not the story's: going back keeps it.
            this.currentSnapshot = inPartyOrder(previousStop.snapshot, this.currentSnapshot.stage.partyOrder)
            this.pageStartStage = this.currentSnapshot.stage
            this.chapterIndex = previousStop.chapterIndex
            this.frames = previousStop.frames
            this.appliedInlineCommandCount = 0
            this.pendingCommandsBefore =
                previousStop.snapshot.step.type === 'page' ? splitAtFirstWait(previousStop.snapshot.step.page.commandsBefore).afterWait : []
        }
    }

    /**
     * Called as the typewriter shows the page text. Applies the tags due up to `offset`: first those
     * before the text that a `[wait]` held back, then those written in the text up to there. Returns
     * them, so that the interface can act on the ones it handles itself, such as `wait`. With
     * `untilWait`, it stops after the first `[wait]`, so that what follows plays once the wait is over.
     */
    reachOffset(offset: number, untilWait = false): StageCommand[] {
        const step = this.currentSnapshot.step

        if (step.type !== 'page') {
            return []
        }
        const waiting: StageCommand[] = [
            ...this.pendingCommandsBefore,
            ...step.page.inlineCommands.slice(this.appliedInlineCommandCount).filter(command => command.offset <= offset),
        ]
        const waitAt = waiting.findIndex(command => command.type === 'wait')
        const reachedCommands = untilWait && waitAt !== -1 ? waiting.slice(0, waitAt + 1) : waiting
        const fromBefore = Math.min(reachedCommands.length, this.pendingCommandsBefore.length)

        this.pendingCommandsBefore = this.pendingCommandsBefore.slice(fromBefore)
        this.appliedInlineCommandCount += reachedCommands.length - fromBefore
        reachedCommands.forEach(command => this.applyToStage(command))
        return reachedCommands
    }

    /** Whether tags still wait to play by `offset`: held back by a `[wait]`. */
    hasCommandsWaiting(offset: number): boolean {
        const step = this.currentSnapshot.step

        return (
            step.type === 'page'
            && (this.pendingCommandsBefore.length > 0
                || (step.page.inlineCommands[this.appliedInlineCommandCount]?.offset ?? Number.POSITIVE_INFINITY) <= offset)
        )
    }

    /**
     * The sounds, voices, videos, shakes, flashes and party checks to play now: those reached since the last call, going forward.
     * Coming back to a stop, by going back or restoring a save, plays none until the story moves on.
     */
    takeCues(): Cue[] {
        const cues = this.queuedCues

        this.queuedCues = []
        return cues
    }

    /**
     * The next part of the staging held back when a choice whose buttons stay came back: its cues are queued for
     * `takeCues`, and the part says the stage to draw and how long it holds. Null once all of it has played, or
     * when nothing was held back.
     */
    playStagingPart(): { stage: StageState; holdMs: number } | null {
        const part = this.held.parts.shift()

        if (part === undefined) {
            return null
        }
        this.queuedCues.push(...part.cues)
        return { stage: part.stage, holdMs: part.holdMs }
    }

    /**
     * In full-screen text, the pages of the screen shown, oldest first and the current one last. Empty
     * in a text box. Pages that the story does not have any more after an update are left out.
     */
    screenfulPages(): StoredPage[] {
        // The stop as recorded, before its inline commands: a `[clear]` in the text takes effect at the next page.
        const stage = this.history.recordedStage ?? this.currentSnapshot.stage

        if (stage.textMode !== 'full') {
            return []
        }
        this.storyPages ??= pagesById([...this.chapters, ...this.scenes.values()])
        // After loading a save, the pages show the values held at the moment of loading.
        return screenfulPagesOf(stage.screenfulPageIds, this.history.shownPages(), this.storyPages, this.valueOf())
    }

    /** A text with the values the story keeps in place of `{…}`: a speaker named `{Hero}`, for instance. */
    withValues(text: string): string {
        return withValues(text, this.valueOf())
    }

    /** Gives the name asked for, cut to the longest allowed. When nothing is typed, the default stays. */
    answer(typed: string) {
        const step = this.currentSnapshot.step

        if (step.type !== 'ask') {
            return
        }
        this.isReplaying = false
        this.currentSnapshot = { ...this.currentSnapshot, names: withNameGiven(this.currentSnapshot.names, step.ask.askedNameId, typed) }
        this.playUntilStop()
    }

    /**
     * Gives the number asked for, in the counter's units, kept within the bounds. Null takes the
     * number proposed.
     */
    answerNumber(units: number | null) {
        const step = this.currentSnapshot.step

        if (step.type !== 'askNumber') {
            return
        }
        this.isReplaying = false
        const given = within(units ?? step.proposed, step.minimum, step.maximum)

        this.currentSnapshot = this.values.withCount(this.currentSnapshot, step.ask.counterId, given)
        this.playUntilStop()
    }

    /**
     * Gives the code typed: its decision holds `right` when it is one of the answers, `wrong`
     * otherwise, never both. What was typed is kept nowhere.
     */
    answerCode(typed: string) {
        const step = this.currentSnapshot.step

        if (step.type !== 'askCode') {
            return
        }
        this.isReplaying = false
        const { decisionId, rightValueId, wrongValueId } = step.ask
        const isRight = isRightCode(typed, step.ask)

        this.history.answerCode(isRight)
        const cleared = this.values.undecide(this.currentSnapshot, decisionId, isRight ? wrongValueId : rightValueId)

        this.currentSnapshot = this.values.decide(cleared, decisionId, isRight ? rightValueId : wrongValueId)
        this.playUntilStop()
    }

    /** Picks a place of the grid shown, from 1: its counter takes that number. */
    pickCell(number: number, isMark = false) {
        const step = this.currentSnapshot.step

        if (
            step.type !== 'grid'
            || number < 1
            || number > step.grid.columns * step.grid.rows
            || (isMark && step.grid.markCounterId === undefined)
        ) {
            return
        }
        this.isReplaying = false
        // When a tile is picked, the grid's counter takes the number and the marking counter takes 0.
        // When a tile is marked, it is the other way round.
        const markCounterId = step.grid.markCounterId
        const units = (counterId: string, wanted: boolean) => (wanted ? number : 0) * scaleOf(this.values.counterOf(counterId))

        this.currentSnapshot = {
            ...this.currentSnapshot,
            counters: {
                ...this.currentSnapshot.counters,
                [step.grid.counterId]: units(step.grid.counterId, !isMark),
                ...(markCounterId === undefined ? {} : { [markCounterId]: units(markCounterId, isMark) }),
            },
        }
        this.playUntilStop()
    }

    /** Leaves the current page. Inline commands not reached yet still apply. */
    next() {
        if (this.currentSnapshot.step.type !== 'page') {
            return
        }
        this.isReplaying = false
        this.reachOffset(Number.POSITIVE_INFINITY)
        this.playUntilStop()
    }

    choose(optionId: string) {
        const step = this.currentSnapshot.step

        if (step.type !== 'choice') {
            return
        }
        const option = step.choice.options.find(candidate => candidate.id === optionId)

        if (option === undefined) {
            throw new Error(`No option ${optionId} in the current choice`)
        }
        this.isReplaying = false
        const decided = this.values.decide(this.currentSnapshot, step.choice.decisionId, option.valueId)

        this.currentSnapshot = {
            ...decided,
            choices: [...decided.choices, { choiceId: step.choice.id, optionId: option.id }],
        }
        const stayingBefore = this.held.stayingChoiceId

        this.playUntilStop()
        this.holdStagingBack([step.choice.id, ...stayingBefore === null ? [] : [stayingBefore]])
        this.held.stayingChoiceId = stayingChoiceAfter(step.choice, this.currentSnapshot.step)
    }

    /**
     * Back at the same choice, its buttons staying, or at the one whose pick led straight to the choice just made (an
     * action, then its target): the staging played on the way is held back, its parts for `playStagingPart` to play one
     * after another, their cues with them. Anywhere else, it has all played at once.
     */
    private holdStagingBack(choiceIds: readonly string[]) {
        const step = this.currentSnapshot.step
        const parts = this.staging.take(this.currentSnapshot.stage)

        if (!holdsStagingBack(step, choiceIds, parts)) {
            return
        }
        const heldCues = new Set(parts.flatMap(part => part.cues))

        this.queuedCues = this.queuedCues.filter(cue => !heldCues.has(cue))
        this.held.parts = parts
    }

    /**
     * Plays a command of the walk shown: a step forward or back, or a quarter turn. Arriving on a mark plays
     * its scene, the walk coming back after it, or leaves by its way out, the story going on after the
     * walk. Null, and nothing done, when no walk is shown. With `holdsArrival`, what a square stepped onto plays
     * waits for `arrive`, so that the party is seen reaching it first; a locked door plays its scene at once.
     */
    walk(command: WalkCommand, holdsArrival = false): WalkOutcome | null {
        return this.walks.command(command, holdsArrival)
    }

    /**
     * Whether the party reached a mark whose scene or way out waits for `arrive`. A playthrough saved meanwhile would
     * resume on the mark without it.
     */
    get isArriving(): boolean {
        return this.walks.isArriving
    }

    /** Plays what the mark reached holds back. Nothing happens when nothing waits. */
    arrive() {
        this.walks.arriveNow()
    }

    /**
     * Sends the party to a mark of the walk shown, as a search of the story or the author testing it does: onto
     * its first square where arriving does something, or bumping into it for a locked door.
     */
    reachMark(letter: string) {
        this.walks.reachMark(letter)
    }

    /**
     * Plays the scene the Menu button of the walk shown plays, `[walk: … , menu Camp]`, the walk resuming where it was
     * once it is over. Whether there was one to play.
     */
    openWalkMenu(): boolean {
        return this.walks.openMenu()
    }

    private playUntilStop() {
        this.readClock()
        this.held.parts = []
        this.staging.take(this.currentSnapshot.stage)

        for (let silentNodeCount = 0; silentNodeCount < MAXIMUM_SILENT_NODES; silentNodeCount++) {
            const node = this.nextNode()

            if (node === 'end' || (node !== undefined && leadsOutOfGame(node, this.project, this.scenes))) {
                this.setStep({ type: 'end', endingId: null })
                return
            }

            if (node !== undefined && this.playNode(node)) {
                return
            }
        }
        throw new RuntimeError('storyLoops')
    }

    /**
     * The next node to play, the frames moved past it. Undefined for a move that reaches no node yet:
     * into the next chapter (skipped when its condition does not hold), back to a loop's start, out of
     * a finished list. `end` past the last chapter.
     */
    private nextNode(): StoredNode | 'end' | undefined {
        const frame = this.frames.at(-1)

        if (frame === undefined) {
            this.chapterIndex++
            const chapter = this.chapters[this.chapterIndex]

            if (chapter === undefined) {
                return 'end'
            }

            if (chapter.condition === undefined || this.holds(chapter.condition)) {
                this.frames = [{ nodes: chapter.nodes, index: 0 }]
            }
            return undefined
        }

        const node = frame.nodes[frame.index]

        if (node === undefined) {
            if (frame.repeats === true) {
                frame.index = 0
            } else {
                this.frames.pop()
            }
            return undefined
        }

        frame.index++
        return node
    }

    /** Plays a node. Returns whether the story stops there: at a page, a question or an ending. */
    private playNode(node: StoredNode): boolean {
        if (isValueNode(node)) {
            this.currentSnapshot = playValueNode(this.values, this.currentSnapshot, node)
            return false
        }

        if (isFlowNode(node)) {
            followFlowNode(this.frames, node, this.flowContext)
            return false
        }

        if (node.type === 'walk' || node.type === 'stopWalking' || node.type === 'placeParty' || node.type === 'observe') {
            return this.walks.play(node)
        }

        if (isQuestionNode(node)) {
            const cards = (row: CardRow) => cardsOffered(this.currentSnapshot.stage, row, this.project)
            const step = questionStep(this.values, this.currentSnapshot, () => this.valueOf(), node, cards)

            if (step !== null) {
                this.setStep(step)
            }
            return step !== null
        }

        switch (node.type) {
            case 'page':
                this.showPageNode(node)
                return true
            case 'stage':
                node.commands.forEach(command => { this.playStaging(command) })
                return false
            case 'gauge': {
                const stage = withGauge(this.currentSnapshot.stage, gaugeWithCardChosen(node, this.project, this.currentSnapshot.decisions))

                if (stage !== this.currentSnapshot.stage) {
                    this.currentSnapshot = { ...this.currentSnapshot, stage }
                }
                return false
            }
            case 'ending':
                this.profile.reachEnding(node.endingId)
                this.setStep({ type: 'end', endingId: node.endingId })
                return true
            case 'remember':
                // Neither is undone by going back: what the game knows, it knows whatever the player takes back.
                this.profile.playMemory(node)
                return false
            case 'definition':
                return false
        }
    }

    private showPageNode(node: StoredPage) {
        // A `[wait]` holds back the tags written after it: they play as the text begins.
        const { untilWait, afterWait } = splitAtFirstWait(node.commandsBefore)

        this.pageStartStage = this.currentSnapshot.stage
        untilWait.forEach(command => this.applyToStage(command))
        this.currentSnapshot = { ...this.currentSnapshot, stage: showPage(this.currentSnapshot.stage, node.id) }
        this.appliedInlineCommandCount = 0
        this.pendingCommandsBefore = afterWait
        this.setStep({ type: 'page', page: pageWithValues(node, this.valueOf()) })
    }

    /** What `{…}` shows, from the values held now. */
    private valueOf(): ValueOf {
        return this.readValues(this.currentSnapshot)
    }

    /** The clock's counters as the clock reads now: the hour, the day of the week, the time away. */
    private readClock() {
        const counters = this.clockCounters.read(this.currentSnapshot.counters)

        if (counters !== this.currentSnapshot.counters) {
            this.currentSnapshot = { ...this.currentSnapshot, counters }
        }
    }

    /** Whether a condition holds, as the playthrough stands. */
    holds(condition: StoredCondition): boolean {
        return this.values.holds(this.currentSnapshot, condition)
    }

    /** A staging tag played with no text: applied, and noted with the cues it queued and how long it holds. */
    private playStaging(command: StageCommand) {
        const stageBefore = this.currentSnapshot.stage
        const cueCount = this.queuedCues.length

        this.applyToStage(command)
        const holdMs = waitMillisecondsOf(command, this.stageContext, stageBefore)

        this.staging.played(command, this.currentSnapshot.stage, this.queuedCues.slice(cueCount), holdMs)
    }

    private applyToStage(written: StageCommand) {
        // A picture or a card a decision's value names is the one it names now.
        const { decisions } = this.currentSnapshot
        const command = withCardsChosen(withValueChosen(written, this.project, decisions), this.project, decisions)

        if (command === null) {
            return
        }

        if (CUE_TYPES.has(command.type) && !this.isReplaying) {
            this.queuedCues.push(command as Cue)
        }
        const stage = applyStageCommand(this.currentSnapshot.stage, command, this.stageContext)

        if (stage !== this.currentSnapshot.stage) {
            const before = command.type === 'foes' ? [] : this.currentSnapshot.stage.foes
            const counters = countersAsFoesEnter(this.currentSnapshot.counters, before, stage.foes, this.project)

            this.currentSnapshot = { ...this.currentSnapshot, stage, counters }
        }
    }

    /** Every step is a stop: it is recorded so that the player can come back to it. A walk's tells what the log says of it. */
    private setStep(step: PlayerStep, walkEvent?: WalkEvent) {
        const event = walkEvent === undefined ? {} : { walkEvent }

        this.currentSnapshot = { ...this.currentSnapshot, step }
        this.history.record({ snapshot: this.currentSnapshot, chapterIndex: this.chapterIndex, frames: this.frames, ...event })
    }
}
