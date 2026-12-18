import { describe, expect, expectTypeOf, it } from 'vitest'
import { messages as english, sectionLoaders as englishSections } from './fixture/src/i18n/generated/en/messages'
import { messages as french, sectionLoaders as frenchSections } from './fixture/src/i18n/generated/fr/messages'
import type { Messages, SharedMessages } from './fixture/src/i18n/generated/messageTypes'

// The fixture's message files (fixture/messages/) hold a description, a parameter, a plural, an ordinal, a select and
// a section; its committed modules are what `npm run messages` makes of them, typechecked with this package.
describe('the compiled fixture', () => {
    it('types each message from the English file, parameters included', () => {
        expectTypeOf(english.library.title).toEqualTypeOf<string>()
        expectTypeOf<Parameters<Messages['library']['filesAdded']>[0]>().toEqualTypeOf<{ readonly count: number; readonly shelf: string | number }>()
        expectTypeOf<Parameters<Messages['notes']['side']>[0]['side']>().toEqualTypeOf<'left' | 'right'>()
        expectTypeOf<keyof SharedMessages>().toEqualTypeOf<'formatCount' | 'library'>()
    })

    it('words plurals by exact number, then by the language\'s plural category, with the count formatted', () => {
        expect([0, 1, 2, 1200].map((count) => english.library.filesAdded({ count, shelf: 'Games' }))).toEqual([
            'No file added to Games',
            '1 file added to Games',
            '2 files added to Games',
            '1,200 files added to Games',
        ])
        expect([0, 1, 2].map((count) => french.library.filesAdded({ count, shelf: 'Jeux' }))).toEqual([
            'Aucun fichier ajouté à Jeux',
            '1 fichier ajouté à Jeux',
            '2 fichiers ajoutés à Jeux',
        ])
    })

    it('words ordinals by the language\'s ordinal rules', () => {
        expect([1, 2, 3, 4, 11].map((place) => english.library.rank({ place }))).toEqual(['1st game', '2nd game', '3rd game', '4th game', '11th game'])
        expect([1, 2].map((place) => french.library.rank({ place }))).toEqual(['1er jeu', '2e jeu'])
    })

    it('keeps codes with hyphens as property names, and formats counts the way each language writes numbers', () => {
        expect(english.library.sortNames['last-played']).toBe('Last played')
        expect(english.formatCount(1200)).toBe('1,200')
        expect(french.formatCount(1200)).toBe(new Intl.NumberFormat('fr').format(1200))
    })

    it('loads a section from its own module, choosing a select\'s case by value', async () => {
        const englishNotes = await englishSections.notes()
        const frenchNotes = await frenchSections.notes()

        expect(english).not.toHaveProperty('notes')
        expect(englishNotes.heading).toBe('Notes')
        expect(englishNotes.side({ side: 'left' })).toBe('Left page')
        expect(frenchNotes.side({ side: 'right' })).toBe('Page de droite')
    })
})
