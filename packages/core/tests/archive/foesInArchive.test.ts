import { describe, expect, it } from 'vitest'
import { createGameArchive, identifierWithChanges, readGameArchive, StoryRuntime, type PlayableStory } from '../../src/index'
import { required } from '../../src/shared/required'
import { storyFromText } from '../runtime/storyFromText'

/**
 * A fight of every form the foes' stats store: a character's stats with decimals, cards added by a decision's value, a
 * counter and an effect named by the card picked, a card copied into another decision, a gauge and a removal on it,
 * and a test of the foes left.
 */
const FIGHT = [
    '[stats: Rat has HP 12, Burning 0, drawn 1.5 times as large]',
    '[stats: Moth has HP 5, Burning 0.50]',
    '[decision: Kind = Rat | Moth]',
    '[decision: Marked = nobody]',
    '[foes: Rat, Moth]',
    'A rat with {HP of Rat} HP, and a moth burning {Burning of Moth}.',
    '[set: Kind = Rat]',
    '[foes: add {Kind}]',
    'Two rats and a moth.',
    '[loop]',
    '[choice: Aim on foes]',
    '> Run = Run [cancel]',
    '[if: Aim is Run]',
    '[break]',
    '[end]',
    '[set: Marked = {Aim}]',
    '[add: HP of {Aim} -4]',
    '[add: Burning of {Marked} 1]',
    '[add: HP of {Marked} -1]',
    '[flash: red on {Aim}]',
    '[gauge: HP of {Aim} / 12 on {Aim}]',
    'Hit {Aim}, the moth burning {Burning of Moth}: {HP of Rat A}, {HP of Rat B} and {HP of Moth} left.',
    '[if: HP of {Aim} <= 0]',
    '[foes: remove {Aim}]',
    '{Marked} is beaten.',
    '[end]',
    '[if: no foes are left]',
    '[break]',
    '[end]',
    '[end]',
    'Over.',
]

/**
 * Plays the fight to its end, striking the first card offered each time, and lists every stop: each page, its values
 * filled in, with the foes' cards shown beside it, and each choice with the cards it offers.
 */
function foughtThrough(story: PlayableStory): string[] {
    const runtime = new StoryRuntime(story)
    const stops: string[] = []

    runtime.start(0)

    for (let guard = 0; guard < 200; guard++) {
        const step = runtime.snapshot.step
        const foes = runtime.snapshot.stage.foes.map(foe => `${foe.characterId}${foe.letter ?? ''}`).join(',')

        if (step.type === 'end') {
            return stops
        }

        if (step.type === 'page') {
            stops.push(`${runtime.withValues(step.page.text)} [${foes}]`)
            runtime.next()
        } else if (step.type === 'choice') {
            stops.push(`choice: ${step.choice.options.map(option => option.text).join(', ')}`)
            runtime.choose(required(step.choice.options[0]).id)
        } else {
            throw new Error(`Unexpected stop ${step.type}`)
        }
    }
    throw new Error('The fight never ends')
}

async function fromArchive(story: PlayableStory): Promise<PlayableStory> {
    const archive = await readGameArchive(await createGameArchive({
        project: story.project,
        chapters: story.chapters,
        includedChapterIds: story.project.chapterOrder,
        readAsset: () => Promise.resolve(new Uint8Array()),
        release: '1.0',
        exportedAt: new Date('2026-12-20T10:00:00Z'),
    }))

    return { project: archive.manifest.project, chapters: [...archive.chapters, ...archive.scenes], assetUrls: new Map() }
}

describe('a fight of several foes in a game archive', () => {
    const story = storyFromText(FIGHT)

    it('keeps every form the foes\' stats store', async () => {
        const archived = await fromArchive(story)
        const stored = JSON.stringify(archived.chapters)

        expect(archived.project.foeStats).toEqual(story.project.foeStats)
        expect(archived.project.decisions).toEqual(story.project.decisions)

        for (const form of ['"value-card-counter:', '"type":"addFoe"', '"byValue"', '"cardsFrom"', '"cardFrom"', '"type":"copy"', '"type":"noFoes"']) {
            expect(stored).toContain(form)
        }
    })

    it('plays to its end as the story played from its text does', async () => {
        const fromText = foughtThrough(story)

        expect(fromText.at(-1)).toMatch(/^Over\. \[\]$/)
        expect(fromText.filter(stop => stop.includes(' is beaten.'))).toHaveLength(3)
        expect(foughtThrough(await fromArchive(story))).toEqual(fromText)
    })

    it('keeps a gauge on the card a decision\'s value names', async () => {
        const runtime = new StoryRuntime(await fromArchive(story))

        runtime.start(0)

        while (runtime.snapshot.step.type !== 'choice') {
            runtime.next()
        }
        runtime.choose(required(runtime.snapshot.step.choice.options[0]).id)
        const card = required(runtime.snapshot.stage.foes[0])

        expect(runtime.gaugesShown().map(gauge => [gauge.characterId, gauge.letter])).toEqual([[card.characterId, card.letter ?? null]])
    })
})

describe('an identifier made of others', () => {
    const changes = new Map([['old-rat', 'rat'], ['old-aim', 'aim'], ['old-hp', 'hp']])

    it('follows the character or the decision it is made of when their identifiers change', () => {
        expect(identifierWithChanges('card-counter:old-rat/A#hp', changes)).toBe('card-counter:rat/A#hp')
        expect(identifierWithChanges('card-counter:old-rat#burning', changes)).toBe('card-counter:rat#burning')
        expect(identifierWithChanges('value-card-counter:old-aim#hp', changes)).toBe('value-card-counter:aim#hp')
        expect(identifierWithChanges('card:old-rat/B', changes)).toBe('card:rat/B')
        expect(identifierWithChanges('old-hp', changes)).toBe('hp')
    })

    it('leaves any other text as it is', () => {
        expect(identifierWithChanges('card: a/b/c', changes)).toBe('card: a/b/c')
        expect(identifierWithChanges('card-counter:moth#hp', changes)).toBe('card-counter:moth#hp')
        expect(identifierWithChanges('Hello', changes)).toBe('Hello')
    })
})
