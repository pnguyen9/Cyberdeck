import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { StoryRuntime, type PlayableStory, type WalkCommand } from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'

/** The seed a game takes when `Math.random` gives 0.5, as the walk check pins it before pressing Play. */
const CHECK_SEED = Math.floor(0.5 * 2 ** 32)

/** The walk check's route through the Cellar, from the first square to the way out, with the key's scene on the way. */
const CHECK_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight', 'forward',
    'forward', 'forward', 'forward', 'forward',
    'turnRight', 'turnRight', 'forward', 'forward', 'forward', 'forward', 'turnLeft', 'turnLeft', 'forward', 'forward', 'forward', 'forward',
    'turnRight', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward',
]

const cellar = (): PlayableStory => storyFromText(
    readFileSync(new URL('../../../../docs/sample/minigames/cellar/cellar.txt', import.meta.url), 'utf8').split('\n'),
    { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length },
)

/** Starts the game from the seed and goes down the cellar door, to the walk's first square. */
function walking(story: PlayableStory, seed: number): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(seed)

    for (let step = runtime.snapshot.step; step.type !== 'walk'; step = runtime.snapshot.step) {
        if (step.type === 'choice') {
            runtime.choose(required(step.choice.options.find(option => option.text === 'The cellar door')).id)
        } else {
            runtime.next()
        }
    }
    return runtime
}

/** What the runtime shows: a page's text, or the party's square and facing at a walk, with the line said there. */
function shown(runtime: StoryRuntime, story: PlayableStory): string {
    const { step, dungeons } = runtime.snapshot

    if (step.type === 'page') {
        return step.page.text
    }
    const party = step.type === 'walk' ? dungeons?.[required(story.project.dungeons?.[0]).id] : undefined
    const line = step.type === 'walk' && step.line !== undefined ? ` "${step.line}"` : ''

    return party === undefined ? step.type : `${String(party.square.column)},${String(party.square.row)} ${party.facing}${line}`
}

describe('the Cellar sample', () => {
    it('meets no wandering rat along the walk check’s route from the seed the check pins, the line counting the steps', () => {
        const story = cellar()
        const runtime = walking(story, CHECK_SEED)
        const pages: string[] = []
        const lines: string[] = []

        for (const command of CHECK_ROUTE) {
            runtime.walk(command)

            while (runtime.snapshot.step.type === 'page') {
                pages.push(shown(runtime, story))
                runtime.next()
            }
            const { step } = runtime.snapshot

            if (step.type === 'walk' && step.line !== undefined) {
                lines.push(step.line)
            }
        }
        expect(pages).toEqual([
            'An old iron key hangs on a nail, red with rust. You take it.',
            'The iron door swings open on the stairs. You climb out into the orchard, lantern still burning.',
        ])
        expect(lines).toEqual([
            'Something has been gnawing the apple crates here. 4 steps from the stairs.',
            'Something has been gnawing the apple crates here. 12 steps from the stairs.',
        ])
    })

    it('sends a wandering rat on one step in ten or so, as the seed draws', () => {
        const story = cellar()
        const rats = Array.from({ length: 40 }, (_, seed) => {
            const runtime = walking(story, seed)

            runtime.walk('turnRight')
            runtime.walk('forward')
            return shown(runtime, story)
        }).filter(text => text.startsWith('A fat rat'))

        expect(rats.length).toBeGreaterThan(0)
        expect(rats.length).toBeLessThan(10)
    })

    it('drops the party down the loose flagstone’s chute to the far end of the cellar, once', () => {
        const story = cellar()
        const runtime = walking(story, CHECK_SEED)

        runtime.reachMark('P')
        expect(shown(runtime, story)).toMatch(/^A flagstone tips under your foot/u)
        runtime.next()
        expect(shown(runtime, story)).toBe('6,6 west')
    })

    it('fights the rats on their cards, Back returning to the actions, the rats leaving the row one by one', () => {
        const story = cellar()
        const runtime = walking(story, CHECK_SEED)
        const seen: string[] = []
        const pick = (text: string) => {
            const { step } = runtime.snapshot

            if (step.type === 'choice') {
                seen.push(step.choice.options.map(option => option.text).join(' | '))
                runtime.choose(required(step.choice.options.find(option => option.text === text)).id)
            }

            while (runtime.snapshot.step.type === 'page') {
                runtime.next()
            }
        }

        runtime.reachMark('R')
        runtime.next()
        expect(runtime.snapshot.stage.foes.map(foe => foe.letter)).toEqual(['A', 'B', 'C'])
        pick('Attack')
        pick('Back')
        pick('Attack')
        pick('Rat B')
        pick('Attack')
        expect(runtime.snapshot.stage.foes.map(foe => foe.letter)).toEqual(['A', 'C'])
        pick('Rat A')
        pick('Attack')
        pick('Rat C')
        expect(seen).toEqual([
            'Attack | Wave the lantern', 'Rat A | Rat B | Rat C | Back', 'Attack | Wave the lantern', 'Rat A | Rat B | Rat C | Back',
            'Attack | Wave the lantern', 'Rat A | Rat C | Back', 'Attack | Wave the lantern', 'Rat C | Back',
        ])
        expect([shown(runtime, story), runtime.snapshot.stage.foes]).toEqual(['2,4 east', []])
    })

    it('makes camp from the walk\'s menu, and comes back to the walk where the party stood', () => {
        const story = cellar()
        const runtime = walking(story, CHECK_SEED)

        runtime.walk('forward')
        runtime.openWalkMenu()
        expect(shown(runtime, story)).toBe('You set the lantern down on a flagstone and rest a moment.')
        runtime.next()
        runtime.choose(required(runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options[3] : undefined).id)
        expect(shown(runtime, story)).toBe('3,2 east')
    })

    it('looks around from the camp: the tally in the apple store, nothing elsewhere, said at once before the camp\'s menu comes back', () => {
        const story = cellar()
        const runtime = walking(story, CHECK_SEED)
        const pick = (index: number) => {
            runtime.choose(required(runtime.snapshot.step.type === 'choice' ? runtime.snapshot.step.choice.options[index] : undefined).id)
        }
        const lookAround = () => {
            runtime.openWalkMenu()
            runtime.next()
            pick(2)
            const said = shown(runtime, story)

            runtime.next()
            const after = runtime.snapshot.step.type

            pick(3)
            return [said, after, shown(runtime, story)]
        }

        expect(lookAround()).toEqual(['Nothing here but dust and the smell of old cider.', 'choice', '2,2 east'])
        runtime.change({ type: 'party', square: { column: 3, row: 8 } })
        expect(lookAround()).toEqual(['Someone has scratched a tally into the wall: forty marks, and an apple drawn beside them.', 'choice', '3,8 east'])
    })
})

function required<Value>(value: Value | null | undefined): Value {
    if (value === null || value === undefined) {
        throw new Error('Missing value')
    }
    return value
}
