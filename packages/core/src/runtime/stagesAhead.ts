import type { PlayableStory } from './playableStory'
import type { StageState } from './stageState'
import type { StoryRuntime } from './storyRuntime'
import type { RuntimeState } from './runtimeState'
import { branchAt, isBranchingStop, movesFrom, runtimeAt, stepOn } from './storyWalk'
import type { ProfileMemory } from './profileValues'

/** How far ahead the player looks: stops in all, every option of a choice sharing them. */
const STOPS_AHEAD = 12

/** Each runtime a stop leads to, one per option of a choice, played only once asked for. */
function* waysOn(story: PlayableStory, runtime: StoryRuntime, memory: ProfileMemory): Generator<StoryRuntime, void, undefined> {
    const step = runtime.snapshot.step

    if (isBranchingStop(step)) {
        const here = runtime.exportState()

        for (const move of movesFrom(step)) {
            yield branchAt(story, memory, runtime.memoryIds, here, move)
        }
    } else if (stepOn(runtime, { pickGrid: false })) {
        yield runtime
    }
}

/**
 * The stages of the next stops after the one `state` is at, nearest first, following every option
 * of a choice. The player prepares their pictures, so that each shows the moment it is needed. Names
 * and numbers asked are taken as proposed; a code is followed typed right and wrong. A path looks no
 * further than a grid or the end. Each stage is worked out only once asked for, so that a slow machine
 * can take them a few at a time.
 */
export function* stagesAhead(
    story: PlayableStory,
    state: RuntimeState,
    memory: ProfileMemory,
    stops = STOPS_AHEAD,
): Generator<StageState, void, undefined> {
    const queue = [runtimeAt(story, memory, state)]
    let found = 0

    // The queue grows as it is read: each stop reached is looked past in its turn.
    for (const runtime of queue) {
        for (const reached of waysOn(story, runtime, memory)) {
            if (found === stops) {
                return
            }
            found++
            queue.push(reached)
            yield reached.snapshot.stage
        }
    }
}
