/** What goes wrong in a way the author can do something about. */
const en = {
    projectWithoutName: 'A project needs a name',
    coverNotAnImage: (fileName: string) => `${fileName}: a cover must be a PNG, JPEG, WebP, AVIF, GIF or SVG image`,
    zipUnreadable: (fileName: string) => `${fileName} could not be opened as a zip: unzip it and drop its files instead`,
    cssTooLong: (maximumLength: number) => `The CSS is too long: at most ${maximumLength.toLocaleString('en')} characters.`,
    storageRefused: 'The browser refused to store projects',
    saveFailed: 'The browser could not save the project',
    fileMissing: (assetId: string) => `The file ${assetId} is missing`,
}

export type ErrorMessages = typeof en

const fr: ErrorMessages = {
    projectWithoutName: 'Un projet a besoin d’un nom',
    coverNotAnImage: fileName => `${fileName}\u00a0: une couverture doit être une image PNG, JPEG, WebP, AVIF, GIF ou SVG`,
    zipUnreadable: fileName => `${fileName} n’a pas pu être ouvert comme archive zip\u00a0: décompressez-le, puis déposez ses fichiers`,
    cssTooLong: maximumLength => `Le CSS est trop long\u00a0: ${maximumLength.toLocaleString('fr')} caractères au plus.`,
    storageRefused: 'Le navigateur a refusé d’enregistrer les projets',
    saveFailed: 'Le navigateur n’a pas pu enregistrer le projet',
    fileMissing: assetId => `Le fichier ${assetId} est introuvable`,
}

export const errorMessages = { en, fr }
