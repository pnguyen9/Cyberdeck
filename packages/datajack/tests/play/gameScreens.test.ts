import { emptyProgress, type ProgressData, type SaveData } from '@cyberdeck/core'
import { AUTOSAVE_SLOT } from '@cyberdeck/stage'
import { inScope, stopScopes } from '@cyberdeck/stage/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { messagesIn } from '../../src/i18n/messages'
import { useGameScreens } from '../../src/play/useGameScreens'
import { useGameSettings } from '../../src/play/useGameSettings'
import { memoryStorage } from '../memoryStorage'
import { someSave, someStory } from '../someSave'

afterEach(stopScopes)

const story = someStory('The Letter')
const gameId = story.project.id

/** The screens over a profile's library, with an autosave and the progress given, in memory. */
function screensOver(options: { autosave?: SaveData; progress?: ProgressData; hasProfile?: boolean; progressFails?: boolean } = {}) {
    const storage = memoryStorage()
    const hasProfile = ref(options.hasProfile ?? true)
    const saveStore = {
        read: (askedId: string, slot: string) =>
            Promise.resolve(askedId === gameId && slot === AUTOSAVE_SLOT ? options.autosave ?? null : null),
        readProgress: (askedId: string) => options.progressFails === true
            ? Promise.reject(new Error('progress not read'))
            : Promise.resolve(askedId === gameId ? options.progress ?? null : null),
    }

    return inScope(() => {
        const settings = useGameSettings({
            storage: () => storage,
            profileId: () => hasProfile.value ? 'ada' : null,
            keyboardLayout: () => null,
        })
        const screens = useGameScreens({ saveStore: () => hasProfile.value ? saveStore : null, settings, messages: () => messagesIn('en').app })

        return { settings, screens }
    })
}

describe('the screens over the library', () => {
    it('plays a game with its settings loaded, and starts new games in a fresh player', async () => {
        const { settings, screens } = screensOver()

        screens.play(story, null)
        await nextTick()
        expect(settings.gameSettingsOf.value?.gameName).toBe('The Letter')
        expect(screens.isGameShown.value).toBe(true)
        expect(screens.leaveLabel.value).toBe('Library')

        screens.startNewGame()
        screens.startNewGame()
        expect(screens.playing.value).toEqual({ story, resumeFrom: null, newGame: 2 })

        screens.leaveGame()
        expect(screens.playing.value).toBeNull()
        expect(screens.isGameShown.value).toBe(false)
    })

    it('opens the map from the game, and goes back to the game\'s autosave', async () => {
        const autosave = someSave(story)
        const { screens } = screensOver({ autosave })

        screens.play(story, null)
        await screens.showMap(story, 'game')
        expect(screens.playing.value).toBeNull()
        expect(screens.mapShown.value?.progress).toEqual(emptyProgress(story))
        expect(screens.mapCloseLabel.value).toBe('Game')

        await screens.closeMap()
        expect(screens.mapShown.value).toBeNull()
        expect(screens.playing.value).toEqual({ story, resumeFrom: autosave })
    })

    it('opens neither the routes nor the gallery while the progress cannot be read, and says so over the screen shown', async () => {
        const { screens } = screensOver({ progressFails: true })

        screens.play(story, null)
        await screens.showMap(story, 'game')
        expect(screens.mapShown.value).toBeNull()
        expect(screens.playing.value).toEqual({ story, resumeFrom: null })
        expect(screens.notOpenedText.value).toBe('The Letter’s progress couldn’t be read, so its routes and gallery can’t open. Try again in a moment.')
        screens.closeNotOpened()
        expect(screens.notOpenedText.value).toBeNull()
        await screens.showGallery(story)
        expect(screens.galleryShown.value).toBeNull()
        expect(screens.notOpenedText.value).not.toBeNull()
    })

    it('opens the map from the library with the game\'s settings, and plays from one of its points', async () => {
        const point = someSave(story)
        const { settings, screens } = screensOver()

        await screens.showMap(story, 'library')
        expect(settings.gameSettingsOf.value?.gameId).toBe(gameId)
        expect(screens.mapCloseLabel.value).toBe('Library')

        screens.playFrom(point)
        expect(screens.playing.value).toEqual({ story, resumeFrom: point, fromMap: true })
    })

    it('closes the map from the library back to the library', async () => {
        const { screens } = screensOver({ autosave: someSave(story) })

        await screens.showMap(story, 'library')
        await screens.closeMap()
        expect(screens.mapShown.value).toBeNull()
        expect(screens.playing.value).toBeNull()
    })

    it('shows a gallery with the game\'s own motion, and the profile\'s settings outside it', async () => {
        const { settings, screens } = screensOver()

        settings.changeSettings({ ...settings.settings.value, motion: 'full' })
        settings.loadGameSettings(gameId, 'The Letter')
        settings.chooseOwnSettings(true)
        settings.changeGameSettings({ ...settings.gameSettings.value, motion: 'less' })

        await screens.showGallery(story)
        expect(screens.galleryShown.value?.progress).toEqual(emptyProgress(story))
        expect(screens.motion.value).toBe('less')

        screens.closeGallery()
        expect(screens.motion.value).toBe('full')
    })

    it('hides the game under its settings, and opens a game\'s settings from its card', async () => {
        const { settings, screens } = screensOver()

        screens.play(story, null)
        await nextTick()
        screens.showSettings()
        expect(screens.isGameShown.value).toBe(false)
        screens.closeSettings()
        expect(screens.isGameShown.value).toBe(true)

        screens.showGameSettings('other', 'Other')
        await nextTick()
        expect(settings.gameSettingsOf.value?.gameName).toBe('Other')
        expect(screens.gameSettingsShown.value).toBe(true)
        screens.closeGameSettings()
        expect(screens.gameSettingsShown.value).toBe(false)
    })

    it('remembers the games whose player said not now to turning the device', () => {
        const { screens } = screensOver()

        screens.play(story, null)
        expect(screens.isLandscapeDismissed.value).toBe(false)
        screens.dismissLandscape()
        screens.leaveGame()
        screens.play(story, null)
        expect(screens.isLandscapeDismissed.value).toBe(true)
    })

    it('never shows the game without a profile', () => {
        const { screens } = screensOver({ hasProfile: false })

        screens.play(story, null)
        expect(screens.isGameShown.value).toBe(false)
    })
})
