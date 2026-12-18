import { describe, expect, it } from 'vitest'
import type { DesktopBridge } from '../../shared/bridge'
import { AuthorError, errorText } from '../../src/projects/session/authorError'
import { createDesktopProjectStore } from '../../src/platform/desktopProjectStore'

/** A bridge no call reaches: reading an asset's address asks nothing of the main process. */
const silentBridge = { invoke: () => Promise.reject(new Error('Not expected')) } as unknown as DesktopBridge

describe('createDesktopProjectStore', () => {
    it('reaches a project\'s assets under the origin it is given', async () => {
        const store = createDesktopProjectStore(silentBridge, 'app://cyberdeck')

        expect(await store.assetUrl('project-1', 'asset-2')).toBe('app://cyberdeck/project-assets/project-1/asset-2')
    })

    it('says a write or an asset read the main process fails as the browser does, in the author\'s language', async () => {
        const rejectingBridge = { invoke: () => Promise.reject(new Error('ENOENT: no such file or directory')) } as unknown as DesktopBridge
        const store = createDesktopProjectStore(rejectingBridge, 'app://cyberdeck')
        const failureOf = (call: Promise<unknown>) => call.catch((error: unknown) => error)
        const saveFailure = await failureOf(store.deleteChapter('project-1', 'chapter-1'))
        const readFailure = await failureOf(store.readAsset('project-1', 'asset-2'))

        expect(saveFailure).toBeInstanceOf(AuthorError)
        expect(errorText(saveFailure, 'fr')).toBe('Le projet n’a pas pu être enregistré')
        expect(readFailure).toBeInstanceOf(AuthorError)
        expect(errorText(readFailure, 'en')).toBe('The file asset-2 is missing')
    })

    it('says a read or a change of folder the main process fails in the author\'s language', async () => {
        const rejectingBridge = { invoke: () => Promise.reject(new Error('EACCES: permission denied')) } as unknown as DesktopBridge
        const store = createDesktopProjectStore(rejectingBridge, 'app://cyberdeck')
        const failureOf = (call: Promise<unknown> | undefined) => call?.catch((error: unknown) => error)
        const failures = [
            await failureOf(store.listProjects()),
            await failureOf(store.readProject('project-1')),
            await failureOf(store.readChapters('project-1')),
            await failureOf(store.folder?.current()),
        ]
        const folderFailure = await failureOf(store.folder?.choose('fr'))

        expect(failures.map(failure => errorText(failure, 'en'))).toEqual(Array(4).fill('The projects could not be read'))
        expect(errorText(failures[0], 'fr')).toBe('Les projets n’ont pas pu être lus')
        expect(errorText(folderFailure, 'en')).toBe('The projects folder could not be changed')
        expect(errorText(folderFailure, 'fr')).toBe('Le dossier des projets n’a pas pu être changé')
    })
})
