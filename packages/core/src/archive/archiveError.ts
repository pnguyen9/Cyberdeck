/**
 * Why an archive is refused, for players to understand in their own language: the application
 * words each code, its parameters filled in. The ZIP reader is shared with Word documents and
 * project backups, which refuse a file for the same reasons.
 */
export type ArchiveProblem =
    | { code: 'notZip' }
    | { code: 'tooManyFiles'; fileCount: number }
    | { code: 'fileListCutShort' }
    | { code: 'damagedFile'; path: string }
    | { code: 'largerThanDeclared'; path: string }
    | { code: 'duplicateFile'; path: string }
    | { code: 'encryptedFile'; path: string }
    | { code: 'unknownCompression'; path: string }
    | { code: 'fileTooLarge'; path: string }
    /** A null path is a name that is not UTF-8. */
    | { code: 'invalidPath'; path: string | null }
    /** A file every game has is missing: the archive is something else. */
    | { code: 'notAGame'; path: string }
    | { code: 'missingFile'; path: string }
    | { code: 'invalidJson'; path: string }
    /** `detail` names the faulty field and what it should be, for whoever made the game. */
    | { code: 'invalidDocument'; path: string; detail: string }
    /** A document written in a format this player does not read yet: updating Datajack plays it. */
    | { code: 'newerFormat'; path: string; detail: string }
    | { code: 'otherChapter'; path: string }
    | { code: 'otherScene'; path: string }
    | { code: 'alteredFile'; path: string }
    | { code: 'newerPlayer' }

export type ArchiveProblemCode = ArchiveProblem['code']

/** An archive refused. Its message names the code, for code and tests; the applications word the problem. */
export class ArchiveError extends Error {
    constructor(readonly problem: ArchiveProblem) {
        super(`Archive refused: ${problem.code}`)
        this.name = 'ArchiveError'
    }

    get code(): ArchiveProblemCode {
        return this.problem.code
    }
}
