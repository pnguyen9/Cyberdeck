import { createHash } from 'node:crypto'
import { chmod, mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { gamesFolderPlaces, GamesFolders, installFolderOf } from '../../electron/gamesFolders.js'

let folder: string

beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'datajack-games-'))
})

afterEach(async () => {
    await rm(folder, { recursive: true, force: true })
})

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex')

/** The games folders in the test's folder, the opened and trashed paths noted. */
function gamesFoldersIn(places: { own: string; steamDlc?: string; workshop?: string }) {
    const opened: string[] = []
    const trashed: string[] = []
    const folders = new GamesFolders({
        places: { own: places.own, steamDlc: places.steamDlc ?? null, workshop: places.workshop ?? null },
        openFolder: path => {
            opened.push(path)
            return Promise.resolve('')
        },
        trash: path => {
            trashed.push(path)
            return Promise.resolve()
        },
    })

    return { folders, opened, trashed }
}

describe('the games folders', () => {
    it('are the player\'s own, and Steam\'s DLC and Workshop folders when Steam installed Datajack', () => {
        const steamApps = join('/games', 'steamapps')
        const install = join(steamApps, 'common', 'Datajack')

        expect(gamesFolderPlaces('/data', install, '123')).toEqual({
            own: join('/data', 'Games'),
            steamDlc: join(install, 'dlc'),
            workshop: join(steamApps, 'workshop', 'content', '123'),
        })
        expect(gamesFolderPlaces('/data', install, null).workshop).toBeNull()
        expect(gamesFolderPlaces('/data', join('/opt', 'Datajack'), '123')).toEqual({ own: join('/data', 'Games'), steamDlc: null, workshop: null })
    })

    it('take the install folder from the executable, or from around the macOS bundle', () => {
        expect(installFolderOf(join('/opt', 'Datajack', 'datajack'))).toBe(join('/opt', 'Datajack'))
        expect(installFolderOf('/Steam/steamapps/common/Datajack/Datajack.app/Contents/MacOS/Datajack')).toBe('/Steam/steamapps/common/Datajack')
    })

    it('list the archives of each folder with their hash, and the files that cannot be read', async () => {
        const own = join(folder, 'Games')
        const workshop = join(folder, 'workshop')

        await mkdir(join(workshop, '42'), { recursive: true })
        await mkdir(own, { recursive: true })
        await writeFile(join(own, 'Fern.zip'), 'fern')
        await writeFile(join(own, 'notes.txt'), 'not a game')
        await writeFile(join(workshop, '42', 'Moss.ZIP'), 'moss')
        await writeFile(join(own, 'Locked.zip'), 'locked')
        await chmod(join(own, 'Locked.zip'), 0o000)
        const { folders } = gamesFoldersIn({ own, workshop, steamDlc: join(folder, 'missing') })
        const scan = await folders.scan()

        expect(scan.files.sort((first, second) => first.source.localeCompare(second.source))).toEqual([
            { source: 'own', path: 'Fern.zip', hash: hashOf('fern') },
            { source: 'workshop', path: '42/Moss.ZIP', hash: hashOf('moss') },
        ])
        expect(scan.unread).toEqual(['Locked.zip'])
        expect(new TextDecoder().decode(await folders.read('workshop', '42/Moss.ZIP'))).toBe('moss')
    })

    it('hash a file again once it changed', async () => {
        const own = join(folder, 'Games')
        const { folders } = gamesFoldersIn({ own })

        await mkdir(own)
        await writeFile(join(own, 'Fern.zip'), 'fern')
        expect((await folders.scan()).files[0]?.hash).toBe(hashOf('fern'))
        await writeFile(join(own, 'Fern.zip'), 'fern 2')
        await utimes(join(own, 'Fern.zip'), new Date(2030, 1, 1), new Date(2030, 1, 1))
        expect((await folders.scan()).files[0]?.hash).toBe(hashOf('fern 2'))
    })

    it('make and open the player\'s folder, and move only its files to the trash', async () => {
        const own = join(folder, 'Games')
        const { folders, opened, trashed } = gamesFoldersIn({ own, workshop: join(folder, 'workshop') })

        await folders.open()
        expect(opened).toEqual([own])
        await folders.trashOwnFile('sub/Fern.zip')
        expect(trashed).toEqual([join(own, 'sub', 'Fern.zip')])
    })

    it('refuse a path leaving its folder, a folder this build lacks, and a file that is no archive', async () => {
        const { folders, trashed } = gamesFoldersIn({ own: join(folder, 'Games') })

        await expect(folders.read('own', '../secret.zip')).rejects.toThrow('Invalid games folder file')
        await expect(folders.read('own', '/etc/secret.zip')).rejects.toThrow('Invalid games folder file')
        await expect(folders.read('steamDlc', 'Fern.zip')).rejects.toThrow('Invalid games folder file')
        await expect(folders.read('own', 'notes.txt')).rejects.toThrow('Not a game archive')
        await expect(folders.trashOwnFile('..\\other.zip')).rejects.toThrow('Invalid games folder file')
        expect(trashed).toEqual([])
    })
})
