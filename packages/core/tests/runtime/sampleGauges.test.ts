import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { StoryRuntime, type PageLayout } from '../../src/index'
import { storyFromText } from './storyFromText'

/** Lines wide enough that every paragraph of the samples is one page, as it is on a player's screen. */
const wideLayout: PageLayout = { lineWidth: 10_000, maxLines: 2, measureText: text => Array.from(text).length }

/** A page telling of a hit, the damage in its first group, and the gauge, by its place on the stage, of the one hit. */
interface Hit {
    pattern: RegExp
    gaugeIndex: number
}

interface Sample {
    file: string
    hits: Hit[]
    /** The option a fighting player picks most of the time. */
    favourite: RegExp
}

const SAMPLES: Sample[] = [
    {
        file: 'knee-deep/knee-deep.txt',
        hits: [
            { pattern: /(?:a hit!|mountain kings:|BOOM!) (\d+) damage/, gaugeIndex: 1 },
            { pattern: /you lose (\d+) HP/, gaugeIndex: 0 },
        ],
        favourite: /^(Swing|Down into the Delve)/,
    },
    {
        file: 'minigames/battle/battle.txt',
        hits: [
            { pattern: /Rei's \w+ loses (\d+) HP/, gaugeIndex: 1 },
            { pattern: /Your \w+ loses (\d+) HP/, gaugeIndex: 0 },
        ],
        favourite: /^(Strike|One duel)/,
    },
]

/** A player picking at random, mostly the favourite option, from a seed of its own. */
function randomPlayer(seed: number, favourite: RegExp) {
    let state = seed
    const random = (count: number) => {
        state = (state * 1103515245 + 12345) % 2147483648
        return state % count
    }

    return {
        pick: (options: readonly { id: string; text: string }[]) => {
            const preferred = options.find(option => favourite.test(option.text))

            return (preferred !== undefined && random(4) > 0 ? preferred : options[random(options.length)] ?? preferred)?.id ?? ''
        },
        cell: () => random(9) + 1,
    }
}

/** What each gauge holds, in the order the stage shows them. */
const heldBy = (runtime: StoryRuntime) => runtime.gaugesShown().map(gauge => Number(gauge.numbers?.held ?? Number.NaN))

/** Plays the sample from a seed; for every page telling of a hit, the gauge's value before it, less the damage, and what the gauge shows. */
function hitsSeen(sample: Sample, seed: number) {
    const story = storyFromText(readFileSync(new URL(`../../../../docs/sample/${sample.file}`, import.meta.url), 'utf8').split('\n'), wideLayout)
    const runtime = new StoryRuntime(story)
    const player = randomPlayer(seed, sample.favourite)
    const seen: { page: string; expected: number; shown: number }[] = []
    let heldBefore = heldBy(runtime)

    runtime.start(seed)

    for (let stepIndex = 0; stepIndex < 2000; stepIndex++) {
        const step = runtime.snapshot.step
        const held = heldBy(runtime)

        if (step.type === 'page') {
            for (const { pattern, gaugeIndex } of sample.hits) {
                const damage = pattern.exec(step.page.text)?.[1]

                if (damage !== undefined && held.length === 2) {
                    seen.push({ page: step.page.text, expected: Math.max(0, (heldBefore[gaugeIndex] ?? 0) - Number(damage)), shown: held[gaugeIndex] ?? 0 })
                }
            }
        }
        heldBefore = held

        if (step.type === 'end') {
            break
        }
        playOn(runtime, step, player)
    }
    return seen
}

function playOn(runtime: StoryRuntime, step: StoryRuntime['snapshot']['step'], player: ReturnType<typeof randomPlayer>) {
    switch (step.type) {
        case 'choice':
            runtime.choose(player.pick(step.choice.options))
            break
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

describe('the gauges of the samples', () => {
    for (const sample of SAMPLES) {
        it(`in ${sample.file}, a hit shows on the gauge of the one hit on the page that tells it`, () => {
            const seen = [1, 2, 3, 4, 5].flatMap(seed => hitsSeen(sample, seed))

            expect(seen.length).toBeGreaterThan(20)
            expect(seen.filter(hit => hit.shown !== hit.expected)).toEqual([])
        })
    }
})
