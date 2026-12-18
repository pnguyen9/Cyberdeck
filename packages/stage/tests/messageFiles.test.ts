import { describe, expect, it } from 'vitest'
import english from '../messages/en.json'

describe('the English message file', () => {
    it('describes every message, for whoever words it in another language', () => {
        const keys = Object.keys(english)
        const undescribed = keys.filter(key => !key.startsWith('@') && !keys.includes(`@${key}`))

        expect(undescribed).toEqual([])
    })
})
