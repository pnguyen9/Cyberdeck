import { describe, expect, it } from 'vitest'
import { joinSentences } from '../../src/i18n/joinSentences'

describe('joinSentences', () => {
    it('puts a space between whole sentences and leaves out those empty', () => {
        expect(joinSentences(['One.', '', 'Two.'])).toBe('One. Two.')
        expect(joinSentences(['', ''])).toBe('')
    })
})
