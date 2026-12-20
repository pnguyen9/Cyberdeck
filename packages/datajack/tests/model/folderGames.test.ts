import { describe, expect, it } from 'vitest'
import type { FolderGameFile } from '../../shared/gamesFolder'
import { chooseFolderGames, ownFilesOf, takenFileKey, withTakenFile, type TakenFiles } from '../../src/model/folderGames'

const FERN: FolderGameFile = { source: 'own', path: 'Fern.zip', hash: 'fern-1' }
const MOSS: FolderGameFile = { source: 'workshop', path: '42/Moss.zip', hash: 'moss-1' }
const REED: FolderGameFile = { source: 'steamDlc', path: 'Reed.zip', hash: 'reed-1' }

/** The record once each file was installed, holding the game of its name. */
function takenOf(...files: FolderGameFile[]): TakenFiles {
    return files.reduce<TakenFiles>((taken, file) => withTakenFile(taken, file, file.path, { name: file.path }), {})
}

describe('choosing the games folders\' files to install', () => {
    it('installs the files never taken', () => {
        expect(chooseFolderGames([FERN, MOSS], {}, new Set())).toEqual({ toInstall: [FERN, MOSS], removed: [] })
    })

    it('leaves the files taken alone while their content is the same, and installs them again once it changed', () => {
        const taken = takenOf(FERN, MOSS)
        const installed = new Set([FERN.path, MOSS.path])
        const changedMoss = { ...MOSS, hash: 'moss-2' }

        expect(chooseFolderGames([FERN, MOSS], taken, installed)).toEqual({ toInstall: [], removed: [] })
        expect(chooseFolderGames([FERN, changedMoss], taken, installed)).toEqual({ toInstall: [changedMoss], removed: [] })
    })

    it('lists the files whose game the player removed, changed or not, without installing them', () => {
        const taken = takenOf(FERN, REED)
        const changedReed = { ...REED, hash: 'reed-2' }

        expect(chooseFolderGames([FERN, changedReed], taken, new Set([FERN.path]))).toEqual({
            toInstall: [],
            removed: [{ file: changedReed, gameId: REED.path, game: { name: REED.path } }],
        })
    })

    it('names a file by its folder and its path there', () => {
        expect(takenFileKey(FERN)).not.toBe(takenFileKey({ ...FERN, source: 'workshop' }))
        expect(takenOf(FERN)[takenFileKey(FERN)]).toEqual({ ...FERN, gameId: 'Fern.zip', game: { name: 'Fern.zip' } })
    })

    it('offers to the trash only the files of the player\'s own folder still there that held the game', () => {
        const otherFern = { ...FERN, path: 'old/Fern.zip' }
        const dlcFern = { ...FERN, source: 'steamDlc' as const }
        const taken = [FERN, otherFern, dlcFern].reduce<TakenFiles>((record, file) => withTakenFile(record, file, 'fern', { name: 'Fern' }), {})

        expect(ownFilesOf(taken, [FERN, dlcFern], 'fern').map(file => file.path)).toEqual(['Fern.zip'])
        expect(ownFilesOf(taken, [FERN, dlcFern], 'moss')).toEqual([])
    })
})
