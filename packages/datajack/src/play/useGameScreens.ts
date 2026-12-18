import { emptyProgress, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, type PlayerSettings, type SaveStore } from '@cyberdeck/stage'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Messages } from '../i18n/messages'
import type { GameSettings } from './useGameSettings'

export interface GameScreensDependencies {
    /** The profile's saves and progress. Null while the player picks or creates a profile. */
    saveStore: () => Pick<SaveStore, 'read' | 'readProgress'> | null
    settings: GameSettings
    messages: () => Pick<Messages['app'], 'game' | 'library' | 'progressNotRead'>
}

/** The game played. `newGame` counts the new games started from an end screen: each one plays in a fresh player, as from the library. */
export interface Playing {
    story: PlayableStory
    resumeFrom: SaveData | null
    fromMap?: true
    newGame?: number
}

/** The map of a game, and whether closing it returns to the game or to the library. */
export interface MapShown {
    story: PlayableStory
    progress: ProgressData
    returnTo: 'game' | 'library'
}

/** A game's gallery, with what this profile has seen of it, and the settings the game plays with. */
export interface GalleryShown {
    story: PlayableStory
    progress: ProgressData
    settings: PlayerSettings
}

/**
 * The screens over the library: the game played, its map, its gallery, the player's settings and
 * a game's own, and the games whose player said *Not now* to turning the device.
 */
export function useGameScreens(dependencies: GameScreensDependencies) {
    const { saveStore, settings, messages } = dependencies

    const playing = shallowRef<Playing | null>(null)
    const mapShown = shallowRef<MapShown | null>(null)
    const galleryShown = shallowRef<GalleryShown | null>(null)
    /** The player's settings, opened from the library, outside any game. */
    const settingsShown = ref(false)
    /** The settings of one game, opened from its card. */
    const gameSettingsShown = ref(false)
    /** The games whose player said *Not now* to turning the device, until Datajack is closed. */
    const landscapeDismissedFor = shallowRef<ReadonlySet<string>>(new Set())
    /** The game whose map or gallery did not open, its progress unread: the screen shown stays, under the sentence saying so. */
    const notOpened = shallowRef<PlayableStory | null>(null)

    watch(playing, current => {
        if (current !== null) {
            settings.loadGameSettings(current.story.project.id, current.story.project.name)
        }
    })

    function play(story: PlayableStory, resumeFrom: SaveData | null) {
        playing.value = { story, resumeFrom }
    }

    function leaveGame() {
        playing.value = null
    }

    function startNewGame() {
        if (playing.value !== null) {
            playing.value = { story: playing.value.story, resumeFrom: null, newGame: (playing.value.newGame ?? 0) + 1 }
        }
    }

    /**
     * The profile's progress of the game, empty while it has none. Null when the store fails to read it: the map and the
     * gallery do not open then, since they would show nothing reached.
     */
    async function progressOf(story: PlayableStory): Promise<ProgressData | null> {
        try {
            const progress = await saveStore()?.readProgress(story.project.id) ?? emptyProgress(story)

            notOpened.value = null
            return progress
        } catch {
            notOpened.value = story
            return null
        }
    }

    async function showMap(story: PlayableStory, returnTo: MapShown['returnTo']) {
        const progress = await progressOf(story)

        if (progress === null) {
            return
        }
        playing.value = null
        // From the library, no game was playing: the map takes this game's settings, as the game would.
        settings.loadGameSettings(story.project.id, story.project.name)
        mapShown.value = { story, progress, returnTo }
    }

    /** Back to the game resumes its autosave, where the player left it to look at the map. */
    async function closeMap() {
        const shown = mapShown.value

        mapShown.value = null

        if (shown?.returnTo === 'game') {
            playing.value = { story: shown.story, resumeFrom: await saveStore()?.read(shown.story.project.id, AUTOSAVE_SLOT) ?? null }
        }
    }

    /** Playing from a point of the map starts a new path from there. The autosave follows it. */
    function playFrom(save: SaveData) {
        const shown = mapShown.value

        mapShown.value = null

        if (shown !== null) {
            playing.value = { story: shown.story, resumeFrom: save, fromMap: true }
        }
    }

    /** The buttons going back: from the game to the library, and from the map to where it was opened. */
    const leaveLabel = computed(() => messages().library)
    const mapCloseLabel = computed(() => mapShown.value?.returnTo === 'game' ? messages().game : messages().library)

    async function showGallery(story: PlayableStory) {
        const gameSettings = settings.settingsOf(story.project.id)
        const progress = await progressOf(story)

        if (progress !== null) {
            galleryShown.value = { story, progress, settings: gameSettings }
        }
    }

    function closeGallery() {
        galleryShown.value = null
    }

    /** Animated pictures outside a game, in its gallery, move as the player chose for it. */
    const motion = computed(() => (galleryShown.value?.settings ?? settings.settings.value).motion)

    function showSettings() {
        settingsShown.value = true
    }

    function closeSettings() {
        settingsShown.value = false
    }

    function showGameSettings(gameId: string, gameName: string) {
        settings.loadGameSettings(gameId, gameName)
        gameSettingsShown.value = true
    }

    function closeGameSettings() {
        gameSettingsShown.value = false
    }

    /**
     * Whether the game is the screen shown, rather than its map, its settings or a gallery over it.
     * Without a profile, hence without saves, the profiles screen is shown.
     */
    const isGameShown = computed(() =>
        saveStore() !== null
        && playing.value !== null
        && mapShown.value === null
        && !settingsShown.value
        && !gameSettingsShown.value
        && galleryShown.value === null)
    const isLandscapeDismissed = computed(() => playing.value !== null && landscapeDismissedFor.value.has(playing.value.story.project.id))

    function dismissLandscape() {
        if (playing.value !== null) {
            landscapeDismissedFor.value = new Set([...landscapeDismissedFor.value, playing.value.story.project.id])
        }
    }

    return {
        playing: computed(() => playing.value),
        mapShown: computed(() => mapShown.value),
        galleryShown: computed(() => galleryShown.value),
        settingsShown: computed(() => settingsShown.value),
        gameSettingsShown: computed(() => gameSettingsShown.value),
        leaveLabel,
        mapCloseLabel,
        motion,
        isGameShown,
        isLandscapeDismissed,
        notOpenedText: computed(() => notOpened.value === null ? null : messages().progressNotRead({ gameName: notOpened.value.project.name })),
        closeNotOpened: () => { notOpened.value = null },
        play,
        leaveGame,
        startNewGame,
        showMap,
        closeMap,
        playFrom,
        showGallery,
        closeGallery,
        showSettings,
        closeSettings,
        showGameSettings,
        closeGameSettings,
        dismissLandscape,
    }
}
