import { describe, expect, it } from 'vitest'
import { droppedSave, gameLanguage, libraryCard, readSaveOrProgress, resumeLanguage } from '../../src/library/libraryCards'
import { someGame } from './libraryHarness'

describe('saves and progress read from files', () => {
    it('tells a save from a game\'s progress, and from anything else', () => {
        const game = someGame('The Letter')
        const save = game.save()

        expect(readSaveOrProgress(JSON.stringify(save))).toEqual({ save })
        expect(readSaveOrProgress(JSON.stringify(game.emptyProgress()))).toEqual({ progress: game.emptyProgress() })
        expect(readSaveOrProgress('{"something": "else"}')).toBeNull()
        expect(readSaveOrProgress('not JSON')).toBeNull()
    })

    it('opens the first save of files dropped, by its name', () => {
        expect(droppedSave([{ name: 'game.zip' }, { name: 'Save.JSON' }, { name: 'other.json' }])).toEqual({ name: 'Save.JSON' })
        expect(droppedSave([{ name: 'game.zip' }])).toBeUndefined()
    })
})

describe('a game\'s language and card', () => {
    const entry = someGame('The Letter', ['en-GB', 'fr', 'de']).entry

    it('plays in the language kept for the game, else Datajack\'s own, else the story\'s first', () => {
        expect(gameLanguage(entry, 'de', 'fr')).toBe('de')
        expect(gameLanguage(entry, 'it', 'fr')).toBe('fr')
        expect(gameLanguage(entry, undefined, 'en')).toBe('en-GB')
        expect(gameLanguage(entry, undefined, 'ja')).toBe('en-GB')
        expect(gameLanguage({ languages: [] }, undefined, 'ja')).toBe('ja')
    })

    it('resumes a save in its own language, when the game still has it', () => {
        const game = someGame('The Letter', ['en-GB', 'fr', 'de'])

        expect(resumeLanguage(entry, game.save('de'), 'fr')).toBe('de')
        expect(resumeLanguage(entry, game.save('it'), 'fr')).toBe('fr')
        expect(resumeLanguage(entry, null, 'fr')).toBe('fr')
    })

    it('counts the chapters installed and listed, and names those missing that their author shows', () => {
        const chapters = [
            { id: 'one', title: 'One', included: true },
            { id: 'two', title: 'Two', included: false },
            { id: 'three', title: null, included: false },
            { id: 'four', title: 'Four', included: false, listed: false as const },
        ]
        const progress = { ...someGame('The Letter').emptyProgress(), endingIds: ['end'], illustrationIds: ['first', 'second'] }
        const card = libraryCard({ ...entry, chapters }, null, progress, 'fr')

        expect(card).toMatchObject({
            installedCount: 1, listedCount: 3, missing: ['Two', 'Four'], hasMap: false, endingsReached: 1, illustrationsSeen: 2, language: 'fr',
        })
        expect(card.languageNames.map(language => language.code)).toEqual(['en-GB', 'fr', 'de'])
    })
    it('shows the game’s name and description in the language it is played in, where its author gave them', () => {
        const inLanguages = { fr: { name: 'La Lettre', description: 'Une lettre.' }, de: { name: 'Der Brief' } }
        const translated = { ...entry, description: 'A letter.', inLanguages }

        expect(libraryCard(translated, null, null, 'fr').entry).toMatchObject({ name: 'La Lettre', description: 'Une lettre.' })
        expect(libraryCard(translated, null, null, 'de').entry).toMatchObject({ name: 'Der Brief', description: 'A letter.' })
        expect(libraryCard(translated, null, null, 'en').entry).toMatchObject({ name: 'The Letter', description: 'A letter.' })
    })
})
