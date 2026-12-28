import { emptyProgress, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT, type PlayerSettings, type SaveStore } from '@cyberdeck/stage'
import { computed, ref, shallowRef, watch } from 'vue'
import type { Messages } from '../i18n/messages'
import type { GameSettingsAsked } from '../model/gameSettingsAsked'
import type { GameSettings } from './useGameSettings'

export interface GameScreensDependencies {
    /** The profile's saves and progress. Null while the player picks or creates a profile. */
    saveStore: () => Pick<SaveStore, 'read' | 'readProgress'> | null
    settings: GameSettings
    messages: () => Pick<Messages['app'], 'game' | 'library' | 'progressNotRead' | 'languageNotKept'>
    /** The game of the profile's library, in one of its languages. */
    openIn: (gameId: string, language: string) => Promise<PlayableStory>
    /** Keeps the language a game's next new game plays in. False when the profile's progress could not keep it. */
    keepLanguage: (game: GameSettingsAsked, language: string) => Promise<boolean>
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
    /** The game whose settings are shown, opened from its card. */
    const gameSettingsShown = shallowRef<GameSettingsAsked | null>(null)
    /** The games whose player said *Not now* to turning the device, until Datajack is closed. */
    const landscapeDismissedFor = shallowRef<ReadonlySet<string>>(new Set())
    /**
     * What could not be done, said over the screen shown: a game's map or gallery not opened, its progress unread, or its
     * language not kept.
     */
    const problem = shallowRef<{ kind: 'progressNotRead' | 'languageNotKept'; gameName: string } | null>(null)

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

    /** The game again from its start, in `language`: the story is opened anew when it played in another. */
    async function startNewGame(language: string) {
        const ended = playing.value

        if (ended === null) {
            return
        }
        const story = language === ended.story.project.locale ? ended.story : await reopened(ended.story, language)

        if (playing.value === ended) {
            playing.value = { story, resumeFrom: null, newGame: (ended.newGame ?? 0) + 1 }
        }
    }

    /** The story in `language`, or as it is, with a sentence saying so, when the library cannot open it. */
    async function reopened(story: PlayableStory, language: string): Promise<PlayableStory> {
        try {
            return await dependencies.openIn(story.project.id, language)
        } catch {
            problem.value = { kind: 'languageNotKept', gameName: story.project.name }
            return story
        }
    }

    /**
     * The profile's progress of the game, empty while it has none. Null when the store fails to read it: the map and the
     * gallery do not open then, since they would show nothing reached.
     */
    async function progressOf(story: PlayableStory): Promise<ProgressData | null> {
        try {
            const progress = await saveStore()?.readProgress(story.project.id) ?? emptyProgress(story)

            problem.value = null
            return progress
        } catch {
            problem.value = { kind: 'progressNotRead', gameName: story.project.name }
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

    function showGameSettings(game: GameSettingsAsked) {
        settings.loadGameSettings(game.id, game.name)
        gameSettingsShown.value = game
    }

    function closeGameSettings() {
        languagePicked.value = null
        gameSettingsShown.value = null
    }

    /** The language just picked in the settings opened from a card, until it is kept. */
    const languagePicked = shallowRef<{ language: string } | null>(null)
    /** The language the next new game plays in, as the settings opened from its card show it: the game's own, or the profile's. */
    const gameLanguageShown = computed(() => {
        const shown = gameSettingsShown.value

        if (shown === null) {
            return null
        }
        return languagePicked.value?.language ?? (settings.settingsOwner.value === 'game' ? shown.language : shown.profileLanguage)
    })

    /** A language picked shows at once, and gives the game settings of its own once it is kept. */
    async function pickGameLanguage(language: string) {
        const game = gameSettingsShown.value
        const store = saveStore()

        if (game === null) {
            return
        }
        const picked = { language }

        languagePicked.value = picked
        const isKept = await dependencies.keepLanguage(game, language)

        if (!isKept) {
            problem.value = { kind: 'languageNotKept', gameName: game.name }
        } else if (saveStore() === store) {
            settings.chooseOwn(game.id, true)

            if (gameSettingsShown.value?.id === game.id) {
                gameSettingsShown.value = { ...gameSettingsShown.value, language }
            }
        }

        if (languagePicked.value === picked) {
            languagePicked.value = null
        }
    }

    /** The story whose language the screens speak: the game played, or the one whose map was opened from it. Null in the library. */
    const storyPlayed = computed(() => playing.value?.story ?? (mapShown.value?.returnTo === 'game' ? mapShown.value.story : null))
    const problemText = computed(() => {
        const told = problem.value

        return told === null ? null : messages()[told.kind]({ gameName: told.gameName })
    })

    /**
     * Whether the game is the screen shown, rather than its map, its settings or a gallery over it.
     * Without a profile, hence without saves, the profiles screen is shown.
     */
    const isGameShown = computed(() =>
        saveStore() !== null
        && playing.value !== null
        && mapShown.value === null
        && !settingsShown.value
        && gameSettingsShown.value === null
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
        gameLanguageShown,
        leaveLabel,
        mapCloseLabel,
        motion,
        isGameShown,
        isLandscapeDismissed,
        storyPlayed,
        problemText,
        closeProblem: () => { problem.value = null },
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
        pickGameLanguage,
        dismissLandscape,
    }
}
