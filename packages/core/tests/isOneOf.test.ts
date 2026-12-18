import { describe, expect, it } from 'vitest'
import { isOneOf } from '../src/shared/isOneOf'

const COLOURS = ['red', 'green'] as const

describe('isOneOf', () => {
    it('finds a value of the list, and no other value or type', () => {
        expect([isOneOf(COLOURS, 'red'), isOneOf(COLOURS, 'blue'), isOneOf(COLOURS, 1), isOneOf(COLOURS, null)]).toEqual([
            true,
            false,
            false,
            false,
        ])
    })

    it('narrows the value to the list\'s type', () => {
        const value: unknown = 'green'
        const colour: typeof COLOURS[number] | null = isOneOf(COLOURS, value) ? value : null

        expect(colour).toBe('green')
    })
})
