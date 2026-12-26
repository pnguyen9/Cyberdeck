import { describe, expect, it } from 'vitest'
import { marksByLetter } from '../../src/format/dungeons'
import { StoryRuntime, type PlayableStory } from '../../src/index'
import { playOn, type Played } from './candlewickPlay'
import { candlewick, candlewickInFrench, CHECK_SEED, chooser, counterOf, readOn, required, setCounter } from './candlewickStory'

const story = candlewick()

/** The values given to decisions by name, as the preview's State panel sets them. */
function decide(runtime: StoryRuntime, played: PlayableStory, values: Readonly<Record<string, string>>) {
    for (const [name, value] of Object.entries(values)) {
        const decision = required(played.project.decisions.find(candidate => candidate.name === name))

        runtime.change({ type: 'decision', decisionId: decision.id, valueIds: [required(decision.values.find(each => each.name === value)).id] })
    }
}

type FloorName = 'Undercroft' | 'Deep' | 'Halls' | 'Hive'

/** The party on a floor, down from the lane with what the values say it did before, no wandering foe about. */
function onFloor(floor: FloorName, values: Readonly<Record<string, string>> = {}) {
    const runtime = new StoryRuntime(story)
    const pages: string[] = []
    const { pick, offered } = chooser(runtime, story)
    const read = () => {
        const start = pages.length

        readOn(runtime, pages)
        return pages.slice(start)
    }

    runtime.start(CHECK_SEED)
    read()
    decide(runtime, story, { Quest: 'Given' })
    pick('Door')
    read()

    for (const [from, letter] of [['Undercroft', 'D'], ['Deep', 'Q'], ['Halls', 'D']] as const) {
        if (runtime.snapshot.step.type === 'walk' && runtime.snapshot.step.dungeon.name === floor) {
            break
        }
        decide(runtime, story, from === 'Deep' ? { Warden: 'Beaten' } : {})
        runtime.reachMark(letter)
        read()
    }
    decide(runtime, story, values)
    setCounter(runtime, story, 'Safe steps', 500)

    return {
        runtime,
        pick,
        offered,
        read,
        /** Steps onto a mark's square, and reads what it plays. */
        reach: (letter: string) => {
            runtime.reachMark(letter)
            return read()
        },
        /** Puts the party on a mark's square, nothing playing, then makes camp there and looks around. */
        look: (letter: string) => {
            const dungeon = required(story.project.dungeons?.find(candidate => candidate.name === floor))
            const row = dungeon.rows.findIndex(squares => squares.includes(letter))

            runtime.change({ type: 'party', square: { column: required(dungeon.rows[row]).indexOf(letter) + 1, row: row + 1 } })
            runtime.openWalkMenu()
            read()
            pick('Look')
            return read()
        },
        leaveCamp: () => {
            pick('On')
            return read()
        },
    }
}

describe('looking around the Candlewick Undercroft', () => {
    it('finds something to say on every square a scene plays, once everything is done', () => {
        const done = {
            Crate: 'Opened', Moth: 'Beaten', Lamplighter: 'Freed', Vat: 'Dipped', Furnace: 'Lit', Racks: 'Cleared', Moulds: 'Found', Cellar: 'Found',
            Larder: 'Cleared', Shrine: 'Take', Nursery: 'Burn', Nest: 'Cleared', Lamps: 'Found', Pip: 'Found', Ledge: 'Found', Well: 'Heard',
        }
        const said = (['Undercroft', 'Deep', 'Halls', 'Hive'] as const).flatMap(floor => {
            const dungeon = required(story.project.dungeons?.find(candidate => candidate.name === floor))
            const letters = [...marksByLetter(dungeon).values()].filter(mark => mark.sceneId !== undefined && mark.door === undefined).map(mark => mark.letter)

            // The Moth Mother's square is left the moment she is beaten, for the lane.
            return letters.filter(letter => floor !== 'Hive' || letter !== 'Q').map(letter => ({ floor, letter, lines: onFloor(floor, done).look(letter) }))
        })

        expect(said.length).toBeGreaterThan(20)
        expect(said.filter(({ lines }) => lines.length === 0 || lines.some(line => /^(Nothing here|Only cold|A dropped|Only comb)/u.test(line)))).toEqual([])
        expect(new Set(said.map(({ lines }) => lines[0])).size).toBe(said.length)
    })

    it('offers the shrine\u2019s candle again once left, and tells of its empty niche once taken', () => {
        const run = onFloor('Halls')

        run.reach('K')
        run.pick('Leave')
        run.read()
        expect(run.reach('K')).toEqual([])
        expect(run.look('K')[0]).toMatch(/^In a niche/u)
        run.pick('Take')
        expect(run.read()[0]).toMatch(/^Wren pinches it out/u)
        run.pick('Look')
        expect(run.read()).toEqual(['The niche is dark now, a pale ring in the wax where the stub burned for a hundred years.'])
    })

    it('offers the eggs of the nursery again once left be', () => {
        const run = onFloor('Hive', { Lamplighter: 'Freed' })

        setCounter(run.runtime, story, 'Oil', 1)
        run.reach('N')
        run.pick('Leave')
        run.read()
        expect(run.reach('N')).toEqual([])
        run.look('N')
        expect(run.offered()).toEqual(['Burn', 'Leave', 'Later'])
        run.pick('Burn')
        run.read()
        expect(counterOf(run.runtime, story, 'Oil')).toBe(0)
    })

    it('lights the furnace and fills the flasks for a party come back with Corin, by a step or a look', () => {
        const alone = onFloor('Halls')

        expect(alone.reach('F').at(-1)).toBe('Cold as a grave. A splash of lamp oil would get it going, if we had any.')
        // Stepping there says nothing more; looking does.
        expect(alone.reach('F')).toEqual([])
        expect(alone.look('F').at(-1)).toBe('Cold as a grave. A splash of lamp oil would get it going, if we had any.')
        alone.leaveCamp()
        alone.reach('W')
        expect(alone.reach('W')).toEqual([])
        decide(alone.runtime, story, { Lamplighter: 'Freed' })
        expect(alone.reach('W').at(-1)).toBe('Corin fills his three flasks, humming.')
        expect(alone.look('F').at(-1)).toMatch(/^That'll be the hoist/u)
        expect(counterOf(alone.runtime, story, 'Oil')).toBe(2)
    })

    it('gives what a square holds once, however often the party looks', () => {
        const run = onFloor('Undercroft')
        const before = required(counterOf(run.runtime, story, 'Salve') ?? 0)

        run.reach('C')
        run.look('C')
        run.pick('Look')
        run.read()
        expect(counterOf(run.runtime, story, 'Salve')).toBe(before + 2)
    })

    it('takes a party that falls in a fight begun from camp back to the inn', () => {
        const run = onFloor('Undercroft')

        run.look('L')

        for (const name of ['Wren HP', 'Bryn HP', 'Garran HP']) {
            setCounter(run.runtime, story, name, 1)
        }
        setCounter(run.runtime, story, 'Might', -20)
        const played: Played = { story, buildings: [], pages: [], moves: 0 }

        run.pick('Free')
        playOn(run.runtime, played)
        const fallenAt = played.pages.findIndex(page => page.startsWith('The last of you falls.'))

        // Nothing more is asked at the camp after the fall.
        expect(played.pages[fallenAt + 1]).toMatch(/^You wake in the Lantern inn/u)
    })
})

/** A new game with what the profile kept of the last one. */
function newGameAfter(last: StoryRuntime, played: PlayableStory = story) {
    const runtime = new StoryRuntime(played)
    const pages: string[] = []

    runtime.useLasting(last.lastingValues)
    runtime.start(CHECK_SEED)
    readOn(runtime, pages)
    return { runtime, pages, ...chooser(runtime, played) }
}

describe('a new game of the Candlewick Undercroft', () => {
    it.each([['English', story, /^For a month now/u], ['French', candlewickInFrench(), /^Depuis un mois/u]] as const)(
        'starts the story over with the level, the money and the equipment of the last one, in %s',
        (_language, played, opening) => {
            const first = new StoryRuntime(played)

            first.start(CHECK_SEED)
            readOn(first, [])
            decide(first, played, {
                'Quest': 'Given', 'Lamplighter': 'Freed', 'Crate': 'Opened', 'Mother': 'Beaten', 'Gear': 'Sabre', 'Bryn wields': 'Sabre', 'Corin wields': 'Pike',
            })

            for (const [name, amount] of [
                ['Level', 3], ['Pennies', 44], ['Salve', 4], ['Bryn max', 40], ['Bryn HP', 5], ['Bryn edge', 2], ['Corin edge', 4],
            ] as const) {
                setCounter(first, played, name, amount)
            }
            const again = newGameAfter(first, played)
            const counters = (...names: string[]) => names.map(name => counterOf(again.runtime, played, name))
            const chosen = (name: string) => {
                const decision = required(played.project.decisions.find(candidate => candidate.name === name))
                const valueIds = again.runtime.snapshot.decisions[decision.id] ?? []

                return decision.values.filter(value => valueIds.includes(value.id)).map(value => value.name)
            }

            expect(again.pages[0]).toMatch(opening)
            expect(counters('Level', 'Pennies', 'Bryn max', 'Bryn HP', 'Bryn edge', 'Corin edge')).toEqual([3, 44, 40, 40, 2, 4])
            expect(['Gear', 'Bryn wields', 'Bryn wears', 'Wren wields', 'Corin wields'].flatMap(chosen))
                .toEqual(['Sabre', 'Sabre', 'Tabard', 'Knife', 'Pike'])
            expect(['Quest', 'Lamplighter', 'Crate', 'Mother'].flatMap(chosen)).toEqual([])
            expect(counterOf(again.runtime, played, 'Salve') ?? 0).toBe(0)
            expect(again.runtime.snapshot.stage.party).toHaveLength(3)
        },
    )

    it('leaves Corin the pike he had when he joins again, and gives him his pole the first time', () => {
        const joinedWith = (values: Readonly<Record<string, string>>, edge: number) => {
            const run = onFloor('Undercroft', values)

            setCounter(run.runtime, story, 'Corin edge', edge)
            run.reach('L')
            run.pick('Free')
            const played: Played = { story, buildings: [], pages: [], moves: 0 }

            playOn(run.runtime, played)
            const wields = required(story.project.decisions.find(candidate => candidate.name === 'Corin wields'))
            const held = run.runtime.lastingValues.decisions[wields.id] ?? []

            return wields.values.filter(value => held.includes(value.id)).map(value => value.name)
        }

        expect(joinedWith({ 'Corin wields': 'Pike' }, 4)).toEqual(['Pike'])
        expect(joinedWith({}, 0)).toEqual(['Pole'])
    })
})
