import type { Locale } from '@cyberdeck/stage'
import { ref, shallowReadonly, watch } from 'vue'
import type { ProfileStore } from '../model/profileStore'

export interface NameAndFolderDependencies {
    store: Pick<ProfileStore, 'defaultSaveFolder' | 'chooseFolder'>
    locale: () => Locale
    /** Says to the player why a default folder could not be found or a folder could not be picked. */
    report: (error: unknown) => void
}

/**
 * A profile's name and save folder, as the player types and picks them: a new profile's, or an
 * imported one's. `folder` is null while the default folder for the name is used; `defaultFolder`
 * is null while it is unknown, or when it could not be found.
 */
export function useNameAndFolder(dependencies: NameAndFolderDependencies) {
    const { store, locale, report } = dependencies
    const name = ref('')
    const folder = ref<string | null>(null)
    const defaultFolder = ref<string | null>(null)

    /** The default folder for the name typed, unless the player typed on while it was found. */
    async function findDefaultFolder(typed: string) {
        let found: string | null = null

        try {
            found = await store.defaultSaveFolder(typed)
        } catch (error) {
            report(error)
        }

        if (typed === name.value) {
            defaultFolder.value = found
        }
    }
    watch(name, findDefaultFolder, { immediate: true })

    /** Asks the player for a folder, in their language. A cancelled or failed choice keeps the folder. */
    async function pickFolder() {
        try {
            const picked = await store.chooseFolder(locale())

            if (picked !== null) {
                folder.value = picked
            }
        } catch (error) {
            report(error)
        }
    }

    return { name, folder, defaultFolder: shallowReadonly(defaultFolder), pickFolder }
}
