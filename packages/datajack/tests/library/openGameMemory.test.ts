import { describe, expect, it } from 'vitest'
import { createOpenGameMemory } from '../../src/library/openGameMemory'

describe('the game left open in each library', () => {
    it('is remembered for its profile alone, until forgotten', () => {
        const memory = createOpenGameMemory()

        expect(memory.get('me')).toBeNull()
        memory.remember('me', 'letter')
        memory.remember('you', 'knee-deep')
        memory.remember('me', 'pairs')
        expect([memory.get('me'), memory.get('you')]).toEqual(['pairs', 'knee-deep'])
        memory.forget('me')
        expect([memory.get('me'), memory.get('you')]).toEqual([null, 'knee-deep'])
    })
})
