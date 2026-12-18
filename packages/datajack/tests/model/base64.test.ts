import { describe, expect, it } from 'vitest'
import { fromBase64, toBase64 } from '../../src/model/base64'

describe('Base64', () => {
    it('writes bytes as the browsers\' btoa does, padded to four characters', () => {
        expect(toBase64(new Uint8Array([]))).toBe('')
        expect(toBase64(new Uint8Array([0x66]))).toBe('Zg==')
        expect(toBase64(new Uint8Array([0x66, 0x6f]))).toBe('Zm8=')
        expect(toBase64(new Uint8Array([0x66, 0x6f, 0x6f]))).toBe('Zm9v')
        expect(toBase64(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]))).toBe('AAECAwQFBgcICQoLDA0ODw==')
        expect(toBase64(new Uint8Array([0xfb, 0xff, 0xbf]))).toBe('+/+/')
    })

    it('reads back every byte it writes', () => {
        const allBytes = Uint8Array.from({ length: 256 }, (_, byteIndex) => byteIndex)

        expect(fromBase64(toBase64(allBytes))).toEqual(allBytes)
        expect(Array.from(fromBase64('Zm8='))).toEqual([0x66, 0x6f])
        expect(fromBase64('')).toEqual(new Uint8Array([]))
    })

    it('refuses text outside the alphabet, cut short or wrongly padded', () => {
        expect(() => fromBase64('%%%%')).toThrow(SyntaxError)
        expect(() => fromBase64('Zm8')).toThrow(SyntaxError)
        expect(() => fromBase64('Z===')).toThrow(SyntaxError)
        expect(() => fromBase64('Zm=v')).toThrow(SyntaxError)
    })
})
