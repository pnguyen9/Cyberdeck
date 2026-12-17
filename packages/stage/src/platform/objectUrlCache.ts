/** Makes and revokes object URLs: the browser's `URL`, or a fake in tests. */
export interface ObjectUrls {
    createObjectURL: (blob: Blob) => string
    revokeObjectURL: (url: string) => void
}

/**
 * The object URLs of stored files, one per key, made on the first ask and kept until forgotten.
 * A file that is not stored gets `` as its URL, kept the same way.
 */
export function createObjectUrlCache(objectUrls: ObjectUrls = URL) {
    const urls = new Map<string, string>()

    /** Revokes the key's URL, so that the next ask reads the file again. */
    function forget(key: string) {
        const url = urls.get(key)

        if (url !== undefined) {
            objectUrls.revokeObjectURL(url)
            urls.delete(key)
        }
    }

    return {
        /** The key's URL, made from the blob `read` gives the first time; a read that throws leaves nothing kept. */
        async urlOf(key: string, read: () => Promise<Blob | null>): Promise<string> {
            const known = urls.get(key)

            if (known !== undefined) {
                return known
            }
            const blob = await read()
            const url = blob === null ? '' : objectUrls.createObjectURL(blob)

            urls.set(key, url)
            return url
        },
        forget,
        /** Forgets every key starting with that prefix. */
        forgetStartingWith(prefix: string) {
            [...urls.keys()].filter(key => key.startsWith(prefix)).forEach(forget)
        },
    }
}

export type ObjectUrlCache = ReturnType<typeof createObjectUrlCache>
