/** One of the site's IndexedDB databases. */
export interface DatabaseShape {
    name: string
    version: number
    /** Every store the database holds: opening an older version creates those it lacks, and keeps the others. */
    stores: readonly string[]
}

/** The errors an opening rejects with when the browser does not open the database. */
export interface OpeningFailures {
    /** The browser refused without giving its own error. */
    refused: () => Error
    /** Another tab holds an older version of the database open, so that it cannot change shape. */
    blocked: () => Error
}

/**
 * Opens the database on the first call and gives the same one to every call after. A refused or blocked
 * opening is forgotten, so that the next call tries again; a database a newer version asks to change
 * shape, from another tab, is closed and forgotten too.
 */
export function databaseOpener(
    factory: IDBFactory,
    shape: DatabaseShape,
    failures: OpeningFailures,
): () => Promise<IDBDatabase> {
    let opening: Promise<IDBDatabase> | null = null

    const open = (): Promise<IDBDatabase> => {
        const attempt = new Promise<IDBDatabase>((resolve, reject) => {
            const request = factory.open(shape.name, shape.version)
            let isRefused = false
            // Only this attempt is forgotten: a later one may already be under way.
            const forget = () => {
                if (opening === attempt) {
                    opening = null
                }
            }
            const refuse = (error: Error) => {
                isRefused = true
                forget()
                reject(error)
            }

            request.onupgradeneeded = () => {
                const database = request.result

                for (const store of shape.stores.filter(name => !database.objectStoreNames.contains(name))) {
                    database.createObjectStore(store)
                }
            }
            request.onblocked = () => refuse(failures.blocked())
            request.onsuccess = () => {
                const opened = request.result

                // Once the other tab let go, an opening already refused may still succeed: unused, it is closed.
                if (isRefused) {
                    opened.close()
                    return
                }
                opened.onversionchange = () => {
                    opened.close()
                    forget()
                }
                resolve(opened)
            }
            request.onerror = () => refuse(request.error ?? failures.refused())
        })

        return attempt
    }

    return () => opening ??= open()
}
