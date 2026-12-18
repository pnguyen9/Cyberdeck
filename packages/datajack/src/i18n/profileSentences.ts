/**
 * The sentences of the profiles screen and the PIN dialog that the code picks among whole messages, passing them the
 * names, dates and figures they hold.
 */

import type { Locale, OperatingSystem } from '@cyberdeck/stage'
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
