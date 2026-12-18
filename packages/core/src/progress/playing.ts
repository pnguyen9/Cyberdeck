import type { PlayableStory } from '../runtime/playableStory'
import type { RuntimeState } from '../runtime/runtimeState'
import { savedValues } from '../saves/saveData'
import { pointKeyOf } from './progress'
import { decisionsTestedFrom } from './testedValues'

/** Explored maps and searches are dated alike: they are the story's, not a player's. */
export const EXPLORED_AT = '1970-01-01T00:00:00.000Z'

/** The state a choice or a code is reached in, by the values that may still change what follows: each explored once. */
export function stateKeyOf(story: PlayableStory, state: RuntimeState, questionId: string): string {
    return pointKeyOf(questionId, { ...savedValues(story, state), page: state.page }, decisionsTestedFrom(story, questionId))
}
