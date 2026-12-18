import { ArchiveError } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { archiveProblemText } from '@cyberdeck/stage/archiveMessages'
import { LibraryBlockedError, LibraryNotStoredError, type LibraryNotStoredCode } from '../model/gameLibrary'
import { ProfileFileError, type ProfileFileProblem } from '../model/profileFile'
import { ProfileFilesError, ProfilesNotKeptError, type ProfileFilesCode } from '../model/profileStore'
import { libraryMessages } from './libraryMessages'
import { profileMessages } from './profileMessages'

/** Another Datajack tab, from before the library changed shape, keeps it from opening. */
const libraryBlockedMessages: Readonly<Record<Locale, string>> = {
    en: 'Datajack is open in another tab or window, which keeps the library from opening. Close the other Datajack tabs or windows, then reload this page.',
    fr: 'Datajack est ouvert dans un autre onglet ou une autre fenêtre, ce qui empêche d’ouvrir la bibliothèque. Fermez les autres onglets ou fenêtres de Datajack, puis rechargez cette page.',
}

/** The browser's storage refused the library, or the browser or the disk refused a change to it or a read of it. */
const libraryNotStoredMessages: Readonly<Record<Locale, Readonly<Record<LibraryNotStoredCode, string>>>> = {
    en: {
        refused: 'The browser refused to store games',
        notStored: 'The game could not be stored',
        notRead: 'The library could not be read',
    },
    fr: {
        refused: 'Le navigateur a refusé d’enregistrer les jeux',
        notStored: 'Le jeu n’a pas pu être enregistré',
        notRead: 'La bibliothèque n’a pas pu être lue',
    },
}

/** The desktop could not read the profiles or saves, choose a folder, or write or erase saves. */
const profileFilesMessages: Readonly<Record<Locale, Readonly<Record<ProfileFilesCode, string>>>> = {
    en: {
        profilesNotRead: 'The profiles could not be read',
        folderNotChosen: 'The folder could not be chosen',
        savesNotRead: 'The saves could not be read',
        savesNotWritten: 'The save could not be written',
        savesNotErased: 'The saves could not be erased',
    },
    fr: {
        profilesNotRead: 'Les profils n’ont pas pu être lus',
        folderNotChosen: 'Le dossier n’a pas pu être choisi',
        savesNotRead: 'Les sauvegardes n’ont pas pu être lues',
        savesNotWritten: 'La sauvegarde n’a pas pu être écrite',
        savesNotErased: 'Les sauvegardes n’ont pas pu être effacées',
    },
}

/** Why a profile file is refused, or cannot be made or imported. */
function profileFileMessage(problem: ProfileFileProblem, locale: Locale): string {
    const text = profileMessages[locale]

    switch (problem.code) {
        case 'notProfile':
            return text.notProfileFile
        case 'isGame':
            return text.gameNotProfile(libraryMessages[locale].addGame)
        case 'newerFormat':
            return text.newerProfileFile
        case 'damaged':
            return text.damagedProfileFile
        case 'game':
            return text.gameInFile(problem.gameName, describeError(problem.error, locale))
        case 'tooLarge':
            return text.tooLarge(Math.floor(problem.maximumSize / 1024 ** 3))
        case 'saveNotWritten':
            return text.saveNotWritten(problem.gameName, problem.slot)
        case 'progressNotWritten':
            return text.progressNotWritten(problem.gameName)
        case 'settingsNotWritten':
            return text.settingsNotWritten
        case 'pinNotWritten':
            return text.pinNotWritten
    }
}

/** An error as the player reads it: archives refused in their language, other errors by their message. */
export function describeError(error: unknown, locale: Locale): string {
    if (error instanceof ArchiveError) {
        return archiveProblemText(error.problem, locale, 'Datajack')
    }

    if (error instanceof ProfileFileError) {
        return profileFileMessage(error.problem, locale)
    }

    if (error instanceof LibraryBlockedError) {
        return libraryBlockedMessages[locale]
    }

    if (error instanceof LibraryNotStoredError) {
        return libraryNotStoredMessages[locale][error.code]
    }

    if (error instanceof ProfilesNotKeptError) {
        return profileMessages[locale].profilesNotWritten
    }

    if (error instanceof ProfileFilesError) {
        return profileFilesMessages[locale][error.code]
    }
    return error instanceof Error ? error.message : String(error)
}
