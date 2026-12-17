import {
    assignAsset,
    createGameArchive,
    createProject,
    emptyProgressOf,
    importText,
    matchAssetFile,
    required,
    storeImport,
    type ProjectDocument,
} from '@cyberdeck/core'
import { GameLibrary } from '../../src/model/gameLibrary'
import { createSampleRecord } from '../../src/library/sampleRecord'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import { gameSettingsKey, lookKey, profileLanguageKey, settingsKey } from '../../src/model/profileKeys'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { createBrowserProfileStore } from '../../src/platform/storageProfileStore'
import { createProfileTransfer } from '../../src/profiles/profileTransfer'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'
import { memoryStorage } from '../memoryStorage'
import { someSave } from '../someSave'

const monospaceLayout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }

/** A game of one chapter and one picture, exported as players download it. */
export function gameArchive(name: string, gameId: string, exportedAt = '2026-10-01') {
    const environment = { createId: () => gameId, now: () => '2026-10-26T09:00:00.000Z' }
    const stored = storeImport(
        importText('# One\n[bg: street]\nHello.', { layout: monospaceLayout, locale: 'en' }),
        createProject({ name, locale: 'en' }, environment),
        { fileName: null },
        {
            createId: (() => {
                let next = 1

                return () => `${gameId}-${String(next++)}`
            })(),
            now: environment.now,
        },
    )
    let project: ProjectDocument = { ...stored.project, id: gameId }

    project = assignAsset(project, required(matchAssetFile('street.png', 'image/png', project), 'asset slot'), {
        id: 'asset-street',
        fileName: 'street.png',
        mediaType: 'image/png',
        byteSize: 1,
    })
    return createGameArchive({
        project,
        chapters: stored.chapters,
        includedChapterIds: project.chapterOrder,
        readAsset: () => Promise.resolve(new Uint8Array([gameId.length])),
        release: '1.0',
        exportedAt: new Date(exportedAt),
    })
}

/** A device: its profiles, libraries and page storage, all in memory. */
export function device(idPrefix = 'home') {
    const storage = memoryStorage()
    let nextId = 1
    const store = createBrowserProfileStore(() => storage, () => `${idPrefix}-${String(nextId++)}`, () => '2026-10-26T10:00:00.000Z')
    const libraryStorage = memoryLibraryStorage()
    const library = new GameLibrary(libraryStorage.storage)
    const locks = createProfileLocks(() => storage, { now: () => 0, hasher: browserPinHasher, iterations: 1000 })
    const transfer = createProfileTransfer({
        store,
        library,
        locks,
        samples: createSampleRecord(() => storage),
        storage: () => storage,
        now: () => new Date('2026-11-20T09:00:00Z'),
    })

    return { storage, store, library, libraryStorage, locks, transfer }
}

export const saveOf = (gameId: string, gameName: string) => ({ ...someSave(), game: { id: gameId, name: gameName } })

/**
 * Pascal, with a game, a save of it, its progress, a save of a game removed since, settings, a look, a language, a sample installed
 * and a PIN.
 */
export async function pascalOn(here: ReturnType<typeof device>) {
    const pascal = await here.store.create('Pascal', null)

    await here.library.install(await gameArchive('The Letter', 'letter'), pascal.id)
    const saves = here.store.saveStore(pascal.id)

    await saves.write('letter', '2', saveOf('letter', 'The Letter'))
    await saves.writeProgress('letter', { ...emptyProgressOf({ id: 'letter', name: 'The Letter' }), endingIds: ['home'] })
    await saves.write('gone', 'auto', saveOf('gone', 'Gone'))
    here.storage.setItem(settingsKey(pascal.id), '{"textSpeed":3}')
    here.storage.setItem(gameSettingsKey(pascal.id, 'letter'), '{"textSpeed":1}')
    here.storage.setItem(lookKey(pascal.id), 'paper')
    here.storage.setItem(profileLanguageKey(pascal.id), 'fr')
    createSampleRecord(() => here.storage).write(pascal.id, 'knee-deep', 'abc')
    await here.locks.set(pascal.id, '1234')
    return pascal
}
