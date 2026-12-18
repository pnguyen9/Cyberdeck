import { AUTOSAVE_SLOT } from '@cyberdeck/stage'

/** The profiles screen, where the player says who is playing. */
const en = {
    language: 'Language',
    whoIsPlaying: 'Who is playing?',
    newName: 'New name',
    rename: 'Rename',
    cancel: 'Cancel',
    remove: 'Remove',
    confirmRemove: (profileName: string) => `Remove ${profileName}?`,
    savesStayIn: (folder: string) => `Its games are deleted; its saves stay in ${folder}.`,
    savesDeleted: 'Its games and saves are deleted with it.',
    exportFirst: 'Export it first to keep a copy.',
    changeSaveFolder: 'Change save folder',
    createYourProfile: 'Create your profile',
    newProfile: 'New profile',
    /** What a profile is, said before the first one is created; some devices let the player choose the save folder. */
    newProfileHint: (choosesFolder: boolean) => `Your profile keeps your saves${choosesFolder ? ' in a folder of your choice' : ''}. `
        + 'Datajack opens it directly next time.',
    name: 'Name',
    savesGoTo: 'Saves go to',
    change: 'Change…',
    useDefault: 'Use the default',
    createAndPlay: 'Create and play',
    nowSavesIn: (profileName: string, folder: string) => `${profileName} now saves in ${folder}.`,
    savesMoved: (count: number) => `${String(count)} ${count === 1 ? 'save' : 'saves'} moved there.`,
    savesKept: (count: number) => `${String(count)} ${count === 1 ? 'save was' : 'saves were'} already there and kept instead.`,
    removed: (profileName: string) => `${profileName} was removed.`,
    nameLength: (maximumLength: number) => `A profile name needs 1 to ${String(maximumLength)} characters.`,
    nameTaken: (name: string) => `Another profile is already named ${name}.`,
    folderTaken: 'Another profile already saves in this folder.',
    export: 'Export to a file',
    exporting: 'Preparing the profile file…',
    exportReady: (profileName: string, hasPin: boolean) => `${profileName}’s profile file is ready, with its games, saves, progress and settings${hasPin ? ', and its PIN' : ''}.`,
    saveProfileFile: 'Save the profile file',
    notEncrypted: 'The file is not encrypted: anyone who has it can read its saves, and the PIN does not protect it. You may put a password on the zip yourself; remove it before importing the file.',
    close: 'Close',
    exportFailed: (profileName: string, error: string) => `${profileName} could not be exported: ${error}`,
    importProfile: 'Import a profile',
    importHint: 'Bring a profile exported by Datajack, from this device or another. It is added as a new profile: none here is changed.',
    chooseProfileFile: 'Choose a profile file…',
    reading: 'Reading the profile file…',
    fileHolds: (profileName: string, exportedAt: Date | null) => exportedAt === null
        ? `This file holds ${profileName}’s profile.`
        : `This file holds ${profileName}’s profile, exported on ${exportedAt.toLocaleDateString('en', { dateStyle: 'long' })}.`,
    nameTakenUse: (takenName: string, freeName: string) => `${takenName} is taken: this one will be ${freeName}, or choose another name.`,
    importNamed: (profileName: string) => `Import ${profileName}`,
    imported: (profileName: string, games: number, saves: number) => `${profileName} was imported, with ${countOf(games, saves)}. It is in the list above; open it to play.`,
    fileError: (fileName: string, error: string) => `${fileName}: ${error}`,
    notProfileFile: 'This file is not a Datajack profile file.',
    gameNotProfile: (addGame: string) => `This file is a game, not a profile: open a profile, then use ${addGame}`,
    newerProfileFile: 'This profile file was made by a newer Datajack: update Datajack, then import the file again.',
    damagedProfileFile: 'This profile file is damaged. If you can, export the profile again from the device it came from.',
    gameInFile: (gameName: string, error: string) => `${gameName}, in this file, cannot be installed: ${error}`,
    tooLarge: (gigabytes: number) => `This profile is too large for one file: a profile file holds at most ${String(gigabytes)} GB. Remove a few games from its library, then export it again.`,
    saveNotWritten: (gameName: string, slot: string) => `${slot === AUTOSAVE_SLOT ? 'The autosave' : `The save in slot ${slot}`} of ${gameName} could not be written.`,
    progressNotWritten: (gameName: string) => `The progress of ${gameName} could not be written.`,
    settingsNotWritten: 'The profile’s settings could not be written.',
    pinNotWritten: 'The profile’s PIN could not be written.',
    profilesNotWritten: 'The profiles could not be written: the storage may be full or blocked.',
}

/** How many games and saves came, in English. */
function countOf(games: number, saves: number): string {
    return `${String(games)} ${games === 1 ? 'game' : 'games'} and ${String(saves)} ${saves === 1 ? 'save' : 'saves'}`
}

type ProfileMessages = typeof en

const fr: ProfileMessages = {
    language: 'Langue',
    whoIsPlaying: 'Qui joue\u00a0?',
    newName: 'Nouveau nom',
    rename: 'Renommer',
    cancel: 'Annuler',
    remove: 'Supprimer',
    confirmRemove: profileName => `Supprimer ${profileName}\u00a0?`,
    savesStayIn: folder => `Ses jeux seront supprimés\u00a0; ses sauvegardes restent dans ${folder}.`,
    savesDeleted: 'Ses jeux et ses sauvegardes seront supprimés avec lui.',
    exportFirst: 'Exportez-le d’abord pour en garder une copie.',
    changeSaveFolder: 'Changer le dossier de sauvegarde',
    createYourProfile: 'Créez votre profil',
    newProfile: 'Nouveau profil',
    newProfileHint: choosesFolder => `Votre profil conserve vos sauvegardes${choosesFolder ? ' dans le dossier de votre choix' : ''}. `
        + 'La prochaine fois, Datajack s’ouvrira directement sur ce profil.',
    name: 'Nom',
    savesGoTo: 'Dossier des sauvegardes',
    change: 'Changer…',
    useDefault: 'Utiliser le dossier par défaut',
    createAndPlay: 'Créer et jouer',
    nowSavesIn: (profileName, folder) => `Les sauvegardes de ${profileName} vont désormais dans ${folder}.`,
    savesMoved: count => count <= 1 ? `${String(count)} sauvegarde y a été déplacée.` : `${String(count)} sauvegardes y ont été déplacées.`,
    savesKept: count => count <= 1
        ? 'Une sauvegarde s’y trouvait déjà\u00a0: c’est elle qui a été conservée.'
        : `${String(count)} sauvegardes s’y trouvaient déjà\u00a0: ce sont elles qui ont été conservées.`,
    removed: profileName => `Le profil ${profileName} a été supprimé.`,
    nameLength: maximumLength => `Un nom de profil doit contenir entre 1 et ${String(maximumLength)} caractères.`,
    nameTaken: name => `Un autre profil s’appelle déjà ${name}.`,
    folderTaken: 'Ce dossier est déjà utilisé par un autre profil.',
    export: 'Exporter dans un fichier',
    exporting: 'Préparation du fichier de profil…',
    exportReady: (profileName, hasPin) => `Le fichier du profil ${profileName} est prêt, avec ses jeux, ses sauvegardes, sa progression et ses réglages${hasPin ? ', ainsi que son code secret' : ''}.`,
    saveProfileFile: 'Enregistrer le fichier de profil',
    notEncrypted: 'Ce fichier n’est pas chiffré\u00a0: toute personne qui le possède peut lire ses sauvegardes, et le code secret ne le protège pas. Vous pouvez vous-même protéger le fichier zip par un mot de passe\u00a0; retirez-le avant d’importer le fichier.',
    close: 'Fermer',
    exportFailed: (profileName, error) => `Le profil ${profileName} n’a pas pu être exporté\u00a0: ${error}`,
    importProfile: 'Importer un profil',
    importHint: 'Récupérez un profil exporté par Datajack, depuis cet appareil ou un autre. Il est ajouté comme nouveau profil\u00a0: aucun profil d’ici n’est modifié.',
    chooseProfileFile: 'Choisir un fichier de profil…',
    reading: 'Lecture du fichier de profil…',
    fileHolds: (profileName, exportedAt) => exportedAt === null
        ? `Ce fichier contient le profil ${profileName}.`
        : `Ce fichier contient le profil ${profileName}, exporté le ${exportedAt.toLocaleDateString('fr', { dateStyle: 'long' })}.`,
    nameTakenUse: (takenName, freeName) => `Le nom ${takenName} est déjà pris\u00a0: ce profil s’appellera ${freeName}, ou choisissez un autre nom.`,
    importNamed: profileName => `Importer ${profileName}`,
    imported: (profileName, games, saves) => `Le profil ${profileName} a été importé, avec ${frenchCountOf(games, saves)}. Il figure dans la liste ci-dessus\u00a0: ouvrez-le pour jouer.`,
    fileError: (fileName, error) => `${fileName}\u00a0: ${error}`,
    notProfileFile: 'Ce fichier n’est pas un fichier de profil Datajack.',
    gameNotProfile: addGame => `Ce fichier est un jeu, pas un profil\u00a0: ouvrez un profil, puis utilisez ${addGame}`,
    newerProfileFile: 'Ce fichier de profil a été créé par une version plus récente de Datajack\u00a0: mettez Datajack à jour, puis importez de nouveau le fichier.',
    damagedProfileFile: 'Ce fichier de profil est endommagé. Si vous le pouvez, exportez de nouveau le profil depuis l’appareil d’origine.',
    gameInFile: (gameName, error) => `Le jeu ${gameName} de ce fichier ne peut pas être installé\u00a0: ${error}`,
    tooLarge: gigabytes => `Ce profil est trop volumineux pour un seul fichier\u00a0: un fichier de profil contient au plus ${String(gigabytes)}\u00a0Go. Retirez quelques jeux de sa bibliothèque, puis exportez-le de nouveau.`,
    saveNotWritten: (gameName, slot) => `${slot === AUTOSAVE_SLOT ? 'La sauvegarde automatique' : `La sauvegarde de l’emplacement ${slot}`} de ${gameName} n’a pas pu être enregistrée.`,
    progressNotWritten: gameName => `La progression de ${gameName} n’a pas pu être enregistrée.`,
    settingsNotWritten: 'Les réglages du profil n’ont pas pu être enregistrés.',
    pinNotWritten: 'Le code secret du profil n’a pas pu être enregistré.',
    profilesNotWritten: 'Les profils n’ont pas pu être enregistrés\u00a0: le stockage est peut-être plein ou bloqué.',
}

/** How many games and saves came, in French: singular up to one. */
function frenchCountOf(games: number, saves: number): string {
    return `${String(games)} ${games <= 1 ? 'jeu' : 'jeux'} et ${String(saves)} ${saves <= 1 ? 'sauvegarde' : 'sauvegardes'}`
}

export const profileMessages = { en, fr }
