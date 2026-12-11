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
