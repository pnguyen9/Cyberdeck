import { DocumentError } from '../format/documentChecks'
import type { ZipEntry } from './zip'

/** An archive's files, by path. */
export type ArchiveEntries = ReadonlyMap<string, ZipEntry>

/**
 * Why a document of an archive is refused: the file is missing, it is not JSON, or it is not the
 * document expected, `error` naming the faulty field.
 */
export type DocumentFault =
    | { code: 'missing' }
    | { code: 'invalidJson' }
    | { code: 'invalidDocument'; error: DocumentError }

/**
 * The document at `path`, read as JSON and checked by `check`. A fault throws the error `refuse`
 * gives for it, so that each kind of archive words it its own way; any other error from `check`
 * passes through.
 */
export async function readArchiveDocument<Document>(
    entries: ArchiveEntries,
    path: string,
    check: (value: unknown) => Document,
    refuse: (fault: DocumentFault) => Error,
): Promise<Document> {
    const entry = entries.get(path)

    if (entry === undefined) {
        throw refuse({ code: 'missing' })
    }
    let value: unknown

    try {
        value = JSON.parse(new TextDecoder().decode(await entry.read()))
    } catch (error) {
        throw error instanceof SyntaxError ? refuse({ code: 'invalidJson' }) : error
    }

    try {
        return check(value)
    } catch (error) {
        throw error instanceof DocumentError ? refuse({ code: 'invalidDocument', error }) : error
    }
}
