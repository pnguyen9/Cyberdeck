import { listText } from '@cyberdeck/stage/listText'

const enPages = (count: number) => `${String(count)} ${count === 1 ? 'page' : 'pages'}`

const en = {
    shownAsText: (fileName: string) => `${fileName} is shown as text: check it, then import it.`,
    scenesPart: (names: readonly string[]) => ` ${names.length === 1 ? 'Scene' : 'Scenes'}: ${listText(names, 'en')}.`,
    importedScenes: (names: readonly string[]) => `Imported ${names.length === 1 ? 'the scene' : 'the scenes'} ${listText(names, 'en')}.`,
    importedChapters: (titles: readonly string[]) => `Imported ${titles.length === 1 ? `1 chapter: ${listText(titles, 'en')}` : `${String(titles.length)} chapters: ${listText(titles, 'en')}`}.`,
    importedPages: (pageCount: number, chapterTitle: string | null) => `Imported ${enPages(pageCount)} at the end of ${chapterTitle ?? 'the chapter'}.`,
    replacedChapter: (chapterTitle: string | null, pageCount: number) => `${chapterTitle ?? 'the chapter'} was replaced by the text imported: ${enPages(pageCount)}.`,
    openDocument: 'Open a document…',
    useSample: 'Use the sample story',
    textToImport: 'Text to import',
    placeholder: 'Paste the text of a chapter or of the whole story. A paragraph is narration; a dash and a name, “— Marie:”, start dialogue; [directives] set the stage.',
    importAs: 'Import as',
    textLanguage: 'Language of the text',
    languageSaid: 'as its first line says',
    takesPlacesOf: (titles: readonly string[], language: string) => `In ${language}, this text goes in place of ${listText(titles, 'en')} (not written in ${language} yet). To put it elsewhere, choose “In place of a chapter”.`,
    laidOverByPlace: (language: string) => `A whole story in ${language}: its chapters take the places of the story’s, in order, those already written in ${language} included.`,
    comesAfter: (count: number, language: string) => `The story is already written in ${language}: these chapters come after its ${count === 1 ? 'chapter' : `${String(count)} chapters`}. A translation? Pick its language above.`,
    nowShownIn: (language: string) => ` The story is now shown in ${language}.`,
    newChapters: 'New chapters',
    endOfChapter: 'Pages at the end of a chapter',
    replaceChapter: 'In place of a chapter',
    chapter: 'Chapter',
    newChaptersSummary: (titles: readonly string[], pageCount: number) =>
        `${titles.length === 0 ? '' : `${String(titles.length)} ${titles.length === 1 ? 'chapter' : 'chapters'} (${listText(titles, 'en')}), `}${enPages(pageCount)}.`,
    replaceSummary: (pageCount: number) => `${enPages(pageCount)}, in place of the chapter chosen.`,
    endOfChapterSummary: (pageCount: number, dropsHeadings: boolean) => `${enPages(pageCount)}${dropsHeadings ? '; chapter headings are dropped' : ''}.`,
    scenesSummary: (names: readonly string[]) => `${names.length === 1 ? 'Scene' : 'Scenes'}: ${listText(names, 'en')}. A scene named like one of the project replaces it.`,
    line: (line: number) => `Line ${String(line)}`,
    import: 'Import',
    errorsToFix: (count: number) => `${String(count)} ${count === 1 ? 'error' : 'errors'} to fix first.`,
    startWithoutText: 'Start without a text',
    startWithoutTextTitle: 'An empty chapter, to write page by page in the storyboard',
}

type ImportMessages = typeof en

const pages = (count: number) => `${String(count)} ${count <= 1 ? 'page' : 'pages'}`

const fr: ImportMessages = {
    shownAsText: fileName => `Le contenu de ${fileName} est affiché sous forme de texte\u00a0: relisez-le, puis importez-le.`,
    scenesPart: names => ` ${names.length <= 1 ? 'Scène' : 'Scènes'}\u00a0: ${listText(names, 'fr')}.`,
    importedScenes: names => `${names.length <= 1 ? 'Scène importée' : 'Scènes importées'}\u00a0: ${listText(names, 'fr')}.`,
    importedChapters: titles => `${titles.length <= 1 ? '1 chapitre importé' : `${String(titles.length)} chapitres importés`}\u00a0: ${listText(titles, 'fr')}.`,
    importedPages: (pageCount, chapterTitle) => `${String(pageCount)} ${pageCount <= 1 ? 'page importée' : 'pages importées'} à la fin ${chapterTitle === null ? 'du chapitre' : `de ${chapterTitle}`}.`,
    replacedChapter: (chapterTitle, pageCount) => `Le texte importé remplace ${chapterTitle ?? 'le chapitre'}\u00a0: ${pages(pageCount)}.`,
    openDocument: 'Ouvrir un document…',
    useSample: 'Utiliser l’histoire d’exemple',
    textToImport: 'Texte à importer',
    placeholder: 'Collez ici le texte d’un chapitre ou de toute l’histoire. Un paragraphe ordinaire est de la narration\u00a0; un tiret suivi d’un nom, «\u00a0— Marie\u00a0:\u00a0», ouvre une réplique\u00a0; les [directives] règlent la mise en scène.',
    importAs: 'Importer en tant que',
    textLanguage: 'Langue du texte',
    languageSaid: 'indiquée par sa première ligne',
    takesPlacesOf: (titles, language) => `En ${language}, ce texte prend la place de ${listText(titles, 'fr')} (pas encore écrit${titles.length <= 1 ? '' : 's'} en ${language}). Pour le placer ailleurs, choisissez «\u00a0À la place d’un chapitre\u00a0».`,
    laidOverByPlace: language => `Une histoire entière en ${language}\u00a0: ses chapitres prennent la place de ceux de l’histoire, dans l’ordre, y compris ceux déjà écrits en ${language}.`,
    comesAfter: (count, language) => `L’histoire est déjà écrite en ${language}\u00a0: ces chapitres s’ajoutent après ${count <= 1 ? 'son chapitre' : `ses ${String(count)} chapitres`}. Une traduction\u00a0? Choisissez sa langue ci-dessus.`,
    nowShownIn: language => ` L’histoire est maintenant affichée en ${language}.`,
    newChapters: 'Nouveaux chapitres',
    endOfChapter: 'Pages à la fin d’un chapitre',
    replaceChapter: 'À la place d’un chapitre',
    chapter: 'Chapitre',
    newChaptersSummary: (titles, pageCount) =>
        `${titles.length === 0 ? '' : `${String(titles.length)} ${titles.length <= 1 ? 'chapitre' : 'chapitres'} (${listText(titles, 'fr')}), `}${pages(pageCount)}.`,
    replaceSummary: pageCount => `${pages(pageCount)}, à la place du chapitre choisi.`,
    endOfChapterSummary: (pageCount, dropsHeadings) => `${pages(pageCount)}${dropsHeadings ? '\u00a0; les titres de chapitre sont ignorés' : ''}.`,
    scenesSummary: names => `${names.length <= 1 ? 'Scène' : 'Scènes'}\u00a0: ${listText(names, 'fr')}. Une scène qui porte le nom d’une scène du projet la remplace.`,
    line: line => `Ligne ${String(line)}`,
    import: 'Importer',
    errorsToFix: count => `${String(count)} ${count <= 1 ? 'erreur' : 'erreurs'} à corriger avant l’import.`,
    startWithoutText: 'Commencer sans texte',
    startWithoutTextTitle: 'Un chapitre vide, à écrire page par page dans le storyboard',
}

export const importMessages = { en, fr }
