import { listText } from '@cyberdeck/stage/listText'

/** The list of projects, and a project that cannot be opened. */
const en = {
    projects: 'Projects',
    folderBefore: 'In',
    folderAfter: ', a folder per project.',
    changeFolder: 'Change…',
    noProject: 'No project yet: create one below, then import its text.',
    confirmDeleteFolder: (name: string) => `Delete ${name}? Its folder goes to the trash, from where it can be brought back.`,
    confirmDelete: (name: string) => `Delete ${name}, its chapters and its files? Download a backup first if you may want it back.`,
    delete: 'Delete',
    erasePreviewData: 'Erase preview data…',
    confirmErasePreview: (name: string) => `What should be erased from the previews of ${name}: their progress, their saves, or both? The project stays as it is.`,
    erasePreviewProgress: 'Their progress',
    erasePreviewSaves: 'Their saves',
    erasePreviewBoth: 'Both',
    previewDataErased: (name: string, erased: { saves: boolean; progress: boolean }) => erased.saves && erased.progress
        ? `The saves and progress of the previews of ${name} were erased.`
        : erased.saves ? `The saves of the previews of ${name} were erased.` : `The progress of the previews of ${name} was erased: endings, map, gallery, pages read and memories.`,
    /** The languages a story is written in, by their names. */
    languages: (names: readonly string[]) => listText(names, 'en'),
    changedOn: (date: string) => `changed ${date}`,
    newProject: 'New project',
    name: 'Name',
    create: 'Create',
    languageComesWithText: 'Its language comes with the first text you import.',
    newFromSample: 'New project from a sample',
    samplesIntro: 'The samples built into Cyberdeck, with their pictures and sounds. One becomes a new project of its own, to try, read and change as you like; it never touches the projects you have.',
    startFromSample: 'Start from this sample',
    loadingSample: 'Loading…',
    sampleExists: (name: string) => `A project named ${name} already exists. Open it, or make a fresh copy?`,
    openMine: 'Open mine',
    freshCopy: 'Fresh copy',
    sampleNotLoaded: (name: string, isHosted: boolean) => `${name} could not be loaded. ${isHosted ? 'Check your connection, then try again.' : 'Try again.'}`,
    backups: 'Backups',
    restoreBackup: 'Restore a backup or a game…',
    backupReplaces: 'A backup replaces the project with the same identifier, if there is one. A game exported can also be restored, for an author who no longer has its project: it comes back with the chapters and files the game carries, under the same identifier, so that players’ saves still recognise it.',
    folderChanged: (folder: string) => `Projects are now kept in ${folder}.`,
    restored: (name: string) => `${name} was restored.`,
    openedFromGame: (name: string, chaptersLeftOut: number) => `${name} was rebuilt from the game.${chaptersLeftOut === 0 ? '' : ` The game left out ${chaptersLeftOut === 1 ? 'a chapter' : `${String(chaptersLeftOut)} chapters`}: import ${chaptersLeftOut === 1 ? 'it' : 'them'} to have the whole story.`} Pictures and sounds without a file in the game are waiting for one in Cast & files.`,
    deleted: (name: string) => `${name} was deleted.`,
    eraseAll: 'Erase what Cyberdeck keeps…',
    /** Asks what to erase, and says whether erased projects can be brought back: from the trash for folders, from a backup in the browser. */
    eraseQuestion: (inFolders: boolean) => `Erase the saves and progress of the previews, to play the stories from a clean start? Or every project with them? ${inFolders
        ? 'Their folders go to the trash, from where they can be brought back.'
        : 'Download a backup first of any project you may want back.'}`,
    erasePreviews: 'Erase the preview saves and progress',
    eraseEverything: 'Erase every project too',
    previewsErased: 'The saves and progress of the previews were erased.',
    everythingErased: 'Every project was erased, with the saves and progress of the previews.',
    cannotOpen: (reason: string) => `This project cannot be opened: ${reason}`,
    backToProjects: '← Projects',
}

type ProjectsMessages = typeof en

const fr: ProjectsMessages = {
    projects: 'Projets',
    folderBefore: 'Dans',
    folderAfter: ', un dossier par projet.',
    changeFolder: 'Changer…',
    noProject: 'Aucun projet pour l’instant\u00a0: créez-en un ci-dessous, puis importez son texte.',
    confirmDeleteFolder: name => `Supprimer ${name}\u00a0? Son dossier sera placé dans la corbeille, d’où vous pourrez le récupérer.`,
    confirmDelete: name => `Supprimer ${name}, avec ses chapitres et ses fichiers\u00a0? Si vous pensez en avoir encore besoin, téléchargez d’abord une copie de secours.`,
    delete: 'Supprimer',
    erasePreviewData: 'Effacer les données d’aperçu…',
    confirmErasePreview: name => `Que faut-il effacer des aperçus de ${name}\u00a0: la progression, les sauvegardes ou les deux\u00a0? Le projet lui-même n’est pas modifié.`,
    erasePreviewProgress: 'La progression',
    erasePreviewSaves: 'Les sauvegardes',
    erasePreviewBoth: 'Les deux',
    previewDataErased: (name, erased) => erased.saves && erased.progress
        ? `Les sauvegardes et la progression des aperçus de ${name} ont été effacées.`
        : erased.saves ? `Les sauvegardes des aperçus de ${name} ont été effacées.` : `La progression des aperçus de ${name} a été effacée\u00a0: fins, carte, galerie, pages lues et souvenirs.`,
    languages: names => listText(names, 'fr'),
    changedOn: date => `modifié le ${date}`,
    newProject: 'Nouveau projet',
    name: 'Nom',
    create: 'Créer',
    languageComesWithText: 'Sa langue vient du premier texte importé.',
    newFromSample: 'Nouveau projet à partir d’un exemple',
    samplesIntro: 'Les exemples fournis avec Cyberdeck, avec leurs images et leurs sons. Chacun devient un nouveau projet à part, à essayer, à lire et à modifier à votre guise\u00a0; vos projets restent intacts.',
    startFromSample: 'Créer à partir de cet exemple',
    loadingSample: 'Chargement…',
    sampleExists: name => `Un projet nommé ${name} existe déjà. Voulez-vous l’ouvrir, ou créer une nouvelle copie de l’exemple\u00a0?`,
    openMine: 'Ouvrir le projet existant',
    freshCopy: 'Nouvelle copie',
    sampleNotLoaded: (name, isHosted) => `Impossible de charger ${name}. ${isHosted ? 'Vérifiez votre connexion, puis réessayez.' : 'Réessayez.'}`,
    backups: 'Copies de secours',
    restoreBackup: 'Restaurer une copie de secours ou un jeu…',
    backupReplaces: 'Une copie de secours remplace le projet de même identifiant, s’il existe. Vous pouvez aussi restaurer un jeu exporté si vous n’avez plus son projet\u00a0: il revient avec les chapitres et les fichiers que contient le jeu, sous le même identifiant, pour que les sauvegardes des joueurs restent valables.',
    folderChanged: folder => `Les projets sont désormais rangés dans ${folder}.`,
    restored: name => `${name} a été restauré.`,
    openedFromGame: (name, chaptersLeftOut) => `Le projet ${name} a été reconstitué à partir du jeu.${chaptersLeftOut === 0 ? '' : ` Il manquait au jeu ${chaptersLeftOut === 1 ? 'un chapitre' : `${String(chaptersLeftOut)} chapitres`}\u00a0: importez-${chaptersLeftOut === 1 ? 'le' : 'les'} pour avoir toute l’histoire.`} Dans Personnages et fichiers, ajoutez les fichiers des images et des sons que le jeu ne contenait pas.`,
    deleted: name => `${name} a été supprimé.`,
    eraseAll: 'Effacer les données de Cyberdeck…',
    eraseQuestion: inFolders => `Voulez-vous effacer les sauvegardes et la progression des aperçus, pour rejouer les histoires depuis le début, ou aussi tous les projets\u00a0? ${inFolders
        ? 'Leurs dossiers seront placés dans la corbeille, d’où vous pourrez les récupérer.'
        : 'Téléchargez d’abord une copie de secours des projets dont vous pourriez avoir besoin.'}`,
    erasePreviews: 'Effacer les sauvegardes et la progression des aperçus',
    eraseEverything: 'Effacer aussi tous les projets',
    previewsErased: 'Les sauvegardes et la progression des aperçus ont été effacées.',
    everythingErased: 'Tous les projets ont été effacés, avec les sauvegardes et la progression des aperçus.',
    cannotOpen: reason => `Impossible d’ouvrir ce projet\u00a0: ${reason}`,
    backToProjects: '← Projets',
}

export const projectsMessages = { en, fr }
