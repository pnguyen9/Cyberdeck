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
