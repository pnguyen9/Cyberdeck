import { createStorageSettingsStore, defaultPlayerSettings, type KeyboardLayout, type PlayerSettings, type SettingsOwner } from '@cyberdeck/stage'
import { computed, shallowRef, watch } from 'vue'
import { ASIDE_SUFFIX, gameSettingsKey, settingsKey } from '../profiles/profileKeys'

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
    const gameStore = (gameId: string, aside = false) =>
        storeAt(profile => gameSettingsKey(profile, gameId) + (aside ? ASIDE_SUFFIX : ''))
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
     * profile's sets its own aside, so choosing its own again brings them back.
     */
    function chooseOwnSettings(isOwn: boolean) {
        const shown = gameSettingsOf.value
        const store = shown === null ? null : gameStore(shown.gameId)
        const aside = shown === null ? null : gameStore(shown.gameId, true)

        if (shown === null || store === null || aside === null) {
            return
        }

        if (isOwn && shown.own === null) {
            const own = aside.has() ? aside.read() : settings.value

            store.write(own)
            aside.remove()
            gameSettingsOf.value = { ...shown, own }
        } else if (!isOwn && shown.own !== null) {
            aside.write(shown.own)
            store.remove()
            gameSettingsOf.value = { ...shown, own: null }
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
    }
}

export type GameSettings = ReturnType<typeof useGameSettings>
