import { describe, expect, it } from 'vitest'
import { databaseOpener, type DatabaseShape, type OpeningFailures } from '../src/platform/indexedDbOpening'

class FakeDatabase {
    readonly stores: string[]
    isClosed = false
    onversionchange: (() => void) | null = null
    constructor(existingStores: readonly string[]) {
        this.stores = [...existingStores]
    }
    get objectStoreNames() {
        return { contains: (name: string) => this.stores.includes(name) }
    }
    createObjectStore(name: string) {
        this.stores.push(name)
    }
    close() {
        this.isClosed = true
    }
}

class FakeOpenRequest {
    result: FakeDatabase
    error: Error | null = null
    onupgradeneeded: (() => void) | null = null
    onsuccess: (() => void) | null = null
    onerror: (() => void) | null = null
    onblocked: (() => void) | null = null
    constructor(existingStores: readonly string[]) {
        this.result = new FakeDatabase(existingStores)
    }
    succeed({ upgrading }: { upgrading: boolean }) {
        if (upgrading) {
            this.onupgradeneeded?.()
        }
        this.onsuccess?.()
    }
    fail(error: Error | null) {
        this.error = error
        this.onerror?.()
    }
}

/** Opens nothing by itself: each test settles the requests made, in turn. */
class FakeFactory {
    readonly requests: FakeOpenRequest[] = []
    constructor(private readonly existingStores: readonly string[] = []) {}
    open() {
        const request = new FakeOpenRequest(this.existingStores)

        this.requests.push(request)
        return request
    }
    lastRequest(): FakeOpenRequest {
        const request = this.requests.at(-1)

        if (request === undefined) {
            throw new Error('Nothing was opened')
        }
        return request
    }
}

const SHAPE: DatabaseShape = { name: 'library', version: 2, stores: ['games', 'chapters', 'assets'] }
const FAILURES: OpeningFailures = { refused: () => new Error('refused'), blocked: () => new Error('blocked') }

function setUp(existingStores: readonly string[] = []) {
    const factory = new FakeFactory(existingStores)
    const open = databaseOpener(factory as unknown as IDBFactory, SHAPE, FAILURES)

    return { factory, open }
}

describe('databaseOpener', () => {
    it('creates the stores an older database lacks and keeps the others', async () => {
        const { factory, open } = setUp(['games'])
        const opening = open()

        factory.lastRequest().succeed({ upgrading: true })
        const database = await opening as unknown as FakeDatabase

        expect(database.stores).toEqual(['games', 'chapters', 'assets'])
    })

    it('opens once and gives the same database to every call', async () => {
        const { factory, open } = setUp()
        const first = open()

        factory.lastRequest().succeed({ upgrading: false })

        expect(await open()).toBe(await first)
        expect(factory.requests).toHaveLength(1)
    })

    it('rejects a refused opening with the browser\'s error, or its own, and tries again at the next call', async () => {
        const { factory, open } = setUp()
        const withBrowserError = open()

        factory.lastRequest().fail(new Error('quota'))
        await expect(withBrowserError).rejects.toThrow('quota')

        const withoutBrowserError = open()

        factory.lastRequest().fail(null)
        await expect(withoutBrowserError).rejects.toThrow('refused')

        const retried = open()

        factory.lastRequest().succeed({ upgrading: false })
        await expect(retried).resolves.toBeDefined()
        expect(factory.requests).toHaveLength(3)
    })

    it('rejects a blocked opening, closes it if it succeeds later, and tries again at the next call', async () => {
        const { factory, open } = setUp()
        const blocked = open()
        const blockedRequest = factory.lastRequest()

        blockedRequest.onblocked?.()
        await expect(blocked).rejects.toThrow('blocked')

        const retried = open()

        blockedRequest.succeed({ upgrading: false })
        expect(blockedRequest.result.isClosed).toBe(true)

        factory.lastRequest().succeed({ upgrading: false })
        expect(await retried).toBe(factory.lastRequest().result)
    })

    it('lets go of a database a newer version asks to change, and opens it again at the next call', async () => {
        const { factory, open } = setUp()
        const first = open()

        factory.lastRequest().succeed({ upgrading: false })
        const database = await first as unknown as FakeDatabase

        database.onversionchange?.()
        expect(database.isClosed).toBe(true)

        const reopened = open()

        factory.lastRequest().succeed({ upgrading: false })
        expect(await reopened).not.toBe(database)
        expect(factory.requests).toHaveLength(2)
    })
})
