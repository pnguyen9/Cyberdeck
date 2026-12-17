import { ArchiveError } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { archiveProblemText } from '../src/i18n/archiveMessages'

describe('why an archive is refused', () => {
    it('is worded in English as core words it, naming the application that read it', () => {
        const damaged = new ArchiveError({ code: 'damagedFile', path: 'game.json' })

        expect(archiveProblemText(damaged.problem, 'en', 'Cyberdeck')).toBe(damaged.message)
        expect(archiveProblemText({ code: 'newerPlayer' }, 'en', 'Cyberdeck')).toBe('This game was made for a newer Cyberdeck: download the latest one')
        expect(archiveProblemText({ code: 'newerFormat', path: 'game.json', detail: 'format 9' }, 'en', 'Cyberdeck'))
            .toBe('This game needs a newer Cyberdeck: download the latest one (game.json: format 9)')
        expect(archiveProblemText({ code: 'notAGame', path: 'game.json' }, 'en', 'Cyberdeck'))
            .toBe('This archive has no game.json: it is not a Datajack game')
        expect(archiveProblemText({ code: 'unknownCompression', path: 'a.png' }, 'en', 'Datajack'))
            .toBe(new ArchiveError({ code: 'unknownCompression', path: 'a.png' }).message)
    })

    it('is worded in French, with a non-breaking space before a colon', () => {
        expect(archiveProblemText({ code: 'notAGame', path: 'game.json' }, 'fr', 'Cyberdeck'))
            .toBe('Cette archive ne contient pas game.json\u00a0: ce n’est pas un jeu Datajack')
        expect(archiveProblemText({ code: 'newerFormat', path: 'game.json', detail: 'format 9' }, 'fr', 'Datajack'))
            .toBe('Ce jeu nécessite une version plus récente de Datajack\u00a0: téléchargez la dernière version (game.json\u00a0: format 9)')
        expect(archiveProblemText({ code: 'invalidPath', path: null }, 'fr', 'Datajack'))
            .toBe('Chemin invalide dans l’archive\u00a0: il n’est pas encodé en UTF-8')
    })

    it('says how to open a zip locked with a password, in either language', () => {
        const locked = { code: 'encryptedFile', path: 'save.json' } as const

        expect(archiveProblemText(locked, 'en', 'Cyberdeck')).toBe(
            'This file is locked with a password, which Cyberdeck cannot open. Unzip it with its password, zip what it holds again without one, then use that new file.',
        )
        expect(archiveProblemText(locked, 'fr', 'Cyberdeck')).toMatch(/^Ce fichier est protégé par un mot de passe, que Cyberdeck ne sait pas ouvrir\./)
    })
})
