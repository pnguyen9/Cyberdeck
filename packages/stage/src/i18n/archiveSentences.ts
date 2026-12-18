/**
 * Why an archive is refused, picked among whole messages by the problem's code. The applications import it through
 * `@cyberdeck/stage/archiveSentences`, Cyberdeck for an author's archive and Datajack for a player's.
 */

import type { ArchiveProblem } from '@cyberdeck/core'
import type { Locale } from './locale'
import { messagesIn } from './messages'

/** Why an archive is refused, in the reader's language, naming `app`, the application that read it. */
export function archiveProblemText(problem: ArchiveProblem, locale: Locale, app: string): string {
    const text = messagesIn(locale).archive

    switch (problem.code) {
        case 'notZip':
            return text.notZip
        case 'tooManyFiles':
            return text.tooManyFiles({ fileCount: problem.fileCount })
        case 'fileListCutShort':
            return text.fileListCutShort
        case 'damagedFile':
            return text.damagedFile({ path: problem.path })
        case 'largerThanDeclared':
            return text.largerThanDeclared({ path: problem.path })
        case 'duplicateFile':
            return text.duplicateFile({ path: problem.path })
        case 'encryptedFile':
            return text.lockedZip({ app })
        case 'unknownCompression':
            return text.unknownCompression({ path: problem.path, app })
        case 'fileTooLarge':
            return text.fileTooLarge({ path: problem.path })
        case 'invalidPath':
            return problem.path === null ? text.pathNotUtf8 : text.invalidPath({ path: JSON.stringify(problem.path) })
        case 'notAGame':
            return text.notAGame({ path: problem.path })
        case 'missingFile':
            return text.missingFile({ path: problem.path })
        case 'invalidJson':
            return text.invalidJson({ path: problem.path })
        case 'invalidDocument':
            return text.invalidDocument({ path: problem.path, detail: problem.detail })
        case 'newerFormat':
            return text.newerFormat({ path: problem.path, detail: problem.detail, app })
        case 'otherChapter':
            return text.otherChapter({ path: problem.path })
        case 'otherScene':
            return text.otherScene({ path: problem.path })
        case 'alteredFile':
            return text.alteredFile({ path: problem.path })
        case 'newerPlayer':
            return text.newerPlayer({ app })
    }
}
