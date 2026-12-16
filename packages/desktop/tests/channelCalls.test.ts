import { describe, expect, it } from 'vitest'
import { checkCall, createPickedFolders } from '../src/channelCalls.js'

const PAGE_ORIGIN = 'datajack://app'

describe('folders picked in the system dialog', () => {
    it('are the only ones accepted', () => {
        const pickedFolders = createPickedFolders()

        pickedFolders.add('/home/player/Saves')
        expect(pickedFolders.checked('/home/player/Saves')).toBe('/home/player/Saves')
        expect(() => pickedFolders.checked('/home/player')).toThrow('This folder was not picked in the system dialog')
        expect(() => pickedFolders.checked('/home/player/Saves/..')).toThrow('not picked')
    })

    it('are remembered by each registry alone', () => {
        const pickedFolders = createPickedFolders()

        createPickedFolders().add('/etc')
        expect(() => pickedFolders.checked('/etc')).toThrow('not picked')
    })
})

describe('a call from the page', () => {
    const call = { channel: 'saves:read', origin: PAGE_ORIGIN, parameters: ['profile', 'game', 'slot'], arity: 4 }

    it('passes from the application page with the arguments its handler takes', () => {
        expect(() => checkCall(call, PAGE_ORIGIN)).not.toThrow()
    })

    it('is refused from any other origin, or an unknown one', () => {
        expect(() => checkCall({ ...call, origin: 'https://example.com' }, PAGE_ORIGIN)).toThrow('Only the application page may call the desktop')
        expect(() => checkCall({ ...call, origin: undefined }, PAGE_ORIGIN)).toThrow('Only the application page')
    })

    it('is refused with other arguments, naming the channel', () => {
        expect(() => checkCall({ ...call, parameters: ['profile', 'game'] }, PAGE_ORIGIN)).toThrow('Invalid arguments for saves:read')
        expect(() => checkCall({ ...call, parameters: ['profile', 'game', 3] }, PAGE_ORIGIN)).toThrow('Invalid arguments')
    })

    it('is checked for its origin before its arguments', () => {
        expect(() => checkCall({ ...call, origin: 'file://', parameters: [] }, PAGE_ORIGIN)).toThrow('Only the application page')
    })
})
