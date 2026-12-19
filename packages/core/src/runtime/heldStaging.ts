import type { StageCommand } from '../format/storyFormat'
import type { Cue } from './cues'
import type { StageState } from './stageState'

/**
 * A part of the staging played with no text on the way to a stop, ending at a `[wait]` or at the stop: the stage
 * it leaves, the cues it plays, and how long it holds before the next part (its wait, its fades and the animations
 * written to be waited for).
 */
export interface StagingPart {
    stage: StageState
    cues: readonly Cue[]
    holdMs: number
}

/**
 * The staging tags played with no text since the story last moved on, cut into parts at each `[wait]`, so that
 * an interface can play them one after another where the story asks for it (`, buttons stay`).
 */
export class StagingRecorder {
    private parts: StagingPart[] = []
    private open: StagingPart | null = null

    /** A tag played: what the stage became, the cues it queued, and how long it holds. */
    played(command: StageCommand, stage: StageState, cues: readonly Cue[], holdMs: number) {
        const part = this.open ?? { stage, cues: [], holdMs: 0 }

        this.open = { stage, cues: [...part.cues, ...cues], holdMs: part.holdMs + holdMs }

        if (command.type === 'wait') {
            this.parts.push(this.open)
            this.open = null
        }
    }

    /** The parts played since the last call, the last one ending with the stage as the stop shows it. */
    take(stopStage: StageState): StagingPart[] {
        const parts = this.open === null ? this.parts : [...this.parts, { ...this.open, stage: stopStage }]

        this.parts = []
        this.open = null
        return parts
    }
}
