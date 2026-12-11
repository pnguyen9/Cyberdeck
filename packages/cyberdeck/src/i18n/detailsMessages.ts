import { listText } from '@cyberdeck/stage/listText'

/** The Details tab, and the Export tab. */
const en = {
    saved: 'Saved.',
    intro: 'What players see of the game in their library, before playing it.',
    description: 'Description',
    credits: 'Credits: who wrote, drew and composed, and the licences of borrowed music or art',
    cover: 'Cover',
    coverAlt: 'The cover',
    noCover: 'No cover',
    chooseCover: 'Choose a cover…',
    removeCover: 'Remove the cover',
    coverRatio: 'Shown at 16:9 in the library.',
    coverCut: (width: number, height: number) => `This image is ${String(width)}×${String(height)}, not 16:9: players see only its middle, the rest cut off. Crop it to 16:9 (1600×900, for instance) to choose what they see.`,
    coverChanged: 'The cover was changed.',
    coverRemoved: 'The cover was removed.',
    exportIntro: 'The archive players add to Datajack. Export the whole game, or only some chapters for an update: each archive carries the files its chapters use, the cover and the details.',
    release: 'Release, as players will see it',
    chapters: 'Chapters',
    noChapters: 'No chapters yet.',
    leftOutChapters: 'What players see of the chapters left out',
    leftOut: {
        named: 'Their titles, among the chapters they do not have',
        counted: 'Only how many there are, nothing of what they hold',
        hidden: 'Nothing: their game seems whole, for a story still being written or kept a mystery',
    } as Record<'named' | 'counted' | 'hidden', string>,
    scenesToo: (titles: readonly string[]) =>
        `Every archive carries the ${titles.length === 1 ? 'scene' : `${String(titles.length)} scenes`} too (${listText(titles, 'en')}): any chapter may play them.`,
    export: 'Export',
    firstLanguage: 'the story’s first language: always in the game',
    firstLanguageLacks: (titles: readonly string[]) => `still to write in this language: ${listText(titles, 'en')}. Write ${titles.length === 1 ? 'it' : 'them'}, or untick ${titles.length === 1 ? 'it' : 'them'} above`,
    notWrittenYet: (titles: readonly string[]) => `not written yet in it: ${listText(titles, 'en')}. Translate ${titles.length === 1 ? 'it' : 'them'}, or untick ${titles.length === 1 ? 'it' : 'them'} above, for this language to be in the game`,
    exportStoryText: (language: string) => `Export the story as text, in ${language}`,
    paragraphs: 'Paragraphs, for every text export (here and in a chapter’s panel)',
    onePagePerParagraph: 'One page per paragraph: imported again, it is cut exactly the same',
    paragraphsAsWritten: 'As written: a paragraph’s pages joined again, to send to a translator',
    languages: 'Languages',
    asText: 'As text',
    asTextIntro: 'The story in the syntax it was written in, with every change made here: to edit it in Word or any text editor, then import it again, as a new project or chapter by chapter.',
}

type DetailsMessages = typeof en

const fr: DetailsMessages = {
    saved: 'Enregistré.',
    intro: 'Ce que les joueurs voient de votre jeu dans leur bibliothèque, avant même d’y jouer.',
    description: 'Description',
    credits: 'Crédits\u00a0: qui a écrit, dessiné et composé, et les licences des musiques ou des images empruntées',
    cover: 'Couverture',
    coverAlt: 'La couverture',
    noCover: 'Pas de couverture',
    chooseCover: 'Choisir une couverture…',
    removeCover: 'Retirer la couverture',
    coverRatio: 'Affichée en 16:9 dans la bibliothèque.',
    coverCut: (width, height) => `Cette image fait ${String(width)}×${String(height)}, pas 16:9\u00a0: les joueurs n’en voient que le centre, le reste est coupé. Recadrez-la en 16:9 (1600×900, par exemple) pour choisir ce qu’ils voient.`,
    coverChanged: 'La couverture a été changée.',
    coverRemoved: 'La couverture a été retirée.',
    exportIntro: 'L’archive que les joueurs ajoutent à Datajack. Exportez le jeu entier, ou seulement quelques chapitres pour une mise à jour\u00a0: chaque archive contient les fichiers dont ses chapitres ont besoin, ainsi que la couverture et les détails.',
    release: 'Version affichée aux joueurs',
    chapters: 'Chapitres',
    noChapters: 'Pas encore de chapitre.',
    leftOutChapters: 'Chapitres non exportés, vus par les joueurs',
    leftOut: {
        named: 'Leurs titres, signalés comme chapitres manquants',
        counted: 'Seulement leur nombre, sans rien de leur contenu',
        hidden: 'Rien\u00a0: le jeu semble complet, pour une histoire encore en cours d’écriture ou gardée secrète',
    },
    scenesToo: titles => titles.length <= 1
        ? `Chaque archive contient aussi la scène ${listText(titles, 'fr')}, que n’importe quel chapitre peut jouer.`
        : `Chaque archive contient aussi les ${String(titles.length)} scènes (${listText(titles, 'fr')}), que n’importe quel chapitre peut jouer.`,
    export: 'Exporter',
    firstLanguage: 'langue d’origine de l’histoire, toujours incluse dans le jeu',
    firstLanguageLacks: titles => `encore à écrire dans cette langue\u00a0: ${listText(titles, 'fr')}. Écrivez-${titles.length <= 1 ? 'le' : 'les'}, ou décochez-${titles.length <= 1 ? 'le' : 'les'} plus haut`,
    notWrittenYet: titles => `pas encore écrit${titles.length <= 1 ? '' : 's'} dans cette langue\u00a0: ${listText(titles, 'fr')}. Traduisez-${titles.length <= 1 ? 'le' : 'les'}, ou décochez-${titles.length <= 1 ? 'le' : 'les'} plus haut, pour inclure cette langue dans le jeu`,
    exportStoryText: language => `Exporter le texte de l’histoire en ${language}`,
    paragraphs: 'Paragraphes, pour tout export en texte (ici et dans le panneau d’un chapitre)',
    onePagePerParagraph: 'Une page par paragraphe\u00a0: une fois réimporté, le texte est découpé exactement de la même façon',
    paragraphsAsWritten: 'Tels qu’écrits\u00a0: les pages d’un même paragraphe sont réunies, pratique pour un traducteur',
    languages: 'Langues',
    asText: 'Export en texte',
    asTextIntro: 'L’histoire réécrite dans sa syntaxe d’origine, avec toutes les modifications faites ici\u00a0: retravaillez-la dans Word ou dans un autre éditeur de texte, puis réimportez-la, comme nouveau projet ou chapitre par chapitre.',
}

export const detailsMessages = { en, fr }
