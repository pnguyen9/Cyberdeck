import { codesLeadingEachWay } from '../format/codes'
import type { PlayerStep } from './playerSnapshot'
import type { StoryRuntime } from './storyRuntime'

/** A way on from a stop that branches: an option of a choice, or a code typed right or wrong. */
export type StopMove =
    | { type: 'option'; optionId: string }
    | { type: 'code'; codeId: string; isRight: boolean }

/** Every way on from a choice, each option offered, or from a code, right then wrong. None from any other stop. */
export function movesFrom(step: PlayerStep): StopMove[] {
    if (step.type === 'choice') {
        return step.choice.options.map(option => ({ type: 'option', optionId: option.id }))
    }

    if (step.type === 'askCode') {
        return [true, false].map(isRight => ({ type: 'code', codeId: step.ask.id, isRight }))
    }
    return []
}

/** Takes a way on from the stop the runtime is at: picks the option, or types a code that is right or wrong. */
export function takeMove(runtime: StoryRuntime, move: StopMove) {
    if (move.type === 'option') {
        runtime.choose(move.optionId)
        return
    }
    const step = runtime.snapshot.step

    if (step.type === 'askCode' && step.ask.id === move.codeId) {
        const { right, wrong } = codesLeadingEachWay(step.ask)

        runtime.answerCode(move.isRight ? right : wrong)
    }
}
