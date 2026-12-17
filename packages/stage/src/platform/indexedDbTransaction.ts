/**
 * Runs requests in one transaction of the database, resolving with the last request's result once
 * the transaction is done. A failed transaction rejects with the browser's error, or with
 * `failure()` when the browser gives none.
 */
export function runTransaction<Result>(
    database: IDBDatabase,
    stores: string[],
    mode: IDBTransactionMode,
    makeRequest: (transaction: IDBTransaction) => IDBRequest<Result> | undefined,
    failure: () => Error,
): Promise<Result | undefined> {
    const transaction = database.transaction(stores, mode)
    const request = makeRequest(transaction)

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(request?.result)
        transaction.onerror = () => reject(transaction.error ?? failure())
        transaction.onabort = () => reject(transaction.error ?? failure())
    })
}

/** Runs requests in one transaction over the given stores: see `runTransaction`. */
export type TransactionRun = <Result>(
    stores: string[],
    mode: IDBTransactionMode,
    makeRequest: (transaction: IDBTransaction) => IDBRequest<Result> | undefined,
) => Promise<Result | undefined>

/**
 * Runs each transaction on the database `open` gives (see `databaseOpener`), rejecting with `failure()`
 * when the browser gives no error of its own.
 */
export function transactionRunner(open: () => Promise<IDBDatabase>, failure: () => Error): TransactionRun {
    return async (stores, mode, makeRequest) => runTransaction(await open(), stores, mode, makeRequest, failure)
}

/** The keys starting with that prefix, as one key range: the highest character closes it. */
export function keysStartingWith(prefix: string): IDBKeyRange {
    return IDBKeyRange.bound(prefix, `${prefix}\uffff`)
}
