import { describe, expect, it } from 'vitest'
import { journalOf, StoryRuntime, type PlayableStory } from '../../src/index'
import { candlewick, candlewickInFrench, CHECK_SEED, chooser, counterOf, readOn, required, setCounter } from './candlewickStory'

/** A run of the sample with its pages read so far, and the ways to drive it. */
function started(story: PlayableStory = candlewick()) {
    const runtime = new StoryRuntime(story)
    const pages: string[] = []
    const { offered, pick } = chooser(runtime, story)
    const decision = (name: string) => required(story.project.decisions.find(each => each.name === name))
    const decide = (name: string, ...values: string[]) => {
        const valueIds = values.map(value => required(decision(name).values.find(each => each.name === value)).id)

        runtime.change({ type: 'decision', decisionId: decision(name).id, valueIds })
    }
    const read = () => {
        const start = pages.length

        readOn(runtime, pages)
        return pages.slice(start)
    }
    const reach = (letter: string) => {
        runtime.reachMark(letter)
        return read()
    }

    runtime.start(CHECK_SEED)
    read()
    return { story, runtime, pages, offered, pick, decide, read, reach, counter: (name: string) => counterOf(runtime, story, name) }
}

type Run = ReturnType<typeof started>

/** Down the trapdoor to the undercroft, the candle and the spares from Hesper, no wandering foe for a while. */
function intoUndercroft(run: Run = started()) {
    for (const building of ['Chandler', 'Leave', 'Door']) {
        run.pick(building)
        run.read()
    }
    setCounter(run.runtime, run.story, 'Safe steps', 50)
    return run
}

/** Down the hoist to the dipping halls, Corin in the party, then the furnace's state as the test wants it. */
function intoHalls(furnace: string[] = []) {
    const run = started()

    run.decide('Furnace', 'Lit')
    run.decide('Lamplighter', 'Freed')

    for (const building of ['Chandler', 'Leave', 'Door', 'Hoist']) {
        run.pick(building)
        run.read()
    }
    run.decide('Furnace', ...furnace)
    setCounter(run.runtime, run.story, 'Safe steps', 50)
    return run
}

const FURNACE = 'The great rendering furnace fills the end of the hall, its door hanging open, its grate cold.'
const NO_OIL = 'A flask of lamp oil would light it. I\'m out, though. Sorry. There used to be an oil cellar on this floor, if that helps.'

describe('the Candlewick Undercroft sample’s places, walked again', () => {
    it('tells of the cold furnace once while nothing changes, and lights it once Corin has oil again', () => {
        const run = intoHalls()

        setCounter(run.runtime, run.story, 'Oil', 0)
        expect(run.reach('F')).toEqual([FURNACE, NO_OIL])
        run.reach('T')
        expect(run.reach('F')).toEqual([])
        setCounter(run.runtime, run.story, 'Oil', 3)
        expect(run.reach('F')).toEqual(expect.arrayContaining([
            FURNACE,
            'The furnace roars into life. Warmth rolls through the halls, and somewhere a boiler starts to hiss.',
        ]))
    })

    it('keeps the party at the seal door after a wrong press, its intro said once, and opens it pressed in the ledger’s order', () => {
        const run = intoHalls(['Lit'])

        expect(run.reach('R')[0]).toMatch(/^A door of green tile/u)
        run.pick('Green')
        expect(run.read()).toEqual(['The seals pop back out with a dull clack. That was not the right order.'])
        // The seals are offered again at once, with no need to walk into the door.
        expect(run.offered()).toEqual(['White', 'Green', 'Gold', 'Leave'])
        run.pick('Leave')
        expect(run.read()).toEqual(['You step back from the door. The seals wait.'])
        expect(run.reach('R')).toEqual(['The three seals wait in their row: gold, white and green.'])

        for (const seal of ['White', 'Green', 'Gold']) {
            run.pick(seal)
            run.read()
        }
        expect(run.pages.at(-1)).toBe('The seals crack one after the other, white, green, gold, and the door swings open.')
    })

    it('notes the ledger’s seals in the journal once read, in each language', () => {
        const english = intoHalls(['Lit'])

        const clues = () => journalOf(english.story.project, english.runtime.snapshot, []).entries.find(entry => entry.name === 'Clues')?.items

        expect(clues()).toBeUndefined()
        english.reach('T')
        expect(clues()).toEqual(['the ledger\'s seals: white – green – gold'])

        const french = started(candlewickInFrench())

        french.decide('Clues', 'Ledger')
        expect(journalOf(french.story.project, french.runtime.snapshot, []).entries.find(entry => entry.name === 'Indices')?.items)
            .toEqual(['les sceaux du registre\u00a0: blanc – vert – doré'])
    })

    it('keeps the nursery for later while Corin has no oil, and offers to burn it once he has', () => {
        const run = intoHalls(['Lit'])

        run.reach('D')
        setCounter(run.runtime, run.story, 'Oil', 0)
        expect(run.reach('N')).toEqual([
            'Moth eggs cover the comb here, each the size of a plum, and warm.',
            'A flask of oil would burn them, and mine are all empty. Sorry. The moths carried the lane\'s oil down here somewhere.',
        ])
        expect(run.offered()).toEqual(['Leave', 'Later'])
        run.pick('Later')
        run.read()
        setCounter(run.runtime, run.story, 'Oil', 3)
        run.reach('N')
        expect(run.offered()).toEqual(['Burn', 'Leave', 'Later'])
        run.pick('Burn')
        run.read()
        expect(run.counter('Oil')).toBe(2)
        expect(run.reach('N')).toEqual([])
    })

    it('burns a fresh candle fast while it is tall and slowly as a stub, the last square lit until it nearly goes out', () => {
        const run = intoUndercroft()
        const sights: number[] = []
        let warnedAt = 0

        setCounter(run.runtime, run.story, 'Safe steps', 200)

        // Back and forth between the first two squares, each move a step.
        for (let stepIndex = 1; (run.counter('Candle') ?? 0) > 0; stepIndex++) {
            run.runtime.walk(stepIndex % 2 === 1 ? 'forward' : 'back')
            warnedAt = run.read().some(line => line.includes('down to a stub')) ? stepIndex : warnedAt
            const step = run.runtime.snapshot.step

            sights.push(step.type === 'walk' ? step.sight : -1)
        }
        // The step each whole square of sight is lost on: the fourth on the first step, the last on step 91.
        expect([3, 2, 1, 0].map(squares => sights.indexOf(squares) + 1)).toEqual([1, 19, 47, 91])
        // The stub warns as the last square starts to fade, and goes out 19 steps later.
        expect([warnedAt, sights.length]).toEqual([91, 110])
    })

    it('warns as the candle burns down to a stub, and says so when it goes out, once each', () => {
        const run = intoUndercroft()

        // A step burns 0.015 of what is left: from 1.01 down to 0.99.
        setCounter(run.runtime, run.story, 'Candle', 101)
        run.runtime.walk('forward')
        expect(run.read()).toEqual(['The candle\'s down to a stub. I\'ll light a spare at camp before it goes.'])
        run.runtime.walk('forward')
        expect(run.read()).toEqual([])
        // From 0.81 down to 0.80, where the stub goes out and the light with it.
        setCounter(run.runtime, run.story, 'Candle', 81)
        run.runtime.walk('forward')
        expect(run.read()).toEqual(['The candle gutters and goes out. In the dark, Wren feels for the satchel: a spare can be lit at camp.'])
        expect(run.counter('Candle')).toBe(0)
        run.runtime.walk('forward')
        expect(run.read()).toEqual([])
    })

    it('finds something to say about each floor when looking around at camp', () => {
        const run = intoHalls(['Lit'])

        run.runtime.walk('forward')
        expect(run.runtime.openWalkMenu()).toBe(true)
        run.read()
        run.pick('Look')
        expect(run.read()).toEqual(['A dropped wick, a cracked mould, a chandler\'s thumbprint in the glaze. Nothing to take.'])
    })

    it('nudges a party with a heavy purse back to Maud’s, by the hoist once the furnace is lit', () => {
        const run = intoHalls(['Lit'])

        setCounter(run.runtime, run.story, 'Pennies', 40)
        expect(run.reach('D').at(-1))
            .toBe('That purse is getting heavy, lad. The hoist in the halls would have us at Maud\'s in no time, and she\'d turn it into a sharper edge.')
    })
})
