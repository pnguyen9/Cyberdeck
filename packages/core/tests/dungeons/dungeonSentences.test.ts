import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    countingEnvironment,
    createProject,
    exportText,
    importText,
    isSquareSeen,
    lettersOnMap,
    playerFormatVersion,
    stateFromSave,
    storeImport,
    StoryRuntime,
    toSave,
    parseSave,
    type PlayableStory,
} from '../../src/index'
import { assetsUsedBy } from '../../src/archive/assetsUsedBy'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from '../runtime/storyFromText'

/**
 * A vault: a line at W, a pit at P dropping the party into the Undercroft, a trap at T stopping the walk, the way out
 * at X. Every step counts and may draw a foe.
 *
 *   column 1 2 3 4 5 6
 *   row 2  # S . W . #
 *   row 3  # P # # T #
 *   row 4  # . # # X #
 */
const VAULT = [
    '[counter: Steps]',
    '[counter: Danger]',
    '[dungeon: Vault]',
    '# # # # # #',
    '# S . W . #',
    '# P # # T #',
    '# . # # X #',
    '# # # # # #',
    '[end]',
    '[at W: "Wax drips from the ceiling, {Steps} steps in.", shown on the map]',
    '[at P: play Pit, once]',
    '[at T: play Trap]',
    '[at X: way out = Stairs, shown on the map]',
    '[every step: add Steps, set Danger = random 1 3, play Foe, only if Danger is 1]',
    '[step sound: footstep]',
    '[door sound: creak]',
    '[dungeon: Undercroft]',
    '# # # #',
    '# . . #',
    '# . D #',
    '# # # #',
    '[end]',
    '[at D: way out = Drain]',
    '# Down',
    '[walk: Vault from S facing east]',
    '[if: Vault is Fled]',
    'You fled.',
    '[end]',
    'After the vault.',
    '# Scene: Pit',
    '[place party: Undercroft 3,2 facing west]',
    'You fall.',
    '[stop walking: Fell]',
    'Down you go.',
    '# Scene: Trap',
    '[stop walking: Fled]',
    'A trap!',
    '# Scene: Foe',
    'A foe!',
]

function started(story: PlayableStory, seed = 0): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(seed)
    return runtime
}

/** What the runtime shows: a page's text, or where the party stands at a walk with the line said there. */
function shown(runtime: StoryRuntime): string {
    const { step, dungeons } = runtime.snapshot

    if (step.type === 'page') {
        return step.page.text
    }
    const party = step.type === 'walk' ? dungeons?.[step.dungeon.id] : undefined
    const line = step.type === 'walk' && step.line !== undefined ? ` "${step.line}"` : ''

    return party === undefined ? step.type : `${String(party.square.column)},${String(party.square.row)} ${party.facing}${line}`
}

/** The problems an import of the lines reports, `code subject`. */
function problemsOf(lines: readonly string[]): string[] {
    const result = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

    return [...result.problems, ...checkReferences(result)].map(problem => `${problem.code} ${problem.subject ?? ''}`.trim())
}

/** What a counter of the story holds now. */
function countOf(runtime: StoryRuntime, story: PlayableStory, name: string): number {
    const counterId = story.project.counters.find(counter => counter.name === name)?.id ?? ''

    return runtime.snapshot.counters[counterId] ?? 0
}

/** A seed whose two first draws are no foe: the party reaches W on two steps. */
function seedWithoutFoe(story: PlayableStory): number {
    for (let seed = 0; seed < 1000; seed++) {
        const runtime = started(story, seed)

        runtime.walk('forward')
        runtime.walk('forward')

        if (runtime.snapshot.step.type === 'walk') {
            return seed
        }
    }
    throw new Error('No seed found')
}

describe('dungeon sentences beyond the walk', () => {
    it('reads lines, marks shown on the map, every step and the sounds, and writes them back as written', () => {
        const environment = countingEnvironment()
        const imported = importText(VAULT.join('\n'), { layout: monospaceLayout, locale: 'en' })
        const stored = storeImport(imported, createProject({ name: 'Test', locale: 'en' }, environment), { fileName: null }, environment)
        const vault = stored.project.dungeons?.[0]
        const text = exportText(stored.project, [...stored.chapters, ...stored.scenes], { declareDecisions: true })

        expect(vault?.marks[0]).toMatchObject({ letter: 'W', line: { en: 'Wax drips from the ceiling, {Steps} steps in.' }, onMap: true })
        expect(vault?.everyStep?.changes.map(change => change.type)).toEqual(['count', 'count'])
        expect(Object.keys(vault?.sounds ?? {})).toEqual(['step', 'door'])
        expect(text).toContain('[at W: shown on the map, "Wax drips from the ceiling, {Steps} steps in."]')
        expect(text).toContain('[every step: add Steps 1, set Danger = random 1 3, play Foe, only if Danger is 1]')
        expect(text).toContain('[step sound: footstep]')
        expect(text).toContain('[place party: Undercroft 3,2 facing west]')
        expect(text).toContain('[stop walking: Fell]')
        expect(stored.project.decisions.find(decision => decision.name === 'Undercroft')?.values.map(value => value.name)).toEqual(['Drain', 'Fell', 'Fled'])
    })

    it('reports what does not read, a sentence with no dungeon, one said twice, and a party placed off the floor', () => {
        const dungeon = VAULT.slice(2, 9)

        expect(problemsOf(['[every step: add Steps]'])).toEqual(['dungeonSentenceWithoutDungeon every step'])
        expect(problemsOf([...dungeon, '[every step: only if Steps is 2]'])).toContain('invalidEveryStep only if Steps is 2')
        expect(problemsOf([...dungeon, '[every step: play Foe, "Boo"]'])).toContain('invalidEveryStep play Foe, "Boo"')
        expect(problemsOf([...dungeon, '[step sound: tap]', '[step sound: tick]'])).toContain('dungeonSentenceTwice step sound')
        expect(problemsOf([...dungeon, '[at W: once]'])).toContain('invalidMark W: once')
        expect(problemsOf([...dungeon, '# Scene: Pit', '[place party: Vault 1,1]'])).toContain('placePartyNotOnFloor 1,1')
        expect(problemsOf(['# Scene: Pit', '[place party: Nowhere 2,2]'])).toContain('unknownDungeon Nowhere')
        expect(problemsOf(['[place party: Vault 2,2 facing up]'])).toContain('invalidFacing up')
        expect(problemsOf(['[stop walking]'])).toContain('invalidStopWalking')
    })

    it('says a mark’s line on arrival, its values filled in, until the party moves again', () => {
        const runtime = started(storyFromText(VAULT.map(line => line.replace(', only if Danger is 1', ', only if Danger is 9'))))

        runtime.walk('forward')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('4,2 east "Wax drips from the ceiling, 2 steps in."')
        runtime.walk('turnLeft')
        expect(shown(runtime)).toBe('4,2 north')
    })

    it('narrows the view at once when every step burns the counter the dungeon sees by', () => {
        const runtime = started(storyFromText([
            '[counter: Candle = 3]',
            '[dungeon: Tunnel, seeing {Candle} squares]',
            '# # # # # # # #',
            '# S . . . . X #',
            '# # # # # # # #',
            '[end]',
            '[at X: way out = Out]',
            '[every step: add Candle -1]',
            '# Down',
            '[walk: Tunnel from S facing east]',
        ]))
        const sight = () => runtime.snapshot.step.type === 'walk' ? runtime.snapshot.step.sight : null
        // The corridor's squares seen, by column: the second row of eight squares starts at index 8.
        const seenColumns = () => {
            const step = runtime.snapshot.step
            const seen = step.type === 'walk' ? runtime.snapshot.dungeons?.[step.dungeon.id]?.seen ?? '' : ''

            return [1, 2, 3, 4, 5, 6, 7, 8].filter(column => isSquareSeen(seen, 7 + column))
        }

        expect(sight()).toBe(3)
        expect(seenColumns()).toEqual([2, 3, 4, 5])
        runtime.walk('forward')
        expect(sight()).toBe(2)
        expect(seenColumns()).toEqual([2, 3, 4, 5])
    })

    it('counts every step forward or back, never a turn or a bump, and plays the step’s scene where its draw says', () => {
        const story = storyFromText(VAULT.map(line => line.replace('random 1 3', 'random 1 1')))
        const runtime = started(story)

        runtime.walk('turnLeft')
        runtime.walk('forward')
        runtime.walk('turnRight')
        expect(countOf(runtime, story, 'Steps')).toBe(0)
        runtime.walk('forward')
        expect(countOf(runtime, story, 'Steps')).toBe(1)
        expect(shown(runtime)).toBe('A foe!')
        runtime.next()
        expect(shown(runtime)).toBe('3,2 east')
    })

    it('lets the square’s own mark play first, and draws as the seed says, a save keeping the draws', () => {
        const story = storyFromText(VAULT)
        const seed = seedWithoutFoe(story)
        const runtime = started(story, seed)

        runtime.walk('forward')
        runtime.walk('forward')
        expect(shown(runtime)).toMatch(/^4,2 east "/u)
        expect(started(story, seed).snapshot.seed).toBe(seed)
        expect(runtime.snapshot.seed).not.toBe(seed)
        const save = toSave(story, runtime.exportState(), '2026-12-20T10:00:00.000Z')
        const restored = new StoryRuntime(story)

        restored.restoreState(stateFromSave(story, required(parseSave(JSON.parse(JSON.stringify(save)))), () => 0))
        expect(restored.snapshot.seed).toBe(runtime.snapshot.seed)
        expect(restored.snapshot.counters).toEqual(runtime.snapshot.counters)
    })

    it('stops the walk from a scene: the scene ends, then the story goes on after the walk, the decision holding the value', () => {
        const runtime = started(storyFromText(VAULT.map(line => line.replace(', only if Danger is 1', ', only if Danger is 9'))))

        runtime.reachMark('T')
        expect(shown(runtime)).toBe('A trap!')
        runtime.next()
        expect(shown(runtime)).toBe('You fled.')
        runtime.next()
        expect(shown(runtime)).toBe('After the vault.')
    })

    it('places the party in another dungeon, where its next walk resumes, and a save taken in the scene goes on after the walk', () => {
        const story = storyFromText([...VAULT.map(line => line.replace(', only if Danger is 1', ', only if Danger is 9')), '# Under', '[walk: Undercroft]'])
        const runtime = started(story)

        runtime.walk('turnRight')
        runtime.walk('forward')
        expect(shown(runtime)).toBe('You fall.')
        runtime.next()
        expect(shown(runtime)).toBe('Down you go.')
        const save = toSave(story, runtime.exportState(), '2026-12-20T10:00:00.000Z')
        const restored = new StoryRuntime(story)

        restored.restoreState(stateFromSave(story, required(parseSave(JSON.parse(JSON.stringify(save)))), () => 0))
        expect(shown(restored)).toBe('Down you go.')
        restored.next()
        expect(shown(restored)).toBe('After the vault.')
        restored.next()
        expect(shown(restored)).toBe('3,2 west')
    })

    it('places the party elsewhere in the dungeon it walks, the walk resuming there once the scene ends, the mark played once', () => {
        const story = storyFromText(VAULT
            .map(line => line.replace(', only if Danger is 1', ', only if Danger is 9'))
            .map(line => line.replace('[place party: Undercroft 3,2 facing west]', '[place party: Vault 5,2 facing west]'))
            .filter(line => line !== '[stop walking: Fell]'))
        const runtime = started(story)

        runtime.reachMark('P')
        expect(shown(runtime)).toBe('You fall.')
        runtime.next()
        expect(shown(runtime)).toBe('Down you go.')
        runtime.next()
        expect(shown(runtime)).toBe('5,2 west')

        for (const command of ['forward', 'forward', 'forward', 'turnLeft', 'forward'] as const) {
            runtime.walk(command)
        }
        expect(shown(runtime)).toBe('2,3 south')
    })

    it('shows the letters of marks shown on the map once seen, needs format 3.13, and carries the dungeon’s sounds', () => {
        const story = storyFromText(VAULT)
        const runtime = started(story)
        const vault = required(story.project.dungeons?.[0])
        const party = required(runtime.snapshot.dungeons?.[vault.id])

        expect(lettersOnMap(vault, party)).toEqual(new Map([['4,2', 'W']]))
        runtime.reachMark('T')
        expect(lettersOnMap(vault, required(runtime.snapshot.dungeons?.[vault.id]))).toEqual(new Map([['4,2', 'W'], ['5,4', 'X']]))
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
        expect(assetsUsedBy({ ...story.project, sounds: story.project.sounds.map(sound => ({ ...sound, assetId: `file-${sound.name}` })) }, []))
            .toEqual(new Set(['file-footstep', 'file-creak']))
    })
})

function required<Value>(value: Value | null | undefined): Value {
    if (value === null || value === undefined) {
        throw new Error('Missing value')
    }
    return value
}
