import type { Locale } from '@cyberdeck/stage'
import { computed, nextTick, onScopeDispose, shallowReadonly, shallowRef } from 'vue'
import type { Messages } from '../i18n/messages'
import { exportReadySentence } from '../i18n/profileSentences'
import { profileFileName } from '../model/profileFile'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile } from '../model/profileStore'
import type { ProfileTransfer } from './profileTransfer'
import type { ProfilesStatus } from './useProfilesStatus'

/** Addresses the page offers a profile file at, for the player to save it. */
export interface ProfileFileLinks {
    urlOf: (bytes: Uint8Array<ArrayBuffer>) => string
    free: (url: string) => void
}

/** The profile file being made, then offered to save, with the profile it belongs to. `url` is set once it is made. */
export interface ExportedFile {
    profileId: string
    fileName: string
    url: string | null
}

export interface ProfileExportDependencies {
    locks: Pick<ProfileLocks, 'isLocked'>
    transfer: Pick<ProfileTransfer, 'exportFile'>
    locale: () => Locale
    messages: () => Messages['profile']
    /** The profiles listed, to name the one whose file is made. */
    profiles: () => readonly Profile[]
    /** Runs the action once the profile's PIN, if it has one, is entered. */
    withPin: (profile: Profile, action: () => Promise<void>) => void
    status: Pick<ProfilesStatus, 'clearMessages' | 'fail'>
    /** Gives the keyboard's focus to the link saving the file just made. */
    focusSaveLink: () => void
    fileLinks: ProfileFileLinks
}

/** The profile file to save, once it is made: null while the export panel says it is being made. */
function fileReadyToSave(exported: ExportedFile | null): { url: string; fileName: string } | null {
    return exported?.url == null ? null : { url: exported.url, fileName: exported.fileName }
}

/**
 * A profile's file, made and offered to save under one profile of the list at a time. Its address
 * is freed once the file is closed, replaced, or the screen goes.
 */
export function useProfileExport(dependencies: ProfileExportDependencies) {
    const { locks, transfer, locale, messages, profiles, withPin, status, focusSaveLink, fileLinks } = dependencies
    const exported = shallowRef<ExportedFile | null>(null)
    const fileToSave = computed(() => fileReadyToSave(exported.value))
    /** What the profile file made holds, once it is made. */
    const exportReady = computed(() => {
        const profile = profiles().find(candidate => candidate.id === exported.value?.profileId)

        return fileToSave.value === null || profile === undefined ? null : exportReadySentence(messages(), profile.name, locks.isLocked(profile.id))
    })

    function closeExport() {
        if (exported.value?.url != null) {
            fileLinks.free(exported.value.url)
        }
        exported.value = null
    }
    onScopeDispose(closeExport)

    /** A profile with a PIN asks for it before its file is made: the file holds its saves, readable by anyone. */
    function exportProfile(profile: Profile) {
        withPin(profile, async () => {
            closeExport()
            status.clearMessages()
            const shown: ExportedFile = { profileId: profile.id, fileName: profileFileName(profile.name, locale()), url: null }

            exported.value = shown

            try {
                const url = fileLinks.urlOf(await transfer.exportFile(profile))

                if (exported.value === shown) {
                    exported.value = { ...shown, url }
                    await nextTick()
                    focusSaveLink()
                } else {
                    fileLinks.free(url)
                }
            } catch (error) {
                exported.value = null
                status.fail({ kind: 'exportFailed', profileName: profile.name, error })
            }
        })
    }

    return { exported: shallowReadonly(exported), fileToSave, exportReady, exportProfile, closeExport }
}
