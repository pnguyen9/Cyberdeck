import { BackupError } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { AuthorError, errorText } from '../../src/projects/authorError'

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

    it('words an author error in the author\'s language, and any other error by its message', () => {
        expect(errorText(new AuthorError(text => text.projectWithoutName), 'fr')).toBe('Un projet a besoin d’un nom')
        expect(errorText(new Error('Disk full'), 'fr')).toBe('Disk full')
        expect(errorText('refused', 'en')).toBe('refused')
    })
})
