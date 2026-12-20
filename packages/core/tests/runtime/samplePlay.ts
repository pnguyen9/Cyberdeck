import { readFileSync } from 'node:fs'
import type { PageLayout, StoryRuntime } from '../../src/index'
import type { PlayableStory } from '../../src/runtime/playableStory'
import { storyFromText } from './storyFromText'

/** Lines wide enough that every paragraph of the samples is one page, as it is on a player's screen. */
const wideLayout: PageLayout = { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length }

/** The sample in `docs/sample/` at that path, its pages cut as a player's screen cuts them. */
export function sampleStory(file: string): PlayableStory {
    return storyFromText(readFileSync(new URL(`../../../../docs/sample/${file}`, import.meta.url), 'utf8').split('\n'), wideLayout)
}

/** Whole numbers below the count asked, drawn from a seed of their own, the same on every run. */
export function seededRandom(seed: number): (count: number) => number {
    let state = seed

    return count => {
        state = (state * 1103515245 + 12345) % 2147483648
        return state % count
    }
}

/** A player of the samples: the option picked at a choice, the cell picked on a grid. */
export interface SamplePlayer {
    pick: (options: readonly { id: string; text: string }[]) => string
    cell: () => number
}

/** Takes a step the player's way: the pick at a choice, Pebble at a question, the cell on a grid. Returns the option picked, null at any other step. */
export function playOn(runtime: StoryRuntime, step: StoryRuntime['snapshot']['step'], player: SamplePlayer): string | null {
    switch (step.type) {
        case 'choice': {
            const picked = player.pick(step.choice.options)

            runtime.choose(picked)
            return picked
        }
        case 'ask':
            runtime.answer('Pebble')
            break
        case 'grid':
            runtime.pickCell(player.cell())
            break
        default:
            runtime.next()
    }
    return null
}
