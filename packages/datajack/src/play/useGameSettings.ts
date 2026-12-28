import {
    createStorageSettingsStore,
    defaultPlayerSettings,
    readStoredJson,
    writeStoredJson,
    type KeyboardLayout,
    type PlayerSettings,
    type SettingsOwner,
} from '@cyberdeck/stage'
import { computed, shallowRef, watch } from 'vue'
import { ASIDE_SUFFIX, gameSettingsKey, settingsKey } from '../model/profileKeys'

/** Kept with settings set aside: the language picked for the game was left aside with them. */
const LANGUAGE_ASIDE = { isLanguageAside: true }

export interface GameSettingsDependencies {
    /** Where the settings are kept: the page's storage (`localStorage`, Electron's page too). */
    storage: () => Storage
    /** The profile whose settings these are. Null while the player picks or creates one. */
    profileId: () => string | null
    /** The player's keyboard, which the default keys of every profile's settings follow. */
    keyboardLayout: () => KeyboardLayout | null
}

/** The game played or whose settings are open, and its own settings: null while it uses the profile's. */
export interface GameSettingsOf {
    gameId: string
    gameName: string
    own: PlayerSettings | null
}

/**
 * The profile's settings, and the settings of the game played or opened: its own when the player
 * gave it some, kept beside the profile's, or else the profile's.
 */
export function useGameSettings(dependencies: GameSettingsDependencies) {
    const { storage, profileId, keyboardLayout } = dependencies

    /** A store under `key` of the profile's, or null without a profile. */
    const storeAt = (keyOf: (profile: string) => string) => {
        const profile = profileId()

        return profile === null ? null : createStorageSettingsStore(storage, keyOf(profile), keyboardLayout)
    }
    const profileStore = computed(() => storeAt(settingsKey))
    const settings = shallowRef<PlayerSettings>(defaultPlayerSettings(keyboardLayout()))

    watch(profileStore, store => {
        settings.value = store?.read() ?? defaultPlayerSettings(keyboardLayout())
    }, { immediate: true })
    watch(settings, value => profileStore.value?.write(value))

    /** A game's own settings. They are kept `aside` while the game uses the profile's settings. */
    const gameStore = (gameId: string) => storeAt(profile => gameSettingsKey(profile, gameId))
    const asideKey = (profile: string, gameId: string) => gameSettingsKey(profile, gameId) + ASIDE_SUFFIX
    const ownOf = (gameId: string) => {
        const store = gameStore(gameId)

        return store?.has() === true ? store.read() : null
    }

    const gameSettingsOf = shallowRef<GameSettingsOf | null>(null)

    function loadGameSettings(gameId: string, gameName: string) {
        gameSettingsOf.value = { gameId, gameName, own: ownOf(gameId) }
    }
    /** What the game plays with: its own settings, or the profile's. */
    const gameSettings = computed(() => gameSettingsOf.value?.own ?? settings.value)
    /** Whose settings the game plays with. */
    const settingsOwner = computed<SettingsOwner>(() => gameSettingsOf.value?.own != null ? 'game' : 'profile')
    /** The game whose settings are open, as the settings screen names it; null for none. */
    const settingsScope = computed(() => {
        const shown = gameSettingsOf.value

        return shown === null ? null : { gameName: shown.gameName, isOwn: shown.own !== null }
    })

    function changeSettings(value: PlayerSettings) {
        settings.value = value
    }

    function changeGameSettings(value: PlayerSettings) {
        const shown = gameSettingsOf.value

        if (shown?.own != null) {
            gameSettingsOf.value = { ...shown, own: value }
            gameStore(shown.gameId)?.write(value)
        } else {
            settings.value = value
        }
    }

    /**
     * A game given its own settings for the first time starts from the profile's. Going back to the
     * profile's sets its own aside, so choosing its own again brings them back. A storage that refuses to write
     * keeps what it had: the game played or whose settings are open takes the choice all the same, until it is left.
     */
    function chooseOwn(gameId: string, isOwn: boolean) {
        const store = gameStore(gameId)
        const aside = storeAt(profile => asideKey(profile, gameId))

        if (store === null || aside === null) {
            return
        }
        const kept = ownOf(gameId)
        const own = isOwn ? kept ?? (aside.has() ? aside.read() : settings.value) : null

        if (own !== null && kept === null && store.write(own)) {
            aside.remove()
        } else if (own === null && kept !== null && setAside(gameId, kept)) {
            store.remove()
        }

        if (gameSettingsOf.value?.gameId === gameId) {
            gameSettingsOf.value = { ...gameSettingsOf.value, own }
        }
    }

    /** Whether a game's own settings, and the language picked for it with them, were kept aside. */
    function setAside(gameId: string, own: PlayerSettings): boolean {
        const profile = profileId()

        return profile !== null && writeStoredJson(storage, asideKey(profile, gameId), { ...own, ...LANGUAGE_ASIDE })
    }

    /** Whether going back to the profile's settings left the language picked for a game aside: earlier versions kept it in use. */
    function isLanguageAside(gameId: string): boolean {
        const profile = profileId()
        const aside = profile === null ? null : readStoredJson(storage, asideKey(profile, gameId))

        return typeof aside === 'object' && aside !== null && 'isLanguageAside' in aside
    }

    /** Gives a game whose language was picked by an earlier version settings of its own, the same as the profile's. */
    function ownForLanguage(gameId: string) {
        const store = gameStore(gameId)

        if (store?.has() === false && !isLanguageAside(gameId)) {
            store.write(settings.value)
        }
    }

    /** `chooseOwn` for the game played or whose settings are open. */
    function chooseOwnSettings(isOwn: boolean) {
        if (gameSettingsOf.value !== null) {
            chooseOwn(gameSettingsOf.value.gameId, isOwn)
        }
    }

    /** What a game plays with, read without opening it: its own settings, or the profile's. */
    const settingsOf = (gameId: string) => ownOf(gameId) ?? settings.value

    return {
        settings: computed(() => settings.value),
        gameSettingsOf: computed(() => gameSettingsOf.value),
        gameSettings,
        settingsOwner,
        settingsScope,
        loadGameSettings,
        changeSettings,
        changeGameSettings,
        chooseOwnSettings,
        settingsOf,
        hasOwn: (gameId: string) => gameStore(gameId)?.has() === true,
        chooseOwn,
        ownForLanguage,
    }
}

export type GameSettings = ReturnType<typeof useGameSettings>
