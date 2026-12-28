import { describe, expect, it } from 'vitest'
import { StoryRuntime, type PlayableStory, type WalkCommand } from '../../src/index'
import { playThrough, type Playthrough } from './candlewickAutoplay'
import { BACK_FROM_COCOON, COCOON_DETOUR, DEEP_ROUTE, playOn, UNDERCROFT_ROUTE, type Played } from './candlewickPlay'
import { candlewick, candlewickInFrench, CHECK_SEED, chooser, counterOf, required, setCounter } from './candlewickStory'

/** Runs the careful party wins: one that falls is carried back to the inn, where the autoplay has no way on. */
const SEEDS = [1, 2, 3, 4, 6]

const MEMBERS = ['Wren', 'Bryn', 'Garran', 'Corin']

/** A game started on the check's seed, gone through the chandlery and down the trapdoor to the first floor's walk. */
function startedGame(story = candlewick()) {
    const runtime = new StoryRuntime(story)
    const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 }

    runtime.start(CHECK_SEED)
    playOn(runtime, played)
    return { story, runtime, played }
}

/**
 * Plays a fight's stops until the next walk or the end: pages read, each member's move the one `move` picks among
 * those offered, the first foe struck, the first member mended. `onPage` reads each page before it is turned.
 */
function fightOn(runtime: StoryRuntime, story: PlayableStory, move: (offered: string[]) => string, onPage: (text: string) => void) {
    const { offered, pick } = chooser(runtime, story)

    for (let step = runtime.snapshot.step; step.type === 'page' || step.type === 'choice'; step = runtime.snapshot.step) {
        if (step.type === 'page') {
            onPage(runtime.withValues(step.page.text))
            runtime.next()
        } else {
            const options = offered()

            pick(options.includes('Strike') ? move(options) : options.find(option => option !== 'Back') ?? options[0] ?? '')
        }
    }
}

/** Walks a route up to its first fight, at the first member's move. */
function walkToFirstFight(runtime: StoryRuntime, route: readonly WalkCommand[]) {
    for (const command of route) {
        runtime.walk(command)

        while (runtime.snapshot.step.type === 'page') {
            runtime.next()
        }

        if (runtime.snapshot.step.type !== 'walk') {
            return
        }
    }
}

/** The member a page shows acting, or struggling free of silk: the name it starts with, or the one the silk holds. */
function memberActing(text: string): string | null {
    const held = /^Wrapped in the grub's silk, (\w+) /u.exec(text)?.[1]

    if (held !== undefined) {
        return held
    }
    return text.startsWith('Before anyone else can move, Bryn ') ? 'Bryn' : MEMBERS.find(member => text.startsWith(`${member} `)) ?? null
}

describe('the Candlewick Undercroft sample’s levels', () => {
    const runs: Playthrough[] = SEEDS.map(seed => playThrough(seed))

    it('reaches level 2–3 on the deep vaults, 3–5 on the halls and 4–6 in the hive, as docs/candlewick-design.md plans', () => {
        const outside = (floor: string, lowest: number, highest: number) => runs.filter(run => {
            const level = run.levels[floor]

            return level === undefined || level.first < lowest || level.last > highest
        })

        expect(runs.map(run => run.ending)).toEqual(SEEDS.map(() => 'The wax runs true'))
        expect(outside('Undercroft', 1, 3)).toEqual([])
        expect(outside('Deep', 2, 3)).toEqual([])
        expect(outside('Halls', 3, 5)).toEqual([])
        expect(outside('Hive', 4, 6)).toEqual([])
    })

    it('gains one level at a time, the Warden\'s fight included', () => {
        const twice = runs.flatMap(run => run.pages.filter((page, index) => page.text.startsWith('Level ') && run.pages[index + 1]?.text.startsWith('Level ')))

        expect(twice).toEqual([])
    })

    it('fills the experience bar at level 6, the last, whatever the foes still give', () => {
        const { story, runtime, played } = startedGame()

        setCounter(runtime, story, 'Level', 5)
        setCounter(runtime, story, 'Next XP', 75)
        setCounter(runtime, story, 'XP', 70)

        for (const command of UNDERCROFT_ROUTE.slice(0, 7)) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        expect(played.pages).toContain('Level 6! Max HP: Wren 21 (+3), Bryn 35 (+5), Garran 32 (+4); every blow +1 damage.')
        expect(['Level', 'XP', 'Next XP'].map(name => counterOf(runtime, story, name))).toEqual([6, 90, 90])
    })

    it('tells only the wax pennies a fight leaves once the party is at level 6, no experience', () => {
        const { story, runtime, played } = startedGame()

        setCounter(runtime, story, 'Level', 6)
        setCounter(runtime, story, 'Next XP', 90)
        setCounter(runtime, story, 'XP', 90)

        for (const command of UNDERCROFT_ROUTE.slice(0, 7)) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        const loot = played.pages.filter(page => / \d+ wax pennies/u.test(page))

        expect(loot).toHaveLength(1)
        expect(loot[0]).toMatch(/^Stuck in the wax left behind: \d+ wax pennies, stamped with the chandlers' mark\.$/u)
        expect(['Level', 'XP', 'Next XP'].map(name => counterOf(runtime, story, name))).toEqual([6, 90, 90])
    })
})

describe('the Candlewick Undercroft sample’s moves', () => {
    it('lay the flames of Corin\'s oil and the stars of Wren\'s flare on a foe together', () => {
        const { story, runtime, played } = startedGame()

        played.answers = { Cocoon: ['Free'] }

        for (const command of [...COCOON_DETOUR, ...BACK_FROM_COCOON]) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        walkToFirstFight(runtime, UNDERCROFT_ROUTE.slice(3))
        const nameOf = (id: string) => story.project.characters.find(character => character.id === id)?.name
        const laid = new Map<string, unknown>()

        fightOn(runtime, story, offered => ['Flare', 'Oil'].find(move => offered.includes(move)) ?? 'Strike', text => {
            const layers = Object.values(runtime.snapshot.stage.layers).map(each => (each.overlays ?? []).map(overlay => nameOf(overlay.picture.characterId)))

            laid.set(text.replace(/\d+/gu, 'N'), layers)
        })
        expect(laid.get('Moth catches fire: N damage, and it burns.')).toEqual([['dazzle', 'flames']])
        expect(laid.get('Blinded by the light, Moth stumbles, its turn lost.')).toEqual([expect.arrayContaining(['dazzle', 'flames'])])
    })

    it('are asked and listed in the order the player set the party in, Back following it, a move changed asked again alone', () => {
        const { story, runtime, played } = startedGame()
        const idOf = (name: string) => required(story.project.characters.find(character => character.name === name)).id
        const { offered, pick } = chooser(runtime, story)
        const asked = () => {
            const step = runtime.snapshot.step

            return step.type === 'choice' ? runtime.withValues(step.choice.options[0]?.text ?? '') : step.type
        }
        /** Strikes the first foe with the member asked. */
        const strike = () => {
            pick('Strike')
            pick(required(offered().find(option => option !== 'Back')))
        }

        runtime.change({ type: 'partyOrder', characterIds: ['Garran', 'Wren', 'Bryn'].map(idOf) })

        walkToFirstFight(runtime, UNDERCROFT_ROUTE)
        expect(played.moves).toBe(0)
        expect(asked()).toBe('Garran strikes')
        strike()
        expect(asked()).toBe('Wren strikes')
        pick('Back')
        expect(asked()).toBe('Garran strikes')
        strike()
        strike()
        expect(asked()).toBe('Bryn strikes')
        strike()
        expect(offered()).toEqual(['Fight', 'Garran', 'Wren', 'Bryn', 'Back'])
        pick('Garran')
        expect(asked()).toBe('Garran strikes')
        strike()
        expect(offered()).toEqual(['Fight', 'Garran', 'Wren', 'Bryn', 'Back'])
        pick('Back')
        expect(asked()).toBe('Bryn strikes')
    })

    it.each([
        ['English', candlewick, 'Change '],
        ['French', candlewickInFrench, 'Changer '],
    ])('are listed in the order set with Corin in the party too, in %s', (_language, storyOf, change) => {
        const story = storyOf()
        const { runtime, played } = startedGame(story)

        played.answers = { Cocoon: ['Free'] }

        for (const command of [...COCOON_DETOUR, ...BACK_FROM_COCOON]) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        const { offered, pick } = chooser(runtime, story)
        const order = ['Corin', 'Garran', 'Bryn', 'Wren']

        runtime.change({
            type: 'partyOrder',
            characterIds: order.map(name => required(story.project.characters.find(character => character.name === name)).id),
        })
        walkToFirstFight(runtime, UNDERCROFT_ROUTE.slice(3))

        for (const member of order) {
            expect(offered(), member).toContain('Strike')
            pick('Strike')
            pick(required(offered().find(option => option !== 'Back')))
        }
        expect(offered()).toEqual(['Fight', ...order, 'Back'])
        const step = runtime.snapshot.step
        const lines = step.type === 'choice' ? step.choice.options.slice(1, -1).map(option => runtime.withValues(option.text)) : []

        expect(lines.map(line => line.startsWith(change) ? line.slice(change.length).split(/[\s:]/u)[0] : line)).toEqual(order)
    })
})

describe('the Candlewick Undercroft sample’s bosses', () => {
    it('stand up to Wren\'s flare, which still dazzles the soot sprite at the Warden\'s feet', () => {
        const { story, runtime, played } = startedGame()
        const pages: string[] = []

        for (const command of [...UNDERCROFT_ROUTE, ...DEEP_ROUTE.slice(0, -1)]) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        setCounter(runtime, story, 'Candle', 400)
        runtime.walk(required(DEEP_ROUTE.at(-1)))
        fightOn(runtime, story, offered => offered.includes('Flare') ? 'Flare' : 'Strike', text => pages.push(text))

        expect(pages.filter(page => page.startsWith('Wren lifts the lantern high')).length).toBeGreaterThan(1)
        expect(pages.every(page => !page.startsWith('Wren lifts the lantern high') || page.includes('The Warden\'s three wicks only burn brighter'))).toBe(true)
        expect(pages.filter(page => page.startsWith('Blinded by the light, Warden'))).toEqual([])
        expect(pages.some(page => page.startsWith('Warden brings an arm of candles down'))).toBe(true)
        expect(pages.some(page => page.startsWith('Blinded by the light, Sprite'))).toBe(true)
    })

    it('end the walk on a victory of their own: the hive falls quiet after the Moth Mother, with no wax pennies counted', () => {
        for (const run of SEEDS.slice(0, 2).map(seed => playThrough(seed))) {
            const texts = run.pages.map(page => page.text)
            const chamber = texts.findIndex(text => text.startsWith('The chamber is hung with grey silk'))
            const quiet = texts.findIndex(text => text.startsWith('All through the hive, the humming stops.'))

            expect(quiet).toBeGreaterThan(chamber)
            expect(texts.slice(chamber).filter(text => / \d+ wax pennies/u.test(text))).toEqual([])
            expect(texts.slice(quiet + 1, quiet + 4)).toEqual([
                'Is that… did we just…',
                'We did. Breathe, lass. You\'ve earned it.',
                'Hesper\'s going to cry. And then she\'s going to make us carry every block of it home.',
            ])
        }
    })
})

describe('the Candlewick Undercroft sample’s binding', () => {
    const pages = SEEDS.flatMap(seed => playThrough(seed).pages.map(page => page.text))
    const SILK = /^Grub(?: [AB])? spits a rope of silk round (\w+), (but Garran already has his field kit|who will spend the next|so fast that the move)/u

    it('says whose move the grub\'s silk takes, the one picked this round or the next, and frees no one with a hint Garran cannot keep', () => {
        const bindings = pages.flatMap((text, index) => {
            const found = SILK.exec(text)

            return found === null ? [] : [{ index, member: found[1] ?? '', way: found[2] ?? '' }]
        })
        // The member's own next line in the same fight, the silk cleared once it is won.
        const nextOwnLine = (index: number, member: string) => {
            const rest = pages.slice(index + 1)
            const fightEnd = rest.findIndex(text => / \d+ wax pennies|^All through the hive/u.test(text))

            return rest.slice(0, fightEnd < 0 ? undefined : fightEnd).find(text => memberActing(text) === member) ?? ''
        }

        expect(bindings.filter(binding => binding.way.startsWith('so fast')).length).toBeGreaterThan(0)
        expect(bindings.filter(binding => binding.way.startsWith('who will')).length).toBeGreaterThan(0)
        expect(pages.filter(text => text.includes('unless Garran cuts it'))).toEqual([])
        expect(bindings.filter(binding => binding.member === 'Garran' && binding.way.startsWith('but Garran'))).toEqual([])

        for (const binding of bindings.filter(each => !each.way.startsWith('but Garran'))) {
            const own = nextOwnLine(binding.index, binding.member)

            expect(own).toMatch(/^(Wrapped in the grub's silk|$)/u)
        }
    })

    it('reports the HP Garran\'s field kit gives back, no more than the wound it binds', () => {
        const { story, runtime } = startedGame()
        const healed: Array<[number, number]> = []
        let wrenBefore = 0

        setCounter(runtime, story, 'Wren HP', 16)

        for (const command of UNDERCROFT_ROUTE.slice(0, 6)) {
            runtime.walk(command)
        }
        runtime.walk(required(UNDERCROFT_ROUTE[6]))
        fightOn(runtime, story, offered => offered.includes('Bind') ? 'Bind' : 'Strike', text => {
            const told = /^Garran opens his old field kit and binds up Wren, quick and tight: (\d+) HP back/u.exec(text)?.[1]
            const wren = required(counterOf(runtime, story, 'Wren HP'))

            if (told !== undefined) {
                healed.push([Number(told), wren - wrenBefore])
            }
            wrenBefore = wren
        })

        expect(healed.length).toBeGreaterThan(0)

        for (const [told, gained] of healed) {
            expect(told).toBe(gained)
            expect(told).toBeLessThan(8)
        }
    })
})
