import type { ArchiveProblem } from '@cyberdeck/core'
import type { Locale } from './locale'

/** A document in a newer format: the French names the application to update, the English gives the detail alone. */
const englishNewerFormat: (path: string, detail: string, app: string) => string = (path, detail) => `${path} is invalid: ${detail}`

/** Why an archive is refused. `app` is the application reading it: Cyberdeck or Datajack. */
const en = {
    notZip: 'This file is not a ZIP archive',
    tooManyFiles: (fileCount: number) => `The archive holds too many files (${String(fileCount)})`,
    fileListCutShort: 'The archive is damaged: its file list is cut short',
    damagedFile: (path: string) => `The archive is damaged at ${path}`,
    largerThanDeclared: (path: string) => `${path} is larger than it declares`,
    duplicateFile: (path: string) => `The archive holds ${path} twice`,
    /** The application does not unlock zips, so it says how to give it one it reads, whatever the file is meant to be. */
    lockedZip: (app: string) =>
        `This file is locked with a password, which ${app} cannot open. Unzip it with its password, zip what it holds again without one, then use that new file.`,
    unknownCompression: (path: string, app: string) => `${path} uses a compression method ${app} does not read`,
    fileTooLarge: (path: string) => `${path} is too large`,
    pathNotUtf8: 'Invalid path in archive: not UTF-8',
    invalidPath: (path: string) => `Invalid path in archive: ${JSON.stringify(path)}`,
    notAGame: (path: string, app: string) => `This archive has no ${path}: it is not a ${app} game`,
    missingFile: (path: string) => `This archive has no ${path}`,
    invalidJson: (path: string) => `${path} is not valid JSON`,
    invalidDocument: (path: string, detail: string) => `${path} is invalid: ${detail}`,
    newerFormat: englishNewerFormat,
    otherChapter: (path: string) => `${path} holds another chapter`,
    otherScene: (path: string) => `${path} holds another scene`,
    alteredFile: (path: string) => `${path} is not the file the game was exported with: the archive was altered or damaged`,
    newerPlayer: (app: string) => `This game was made for a newer ${app}: download the latest one`,
}

type ArchiveMessages = typeof en

const fr: ArchiveMessages = {
    notZip: 'Ce fichier n’est pas une archive ZIP',
    tooManyFiles: fileCount => `L’archive contient trop de fichiers (${String(fileCount)})`,
    fileListCutShort: 'L’archive est endommagée\u00a0: sa liste de fichiers est incomplète',
    damagedFile: path => `L’archive est endommagée\u00a0: ${path} est illisible`,
    largerThanDeclared: path => `${path} dépasse la taille annoncée`,
    duplicateFile: path => `L’archive contient deux fois ${path}`,
    lockedZip: app =>
        `Ce fichier est protégé par un mot de passe, que ${app} ne sait pas ouvrir. Décompressez-le avec son mot de passe, compressez de nouveau son contenu sans mot de passe, puis utilisez ce nouveau fichier.`,
    unknownCompression: (path, app) => `${path} utilise une méthode de compression que ${app} ne sait pas lire`,
    fileTooLarge: path => `${path} est trop volumineux`,
    pathNotUtf8: 'Chemin invalide dans l’archive\u00a0: il n’est pas encodé en UTF-8',
    invalidPath: path => `Chemin invalide dans l’archive\u00a0: ${JSON.stringify(path)}`,
    notAGame: (path, app) => `Cette archive ne contient pas ${path}\u00a0: ce n’est pas un jeu ${app}`,
    missingFile: path => `Cette archive ne contient pas ${path}`,
    invalidJson: path => `${path} n’est pas un JSON valide`,
    invalidDocument: (path, detail) => `${path} n’est pas valide (${detail})`,
    newerFormat: (path, detail, app) =>
        `Ce jeu nécessite une version plus récente de ${app}\u00a0: téléchargez la dernière version (${path}\u00a0: ${detail})`,
    otherChapter: path => `${path} contient un autre chapitre`,
    otherScene: path => `${path} contient une autre scène`,
    alteredFile: path => `${path} ne correspond pas au fichier exporté avec le jeu\u00a0: l’archive a été modifiée ou endommagée`,
    newerPlayer: app => `Ce jeu a été conçu pour une version plus récente de ${app}\u00a0: téléchargez la dernière version`,
}

const archiveMessages: Readonly<Record<Locale, ArchiveMessages>> = { en, fr }

/** Why an archive is refused, in the reader's language, naming `app`, the application that read it. */
export function archiveProblemText(problem: ArchiveProblem, locale: Locale, app: string): string {
    const text = archiveMessages[locale]

    switch (problem.code) {
        case 'notZip':
            return text.notZip
        case 'tooManyFiles':
            return text.tooManyFiles(problem.fileCount)
        case 'fileListCutShort':
            return text.fileListCutShort
        case 'damagedFile':
            return text.damagedFile(problem.path)
        case 'largerThanDeclared':
            return text.largerThanDeclared(problem.path)
        case 'duplicateFile':
            return text.duplicateFile(problem.path)
        case 'encryptedFile':
            return text.lockedZip(app)
        case 'unknownCompression':
            return text.unknownCompression(problem.path, app)
        case 'fileTooLarge':
            return text.fileTooLarge(problem.path)
        case 'invalidPath':
            return problem.path === null ? text.pathNotUtf8 : text.invalidPath(problem.path)
        case 'notAGame':
            return text.notAGame(problem.path, app)
        case 'missingFile':
            return text.missingFile(problem.path)
        case 'invalidJson':
            return text.invalidJson(problem.path)
        case 'invalidDocument':
            return text.invalidDocument(problem.path, problem.detail)
        case 'newerFormat':
            return text.newerFormat(problem.path, problem.detail, app)
        case 'otherChapter':
            return text.otherChapter(problem.path)
        case 'otherScene':
            return text.otherScene(problem.path)
        case 'alteredFile':
            return text.alteredFile(problem.path)
        case 'newerPlayer':
            return text.newerPlayer(app)
    }
}
