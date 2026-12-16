import { describe, expect, it } from 'vitest'
import { applyKeyUse, type KeyUse } from '../src/input/keyUse'

function eventAfter(use: KeyUse): string[] {
    const done: string[] = []

    applyKeyUse({ preventDefault: () => done.push('preventDefault'), stopPropagation: () => done.push('stopPropagation') }, use)
    return done
}

describe('a key\'s use', () => {
    it('leaves an unused key alone, cancels a used key\'s default, and keeps a kept key from spreading', () => {
        expect(eventAfter('unused')).toEqual([])
        expect(eventAfter('used')).toEqual(['preventDefault'])
        expect(eventAfter('kept')).toEqual(['preventDefault', 'stopPropagation'])
    })

    it('keeps a contained key from spreading, its default left to happen', () => {
        expect(eventAfter('contained')).toEqual(['stopPropagation'])
    })
})
