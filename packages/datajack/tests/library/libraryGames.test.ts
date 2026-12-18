import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { stopScopes } from '@cyberdeck/stage/testing'
import { describeLibraryStatus } from '../../src/i18n/librarySentences'
import { messagesIn } from '../../src/i18n/messages'
import { droppedSave, gameLanguage, libraryCard, readSaveOrProgress, resumeLanguage } from '../../src/library/libraryCards'
import { PROGRESS_FILE_KEPT_MILLISECONDS } from '../../src/library/useLibraryGames'
import { archiveOf, libraryOver, memorySaveStore, settle, someGame, textFile } from './libraryHarness'

const text = messagesIn('en').library

afterEach(stopScopes)

describe('saves and progress read from files', () => {
    it('tells a save from a game\'s progress, and from anything else', () => {
        const game = someGame('The Letter')
        const save = game.save()

        expect(readSaveOrProgress(JSON.stringify(save))).toEqual({ save })
        expect(readSaveOrProgress(JSON.stringify(game.emptyProgress()))).toEqual({ progress: game.emptyProgress() })
        expect(readSaveOrProgress('{"something": "else"}')).toBeNull()
        expect(readSaveOrProgress('not JSON')).toBeNull()
    })

    it('opens the first save of files dropped, by its name', () => {
        expect(droppedSave([{ name: 'game.zip' }, { name: 'Save.JSON' }, { name: 'other.json' }])).toEqual({ name: 'Save.JSON' })
        expect(droppedSave([{ name: 'game.zip' }])).toBeUndefined()
    })
})

describe('a game\'s language and card', () => {
    const entry = someGame('The Letter', ['en-GB', 'fr', 'de']).entry

    it('plays in the language kept for the game, else Datajack\'s own, else the story\'s first', () => {
        expect(gameLanguage(entry, 'de', 'fr')).toBe('de')
        expect(gameLanguage(entry, 'it', 'fr')).toBe('fr')
        expect(gameLanguage(entry, undefined, 'en')).toBe('en-GB')
        expect(gameLanguage(entry, undefined, 'ja')).toBe('en-GB')
        expect(gameLanguage({ languages: [] }, undefined, 'ja')).toBe('ja')
    })

    it('resumes a save in its own language, when the game still has it', () => {
        const game = someGame('The Letter', ['en-GB', 'fr', 'de'])

        expect(resumeLanguage(entry, game.save('de'), 'fr')).toBe('de')
        expect(resumeLanguage(entry, game.save('it'), 'fr')).toBe('fr')
        expect(resumeLanguage(entry, null, 'fr')).toBe('fr')
    })

    it('counts the chapters installed and listed, and names those missing that their author shows', () => {
        const chapters = [
            { id: 'one', title: 'One', included: true },
            { id: 'two', title: 'Two', included: false },
            { id: 'three', title: null, included: false },
            { id: 'four', title: 'Four', included: false, listed: false as const },
        ]
        const progress = { ...someGame('The Letter').emptyProgress(), endingIds: ['end'], illustrationIds: ['first', 'second'] }
        const card = libraryCard({ ...entry, chapters }, null, progress, 'fr')

        expect(card).toMatchObject({
            installedCount: 1, listedCount: 3, missing: ['Two', 'Four'], hasMap: false, endingsReached: 1, illustrationsSeen: 2, language: 'fr',
        })
        expect(card.languageNames.map(language => language.code)).toEqual(['en-GB', 'fr', 'de'])
    })
})

describe('the library\'s games', () => {
    it('reads the games installed, their autosaves and their progress', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = await libraryOver([letter, harbour])

        expect(library.games.cards.value.map(card => card.autosave)).toEqual([null, null])
        await library.saveStore.value.write(letter.entry.id, 'auto', letter.save())
        await library.saveStore.value.writeProgress(harbour.entry.id, { ...harbour.emptyProgress(), language: 'fr' })
        await library.games.refresh()
        // The cards by name: Harbour, then The Letter.
        expect(library.games.cards.value.map(card => card.autosave?.game.id ?? null)).toEqual([null, letter.entry.id])
        expect(library.games.cards.value.map(card => card.language)).toEqual(['fr', 'en'])
        expect(library.games.isLoaded.value).toBe(true)
    })

    it('lists the games by name, as Datajack\'s language sorts words', async () => {
        const library = await libraryOver(['Zone', 'écho', 'Echo', 'abri'].map(name => someGame(name)))

        // Not by code units, which would put capitals first and accented letters last.
        expect(library.games.cards.value.map(card => card.entry.name)).toEqual(['abri', 'Echo', 'écho', 'Zone'])
    })

    it('reads the library again when another profile\'s saves come in', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])
        const other = memorySaveStore()

        await other.write(letter.entry.id, 'auto', letter.save())
        library.saveStore.value = other
        await nextTick()
        await settle()
        expect(library.games.cards.value[0]?.autosave).not.toBeNull()
    })

    it('installs each archive, telling what each did, and names the one that failed', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = await libraryOver([letter, harbour], { installed: [] })
        const installing = library.games.install([archiveOf(letter), archiveOf(new Error('broken'), 'bad.zip'), archiveOf(harbour)])

        expect(library.games.isInstalling.value).toBe(true)
        expect(library.games.addGameLabel.value).toBe(text.installing)
        await installing
        expect(library.games.isInstalling.value).toBe(false)
        expect(library.games.addGameLabel.value).toBe(text.addGame)
        expect(library.games.statusText.value).toBe('The Letter 1.0 installed. Harbour 1.0 installed.')
        expect(library.games.problem.value).toMatchObject({ kind: 'fileFailed', fileName: 'bad.zip', isProfileFile: false })
        expect(library.games.problemText.value).toBe('bad.zip: broken')
        expect(library.games.entries.value.map(entry => entry.name)).toEqual(['Harbour', 'The Letter'])
    })

    it('tells nothing installed when every archive failed, and installs nothing when none is given', async () => {
        const library = await libraryOver([], { installed: [] })

        await library.games.install([])
        expect(library.games.isInstalling.value).toBe(false)
        await library.games.install([archiveOf(new Error('broken'))])
        expect(library.games.status.value).toBeNull()
        expect(library.games.problem.value?.kind).toBe('fileFailed')
    })

    it('shows files dragged over it until they leave', async () => {
        const library = await libraryOver([])

        expect(library.games.isDraggingOver.value).toBe(false)
        library.games.dragOver(true)
        expect(library.games.isDraggingOver.value).toBe(true)
        library.games.dragOver(false)
        expect(library.games.isDraggingOver.value).toBe(false)
    })

    it('tells a game that cannot be opened', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        library.installed.splice(0)
        await library.games.play(letter.entry, null)
        expect(library.games.problemText.value).toBe('Couldn’t open The Letter: not installed')
    })

    it('asks before starting over an autosave, and starts over once asked', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        library.games.startOver(letter.entry, true)
        expect(library.games.confirming.value).toEqual({ gameId: letter.entry.id, action: 'restart' })
        expect([library.games.questionFor(letter.entry.id), library.games.questionFor('another game')]).toEqual(['restart', null])
        library.games.startOver(letter.entry, true)
        await settle()
        expect(library.played).toEqual([{ story: letter.story, resumeFrom: null }])
        expect(library.games.confirming.value).toBeNull()
    })
})

describe('the library\'s saves and progress files', () => {
    it('plays a save loaded from a file, in the language it was played in', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])
        const save = letter.save('fr')

        await library.games.loadSave(textFile('save.json', JSON.stringify(save)))
        expect(library.played).toEqual([{ story: letter.story, resumeFrom: save }])
        expect(library.opened.at(-1)?.language).toBe('fr')
    })

    it('refuses a file that holds no save, and a save of a game not installed', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { installed: [] })

        await library.games.loadSave(textFile('notes.json', '[]'))
        expect(library.games.problem.value).toEqual({ kind: 'notASave', fileName: 'notes.json' })
        await library.games.loadSave(textFile('save.json', JSON.stringify(letter.save())))
        expect(library.games.problem.value).toEqual({ kind: 'saveOfGameNotInstalled', fileName: 'save.json', gameName: 'The Letter' })
        await library.games.loadSave(undefined)
        expect(library.played).toEqual([])
    })

    it('merges a game\'s progress loaded from a file with the profile\'s own', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.saveStore.value.writeProgress(letter.entry.id, { ...letter.emptyProgress(), endingIds: ['first'] })
        const carried = { ...letter.emptyProgress(), endingIds: ['second'] }

        await library.games.loadSave(textFile('progress.json', JSON.stringify(carried)))
        expect(library.games.status.value).toEqual({ kind: 'progressLoaded', gameName: 'The Letter' })
        expect((await library.saveStore.value.readProgress(letter.entry.id))?.endingIds).toEqual(['first', 'second'])
        expect(library.games.cards.value[0]?.endingsReached).toBe(2)
    })

    it('refuses the progress of a game not installed, and tells when it cannot be written', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { installed: [] })
        const progressFile = textFile('progress.json', JSON.stringify(letter.emptyProgress()))

        await library.games.loadSave(progressFile)
        expect(library.games.problem.value).toEqual({ kind: 'progressOfGameNotInstalled', fileName: 'progress.json', gameName: 'The Letter' })
        library.installed.push(letter)
        await library.games.refresh()
        library.saveStore.value = { ...memorySaveStore(), writeProgress: () => Promise.resolve(false) }
        await library.games.loadSave(progressFile)
        expect(library.games.problem.value).toEqual({ kind: 'progressNotWritten', gameName: 'The Letter' })
    })

    it('opens a save dropped with games, and installs the games dropped alone', async () => {
        const letter = someGame('The Letter')
        const harbour = someGame('Harbour')
        const library = await libraryOver([letter, harbour], { installed: [letter] })

        library.games.dragOver(true)
        expect(library.games.isDraggingOver.value).toBe(true)
        library.games.drop([archiveOf(harbour), textFile('save.json', JSON.stringify(letter.save()))])
        expect(library.games.isDraggingOver.value).toBe(false)
        await settle()
        expect(library.played).toHaveLength(1)
        expect(library.installed).toEqual([letter])
        library.games.drop([archiveOf(harbour)])
        await settle()
        expect(library.installed).toEqual([letter, harbour])
    })

    it('makes the progress a file for a while, and none for a game without progress', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        expect(library.games.progressFileUrl(letter.entry.id)).toBeNull()
        await library.games.pickLanguage(letter.entry, 'fr')
        const url = library.games.progressFileUrl(letter.entry.id)

        expect(JSON.parse(library.urls.made[0] ?? '')).toMatchObject({ language: 'fr' })
        await library.timers.pass(PROGRESS_FILE_KEPT_MILLISECONDS - 1)
        expect(library.urls.freed).toEqual([])
        await library.timers.pass(1)
        expect(library.urls.freed).toEqual([url])
    })
})

describe('the language picked for a game', () => {
    it('keeps the language picked for a game in its progress', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect((await library.saveStore.value.readProgress(letter.entry.id))?.language).toBe('fr')
        await library.games.show(letter.entry, 'gallery')
        expect(library.shown).toEqual([{ story: letter.story, view: 'gallery' }])
        expect(library.opened.at(-1)?.language).toBe('fr')
    })

    it('puts back the language before, and tells, when the progress cannot keep the one picked', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.games.pickLanguage(letter.entry, 'fr')
        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.resolve(false) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'en')
        expect(library.games.cards.value[0]?.language).toBe('fr')
        expect(library.games.problem.value).toEqual({ kind: 'progressNotWritten', gameName: 'The Letter' })
    })

    it('forgets the language picked for a game without progress when its writing is refused', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        library.saveStore.value = { ...library.saveStore.value, writeProgress: () => Promise.reject(new Error('storage blocked')) }
        await settle()
        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.games.progressByGame.value.has(letter.entry.id)).toBe(false)
        expect(library.games.cards.value[0]?.language).toBe('en')
        expect(library.games.problem.value).toEqual({ kind: 'progressNotWritten', gameName: 'The Letter' })
    })
})

describe('erasing and removing the library\'s games', () => {
    it('erases a game\'s data once the profile\'s PIN is entered', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { locked: true })

        await library.saveStore.value.writeProgress(letter.entry.id, letter.emptyProgress())
        library.games.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: false, progress: true })
        expect(await library.saveStore.value.readProgress(letter.entry.id)).not.toBeNull()
        library.pinDone(null)
        await settle()
        expect(await library.saveStore.value.readProgress(letter.entry.id)).toBeNull()
        expect(library.games.status.value).toEqual({ kind: 'erasedGameData', gameName: 'The Letter', erased: { saves: false, progress: true } })
        expect(library.games.confirming.value).toBeNull()
    })

    it('tells why a game\'s data could not be erased', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        library.saveStore.value = { ...library.saveStore.value, eraseGame: () => Promise.reject(new Error('storage blocked')) }
        await settle()
        library.games.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: true, progress: true })
        await settle()
        expect(library.games.problemText.value).toBe('storage blocked')
        expect(library.games.status.value).toBeNull()
        expect(library.games.confirming.value).toBeNull()
    })

    it('tells why a game could not be removed, and keeps it listed', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        library.library.remove = () => Promise.reject(new Error('folder locked'))
        library.games.ask(letter.entry.id, 'remove')
        await library.games.remove(letter.entry)
        expect(library.games.problemText.value).toBe('folder locked')
        expect(library.games.status.value).toBeNull()
        expect(library.games.entries.value).toEqual([letter.entry])
    })

    it('empties the library, and erases the saves only with the PIN', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { locked: true })

        await library.saveStore.value.write(letter.entry.id, 'auto', letter.save())
        library.games.askEraseAll(true)
        library.games.eraseAll(false)
        await settle()
        expect(library.games.entries.value).toEqual([])
        expect(library.games.isConfirmingErase.value).toBe(false)
        expect(library.games.status.value).toEqual({ kind: 'erasedAll', withSaves: false })
        library.games.eraseAll(true)
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).not.toBeNull()
        library.pinDone(null)
        await settle()
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).toBeNull()
        expect(describeLibraryStatus({ kind: 'erasedAll', withSaves: true }, { text, pin: messagesIn('en').pin, locale: 'en' })).toBe(text.erasedWithSaves)
    })

    it('tells what the PIN dialog did, clearing what went wrong', async () => {
        const library = await libraryOver([], { installed: [] })
        const outcome = { kind: 'pinSet', profileName: 'Sam' } as const

        await library.games.loadSave(textFile('notes.json', '[]'))
        library.games.tell(outcome)
        expect(library.games.status.value).toEqual({ kind: 'pin', outcome })
        expect(library.games.problem.value).toBeNull()
        library.games.tell(null)
        expect(library.games.status.value).toBeNull()
    })
})
