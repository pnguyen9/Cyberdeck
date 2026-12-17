import { describe, expect, it } from 'vitest'
import { assetArchivePath, safeFileName } from '../../src/archive/assetPaths'
import { namedProject } from '../namedProject'

describe('a safe file name', () => {
    it('drops the characters Windows refuses and control characters', () => {
        expect(safeFileName('a<b>c:d"e/f\\g|h?i*j\u0007k')).toBe('abcdefghijk')
    })

    it('loses the dots and spaces it ends with', () => {
        expect(safeFileName('  Rooftop. . ')).toBe('Rooftop')
        expect(safeFileName('v1.2...')).toBe('v1.2')
    })

    it('gets an underscore after a name Windows reserves, whatever its case', () => {
        expect(safeFileName('con')).toBe('con_')
        expect(safeFileName('LPT1')).toBe('LPT1_')
        expect(safeFileName('console')).toBe('console')
    })

    it('is the fallback when nothing of the name is left', () => {
        expect(safeFileName('')).toBe('file')
        expect(safeFileName('<>:*?')).toBe('file')
        expect(safeFileName(' . ', 'story')).toBe('story')
    })
})

describe('the archive path of an asset', () => {
    it('names a character folder after the character, without the characters a path cannot hold', () => {
        const project = namedProject()
        const withPicture = {
            ...project,
            characters: [{ id: 'ana', name: 'Ana/Bo', expressions: [{ id: 'smile', name: 'smile', assetId: 'file-smile' }], drawnFacing: null }],
        }

        expect(assetArchivePath(withPicture, 'file-smile', 'png', new Set())).toBe('assets/characters/AnaBo/smile.png')
    })
})
