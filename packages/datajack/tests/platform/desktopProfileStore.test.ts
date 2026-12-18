import { describe, expect, it } from 'vitest'
import type { DesktopBridge } from '../../shared/bridge'
import { ProfileFilesError, ProfilesNotKeptError, SaveFolderTakenError } from '../../src/model/profileStore'
import { FOLDER_TAKEN } from '../../shared/saveFolderChange'
import { createDesktopProfileStore } from '../../src/platform/desktopProfileStore'
import { someSave } from '../someSave'

/** Answers like the main process would, recording the calls. */
function fakeBridge(answer: (channel: string, parameters: unknown[]) => unknown) {
    const calls: [string, unknown[]][] = []
    const bridge = {
        invoke: (channel: string, ...parameters: unknown[]) => {
            calls.push([channel, parameters])
            // An answer that throws is a refusal from the main process, which reaches the store as a rejection.
            return new Promise<unknown>(resolve => {
                resolve(answer(channel, parameters))
            })
        },
    } as DesktopBridge

    return { bridge, calls }
}

describe('createDesktopProfileStore', () => {
    it('passes each call to the main process', async () => {
        const { bridge, calls } = fakeBridge(() => ({}))
        const store = createDesktopProfileStore(bridge)

        await store.create('Pascal', '/home/pascal/Saves')
        await store.changeSaveFolder('profile-1', '/mnt/shared')

        expect(calls).toEqual([
            ['profiles:create', ['Pascal', '/home/pascal/Saves']],
            ['profiles:changeSaveFolder', ['profile-1', '/mnt/shared']],
        ])
    })

    it('throws the folder the main process refuses as taken, for the profiles screen to say by code', async () => {
        const store = createDesktopProfileStore(fakeBridge(() => FOLDER_TAKEN).bridge)

        await expect(store.create('Pascal', '/home/pascal/Saves')).rejects.toThrow(SaveFolderTakenError)
        await expect(store.changeSaveFolder('profile-1', '/mnt/shared')).rejects.toThrow(SaveFolderTakenError)
    })

    it('turns a change the main process fails into the profiles not kept, as in the browser', async () => {
        const { bridge } = fakeBridge(() => {
            throw new Error("Error invoking remote method 'profiles:rename': Error: ENOENT: no such file or directory")
        })

        await expect(createDesktopProfileStore(bridge).rename('profile-1', 'Pascale')).rejects.toThrow(ProfilesNotKeptError)
    })

    it('codes each other call the main process fails, so that the player reads it in their language', async () => {
        const { bridge } = fakeBridge(() => {
            throw new Error('EACCES: permission denied')
        })
        const store = createDesktopProfileStore(bridge)
        const saves = store.saveStore('profile-1')
        const codeOf = async (call: Promise<unknown>) => {
            const failure = await call.catch((error: unknown) => error)

            return failure instanceof ProfileFilesError ? failure.code : failure
        }

        expect([
            await codeOf(store.list()),
            await codeOf(store.defaultSaveFolder('Pascal')),
            await codeOf(store.chooseFolder('fr')),
            await codeOf(store.savedGames('profile-1')),
            await codeOf(saves.readProgress('game')),
            await codeOf(saves.eraseAll()),
            await codeOf(saves.eraseGame('game', { saves: true, progress: false })),
        ]).toEqual(['profilesNotRead', 'profilesNotRead', 'folderNotChosen', 'savesNotRead', 'progressNotRead', 'savesNotErased', 'savesNotErased'])
    })

    it('writes saves as readable JSON and validates what it reads', async () => {
        const files = new Map<string, string>()
        const { bridge } = fakeBridge((channel, parameters) => {
            const key = parameters.slice(0, 3).join('/')

            if (channel === 'saves:write') {
                files.set(key, parameters[3] as string)
                return undefined
            }
            return files.get(key) ?? null
        })
        const saves = createDesktopProfileStore(bridge).saveStore('profile-1')
        const save = someSave()

        expect(await saves.write('game', '1', save)).toBe(true)
        expect(files.get('profile-1/game/1')).toContain('\n  "saveFormat": 1')
        expect(await saves.read('game', '1')).toEqual(save)

        files.set('profile-1/game/2', '{"saveFormat": 1}')
        expect(await saves.read('game', '2')).toBeNull()
    })

    it('reports a failed write instead of throwing', async () => {
        const { bridge } = fakeBridge(() => {
            throw new Error('ENOSPC: no space left on device')
        })

        expect(await createDesktopProfileStore(bridge).saveStore('profile-1').write('game', '1', someSave())).toBe(false)
    })

    it('keeps the progress of a game beside its saves', async () => {
        const files = new Map<string, string>()
        const { bridge } = fakeBridge((channel, parameters) => {
            const key = parameters.slice(0, 3).join('/')

            if (channel === 'saves:write') {
                files.set(key, parameters[3] as string)
                return undefined
            }
            return files.get(key) ?? null
        })
        const saves = createDesktopProfileStore(bridge).saveStore('profile-1')
        const progress = {
            progressFormat: 1 as const,
            game: { id: 'game', name: 'Game' },
            points: [],
            endingIds: ['ending-1'],
            memoryIds: ['memory-1'],
            readPageIds: ['page-1'],
            illustrationIds: ['illustration-1'],
        }

        expect(await saves.readProgress('game')).toBeNull()
        expect(await saves.writeProgress('game', progress)).toBe(true)
        expect([...files.keys()]).toEqual(['profile-1/game/progress'])
        expect(await saves.readProgress('game')).toEqual(progress)
    })
})
