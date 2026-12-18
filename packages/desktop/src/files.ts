/** Writing and reading files safely and checking names that become paths: what both desktop builds rely on. */
import { randomUUID } from 'node:crypto'
import { readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Identifiers that become folder and file names: nothing that could climb out of their folder. */
export const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/

/** Writes beside the target, then replaces it in one move: readers see the old file or the new one, never half of it. */
export async function writeAtomically(path: string, content: string | Uint8Array) {
    const temporaryPath = `${path}.${randomUUID()}.tmp`

    try {
        await writeFile(temporaryPath, content, { flush: true })
        await rename(temporaryPath, path)
    } catch (error) {
        await unlink(temporaryPath).catch(() => undefined)
        throw error
    }
}

export function isJsonObject(text: string, maximumLength: number): boolean {
    if (typeof text !== 'string' || text.length > maximumLength) {
        return false
    }

    try {
        const value: unknown = JSON.parse(text)

        return typeof value === 'object' && value !== null && !Array.isArray(value)
    } catch {
        return false
    }
}

/** Throws `message` unless the text is a JSON object of at most `maximumLength` characters. */
export function checkJsonObject(text: string, maximumLength: number, message = 'Expected a JSON object') {
    if (!isJsonObject(text, maximumLength)) {
        throw new Error(message)
    }
}

/** Refuses text that is not the JSON document of `id`: an object whose `id` is that one. */
export function checkDocument(text: string, id: string, maximumLength: number) {
    if (!isJsonObject(text, maximumLength) || (JSON.parse(text) as { id?: unknown }).id !== id) {
        throw new Error(`Expected the document of ${id}`)
    }
}

export function isFileError(error: unknown, code: string): boolean {
    return error instanceof Error && 'code' in error && error.code === code
}

/** For a removal's `.catch`: a file already gone is what was wanted; any other error is thrown again. */
export function ignoreMissing(error: unknown) {
    if (!isFileError(error, 'ENOENT')) {
        throw error
    }
}

/** The identifier, checked to be a safe folder or file name; `kind` names it in the error. */
export function checkedSegment(identifier: string, kind: string): string {
    if (typeof identifier !== 'string' || !SAFE_SEGMENT.test(identifier)) {
        throw new Error(`Invalid ${kind} identifier ${JSON.stringify(identifier)}`)
    }
    return identifier
}

/** The file's text, or null when there is no such file. */
export async function readOptional(path: string): Promise<string | null> {
    try {
        return await readFile(path, 'utf8')
    } catch (error) {
        if (isFileError(error, 'ENOENT')) {
            return null
        }
        throw error
    }
}

/**
 * The file named `fileName` in each folder of `root` whose name is a safe segment, for the folders that hold one, in the
 * order the folders are listed. A root that cannot be listed has none.
 */
export async function readFileOfEachFolder(root: string, fileName: string): Promise<string[]> {
    const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
    const texts: string[] = []

    for (const folder of entries.filter(entry => entry.isDirectory() && SAFE_SEGMENT.test(entry.name))) {
        const text = await readOptional(join(root, folder.name, fileName))

        if (text !== null) {
            texts.push(text)
        }
    }
    return texts
}
