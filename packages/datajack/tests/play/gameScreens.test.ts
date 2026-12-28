import { emptyProgress, type PlayableStory, type ProgressData, type SaveData } from '@cyberdeck/core'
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
function screensOver(options: {
    inFrench?: PlayableStory
    keepsLanguage?: boolean
    autosave?: SaveData
    progress?: ProgressData
    hasProfile?: boolean
    progressFails?: boolean
} = {}) {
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
        const screens = useGameScreens({
            saveStore: () => hasProfile.value ? saveStore : null,
            settings,
            messages: () => messagesIn('en').app,
            openIn: () => options.inFrench === undefined ? Promise.reject(new Error('not opened')) : Promise.resolve(options.inFrench),
            keepLanguage: () => Promise.resolve(options.keepsLanguage ?? true),
        })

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

        await screens.startNewGame('en')
        await screens.startNewGame('en')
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
        expect(screens.problemText.value).toBe('The Letter’s progress couldn’t be read, so its routes and gallery can’t open. Try again in a moment.')
        screens.closeProblem()
        expect(screens.problemText.value).toBeNull()
        await screens.showGallery(story)
        expect(screens.galleryShown.value).toBeNull()
        expect(screens.problemText.value).not.toBeNull()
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

        screens.showGameSettings({ id: 'other', name: 'Other', languages: ['en'], language: 'en', profileLanguage: 'en' })
        await nextTick()
        expect(settings.gameSettingsOf.value?.gameName).toBe('Other')
        expect(screens.gameSettingsShown.value).not.toBeNull()
        screens.closeGameSettings()
        expect(screens.gameSettingsShown.value).toBeNull()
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

describe('the language of a game', () => {
    const inFrench: PlayableStory = { ...story, project: { ...story.project, locale: 'fr' } }
    const asked = { id: gameId, name: 'The Letter', languages: ['en', 'fr'], language: 'en', profileLanguage: 'en' }

    it('is the one its new game is asked in, the story opened anew', async () => {
        const { screens } = screensOver({ inFrench })

        screens.play(story, null)
        await screens.startNewGame('fr')
        expect(screens.playing.value).toEqual({ story: inFrench, resumeFrom: null, newGame: 1 })
    })

    it('stays the one played, with a sentence saying so, when the story cannot be opened in the other', async () => {
        const { screens } = screensOver()

        screens.play(story, null)
        await screens.startNewGame('fr')
        expect(screens.playing.value).toEqual({ story, resumeFrom: null, newGame: 1 })
        expect(screens.problemText.value).toBe('The Letter’s language couldn’t be changed. Try again in a moment.')
    })

    it('starts no new game once the game was left while its story opened', async () => {
        const { screens } = screensOver({ inFrench })

        screens.play(story, null)
        const starting = screens.startNewGame('fr')

        screens.leaveGame()
        await starting
        expect(screens.playing.value).toBeNull()
    })

    it('is picked in the settings opened from its card, and goes back when it could not be kept', async () => {
        const { screens: kept, settings } = screensOver()

        kept.showGameSettings(asked)
        expect(settings.settingsOwner.value).toBe('profile')
        await kept.pickGameLanguage('fr')
        expect([settings.settingsOwner.value, kept.gameLanguageShown.value]).toEqual(['game', 'fr'])
        settings.chooseOwnSettings(false)
        expect(kept.gameLanguageShown.value).toBe('en')
        settings.chooseOwnSettings(true)
        expect(kept.gameLanguageShown.value).toBe('fr')
        expect(kept.problemText.value).toBeNull()

        const { screens: refused, settings: unchanged } = screensOver({ keepsLanguage: false })

        refused.showGameSettings(asked)
        const picking = refused.pickGameLanguage('fr')

        expect(refused.gameLanguageShown.value).toBe('fr')
        await picking
        expect([unchanged.settingsOwner.value, refused.gameLanguageShown.value]).toEqual(['profile', 'en'])
        expect(refused.problemText.value).not.toBeNull()
        expect(unchanged.hasOwn(gameId)).toBe(false)
    })

    it('gives the game its own settings though its settings were closed before the language was kept', async () => {
        const { screens, settings } = screensOver()

        screens.showGameSettings(asked)
        const picking = screens.pickGameLanguage('fr')

        screens.closeGameSettings()
        await picking
        expect(settings.hasOwn(gameId)).toBe(true)
        expect(screens.gameSettingsShown.value).toBeNull()
    })

    it('is what the screens speak while it plays and on the routes opened from it, not on those opened from the library', async () => {
        const { screens } = screensOver()

        expect(screens.storyPlayed.value).toBeNull()
        screens.play(story, null)
        expect(screens.storyPlayed.value).toBe(story)
        await screens.showMap(story, 'game')
        expect(screens.storyPlayed.value).toBe(story)
        await screens.closeMap()
        screens.leaveGame()
        await screens.showMap(story, 'library')
        expect(screens.storyPlayed.value).toBeNull()
    })
})
