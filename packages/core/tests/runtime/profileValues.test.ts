import { describe, expect, it } from 'vitest'
import type { Counter, Decision } from '../../src/format/storyFormat'
import { ProfileValues } from '../../src/runtime/profileValues'

const decision = (id: string, lasting: boolean): Decision => ({
    id,
    name: id,
    multiple: false,
    values: [],
    ...(lasting ? { lasting: true } : {}),
})

const counter = (id: string, lasting: boolean): Counter => ({
    id,
    name: id,
    initial: 0,
    ...(lasting ? { lasting: true } : {}),
})

const profileOf = () => new ProfileValues({
    decisions: [decision('title', true), decision('door', false)],
    counters: [counter('runs', true), counter('gold', false)],
})

describe('ProfileValues', () => {
    it('starts with the memories and endings the profile brings', () => {
        const profile = profileOf()

        profile.useMemory({ memoryIds: ['met'], endingIds: ['good'] })

        expect(profile.isRemembered('met')).toBe(true)
        expect(profile.hasSeenEnding('good')).toBe(true)
        expect(profile.hasSeenEnding('bad')).toBe(false)
    })

    it('keeps a memory forgotten in the game among those the profile forgets, until remembered again', () => {
        const profile = profileOf()

        profile.useMemory({ memoryIds: ['met'], endingIds: [] })
        profile.forget('met')

        expect(profile.memoryIds).toEqual([])
        expect(profile.forgottenMemoryIds).toEqual(['met'])

        profile.remember('met')

        expect(profile.memoryIds).toEqual(['met'])
        expect(profile.forgottenMemoryIds).toEqual([])
    })

    it('adds the endings reached to those seen', () => {
        const profile = profileOf()

        profile.useMemory({ memoryIds: [], endingIds: ['good'] })
        profile.reachEnding('bad')

        expect(profile.endingIds).toEqual(['good', 'bad'])
    })

    it('changes memories and endings by hand', () => {
        const profile = profileOf()

        profile.change({ type: 'memory', memoryId: 'met', isHeld: true })
        profile.change({ type: 'ending', endingId: 'good', isHeld: true })

        expect(profile.memoryIds).toEqual(['met'])
        expect(profile.endingIds).toEqual(['good'])

        profile.change({ type: 'memory', memoryId: 'met', isHeld: false })
        profile.change({ type: 'ending', endingId: 'good', isHeld: false })

        expect(profile.memoryIds).toEqual([])
        expect(profile.forgottenMemoryIds).toEqual(['met'])
        expect(profile.endingIds).toEqual([])
    })

    it('keeps only the lasting decisions and counters', () => {
        const profile = profileOf()

        expect(profile.lastingOf({ decisions: { title: ['hero'], door: ['left'] }, counters: { runs: 3, gold: 50 } }))
            .toEqual({ decisions: { title: ['hero'] }, counters: { runs: 3 } })
    })

    it('starts a game from the lasting values kept, a copy each time', () => {
        const profile = profileOf()

        expect(profile.startingValues()).toEqual({ decisions: {}, counters: {} })

        profile.useLasting({ decisions: { title: ['hero'], door: ['left'] }, counters: { runs: 3, gold: 50 } })
        const first = profile.startingValues()
        const second = profile.startingValues()

        expect(second).toEqual({ decisions: { title: ['hero'] }, counters: { runs: 3 } })
        expect(second.counters).not.toBe(first.counters)
        expect(second.decisions).not.toBe(first.decisions)
    })
})
