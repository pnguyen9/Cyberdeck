import { describe, expect, it } from 'vitest'
import { createInvoke, parseDocument, type ChannelBridge } from '../src/invoke.js'

interface FakeChannels {
    readText: (path: string) => string
}

/** A bridge whose every call is handed to `answer`, with its channel and parameters. */
function bridgeThat(answer: (...call: unknown[]) => Promise<unknown>): ChannelBridge<FakeChannels> {
    return { invoke: answer } as unknown as ChannelBridge<FakeChannels>
}

describe('calling the main process', () => {
    it('gives back what the main process answered', async () => {
        const calls: unknown[][] = []
        const invoke = createInvoke(bridgeThat((...call) => {
            calls.push(call)
            return Promise.resolve('chapter one')
        }))

        expect(await invoke('readText', 'story.json')).toBe('chapter one')
        expect(calls).toEqual([['readText', 'story.json']])
    })

    it('drops the channel prefix Electron adds before the error', async () => {
        const invoke = createInvoke(bridgeThat(() => Promise.reject(new Error("Error invoking remote method 'readText': Error: disk full"))))

        await expect(invoke('readText', 'story.json')).rejects.toThrow(/^disk full$/)
    })

    it('drops the channel prefix when no error name follows it', async () => {
        const invoke = createInvoke(bridgeThat(() => Promise.reject(new Error("Error invoking remote method 'readText': disk full"))))

        await expect(invoke('readText', 'story.json')).rejects.toThrow(/^disk full$/)
    })

    it('throws the error made by the failure it is given in place of the main process\'s', async () => {
        class DiskError extends Error {}
        const invoke = createInvoke(bridgeThat(() => Promise.reject(new Error('ENOSPC: no space left on device'))), () => new DiskError('refused'))

        await expect(invoke('readText', 'story.json')).rejects.toThrow(DiskError)
    })

    it('rethrows something other than an error as its text', async () => {
        // Typed as an error for the lint rule only: what is thrown is a plain string.
        const notAnError = 'disk full' as unknown as Error
        const invoke = createInvoke(bridgeThat(() => Promise.reject(notAnError)))
        const failure: unknown = await invoke('readText', 'story.json').catch((error: unknown) => error)

        expect(failure).toBeInstanceOf(Error)
        expect((failure as Error).message).toBe('disk full')
    })
})

describe('a document sent as text', () => {
    it('is null when there is none', () => {
        expect(parseDocument(null)).toBeNull()
    })

    it('is null when it is not JSON', () => {
        expect(parseDocument('{ not json')).toBeNull()
    })

    it('is the value the JSON holds otherwise', () => {
        expect(parseDocument('{"title":"Night run","chapters":[1,2]}')).toEqual({ title: 'Night run', chapters: [1, 2] })
    })
})
