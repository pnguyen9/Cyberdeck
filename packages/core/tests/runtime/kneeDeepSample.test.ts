import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { StoryRuntime, type PageLayout } from '../../src/index'
import { storyFromText } from './storyFromText'

/** Lines wide enough that every paragraph of the sample is one page, as it is on a player's screen. */
const wideLayout: PageLayout = { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length }

const story = storyFromText(readFileSync(new URL('../../../../docs/sample/knee-deep/knee-deep.txt', import.meta.url), 'utf8').split('\n'), wideLayout)

/** A door hint leading to an oddity, the room where the visitors are. */
const ODD_DOOR = /Soft music|A smell of soup|A cold draught and a giggle|A doorbell|Cheerful whistling|Total silence/

/** Sightseeing, which the player always picks, so that no playthrough ends for want of rescues. */
const SIGHTSEEING = /^Sightseeing/

/**
 * The options a player looking for oddities and blessings picks most of the time, the first one offered winning:
 * the doors of oddities, then every visitor's blessing.
 */
const FAVOURITES = [
    ODD_DOOR,
    /^Down into the Delve/,
    /^Leave 20 gold/,
    /^Give her 5 gold/,
    /^Ask about the sandwich/,
    /^Step into the ring/,
    /^Agree/,
    /^Read the guide/,
    /^(Leave the shop|Back to the square|Just looking|Nothing for now|No thanks)/,
    /^Swing/,
]

const ROLLS_IN_WORDS = new Map([['two', 2], ['three', 3], ['four', 4], ['five', 5], ['six', 6]])

/** A sightseeing player picking at random, mostly the first favourite offered, from a seed of its own. */
function oddityHunter(seed: number) {
    let state = seed
    const random = (count: number) => {
        state = (state * 1103515245 + 12345) % 2147483648
        return state % count
    }

    return {
        pick: (options: readonly { id: string; text: string }[]) => {
            const sightseeing = options.find(option => SIGHTSEEING.test(option.text))

            if (sightseeing !== undefined) {
                return sightseeing.id
            }
            const preferred = FAVOURITES.map(pattern => options.find(option => pattern.test(option.text))).find(option => option !== undefined)

            return (preferred !== undefined && random(5) > 0 ? preferred : options[random(options.length)] ?? preferred)?.id ?? ''
        },
        cell: () => random(9) + 1,
    }
}

/** What a playthrough showed: the oddities met in order, and every page with the counters it was shown with and whether a sound came with it. */
interface Playthrough {
    oddities: string[]
    pages: { text: string; inspired: number; hp: number; maxHp: number; sounds: boolean }[]
}

/** A change made by hand to the playthrough, the first time a choice offers an option matching `when`. */
interface ChangeOnce {
    when: RegExp
    change: (runtime: StoryRuntime) => void
}

/** Plays the sample from a seed for a number of steps, making the change given, if any, on its way. */
function play(seed: number, steps: number, changeOnce?: ChangeOnce): Playthrough {
    const runtime = new StoryRuntime(story)
    const player = oddityHunter(seed)
    const played: Playthrough = { oddities: [], pages: [] }
    let isChangeDue = changeOnce !== undefined

    runtime.start(seed)

    for (let stepIndex = 0; stepIndex < steps; stepIndex++) {
        if (isChangeDue && changeOnce !== undefined && runtime.snapshot.step.type === 'choice'
            && runtime.snapshot.step.choice.options.some(option => changeOnce.when.test(option.text))) {
            changeOnce.change(runtime)
            isChangeDue = false
        }
        const step = runtime.snapshot.step
        const sounds = runtime.takeCues().some(cue => cue.type === 'sound')

        if (step.type === 'page') {
            const [inspired, hp, maxHp] = ['{Inspired}', '{HP}', '{Max HP}'].map(value => Number(runtime.withValues(value)))

            played.pages.push({ text: step.page.text, inspired: inspired ?? 0, hp: hp ?? 0, maxHp: maxHp ?? 0, sounds })
        }

        switch (step.type) {
            case 'end':
                return played
            case 'choice': {
                const picked = player.pick(step.choice.options)

                runtime.choose(picked)

                // The door opens on the oddity, drawn as the room is entered.
                if (ODD_DOOR.test(step.choice.options.find(option => option.id === picked)?.text ?? '')) {
                    played.oddities.push(runtime.withValues('{Odd}'))
                }
                break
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
    }
    return played
}

const SEEDS = [1, 2, 3, 4, 5, 6]
const playthroughs = SEEDS.map(seed => play(seed, 4000))

/** The counter or decision of the sample with that name. */
function named<Entry extends { name: string }>(entries: readonly Entry[], name: string): Entry {
    const entry = entries.find(candidate => candidate.name === name)

    if (entry === undefined) {
        throw new Error(`Nothing named ${name}`)
    }
    return entry
}

const odd = named(story.project.decisions, 'Odd')
const seen = named(story.project.decisions, 'Seen')

/** Every oddity seen but those named, as in a game saved before 3.13, whose count of oddities seen the renaming lost. */
const seenAllBut = (...left: string[]) => (runtime: StoryRuntime) => {
    const valueIds = seen.values.filter(value => !left.includes(value.name)).map(value => value.id)

    runtime.change({ type: 'decision', decisionId: seen.id, valueIds })
}

describe('the Knee-Deep sample', () => {
    it('meets every oddity before any comes back, and never the same one twice in a row', () => {
        const oddityCount = odd.values.length

        for (const { oddities } of playthroughs) {
            expect(oddities.length).toBeGreaterThan(oddityCount * 2)

            // The first round meets every oddity; each later one every oddity but the one the last round ended on.
            for (let start = 0; start < oddities.length; start += start === 0 ? oddityCount : oddityCount - 1) {
                const round = oddities.slice(start, start + (start === 0 ? oddityCount : oddityCount - 1))

                expect(new Set(round).size, `the round from ${String(start)} of ${oddities.join(', ')}`).toBe(round.length)
            }
            expect(oddities.filter((oddity, index) => oddity === oddities[index - 1])).toEqual([])
        }
    })

    it('promises only the inspiration the hero holds, and says so when a blessing is smaller than the one held', () => {
        const pages = playthroughs.flatMap(({ pages: shown }) => shown)
        const promises = pages.flatMap(page => {
            const rolls = /two more on your next (\w+) rolls/i.exec(page.text)?.[1]

            return rolls === undefined ? [] : [{ page: page.text, promised: ROLLS_IN_WORDS.get(rolls) ?? Number(rolls), held: page.inspired }]
        })

        expect(pages.filter(page => page.text.startsWith('You were already inspired')).length).toBeGreaterThan(0)
        expect(promises.length).toBeGreaterThan(20)
        expect(promises.filter(promise => promise.promised !== promise.held)).toEqual([])
    })

    it('plays a sound with every blessing given', () => {
        const isBlessing = (text: string) => /two more on your next/i.test(text) && !text.startsWith('You were already')
        const blessings = playthroughs.flatMap(({ pages }) => pages.filter(page => isBlessing(page.text)))

        expect(blessings.length).toBeGreaterThan(20)
        expect(blessings.filter(page => !page.sounds)).toEqual([])
    })

    it('draws every oddity in turn from a game holding the oddities seen, whatever their count', () => {
        for (const left of [['Bard'], []]) {
            const { oddities } = play(2, 4000, { when: /^Down into the Delve/, change: seenAllBut(...left) })
            const firstRound = oddities.slice(left.length, left.length + odd.values.length - 1)

            expect(oddities.slice(0, left.length)).toEqual(left)
            expect(new Set(firstRound).size, oddities.join(', ')).toBe(odd.values.length - 1)
        }
    })

    it('never shows more HP than the maximum', () => {
        const over = playthroughs.flatMap(({ pages }) => pages.filter(page => page.hp > page.maxHp))

        expect(over).toEqual([])
    })

    it('brings HP above the maximum, as an old save may hold, back to the maximum on the way into the Delve', () => {
        const overflowing = (runtime: StoryRuntime) => {
            runtime.change({ type: 'counter', counterId: named(story.project.counters, 'HP').id, units: 42 })
        }
        const pages = play(1, 600, { when: /^Down into the Delve/, change: overflowing }).pages
        const gate = pages.findIndex(page => page.text.startsWith('The Delve gate') || page.text.startsWith('Down you go'))

        expect(gate).toBeGreaterThan(0)
        expect(pages[gate - 1]?.hp).toBe(42)
        expect(pages.slice(gate).filter(page => page.hp > page.maxHp)).toEqual([])
    })
})
