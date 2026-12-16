import type { ErasedData } from '@cyberdeck/stage'
import type { LibraryMessages } from '../i18n/libraryMessages'
import type { LibraryCard } from './libraryCards'
import type { QuestionAction } from './questionAction'

/** The library's messages that word a game's panel. */
export type PanelWords = Pick<
    LibraryMessages,
    | 'chapterCount'
    | 'someChapters'
    | 'endingsReached'
    | 'illustrationsSeen'
    | 'confirmRemove'
    | 'confirmEraseGame'
    | 'confirmStartOver'
    | 'eraseProgress'
    | 'eraseSaves'
    | 'eraseBoth'
    | 'play'
    | 'newGame'
>

/**
 * The line under a game's description: its chapters (their count when all are installed, else how many
 * are, with the titles of those missing), then the endings reached and the illustrations seen, for a game
 * that has some.
 */
export function chaptersLine(card: LibraryCard, words: PanelWords): string {
    const chapters = card.installedCount === card.listedCount
        ? words.chapterCount(card.installedCount)
        : words.someChapters(card.installedCount, card.listedCount, card.missing)
    const { endingCount, illustrationCount } = card.entry

    return [
        chapters,
        ...endingCount > 0 ? [words.endingsReached(card.endingsReached, endingCount)] : [],
        ...illustrationCount > 0 ? [words.illustrationsSeen(card.illustrationsSeen, illustrationCount)] : [],
    ].join(' · ')
}

/** What a panel asks before what cannot be undone. */
export function questionText(question: QuestionAction, gameName: string, words: PanelWords): string {
    switch (question) {
        case 'remove':
            return words.confirmRemove(gameName)
        case 'erase':
            return words.confirmEraseGame(gameName)
        case 'restart':
            return words.confirmStartOver
    }
}

/** The answers to the erase question, in their order: the progress, the saves, or both. */
export function eraseChoices(words: PanelWords): { label: string; erased: ErasedData }[] {
    return [
        { label: words.eraseProgress, erased: { saves: false, progress: true } },
        { label: words.eraseSaves, erased: { saves: true, progress: false } },
        { label: words.eraseBoth, erased: { saves: true, progress: true } },
    ]
}

/** The button starting a game from its beginning: playing it, or a new game over its autosave. */
export function startLabel(card: Pick<LibraryCard, 'autosave'>, words: PanelWords): string {
    return card.autosave === null ? words.play : words.newGame
}
