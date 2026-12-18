import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const english = JSON.parse(readFileSync(new URL('../../messages/en.json', import.meta.url), 'utf8')) as Record<string, string>

describe('the English message file', () => {
    it('describes every message, for whoever words it in another language', () => {
        const keys = Object.keys(english)
        const undescribed = keys.filter(key => !key.startsWith('@') && !keys.includes(`@${key}`))

        expect(undescribed).toEqual([])
    })
})
