import type { StageCommand } from '../format/storyFormat'
import type { Cue } from './cues'
import type { StageState } from './stageState'
import type { StoredChoice } from '../format/storyFormat'
import type { PlayerStep } from './playerSnapshot'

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

/**
 * What a runtime holds back on the way to a choice whose buttons stay: what is left to play of the staging, and the
 * choice whose pick led straight to the choice shown (an action, then its target), which coming back to holds the
 * staging back as well.
 */
export interface HeldBack {
    parts: StagingPart[]
    stayingChoiceId: string | null
}

/** Nothing held back: the story moved on, went back, or started again. */
export function nothingHeld(): HeldBack {
    return { parts: [], stayingChoiceId: null }
}

/**
 * Whether the staging on the way to a stop is held back: the stop is one of `choiceIds`, a choice whose buttons stay,
 * and the staging takes time.
 */
export function holdsStagingBack(step: PlayerStep, choiceIds: readonly string[], parts: readonly StagingPart[]): boolean {
    return step.type === 'choice' && choiceIds.includes(step.choice.id) && step.choice.buttonsStay === true && parts.some(part => part.holdMs > 0)
}

/**
 * The choice whose buttons stay a pick was made at, when the pick led straight to another choice (an action, then its
 * target): coming back to it from there holds the staging back too. Null otherwise.
 */
export function stayingChoiceAfter(picked: StoredChoice, next: PlayerStep): string | null {
    return picked.buttonsStay === true && next.type === 'choice' && next.choice.id !== picked.id ? picked.id : null
}
