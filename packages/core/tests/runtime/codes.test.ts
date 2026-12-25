import { describe, expect, it } from 'vitest'
import {
    checkReferences,
    exportText,
    findPathTo,
    flattenStoredNodes,
    importText,
    isRightCode,
    playerFormatVersion,
    stagesAhead,
    StoryRuntime,
    toSave,
} from '../../src/index'
import { valuesDeclaredIn } from '../../src/importer/declaredValues'
import { offeredDecision } from '../../src/importer/offeredDecisions'
import { readAskCode } from '../../src/importer/readControl'
import type { PlayableStory } from '../../src/runtime/playableStory'
import { readOnToStop, takeMove } from '../../src/runtime/storyWalk'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { storyFromText } from './storyFromText'

const VAULT = [
    '[loop]',
    '[ask code: Vault door = swordfish | sword fish]',
    '[if: Vault door is right]',
    'The door swings open.',
    '[break]',
    '[end]',
    'Nothing happens.',
    '[end]',
    'Gold everywhere.',
]

const shownText = (runtime: StoryRuntime) => {
    const step = runtime.snapshot.step

    return step.type === 'page' ? step.page.text : step.type
}

function started(story: PlayableStory): StoryRuntime {
    const runtime = new StoryRuntime(story)

    runtime.start(0)
    return runtime
}

const pageId = (story: PlayableStory, text: string) =>
    story.chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes)).find(node => node.type === 'page' && node.text === text)?.id ?? ''

describe('a code typed by the player', () => {
    const ask = { answers: ['swordfish', 'Épée'] }

    it('matches ignoring case, accents and spaces by default', () => {
        expect(['swordfish', 'Sword Fish', ' SWORDFISH ', 'epee', 'É P É E'].map(typed => isRightCode(typed, ask))).toEqual([true, true, true, true, true])
        expect(['sword-fish', 'sword', '', '   '].map(typed => isRightCode(typed, ask))).toEqual([false, false, false, false])
    })

    it('matches whatever the typography: apostrophes, quotes, dashes and joined letters', () => {
        expect(isRightCode('l’écho', { answers: ['l\'echo'] })).toBe(true)
        expect(isRightCode('Cœur', { answers: ['coeur'] })).toBe(true)
        expect(isRightCode('« Ex æquo »', { answers: ['"ex aequo"'] })).toBe(true)
        expect(isRightCode('Straße', { answers: ['strasse'] })).toBe(true)
        expect(isRightCode('cœur', { answers: ['coeur'], exact: true })).toBe(false)
    })

    it('matches exactly when told, only the spaces around it left out', () => {
        const exact = { answers: ['aGVsbG8gd29ybGQ='], exact: true as const }

        expect(['aGVsbG8gd29ybGQ=', ' aGVsbG8gd29ybGQ= ', 'agvsbg8gd29ybgq=', 'aGVs bG8gd29ybGQ='].map(typed => isRightCode(typed, exact)))
            .toEqual([true, true, false, false])
    })
})

describe('a code asked for', () => {
    it('gives its decision right or wrong, which the story tests, retrying in a loop', () => {
        const story = storyFromText(VAULT)
        const runtime = started(story)

        expect(runtime.snapshot.step.type).toBe('askCode')
        runtime.answerCode('salmon')
        expect(shownText(runtime)).toBe('Nothing happens.')
        runtime.next()
        expect(runtime.snapshot.step.type).toBe('askCode')
        runtime.answerCode('Sword Fish')
        expect(shownText(runtime)).toBe('The door swings open.')
        runtime.next()
        expect(shownText(runtime)).toBe('Gold everywhere.')
    })

    it('makes a decision of two values, right and wrong, the right one replacing the wrong', () => {
        const story = storyFromText(VAULT)
        const decision = story.project.decisions.find(candidate => candidate.name === 'Vault door')

        expect(decision?.values.map(value => value.name)).toEqual(['right', 'wrong'])
        const runtime = started(story)

        runtime.answerCode('nope')
        runtime.next()
        runtime.answerCode('swordfish')
        expect(toSave(story, runtime.exportState(), '2026-12-18T10:00:00.000Z').decisions).toEqual({ 'Vault door': ['right'] })
    })

    it('keeps in the log that a code was entered and whether it was right, never what was typed', () => {
        const runtime = started(storyFromText(VAULT))

        runtime.answerCode('salmon')
        runtime.next()
        runtime.answerCode('swordfish')
        runtime.next()
        const entries = runtime.backlog()

        expect(entries.map(entry => entry.type === 'code' ? `code ${String(entry.isRight)}` : entry.type))
            .toEqual(['code false', 'page', 'code true', 'page'])
        expect(JSON.stringify(entries.filter(entry => entry.type === 'code'))).not.toContain('salmon')
    })

    it('keeps in the log whether the code was right, whatever the story gives its decision before the next stop', () => {
        const story = storyFromText(['[ask code: Vault door = swordfish]', '[set: Vault door = wrong]', 'Done.'])
        const runtime = started(story)

        runtime.answerCode('swordfish')
        runtime.next()
        expect(runtime.backlog().map(entry => entry.type === 'code' ? `code ${String(entry.isRight)}` : entry.type)).toEqual(['code true', 'page'])
    })

    it('writes back as written, its answers and exact included, and needs Datajack 3.13', () => {
        const story = storyFromText(['[ask code: Pass = aGVsbG8= , exact]', '[ask code: Riddle = An echo | echo]', 'Done.'])
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(written).toContain('[ask code: Pass = aGVsbG8=, exact]')
        expect(written).toContain('[ask code: Riddle = An echo | echo]')
        expect(written).not.toContain('[decision')
        expect(playerFormatVersion(story.project, story.chapters)).toBe('3.13')
    })

    it('keeps the name the field shows apart from the decision, and writes it back, for a code and a number', () => {
        const story = storyFromText([
            '[ask code: Riddle as Énigme = bougie]',
            '[if: Riddle is right]',
            'Bien.',
            '[end]',
            '[ask number: Bet as Mise = 10, from 1 to 20]',
            'Done.',
        ])
        const nodes = flattenStoredNodes(required(story.chapters[0]).nodes)
        const written = exportText(story.project, story.chapters, { declareDecisions: true })

        expect(story.project.decisions.map(decision => decision.name)).toEqual(['Riddle'])
        expect(nodes.find(node => node.type === 'askCode')).toMatchObject({ shownAs: 'Énigme' })
        expect(nodes.find(node => node.type === 'askNumber')).toMatchObject({ shownAs: 'Mise' })
        expect(written).toContain('[ask code: Riddle as Énigme = bougie]')
        expect(written).toContain('[ask number: Bet as Mise = 10, from 1 to 20]')
    })

    it('reads a name holding ` as ` whole when the story knows it so, a counter or a decision', () => {
        const story = storyFromText([
            '[counter: Paid as tax = 0]',
            '[decision: Same as before = right | wrong]',
            '[ask number: Paid as tax = 5]',
            '[ask code: Same as before = yes]',
            'Done.',
        ])
        const asked = flattenStoredNodes(required(story.chapters[0]).nodes).filter(node => node.type === 'askCode' || node.type === 'askNumber')

        expect(story.project.counters.map(counter => counter.name)).toEqual(['Paid as tax'])
        expect(story.project.decisions.map(decision => decision.name)).toEqual(['Same as before'])
        expect(asked.map(node => node.shownAs)).toEqual([undefined, undefined])
    })

    it('is followed both ways when looking for a page, and when readying the pictures ahead', () => {
        const story = storyFromText(VAULT)

        const vaultId = required(flattenStoredNodes(required(story.chapters[0]).nodes).find(node => node.type === 'askCode')).id

        expect(findPathTo(story, pageId(story, 'Gold everywhere.'))?.moves).toEqual([{ type: 'code', codeId: vaultId, isRight: true }])
        expect(findPathTo(story, pageId(story, 'Nothing happens.'))?.moves).toEqual([{ type: 'code', codeId: vaultId, isRight: false }])
        const runtime = started(story)

        expect([...stagesAhead(story, runtime.exportState(), { memoryIds: [], endingIds: [] }, 2)]).toHaveLength(2)
    })

    it('replays a path found through it from its moves, and refuses a move that does not fit the stop', () => {
        const story = storyFromText(VAULT)
        const found = required(findPathTo(story, pageId(story, 'Gold everywhere.')))
        const runtime = started(story)

        found.moves.forEach(move => {
            readOnToStop(runtime, { stops: 100 })
            takeMove(runtime, move)
        })
        readOnToStop(runtime, { stops: 100 }, { pickGrid: false, stopAtNodeId: pageId(story, 'Gold everywhere.') })
        expect(shownText(runtime)).toBe('Gold everywhere.')
        expect(() => {
            takeMove(started(story), { type: 'option', optionId: 'none' })
        }).toThrow()
    })
})

describe('the import of a code', () => {
    const problemsOf = (lines: string[]) => {
        const imported = importText(lines.join('\n'), { layout: monospaceLayout, locale: 'en' })

        return [...imported.problems, ...checkReferences(imported)].map(problem => `${problem.code} ${String(problem.subject)}`)
    }

    it('reports a code with no answer, or one too long to type, or no name', () => {
        expect(problemsOf(['[ask code: Vault door]', 'Hi.'])).toEqual(['codeWithoutAnswer Vault door'])
        expect(problemsOf(['[ask code: Vault door = | ]', 'Hi.'])).toEqual(['codeWithoutAnswer Vault door'])
        expect(problemsOf([`[ask code: Pass = ${'x'.repeat(65)}]`, 'Hi.'])).toEqual([`codeTooLong ${'x'.repeat(65)}`])
        expect(problemsOf([`[ask code: Pass = ${'🗝'.repeat(64)}]`, 'Hi.'])).toEqual([])
        expect(problemsOf(['[ask code: = swordfish]', 'Hi.'])).toEqual(['invalidAskCode = swordfish'])
    })

    it('reports a code tested but never asked', () => {
        expect(problemsOf(['[if: Vault dor is right]', 'Open.', '[end]'])).toEqual(['codeNeverAsked Vault dor'])
        expect(problemsOf(['[ask code: Vault door = swordfish]', '[if: Vault door is wrong]', 'Shut.', '[end]'])).toEqual([])
    })

    it('reads the decision, the answers and exact, or nothing without a decision', () => {
        expect(readAskCode('Vault door = swordfish | sword fish , exact'))
            .toEqual({ decision: 'Vault door', answers: ['swordfish', 'sword fish'], exact: true })
        expect(readAskCode('Vault door')).toEqual({ decision: 'Vault door', answers: [], exact: false })
        expect(readAskCode(' = swordfish')).toBeNull()
    })

    it('gives the decision of a code the values right and wrong, wherever a page shows them', () => {
        expect(valuesDeclaredIn('[ask code: Vault door, exact]')).toEqual(new Map([['vault door', ['right', 'wrong']]]))
    })

    it('offers right and wrong on the line of the code, and a choice its options on theirs', () => {
        const nodes = importText(['[ask code: Vault door = swordfish]', '[choice: Path]', '> Left', '> Right = East'].join('\n'), {
            layout: monospaceLayout,
            locale: 'en',
        }).chapters.flatMap(chapter => chapter.nodes)

        expect(nodes.map(offeredDecision)).toEqual([
            { decision: 'Vault door', values: [{ value: 'right', line: 1 }, { value: 'wrong', line: 1 }] },
            { decision: 'Path', values: [{ value: 'A', line: 3 }, { value: 'East', line: 4 }] },
        ])
    })

    it('reports a declared decision a code cannot give its values to', () => {
        expect(problemsOf(['[decision: Vault door = open | shut]', '[ask code: Vault door = swordfish]', 'Hi.']))
            .toEqual(['unknownDecisionValue Vault door: right', 'unknownDecisionValue Vault door: wrong'])
    })
})
