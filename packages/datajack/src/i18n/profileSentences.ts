/**
 * The sentences of the profiles screen and the PIN dialog that the code picks among whole messages, passing them the
 * names, dates and figures they hold.
 */

import type { Locale, OperatingSystem } from '@cyberdeck/stage'
import { MAXIMUM_PROFILE_NAME_LENGTH } from '../../shared/profileNames'
import { WAIT_SECONDS } from '../model/profileLocks'
import type { PinOutcome, PinProblem, ProfilesProblem, ProfilesReport } from '../model/profileReports'
import type { Profile } from '../model/profileStore'
import type { Messages } from './messages'

/** Where Datajack keeps its data on the desktop, on each system. */
function desktopDataFolder(system: OperatingSystem): string {
    return system === 'windows' ? '%APPDATA%\\Datajack'
        : system === 'mac' ? '~/Library/Application Support/Datajack'
            : '~/.config/Datajack'
}

/** What to do about a forgotten PIN on the desktop, naming the folder of the player's system. */
export function forgotPinOnDesktop(text: Messages['pin'], system: OperatingSystem): string {
    return text.forgotDesktop({ folder: desktopDataFolder(system) })
}

/** The wait after too many wrong PINs: in seconds below a minute, in minutes rounded up from one. */
export function pinWaitSentence(text: Messages['pin'], seconds: number): string {
    return seconds < 60 ? text.waitSeconds({ seconds }) : text.waitMinutes({ minutes: Math.ceil(seconds / 60) })
}

/** What a profile is, said before the first one is created; some devices let the player choose the save folder. */
export function newProfileHint(text: Messages['profile'], choosesFolder: boolean): string {
    return choosesFolder ? text.newProfileHintWithFolder : text.newProfileHint
}

/** That the profile file is ready, and whether it carries the profile's PIN. */
export function exportReadySentence(text: Messages['profile'], profileName: string, hasPin: boolean): string {
    return hasPin ? text.exportReadyWithPin({ profileName }) : text.exportReady({ profileName })
}

/** Which profile a file holds, with the day it was exported when the file says, written in full in `locale`. */
export function fileHoldsSentence(text: Messages['profile'], profileName: string, exportedAt: Date | null, locale: Locale): string {
    return exportedAt === null
        ? text.fileHolds({ profileName })
        : text.fileHoldsExported({ profileName, date: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(exportedAt) })
}

/** What removing a profile asks: where its saves go, and to export it first. */
export function removeQuestionSentence(text: Messages['profile'], profile: Pick<Profile, 'name' | 'saveFolder'>): string {
    return [
        text.confirmRemove({ profileName: profile.name }),
        profile.saveFolder === null ? text.savesDeleted : text.savesStayIn({ folder: profile.saveFolder }),
        text.exportFirst,
    ].join(' ')
}

/** Where a profile now saves, with how many saves moved there and how many the folder already held, when any. */
export function folderChangedSentence(text: Messages['profile'], report: Extract<ProfilesReport, { kind: 'folderChanged' }>): string {
    return [
        text.nowSavesIn({ profileName: report.profileName, folder: report.folder }),
        ...report.moved === 0 ? [] : [text.savesMoved({ count: report.moved })],
        ...report.keptInNewFolder === 0 ? [] : [text.savesKept({ count: report.keptInNewFolder })],
    ].join(' ')
}

/** What went well on the profiles screen, in a sentence. */
export function describeProfilesReport(text: Messages['profile'], report: ProfilesReport): string {
    switch (report.kind) {
        case 'folderChanged':
            return folderChangedSentence(text, report)
        case 'imported':
            return text.imported({ profileName: report.profileName, games: report.games, saves: report.saves })
        case 'removed':
            return text.removed({ profileName: report.profileName })
    }
}

/** What went wrong on the profiles screen, in a sentence. `errorText` words the error behind it. */
export function describeProfilesProblem(text: Messages['profile'], problem: ProfilesProblem, errorText: (error: unknown) => string): string {
    switch (problem.kind) {
        case 'failed':
            return errorText(problem.error)
        case 'nameRefused':
            return problem.problem === 'length' ? text.nameLength({ maximumLength: MAXIMUM_PROFILE_NAME_LENGTH }) : text.nameTaken({ name: problem.name })
        case 'folderTaken':
            return text.folderTaken
        case 'exportFailed':
            return text.exportFailed({ profileName: problem.profileName, error: errorText(problem.error) })
        case 'fileError':
            return text.fileError({ fileName: problem.fileName, error: errorText(problem.error) })
    }
}

/** What the PIN dialog did to a profile's PIN, in a sentence. */
export function pinOutcomeSentence(text: Messages['pin'], outcome: PinOutcome): string {
    const profileName = { profileName: outcome.profileName }

    switch (outcome.kind) {
        case 'pinSet':
            return text.isSet(profileName)
        case 'pinChanged':
            return text.changed(profileName)
        case 'pinRemoved':
            return text.removed(profileName)
    }
}

/** What went wrong in the PIN dialog, in a sentence. */
export function pinProblemSentence(text: Messages['pin'], problem: PinProblem): string {
    switch (problem.kind) {
        case 'failed':
            return text.failed
        case 'differ':
            return text.differ
        case 'wrong':
            return text.wrong({ triesLeft: problem.triesLeft, waitSeconds: WAIT_SECONDS[0] })
    }
}
