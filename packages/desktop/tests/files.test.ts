import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkDocument, checkJsonObject, ignoreMissing, readFileOfEachFolder } from '../src/files.js'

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

    it('accepts only the document of the identifier given, of at most the length allowed', () => {
        expect(() => checkDocument('{"id":"x"}', 'x', 20)).not.toThrow()
        expect(() => checkDocument('{"id":"y"}', 'x', 20)).toThrow('Expected the document of x')
        expect(() => checkDocument('{"name":"x"}', 'x', 20)).toThrow('Expected the document of x')
        expect(() => checkDocument('{"id":"x"}', 'x', 5)).toThrow('Expected the document of x')
    })
})

describe('reading a file of each folder', () => {
    it('reads the file of each safely named folder that holds one', async () => {
        const root = await mkdtemp(join(tmpdir(), 'cyberdeck-each-folder-'))

        try {
            for (const folder of ['first', 'second', '.hidden', 'empty']) {
                await mkdir(join(root, folder))
            }
            await writeFile(join(root, 'first', 'game.json'), 'first text')
            await writeFile(join(root, 'second', 'game.json'), 'second text')
            await writeFile(join(root, '.hidden', 'game.json'), 'hidden text')
            await writeFile(join(root, 'game.json'), 'root text')

            expect((await readFileOfEachFolder(root, 'game.json')).sort()).toEqual(['first text', 'second text'])
        } finally {
            await rm(root, { recursive: true, force: true })
        }
    })

    it('finds nothing in a folder that does not exist', async () => {
        expect(await readFileOfEachFolder(join(tmpdir(), 'cyberdeck-no-such-folder', 'games'), 'game.json')).toEqual([])
    })
})
