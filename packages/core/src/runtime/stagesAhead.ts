import type { PlayableStory } from './playableStory'
import type { StageState } from './stageState'
import type { StoryRuntime } from './storyRuntime'
import type { RuntimeState } from './runtimeState'
import { required } from '../shared/required'
import { branchAt, isBranchingStop, movesFrom, runtimeAt, stepOn } from './storyWalk'
import type { ProfileMemory } from './profileValues'

/** How far ahead the player looks: stops in all, every option of a choice sharing them. */
const STOPS_AHEAD = 12

/**
 * The stages of the next stops after the one `state` is at, nearest first, following every option
 * of a choice. The player prepares their pictures, so that each shows the moment it is needed. Names
 * and numbers asked are taken as proposed; a code is followed typed right and wrong. A path looks no
 * further than a grid or the end.
 */
export function stagesAhead(
    story: PlayableStory,
    state: RuntimeState,
    memory: ProfileMemory,
    stops = STOPS_AHEAD,
): StageState[] {
    const stages: StageState[] = []
    const queue = [runtimeAt(story, memory, state)]

    for (let next = 0; next < queue.length && stages.length < stops; next++) {
        const runtime = required(queue[next])
        const step = runtime.snapshot.step
        const moved: StoryRuntime[] = []

        if (isBranchingStop(step)) {
            const here = runtime.exportState()

            moved.push(...movesFrom(step).map(move => branchAt(story, memory, runtime.memoryIds, here, move)))
        } else if (stepOn(runtime, { pickGrid: false })) {
            moved.push(runtime)
        }
        queue.push(...moved)
        stages.push(...moved.map(reached => reached.snapshot.stage))
    }
    return stages.slice(0, stops)
}
