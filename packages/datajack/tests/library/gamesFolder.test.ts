import { describe, expect, it } from 'vitest'
import type { FolderGameFile } from '../../shared/gamesFolder'
import { messagesIn } from '../../src/i18n/messages'
import { createTakenFilesRecord } from '../../src/library/takenFilesRecord'
import type { GamesFolder, TakenFile } from '../../src/model/folderGames'
import { memoryStorage } from '../memoryStorage'
import { libraryOver, ME, someGame, type SomeGame } from './libraryHarness'

const text = messagesIn('en').library

/** The games folders, holding a file for each game given (or an error the library throws), changed as the test goes. */
function fakeFolder() {
    const files = new Map<string, { file: FolderGameFile; content: SomeGame | Error }>()
    const trashed: TakenFile[] = []
    let openCount = 0
    let unread: string[] = []
    const folder: GamesFolder = {
        scan: () => Promise.resolve({ files: [...files.values()].map(held => held.file), unread }),
        read: file => {
            const held = files.get(file.path)
            const content = held?.content ?? new Error('gone')

            return Promise.resolve(new TextEncoder().encode(content instanceof Error ? `fail:${content.message}` : `game:${content.entry.id}`))
        },
        open: () => {
            openCount++
            return Promise.resolve()
        },
        trash: file => {
            trashed.push(file)
            files.delete(file.path)
            return Promise.resolve()
        },
    }

    return {
        folder,
        trashed,
        openCount: () => openCount,
        put: (path: string, content: SomeGame | Error, hash = 'one', source: FolderGameFile['source'] = 'own') => {
            files.set(path, { file: { source, path, hash }, content })
        },
        cannotRead: (fileNames: string[]) => {
            unread = fileNames
        },
    }
}

/** The library screen of a profile with no game, over the games folders given. */
async function libraryWithFolder(known: SomeGame[], folder = fakeFolder()) {
    const storage = memoryStorage()
    const record = createTakenFilesRecord(() => storage)
    const library = await libraryOver(known, { installed: [], gamesFolder: { folder: folder.folder, record } })

    if (library.folderGames === null) {
        throw new Error('The games folders were given')
    }
    return { ...library, folderGames: library.folderGames, folder, record }
}

describe('the games folders', () => {
    it('install the games not taken yet, and say how many; a look nobody asked for says nothing when nothing came', async () => {
        const fern = someGame('Fern')
        const moss = someGame('Moss')
        const folder = fakeFolder()

        folder.put('Fern.zip', fern)
        folder.put('Moss.zip', moss)
        const { folderGames, installed, status, record, games } = await libraryWithFolder([fern, moss], folder)

        await folderGames.look(false)
        expect(installed).toEqual([fern, moss])
        expect(games.entries.value.map(entry => entry.name)).toEqual(['Fern', 'Moss'])
        expect(status.statusText.value).toBe(text.folderInstalled({ count: 2 }))
        expect(Object.keys(record.read(ME))).toEqual(['own:Fern.zip', 'own:Moss.zip'])

        status.clear()
        await folderGames.look(false)
        expect(status.statusText.value).toBeNull()
        await folderGames.look(true)
        expect(status.statusText.value).toBe(text.folderInstalled({ count: 0 }))
    })

    it('install a file again once its content changed', async () => {
        const fern = someGame('Fern')
        const folder = fakeFolder()

        folder.put('Fern.zip', fern)
        const { folderGames, status, record } = await libraryWithFolder([fern], folder)

        await folderGames.look(false)
        folder.put('Fern.zip', fern, 'two')
        await folderGames.look(true)
        expect(status.statusText.value).toBe(text.folderInstalled({ count: 1 }))
        expect(record.read(ME)['own:Fern.zip']?.hash).toBe('two')
    })

    it('name the files that could not be read or installed, and try them again at the next look', async () => {
        const fern = someGame('Fern')
        const folder = fakeFolder()

        folder.put('Broken.zip', new Error('damaged'))
        folder.put('Fern.zip', fern)
        folder.cannotRead(['Locked.zip'])
        const { folderGames, status, record } = await libraryWithFolder([fern], folder)

        await folderGames.look(false)
        expect(status.problemText.value).toBe(text.folderFilesFailed({ count: 2, fileNames: 'Locked.zip and Broken.zip' }))
        expect(Object.keys(record.read(ME))).toEqual(['own:Fern.zip'])
    })

    it('skip a game the player removed and list it, until the player installs it again', async () => {
        const fern = someGame('Fern')
        const folder = fakeFolder()

        folder.put('Fern.zip', fern, 'one', 'workshop')
        const { folderGames, games, installed, status } = await libraryWithFolder([fern], folder)

        await folderGames.look(false)
        await games.remove(fern.entry)
        expect(folderGames.trashQuestion.value).toBeNull()
        folder.put('Fern.zip', fern, 'two', 'workshop')
        await folderGames.look(true)
        expect(installed).toEqual([])
        expect(status.statusText.value).toBe(text.folderInstalled({ count: 0 }))
        expect(folderGames.removedGames.value.map(game => game.text)).toEqual([text.removedInFolder({ gameName: 'Fern' })])

        const [removed] = folderGames.removedGames.value

        if (removed === undefined) {
            throw new Error('Fern is listed')
        }
        await folderGames.installAgain(removed.removed)
        expect(installed).toEqual([fern])
        expect(folderGames.removedGames.value).toEqual([])
        await folderGames.look(true)
        expect(status.statusText.value).toBe(text.folderInstalled({ count: 0 }))
    })

    it('offer the file of a game removed to the trash when it came from the player\'s own folder', async () => {
        const fern = someGame('Fern')
        const folder = fakeFolder()

        folder.put('Fern.zip', fern)
        const { folderGames, games, status } = await libraryWithFolder([fern], folder)

        await folderGames.look(false)
        await games.remove(fern.entry)
        expect(folderGames.trashQuestion.value).toBe(text.trashFileQuestion({ gameName: 'Fern' }))
        await folderGames.trashFiles()
        expect(folder.trashed.map(file => file.path)).toEqual(['Fern.zip'])
        expect(folderGames.trashQuestion.value).toBeNull()
        expect(status.statusText.value).toBe(text.folderFilesTrashed({ gameName: 'Fern' }))
        expect(folderGames.removedGames.value).toEqual([])
    })

    it('leave the file of a game removed where it is when the player keeps it, and open the player\'s folder', async () => {
        const fern = someGame('Fern')
        const folder = fakeFolder()

        folder.put('Fern.zip', fern)
        const { folderGames, games } = await libraryWithFolder([fern], folder)

        await folderGames.look(false)
        await games.remove(fern.entry)
        folderGames.keepFiles()
        expect([folderGames.trashQuestion.value, folder.trashed]).toEqual([null, []])
        expect(folderGames.removedGames.value.map(game => game.removed.gameId)).toEqual([fern.entry.id])
        await folderGames.openFolder()
        expect(folder.openCount()).toBe(1)
    })

    it('keep what each profile took, and read past what is not a file taken', () => {
        const storage = memoryStorage()
        const record = createTakenFilesRecord(() => storage)
        const taken: TakenFile = { source: 'own', path: 'Fern.zip', hash: 'one', gameId: 'fern', game: { name: 'Fern' } }

        storage.setItem('datajack:games-folder:alex', JSON.stringify({ 'own:Fern.zip': taken, 'own:Moss.zip': { source: 'shop' } }))
        expect(record.read('alex')).toEqual({ 'own:Fern.zip': taken })
        expect(record.read('sam')).toEqual({})
        record.write('sam', { 'own:Fern.zip': taken })
        expect(record.read('sam')).toEqual({ 'own:Fern.zip': taken })
    })

    it('are absent from a library given none, as in a browser', async () => {
        expect((await libraryOver([])).folderGames).toBeNull()
    })
})
