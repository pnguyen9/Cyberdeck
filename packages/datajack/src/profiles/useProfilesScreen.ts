import type { Locale, NextFrame } from '@cyberdeck/stage'
import { computed, ref, shallowReadonly, shallowRef, watch } from 'vue'
import type { Messages } from '../i18n/messages'
import { newProfileHint as newProfileHintOf, removeQuestionSentence } from '../i18n/profileSentences'
import { useNameAndFolder } from './nameAndFolder'
import { usePinAsk } from './pinAsk'
import type { ProfileTransfer } from './profileTransfer'
import { useProfileExport, type ProfileFileLinks } from './useProfileExport'
import { useProfileImport } from './useProfileImport'
import { useProfilesStatus } from './useProfilesStatus'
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

/**
 * The profiles of the device and what is done with them: choosing one to play as, creating,
 * renaming, moving its saves, exporting, importing and removing, each guarded by the profile's PIN
 * when it has one, and the message saying how the last of these went.
 */
export function useProfilesScreen(dependencies: ProfilesScreenDependencies) {
    const { store, locks, transfer, locale, messages, screen } = dependencies
    /** A profile with a PIN asks for it before opening, and before being renamed, moved, exported or removed. */
    const pinAsk = usePinAsk(locks)
    const { withPin } = pinAsk
    const status = useProfilesStatus(dependencies)
    const { attempt, refusesName, report, tell } = status

    const list = ref<ProfileList>({ profiles: [], lastUsedId: null })
    const profiles = () => list.value.profiles
    const isLoaded = shallowRef(false)
    const newProfile = useNameAndFolder({ store, locale, report })
    const renamingId = shallowRef<string | null>(null)
    /** The name typed for the profile being renamed. */
    const renamingName = ref('')
    const removingId = shallowRef<string | null>(null)

    watch([newProfile.name, renamingName], status.nameEdited, { flush: 'sync' })

    async function refresh() {
        list.value = await store.list()
    }

    const profileExport = useProfileExport({
        ...dependencies,
        profiles,
        withPin: (profile, action) => {
            withPin(profile, 'confirm', action)
        },
        status,
        focusSaveLink: () => {
            screen.focusSaveLink()
        },
    })
    const profileImport = useProfileImport({ ...dependencies, profiles, refresh, closeExport: profileExport.closeExport, status })

    const rows = computed(() => list.value.profiles.map((profile): ProfileRow => ({
        profile,
        isLastUsed: profile.id === list.value.lastUsedId,
        isLocked: locks.isLocked(profile.id),
        removeQuestion: removeQuestionSentence(messages(), profile),
    })))
    const hasProfiles = computed(() => list.value.profiles.length > 0)
    /** A profile is created once it has a name. */
    const canCreate = computed(() => newProfile.name.value.trim() !== '')
    const newProfileTitle = computed(() => hasProfiles.value ? messages().newProfile : messages().createYourProfile)
    /** What a profile is, said before the first one is created. */
    const newProfileHint = computed(() => hasProfiles.value ? null : newProfileHintOf(messages(), store.choosesSaveFolder))

    /** The names of the profiles listed but the one given. */
    const namesBut = (profileId: string | null) => profiles().filter(other => other.id !== profileId).map(other => other.name)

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
            if (refusesName(newProfile.name.value, namesBut(null))) {
                return
            }
            const profile = await store.create(newProfile.name.value, newProfile.folder.value)

            dependencies.chosen(profile)
        })
    }

    function startRename(profile: Profile) {
        withPin(profile, 'confirm', () => {
            renamingName.value = profile.name
            renamingId.value = profile.id
        })
    }

    const cancelRename = () => void (renamingId.value = null)

    function confirmRename() {
        const id = renamingId.value

        if (id === null) {
            return
        }
        const name = renamingName.value

        return attempt(async () => {
            if (refusesName(name, namesBut(id))) {
                return
            }
            await store.rename(id, name)
            renamingId.value = null
            await refresh()
        })
    }

    function changeFolder(profile: Profile) {
        withPin(profile, 'confirm', () => attempt(async () => {
            const folder = await store.chooseFolder(locale())

            if (folder === null) {
                return
            }
            const change = await store.changeSaveFolder(profile.id, folder)

            await refresh()
            tell({ kind: 'folderChanged', profileName: profile.name, folder, moved: change.moved, keptInNewFolder: change.keptInNewFolder })
        }))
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
            tell({ kind: 'removed', profileName: profile.name })
        })
    }

    return {
        pinAsked: pinAsk.asked,
        pinDone: pinAsk.pinDone,
        pinClosed: pinAsk.pinClosed,
        isLoaded: shallowReadonly(isLoaded),
        rows,
        hasProfiles,
        newProfile,
        newProfileTitle,
        newProfileHint,
        canCreate,
        renamingId: shallowReadonly(renamingId),
        renamingName,
        removingId: shallowReadonly(removingId),
        profileExport,
        profileImport,
        errorMessage: status.errorMessage,
        message: status.message,
        load,
        choose,
        create,
        startRename,
        cancelRename,
        confirmRename,
        changeFolder,
        askRemove,
        cancelRemove,
        confirmRemove,
    }
}
