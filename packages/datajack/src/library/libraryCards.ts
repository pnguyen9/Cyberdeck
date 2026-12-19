import { languageNameOrCode, parseProgress, parseSave, type ProgressData, type SaveData } from '@cyberdeck/core'
import { SAVE_FILE_EXTENSION } from '../../shared/saveFiles'
import type { LibraryEntry } from '../model/gameLibrary'

/** What a file read from the player's computer holds: a save, a game's progress, or neither (null). */
export type SaveOrProgress = { save: SaveData } | { progress: ProgressData } | null

/** A save, or a game's progress, read from a file's text. Null for anything else. */
export function readSaveOrProgress(text: string): SaveOrProgress {
    try {
        const value: unknown = JSON.parse(text)
        const save = parseSave(value)

        if (save !== null) {
            return { save }
        }
        const progress = parseProgress(value)

        return progress === null ? null : { progress }
    } catch {
        return null
    }
}

/** The ending of a game's file name, as Cyberdeck exports it. */
export const GAME_FILE_EXTENSION = '.zip'

/** A save or a game's progress among files dropped, known by its `.json` name: when there is one, it alone is opened. */
export function droppedSave<Dropped extends { name: string }>(files: readonly Dropped[]): Dropped | undefined {
    return files.find(file => file.name.toLowerCase().endsWith(SAVE_FILE_EXTENSION))
}

/**
 * The language a game is played in, the first that applies of:
 * - the one the profile picked for it, kept in its progress;
 * - Datajack's own, when the game has it;
 * - the story's first.
 */
export function gameLanguage(entry: Pick<LibraryEntry, 'languages'>, kept: string | undefined, locale: string): string {
    if (kept !== undefined && entry.languages.includes(kept)) {
        return kept
    }
    return entry.languages.find(language => language.split('-')[0] === locale) ?? entry.languages[0] ?? locale
}

/**
 * A save is resumed in the language it was played in, when the game still has it. Otherwise it is
 * resumed in the game's own language.
 */
export function resumeLanguage(entry: Pick<LibraryEntry, 'languages'>, save: SaveData | null, gameOwn: string): string {
    return save?.language !== undefined && entry.languages.includes(save.language) ? save.language : gameOwn
}

/** A game's card in the library: its chapters, what the profile reached, its autosave and its language. */
export interface LibraryCard {
    entry: LibraryEntry
    installedCount: number
    listedCount: number
    /** The titles of the chapters left out, for those whose author shows them. */
    missing: string[]
    autosave: SaveData | null
    hasMap: boolean
    endingsReached: number
    language: string
    /** Each language by its own name, as players look for theirs. */
    languageNames: { code: string; name: string }[]
    illustrationsSeen: number
}

/**
 * A game's card in the library, in the language the game is played in: its name and description in it, where its
 * author gave them.
 */
export function libraryCard(entry: LibraryEntry, autosave: SaveData | null, progress: ProgressData | null, locale: string): LibraryCard {
    const installed = entry.chapters.filter(chapter => chapter.included)
    // Chapters left out that their author keeps quiet about are not counted either.
    const listedCount = entry.chapters.filter(chapter => chapter.included || chapter.listed !== false).length
    // Chapters left out without their titles, as their author may choose, are only counted.
    const missing = entry.chapters.flatMap(chapter => chapter.included || chapter.title === null ? [] : [chapter.title])

    const language = gameLanguage(entry, progress?.language, locale)
    const words = entry.inLanguages?.[language]

    return {
        entry: words === undefined ? entry : { ...entry, name: words.name ?? entry.name, description: words.description ?? entry.description },
        installedCount: installed.length,
        listedCount,
        missing,
        autosave,
        hasMap: (progress?.points.length ?? 0) > 0,
        endingsReached: progress?.endingIds.length ?? 0,
        language,
        languageNames: entry.languages.map(language => ({ code: language, name: languageNameOrCode(language, language) })),
        illustrationsSeen: progress?.illustrationIds.length ?? 0,
    }
}
