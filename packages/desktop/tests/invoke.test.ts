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
        }), () => new Error('Not expected'))

        expect(await invoke('readText', 'story.json')).toBe('chapter one')
        expect(calls).toEqual([['readText', 'story.json']])
    })

    it('throws the error made by the failure it is given, keeping the main process\'s as its cause', async () => {
        class DiskError extends Error {}
        const refusal = new Error("Error invoking remote method 'readText': Error: ENOSPC: no space left on device")
        const invoke = createInvoke(bridgeThat(() => Promise.reject(refusal)), () => new DiskError('refused'))
        const failure: unknown = await invoke('readText', 'story.json').catch((error: unknown) => error)

        expect(failure).toBeInstanceOf(DiskError)
        expect((failure as DiskError).cause).toBe(refusal)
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
