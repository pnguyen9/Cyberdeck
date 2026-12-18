import type { Locale } from '@cyberdeck/stage'
import { computed, shallowReadonly, shallowRef, watch } from 'vue'
import { freeProfileName } from '../../shared/profileNames'
import type { Messages } from '../i18n/messages'
import { fileHoldsSentence } from '../i18n/profileSentences'
import { readProfileFile, type ProfileContents } from '../model/profileFile'
import type { Profile, ProfileStore } from '../model/profileStore'
import { useNameAndFolder } from './nameAndFolder'
import type { ProfileTransfer } from './profileTransfer'
import type { ProfilesStatus } from './useProfilesStatus'

/** A profile file the player picked, as the page reads it. */
export interface PickedProfileFile {
    name: string
    arrayBuffer: () => Promise<ArrayBuffer>
}

/**
 * A profile file read, checked whole before anything changes, then imported as a new profile under
 * the name the player confirms: the file's, or a free one when another profile has it.
 */
export type Importing =
    | { step: 'reading' }
    | { step: 'name'; contents: ProfileContents; fileName: string; taken: { name: string; freeName: string } | null }

export interface ProfileImportDependencies {
    store: Pick<ProfileStore, 'defaultSaveFolder' | 'chooseFolder'>
    transfer: Pick<ProfileTransfer, 'importFile'>
    locale: () => Locale
    messages: () => Messages['profile']
    /** The profiles listed, whose names the imported profile does not take. */
    profiles: () => readonly Profile[]
    /** Reads the profiles listed again. */
    refresh: () => Promise<void>
    /** Closes the profile file offered to save, as the player turns to importing one. */
    closeExport: () => void
    status: Pick<ProfilesStatus, 'clearMessages' | 'fail' | 'tell' | 'report' | 'attempt' | 'refusesName' | 'nameEdited'>
}

/** A profile file picked, read, named and imported as a new profile, one at a time. */
export function useProfileImport(dependencies: ProfileImportDependencies) {
    const { store, transfer, locale, messages, profiles, refresh, closeExport, status } = dependencies
    const importing = shallowRef<Importing | null>(null)
    const isImporting = shallowRef(false)
    const imported = useNameAndFolder({ store, locale, report: status.report })

    watch(imported.name, status.nameEdited, { flush: 'sync' })
    const profileNames = () => profiles().map(profile => profile.name)

    /** A profile file is imported once its profile has a name, and not again while it imports. */
    const canImport = computed(() => imported.name.value.trim() !== '' && !isImporting.value)
    /** An import is cancelled before it starts, not while it runs. */
    const canCancelImport = computed(() => !isImporting.value)
    /** What the file read holds, and the name it is imported under. */
    const importQuestion = computed(() => {
        const shown = importing.value

        return shown?.step !== 'name' ? null : {
            holds: fileHoldsSentence(messages(), shown.fileName, shown.contents.exportedAt, locale()),
            takenNote: shown.taken === null ? null : messages().nameTakenUse({ takenName: shown.taken.name, freeName: shown.taken.freeName }),
            confirmLabel: messages().importNamed({ profileName: imported.name.value.trim() || shown.fileName }),
        }
    })

    /** The file picked, read and checked before the player names the profile it brings. */
    async function importFile(file: PickedProfileFile | undefined) {
        if (file === undefined) {
            return
        }
        closeExport()
        status.clearMessages()
        importing.value = { step: 'reading' }

        try {
            const contents = await readProfileFile(new Uint8Array(await file.arrayBuffer()))

            await refresh()
            const fileName = contents.profile.name.trim()
            const freeName = freeProfileName(fileName, profileNames())

            imported.name.value = freeName
            imported.folder.value = null
            importing.value = { step: 'name', contents, fileName, taken: freeName === fileName ? null : { name: fileName, freeName } }
        } catch (error) {
            importing.value = null
            status.fail({ kind: 'fileError', fileName: file.name, error })
        }
    }

    const cancelImport = () => void (importing.value = null)

    function confirmImport() {
        const shown = importing.value

        if (shown?.step !== 'name') {
            return
        }
        return status.attempt(async () => {
            isImporting.value = true

            try {
                if (status.refusesName(imported.name.value, profileNames())) {
                    return
                }
                const outcome = await transfer.importFile(shown.contents, imported.name.value, imported.folder.value)

                importing.value = null
                await refresh()
                status.tell({ kind: 'imported', profileName: outcome.profile.name, games: outcome.games, saves: outcome.saves })
            } finally {
                isImporting.value = false
            }
        })
    }

    return {
        importing: shallowReadonly(importing),
        isImporting: shallowReadonly(isImporting),
        imported,
        importQuestion,
        canImport,
        canCancelImport,
        importFile,
        cancelImport,
        confirmImport,
    }
}
