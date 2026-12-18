import { ArchiveError, readGameArchive } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { describeError } from '../../src/i18n/errorSentences'
import { LibraryNotStoredError } from '../../src/model/gameLibrary'
import { ProfileFilesError, ProfilesNotKeptError } from '../../src/model/profileStore'

describe('errors shown to players', () => {
    it('say why an archive is refused in English as core words it, and in French', async () => {
        const error = await readGameArchive(new TextEncoder().encode('just some text')).catch((caught: unknown) => caught)

        expect(describeError(error, 'en')).toBe('This file isn’t a ZIP archive')
        expect(describeError(error, 'fr')).toBe('Ce fichier n’est pas une archive ZIP')
    })

    it('give a refused document in French, followed by its technical detail', () => {
        const error = new ArchiveError({ code: 'invalidDocument', path: 'game.json', detail: 'game.project.id: expected a plain identifier' })

        expect(describeError(error, 'en')).toBe('game.json is invalid: game.project.id: expected a plain identifier')
        expect(describeError(error, 'fr')).toBe('game.json n’est pas valide (game.project.id: expected a plain identifier)')
    })

    it('word every refusal in French, with a non-breaking space before a colon', () => {
        const french = [
            describeError(new ArchiveError({ code: 'newerPlayer' }), 'fr'),
            describeError(new ArchiveError({ code: 'alteredFile', path: 'assets/cover.png' }), 'fr'),
            describeError(new ArchiveError({ code: 'notAGame', path: 'game.json' }), 'fr'),
        ]

        expect(french).toEqual([
            'Ce jeu a été conçu pour une version plus récente de Datajack : téléchargez la dernière version',
            'assets/cover.png ne correspond pas au fichier exporté avec le jeu : l’archive a été modifiée ou endommagée',
            'Ce n’est pas un jeu Datajack. Choisissez le fichier .zip d’un jeu, tel que Cyberdeck l’exporte ou que son auteur l’a partagé.',
        ])
        expect(french.every(message => !/ [:;?!]/.test(message))).toBe(true)
    })

    it('say the profiles could not be kept in the player\'s language', () => {
        expect(describeError(new ProfilesNotKeptError(), 'en')).toBe('The profiles couldn’t be written: the storage may be full or blocked.')
        expect(describeError(new ProfilesNotKeptError(), 'fr'))
            .toBe('Les profils n’ont pas pu être enregistrés\u00a0: le stockage est peut-être plein ou bloqué.')
    })

    it('say the library could not be stored in the player\'s language', () => {
        expect(describeError(new LibraryNotStoredError('refused'), 'en')).toBe('The browser refused to store games')
        expect(describeError(new LibraryNotStoredError('notStored'), 'en')).toBe('The game couldn’t be stored')
        expect(describeError(new LibraryNotStoredError('refused'), 'fr')).toBe('Le navigateur a refusé d’enregistrer les jeux')
        expect(describeError(new LibraryNotStoredError('notStored'), 'fr')).toBe('Le jeu n’a pas pu être enregistré')
        expect(describeError(new LibraryNotStoredError('notRead'), 'en')).toBe('The library couldn’t be read')
        expect(describeError(new LibraryNotStoredError('notRead'), 'fr')).toBe('La bibliothèque n’a pas pu être lue')
    })

    it('say what the desktop could not do with the profiles and saves in the player\'s language', () => {
        expect(describeError(new ProfileFilesError('profilesNotRead'), 'en')).toBe('The profiles couldn’t be read')
        expect(describeError(new ProfileFilesError('profilesNotRead'), 'fr')).toBe('Les profils n’ont pas pu être lus')
        expect(describeError(new ProfileFilesError('folderNotChosen'), 'fr')).toBe('Impossible d’utiliser ce dossier')
        expect(describeError(new ProfileFilesError('savesNotRead'), 'fr')).toBe('Les sauvegardes n’ont pas pu être lues')
        expect(describeError(new ProfileFilesError('savesNotWritten'), 'fr')).toBe('La sauvegarde n’a pas pu être enregistrée')
        expect(describeError(new ProfileFilesError('savesNotErased'), 'en')).toBe('The saves couldn’t be erased')
        expect(describeError(new ProfileFilesError('savesNotErased'), 'fr')).toBe('Les sauvegardes n’ont pas pu être effacées')
    })

    it('show other errors by their message', () => {
        expect(describeError(new Error('The disk is on fire'), 'fr')).toBe('The disk is on fire')
        expect(describeError('refused', 'en')).toBe('refused')
    })
})
