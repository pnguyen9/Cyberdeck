import type { Locale, NextFrame } from '@cyberdeck/stage'
import { computed, nextTick, onScopeDispose, ref, shallowRef } from 'vue'
import { freeProfileName, MAXIMUM_PROFILE_NAME_LENGTH, profileNameProblem } from '../../shared/profileNames'
import type { Messages } from '../i18n/messages'
import { exportReadySentence, fileHoldsSentence, newProfileHint as newProfileHintOf } from '../i18n/profileSentences'
import { useNameAndFolder } from './nameAndFolder'
import { usePinAsk } from './pinAsk'
import { profileFileName, readProfileFile, type ProfileContents } from '../model/profileFile'
import type { ProfileTransfer } from './profileTransfer'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile, ProfileList, ProfileStore } from '../model/profileStore'

/** The profiles screen as drawn: what the keyboard's focus goes to. */
export interface ProfilesScreen {
    /** The new profile's name, when there is no profile yet. */
    focusNewName: () => void
    /** The link saving the profile file just made. */
    focusSaveLink: () => void
}

/** What the profiles screen gives the keyboard's focus to, once the view has drawn it. */
export interface ProfilesScreenElements {
    newName: () => { focus: () => void } | null
    saveLink: () => HTMLElement | undefined
}

/** Makes the profiles screen over the view's elements. */
export type ProfilesScreenFactory = (elements: ProfilesScreenElements) => ProfilesScreen

/** Addresses the page offers a profile file at, for the player to save it. */
export interface ProfileFileLinks {
    urlOf: (bytes: Uint8Array<ArrayBuffer>) => string
    free: (url: string) => void
}

/** A profile file the player picked, as the page reads it. */
export interface PickedProfileFile {
    name: string
    arrayBuffer: () => Promise<ArrayBuffer>
}

export interface ProfilesScreenDependencies {
    store: ProfileStore
    locks: ProfileLocks
    transfer: Pick<ProfileTransfer, 'exportFile' | 'importFile' | 'remove'>
    /** The profile Datajack opened last, which asks for its PIN before opening again. */
    entering: string | null
    locale: () => Locale
    messages: () => Messages['profile']
    describeError: (error: unknown) => string
    /** The profile chosen or created, to play as. */
    chosen: (profile: Profile) => void
    screen: ProfilesScreen
    fileLinks: ProfileFileLinks
    nextFrame: NextFrame
}

/** A profile of the list, with its badge and the question before removing it. */
export interface ProfileRow {
    profile: Profile
    isLastUsed: boolean
    isLocked: boolean
    removeQuestion: string
}

/** The profile file being made, then offered to save, with the profile it belongs to. `url` is set once it is made. */
export interface ExportedFile {
    profileId: string
    fileName: string
    url: string | null
}

/**
 * A profile file read, checked whole before anything changes, then imported as a new profile under
 * the name the player confirms: the file's, or a free one when another profile has it.
 */
export type Importing =
    | { step: 'reading' }
    | { step: 'name'; contents: ProfileContents; fileName: string; taken: { name: string; freeName: string } | null }

/** What removing the profile asks: where its saves go, and to export it first. */
function removeQuestionOf(profile: Profile, words: Messages['profile']): string {
    return [
        words.confirmRemove({ profileName: profile.name }),
        profile.saveFolder === null ? words.savesDeleted : words.savesStayIn({ folder: profile.saveFolder }),
        words.exportFirst,
    ].join(' ')
}

/** The profile file to save, once it is made: null while the export panel says it is being made. */
function fileReadyToSave(exported: ExportedFile | null): { url: string; fileName: string } | null {
    return exported?.url == null ? null : { url: exported.url, fileName: exported.fileName }
}

/**
 * The profiles of the device and what is done with them: choosing one to play as, creating,
 * renaming, moving its saves, exporting, importing and removing, each guarded by the profile's PIN
 * when it has one, and the message saying how the last of these went.
 */
export function useProfilesScreen(dependencies: ProfilesScreenDependencies) {
    const { store, locks, transfer, locale, messages, describeError, screen, fileLinks } = dependencies
    /** A profile with a PIN asks for it before opening, and before being renamed, moved, exported or removed. */
    const pinAsk = usePinAsk(locks)
    const { withPin } = pinAsk

    const list = ref<ProfileList>({ profiles: [], lastUsedId: null })
    const isLoaded = ref(false)
    const errorMessage = ref<string | null>(null)
    const message = ref<string | null>(null)
    const report = (error: unknown) => void (errorMessage.value = describeError(error))
    const newProfile = useNameAndFolder({ store, locale, report })
    const renaming = ref<{ id: string; name: string } | null>(null)
    const removingId = ref<string | null>(null)
    const exported = shallowRef<ExportedFile | null>(null)
    const importing = shallowRef<Importing | null>(null)
    const isImporting = ref(false)
    const imported = useNameAndFolder({ store, locale, report })

    const rows = computed(() => list.value.profiles.map((profile): ProfileRow => ({
        profile,
        isLastUsed: profile.id === list.value.lastUsedId,
        isLocked: locks.isLocked(profile.id),
        removeQuestion: removeQuestionOf(profile, messages()),
    })))
    const hasProfiles = computed(() => list.value.profiles.length > 0)
    /** A profile is created once it has a name. */
    const canCreate = computed(() => newProfile.name.value.trim() !== '')
    /** A profile file is imported once its profile has a name, and not again while it imports. */
    const canImport = computed(() => imported.name.value.trim() !== '' && !isImporting.value)
    /** An import is cancelled before it starts, not while it runs. */
    const canCancelImport = computed(() => !isImporting.value)
    const newProfileTitle = computed(() => hasProfiles.value ? messages().newProfile : messages().createYourProfile)
    /** What a profile is, said before the first one is created. */
    const newProfileHint = computed(() => hasProfiles.value ? null : newProfileHintOf(messages(), store.choosesSaveFolder))
    const fileToSave = computed(() => fileReadyToSave(exported.value))
    /** What the profile file made holds, once it is made. */
    const exportReady = computed(() => {
        const profile = list.value.profiles.find(candidate => candidate.id === exported.value?.profileId)

        return fileToSave.value === null || profile === undefined ? null : exportReadySentence(messages(), profile.name, locks.isLocked(profile.id))
    })
    /** What the file read holds, and the name it is imported under. */
    const importQuestion = computed(() => {
        const shown = importing.value

        return shown?.step !== 'name' ? null : {
            holds: fileHoldsSentence(messages(), shown.fileName, shown.contents.exportedAt, locale()),
            takenNote: shown.taken === null ? null : messages().nameTakenUse({ takenName: shown.taken.name, freeName: shown.taken.freeName }),
            confirmLabel: messages().importNamed({ profileName: imported.name.value.trim() || shown.fileName }),
        }
    })

    async function refresh() {
        list.value = await store.list()
    }

    function clearMessages() {
        errorMessage.value = null
        message.value = null
    }

    /** Runs a change, showing the player its error. */
    async function attempt(change: () => Promise<void>) {
        clearMessages()

        try {
            await change()
        } catch (error) {
            report(error)
        }
    }

    /**
     * Refuses, in the player's language, what the store would refuse in English: a name blank, too
     * long or taken, a folder another profile saves in.
     */
    function checkNameAndFolder(name: string, folder: string | null, otherProfiles: readonly Profile[]) {
        switch (profileNameProblem(name, otherProfiles.map(other => other.name))) {
            case 'length':
                throw new Error(messages().nameLength({ maximumLength: MAXIMUM_PROFILE_NAME_LENGTH }))
            case 'taken':
                throw new Error(messages().nameTaken({ name: name.trim() }))
        }

        if (folder !== null && otherProfiles.some(other => other.saveFolder === folder)) {
            throw new Error(messages().folderTaken)
        }
    }

    const othersThan = (profile: { id: string }) => list.value.profiles.filter(other => other.id !== profile.id)

    function choose(profile: Profile) {
        withPin(profile, 'enter', () => attempt(async () => {
            await store.use(profile.id)
            dependencies.chosen(profile)
        }))
    }

    /**
     * The list read as the screen opens: the first profile asked for, or the profile played last
     * opened. A list that cannot be read is said, over a screen that still offers to create a profile.
     */
    async function load() {
        await refresh().catch(report)
        isLoaded.value = true

        if (!hasProfiles.value) {
            dependencies.nextFrame(() => screen.focusNewName())
        }
        const entering = list.value.profiles.find(profile => profile.id === dependencies.entering)

        if (entering !== undefined) {
            choose(entering)
        }
    }

    function create() {
        return attempt(async () => {
            checkNameAndFolder(newProfile.name.value, newProfile.folder.value, list.value.profiles)
            const profile = await store.create(newProfile.name.value, newProfile.folder.value)

            dependencies.chosen(profile)
        })
    }

    function startRename(profile: Profile) {
        withPin(profile, 'confirm', () => {
            renaming.value = { id: profile.id, name: profile.name }
        })
    }

    const cancelRename = () => void (renaming.value = null)

    function confirmRename() {
        const target = renaming.value

        if (target === null) {
            return
        }
        return attempt(async () => {
            checkNameAndFolder(target.name, null, othersThan(target))
            await store.rename(target.id, target.name)
            renaming.value = null
            await refresh()
        })
    }

    function changeFolder(profile: Profile) {
        withPin(profile, 'confirm', () => attempt(async () => {
            const folder = await store.chooseFolder(locale())

            if (folder === null) {
                return
            }
            checkNameAndFolder(profile.name, folder, othersThan(profile))
            const change = await store.changeSaveFolder(profile.id, folder)

            await refresh()
            message.value = [
                messages().nowSavesIn({ profileName: profile.name, folder }),
                change.moved === 0 ? '' : messages().savesMoved({ count: change.moved }),
                change.keptInNewFolder === 0 ? '' : messages().savesKept({ count: change.keptInNewFolder }),
            ].filter(sentence => sentence !== '').join(' ')
        }))
    }

    function closeExport() {
        if (exported.value?.url != null) {
            fileLinks.free(exported.value.url)
        }
        exported.value = null
    }
    onScopeDispose(closeExport)

    /** A profile with a PIN asks for it before its file is made: the file holds its saves, readable by anyone. */
    function exportProfile(profile: Profile) {
        withPin(profile, 'confirm', async () => {
            closeExport()
            clearMessages()
            const shown: ExportedFile = { profileId: profile.id, fileName: profileFileName(profile.name, locale()), url: null }

            exported.value = shown

            try {
                const url = fileLinks.urlOf(await transfer.exportFile(profile))

                if (exported.value === shown) {
                    exported.value = { ...shown, url }
                    await nextTick()
                    screen.focusSaveLink()
                } else {
                    fileLinks.free(url)
                }
            } catch (error) {
                exported.value = null
                errorMessage.value = messages().exportFailed({ profileName: profile.name, error: describeError(error) })
            }
        })
    }

    /** The file picked, read and checked before the player names the profile it brings. */
    async function importFile(file: PickedProfileFile | undefined) {
        if (file === undefined) {
            return
        }
        closeExport()
        clearMessages()
        importing.value = { step: 'reading' }

        try {
            const contents = await readProfileFile(new Uint8Array(await file.arrayBuffer()))

            await refresh()
            const fileName = contents.profile.name.trim()
            const freeName = freeProfileName(fileName, list.value.profiles.map(profile => profile.name))

            imported.name.value = freeName
            imported.folder.value = null
            importing.value = { step: 'name', contents, fileName, taken: freeName === fileName ? null : { name: fileName, freeName } }
        } catch (error) {
            importing.value = null
            errorMessage.value = messages().fileError({ fileName: file.name, error: describeError(error) })
        }
    }

    const cancelImport = () => void (importing.value = null)

    function confirmImport() {
        const shown = importing.value

        if (shown?.step !== 'name') {
            return
        }
        return attempt(async () => {
            isImporting.value = true

            try {
                checkNameAndFolder(imported.name.value, imported.folder.value, list.value.profiles)
                const outcome = await transfer.importFile(shown.contents, imported.name.value, imported.folder.value)

                importing.value = null
                await refresh()
                message.value = messages().imported({ profileName: outcome.profile.name, games: outcome.games, saves: outcome.saves })
            } finally {
                isImporting.value = false
            }
        })
    }

    function askRemove(profile: Profile) {
        withPin(profile, 'confirm', () => {
            removingId.value = profile.id
        })
    }

    const cancelRemove = () => void (removingId.value = null)

    function confirmRemove(profile: Profile) {
        return attempt(async () => {
            await transfer.remove(profile)
            removingId.value = null
            await refresh()
            message.value = messages().removed({ profileName: profile.name })
        })
    }

    return {
        pinAsked: pinAsk.asked,
        pinDone: pinAsk.pinDone,
        pinClosed: pinAsk.pinClosed,
        isLoaded,
        rows,
        hasProfiles,
        newProfile,
        newProfileTitle,
        newProfileHint,
        canCreate,
        renaming,
        removingId,
        exported,
        fileToSave,
        exportReady,
        importing,
        isImporting,
        imported,
        importQuestion,
        canImport,
        canCancelImport,
        errorMessage,
        message,
        load,
        choose,
        create,
        startRename,
        cancelRename,
        confirmRename,
        changeFolder,
        exportProfile,
        closeExport,
        importFile,
        cancelImport,
        confirmImport,
        askRemove,
        cancelRemove,
        confirmRemove,
    }
}
