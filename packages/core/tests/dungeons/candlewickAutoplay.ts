import { StoryRuntime, type PlayableStory, type WalkCommand } from '../../src/index'
import { candlewick, required, valueNamesOf } from './candlewickStory'

/** A page read on the way, its values filled in, with the foes' cards shown beside it and the cards with flames laid on them. */
export interface PageSeen {
    text: string
    /** The foes' cards, by the names the text gives them: `Moth`, `Bat A`, `Will-o'-wick`. */
    foes: string[]
    /** The foes' cards with the `flames` overlay on them. */
    flames: string[]
}

/** What a whole run through the sample met, from the lane to its ending. */
export interface Playthrough {
    pages: PageSeen[]
    /** The text of every option offered at the choices met, its values filled in. */
    options: string[]
    /** The floors walked, in the order the party first stood on each. */
    floors: string[]
    /** The party's level on each floor walked: as it first stood there, and as it last walked there. */
    levels: Record<string, { first: number, last: number }>
    /** The name of the ending reached, null when the run stopped short of one. */
    ending: string | null
}

/** The map letters each floor's walk heads for, in turn, the floor's way down last. */
const LETTERS_TO_VISIT: Readonly<Record<string, readonly string[]>> = {
    Undercroft: ['L', 'C', 'M', 'D'],
    Deep: ['Q'],
    Halls: ['V', 'T', 'W', 'F', 'M', 'P', 'R', 'B', 'K', 'D'],
    Hive: ['N', 'L', 'W', 'G', 'C', 'B', 'R', 'Q'],
}

/** Squares that end a walk, and the deep's rotten floor, crossed only when they are the letter headed for. */
const AVOIDED_LETTERS: Readonly<Record<string, readonly string[]>> = {
    Undercroft: ['U', 'D'],
    Deep: ['U', 'H', 'P'],
    Halls: ['U', 'X', 'D'],
    Hive: ['U'],
}

/**
 * The answers to the choices that are not fights, shops, camp or doors: free Corin, take the shrine's candle, burn the
 * eggs, cross carefully, let a member work a door out when one offers.
 */
const ANSWERS: Readonly<Record<string, string>> = { Cocoon: 'Free', Shrine: 'Take', Nursery: 'Burn', Bridge: 'Careful', Descent: 'Steps', Offer: 'Help' }

/** A door opened one press at a time: the counters of the presses made right and of the wrong tries, and the presses in order. */
interface PressedDoor {
    pressed: string
    tries: string
    order: readonly string[]
}

/** The doors opened one press at a time, by their choice's decision: the seals in the ledger's order, the comb's tune note by note. */
const PRESSED_DOORS: Readonly<Record<string, PressedDoor>> = {
    Seal: { pressed: 'Seals pressed', tries: 'Seal tries', order: ['White', 'Green', 'Gold'] },
    Note: { pressed: 'Hum notes', tries: 'Hum tries', order: ['Dum', 'Dee', 'Dee', 'Dum', 'Dee'] },
}

const MEMBERS = ['Wren', 'Bryn', 'Garran', 'Corin']
const FACINGS = ['north', 'east', 'south', 'west'] as const
const STEPS: Readonly<Record<(typeof FACINGS)[number], readonly [number, number]>> = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }

/** The most stops a run takes before it is taken as stuck. */
const MOST_STOPS = 60_000

/**
 * Plays the sample from the lane to the Moth Mother, as a careful party would: the chandlery, then straight down,
 * heading for each floor's places in turn by the shortest way; a member strikes the first foe offered (beside the Moth
 * Mother, her grubs first), Corin throws his oil at two foes or more, Garran binds the wounds of the most hurt when
 * someone is low, and camp lights a spare candle when the light runs low and shares salve when the party is badly hurt.
 * At each door opened by presses, it first presses wrong as many times as `fumbles` says, then lets a member work it
 * out when one offers.
 */
export function playThrough(seed: number, story: PlayableStory = candlewick(), fumbles = 0): Playthrough {
    const runtime = new StoryRuntime(story)
    const run = new Run(story, runtime, fumbles)

    runtime.start(seed)

    for (let stop = 0; stop < MOST_STOPS; stop++) {
        const step = runtime.snapshot.step

        if (step.type === 'end') {
            return { ...run.seen, ending: story.project.endings.find(ending => ending.id === step.endingId)?.name ?? null }
        }
        run.playStop()
    }
    return { ...run.seen, ending: null }
}

/** One run's state and the moves it makes at each stop. */
class Run {
    readonly seen: Omit<Playthrough, 'ending'> = { pages: [], options: [], floors: [], levels: {} }
    private readonly valueNames: Map<string, string>
    private buildings = ['Chandler', 'Door']
    private lettersLeft: string[] = []
    private floor = ''

    constructor(private readonly story: PlayableStory, private readonly runtime: StoryRuntime, private readonly fumbles: number) {
        this.valueNames = valueNamesOf(story)
    }

    playStop() {
        const step = this.runtime.snapshot.step

        if (step.type === 'page') {
            this.seen.pages.push({ text: this.runtime.withValues(step.page.text), ...this.cards() })
            this.runtime.next()
        } else if (step.type === 'askCode') {
            this.runtime.answerCode('candle')
        } else if (step.type === 'choice' && step.choice.streetCharacterId !== undefined) {
            this.noteOptions()
            this.pick(required(this.buildings.shift()))
        } else if (step.type === 'choice') {
            this.noteOptions()
            this.pick(this.answer(this.story.project.decisions.find(decision => decision.id === step.choice.decisionId)?.name ?? ''))
        } else if (step.type === 'walk') {
            this.walk()
        } else {
            throw new Error(`Unexpected stop ${step.type}`)
        }
    }

    /** The foes' cards shown, and those the flames are laid on, by their names. */
    private cards() {
        const { foes, layers } = this.runtime.snapshot.stage
        const nameOf = (characterId: string) => this.story.project.characters.find(character => character.id === characterId)?.name ?? characterId
        const aims = this.story.project.decisions.find(decision => decision.name === 'Aim')?.values ?? []
        const shownName = (name: string) => aims.find(value => value.name === name)?.shownAs?.[this.story.project.locale] ?? name
        const named = foes.map(foe => ({
            name: shownName(foe.letter === undefined ? nameOf(foe.characterId) : `${nameOf(foe.characterId)} ${foe.letter}`),
            overlays: layers[foe.letter === undefined ? foe.characterId : `${foe.characterId}/${foe.letter}`]?.overlays ?? [],
        }))

        return {
            foes: named.map(card => card.name),
            flames: named.filter(card => card.overlays.some(overlay => nameOf(overlay.picture.characterId) === 'flames')).map(card => card.name),
        }
    }

    private noteOptions() {
        const step = this.runtime.snapshot.step

        if (step.type === 'choice') {
            this.seen.options.push(...step.choice.options.map(option => this.runtime.withValues(option.text)))
        }
    }

    private offered() {
        const step = this.runtime.snapshot.step

        return step.type === 'choice' ? step.choice.options.map(option => this.valueNames.get(option.valueId) ?? option.text) : []
    }

    /** Picks the option of that name, or the first one when none has it. */
    private pick(name: string) {
        const step = this.runtime.snapshot.step
        const options = step.type === 'choice' ? step.choice.options : []
        const option = options.find(each => (this.valueNames.get(each.valueId) ?? each.text) === name) ?? options[0]

        this.runtime.choose(required(option).id)
    }

    private answer(decision: string) {
        const offered = this.offered()

        if (decision === 'Camp') {
            return this.atCamp(offered)
        }

        if (decision === 'Action') {
            return this.inFight(offered)
        }

        if (decision === 'Aim') {
            return this.aim(offered)
        }

        if (['Purchase', 'Fitting', 'Ware', 'Outfit'].includes(decision)) {
            return required(offered.at(-1))
        }
        const door = PRESSED_DOORS[decision]

        if (door !== undefined) {
            const right = required(door.order[this.count(door.pressed)])

            return this.count(door.tries) < this.fumbles ? required(door.order.find(press => press !== right)) : right
        }
        return ANSWERS[decision] ?? required(offered[0])
    }

    private atCamp(offered: string[]) {
        if (offered.includes('Candle') && this.count('Candle') < 1.2) {
            return 'Candle'
        }
        return offered.includes('Salve') && this.missingHealth(MEMBERS) > 30 ? 'Salve' : 'On'
    }

    private inFight(offered: string[]) {
        const standing = MEMBERS.filter(member => this.count(`${member} HP`) > 0)
        const health = (member: string) => this.count(`${member} HP`) / Math.max(1, this.count(`${member} max`))

        if (offered.includes('Bind') && standing.some(member => health(member) < 0.4)) {
            return 'Bind'
        }

        if (offered.includes('Oil') && this.count('Slots') >= 2) {
            return 'Oil'
        }

        if (offered.includes('Wren')) {
            return required(standing.toSorted((one, other) => health(one) - health(other))[0])
        }
        return required(offered[0])
    }

    /** Strikes the first foe of the row, but beside the Moth Mother clears her grubs first, from the end of the row. */
    private aim(offered: string[]) {
        const foes = offered.filter(name => name !== 'Back')
        const mother = this.story.project.characters.find(character => character.name === 'Mother')?.id
        const facesMother = this.runtime.snapshot.stage.foes.some(foe => foe.characterId === mother)

        return required(facesMother ? foes.at(-1) : foes[0])
    }

    private walk() {
        const step = this.runtime.snapshot.step

        if (step.type !== 'walk') {
            return
        }
        const { dungeon } = step

        if (!this.seen.floors.includes(dungeon.name)) {
            this.seen.floors.push(dungeon.name)
        }
        const level = this.count('Level')

        this.seen.levels[dungeon.name] = { first: this.seen.levels[dungeon.name]?.first ?? level, last: level }

        if (this.floor !== dungeon.name) {
            this.floor = dungeon.name
            this.lettersLeft = [...LETTERS_TO_VISIT[dungeon.name] ?? []]
        }

        if (this.needsCamp() && this.runtime.openWalkMenu()) {
            return
        }
        const place = required(this.runtime.snapshot.dungeons?.[dungeon.id])
        const letterAt = (column: number, row: number) => dungeon.rows[row]?.[column] ?? '#'
        const here: [number, number] = [place.square.column - 1, place.square.row - 1]

        while (this.lettersLeft.length > 0 && letterAt(...here) === this.lettersLeft[0]) {
            this.lettersLeft.shift()
        }
        const goal = this.lettersLeft[0] ?? 'D'
        const next = firstSquareTowards(here, goal, AVOIDED_LETTERS[dungeon.name] ?? [], letterAt)

        if (next === null) {
            this.lettersLeft.shift()
            return
        }
        this.runtime.walk(commandTowards(here, next, place.facing))
    }

    private needsCamp() {
        return (this.count('Candle') < 1.2 && this.count('Spare candles') > 0)
            || (this.missingHealth(['Wren', 'Bryn', 'Garran']) > 40 && this.count('Salve') > 0)
    }

    private missingHealth(members: string[]) {
        return members.reduce((sum, member) => sum + this.count(`${member} max`) - this.count(`${member} HP`), 0)
    }

    /** A counter's value, its decimals counted. */
    private count(name: string) {
        const counter = required(this.story.project.counters.find(each => each.name === name))

        return (this.runtime.snapshot.counters[counter.id] ?? counter.initial) / 10 ** (counter.decimals ?? 0)
    }
}

/** The square next to `here` on the shortest way to the nearest square of the goal's letter, or null when none is reachable. */
function firstSquareTowards(
    here: [number, number],
    goal: string,
    avoided: readonly string[],
    letterAt: (column: number, row: number) => string,
): [number, number] | null {
    const key = ([column, row]: readonly [number, number]) => `${String(column)},${String(row)}`
    const cameFrom = new Map<string, [number, number] | null>([[key(here), null]])
    const queue: Array<[number, number]> = [here]

    for (let square = queue.shift(); square !== undefined; square = queue.shift()) {
        if (letterAt(...square) === goal && key(square) !== key(here)) {
            return stepBackTo(square, here, cameFrom, key)
        }

        for (const [columnStep, rowStep] of Object.values(STEPS)) {
            const next: [number, number] = [square[0] + columnStep, square[1] + rowStep]
            const letter = letterAt(...next)

            if (letter !== '#' && (!avoided.includes(letter) || letter === goal) && !cameFrom.has(key(next))) {
                cameFrom.set(key(next), square)
                queue.push(next)
            }
        }
    }
    return null
}

/** Walks a found way back from its end to the square right after its start. */
function stepBackTo(
    end: [number, number],
    start: [number, number],
    cameFrom: Map<string, [number, number] | null>,
    key: (square: readonly [number, number]) => string,
): [number, number] {
    let square = end
    let previous = cameFrom.get(key(square))

    while (previous !== undefined && previous !== null && key(previous) !== key(start)) {
        square = previous
        previous = cameFrom.get(key(square))
    }
    return square
}

/** The command that steps from `here` onto the square beside it, or turns towards it first. */
function commandTowards(here: [number, number], next: [number, number], facing: (typeof FACINGS)[number]): WalkCommand {
    const wanted = FACINGS.find(each => here[0] + STEPS[each][0] === next[0] && here[1] + STEPS[each][1] === next[1])
    const turns = (FACINGS.indexOf(required(wanted)) - FACINGS.indexOf(facing) + 4) % 4

    if (turns === 0) {
        return 'forward'
    }
    return turns === 3 ? 'turnLeft' : 'turnRight'
}
