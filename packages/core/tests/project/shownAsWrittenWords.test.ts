import { describe, expect, it } from 'vitest'
import { applyImport, countingEnvironment, createProject, exportText, importText, previewImport } from '../../src/index'
import { required } from '../../src/shared/required'
import { monospaceLayout } from '../monospaceLayout'
import { englishStoryWords } from '../englishStoryWords'

const importLines = (lines: string[], locale: string) => importText(lines.join('\n'), { layout: monospaceLayout, locale })

describe('the words players read, after `as` and in options, kept as written', () => {
    it('keeps the commas of an English value’s words, its name read as tags read it', () => {
        const imported = importLines([
            '[decision multi: Clues = Ledger as the ledger’s seals: white, green, gold | Tune, Old as the comb’s tune]',
            'Text.',
        ], 'en')

        expect(imported.decisions[0]).toMatchObject({
            name: 'Clues',
            values: ['Ledger', 'Tune Old'],
            shownAs: { Ledger: 'the ledger’s seals: white, green, gold', 'Tune Old': 'the comb’s tune' },
        })
        expect(imported.problems.map(problem => problem.code)).toEqual(['commaInValue'])
    })

    it('keeps the non-breaking spaces of French words, and their commas, the other spacing made one space', () => {
        const imported = importLines([
            '[decision: Indice = Registre as les sceaux du registre\u00a0: blanc,   vert, or | Air as l’air du peigne\u00a0!]',
            '[character: Moth as Teigne, la\u00a0grande]',
            '[shown: Indice as Indices\u00a0:]',
            'Texte.',
        ], 'fr')

        expect(required(imported.decisions[0]).shownAs).toEqual({ Registre: 'les sceaux du registre\u00a0: blanc, vert, or', Air: 'l’air du peigne\u00a0!' })
        expect(imported.characterNames).toEqual([{ sourceLine: 2, name: 'Moth', shownAs: 'Teigne, la\u00a0grande' }])
        expect(imported.shown[0]).toMatchObject({ names: ['Indice'], shownAs: { Indice: 'Indices\u00a0:' } })
        expect(imported.problems).toEqual([])
    })

    it('keeps the non-breaking spaces of an option\'s words, the other spacing made one space', () => {
        const imported = importLines([
            '[choice: Plan]',
            '> Changer Wren\u00a0:   {Wren action} = Wren [if: Plan is Wren]',
            '> Lancer le tour = Start',
        ], 'fr')
        const choice = imported.chapters.flatMap(chapter => chapter.nodes).find(node => node.type === 'choice')

        expect(choice?.options.map(option => [option.text, option.value])).toEqual([['Changer Wren\u00a0: {Wren action}', 'Wren'], ['Lancer le tour', 'Start']])
    })

    it('writes the words back as they were read, in each language', () => {
        const environment = countingEnvironment()
        const english = '[decision: Clue = Ledger as the seals: white, green, gold | Tune]'
        const french = '[decision: Clue = Ledger as les sceaux\u00a0: blanc, vert, or | Tune as l’air]'
        const importIn = (line: string, language: string, project = createProject({ name: 'Ledger', locale: 'en' }, environment)) => applyImport(
            previewImport(`${line}\nText.`, project, monospaceLayout, { language, places: { documents: [], words: englishStoryWords } }),
            project,
            [],
            { type: 'newChapters' },
            { fileName: null },
            environment,
        ).project
        const both = importIn(french, 'fr', importIn(english, 'en'))

        expect(exportText(both, [], { declareDecisions: true })).toContain(english)
        expect(exportText(both, [], { declareDecisions: true, language: 'fr' })).toContain(french)
    })
})
