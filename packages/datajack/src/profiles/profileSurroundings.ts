import { injectProvided, INSIDE_APP } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import type { PinScreenFactory } from './usePinDialog'
import type { ProfileFileLinks } from './useProfileExport'
import type { PickedProfileFile } from './useProfileImport'
import type { ProfilesScreenFactory } from './useProfilesScreen'

/** What the profiles' views draw on, given by the application's root. */
export interface ProfileSurroundings {
    pinScreen: PinScreenFactory
    profilesScreen: ProfilesScreenFactory
    fileLinks: ProfileFileLinks
    /** The profile file picked in the file field the event came from; undefined when none was. */
    pickedFile: (event: Event) => PickedProfileFile | undefined
}

const PROFILE_SURROUNDINGS: InjectionKey<ProfileSurroundings> = Symbol('profile surroundings')

export function provideProfileSurroundings(surroundings: ProfileSurroundings): void {
    provide(PROFILE_SURROUNDINGS, surroundings)
}

export function useProfileSurroundings(): ProfileSurroundings {
    return injectProvided(PROFILE_SURROUNDINGS, 'profile surroundings', INSIDE_APP)
}
