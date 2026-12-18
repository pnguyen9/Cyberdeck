/**
 * The library's sentences put together from its messages: the code picks whole messages and passes them the names,
 * lists and figures they hold, so each language keeps its own word order.
 */

import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import type { InstallOutcome } from '../model/gameLibrary'
import type { LibraryProblem, LibraryStatus, SampleReport } from '../model/libraryReports'
import { SAVE_FILE_EXTENSION } from '../../shared/saveFiles'
import type { Messages } from './messages'
import { pinOutcomeSentence } from './profileSentences'

/** The library's messages and the language they are in, which lists of chapters are joined in. */
export interface LibraryWords {
    readonly text: Messages['library']
    readonly locale: Locale
}

/** The library's words for its status line, with the PIN dialog's for what it did to the profile's PIN. */
export interface LibraryStatusWords extends LibraryWords {
    readonly pin: Messages['pin']
}

/** A list of chapters, and whether it is one untitled chapter, whose words open with an article (« un », "an"). */
interface ChapterList {
    readonly chapters: string
    readonly opening: 'article' | 'title'
}

/** Chapters listed by title, then those without one counted at the end. */
function chapterList(titles: readonly (string | null)[], { text, locale }: LibraryWords): ChapterList {
    const titled = titles.filter(title => title !== null)
    const untitledCount = titles.length - titled.length
    const chapters = listText([...titled, ...untitledCount === 0 ? [] : [text.untitledChapters({ count: untitledCount })]], locale)

    return { chapters, opening: titled.length === 0 && untitledCount === 1 ? 'article' : 'title' }
}

/** The chapters an archive added and updated, in a clause, or null when it changed none. */
function changesOf(outcome: InstallOutcome, words: LibraryWords): string | null {
    const { addedChapters, updatedChapters } = outcome
    const install = words.text.install

    if (addedChapters.length > 0 && updatedChapters.length > 0) {
        const added = chapterList(addedChapters, words)
        const updated = chapterList(updatedChapters, words)

        return install.addedAndUpdated({ added: added.chapters, addedOpening: added.opening, updated: updated.chapters, updatedOpening: updated.opening })
    }

    if (addedChapters.length > 0) return install.added(chapterList(addedChapters, words))

    if (updatedChapters.length > 0) return install.updated(chapterList(updatedChapters, words))
    return null
}

/** What installing an archive did, in a sentence: a new game, chapters added or updated, or nothing. */
export function describeInstall(outcome: InstallOutcome, words: LibraryWords): string {
    const install = words.text.install
    const release = { gameName: outcome.gameName, release: outcome.release }

    if (outcome.isNewGame) {
        return install.installed(release)
    }
    const changes = changesOf(outcome, words)

    if (outcome.wasOlder) {
        return changes === null ? install.olderNothing(release) : install.olderChanged({ ...release, changes })
    }
    return changes === null ? install.nothingNew(release) : install.changed({ ...release, changes })
}

/**
 * What adding a sample did. For a new sample, its name, as for any game. For one already in the
 * library, that it is up to date. The chapters rewritten are not listed, since a long sample has
 * dozens.
 */
function describeSampleInstall(outcome: InstallOutcome, words: LibraryWords): string {
    return outcome.isNewGame || outcome.wasOlder ? describeInstall(outcome, words) : words.text.sampleUpToDate({ name: outcome.gameName })
}

/** What erasing a game's saves, its progress or both did. */
function describeErasedGameData(gameName: string, erased: { saves: boolean; progress: boolean }, text: Messages['library']): string {
    if (erased.saves && erased.progress) return text.erasedSavesAndProgress({ gameName })
    return erased.saves ? text.erasedSaves({ gameName }) : text.erasedProgress({ gameName })
}

/** What went well in the library, in a sentence. Installing several archives tells of each in turn. */
export function describeLibraryStatus(status: LibraryStatus, words: LibraryStatusWords): string {
    const { text } = words

    switch (status.kind) {
        case 'installed':
            return status.outcomes.map(outcome => describeInstall(outcome, words)).join(' ')
        case 'progressLoaded':
            return text.progressLoaded({ gameName: status.gameName })
        case 'erasedGameData':
            return describeErasedGameData(status.gameName, status.erased, text)
        case 'removed':
            return text.removed({ gameName: status.gameName })
        case 'erasedAll':
            return status.withSaves ? text.erasedWithSaves : text.erased
        case 'pin':
            return pinOutcomeSentence(words.pin, status.outcome)
    }
}

/** What went wrong in the library, in a sentence. `errorText` words the error behind it. */
export function describeLibraryProblem(problem: LibraryProblem, text: Messages['library'], errorText: (error: unknown) => string): string {
    switch (problem.kind) {
        case 'failed':
            return errorText(problem.error)
        case 'fileFailed':
            // A profile file goes to the profiles screen: the player is told where, not that it is no game.
            return text.fileError({ fileName: problem.fileName, error: problem.isProfileFile ? text.profileNotGame : errorText(problem.error) })
        case 'notASave':
            return text.notASave({ fileName: problem.fileName })
        case 'saveOfGameNotInstalled':
            return text.gameNotInstalled({ fileName: problem.fileName, gameName: problem.gameName })
        case 'progressOfGameNotInstalled':
            return text.progressOfGameNotInstalled({ fileName: problem.fileName, gameName: problem.gameName })
        case 'progressNotWritten':
            return text.progressNotWritten({ gameName: problem.gameName })
        case 'progressNotRead':
            return text.progressNotRead({ gameName: problem.gameName })
        case 'progressNotMerged':
            return text.progressNotMerged({ fileName: problem.fileName, gameName: problem.gameName })
        case 'cannotOpen':
            return text.cannotOpen({ gameName: problem.gameName, error: errorText(problem.error) })
    }
}

/** What adding a sample did, in a sentence for its card. */
export function describeSampleReport(report: SampleReport, words: LibraryWords, errorText: (error: unknown) => string): string {
    switch (report.kind) {
        case 'installed':
            return describeSampleInstall(report.outcome, words)
        case 'notLoaded':
            return report.isOnHost ? words.text.sampleNotLoadedOnline({ name: report.sampleName }) : words.text.sampleNotLoaded({ name: report.sampleName })
        case 'failed':
            return errorText(report.error)
    }
}

/** The name of a game's downloaded progress file, without the characters file systems refuse in names. */
export function progressFileName(gameName: string, text: Pick<Messages['library'], 'progressFileName'>): string {
    return text.progressFileName({ gameName: gameName.replace(/[\\/:*?"<>|]/g, ''), extension: SAVE_FILE_EXTENSION })
}
