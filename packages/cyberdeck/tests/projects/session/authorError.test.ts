import { ArchiveError, BackupError, DocxError, NodeEditError } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { AuthorError, errorText } from '../../../src/projects/session/authorError'

describe('an error said to the author', () => {
    it('words a backup refused in the author\'s language', () => {
        const damaged = new BackupError({ code: 'damagedFile', fileName: 'street.png' })
        const notBackup = new BackupError({ code: 'notBackup' })

        expect(errorText(damaged, 'en')).toBe('street.png is damaged in the backup')
        expect(errorText(damaged, 'fr')).toBe('street.png est endommagé dans la copie de secours')
        expect(errorText(notBackup, 'fr')).toBe('Ce fichier n’est pas une copie de secours Cyberdeck\u00a0: il ne contient pas de project.json')
        expect(errorText(new BackupError({ code: 'invalidIdentifier', identifier: '../x' }), 'fr'))
            .toBe('La copie de secours est endommagée\u00a0: «\u00a0../x\u00a0» n’est pas un identifiant valide')
    })

    it('words a refused archive in the author\'s language, naming Cyberdeck', () => {
        expect(errorText(new ArchiveError({ code: 'notZip' }), 'fr')).toBe('Ce fichier n’est pas une archive ZIP')
        expect(errorText(new ArchiveError({ code: 'newerPlayer' }), 'en')).toBe('This game was made for a newer Cyberdeck: download the latest one')
        expect(errorText(new ArchiveError({ code: 'newerPlayer' }), 'fr'))
            .toBe('Ce jeu a été conçu pour une version plus récente de Cyberdeck\u00a0: téléchargez la dernière version')
    })

    it('words a refused Word document and a refused edit in the author\'s language', () => {
        expect(errorText(new DocxError('notDocx'), 'en')).toBe('This file isn’t a Word document (.docx)')
        expect(errorText(new DocxError('notDocx'), 'fr')).toBe('Ce fichier n’est pas un document Word (.docx)')
        expect(errorText(new NodeEditError('editedNodeGone'), 'fr'))
            .toBe('La carte que vous modifiiez n’est plus dans son chapitre\u00a0: copiez votre texte, puis ajoutez-le comme nouvelle page.')
    })

    it('words an author error in the author\'s language, and any other error by its message', () => {
        expect(errorText(new AuthorError(text => text.projectWithoutName), 'fr')).toBe('Un projet a besoin d’un nom')
        expect(errorText(new Error('Disk full'), 'fr')).toBe('Disk full')
        expect(errorText('refused', 'en')).toBe('refused')
    })
})
