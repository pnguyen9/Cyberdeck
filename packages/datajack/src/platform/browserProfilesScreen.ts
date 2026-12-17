import type { ProfilesScreen, ProfilesScreenElements } from '../profiles/useProfilesScreen'

/** The profiles screen as the browser draws it, over the view's elements. */
export function createBrowserProfilesScreen(elements: ProfilesScreenElements): ProfilesScreen {
    return {
        focusNewName: () => elements.newName()?.focus(),
        focusSaveLink: () => elements.saveLink()?.focus(),
    }
}
