import { ArchiveError } from '@cyberdeck/core'
import { wordsFor, type Locale } from '@cyberdeck/stage'
import { archiveProblemText } from '@cyberdeck/stage/archiveSentences'
import { AUTOSAVE_SLOT } from '@cyberdeck/stage/saveSlots'
import { LibraryBlockedError, LibraryNotStoredError } from '../model/gameLibrary'
import { ProfileFileError, type ProfileFileProblem } from '../model/profileFile'
import { ProfileFilesError, ProfilesNotKeptError } from '../model/profileStore'
import { messagesIn, type Messages } from './messages'

/** Why a profile file is refused, or cannot be made or imported. */
function profileFileMessage(problem: ProfileFileProblem, messages: Messages, locale: Locale): string {
    const text = messages.profile

    switch (problem.code) {
        case 'notProfile':
            return text.notProfileFile
        case 'isGame':
            return text.gameNotProfile({ addGame: messages.library.addGame })
        case 'newerFormat':
            return text.newerProfileFile
        case 'damaged':
            return text.damagedProfileFile
        case 'game':
            return text.gameInFile({ gameName: problem.gameName, error: describeError(problem.error, locale) })
        case 'tooLarge':
            return text.tooLarge({ gigabytes: Math.floor(problem.maximumSize / 1024 ** 3) })
        case 'saveNotWritten':
            return problem.slot === AUTOSAVE_SLOT
                ? text.autosaveNotWritten({ gameName: problem.gameName })
                : text.saveNotWritten({ gameName: problem.gameName, slot: problem.slot })
        case 'progressNotWritten':
            return text.progressNotWritten({ gameName: problem.gameName })
        case 'settingsNotWritten':
            return text.settingsNotWritten
        case 'pinNotWritten':
            return text.pinNotWritten
    }
}

/** An error as the player reads it: archives refused in their language, other errors by their message. */
export function describeError(error: unknown, locale: Locale): string {
    const messages = messagesIn(locale)

    if (error instanceof ArchiveError) {
        return archiveProblemText(error.problem, locale, 'Datajack')
    }

    if (error instanceof ProfileFileError) {
        return profileFileMessage(error.problem, messages, locale)
    }

    if (error instanceof LibraryBlockedError) {
        return messages.error.libraryBlocked
    }

    if (error instanceof LibraryNotStoredError) {
        return wordsFor(messages.error.libraryNotStored, error.code)
    }

    if (error instanceof ProfilesNotKeptError) {
        return messages.profile.profilesNotWritten
    }

    if (error instanceof ProfileFilesError) {
        return wordsFor(messages.error.profileFiles, error.code)
    }
    return error instanceof Error ? error.message : String(error)
}
