/** Words several screens share. */
const en = {
    untitledChapter: 'Untitled chapter',
    /** The name of a downloaded file whose project or chapter has none. */
    untitled: 'Untitled',
    pageCount: (count: number) => `${String(count)} ${count === 1 ? 'page' : 'pages'}`,
    chapterCount: (count: number) => `${String(count)} ${count === 1 ? 'chapter' : 'chapters'}`,
    sceneLabel: (title: string) => `Scene: ${title}`,
    download: (fileName: string) => `Download ${fileName}`,
    rename: 'Rename',
    remove: 'Remove',
    cancel: 'Cancel',
    save: 'Save',
    undone: 'Undone.',
    undoneLast: 'Undone. Nothing more to undo.',
    kilobytes: (count: number) => `${String(count)} KB`,
    megabytes: (amount: number) => `${amount.toFixed(1)} MB`,
}

type CommonMessages = typeof en

const fr: CommonMessages = {
    untitledChapter: 'Chapitre sans titre',
    untitled: 'Sans titre',
    pageCount: count => `${String(count)} ${count <= 1 ? 'page' : 'pages'}`,
    chapterCount: count => `${String(count)} ${count <= 1 ? 'chapitre' : 'chapitres'}`,
    sceneLabel: title => `Scène\u00a0: ${title}`,
    download: fileName => `Télécharger ${fileName}`,
    rename: 'Renommer',
    remove: 'Supprimer',
    cancel: 'Annuler',
    save: 'Enregistrer',
    undone: 'Annulé.',
    undoneLast: 'Annulé. Plus rien à annuler.',
    kilobytes: count => `${String(count)}\u00a0Ko`,
    megabytes: amount => `${amount.toFixed(1).replace('.', ',')}\u00a0Mo`,
}

export const commonMessages = { en, fr }
