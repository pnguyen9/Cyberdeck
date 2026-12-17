import { afterEach, describe, expect, it } from 'vitest'
import { stopScopes } from '@cyberdeck/stage/testing'
import { libraryOver, someGame } from './libraryHarness'

afterEach(stopScopes)

describe('library screen', () => {
    it('opens a game on its map or on its gallery, as asked', async () => {
        const letter = someGame('The Letter')
        const library = await libraryOver([letter])

        await library.games.show(letter.entry, 'map')
        await library.games.show(letter.entry, 'gallery')
        expect(library.shown).toEqual([{ story: letter.story, view: 'map' }, { story: letter.story, view: 'gallery' }])
    })

    it('tells what the PIN dialog said in the games\' status line', async () => {
        const library = await libraryOver([someGame('The Letter')], { locked: true })

        expect(library.pin.hasPin.value).toBe(true)
        library.pin.choosePin()
        library.pinDialogs[0]?.('PIN removed.')
        expect(library.games.statusText.value).toBe('PIN removed.')
    })
})
