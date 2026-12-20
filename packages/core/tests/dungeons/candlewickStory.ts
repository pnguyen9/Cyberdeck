import { readFileSync } from 'node:fs'
import type { PlayableStory, StoryRuntime } from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'

/** The seed a game takes when `Math.random` gives 0.5, as the sample's check pins it before pressing Play. */
export const CHECK_SEED = Math.floor(0.5 * 2 ** 32)

/** The Candlewick Undercroft sample, read from its text. */
export const candlewick = (): PlayableStory => storyFromText(
    readFileSync(new URL('../../../../docs/sample/candlewick/candlewick.txt', import.meta.url), 'utf8').split('\n'),
    { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length },
)

/** The names of the story's values, by their ids. */
export const valueNamesOf = (story: PlayableStory) =>
    new Map(story.project.decisions.flatMap(decision => decision.values.map(value => [value.id, value.name])))

/** What a counter of the story holds, by its name. */
export const counterOf = (runtime: StoryRuntime, story: PlayableStory, name: string) =>
    runtime.snapshot.counters[required(story.project.counters.find(counter => counter.name === name)).id]

/** Sets a counter of the story by its name, as the preview's State panel does. */
export function setCounter(runtime: StoryRuntime, story: PlayableStory, name: string, units: number) {
    runtime.change({ type: 'counter', counterId: required(story.project.counters.find(counter => counter.name === name)).id, units })
}

/** The values the choice shown offers, by name (a card picked on the cards by its text), and a pick of one of them by its name. */
export function chooser(runtime: StoryRuntime, story: PlayableStory) {
    const valueNames = valueNamesOf(story)
    const nameOf = (option: { valueId: string, text: string }) => valueNames.get(option.valueId) ?? option.text
    const options = () => runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options : []
    const offered = () => options().map(nameOf)
    const pick = (value: string) => {
        runtime.choose(required(options().find(option => nameOf(option) === value)).id)
    }

    return { offered, pick }
}

/** Reads on the pages shown, their values filled in, up to the next stop that is not a page. */
export function readOn(runtime: StoryRuntime, pages: string[]) {
    for (let step = runtime.snapshot.step; step.type === 'page'; step = runtime.snapshot.step) {
        pages.push(runtime.withValues(step.page.text))
        runtime.next()
    }
}

export function required<Value>(value: Value | null | undefined): Value {
    if (value === null || value === undefined) {
        throw new Error('Missing value')
    }
    return value
}
