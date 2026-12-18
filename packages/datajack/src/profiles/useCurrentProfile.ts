import { computed, ref, shallowRef } from 'vue'
import type { GameLibrary } from '../model/gameLibrary'
import type { ProfileLocks } from '../model/profileLocks'
import type { Profile, ProfileStore } from '../model/profileStore'

export interface CurrentProfileDependencies {
    store: Pick<ProfileStore, 'list' | 'use' | 'saveStore'>
    library: Pick<GameLibrary, 'adoptEarlierGames'>
    locks: Pick<ProfileLocks, 'isLocked'>
}

/**
 * The profile playing, its saves, and the profile whose PIN is asked before it opens. The profile
 * played last opens directly, unless it has a PIN. After *Switch profile*, no profile was left open,
 * and the profiles screen shows.
 */
export function useCurrentProfile(dependencies: CurrentProfileDependencies) {
    const { store, library, locks } = dependencies

    /** Null while the player picks or creates a profile. */
    const profile = shallowRef<Profile | null>(null)
    /** The profile played last, when its PIN must be entered before it opens again. */
    const entering = ref<string | null>(null)
    const isLoading = ref(true)
    const saveStore = computed(() => profile.value === null ? null : store.saveStore(profile.value.id))

    /**
     * Opens the profile played last, or leaves the choice to the profiles screen. A list that cannot
     * be read leaves it too: the profiles screen reads it again and says why it cannot.
     */
    async function openLast() {
        try {
            const list = await store.list().catch(() => null)

            if (list === null) {
                return
            }

            // Before any profile can be made, so that a new profile starts with an empty library.
            await library.adoptEarlierGames().catch(() => undefined)
            const last = list.profiles.find(candidate => candidate.id === list.lastUsedId) ?? null

            // A profile with a PIN never opens without it: the profiles screen asks it first.
            if (last !== null && locks.isLocked(last.id)) {
                entering.value = last.id
            } else {
                profile.value = last
            }
        } finally {
            isLoading.value = false
        }
    }

    function choose(chosen: Profile) {
        entering.value = null
        profile.value = chosen
    }

    /** Leaving a profile means nobody is playing: the next start shows the profiles screen, not that profile. */
    function switchProfile() {
        profile.value = null
        void store.use(null).catch(() => undefined)
    }

    return {
        profile: computed(() => profile.value),
        entering: computed(() => entering.value),
        isLoading: computed(() => isLoading.value),
        saveStore,
        openLast,
        choose,
        switchProfile,
    }
}
