import type { PickedProfileFile } from '../profiles/useProfileImport'
import type { ProfilesScreen, ProfilesScreenElements } from '../profiles/useProfilesScreen'
import { browserLibraryPageFiles } from './browserLibraryScreen'

/** The profiles screen as the browser draws it, over the view's elements. */
export function createBrowserProfilesScreen(elements: ProfilesScreenElements): ProfilesScreen {
    return {
        focusNewName: () => elements.newName()?.focus(),
        focusSaveLink: () => elements.saveLink()?.focus(),
    }
}

/** The profile file picked in a file field, read as the library reads the games picked. */
export function browserPickedProfileFile(event: Event): PickedProfileFile | undefined {
    return browserLibraryPageFiles.picked(event)[0]
}
