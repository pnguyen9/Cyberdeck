import { afterEach, describe, expect, it } from 'vitest'
import { stopScopes } from '@cyberdeck/stage/testing'
import { archiveOf, libraryOver, ME, settle, someGame, textFile } from './libraryHarness'

afterEach(stopScopes)

describe('library screen', () => {
    it('opens a game on its map or on its gallery, as asked', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.games.show(letter.entry, 'map')
        await library.games.show(letter.entry, 'gallery')
        expect(library.shown).toEqual([{ story: letter.story, view: 'map' }, { story: letter.story, view: 'gallery' }])
    })

    it('tells what the PIN dialog did in the games\' status line, and reads the PIN again', async () => {
        const library = await libraryOver([someGame('The Letter')], { locked: true })

        expect(library.pin.hasPin.value).toBe(true)
        library.pin.choosePin()
        expect(library.pinAsked.value).toMatchObject({ profile: { id: ME, name: 'Sam' }, purpose: 'manage' })
        library.lockedIds.delete(ME)
        library.pinDone({ kind: 'pinRemoved', profileName: 'Sam' })
        expect(library.pinAsked.value).toBeNull()
        expect(library.pin.hasPin.value).toBe(false)
        expect(library.status.statusText.value).toBe('Sam’s PIN was removed.')
    })

    it('asks a locked profile for its PIN before erasing a game\'s data, and erases nothing when the dialog is closed', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { locked: true })

        await library.saveStore.value.writeProgress(letter.entry.id, letter.emptyProgress())
        library.questions.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: false, progress: true })
        expect(library.pinAsked.value).toMatchObject({ profile: { id: ME, name: 'Sam' }, purpose: 'confirm' })
        library.pinClosed()
        await settle()
        expect(library.pinAsked.value).toBeNull()
        expect(await library.saveStore.value.readProgress(letter.entry.id)).not.toBeNull()
    })

    it('asks a locked profile for its PIN before erasing the saves of every game', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { locked: true })

        await library.saveStore.value.write(letter.entry.id, 'auto', letter.save())
        library.questions.askEraseAll(true)
        library.games.eraseAll(true)
        expect(library.pinAsked.value).toMatchObject({ purpose: 'confirm' })
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).not.toBeNull()
        library.pinDone(null)
        await settle()
        expect(library.pinAsked.value).toBeNull()
        expect(await library.saveStore.value.read(letter.entry.id, 'auto')).toBeNull()
    })

    it('erases at once, without asking, for a profile without a PIN', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.saveStore.value.writeProgress(letter.entry.id, letter.emptyProgress())
        library.questions.ask(letter.entry.id, 'erase')
        library.games.eraseGameData(letter.entry, { saves: false, progress: true })
        await settle()
        expect(library.pinAsked.value).toBeNull()
        expect(await library.saveStore.value.readProgress(letter.entry.id)).toBeNull()
    })

    it('installs into the games listed, plays the saves loaded in their language, and offers the progress the games keep', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter], { installed: [] })

        await library.files.install([archiveOf(letter)])
        expect(library.games.entries.value).toEqual([letter.entry])
        const save = letter.save('fr')

        await library.files.loadSave(textFile('save.json', JSON.stringify(save)))
        expect(library.played).toEqual([{ story: letter.story, resumeFrom: save }])
        expect(library.opened.at(-1)?.language).toBe('fr')
        await library.games.pickLanguage(letter.entry, 'fr')
        expect(library.files.progressFileUrl(letter.entry.id)).not.toBeNull()
    })
})
