import { ArchiveError, BackupError, DocxError, NodeEditError, type BackupProblem } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { archiveProblemText } from '@cyberdeck/stage/archiveMessages'
import { errorMessages, type ErrorMessages } from '../../i18n/errorMessages'

/** An error said in the author's language: its English message is what code and tests see. */
export class AuthorError extends Error {
    constructor(readonly describe: (messages: ErrorMessages) => string) {
        super(describe(errorMessages.en))
    }
}

/** Why a backup is refused, in the author's language. */
function backupText(problem: BackupProblem, text: ErrorMessages): string {
    switch (problem.code) {
        case 'notBackup':
            return text.notBackup
        case 'missingChapter':
            return text.backupMissingChapter(problem.path)
        case 'missingFile':
            return text.backupMissingFile(problem.fileName)
        case 'invalidJson':
            return text.backupInvalidJson(problem.path)
        case 'invalidDocument':
            return text.backupInvalidDocument(problem.path, problem.detail)
        case 'otherFolder':
            return text.backupOtherFolder
        case 'invalidIdentifier':
            return text.backupInvalidIdentifier(problem.identifier)
        case 'otherChapter':
            return text.backupOtherChapter(problem.path)
        case 'damagedFile':
            return text.backupDamagedFile(problem.fileName)
    }
}

/** What an error caught says to the author. */
export function errorText(error: unknown, locale: Locale): string {
    if (error instanceof AuthorError) {
        return error.describe(errorMessages[locale])
    }

    if (error instanceof BackupError) {
        return backupText(error.problem, errorMessages[locale])
    }

    if (error instanceof DocxError || error instanceof NodeEditError) {
        return errorMessages[locale][error.code]
    }

    if (error instanceof ArchiveError) {
        return archiveProblemText(error.problem, locale, 'Cyberdeck')
    }
    return error instanceof Error ? error.message : String(error)
}
