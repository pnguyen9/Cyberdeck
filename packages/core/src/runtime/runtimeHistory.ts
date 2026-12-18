import type { StoredAskCode, StoredChoice, StoredPage } from '../format/storyFormat'
import { copyFrames, type Frame } from './frames'
import type { PlayerSnapshot } from './playerSnapshot'
import type { StageState } from './stageState'

/** Everything needed to come back to a stop (page, choice or end) exactly as it was. */
export interface Stop {
    snapshot: PlayerSnapshot
    chapterIndex: number
    frames: Frame[]
    /** At a code, once given: whether it was right. What was typed is kept nowhere. */
    isCodeRight?: boolean
}

/**
 * A past stop shown in the backlog. `stopIndex` is what `backTo` takes to return there. A code says
 * whether it was right, never what was typed.
 */
export type BacklogEntry =
    | { type: 'page'; page: StoredPage; stopIndex: number }
    | { type: 'choice'; choice: StoredChoice; optionText: string; stopIndex: number }
    | { type: 'code'; ask: StoredAskCode; isRight: boolean; stopIndex: number }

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

    /** Where the current stop stands among those kept, as the backlog's `stopIndex` counts. -1 before any. */
    get currentStopIndex(): number {
        return this.stops.length - 1
    }

    /**
     * Forgets the current stop and returns the one before it, with frames of its own to play on from.
     * Undefined, forgetting nothing, when there is no stop before.
     */
    back(): Stop | undefined {
        if (!this.canGoBack) {
            return undefined
        }
        this.stops.pop()
        const previousStop = this.stops.at(-1)

        return previousStop === undefined ? undefined : { ...previousStop, frames: copyFrames(previousStop.frames) }
    }

    /** Past stops, oldest first, with the option picked at each choice and whether each code was right. */
    backlog(): BacklogEntry[] {
        return this.stops.slice(0, -1).flatMap((stop, stopIndex): BacklogEntry[] => {
            const step = stop.snapshot.step

            if (step.type === 'page') {
                return [{ type: 'page', page: step.page, stopIndex }]
            }

            if (step.type === 'choice') {
                const picked = this.stops[stopIndex + 1]?.snapshot.choices.at(-1)
                const option = step.choice.options.find(candidate => candidate.id === picked?.optionId)

                return option === undefined ? [] : [{ type: 'choice', choice: step.choice, optionText: option.text, stopIndex }]
            }

            if (step.type === 'askCode' && stop.isCodeRight !== undefined) {
                return [{ type: 'code', ask: step.ask, isRight: stop.isCodeRight, stopIndex }]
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
