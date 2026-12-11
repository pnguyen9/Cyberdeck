import {
    flattenStoredNodes,
    type ChapterDocument,
    type ProjectDocument,
    type StageCommand,
    type StoredCondition,
    type StoredNode,
    type StoredPage,
} from '../format/storyFormat'
import { pageWithValues, withValues, type ValueOf } from '../format/textValues'
import { withValueChosen } from '../format/valueTags'
import { scaleOf } from '../format/counterNumbers'
import { valuesReader, type HeldValues } from './storyValues'
import { chaptersInOrder, scenesOf, type PlayableStory } from './playableStory'
import { applyStageCommand, createStageContext, EMPTY_STAGE, showPage, withGauge, type StageContext, type StageState } from './stageState'
import { withoutEntry } from '../omit'
import { framesAlong, type Frame } from './frames'
import { RuntimeHistory, type BacklogEntry } from './runtimeHistory'
import {
    nodeIdOf,
    type ChoiceRecord,
    type CounterState,
    type DecisionState,
    type ListState,
    type NameState,
    type PlayerSnapshot,
    type PlayerStep,
} from './playerSnapshot'
import { ProfileValues, type LastingValues, type ProfileChange } from './profileValues'
import { ClockCounters, type PlayerClock } from './clockCounters'
import { PlaythroughValues, withNameGiven } from './playthroughValues'
import { isValueNode, playValueNode } from './valueNodes'
import { followFlowNode, isFlowNode, type FlowContext } from './flowNodes'
import { isQuestionNode, questionStep, within } from './questionSteps'
import { gaugesShown, type ShownGauge } from './shownGauges'

/** A value changed by hand, by an author testing the story: what a playthrough holds, or what the profile has. */
export type HeldChange =
  | { type: 'decision'; decisionId: string; valueIds: readonly string[] }
  | { type: 'counter'; counterId: string; units: number }
  | { type: 'name'; askedNameId: string; name: string }
  | ProfileChange

/** An effect played once as it is reached, leaving nothing on stage. */
export type Cue = Extract<StageCommand, { type: 'sound' | 'voice' | 'video' | 'shake' | 'flash' }>

const CUE_TYPES: ReadonlySet<StageCommand['type']> = new Set(['sound', 'voice', 'video', 'shake', 'flash'])

/** Where a playthrough stands, enough to resume it: what saves are made of. */
export interface RuntimeState {
    /**
     * The page or choice shown. Null at the end of the story. Inside a scene, `playedFrom` holds the
     * plays it was reached through, outermost first. The first one is in the chapter, and tells where
     * to go back to.
     */
    page: { chapterId: string; nodeId: string; playedFrom?: string[] } | null
    decisions: DecisionState
    counters: CounterState
    names: NameState
    /** Where the draws of `random` stand, so that a save resumed draws what it would have drawn. */
    seed: number
    stage: StageState
    choices: readonly ChoiceRecord[]
    lists?: ListState
}

/** How closely a restored state matches what was saved, when the story changed in between. */
export type RestoreOutcome = 'exact' | 'chapterStart' | 'storyStart'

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
    private pagesById: ReadonlyMap<string, StoredPage> | undefined
    private frames: Frame[] = []
    /**
     * One-off effects reached since the interface last took them. There are none while coming back to
     * a stop already played.
     */
    private queuedCues: Cue[] = []
    private isReplaying = false
    private appliedInlineCommandCount = 0
    /** The tags before the page's text written after a `[wait]`: they play once the wait is over. */
    private pendingCommandsBefore: readonly StageCommand[] = []
    private currentSnapshot: PlayerSnapshot = START_SNAPSHOT
    private readonly history = new RuntimeHistory()
    private readonly profile: ProfileValues
    private readonly values: PlaythroughValues
    private readonly flowContext: FlowContext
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
        this.stageContext = createStageContext(story.project)
    }

    /** Positions and animation defaults of the story, for the interface to time the text with animations. */
    get context(): StageContext {
        return this.stageContext
    }

    get snapshot(): PlayerSnapshot {
        return this.currentSnapshot
    }

    get canGoBack(): boolean {
        return this.history.canGoBack
    }

    /** The chapter being played, including a scene it plays. Null before the start. */
    get currentChapter(): ChapterDocument | null {
        return this.chapters[this.chapterIndex] ?? null
    }

    /** Gives the runtime what the profile already remembers and the endings it has reached, from its progress. */
    useMemory(memory: { memoryIds: readonly string[]; endingIds: readonly string[] }) {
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
     * counter or a name given. It may also be what the profile remembers or the endings it has seen,
     * which no single playthrough could give. The page shown stays as it is, and what follows reads
     * the new value.
     */
    change(change: HeldChange) {
        const snapshot = this.currentSnapshot

        switch (change.type) {
            case 'decision': {
                const decisions = change.valueIds.length === 0
                    ? withoutEntry(snapshot.decisions, change.decisionId)
                    : { ...snapshot.decisions, [change.decisionId]: [...change.valueIds] }

                this.currentSnapshot = { ...snapshot, decisions }
                break
            }
            case 'counter':
                // The clock's counters follow the clock: a value given by hand would not last past the next step.
                if (!this.clockCounters.gives(change.counterId)) {
                    this.currentSnapshot = this.values.withCount(snapshot, change.counterId, change.units)
                }
                break
            case 'name':
                this.currentSnapshot = { ...snapshot, names: withNameGiven(snapshot.names, change.askedNameId, change.name) }
                break
            case 'memory':
            case 'ending':
                this.profile.change(change)
                break
        }
    }

    /** Endings the profile has reached, those of this game included. */
    get endingIds(): string[] {
        return this.profile.endingIds
    }

    /** Plays from the start of the story, its draws from `seed`. */
    start(seed: number) {
        this.isReplaying = false
        this.queuedCues = []
        this.chapterIndex = -1
        this.frames = []
        this.history.clear()
        this.currentSnapshot = { ...START_SNAPSHOT, seed, ...this.profile.startingValues() }
        this.playUntilStop()
    }

    exportState(): RuntimeState {
        const step = this.currentSnapshot.step
        const chapter = this.chapters[this.chapterIndex]
        const nodeId = nodeIdOf(step)
        const playedFrom = this.frames.flatMap(frame => frame.playId === undefined ? [] : [frame.playId])

        return {
            page:
        chapter === undefined || nodeId === null
            ? null
            : { chapterId: chapter.id, nodeId, ...(playedFrom.length === 0 ? {} : { playedFrom }) },
            decisions: this.currentSnapshot.decisions,
            counters: this.currentSnapshot.counters,
            names: this.currentSnapshot.names,
            seed: this.currentSnapshot.seed,
            ...(this.currentSnapshot.lists === undefined ? {} : { lists: this.currentSnapshot.lists }),
            stage: this.currentSnapshot.stage,
            choices: this.currentSnapshot.choices,
        }
    }

    /**
     * Resumes a playthrough. When the saved page no longer exists (the story was updated), resumes
     * at the start of its chapter, or failing that of the story, keeping the decisions made. There
     * is nothing to go back to before the restored stop.
     */
    restoreState(state: RuntimeState): RestoreOutcome {
        this.isReplaying = true
        this.queuedCues = []
        this.history.clear()
        this.chapterIndex = -1
        this.frames = []
        let outcome: RestoreOutcome = 'storyStart'

        const page = state.page

        if (page !== null) {
            for (const [chapterIndex, chapter] of this.chapters.entries()) {
                const frames = framesAlong(chapter.nodes, [...(page.playedFrom ?? []), page.nodeId], this.scenes)

                if (frames !== null) {
                    this.chapterIndex = chapterIndex
                    this.frames = frames
                    outcome = 'exact'
                    break
                }
            }
            const chapterIndex = this.chapters.findIndex(chapter => chapter.id === page.chapterId)

            if (outcome !== 'exact' && chapterIndex !== -1) {
                this.chapterIndex = chapterIndex
                this.frames = [{ nodes: this.chapters[chapterIndex]?.nodes ?? [], index: 0 }]
                outcome = 'chapterStart'
            }
        }

        // A page of full-screen text joins its screen as it is shown: played again here, it must not be there twice.
        const resumed = this.frames.at(-1)?.nodes[this.frames.at(-1)?.index ?? 0]
        const stage = outcome === 'storyStart' ? EMPTY_STAGE : state.stage

        this.currentSnapshot = {
            step: { type: 'end', endingId: null },
            stage: outcome === 'exact' && resumed?.type === 'page' && stage.screenfulPageIds.at(-1) === resumed.id
                ? { ...stage, screenfulPageIds: stage.screenfulPageIds.slice(0, -1) }
                : stage,
            decisions: state.decisions,
            counters: state.counters,
            names: state.names,
            seed: state.seed,
            choices: state.choices,
            ...(state.lists === undefined ? {} : { lists: state.lists }),
        }
        this.playUntilStop()
        return outcome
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
     * back past a choice undoes it, so that the player may pick another option.
     */
    back() {
        if (!this.canGoBack) {
            return
        }
        this.isReplaying = true
        this.queuedCues = []
        const previousStop = this.history.back()

        if (previousStop !== undefined) {
            this.currentSnapshot = previousStop.snapshot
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
     * The sounds, voices, videos, shakes and flashes to play now: those reached since the last call, going forward.
     * Coming back to a stop, by going back or restoring a save, plays none until the story moves on.
     */
    takeCues(): Cue[] {
        const cues = this.queuedCues

        this.queuedCues = []
        return cues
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
        this.pagesById ??= new Map([...this.chapters, ...this.scenes.values()]
            .flatMap(document => flattenStoredNodes(document.nodes))
            .flatMap(node => node.type === 'page' ? [[node.id, node] as const] : []))
        // Each page as it was shown, with its values as they were then. After loading a save, the pages
        // show the values held at the moment of loading.
        const shownPages = this.history.shownPages()
        const valueOf = this.valueOf()

        return stage.screenfulPageIds.flatMap(pageId => {
            const shown = shownPages.get(pageId)

            if (shown !== undefined) {
                return [shown]
            }
            const page = this.pagesById?.get(pageId)

            return page === undefined ? [] : [pageWithValues(page, valueOf)]
        })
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
        this.playUntilStop()
    }

    private playUntilStop() {
        this.readClock()

        for (let silentNodeCount = 0; silentNodeCount < MAXIMUM_SILENT_NODES; silentNodeCount++) {
            const node = this.nextNode()

            if (node === 'end') {
                this.setStep({ type: 'end', endingId: null })
                return
            }

            if (node !== undefined && this.playNode(node)) {
                return
            }
        }
        throw new Error('The story loops without showing any page or choice')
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

        if (isQuestionNode(node)) {
            const step = questionStep(this.values, this.currentSnapshot, () => this.valueOf(), node)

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
                node.commands.forEach(command => this.applyToStage(command))
                return false
            case 'gauge': {
                const stage = withGauge(this.currentSnapshot.stage, node)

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
                if (node.forget === true) {
                    this.profile.forget(node.memoryId)
                } else {
                    this.profile.remember(node.memoryId)
                }
                return false
            case 'definition':
                return false
        }
    }

    private showPageNode(node: StoredPage) {
        // A `[wait]` holds back the tags written after it: they play as the text begins.
        const { untilWait, afterWait } = splitAtFirstWait(node.commandsBefore)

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

    private holds(condition: StoredCondition): boolean {
        return this.values.holds(this.currentSnapshot, condition)
    }

    private applyToStage(written: StageCommand) {
        // A picture a decision's value names is the one it names now.
        const command = withValueChosen(written, this.project, this.currentSnapshot.decisions)

        if (CUE_TYPES.has(command.type) && !this.isReplaying) {
            this.queuedCues.push(command as Cue)
        }
        const stage = applyStageCommand(this.currentSnapshot.stage, command, this.stageContext)

        if (stage !== this.currentSnapshot.stage) {
            this.currentSnapshot = { ...this.currentSnapshot, stage }
        }
    }

    /** Every step is a stop: it is recorded so that the player can come back to it. */
    private setStep(step: PlayerStep) {
        this.currentSnapshot = { ...this.currentSnapshot, step }
        this.history.record({ snapshot: this.currentSnapshot, chapterIndex: this.chapterIndex, frames: this.frames })
    }
}

/** The tags before a page's text: those played on arriving, up to the first `[wait]`, and those it holds back. */
export function splitAtFirstWait(commands: readonly StageCommand[]): {
    untilWait: readonly StageCommand[]
    afterWait: readonly StageCommand[]
} {
    const waitAt = commands.findIndex(command => command.type === 'wait')

    return waitAt === -1
        ? { untilWait: commands, afterWait: [] }
        : { untilWait: commands.slice(0, waitAt + 1), afterWait: commands.slice(waitAt + 1) }
}
