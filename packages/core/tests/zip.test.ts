import { describe, expect, it } from 'vitest'
import { ArchiveError } from '../src/archive/archiveError'
import { readZip, writeZip } from '../src/archive/zip'
import { required } from '../src/shared/required'

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const MODIFIED_AT = new Date('2026-10-26T10:00:00Z')

async function readAll(bytes: Uint8Array<ArrayBuffer>, limits?: Parameters<typeof readZip>[1]) {
    const entries = readZip(bytes, limits)

    return Object.fromEntries(await Promise.all(entries.map(async entry => [entry.path, decoder.decode(await entry.read())] as const)))
}

/** The problem of the archive error `read` throws, or « accepted ». */
function refusalOf(read: () => unknown): unknown {
    try {
        read()
        return 'accepted'
    } catch (error) {
        return error instanceof ArchiveError ? error.problem : error
    }
}

/** Replaces every occurrence of a byte sequence, as a tampered archive would. */
function patch(bytes: Uint8Array<ArrayBuffer>, from: string, to: string): Uint8Array<ArrayBuffer> {
    const patched = bytes.slice()
    const pattern = encoder.encode(from)
    const replacement = encoder.encode(to)

    for (let index = 0; index + pattern.length <= patched.length; index++) {
        if (pattern.every((byte, offset) => patched[index + offset] === byte)) {
            patched.set(replacement, index)
        }
    }
    return patched
}

describe('ZIP archives', () => {
    it('reads back what it wrote, compressed or stored, with names in any script', async () => {
        const text = '— Marie: You came after all. '.repeat(200)
        const bytes = await writeZip([
            { path: 'game.json', bytes: encoder.encode(text), compress: true },
            { path: 'assets/élan-夜.txt', bytes: encoder.encode('stored'), compress: false },
        ], MODIFIED_AT)

        expect(bytes.length).toBeLessThan(text.length)
        expect(await readAll(bytes)).toEqual({ 'game.json': text, 'assets/élan-夜.txt': 'stored' })
    })

    it('writes the same bytes for the same content', async () => {
        const entries = [{ path: 'a.json', bytes: encoder.encode('{}'), compress: true }]

        expect(await writeZip(entries, MODIFIED_AT)).toEqual(await writeZip(entries, MODIFIED_AT))
    })

    it('writes entries given one at a time, as a generator yields them', async () => {
        // eslint-disable-next-line @typescript-eslint/require-await -- an async generator is what this test feeds writeZip
        async function* entries() {
            yield { path: 'a.txt', bytes: new TextEncoder().encode('first'), compress: true }
            yield { path: 'b.bin', bytes: new Uint8Array([1, 2, 3]), compress: false }
        }
        const read = readZip(await writeZip(entries(), new Date('2026-01-01')))

        expect(await Promise.all(read.map(async entry => [entry.path, [...(await entry.read())]]))).toEqual([
            ['a.txt', [...new TextEncoder().encode('first')]],
            ['b.bin', [1, 2, 3]],
        ])
    })

    it('refuses what is not a ZIP archive', () => {
        expect(refusalOf(() => readZip(encoder.encode('just some text')))).toEqual({ code: 'notZip' })
    })

    it('refuses paths that would climb out of their folder or be absolute', async () => {
        const tamperings = [
            ['aa/evil.json', '../evil.json'],
            ['xevil.json', '/evil.json'],
            ['a_b.json', 'a\\b.json'],
            ['C_evil.json', 'C:evil.json'],
        ]

        for (const [written, tampered] of tamperings) {
            const bytes = await writeZip([{ path: required(written), bytes: encoder.encode('{}'), compress: false }], MODIFIED_AT)

            expect(refusalOf(() => readZip(patch(bytes, required(written), required(tampered)))), tampered).toEqual({ code: 'invalidPath', path: tampered })
        }
    })

    it('refuses to write unsafe paths', async () => {
        await expect(writeZip([{ path: '../evil.json', bytes: new Uint8Array(), compress: false }], MODIFIED_AT)).rejects.toMatchObject({
            code: 'invalidPath',
        })
    })

    it('detects a damaged entry', async () => {
        const bytes = patch(
            await writeZip([{ path: 'a.json', bytes: encoder.encode('{"value":1}'), compress: false }], MODIFIED_AT),
            '"value":1',
            '"value":2',
        )

        await expect(readAll(bytes)).rejects.toMatchObject({ code: 'damagedFile', problem: { path: 'a.json' } })
    })

    it('stops inflating an entry that grows past the size it declares', async () => {
        const bytes = await writeZip([{ path: 'bomb.json', bytes: new Uint8Array(100_000), compress: true }], MODIFIED_AT)
        const lying = bytes.slice()
        const view = new DataView(lying.buffer)
        const centralDirectoryOffset = view.getUint32(lying.length - 6, true)

        view.setUint32(centralDirectoryOffset + 24, 1000, true)
        await expect(readAll(lying)).rejects.toMatchObject({ code: 'largerThanDeclared', problem: { path: 'bomb.json' } })
    })

    it('refuses an entry locked with a password, marked so in the file list or in its own header', async () => {
        const bytes = await writeZip([{ path: 'save.json', bytes: encoder.encode('{}'), compress: false }], MODIFIED_AT)
        const view = new DataView(bytes.buffer)
        const centralOffset = view.getUint32(bytes.length - 22 + 16, true)

        for (const flagsOffset of [centralOffset + 8, 6]) {
            const locked = bytes.slice()

            new DataView(locked.buffer).setUint16(flagsOffset, view.getUint16(flagsOffset, true) | 1, true)
            expect(refusalOf(() => readZip(locked))).toEqual({ code: 'encryptedFile', path: 'save.json' })
        }
    })

    it('refuses archives over the limits before inflating anything', async () => {
        const bytes = await writeZip([
            { path: 'a.json', bytes: new Uint8Array(5000), compress: true },
            { path: 'b.json', bytes: new Uint8Array(5000), compress: true },
        ], MODIFIED_AT)

        expect(refusalOf(() => readZip(bytes, { maximumEntries: 1, maximumEntrySize: 10_000, maximumTotalSize: 100_000 })))
            .toMatchObject({ code: 'tooManyFiles' })
        expect(refusalOf(() => readZip(bytes, { maximumEntries: 10, maximumEntrySize: 1000, maximumTotalSize: 100_000 })))
            .toMatchObject({ code: 'fileTooLarge' })
        expect(refusalOf(() => readZip(bytes, { maximumEntries: 10, maximumEntrySize: 10_000, maximumTotalSize: 8000 })))
            .toMatchObject({ code: 'fileTooLarge' })
    })
})
