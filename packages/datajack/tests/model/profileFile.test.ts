import { ArchiveError, emptyProgressOf, readZip, required, writeZip } from '@cyberdeck/core'
import { describe, expect, it, vi } from 'vitest'
import { describeError } from '../../src/i18n/errorMessages'
import { GameLibrary } from '../../src/model/gameLibrary'
import { browserPinHasher } from '../../src/platform/browserPinHasher'
import {
    isProfileFile,
    PROFILE_FILE_PATH,
    PROFILE_ZIP_LIMITS,
    ProfileFileError,
    profileFileName,
    readProfileFile,
    writeProfileFile,
} from '../../src/model/profileFile'
import { ASIDE_SUFFIX } from '../../src/model/profileKeys'
import { createProfileLocks } from '../../src/profiles/profileLocks'
import { memoryLibraryStorage } from '../library/memoryLibraryStorage'
import { memoryStorage } from '../memoryStorage'
import { device, gameArchive, pascalOn, saveOf } from '../profiles/profileFixtures'

const encoder = new TextEncoder()

describe('profile files', () => {
    it('are read when zipped again inside a folder, as a player removing a password may do', async () => {
        const home = device()
        const file = await home.transfer.exportFile(await pascalOn(home))
        const refolded = await writeZip(
            await Promise.all(readZip(file).map(async entry => ({ path: `Pascal/${entry.path}`, bytes: await entry.read(), compress: false }))),
            new Date(),
        )

        expect((await readProfileFile(refolded)).profile.name).toBe('Pascal')
        expect(isProfileFile(refolded)).toBe(true)
    })

    it('read a game larger than a game archive’s own files may be, as one entry of the file', async () => {
        const home = device()
        const file = await home.transfer.exportFile(await pascalOn(home))
        // The game's entry announces 300 MB: over what a game archive takes for one file, under what a profile file takes.
        const view = new DataView(file.buffer)
        let position = view.getUint32(file.length - 22 + 16, true)
        const entryNameAt = (entryPosition: number) =>
            new TextDecoder().decode(file.subarray(entryPosition + 46, entryPosition + 46 + view.getUint16(entryPosition + 28, true)))

        while (!entryNameAt(position).startsWith('games/')) {
            position += 46 + view.getUint16(position + 28, true) + view.getUint16(position + 30, true) + view.getUint16(position + 32, true)
        }
        view.setUint32(position + 24, 300 * 1024 * 1024, true)

        expect(PROFILE_ZIP_LIMITS.maximumEntrySize).toBe(PROFILE_ZIP_LIMITS.maximumTotalSize)
        const error = await readProfileFile(file).catch((caught: unknown) => caught)

        // Listed, then read: only its content, no longer matching, is refused.
        expect(error).toBeInstanceOf(ProfileFileError)
        expect((error as ProfileFileError).problem).toMatchObject({ code: 'game', error: { problem: { code: 'damagedFile' } } })
    })

    it('are not made larger than importing reads: the export stops before the game that would not fit', async () => {
        const archiveOf = vi.fn(() => Promise.resolve(new Uint8Array(600)))
        const contents = {
            profile: { id: 'p', name: 'Pascal' },
            games: [
                { id: 'one', name: 'One' },
                { id: 'two', name: 'Two' },
                { id: 'three', name: 'Three' },
            ],
            archiveOf,
            saves: [],
            progress: [],
            settings: null,
            gameSettings: {},
            look: null,
            language: null,
            samples: {},
            pin: null,
        }

        const limits = { ...PROFILE_ZIP_LIMITS, maximumTotalSize: 1500 }
        const error = await writeProfileFile(contents, new Date(), limits).catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(ProfileFileError)
        expect(archiveOf).toHaveBeenCalledTimes(2)
        const atTwoGigabytes = new ProfileFileError({ code: 'tooLarge', maximumSize: PROFILE_ZIP_LIMITS.maximumTotalSize })

        expect(describeError(atTwoGigabytes, 'en')).toBe(
            'This profile is too large for one file: a profile file holds at most 2 GB. Remove a few games from its library, then export it again.',
        )
        expect(describeError(atTwoGigabytes, 'fr')).toBe(
            'Ce profil est trop volumineux pour un seul fichier\u00a0: un fichier de profil contient au plus 2\u00a0Go. Retirez quelques jeux de sa bibliothèque, puis exportez-le de nouveau.',
        )
    })

    it('leave out what cannot be read: saves of another game or slot, overlong or odd settings, a date or PIN that is none', async () => {
        const save = saveOf('letter', 'The Letter')
        const progress = emptyProgressOf({ id: 'letter', name: 'The Letter' })
        const json = (path: string, value: unknown) =>
            ({ path, bytes: encoder.encode(typeof value === 'string' ? value : JSON.stringify(value)), compress: true })
        const file = await writeZip([
            json(PROFILE_FILE_PATH, {
                profileFormat: 1,
                exportedAt: 'not a date',
                profile: { id: 'p', name: 'Pascal' },
                games: [],
                settings: 'x'.repeat(1_000_001),
                gameSettings: { letter: 'kept', [`letter${ASIDE_SUFFIX}`]: 'aside', '../up': 'odd', other: 3 },
                look: 7,
                language: 'fr',
                samples: { 'knee-deep': 'abc', ['x'.repeat(201)]: 'long' },
                pin: 'not a lock',
            }),
            json('saves/letter/auto.json', save),
            json('saves/letter/progress.json', progress),
            json('saves/other/2.json', save),
            json('saves/letter/99.json', save),
            json('saves/letter/1.json', '{ broken'),
            json('saves/up..x/1.json', save),
            json('elsewhere/letter/1.json', save),
        ], new Date())
        const contents = await readProfileFile(file)

        expect({ ...contents, saves: contents.saves.map(({ gameId, slot }) => `${gameId}/${slot}`) }).toEqual({
            profile: { id: 'p', name: 'Pascal' },
            exportedAt: null,
            games: [],
            saves: ['letter/auto'],
            progress: [progress],
            settings: null,
            gameSettings: { letter: 'kept', [`letter${ASIDE_SUFFIX}`]: 'aside' },
            look: null,
            language: 'fr',
            samples: { 'knee-deep': 'abc' },
            pin: null,
        })
    })

    it('are named after the profile, in the player’s language', () => {
        expect([
            profileFileName('Pascal', 'en'),
            profileFileName('Pascal', 'fr'),
            profileFileName('a/b:', 'fr'),
            profileFileName('***', 'en'),
        ]).toEqual([
            'Pascal - Datajack profile.zip',
            'Pascal - profil Datajack.zip',
            'ab - profil Datajack.zip',
            'Profile - Datajack profile.zip',
        ])
    })

    describe('refuse, worded for players', () => {
        const refusal = async (bytes: Uint8Array<ArrayBuffer>) => readProfileFile(bytes).then(() => null, (error: unknown) => error)
        const profileJson = (value: unknown) =>
            writeZip([{ path: PROFILE_FILE_PATH, bytes: encoder.encode(JSON.stringify(value)), compress: true }], new Date())

        it('a file that is no profile file, a game, a newer format, a damaged one', async () => {
            const errors = [
                await refusal(await writeZip([{ path: 'notes.txt', bytes: encoder.encode('hello'), compress: true }], new Date())),
                await refusal(await gameArchive('The Letter', 'letter')),
                await refusal(await profileJson({ profileFormat: 2 })),
                await refusal(await profileJson({ profileFormat: 1, profile: { id: '../up', name: 'Pascal' }, games: [] })),
                await refusal(
                    await profileJson({ profileFormat: 1, profile: { id: 'p', name: 'Pascal' }, games: [{ id: 'letter', name: 'The Letter' }] }),
                ),
            ]

            expect(errors.every(error => error instanceof ProfileFileError)).toBe(true)
            expect(errors.map(error => describeError(error, 'en'))).toEqual([
                'This file is not a Datajack profile file.',
                'This file is a game, not a profile: open a profile, then use Add a game…',
                'This profile file was made by a newer Datajack: update Datajack, then import the file again.',
                'This profile file is damaged. If you can, export the profile again from the device it came from.',
                'This profile file is damaged. If you can, export the profile again from the device it came from.',
            ])
            expect(errors.map(error => describeError(error, 'fr'))).toEqual([
                'Ce fichier n’est pas un fichier de profil Datajack.',
                'Ce fichier est un jeu, pas un profil : ouvrez un profil, puis utilisez Ajouter un jeu…',
                'Ce fichier de profil a été créé par une version plus récente de Datajack : mettez Datajack à jour, puis importez de nouveau le fichier.',
                'Ce fichier de profil est endommagé. Si vous le pouvez, exportez de nouveau le profil depuis l’appareil d’origine.',
                'Ce fichier de profil est endommagé. Si vous le pouvez, exportez de nouveau le profil depuis l’appareil d’origine.',
            ])
        })

        it('each way a file can fail to be a readable profile, by the reason given', async () => {
            const pascal = { id: 'p', name: 'Pascal' }
            const letter = { path: 'games/letter.zip', bytes: await gameArchive('The Letter', 'letter'), compress: false }
            const withFiles = (entries: { path: string; bytes: Uint8Array<ArrayBuffer>; compress: boolean }[]) => writeZip(entries, new Date())
            const described = (value: unknown, path = PROFILE_FILE_PATH) =>
                ({ path, bytes: encoder.encode(typeof value === 'string' ? value : JSON.stringify(value)), compress: true })
            const codeOf = async (bytes: Promise<Uint8Array<ArrayBuffer>>) => {
                const error = await refusal(await bytes)

                return error instanceof ProfileFileError ? error.problem.code : error
            }

            expect({
                twoDescriptions: await codeOf(withFiles([described({}, `one/${PROFILE_FILE_PATH}`), described({}, `two/${PROFILE_FILE_PATH}`)])),
                descriptionTooDeep: await codeOf(withFiles([described({}, `one/two/${PROFILE_FILE_PATH}`)])),
                gameInAFolder: await codeOf(withFiles([{ path: 'letter/game.json', bytes: encoder.encode('{}'), compress: true }])),
                noFormat: await codeOf(profileJson({ profile: pascal, games: [] })),
                notAnObject: await codeOf(profileJson([1])),
                notJson: await codeOf(withFiles([described('{ profileFormat')])),
                olderFormat: await codeOf(profileJson({ profileFormat: 0, profile: pascal, games: [] })),
                noProfile: await codeOf(profileJson({ profileFormat: 1, games: [] })),
                nameNotText: await codeOf(profileJson({ profileFormat: 1, profile: { id: 'p', name: 3 }, games: [] })),
                gamesNotAList: await codeOf(profileJson({ profileFormat: 1, profile: pascal, games: {} })),
                gameNotAnObject: await codeOf(profileJson({ profileFormat: 1, profile: pascal, games: ['letter'] })),
                gameIdNotPlain: await codeOf(profileJson({ profileFormat: 1, profile: pascal, games: [{ id: '../letter', name: 'The Letter' }] })),
                gameNameNotText: await codeOf(withFiles([described({ profileFormat: 1, profile: pascal, games: [{ id: 'letter' }] }), letter])),
                gameOfAnotherId: await codeOf(withFiles([
                    described({ profileFormat: 1, profile: pascal, games: [{ id: 'other', name: 'Other' }] }),
                    { ...letter, path: 'games/other.zip' },
                ])),
            }).toEqual({
                twoDescriptions: 'notProfile',
                descriptionTooDeep: 'notProfile',
                gameInAFolder: 'isGame',
                noFormat: 'notProfile',
                notAnObject: 'notProfile',
                notJson: 'damaged',
                olderFormat: 'damaged',
                noProfile: 'damaged',
                nameNotText: 'damaged',
                gamesNotAList: 'damaged',
                gameNotAnObject: 'damaged',
                gameIdNotPlain: 'damaged',
                gameNameNotText: 'damaged',
                gameOfAnotherId: 'damaged',
            })
        })

        it('a game of the file that cannot be installed, saying which and why', async () => {
            const contents = {
                profile: { id: 'p', name: 'Pascal' },
                games: [{ id: 'letter', name: 'The Letter' }],
                archiveOf: () => Promise.resolve(encoder.encode('not a zip')),
                saves: [],
                progress: [],
                settings: null,
                gameSettings: {},
                look: null,
                language: null,
                samples: {},
                pin: null,
            }
            const error = await refusal(await writeProfileFile(contents, new Date()))

            expect(describeError(error, 'en')).toBe('The Letter, in this file, cannot be installed: This file is not a ZIP archive')
            expect(describeError(error, 'fr')).toBe(
                'Le jeu The Letter de ce fichier ne peut pas être installé : Ce fichier n’est pas une archive ZIP',
            )
        })

        it('a PIN asking more rounds than any Datajack would, which would keep the page busy', () => {
            const locks = createProfileLocks(() => memoryStorage(), { now: () => 0, hasher: browserPinHasher, iterations: 1000 })

            expect(locks.restore('p', { salt: 'AAAA', hash: 'AAAA', iterations: 1e12 })).toBe(false)
            expect(locks.restore('p', { salt: 'AAAA', hash: 'AAAA' })).toBe(false)
            expect(locks.isLocked('p')).toBe(false)
        })

        it('a PIN whose salt or hash no PIN could match, which would lock the profile for ever', async () => {
            const storage = memoryStorage()
            const home = createProfileLocks(() => storage, { now: () => 0, hasher: browserPinHasher, iterations: 1000 })

            await home.set('p', '1234')
            const carried = required(home.carried('p'), 'carried PIN')
            const locks = createProfileLocks(() => memoryStorage(), { now: () => 0, hasher: browserPinHasher, iterations: 1000 })

            expect([
                locks.restore('q', { ...carried, salt: 'AAAA' }),
                locks.restore('q', { ...carried, hash: 'not base64!' }),
                locks.restore('q', { ...carried, hash: carried.hash.slice(4) }),
                locks.isLocked('q'),
            ]).toEqual([false, false, false, false])
            expect(locks.restore('q', carried)).toBe(true)
            expect(await locks.check('q', '1234')).toEqual({ outcome: 'right' })
        })
    })
})

describe('zips locked with a password', () => {
    /** A tiny zip whose entry is marked encrypted, as zip tools mark it: in the file list, or only in its own header. */
    async function lockedZip(where: 'list' | 'header') {
        const bytes = await writeZip([{ path: PROFILE_FILE_PATH, bytes: encoder.encode('{}'), compress: false }], new Date())
        const view = new DataView(bytes.buffer)
        const flagsOffset = where === 'header' ? 6 : view.getUint32(bytes.length - 22 + 16, true) + 8

        view.setUint16(flagsOffset, view.getUint16(flagsOffset, true) | 1, true)
        return bytes
    }

    it('are refused by every import, which says how to give Datajack one it reads', async () => {
        for (const where of ['list', 'header'] as const) {
            const bytes = await lockedZip(where)
            const asProfile = await readProfileFile(bytes).catch((error: unknown) => error)
            const asGame = await new GameLibrary(memoryLibraryStorage().storage).install(bytes, 'p').catch((error: unknown) => error)

            for (const error of [asProfile, asGame]) {
                expect(error).toBeInstanceOf(ArchiveError)
                expect(describeError(error, 'en')).toBe(
                    'This file is locked with a password, which Datajack cannot open. Unzip it with its password, zip what it holds again without one, then use that new file.',
                )
                expect(describeError(error, 'fr')).toBe(
                    'Ce fichier est protégé par un mot de passe, que Datajack ne sait pas ouvrir. Décompressez-le avec son mot de passe, compressez de nouveau son contenu sans mot de passe, puis utilisez ce nouveau fichier.',
                )
            }
        }
    })
})
