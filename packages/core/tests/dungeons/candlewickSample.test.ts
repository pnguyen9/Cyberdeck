import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { StoryRuntime, type PlayableStory, type WalkCommand } from '../../src/index'
import { storyFromText } from '../runtime/storyFromText'

/** The seed a game takes when `Math.random` gives 0.5, as the sample's check pins it before pressing Play. */
const CHECK_SEED = Math.floor(0.5 * 2 ** 32)

/** The check's route through the first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
const UNDERCROFT_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward', 'forward', 'forward',
    'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward', 'forward',
]

/** The check's route through the second floor: along the top corridor, down the east side, into the Moth Mother's chamber. */
const DEEP_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight',
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward',
]

/**
 * A detour before the first floor's route: down the west corridor past the old carving to the lamplighter's cocoon at
 * its dead end, then back to the room's door, where the check's route turns east.
 */
const COCOON_DETOUR: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward', 'forward',
]

/** From the cocoon back up the west corridor to the room's door, facing it, as the check's route stands after its turn. */
const BACK_FROM_COCOON: readonly WalkCommand[] = [
    'turnLeft', 'turnLeft', 'forward', 'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'turnRight',
]

const candlewick = (): PlayableStory => storyFromText(
    readFileSync(new URL('../../../../docs/sample/candlewick/candlewick.txt', import.meta.url), 'utf8').split('\n'),
    { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length },
)

/** What a playthrough met along the way. */
interface Played {
    story: PlayableStory
    /** The buildings of the street to go into, in turn. */
    buildings: string[]
    /** The pages read, their values filled in. */
    pages: string[]
    /** The background each page was read over, by the page's text. */
    backgrounds?: Map<string, string | null>
    /** How many moves the party's members picked in fights. */
    moves: number
    /** What to answer the lamplighter's cocoon, in turn: `Free` or `Leave`. */
    cocoon?: string[]
}

/**
 * Plays every stop that is not a walk as the check does: pages read on, a fight's first option picked (each member
 * strikes), the riddle answered `candle`, the street's next building gone into. Stops at a walk, at the end, or at the
 * street once no building is left to go into.
 */
function playOn(runtime: StoryRuntime, played: Played) {
    const valueNames = new Map(played.story.project.decisions.flatMap(decision => decision.values.map(value => [value.id, value.name])))

    for (let step = runtime.snapshot.step; step.type !== 'walk' && step.type !== 'end'; step = runtime.snapshot.step) {
        if (played.pages.length > 400) {
            throw new Error(`The story never reaches a walk or its end: ${played.pages.slice(-10).join(' / ')}`)
        }

        if (step.type === 'page') {
            const backgroundId = runtime.snapshot.stage.backgroundId

            played.pages.push(runtime.withValues(step.page.text))
            played.backgrounds?.set(step.page.text, played.story.project.backgrounds.find(background => background.id === backgroundId)?.name ?? null)
            runtime.next()
        } else if (step.type === 'askCode') {
            runtime.answerCode('candle')
        } else if (step.type === 'choice' && step.choice.streetCharacterId !== undefined) {
            const building = played.buildings.shift()

            if (building === undefined) {
                return
            }

            runtime.choose(required(step.choice.options.find(option => valueNames.get(option.valueId) === building)).id)
        } else if (step.type === 'choice' && step.choice.options.some(option => valueNames.get(option.valueId) === 'Leave')) {
            const answer = required(played.cocoon?.shift())

            runtime.choose(required(step.choice.options.find(option => valueNames.get(option.valueId) === answer)).id)
        } else if (step.type === 'choice') {
            played.moves += valueNames.get(step.choice.options[0]?.valueId ?? '') === 'Strike' ? 1 : 0
            runtime.choose(required(step.choice.options[0]).id)
        } else {
            throw new Error(`Unexpected stop ${step.type}`)
        }
    }
}

/** The sight of the walk shown, how many squares the candle lights. */
const sightOf = (runtime: StoryRuntime) => runtime.snapshot.step.type === 'walk' ? runtime.snapshot.step.sight : null

/** Sets a counter of the story by its name, as the preview's State panel does. */
function setCounter(runtime: StoryRuntime, story: PlayableStory, name: string, units: number) {
    runtime.change({ type: 'counter', counterId: required(story.project.counters.find(counter => counter.name === name)).id, units })
}

describe('the Candlewick Undercroft sample', () => {
    it('plays the check’s route from the street, through both floors, the moth, the riddle and the Moth Mother, to its ending', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map() }
        const sights: Array<number | null> = []

        runtime.start(CHECK_SEED)
        playOn(runtime, played)

        for (const command of [...UNDERCROFT_ROUTE, ...DEEP_ROUTE]) {
            expect(runtime.snapshot.step.type).toBe('walk')
            sights.push(sightOf(runtime))
            runtime.walk(command)
            playOn(runtime, played)
        }
        expect(runtime.snapshot.step.type).toBe('end')
        expect(played.pages).toEqual(expect.arrayContaining([
            'The moth drops to the floor, and its wings crumble to dust. Garran brushes the last of it off your sleeves.',
            '“Pass, then,” says the door, “and keep your light close.” Its lock turns with a heavy clunk.',
            'The Moth Mother folds her wings and sinks into the silk. Around her, the stolen wax gleams in the candlelight.',
            'Come in, all three of you. Breakfast is on the house, and so is every candle you will ever need.',
        ]))
        // The moth in the room, a wandering one on the second floor, the Moth Mother: a choice per member and round.
        expect(played.moves).toBeGreaterThan(9)
        // The candle burns with every step, and the party sees less and less far.
        expect([sights[0], sights.at(-1)]).toEqual([4, 2])
        // The chandlery shows its own room; the way down, the undercroft door's arch, then the stairs to the deep.
        const backgroundOf = (start: string) => [...played.backgrounds ?? []].find(([text]) => text.startsWith(start))?.[1]

        expect([backgroundOf('There\'s a trapdoor behind the shop'), backgroundOf('You lift the trapdoor'), backgroundOf('The stairs wind down')])
            .toEqual(['chandlery', 'shopfront-door', 'stairs'])
    })

    it('finds the lamplighter at the dead end, left once, then freed from a guarding moth, and wins with four', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, cocoon: ['Leave', 'Free'] }
        const counter = (name: string) => runtime.snapshot.counters[required(story.project.counters.find(each => each.name === name)).id]
        const firstFloor: WalkCommand[] = [
            ...COCOON_DETOUR, 'turnLeft', 'turnLeft', 'forward', 'turnLeft', 'turnLeft', 'forward',
            ...BACK_FROM_COCOON, ...UNDERCROFT_ROUTE.slice(3),
        ]

        runtime.start(CHECK_SEED)
        playOn(runtime, played)

        for (const command of [...firstFloor, ...DEEP_ROUTE]) {
            expect(runtime.snapshot.step.type).toBe('walk')
            runtime.walk(command)
            playOn(runtime, played)
        }
        expect(runtime.snapshot.step.type).toBe('end')
        expect(played.pages).toEqual(expect.arrayContaining([
            'Oh. No, of course, you have— things to do. I\'ll just… stay. Here. Mind the moths.',
            'Before Bryn\'s blade touches the silk, a wax moth drops from the ceiling and spreads its wings over its catch.',
            'Corin joins the party, weak from his days in the silk: 12 of 20 HP. He carries three flasks of lamp oil; Hesper will fill them again.',
            'And my silk. I mean, the silk I was— never mind. Let\'s, um. Let\'s be brave.',
            'The Moth Mother folds her wings and sinks into the silk. Around her, the stolen wax gleams in the candlelight.',
            'And Corin! We thought the cellars had you for good. Come in, all four of you. Breakfast is on the house, and so is every candle you will ever need.',
        ]))
        expect(played.cocoon).toEqual([])
        expect(played.pages.some(page => page.startsWith('Corin jabs with his lamp pole'))).toBe(true)
        expect(counter('Corin HP')).toBe(20)
    })

    it('asks each member for a move, then for its target, Back returning to the moves', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 }
        const valueNames = new Map(story.project.decisions.flatMap(decision => decision.values.map(value => [value.id, value.name])))
        const offered = () => runtime.snapshot.step.type === 'choice'
            ? runtime.snapshot.step.choice.options.map(option => valueNames.get(option.valueId))
            : []
        const pick = (value: string) => {
            const step = runtime.snapshot.step

            runtime.choose(required(step.type === 'choice' ? step.choice.options.find(option => valueNames.get(option.valueId) === value) : undefined).id)
        }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        UNDERCROFT_ROUTE.slice(0, 7).forEach(command => runtime.walk(command))

        while (runtime.snapshot.step.type === 'page') {
            runtime.next()
        }
        expect(offered()).toEqual(['Strike', 'Flare'])
        pick('Strike')
        expect(offered()).toEqual(['At foe', 'Back'])
        pick('Back')
        expect(offered()).toEqual(['Strike', 'Flare'])
        pick('Strike')
        pick('At foe')
        expect(offered()).toEqual(['Strike', 'Guard'])
        pick('Guard')
        expect(offered()).toEqual(['Strike', 'Bind'])
        pick('Bind')
        expect(offered()).toEqual(['Wren', 'Bryn', 'Garran', 'Back'])
    })

    it('carries a party that falls back to the inn, healed in its taproom, and out onto the lane again', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map() }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        UNDERCROFT_ROUTE.slice(0, 7).forEach(command => runtime.walk(command))

        while (runtime.snapshot.step.type === 'page') {
            runtime.next()
        }

        for (const name of ['Wren HP', 'Bryn HP', 'Garran HP']) {
            setCounter(runtime, story, name, 1)
        }
        setCounter(runtime, story, 'Foe HP', 99)
        playOn(runtime, played)

        expect(played.pages).toEqual(expect.arrayContaining([
            'The last of you falls. The lantern rolls across the floor, and its flame gutters out.',
            'You wake in the Lantern inn. Hesper found you at the foot of the cellar steps, and the innkeeper carried you up one at a time.',
        ]))
        expect([...played.backgrounds ?? []].find(([text]) => text.startsWith('You wake in the Lantern inn'))?.[1]).toBe('taproom')
        expect(runtime.snapshot.step.type === 'choice' && runtime.snapshot.step.choice.streetCharacterId !== undefined).toBe(true)
        expect(runtime.snapshot.counters[required(story.project.counters.find(counter => counter.name === 'Bryn HP')).id]).toBe(30)
    })
})

function required<Value>(value: Value | null | undefined): Value {
    if (value === null || value === undefined) {
        throw new Error('Missing value')
    }
    return value
}
