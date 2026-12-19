import type { ProgressData, SaveData } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { createFakeTimers } from '@cyberdeck/stage/testing'
import { messagesIn } from '../../src/i18n/messages'
import type { LibraryEntry } from '../../src/model/gameLibrary'
import { PROGRESS_FILE_KEPT_MILLISECONDS, useLibraryFiles } from '../../src/library/useLibraryFiles'
import { useLibraryStatus } from '../../src/library/useLibraryStatus'
import { archiveOf, errorText, fakeLibrary, memorySaveStore, settle, someGame, textFile, type SomeGame } from './libraryHarness'

const text = messagesIn('en').library

/**
 * The library's files over a fake library, with the games given installed: the games listed again
 * when it reads the library, the saves it plays, and the progress files it makes and frees.
 */
function filesOver(known: readonly SomeGame[], installed: readonly SomeGame[] = known) {
    const fake = fakeLibrary(known)

    fake.installed.push(...installed)
    const entries = shallowRef<LibraryEntry[]>(fake.installed.map(game => game.entry))
    const progressByGame = shallowRef<ReadonlyMap<string, ProgressData>>(new Map())
    const saveStore = shallowRef(memorySaveStore())
    const played: { entry: LibraryEntry; resumeFrom: SaveData }[] = []
    const urls = { made: [] as string[], freed: [] as string[] }
    const timers = createFakeTimers()
    const status = useLibraryStatus({
        messages: () => text,
        pinMessages: () => messagesIn('en').pin,
        locale: () => 'en',
        describeError: errorText,
    })
    const files = useLibraryFiles({
        library: () => fake.library,
        saveStore: () => saveStore.value,
        profileId: () => 'sam',
        messages: () => text,
        entries,
        progressByGame,
        refresh: () => {
            entries.value = fake.installed.map(game => game.entry)
            return Promise.resolve()
        },
        play: (entry, resumeFrom) => {
            played.push({ entry, resumeFrom })
            return Promise.resolve()
        },
        status,
        files: {
            urlOf: json => {
                urls.made.push(json)
                return `blob:${String(urls.made.length)}`
            },
            free: url => urls.freed.push(url),
        },
        scheduler: timers.scheduler,
    })

    return { ...fake, files, status, entries, progressByGame, saveStore, played, urls, timers }
}

describe('games installed from archives', () => {
    it('installs each archive, telling what each did, and names the one that failed', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = filesOver([letter, harbour], [])
        const installing = library.files.install([archiveOf(letter), archiveOf(new Error('broken'), 'bad.zip'), archiveOf(harbour)])

        expect(library.files.isInstalling.value).toBe(true)
        expect(library.files.addGameLabel.value).toBe(text.installing)
        await installing
        expect(library.files.isInstalling.value).toBe(false)
        expect(library.files.addGameLabel.value).toBe(text.addGame)
        expect(library.status.statusText.value).toBe('The Letter 1.0 installed. Harbour 1.0 installed.')
        expect(library.status.problem.value).toMatchObject({ kind: 'fileFailed', fileName: 'bad.zip', isProfileFile: false })
        expect(library.status.problemText.value).toBe('bad.zip: broken')
        expect(library.entries.value.map(entry => entry.name)).toEqual(['The Letter', 'Harbour'])
    })

    it('tells nothing installed when every archive failed, and installs nothing when none is given', async () => {
        const library = filesOver([], [])

        await library.files.install([])
        expect(library.files.isInstalling.value).toBe(false)
        await library.files.install([archiveOf(new Error('broken'))])
        expect(library.status.status.value).toBeNull()
        expect(library.status.problem.value?.kind).toBe('fileFailed')
    })
})

describe('saves and progress opened from files', () => {
    it('plays a save loaded from a file', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter])
        const save = letter.save('fr')

        await library.files.loadSave(textFile('save.json', JSON.stringify(save)))
        expect(library.played).toEqual([{ entry: letter.entry, resumeFrom: save }])
    })

    it('refuses a file that holds no save, and a save of a game not installed', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter], [])

        await library.files.loadSave(textFile('notes.json', '[]'))
        expect(library.status.problem.value).toEqual({ kind: 'notASave', fileName: 'notes.json' })
        await library.files.loadSave(textFile('save.json', JSON.stringify(letter.save())))
        expect(library.status.problem.value).toEqual({ kind: 'saveOfGameNotInstalled', fileName: 'save.json', gameName: 'The Letter' })
        await library.files.loadSave(undefined)
        expect(library.played).toEqual([])
    })

    it('merges a game\'s progress loaded from a file with the profile\'s own', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter])

        await library.saveStore.value.writeProgress(letter.entry.id, { ...letter.emptyProgress(), endingIds: ['first'] })
        const carried = { ...letter.emptyProgress(), endingIds: ['second'] }

        await library.files.loadSave(textFile('progress.json', JSON.stringify(carried)))
        expect(library.status.status.value).toEqual({ kind: 'progressLoaded', game: expect.objectContaining({ name: 'The Letter' }) })
        expect((await library.saveStore.value.readProgress(letter.entry.id))?.endingIds).toEqual(['first', 'second'])
    })

    it('refuses the progress of a game not installed, and tells when it cannot be written', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter], [])
        const progressFile = textFile('progress.json', JSON.stringify(letter.emptyProgress()))

        await library.files.loadSave(progressFile)
        expect(library.status.problem.value).toEqual({ kind: 'progressOfGameNotInstalled', fileName: 'progress.json', gameName: 'The Letter' })
        library.entries.value = [letter.entry]
        library.saveStore.value = { ...memorySaveStore(), writeProgress: () => Promise.resolve(false) }
        await library.files.loadSave(progressFile)
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', game: expect.objectContaining({ name: 'The Letter' }) })
    })

    it('adds no progress file to a profile whose progress cannot be read, and tells when it cannot be written', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter])
        const progressFile = textFile('progress.json', JSON.stringify({ ...letter.emptyProgress(), endingIds: ['second'] }))
        const store = memorySaveStore()

        await store.writeProgress(letter.entry.id, { ...letter.emptyProgress(), endingIds: ['first'] })
        library.saveStore.value = { ...store, readProgress: () => Promise.reject(new Error('blocked')) }
        await library.files.loadSave(progressFile)
        expect(library.status.problem.value)
            .toEqual({ kind: 'progressNotMerged', fileName: 'progress.json', game: expect.objectContaining({ name: 'The Letter' }) })
        expect(library.status.problemText.value).toBe(
            'progress.json wasn’t added: your progress in The Letter couldn’t be read, so it is left as it was. Try again in a moment.',
        )
        expect((await store.readProgress(letter.entry.id))?.endingIds).toEqual(['first'])
        library.status.clear()
        library.saveStore.value = { ...memorySaveStore(), writeProgress: () => Promise.reject(new Error('blocked')) }
        await library.files.loadSave(progressFile)
        expect(library.status.problem.value).toEqual({ kind: 'progressNotWritten', game: expect.objectContaining({ name: 'The Letter' }) })
        expect(library.status.status.value).toBeNull()
    })
})

describe('files dragged and dropped', () => {
    it('shows files dragged over it until they leave', () => {
        const library = filesOver([])

        expect(library.files.isDraggingOver.value).toBe(false)
        library.files.dragOver(true)
        expect(library.files.isDraggingOver.value).toBe(true)
        library.files.dragOver(false)
        expect(library.files.isDraggingOver.value).toBe(false)
    })

    it('opens a save dropped with games, and installs the games dropped alone', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = filesOver([letter, harbour], [letter])

        library.files.dragOver(true)
        library.files.drop([archiveOf(harbour), textFile('save.json', JSON.stringify(letter.save()))])
        expect(library.files.isDraggingOver.value).toBe(false)
        await settle()
        expect(library.played).toHaveLength(1)
        expect(library.installed).toEqual([letter])
        library.files.drop([archiveOf(harbour)])
        await settle()
        expect(library.installed).toEqual([letter, harbour])
    })
})

describe('a game\'s progress as a file', () => {
    it('makes the progress a file for a while, and none for a game without progress', async () => {
        const letter = someGame('The Letter')
        const library = filesOver([letter])

        expect(library.files.progressFileUrl(letter.entry.id)).toBeNull()
        library.progressByGame.value = new Map([[letter.entry.id, { ...letter.emptyProgress(), language: 'fr' }]])
        const url = library.files.progressFileUrl(letter.entry.id)

        expect(JSON.parse(library.urls.made[0] ?? '')).toMatchObject({ language: 'fr' })
        await library.timers.pass(PROGRESS_FILE_KEPT_MILLISECONDS - 1)
        expect(library.urls.freed).toEqual([])
        await library.timers.pass(1)
        expect(library.urls.freed).toEqual([url])
    })
})
