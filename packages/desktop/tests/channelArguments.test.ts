import { describe, expect, it } from 'vitest'
import { areChannelArguments } from '../src/channelArguments.js'

describe('the arguments a channel accepts', () => {
    it('are strings, null, bytes and lists of strings', () => {
        expect(areChannelArguments(['name', null, new Uint8Array([1, 2]), ['a', 'b'], []], 6)).toBe(true)
    })

    it('are exactly as many as the handler\'s parameters after the event', () => {
        expect(areChannelArguments([], 1)).toBe(true)
        expect(areChannelArguments(['one'], 1)).toBe(false)
        expect(areChannelArguments(['one'], 3)).toBe(false)
    })

    it('are none for a handler that leaves out the event', () => {
        expect(areChannelArguments([], 0)).toBe(true)
        expect(areChannelArguments(['one'], 0)).toBe(false)
    })

    it('are nothing else', () => {
        expect(areChannelArguments([1], 2)).toBe(false)
        expect(areChannelArguments([undefined], 2)).toBe(false)
        expect(areChannelArguments([{ path: '/etc' }], 2)).toBe(false)
        expect(areChannelArguments([['a', 1]], 2)).toBe(false)
        expect(areChannelArguments([new ArrayBuffer(2)], 2)).toBe(false)
        expect(areChannelArguments([() => 'call'], 2)).toBe(false)
    })
})
