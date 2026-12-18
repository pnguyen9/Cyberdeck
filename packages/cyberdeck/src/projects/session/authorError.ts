import { ArchiveError, BackupError, DocxError, NodeEditError, type BackupProblem } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { archiveProblemText } from '@cyberdeck/stage/archiveSentences'
import { messagesIn, type Messages } from '../../i18n/messages'

/** An error said in the author's language: its English message is what code and tests see. */
export class AuthorError extends Error {
    constructor(readonly describe: (messages: Messages['error']) => string) {
        super(describe(messagesIn('en').error))
    }
}

/** Why a backup is refused, in the author's language. */
function backupText(problem: BackupProblem, text: Messages['error']): string {
    switch (problem.code) {
        case 'notBackup':
            return text.notBackup
        case 'missingChapter':
            return text.backupMissingChapter({ path: problem.path })
        case 'missingFile':
            return text.backupMissingFile({ fileName: problem.fileName })
        case 'invalidJson':
            return text.backupInvalidJson({ path: problem.path })
        case 'invalidDocument':
            return text.backupInvalidDocument({ path: problem.path, detail: problem.detail })
        case 'otherFolder':
            return text.backupOtherFolder
        case 'invalidIdentifier':
            return text.backupInvalidIdentifier({ identifier: problem.identifier })
        case 'otherChapter':
            return text.backupOtherChapter({ path: problem.path })
        case 'damagedFile':
            return text.backupDamagedFile({ fileName: problem.fileName })
    }
}

/** What an error caught says to the author. */
export function errorText(error: unknown, locale: Locale): string {
    if (error instanceof AuthorError) {
        return error.describe(messagesIn(locale).error)
    }

    if (error instanceof BackupError) {
        return backupText(error.problem, messagesIn(locale).error)
    }

    if (error instanceof DocxError || error instanceof NodeEditError) {
        return messagesIn(locale).error[error.code]
    }

    if (error instanceof ArchiveError) {
        return archiveProblemText(error.problem, locale, 'Cyberdeck')
    }
    return error instanceof Error ? error.message : String(error)
}
