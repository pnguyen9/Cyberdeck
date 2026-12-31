import { dungeonSquare, type SquarePlace } from '../format/dungeons'
import type { DungeonMark, StoredAskCode, StoredChoice, StoredDungeon, StoredPage, WalkFacing } from '../format/storyFormat'
import { copyFrames, type Frame } from './frames'
import { pagesSaying } from './observedPages'
import type { PlayerSnapshot, PlayerStep } from './playerSnapshot'
import type { StageState } from './stageState'

/** Everything needed to come back to a stop (page, choice or end) exactly as it was. */
export interface Stop {
    snapshot: PlayerSnapshot
    chapterIndex: number
    frames: Frame[]
    /** At a code, once given: whether it was right. What was typed is kept nowhere. */
    isCodeRight?: boolean
    /** At a walk: what the log tells of it, the party coming in, arriving on a mark or leaving. Absent on coming back from a mark. */
    walkEvent?: WalkEvent
}

/** What happened at a walk that the log tells: steps and turns are not told. */
export type WalkEvent = 'enter' | 'mark' | 'leave'

/**
 * A past stop shown in the backlog. `stopIndex` is what `backTo` takes to return there. A code says
 * whether it was right, never what was typed.
 */
export type BacklogEntry =
    /** `isAside`: said over a grid or a walk, no page the story asks a question about. */
    | { type: 'page'; page: StoredPage; isAside?: true; stopIndex: number }
    /** `isCancel`: the option picked backs out, `[cancel]`. */
    | { type: 'choice'; choice: StoredChoice; optionText: string; isCancel: boolean; stopIndex: number }
    | { type: 'code'; ask: StoredAskCode; isRight: boolean; stopIndex: number }
    /**
     * The party came into a dungeon, arrived on a mark, or left by a way out: where it stood and faced then, and
     * the mark of that square (the way out, when leaving).
     */
    | {
        type: 'walk'
        event: WalkEvent
        dungeon: StoredDungeon
        square: SquarePlace
        facing: WalkFacing
        mark: DungeonMark | null
        stopIndex: number
    }

/** Stops kept for going back. Older ones are forgotten. */
const MAXIMUM_HISTORY_LENGTH = 500

/**
 * The stops a playthrough reached, the current one last: what going back returns to, what the
 * backlog lists, and the pages as they were shown.
 */
export class RuntimeHistory {
    private stops: Stop[] = []

    /** Forgets every stop: nothing to go back to. */
    clear() {
        this.stops = []
    }

    /** Records the stop reached, with a copy of its frames so that playing on leaves it as it was. */
    record(stop: Stop) {
        this.stops.push({ ...stop, frames: copyFrames(stop.frames) })

        if (this.stops.length > MAXIMUM_HISTORY_LENGTH) {
            this.stops.shift()
        }
    }

    /** Notes whether the code asked at the current stop was typed right, for the backlog to say. */
    answerCode(isRight: boolean) {
        const current = this.stops.at(-1)

        if (current !== undefined) {
            current.isCodeRight = isRight
        }
    }

    get canGoBack(): boolean {
        return this.stops.length > 1
    }

    /**
     * Whether going back from `current` leads somewhere: to a stop before, or, at a walk the party moved on
     * since it was reached (its place in the dungeon changed in place, step by step), to where it stood then.
     */
    canGoBackFrom(current: PlayerSnapshot): boolean {
        return this.canGoBack || this.hasWalkedSince(current)
    }

    /** Whether the party moved, turned or saw more since the walk shown was reached: a line said or a value changed by hand is no move. */
    private hasWalkedSince(current: PlayerSnapshot): boolean {
        const step = current.step

        return step.type === 'walk' && this.stops.at(-1)?.snapshot.dungeons?.[step.dungeon.id] !== current.dungeons?.[step.dungeon.id]
    }

    /** Where the current stop stands among those kept, as the backlog's `stopIndex` counts. -1 before any. */
    get currentStopIndex(): number {
        return this.stops.length - 1
    }

    /**
     * Forgets the current stop and returns the one before it, with frames of its own to play on from.
     * Undefined, forgetting nothing, when there is no stop before. At a walk the party moved on since it
     * was reached, `current`, returns the current stop instead, forgetting nothing.
     */
    back(current?: PlayerSnapshot): Stop | undefined {
        const currentStop = this.stops.at(-1)

        if (current !== undefined && currentStop !== undefined && this.hasWalkedSince(current)) {
            return { ...currentStop, frames: copyFrames(currentStop.frames) }
        }

        if (!this.canGoBack) {
            return undefined
        }
        this.stops.pop()
        const previousStop = this.stops.at(-1)

        return previousStop === undefined ? undefined : { ...previousStop, frames: copyFrames(previousStop.frames) }
    }

    /** The current stop, with frames of its own to play on from. Undefined before any. */
    current(): Stop | undefined {
        const stop = this.stops.at(-1)

        return stop === undefined ? undefined : { ...stop, frames: copyFrames(stop.frames) }
    }

    /**
     * Past stops, oldest first, with the option picked at each choice and whether each code was right. The current stop
     * is told once it is a walk no longer saying, in `current`, the line it was reached with.
     */
    backlog(current?: PlayerSnapshot): BacklogEntry[] {
        return this.stops.flatMap((stop, stopIndex): BacklogEntry[] => {
            const step = stop.snapshot.step
            const lastPage = lastPageSaid(this.stops[stopIndex - 1]?.snapshot.step, step)
            const isStillShown = stopIndex === this.stops.length - 1
                && !(lastPage !== undefined && current?.step.type === 'walk' && current.step.line !== lastPage.text)

            if (isStillShown) {
                return []
            }

            if (step.type === 'page') {
                return [{ type: 'page', page: step.page, ...(step.then?.closing === undefined ? {} : { isAside: true }), stopIndex }]
            }

            if (lastPage !== undefined) {
                return [{ type: 'page', page: lastPage, isAside: true, stopIndex }]
            }

            if (step.type === 'choice') {
                const picked = this.stops[stopIndex + 1]?.snapshot.choices.at(-1)
                const option = step.choice.options.find(candidate => candidate.id === picked?.optionId)

                return option === undefined
                    ? []
                    : [{ type: 'choice', choice: step.choice, optionText: option.text, isCancel: option.cancel === true, stopIndex }]
            }

            if (step.type === 'askCode' && stop.isCodeRight !== undefined) {
                return [{ type: 'code', ask: step.ask, isRight: stop.isCodeRight, stopIndex }]
            }
            const party = step.type === 'walk' ? stop.snapshot.dungeons?.[step.dungeon.id] : undefined

            if (step.type === 'walk' && stop.walkEvent !== undefined && party !== undefined) {
                const { square, facing } = party
                const mark = dungeonSquare(step.dungeon, square).mark

                return [{ type: 'walk', event: stop.walkEvent, dungeon: step.dungeon, square, facing, mark, stopIndex }]
            }
            return []
        })
    }

    /** Each page kept, by identifier, as it was shown: with the values it showed then. */
    shownPages(): ReadonlyMap<string, StoredPage> {
        return new Map(
            this.stops.flatMap(stop =>
                stop.snapshot.step.type === 'page' ? [[stop.snapshot.step.page.id, stop.snapshot.step.page] as const] : []),
        )
    }

    /** The stage as the current stop recorded it, before the tags of its text played. */
    get recordedStage(): StageState | undefined {
        return this.stops.at(-1)?.snapshot.stage
    }
}

/**
 * The last page of a text begun on pages of its own, when a walk or a grid shows it: the end of what the pages before it
 * say, under the last one's identifier. Undefined for any other stop.
 */
function lastPageSaid(before: PlayerStep | undefined, step: PlayerStep): StoredPage | undefined {
    const text = step.type === 'walk' ? step.line : step.type === 'grid' ? step.grid.caption : undefined

    return text === undefined || before?.type !== 'page' || before.then?.closing === undefined
        ? undefined
        : pagesSaying([text], `${before.page.id}:end`)[0]
}
