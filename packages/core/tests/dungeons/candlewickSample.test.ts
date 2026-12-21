import { describe, expect, it } from 'vitest'
import { isSquareSeen, StoryRuntime, type PlayableStory, type WalkCommand } from '../../src/index'
import { candlewick, CHECK_SEED, chooser, counterOf, readOn, required, setCounter, valueNamesOf } from './candlewickStory'

/** The check's route through the first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
const UNDERCROFT_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward', 'forward', 'forward',
    'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward', 'forward',
]

/** The check's route through the second floor: along the top corridor, down the east side, into the Wax Warden's chamber. */
const DEEP_ROUTE: readonly WalkCommand[] = [
    'forward', 'forward', 'forward', 'forward', 'forward', 'turnRight',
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

/** What a playthrough met along the way. */
interface Played {
    story: PlayableStory
    /** The buildings of the street to go into, in turn. */
    buildings: string[]
    /** The pages read, their values filled in. */
    pages: string[]
    /** The background each page was read over, by the page's text. */
    backgrounds?: Map<string, string | null>
    /** The music each page was read over, by the page's text: the track's name, `once` after it for a track played once. */
    music?: Map<string, string | null>
    /** How many moves the party's members picked in fights. */
    moves: number
    /** The values to pick, in turn, by the name of the choice's decision: the cocoon's `Free` or `Leave`, Hesper's `Salve`… */
    answers?: Record<string, string[]>
    /** The words typed at the riddle door, in turn, `candle` once none is left. */
    codes?: string[]
}

/** The shops' and the camp's choices, which loop until left: their last option, leaving, is picked unless answered. */
const LEFT_BY_DEFAULT: ReadonlySet<string> = new Set(['Purchase', 'Fitting', 'Ware', 'Outfit', 'Camp'])

/**
 * Plays every stop that is not a walk as the check does: pages read on, a fight's first option picked (each member
 * strikes), the shops left, the riddle answered `candle`, the street's next building gone into, a choice the answers
 * name answered. Stops at a walk, at the end, or at the street once no building is left to go into.
 */
function playOn(runtime: StoryRuntime, played: Played) {
    const valueNames = valueNamesOf(played.story)
    const decisionNames = new Map(played.story.project.decisions.map(decision => [decision.id, decision.name]))

    for (let step = runtime.snapshot.step; step.type !== 'walk' && step.type !== 'end'; step = runtime.snapshot.step) {
        if (played.pages.length > 400) {
            throw new Error(`The story never reaches a walk or its end: ${played.pages.slice(-10).join(' / ')}`)
        }

        if (step.type === 'page') {
            const backgroundId = runtime.snapshot.stage.backgroundId

            played.pages.push(runtime.withValues(step.page.text))
            played.backgrounds?.set(step.page.text, played.story.project.backgrounds.find(background => background.id === backgroundId)?.name ?? null)
            played.music?.set(step.page.text, musicOf(runtime, played.story))
            runtime.next()
        } else if (step.type === 'askCode') {
            runtime.answerCode(played.codes?.shift() ?? 'candle')
        } else if (step.type === 'choice' && step.choice.streetCharacterId !== undefined) {
            const building = played.buildings.shift()

            if (building === undefined) {
                return
            }

            runtime.choose(required(step.choice.options.find(option => valueNames.get(option.valueId) === building)).id)
        } else if (step.type === 'choice') {
            const decisionName = decisionNames.get(step.choice.decisionId) ?? ''
            const answer = played.answers?.[decisionName]?.shift()
            const option = answer !== undefined
                ? step.choice.options.find(each => (valueNames.get(each.valueId) ?? each.text) === answer)
                : step.choice.options.at(LEFT_BY_DEFAULT.has(decisionName) ? -1 : 0)

            played.moves += answer === undefined && valueNames.get(option?.valueId ?? '') === 'Strike' ? 1 : 0
            runtime.choose(required(option).id)
        } else {
            throw new Error(`Unexpected stop ${step.type}`)
        }
    }
}

/** The music playing, by its name, `once` after it for a track played once. */
function musicOf(runtime: StoryRuntime, story: PlayableStory) {
    const { musicId, musicOnce } = runtime.snapshot.stage
    const name = story.project.music.find(track => track.id === musicId)?.name

    return name === undefined ? null : `${name}${(musicOnce ?? 0) > 0 ? ' once' : ''}`
}

/** The sight of the walk shown, how many squares the candle lights. */
const sightOf = (runtime: StoryRuntime) => runtime.snapshot.step.type === 'walk' ? runtime.snapshot.step.sight : null

describe('the Candlewick Undercroft sample', () => {
    it('plays the check’s route from the street, through both floors, the moth, the riddle and the Wax Warden, down to the dipping halls', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map(), music: new Map() }
        const sights: Array<number | null> = []

        runtime.start(CHECK_SEED)
        playOn(runtime, played)

        for (const command of [...UNDERCROFT_ROUTE, ...DEEP_ROUTE]) {
            expect(runtime.snapshot.step.type).toBe('walk')
            sights.push(sightOf(runtime))
            runtime.walk(command)
            playOn(runtime, played)
        }
        // Beaten on the stairs down, the Warden lets the party down to the third floor.
        const step = runtime.snapshot.step

        expect(step.type === 'walk' ? step.dungeon.name : step.type).toBe('Halls')
        // Each fight won leaves wax pennies and experience, and the first moth brings a level.
        expect(played.pages.filter(page => page.startsWith('Stuck in the wax')).length).toBeGreaterThan(1)
        expect(played.pages).toContain('Level 2! Max HP: Wren 21 (+3), Bryn 35 (+5), Garran 32 (+4); every blow +1 damage.')
        expect(played.pages).toEqual(expect.arrayContaining([
            'Moth is beaten.',
            'The moth drops to the floor, and its wings crumble to dust. Garran brushes the last of it off your sleeves.',
            '“Pass, then,” says the door, “and keep your light close.” Its lock turns with a heavy clunk.',
            'The Warden\'s wicks go out one by one, and it settles into a heap of old candles with a long, waxy sigh.',
            'Down and down, into air that grows warm, to a door of green glazed tile. Beyond it, hall after hall of vats and racks: the old chandlers\' workshop.',
        ]))
        // The steps behind the Warden are told of once, on the way down.
        expect(played.pages.filter(page => page.includes('steps go down'))).toEqual([])
        // The Warden and the soot sprite at its feet: a choice per member and round.
        expect(played.moves).toBeGreaterThan(9)
        // The candle burns with every step, and the party sees less and less far.
        expect([sights[0], sights.at(-1)]).toEqual([4, 2])
        // The chandlery shows its own room; the way down, the undercroft door's arch under its own name, then the stairs
        // to the deep and the tiled stairs to the halls.
        const backgroundOf = (start: string) => [...played.backgrounds ?? []].find(([text]) => text.startsWith(start))?.[1]

        expect([
            backgroundOf('There\'s a trapdoor behind the shop'),
            backgroundOf('You lift the trapdoor'),
            backgroundOf('The stairs wind down'),
            backgroundOf('Down and down'),
        ]).toEqual(['chandlery', 'trapdoor', 'stairs', 'stairs-tile'])
        // A fight won plays the victory once, over the moth's last lines; the floor's own music comes back for the walk.
        const musicOf = (start: string) => [...played.music ?? []].find(([text]) => text.startsWith(start))?.[1]

        expect([musicOf('The moth drops to the floor'), musicOf('“I am tall'), musicOf('The stairs wind down'), musicOf('Down and down')])
            .toEqual(['victory once', 'undercroft', 'deep', 'halls'])
    })

    it('shows Wren his candle after two wrong answers at the riddle door, and lets Garran answer after three', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, codes: ['wax', 'wick', 'lantern'], answers: { Offer: ['Help'] } }
        const riddle = '“I am tall when I am young, and short when I am old,” the door says. “What am I?”'
        const askedAgain = 'The carved face opens its wooden eyes again. “Tall when young, short when old,” it says. “Well?”'
        const hint = 'Wren looks at the candle in his lantern. It was tall when Hesper lit it. It is shorter now.'
        const opened = '“Pass, then,” says the door, “and keep your light close.” Its lock turns with a heavy clunk.'

        runtime.start(CHECK_SEED)
        playOn(runtime, played)

        for (const command of UNDERCROFT_ROUTE) {
            runtime.walk(command)
            playOn(runtime, played)

            if (played.pages.includes(riddle)) {
                break
            }
        }

        // Each bump into the shut door asks the riddle again, in short after the first time.
        for (let bump = 0; bump < 3; bump++) {
            runtime.walk('forward')
            playOn(runtime, played)
        }
        const asked = played.pages.flatMap((page, index) => page === riddle || page === askedAgain ? [index] : [])

        expect(asked.map(index => played.pages[index] === riddle)).toEqual([true, false, false, false])
        const hintedAfter = asked.map(index => played.pages[index + 1] === hint)

        expect(hintedAfter).toEqual([false, false, true, true])
        expect(played.pages.filter(page => page.startsWith('“No,” says the door'))).toHaveLength(3)
        expect(played.pages.slice(-3)).toEqual([
            'Want me to have a go at that one, lad?',
            'Tall when it\'s young, short when it\'s old. You\'re holding it, lad. It\'s a candle.',
            opened,
        ])
    })

    it('finds the lamplighter at the dead end, left once, then freed from a guarding moth, and goes down to the halls with four and a sabre', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        // Hesper's twelve pennies buy Bryn a sabre at the smithy, put on at the first camp.
        const played: Played = {
            story,
            buildings: ['Chandler', 'Smithy', 'Door'],
            pages: [],
            moves: 0,
            answers: { Cocoon: ['Leave', 'Free'], Fitting: ['Bryn'], Ware: ['Sabre', 'Back', 'Sabre'], Camp: ['Party'], Outfit: ['Bryn'] },
        }
        const counter = (name: string) => counterOf(runtime, story, name)
        const firstFloor: WalkCommand[] = [
            ...COCOON_DETOUR, 'turnLeft', 'turnLeft', 'forward', 'turnLeft', 'turnLeft', 'forward',
            ...BACK_FROM_COCOON, ...UNDERCROFT_ROUTE.slice(3),
        ]

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        expect(runtime.openWalkMenu()).toBe(true)
        playOn(runtime, played)

        for (const command of [...firstFloor, ...DEEP_ROUTE]) {
            expect(runtime.snapshot.step.type).toBe('walk')
            runtime.walk(command)
            playOn(runtime, played)
        }
        const step = runtime.snapshot.step

        expect(step.type === 'walk' ? step.dungeon.name : step.type).toBe('Halls')
        expect(played.pages).toEqual(expect.arrayContaining([
            'Oh. No, of course, you have— things to do. I\'ll just… stay. Here. Mind the moths.',
            'Before Bryn\'s blade touches the silk, a wax moth drops from the ceiling and spreads its wings over its catch.',
            'Corin joins the party, weak from his days in the silk: 12 of 20 HP.',
            'He carries three flasks of lamp oil; Hesper will fill them again.',
            'Down and down, into air that grows warm, to a door of green glazed tile. Beyond it, hall after hall of vats and racks: the old chandlers\' workshop.',
        ]))
        expect(played.answers).toEqual({ Cocoon: [], Fitting: [], Ware: [], Camp: [], Outfit: [] })
        expect(played.pages).toEqual(expect.arrayContaining([
            'The night-watch sabre, then. Wear it in before you trust it.',
            'Pick whose gear to change, to see their weapon and armour.',
            'Bryn\'s gear: watch sword, strike +0; watch tabard, armour 0.',
            'Bryn is fitted out: night-watch sabre.',
        ]))
        expect(played.pages.some(page => page.startsWith('Bryn swings her night-watch sabre'))).toBe(true)
        expect(played.pages.some(page => page.startsWith('Corin jabs at '))).toBe(true)
        // His maximum grown with the levels reached.
        expect(counter('Corin max')).toBe(20 + 3 * (required(counter('Level')) - 1))
    })

    it('asks each member for a move, then for its target, Back returning to the moves', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 }
        const { offered, pick } = chooser(runtime, story)

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        UNDERCROFT_ROUTE.slice(0, 7).forEach(command => runtime.walk(command))
        readOn(runtime, [])
        expect(offered()).toEqual(['Strike', 'Flare'])
        pick('Strike')
        expect(offered()).toEqual(['Moth', 'Back'])
        pick('Back')
        expect(offered()).toEqual(['Strike', 'Flare'])
        pick('Strike')
        pick('Moth')
        expect(offered()).toEqual(['Strike', 'Guard'])
        pick('Guard')
        expect(offered()).toEqual(['Strike', 'Bind'])
        pick('Bind')
        expect(offered()).toEqual(['Wren', 'Bryn', 'Garran', 'Back'])
    })

})

describe('the Candlewick Undercroft sample’s ways out, levels and guard', () => {
    it('climbs out of the deep by the hatch at the end of the east corridor, back on the lane', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map(), music: new Map() }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)

        for (const command of [...UNDERCROFT_ROUTE, ...DEEP_ROUTE.slice(0, 11), 'forward'] as WalkCommand[]) {
            expect(runtime.snapshot.step.type).toBe('walk')
            runtime.walk(command)
            playOn(runtime, played)
        }
        const climbed = 'You climb back up into Candlewick Lane. The night air is cool after the cellars.'

        expect(played.pages).toEqual(expect.arrayContaining([
            'In the corner, rusted rungs climb a narrow shaft to a hatch. Garran shoulders it open.',
            climbed,
        ]))
        expect(played.backgrounds?.get('In the corner, rusted rungs climb a narrow shaft to a hatch. Garran shoulders it open.')).toBe('trapdoor')
        expect([played.backgrounds?.get(climbed), played.music?.get(climbed)]).toEqual(['lane', 'lane'])
        expect(runtime.snapshot.step.type === 'choice' && runtime.snapshot.step.choice.streetCharacterId !== undefined).toBe(true)
    })

    it('climbs the stairs behind the deep\'s arrival back to the undercroft, its crate and map kept, and goes down again', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map(), music: new Map() }
        const walkTo = (commands: readonly WalkCommand[]) => {
            for (const command of commands) {
                expect(runtime.snapshot.step.type).toBe('walk')
                runtime.walk(command)
                playOn(runtime, played)
            }
        }
        const party = () => {
            const step = runtime.snapshot.step

            return required(step.type === 'walk' ? { name: step.dungeon.name, ...runtime.snapshot.dungeons?.[step.dungeon.id] } : undefined)
        }
        // The squares of a floor's map the party has seen, by their indices on its nine by nine map.
        const seenSquares = () => Array.from({ length: 81 }, (_square, index) => index).filter(index => isSquareSeen(party().seen ?? '', index))
        const upTheStairs: WalkCommand[] = ['turnLeft', 'turnLeft', 'forward']
        // From the top of the stairs, through the riddle door and up the east corridor to the sealed crate, then back down.
        const toTheCrateAndBack: WalkCommand[] = [
            'forward', 'forward', 'forward', 'forward', 'forward', 'forward', 'turnLeft', 'forward', 'forward', 'forward',
            'turnLeft', 'turnLeft', 'forward', 'forward', 'forward', 'turnRight', 'forward', 'forward', 'forward', 'forward', 'forward', 'forward',
        ]
        const crate = 'A crate sealed with red wax, the chandlers\' mark pressed into it. Inside, packed in straw, are jars of salve.'
        const climbedBack = 'You climb the long stairs back into the undercroft.'

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        walkTo(UNDERCROFT_ROUTE.slice(0, -1))
        const undercroftSeen = seenSquares()

        walkTo([...UNDERCROFT_ROUTE.slice(-1), ...upTheStairs.slice(0, -1)])
        const deepSeen = seenSquares()

        walkTo(upTheStairs.slice(-1))
        expect(played.pages).toContain(climbedBack)
        expect([played.backgrounds?.get(climbedBack), played.music?.get(climbedBack)]).toEqual(['stairs', 'undercroft'])
        expect(party()).toMatchObject({ name: 'Undercroft', square: { column: 8, row: 8 }, facing: 'north' })
        // Each floor's map still holds what the party saw there before.
        expect(seenSquares()).toEqual(expect.arrayContaining(undercroftSeen))
        walkTo(toTheCrateAndBack)
        expect(party()).toMatchObject({ name: 'Deep', square: { column: 3, row: 2 }, facing: 'east' })
        expect(seenSquares()).toEqual(expect.arrayContaining(deepSeen))
        walkTo([...upTheStairs, ...toTheCrateAndBack])
        expect(played.pages.filter(page => page === crate)).toHaveLength(1)
        expect(played.pages.filter(page => page.startsWith('The stairs wind down'))).toHaveLength(3)
        expect(played.pages.filter(page => page === climbedBack)).toHaveLength(2)
        expect(party()).toMatchObject({ name: 'Deep', square: { column: 3, row: 2 }, facing: 'east' })
    })

    it('fills the experience bar at level 6, the last, whatever the foes still give', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        setCounter(runtime, story, 'Level', 5)
        setCounter(runtime, story, 'Next XP', 30)
        setCounter(runtime, story, 'XP', 25)

        for (const command of UNDERCROFT_ROUTE.slice(0, 7)) {
            runtime.walk(command)
            playOn(runtime, played)
        }
        expect(played.pages).toContain(
            'Level 6! Max HP: Wren 21 (+3), Bryn 35 (+5), Garran 32 (+4); every blow +1 damage.',
        )
        expect(['Level', 'XP', 'Next XP'].map(name => counterOf(runtime, story, name))).toEqual([6, 35, 35])
    })

    it('raises Bryn’s guard before anyone moves, the foe’s blow at another meeting it at half strength', () => {
        // The seed that sends a rat at the first room.
        const seed = 4
        const firstRound = (brynMove: string[]) => {
            const story = candlewick()
            const runtime = new StoryRuntime(story)
            const pages: string[] = []
            const { pick } = chooser(runtime, story)

            runtime.start(seed)
            playOn(runtime, { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 })
            UNDERCROFT_ROUTE.slice(0, 7).forEach(command => runtime.walk(command))
            readOn(runtime, [])

            for (const move of ['Strike', 'Rat', ...brynMove, 'Strike', 'Rat']) {
                pick(move)
            }
            readOn(runtime, pages)

            return pages.slice(0, 4)
        }

        expect(firstRound(['Strike', 'Rat'])).toEqual([
            'Wren darts in at Rat with his wick knife: 5 damage.',
            'Rat sinks its teeth into Wren: 4 damage.',
            'Bryn swings her watch sword at Rat: 7 damage.',
            'Rat is beaten.',
        ])
        expect(firstRound(['Guard'])).toEqual([
            'Before anyone else can move, Bryn plants her shield in front of the others. Blows aimed at them will meet it instead, and only half as hard.',
            'Wren darts in at Rat with his wick knife: 5 damage.',
            'Rat sinks its teeth into Bryn: 2 damage.',
            'Garran brings his old war-axe down on Rat: 7 damage.',
        ])
    })

})

describe('the Candlewick Undercroft sample’s wandering foes', () => {
    it('meets no wandering rat in the three steps after a fight, even when the step\'s draw calls one', () => {
        const ratComes = 'A wax rat the size of a terrier comes squealing out of the dark, its fur matted with tallow.'
        let safeDrawsOfOne = 0
        let safeSteps = 0

        for (let seed = 0; seed < 40; seed++) {
            const story = candlewick()
            const runtime = new StoryRuntime(story)
            const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0 }

            runtime.start(seed)
            playOn(runtime, played)

            for (const command of UNDERCROFT_ROUTE) {
                if (runtime.snapshot.step.type !== 'walk') {
                    break
                }
                const isSafe = command === 'forward' && (counterOf(runtime, story, 'Safe steps') ?? 0) > 0
                const pagesBefore = played.pages.length

                runtime.walk(command)
                playOn(runtime, played)

                if (isSafe) {
                    const metThere = played.pages.slice(pagesBefore)

                    safeSteps += 1
                    safeDrawsOfOne += metThere.length === 0 && counterOf(runtime, story, 'Danger') === 1 ? 1 : 0
                    expect(metThere).not.toContain(ratComes)
                }
            }
        }
        // The draw called a rat on some of those steps: without the safe steps, a fight would have followed.
        expect(safeSteps).toBeGreaterThan(20)
        expect(safeDrawsOfOne).toBeGreaterThan(0)
    })
})

describe('the Candlewick Undercroft sample’s shops and inn', () => {
    it('sells wares at the smithy, every ware bought kept, the purse paying for them, and puts them on at camp', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const pages: string[] = []
        const { offered, pick } = chooser(runtime, story)
        const optionTexts = () => runtime.snapshot.step.type === 'choice'
            ? runtime.snapshot.step.choice.options.map(option => runtime.withValues(option.text))
            : []
        const gear = () => runtime.snapshot.decisions[required(story.project.decisions.find(decision => decision.name === 'Gear')).id]
            ?.map(valueId => story.project.decisions.flatMap(decision => decision.values).find(value => value.id === valueId)?.name)

        runtime.start(CHECK_SEED)
        playOn(runtime, { story, buildings: [], pages, moves: 0 })
        setCounter(runtime, story, 'Pennies', 50)
        pick('Smithy')
        readOn(runtime, pages)
        expect(pages.slice(-3)).toEqual([
            'Hesper\'s lot, going down the cellars? Then you\'ll want better than kitchen knives and old coats.',
            'Wax pennies, same as everyone on the lane. Bring me what those creatures hoard, and I\'ll fit you out.',
            'Wax pennies in the purse: 50. What you buy is put on at camp: pick Change gear, then who wears it.',
        ])
        // Corin's wares wait until he is freed; each member's menu tells what they wear, the way back the purse.
        expect(offered()).toEqual(['Wren', 'Bryn', 'Garran', 'Leave'])
        expect(optionTexts()).toEqual([
            'Something for Wren (now: wick knife, canvas apron)', 'Something for Bryn (now: watch sword, watch tabard)',
            'Something for Garran (now: old war-axe, old gambeson)', 'Back to the lane (purse: 50)',
        ])
        pick('Wren')
        expect(offered()).toEqual(['Snuffer', 'Taper', 'Waxed', 'Boiled', 'Back'])
        pick('Snuffer')
        readOn(runtime, pages)
        expect(pages.slice(-2)).toEqual(['The snuffer hook, then. Wear it in before you trust it.', 'Wax pennies left: 38.'])
        // Wren's wares are offered again, the purse beside the way back; the snuffer hook bought is no longer sold, the
        // taper-iron above it still is.
        expect(offered()).toEqual(['Taper', 'Waxed', 'Boiled', 'Back'])
        expect(optionTexts().at(-1)).toBe('Someone else (purse: 38)')
        pick('Boiled')
        readOn(runtime, pages)
        expect(offered()).toEqual(['Taper', 'Back'])
        pick('Taper')
        readOn(runtime, pages)
        expect(pages.slice(-1)).toEqual(['That\'s 30 pennies, and your purse holds 13. Go and see what the cellars owe you.'])
        expect(gear()).toEqual(['Snuffer', 'Boiled'])
        // A purchase refused stays at the same member's wares.
        expect(offered()).toEqual(['Taper', 'Back'])
        pick('Back')
        pick('Leave')
        expect(runtime.snapshot.step.type === 'choice' && runtime.snapshot.step.choice.streetCharacterId !== undefined).toBe(true)

        playOn(runtime, { story, buildings: ['Chandler', 'Door'], pages, moves: 0 })
        expect(runtime.openWalkMenu()).toBe(true)
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe(
            'You set the lantern down and stop to catch your breath. Party level 1; wax pennies in the purse: 25.',
        )
        pick('Party')
        readOn(runtime, pages)
        expect(offered()).toEqual(['Wren', 'Bryn', 'Garran', 'Back'])
        pick('Wren')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('Wren\'s gear: wick knife, strike +0; canvas apron, armour 0.')
        expect(offered()).toEqual(['Snuffer', 'Boiled', 'Back'])
        expect(optionTexts()).toEqual([
            'Take up the snuffer hook (strike +2; now wick knife, strike +0)', 'Put on the boiled-leather jerkin (armour 2; now canvas apron, armour 0)', 'Done',
        ])
        pick('Snuffer')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('Wren is fitted out: snuffer hook.')
        expect(offered()).toEqual(['Boiled', 'Back'])
        pick('Boiled')
        readOn(runtime, pages)
        expect(offered()).toEqual(['Back'])
        pick('Back')
        pick('Wren')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('Wren\'s gear: snuffer hook, strike +2; boiled-leather jerkin, armour 2.')
        expect(['Wren edge', 'Wren ward'].map(name => counterOf(runtime, story, name))).toEqual([2, 2])
    })

    it('sells jars of salve at the chandlery while the purse holds six pennies', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler'], pages: [], moves: 0, answers: { Purchase: ['Salve', 'Salve', 'Salve'] } }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        expect(played.pages.slice(-5)).toEqual([
            'One jar. Spread it thin: it goes further than you\'d think.',
            'Garran tucks it into his kit. Salve jars: 1. Wax pennies left: 6.',
            'One jar. Spread it thin: it goes further than you\'d think.',
            'Garran tucks it into his kit. Salve jars: 2. Wax pennies left: 0.',
            '6 pennies, love, and your purse holds 0. The cellars pay better than I do.',
        ])
        expect(counterOf(runtime, story, 'Salve')).toBe(2)
    })

    it('keeps a jar of salve at camp while everyone standing is whole, and shares it once someone is hurt', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const pages: string[] = []
        const { pick } = chooser(runtime, story)

        runtime.start(CHECK_SEED)
        playOn(runtime, { story, buildings: ['Chandler', 'Door'], pages, moves: 0 })
        setCounter(runtime, story, 'Salve', 1)
        expect(runtime.openWalkMenu()).toBe(true)
        readOn(runtime, pages)
        pick('Salve')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('No one standing needs it. Garran keeps the jar for later.')
        expect(counterOf(runtime, story, 'Salve')).toBe(1)
        setCounter(runtime, story, 'Bryn HP', 20)
        pick('Salve')
        readOn(runtime, pages)
        expect(pages.at(-1)).toBe('The salve stings, then soothes. Every standing member heals 8 HP: Wren has 18, Bryn 28, Garran 28.')
        expect(counterOf(runtime, story, 'Salve')).toBe(0)
    })

    it('plays the inn’s music once for a night at the inn, cut by the lane’s on the way out', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Inn'], pages: [], moves: 0, music: new Map() }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        expect(played.music?.get('The Lantern\'s fire is warm and its stew is hot. You sleep a few hours, and wake ready.')).toBe('inn once')
        expect(musicOf(runtime, story)).toBe('lane')
    })

    it('carries a party that falls back to the inn, healed in its taproom, and out onto the lane again', () => {
        const story = candlewick()
        const runtime = new StoryRuntime(story)
        const played: Played = { story, buildings: ['Chandler', 'Door'], pages: [], moves: 0, backgrounds: new Map(), music: new Map() }

        runtime.start(CHECK_SEED)
        playOn(runtime, played)
        UNDERCROFT_ROUTE.slice(0, 7).forEach(command => runtime.walk(command))

        while (runtime.snapshot.step.type === 'page') {
            runtime.next()
        }

        for (const name of ['Wren HP', 'Bryn HP', 'Garran HP']) {
            setCounter(runtime, story, name, 1)
        }
        // Every blow heals the moth instead of hurting it.
        setCounter(runtime, story, 'Might', -20)
        playOn(runtime, played)

        expect(played.pages).toEqual(expect.arrayContaining([
            'The last of you falls. The lantern rolls across the floor, and its flame gutters out.',
            'You wake in the Lantern inn. Hesper found you at the foot of the cellar steps, and the innkeeper carried you up one at a time.',
        ]))
        expect([...played.backgrounds ?? []].find(([text]) => text.startsWith('You wake in the Lantern inn'))?.[1]).toBe('taproom')
        // The fall plays its music once, cut by the lane's at the inn.
        expect(['The last of you falls', 'You wake in the Lantern inn'].map(start => [...played.music ?? []].find(([text]) => text.startsWith(start))?.[1]))
            .toEqual(['fallen once', 'lane'])
        expect(runtime.snapshot.step.type === 'choice' && runtime.snapshot.step.choice.streetCharacterId !== undefined).toBe(true)
        expect(runtime.snapshot.counters[required(story.project.counters.find(counter => counter.name === 'Bryn HP')).id]).toBe(30)
    })
})
