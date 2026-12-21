import { beforeAll, describe, expect, it } from 'vitest'
import { StoryRuntime } from '../../src/index'
import { playThrough, type PageSeen, type Playthrough } from './candlewickAutoplay'
import { candlewick, CHECK_SEED, chooser, counterOf, readOn, setCounter } from './candlewickStory'

/** The name a fight's page is about: `Bat A` in `Bat A is beaten.`, or null for another page. */
const nameIn = (page: PageSeen, pattern: RegExp) => pattern.exec(page.text)?.[1] ?? null

const BEATEN = /^(.+) is beaten\.$/u
const CATCHES_FIRE = /^(.+) catches fire: \d+ damage, and it burns\.$/u
const FLAMES_GO_OUT = /^The oil still burns on (.+): 2 damage, and the flames go out\.$/u

describe('the Candlewick Undercroft sample, played from the lane to its ending', () => {
    let run: Playthrough

    beforeAll(() => {
        run = playThrough(CHECK_SEED)
    })

    it('goes down through all four floors, beats the Moth Mother and reaches the ending', () => {
        expect(run.floors).toEqual(['Undercroft', 'Deep', 'Halls', 'Hive'])
        expect(run.ending).toBe('The wax runs true')
        expect(run.pages.map(page => page.text)).toEqual(expect.arrayContaining([
            'Behind the Warden\'s post, narrow steps go down to a door of green glazed tile. Beyond it, hall after hall of vats and racks: the old chandlers\' workshop.',
            'The green seal sinks in after it, with another click.',
            'The seals crack one after the other, white, green, gold, and the door swings open.',
            'The furnace roars into life. Warmth rolls through the halls, and somewhere a boiler starts to hiss.',
            'The last stairs are not stone but wax, soft underfoot and warm. They lead down into a cavern that glows gold in the candlelight, every wall a honeycomb.',
            'The comb here hums, softly, the same five notes over and over: dum, dee, dee, dum, dee.',
            'Dum, dee, dee, dum…',
            'The comb hums the tune back, louder, and parts like a curtain.',
            'The Moth Mother folds her wings and sinks into the silk. Around her, the stolen wax gleams in the candlelight.',
            'You climb out into Candlewick Lane as the sky turns pale. Behind you, the cellars are quiet at last.',
        ]))
    })

    it('fights the drying racks\' moth and two bats, each card taken away at 0 HP, and wins once no foes are left', () => {
        const start = run.pages.findIndex(page => page.text.startsWith('Something rustles in the drying racks'))
        // The fight is won on the line closing it, the one before the wax pennies left behind.
        const won = run.pages.findIndex((page, index) => index > start && / \d+ wax pennies, /u.test(page.text)) - 1
        const fight = run.pages.slice(start + 1, won)
        const beaten = fight.filter(page => nameIn(page, BEATEN) !== null)

        expect(fight.some(page => page.foes.join() === 'Moth,Bat A,Bat B')).toBe(true)
        expect(beaten.map(page => nameIn(page, BEATEN)).toSorted()).toEqual(['Bat A', 'Bat B', 'Moth'])
        // Each foe beaten leaves the row, the fight going on while others stand.
        expect(beaten.map(page => page.foes.length)).toEqual([2, 1, 0])

        for (const page of beaten) {
            expect(page.foes).not.toContain(nameIn(page, BEATEN))
        }
        // The victory comes right after the last foe falls.
        expect(fight.at(-1)).toBe(beaten.at(-1))
    })

    it('lays flames on a foe Corin\'s oil sets alight, and takes them off as the fire goes out or the foe falls', () => {
        const lit = run.pages.filter(page => nameIn(page, CATCHES_FIRE) !== null)
        const goneOut = run.pages.filter(page => nameIn(page, FLAMES_GO_OUT) !== null)

        expect(lit.length).toBeGreaterThan(1)
        expect(goneOut.length).toBeGreaterThan(0)

        for (const page of lit) {
            expect(page.flames).toContain(nameIn(page, CATCHES_FIRE))
        }

        for (const page of goneOut) {
            expect(page.flames).not.toContain(nameIn(page, FLAMES_GO_OUT))
        }

        for (const page of run.pages.filter(each => nameIn(each, BEATEN) !== null || each.foes.length === 0)) {
            expect(page.flames).not.toContain(nameIn(page, BEATEN))
            expect(page.flames.every(name => page.foes.includes(name))).toBe(true)
        }
    })

    it('lights spare candles at camp as the light runs low, from the satchel the chandlery and the floors fill', () => {
        const texts = run.pages.map(page => page.text)

        expect(texts.filter(text => text.startsWith('Wren lights a spare candle from the stub of the old one.')).length).toBeGreaterThan(1)
        expect(texts).toContain('Hesper tucks spare candles into Wren\'s satchel, to be lit at camp: 2 now.')
        // The dipping vat's candle, the shrine's and the lamp hoard's.
        expect(['Hesper would make me melt the rest down.', 'Wren pinches it out, gently,', 'Wren finds a candle in the heap too']
            .map(start => texts.some(text => text.startsWith(start)))).toEqual([true, true, true])
    })
})

describe('the Candlewick Undercroft sample’s pressed doors', () => {
    it('lets Bryn press the seals and Garran hum the comb\'s tune after three wrong tries at each', () => {
        const texts = playThrough(CHECK_SEED, undefined, 3).pages.map(page => page.text)

        expect(texts.filter(text => text === 'The seals pop back out with a dull clack. That was not the right order.')).toHaveLength(3)
        expect(texts.filter(text => text === 'The comb buzzes crossly and falls quiet. That was not its tune.')).toHaveLength(3)
        expect(texts).toEqual(expect.arrayContaining([
            'Bryn presses the seals one after the other: white for the tallow, green for the bayberry, gold for the beeswax.',
            'The seals crack one after the other, white, green, gold, and the door swings open.',
            'Garran clears his throat and hums, low and gruff: dum, dee, dee, dum, dee.',
            'The comb hums the tune back, louder, and parts like a curtain.',
        ]))
    })
})

describe('the Candlewick Undercroft sample’s camp', () => {
    it('lights a spare candle, the light back to four squares and one candle fewer in the satchel', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const pages: string[] = []
        const { offered, pick } = chooser(runtime, story)

        runtime.start(CHECK_SEED)

        // Into the chandlery, out again without buying, then down to the undercroft.
        for (const value of ['Chandler', 'Leave', 'Door']) {
            readOn(runtime, pages)
            pick(value)
        }
        readOn(runtime, pages)
        runtime.walk('forward')
        setCounter(runtime, story, 'Candle', 90)
        expect(runtime.openWalkMenu()).toBe(true)
        readOn(runtime, pages)
        expect(offered()).toEqual(['Party', 'Candle', 'Look', 'On'])
        expect(runtime.snapshot.step.type === 'choice' && runtime.withValues(runtime.snapshot.step.choice.options[1]?.text ?? ''))
            .toBe('Light a spare candle (2 left)')
        pick('Candle')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('Wren lights a spare candle from the stub of the old one. The light reaches four squares again. Spare candles left: 1.')
        expect([counterOf(runtime, story, 'Candle'), counterOf(runtime, story, 'Spare candles')]).toEqual([400, 1])
        pick('Candle')
        readOn(runtime, pages)
        // With the last spare lit, the camp offers none.
        expect(offered()).toEqual(['Party', 'Look', 'On'])
    })
})
