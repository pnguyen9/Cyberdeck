/** What goes wrong in a way the author can do something about. */
const en = {
    projectWithoutName: 'A project needs a name',
    coverNotAnImage: (fileName: string) => `${fileName}: a cover must be a PNG, JPEG, WebP, AVIF, GIF or SVG image`,
    zipUnreadable: (fileName: string) => `${fileName} could not be opened as a zip: unzip it and drop its files instead`,
    cssTooLong: (maximumLength: number) => `The CSS is too long: at most ${maximumLength.toLocaleString('en')} characters.`,
    storageRefused: 'The browser refused to store projects',
    saveFailed: 'The project could not be saved',
    readFailed: 'The projects could not be read',
    folderNotChanged: 'The projects folder could not be changed',
    fileMissing: (assetId: string) => `The file ${assetId} is missing`,
    notBackup: 'This file is not a Cyberdeck backup: it holds no project.json',
    backupMissingChapter: (path: string) => `The backup is missing ${path}`,
    backupMissingFile: (fileName: string) => `The backup is missing the file ${fileName}`,
    backupInvalidJson: (path: string) => `The backup is damaged: ${path} is not valid JSON`,
    backupInvalidDocument: (path: string, detail: string) => `The backup is damaged: ${path} is invalid (${detail})`,
    backupOtherFolder: 'The backup is damaged: its folder is not named after its project',
    backupInvalidIdentifier: (identifier: string) => `The backup is damaged: ${JSON.stringify(identifier)} is not a valid identifier`,
    backupOtherChapter: (path: string) => `The backup is damaged: ${path} holds another chapter`,
    backupDamagedFile: (fileName: string) => `${fileName} is damaged in the backup`,
    notDocx: 'This file is not a Word document (.docx)',
    editedNodeGone: 'The card edited is no longer in its chapter: copy your text, then write it as a new page.',
}

export type ErrorMessages = typeof en

const fr: ErrorMessages = {
    projectWithoutName: 'Un projet a besoin d’un nom',
    coverNotAnImage: fileName => `${fileName}\u00a0: une couverture doit être une image PNG, JPEG, WebP, AVIF, GIF ou SVG`,
    zipUnreadable: fileName => `${fileName} n’a pas pu être ouvert comme archive zip\u00a0: décompressez-le, puis déposez ses fichiers`,
    cssTooLong: maximumLength => `Le CSS est trop long\u00a0: ${maximumLength.toLocaleString('fr')} caractères au plus.`,
    storageRefused: 'Le navigateur a refusé d’enregistrer les projets',
    saveFailed: 'Le projet n’a pas pu être enregistré',
    readFailed: 'Les projets n’ont pas pu être lus',
    folderNotChanged: 'Le dossier des projets n’a pas pu être changé',
    fileMissing: assetId => `Le fichier ${assetId} est introuvable`,
    notBackup: 'Ce fichier n’est pas une copie de secours Cyberdeck\u00a0: il ne contient pas de project.json',
    backupMissingChapter: path => `Il manque ${path} dans la copie de secours`,
    backupMissingFile: fileName => `Il manque le fichier ${fileName} dans la copie de secours`,
    backupInvalidJson: path => `La copie de secours est endommagée\u00a0: ${path} n’est pas un JSON valide`,
    backupInvalidDocument: (path, detail) => `La copie de secours est endommagée\u00a0: ${path} n’est pas valide (${detail})`,
    backupOtherFolder: 'La copie de secours est endommagée\u00a0: son dossier ne porte pas le nom de son projet',
    backupInvalidIdentifier: identifier => `La copie de secours est endommagée\u00a0: «\u00a0${identifier}\u00a0» n’est pas un identifiant valide`,
    backupOtherChapter: path => `La copie de secours est endommagée\u00a0: ${path} contient un autre chapitre`,
    backupDamagedFile: fileName => `${fileName} est endommagé dans la copie de secours`,
    notDocx: 'Ce fichier n’est pas un document Word (.docx)',
    editedNodeGone: 'La carte modifiée n’est plus dans son chapitre\u00a0: copiez votre texte, puis écrivez-le comme une nouvelle page.',
}

export const errorMessages = { en, fr }
