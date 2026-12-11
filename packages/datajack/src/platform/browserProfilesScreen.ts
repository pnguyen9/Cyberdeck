import type { ProfilesScreen } from '../profiles/useProfilesScreen'

/** What the profiles screen gives the keyboard's focus to, once the view has drawn it. */
export interface ProfilesScreenElements {
    newName: () => { focus: () => void } | null
    saveLink: () => HTMLElement | undefined
}

/** The profiles screen as the browser draws it, over the view's elements. */
export function createBrowserProfilesScreen(elements: ProfilesScreenElements): ProfilesScreen {
    return {
        focusNewName: () => elements.newName()?.focus(),
        focusSaveLink: () => elements.saveLink()?.focus(),
    }
}
