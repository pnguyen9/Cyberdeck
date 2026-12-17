/**
 * Values kept in a `Storage` (`localStorage` in the browser). Storage can be missing, refuse access
 * or be full: reads then find nothing and writes report failure, without breaking the page.
 */

/** The text kept under the key, or null when there is none or storage refuses. */
export function readStoredText(getStorage: () => Pick<Storage, 'getItem'>, key: string): string | null {
    try {
        return getStorage().getItem(key)
    } catch {
        return null
    }
}

/** Keeps the text under the key. False when storage refuses it. */
export function writeStoredText(getStorage: () => Pick<Storage, 'setItem'>, key: string, text: string): boolean {
    try {
        getStorage().setItem(key, text)
        return true
    } catch {
        return false
    }
}

/** The value kept as JSON under the key, or null when there is none, storage refuses or the text is not JSON. */
export function readStoredJson(getStorage: () => Pick<Storage, 'getItem'>, key: string): unknown {
    const text = readStoredText(getStorage, key)

    if (text === null) {
        return null
    }

    try {
        return JSON.parse(text)
    } catch {
        return null
    }
}

/** Keeps the value as JSON under the key. False when storage refuses it. */
export function writeStoredJson(getStorage: () => Pick<Storage, 'setItem'>, key: string, value: unknown): boolean {
    return writeStoredText(getStorage, key, JSON.stringify(value))
}

/** Removes what is kept under the key. Storage refusing has nothing it lets us remove. */
export function removeStored(getStorage: () => Pick<Storage, 'removeItem'>, key: string) {
    try {
        getStorage().removeItem(key)
    } catch {
        // Storage refused: nothing was kept there to remove.
    }
}

/** The keys of a `Storage` starting with the prefix. */
export function storageKeysStartingWith(storage: Pick<Storage, 'key' | 'length'>, prefix: string): string[] {
    return Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter((key): key is string => key?.startsWith(prefix) ?? false)
}

/** Removes everything kept under keys starting with the prefix. Storage refusing has nothing it lets us remove. */
export function removeStoredStartingWith(getStorage: () => Pick<Storage, 'removeItem' | 'key' | 'length'>, prefix: string) {
    try {
        const storage = getStorage()

        storageKeysStartingWith(storage, prefix).forEach(key => storage.removeItem(key))
    } catch {
        // Storage refused: nothing was kept there to remove.
    }
}
