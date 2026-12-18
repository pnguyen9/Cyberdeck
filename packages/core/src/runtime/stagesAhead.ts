import type { PlayableStory } from './playableStory'
import type { StageState } from './stageState'
import { StoryRuntime } from './storyRuntime'
import type { RuntimeState } from './runtimeState'
import { required } from '../shared/required'
import { codesLeadingEachWay } from '../format/codes'

/** How far ahead the player looks: stops in all, every option of a choice sharing them. */
const STOPS_AHEAD = 12

/**
 * The stages of the next stops after the one `state` is at, nearest first, following every option
 * of a choice. The player prepares their pictures, so that each shows the moment it is needed. Names
 * and numbers asked are taken as proposed; a code is followed typed right and wrong. A path looks no further than a grid or the end.
 */
export function stagesAhead(
    story: PlayableStory,
    state: RuntimeState,
    memory: { memoryIds: readonly string[]; endingIds: readonly string[] },
    stops = STOPS_AHEAD,
): StageState[] {
    // A path remembers what it gained on the way, as the playthrough would: `[if: remembered …]` ahead follows it.
    const runtimeAt = (at: RuntimeState, gained: readonly string[] = []) => {
        const runtime = new StoryRuntime(story)

        runtime.useMemory({ memoryIds: [...memory.memoryIds, ...gained], endingIds: memory.endingIds })
        runtime.restoreState(at)
        return runtime
    }
    const stages: StageState[] = []
    const queue = [runtimeAt(state)]

    for (let next = 0; next < queue.length && stages.length < stops; next++) {
        const runtime = required(queue[next])
        const step = runtime.snapshot.step
        const moved: StoryRuntime[] = []

        if (step.type === 'choice') {
            const here = runtime.exportState()

            for (const option of step.choice.options) {
                const branched = runtimeAt(here, runtime.memoryIds)

                branched.choose(option.id)
                moved.push(branched)
            }
        } else if (step.type === 'page') {
            runtime.next()
            moved.push(runtime)
        } else if (step.type === 'ask') {
            runtime.answer('')
            moved.push(runtime)
        } else if (step.type === 'askNumber') {
            runtime.answerNumber(null)
            moved.push(runtime)
        } else if (step.type === 'askCode') {
            const here = runtime.exportState()

            for (const typed of Object.values(codesLeadingEachWay(step.ask))) {
                const answered = runtimeAt(here, runtime.memoryIds)

                answered.answerCode(typed)
                moved.push(answered)
            }
        }
        queue.push(...moved)
        stages.push(...moved.map(reached => reached.snapshot.stage))
    }
    return stages.slice(0, stops)
}
