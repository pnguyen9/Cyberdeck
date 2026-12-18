import type { ErasedData, Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { progressFileName } from '../i18n/librarySentences'
import type { Messages } from '../i18n/messages'
import type { LibraryCard } from './libraryCards'
import type { QuestionAction } from './questionAction'

/** The library's messages that word a game's panel. */
export type PanelWords = Pick<
    Messages['library'],
    | 'chapterCount'
    | 'someChapters'
    | 'someChaptersMissing'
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
    | 'progressFileName'
>

/** The sentences of an open game's panel, ready to show. `asked`: the question it asks, null while it asks none. */
export interface PanelText {
    chapters: string
    asked: { action: QuestionAction; text: string } | null
    eraseChoices: { label: string; erased: ErasedData }[]
    startLabel: string
    progressFileName: string
}

/** Words a game's panel, asking the question given, if any. */
export function panelText(card: LibraryCard, question: QuestionAction | null, words: PanelWords, locale: Locale): PanelText {
    const gameName = card.entry.name

    return {
        chapters: chaptersLine(card, words, locale),
        asked: question === null ? null : { action: question, text: questionText(question, gameName, words) },
        eraseChoices: eraseChoices(words),
        startLabel: startLabel(card, words),
        progressFileName: progressFileName(gameName, words),
    }
}

/**
 * The line under a game's description: its chapters (their count when all are installed, else how many
 * are, with the titles of those missing), then the endings reached and the illustrations seen, for a game
 * that has some.
 */
export function chaptersLine(card: LibraryCard, words: PanelWords, locale: Locale): string {
    const { endingCount, illustrationCount } = card.entry

    return [
        chaptersOf(card, words, locale),
        ...endingCount > 0 ? [words.endingsReached({ reached: card.endingsReached, total: endingCount })] : [],
        ...illustrationCount > 0 ? [words.illustrationsSeen({ seen: card.illustrationsSeen, total: illustrationCount })] : [],
    ].join(' · ')
}

/** A game's chapters: their count when all are installed, else how many are, with the titles of those missing. */
function chaptersOf(card: LibraryCard, words: PanelWords, locale: Locale): string {
    if (card.installedCount === card.listedCount) return words.chapterCount({ count: card.installedCount })
    const counts = { installed: card.installedCount, total: card.listedCount }

    return card.missing.length === 0
        ? words.someChapters(counts)
        : words.someChaptersMissing({ ...counts, missing: listText(card.missing, locale), missingCount: card.missing.length })
}

/** What a panel asks before what cannot be undone. */
export function questionText(question: QuestionAction, gameName: string, words: PanelWords): string {
    switch (question) {
        case 'remove':
            return words.confirmRemove({ gameName })
        case 'erase':
            return words.confirmEraseGame({ gameName })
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
