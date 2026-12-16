import { describe, expect, it } from 'vitest'
import { checkJsonObject, ignoreMissing } from '../src/files.js'

/** A file system error as Node gives it, with its code. */
function fileError(code: string) {
    return Object.assign(new Error(code), { code })
}

describe('checking files', () => {
    it('passes over a file already gone, and throws any other error again', () => {
        expect(() => ignoreMissing(fileError('ENOENT'))).not.toThrow()
        expect(() => ignoreMissing(fileError('EACCES'))).toThrow('EACCES')
        expect(() => ignoreMissing('not an error')).toThrow()
    })

    it('accepts a JSON object of at most the length allowed, and words the refusal', () => {
        expect(() => checkJsonObject('{"id":"x"}', 20)).not.toThrow()
        expect(() => checkJsonObject('[1]', 20)).toThrow('Expected a JSON object')
        expect(() => checkJsonObject('{"id":"x"}', 5)).toThrow('Expected a JSON object')
        expect(() => checkJsonObject('{', 20, 'A save must be a JSON object')).toThrow('A save must be a JSON object')
    })
})
