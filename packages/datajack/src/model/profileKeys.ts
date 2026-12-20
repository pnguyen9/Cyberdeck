/**
 * The keys the page keeps a profile's own data under, in its storage (`localStorage`, the desktop
 * page's too): everything a profile file carries besides its games, and, in the browser, its saves.
 * The shelf's record of the samples each profile installed is one key for all (`SAMPLES_KEY`).
 */

/** The profiles themselves, in the browser. The desktop keeps them in a file. */
export const PROFILES_KEY = 'datajack:profiles'

/**
 * The profile's settings. When the player gave a game settings of its own, they are kept under
 * `<this>:game:<game>`. While the game uses the profile's settings instead, its own are set aside
 * under `<this>:game:<game>:aside`, to come back when the player chooses them again.
 */
export const settingsKey = (profileId: string) => `datajack:settings:${profileId}`
export const gameSettingsKey = (profileId: string, gameId: string) => `${settingsKey(profileId)}:game:${gameId}`
export const ASIDE_SUFFIX = ':aside'

/** Datajack's own look, the device's. Each profile's look is kept under `<this>:<profile>`. */
const DEVICE_LOOK_KEY = 'datajack:look'

export const lookKey = (profileId: string) => `${DEVICE_LOOK_KEY}:${profileId}`

/**
 * Where Datajack's look is read, first found first: the profile's own, then the device's. With no
 * profile chosen, only the device's.
 */
export const lookKeysOf = (profileId: string | null): string[] => profileId === null ? [DEVICE_LOOK_KEY] : [lookKey(profileId), DEVICE_LOOK_KEY]

/**
 * The device's language, used by the profiles screen before anyone is chosen. It is the last
 * language a profile chose.
 */
export const LANGUAGE_KEY = 'datajack:language'
export const profileLanguageKey = (profileId: string) => `${LANGUAGE_KEY}:${profileId}`

/** The PIN's salted hash, and the wrong tries counted on this device. */
export const pinKey = (profileId: string) => `datajack:pin:${profileId}`

/** In the browser, each save and progress under `<this><game>:<slot>`. */
export const savesKeyPrefix = (profileId: string) => `datajack:profile:${profileId}:save:`

/** On the desktop, what the profile installed from the games folders. */
export const takenFilesKey = (profileId: string) => `datajack:games-folder:${profileId}`
