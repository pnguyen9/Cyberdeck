import { describe, expect, it } from 'vitest'
import { transactionRunner } from '../src/platform/indexedDbTransaction'

/** A transaction the test ends, recording the stores and mode it was opened over. */
class FakeTransaction {
    error: Error | null = null
    oncomplete: (() => void) | null = null
    onerror: (() => void) | null = null
    onabort: (() => void) | null = null
    constructor(readonly stores: string[], readonly mode: IDBTransactionMode) {}
}

function fakeDatabase() {
    const transactions: FakeTransaction[] = []
    let opens = 0
    const database = {
        transaction: (stores: string[], mode: IDBTransactionMode) => {
            const transaction = new FakeTransaction(stores, mode)

            transactions.push(transaction)
            return transaction
        },
    } as unknown as IDBDatabase
    const open = () => {
        opens++
        return Promise.resolve(database)
    }

    return { open, transactions, opens: () => opens }
}

/** Lets the runner open the database and start its transaction. */
const settled = () => new Promise(resolve => setTimeout(resolve))

describe('the transaction runner', () => {
    it('opens the database for each run, and resolves with the request’s result once the transaction completes', async () => {
        const { open, transactions, opens } = fakeDatabase()
        const run = transactionRunner(open, () => new Error('not stored'))
        const request = { result: 'read' } as IDBRequest<string>
        const running = run(['games'], 'readonly', () => request)

        await settled()
        const [transaction] = transactions

        expect([transaction?.stores, transaction?.mode, opens()]).toEqual([['games'], 'readonly', 1])
        transaction?.oncomplete?.()
        expect(await running).toBe('read')
    })

    it('rejects with the browser’s error, or with its own when the browser gives none', async () => {
        const { open, transactions } = fakeDatabase()
        const run = transactionRunner(open, () => new Error('not stored'))
        const failing = run(['games'], 'readwrite', () => undefined)
        const aborted = run(['games'], 'readwrite', () => undefined)

        await settled()
        const [first, second] = transactions

        if (first !== undefined) {
            first.error = new Error('quota')
            first.onerror?.()
        }
        second?.onabort?.()

        await expect(failing).rejects.toThrow('quota')
        await expect(aborted).rejects.toThrow('not stored')
    })
})
