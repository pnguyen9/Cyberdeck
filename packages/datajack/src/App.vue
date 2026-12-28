<script setup lang="ts">
import {
    browserAuthorStyles,
    browserPictureCanvas,
    browserPictureDecoder,
    browserPixelReader,
    createAnimatedPictures,
    browserPlayerElements,
    browserPlayerPage,
    createBrowserAppPage,
    createBrowserAudio,
    createBrowserClock,
    createBrowserMapScreen,
    createBrowserSaveFiles,
    createBrowserScheduler,
    createBrowserStagePictures,
    createBrowserViewCanvas,
    createSampleLoader,
    createSpriteFeet,
    createStorageLanguageChoices,
    currentDate,
    desktopBridgeAt,
    keepWithIds,
    LESS_MOTION,
    gameLanguageMenu,
    localeOfChoice,
    MapView,
    nextBrowserFrame,
    PlayerView,
    providePictureSurroundings,
    providePlayerSurroundings,
    randomSeed,
    provideApp,
    provideLocale,
    removeSplash,
    SettingsScreen,
    storyLocale,
    useKeyboardLayout,
    useSystemLessMotion,
    wantsLessMotion,
} from '@cyberdeck/stage'
import { languagesOf, type ProjectDocument } from '@cyberdeck/core'
import { computed, nextTick, onMounted, provide, watchEffect } from 'vue'
import { datajackLanguages, useDatajackMessages } from './i18n/messages'
import { createLanguageChoice } from './profiles/profileLanguage'
import { createDesktopGamesFolder } from './platform/desktopGamesFolder'
import { createDesktopLibraryStorage } from './platform/desktopLibraryStorage'
import { createTakenFilesRecord } from './library/takenFilesRecord'
import { builtInSamples } from './library/builtInSamples'
import { provideLibrarySurroundings } from './library/librarySurroundings'
import { GameLibrary } from './model/gameLibrary'
import { createIndexedDbLibraryStorage } from './platform/indexedDbLibraryStorage'
import { createOpenGameMemory } from './library/openGameMemory'
import { gameLanguage } from './library/libraryCards'
import { keepLanguage } from './library/storedProgress'
import { createSampleRecord } from './library/sampleRecord'
import { providePageTime } from './ports/pageTime'
import { DESKTOP_BRIDGE_NAME, type DesktopBridge } from '../shared/bridge'
import { createBrowserGalleryScreen } from './platform/browserGalleryScreen'
import { browserLibraryPageFiles, createBrowserLibraryScreen } from './platform/browserLibraryScreen'
import { browserPinHasher } from './platform/browserPinHasher'
import { createBrowserPinScreen } from './platform/browserPinScreen'
import { browserPickedProfileFile, createBrowserProfilesScreen } from './platform/browserProfilesScreen'
import { browserProfileFileLinks } from './platform/browserProfileFileLinks'
import GalleryView from './library/GalleryView.vue'
import ScreenProblem from './components/ScreenProblem.vue'
import LibraryView from './library/LibraryView.vue'
import { createDesktopProfileStore } from './platform/desktopProfileStore'
import { provideProfileSurroundings } from './profiles/profileSurroundings'
import { createProfileTransfer } from './profiles/profileTransfer'
import { lookKeysOf } from './model/profileKeys'
import { createProfileLocks } from './profiles/profileLocks'
import type { ProfileStore } from './model/profileStore'
import { createBrowserProfileStore } from './platform/storageProfileStore'
import ProfilesView from './profiles/ProfilesView.vue'
import { useCurrentProfile } from './profiles/useCurrentProfile'
import LandscapeOffer from './play/LandscapeOffer.vue'
import { useGameScreens } from './play/useGameScreens'
import { useGameSettings } from './play/useGameSettings'

const desktop = desktopBridgeAt<DesktopBridge>(DESKTOP_BRIDGE_NAME)
const page = createBrowserAppPage(desktop !== undefined)
/** The player's keyboard, which the default keys of every profile's settings follow. */
const keyboardLayout = useKeyboardLayout()
/** The system's time, which the PINs' waits are kept in, and the timers of the screens. */
const now = () => currentDate().getTime()
const scheduler = createBrowserScheduler()

providePageTime({ now, scheduler, nextFrame: nextBrowserFrame })
providePictureSurroundings({
    pictures: createAnimatedPictures(scheduler, browserPictureDecoder),
    canvas: browserPictureCanvas,
    feet: createSpriteFeet(browserPixelReader),
    scheduler,
    stagePictures: createBrowserStagePictures(),
    viewCanvas: createBrowserViewCanvas(),
})
providePlayerSurroundings({
    scheduler,
    clock: createBrowserClock(),
    now: currentDate,
    audio: createBrowserAudio(),
    saveFiles: createBrowserSaveFiles(),
    authorStyles: browserAuthorStyles,
    newSeed: randomSeed,
    page: browserPlayerPage,
    elements: browserPlayerElements,
    mapScreen: createBrowserMapScreen,
})
provideProfileSurroundings({
    pinScreen: createBrowserPinScreen,
    profilesScreen: createBrowserProfilesScreen,
    fileLinks: browserProfileFileLinks,
    pickedFile: browserPickedProfileFile,
})
provideLibrarySurroundings({
    libraryScreen: createBrowserLibraryScreen,
    galleryScreen: createBrowserGalleryScreen,
    pageFiles: browserLibraryPageFiles,
    samples: builtInSamples,
    gamesFolder: desktop === undefined ? null : { folder: createDesktopGamesFolder(desktop), record: createTakenFilesRecord(() => window.localStorage) },
})
const loadSample = createSampleLoader(document, scheduler)
const profileStore: ProfileStore = desktop === undefined
    ? createBrowserProfileStore(() => window.localStorage, () => crypto.randomUUID(), () => currentDate().toISOString())
    : createDesktopProfileStore(desktop)
/** The PINs of profiles, kept in the browser (Electron's page too) beside their settings. */
const locks = createProfileLocks(() => window.localStorage, { now, hasher: browserPinHasher })
/** What the samples' shelf installed in each profile's library. */
const sampleRecord = createSampleRecord(() => window.localStorage)
const openGames = createOpenGameMemory()
const libraryStorage = desktop === undefined ? createIndexedDbLibraryStorage() : createDesktopLibraryStorage(desktop, location.origin)
/**
 * Each profile has its own library. The profiles listed receive the games installed before profiles
 * had their own libraries, and the shelf's record of the samples among them.
 */
const library = new GameLibrary(libraryStorage, {
    knownProfiles: async () => (await profileStore.list()).profiles.map(listed => listed.id),
    adopted: profileIds => sampleRecord.adoptEarlier(profileIds),
    idsChanged: (profileId, gameId, changes) => keepWithIds(profileStore.saveStore(profileId), gameId, changes),
})
/** Profiles to files and back, with their games, saves and what the page keeps for them. */
const transfer = createProfileTransfer({
    store: profileStore,
    library,
    locks,
    samples: sampleRecord,
    storage: () => window.localStorage,
    now: currentDate,
})
const { profile, entering, isLoading, saveStore, openLast, choose, switchProfile } = useCurrentProfile({
    store: profileStore,
    library,
    locks,
})
/** The interface's language is the profile's. The profiles screen speaks the last language chosen. */
const languageChoice = createLanguageChoice(createStorageLanguageChoices(() => window.localStorage), () => profile.value?.id ?? null)
const locale = computed(() => localeOfChoice(languageChoice.value, page.system.languages))

/**
 * What the application provides to every screen:
 * - the version and how the page runs, for the library and the profiles, and the links of the About panel;
 * - the service worker of the web build;
 * - Datajack's own look, never a game's. Each profile has its own look, and a profile that never
 *   chose one takes the device's. The profiles screen shows the last look chosen.
 */
provideApp({
    name: 'Datajack',
    version: __APP_VERSION__,
    isDevelopmentServer: import.meta.env.DEV,
    page,
    scheduler,
    // Steam updates the build it installed, and its players get their stories there.
    aboutLinks: __DATAJACK_STORE__ === 'steam' ? 'none' : 'downloads',
    keepSafe: Object.fromEntries(
        Object.entries(datajackLanguages).map(([locale, language]) => [locale, language.messages.app.keepSafe]),
    ) as Record<keyof typeof datajackLanguages, string>,
    lookKeys: () => lookKeysOf(profile.value?.id ?? null),
})
/** Each profile has its own settings, kept in the browser (Electron's page too). */
const profileSettings = useGameSettings({
    storage: () => window.localStorage,
    profileId: () => profile.value?.id ?? null,
    keyboardLayout: () => keyboardLayout.value,
})
const { settings, gameSettings, settingsOwner, settingsScope, changeSettings, changeGameSettings, chooseOwnSettings } = profileSettings
const {
    playing,
    mapShown,
    galleryShown,
    settingsShown,
    gameSettingsShown,
    gameLanguageShown,
    leaveLabel,
    mapCloseLabel,
    motion,
    isGameShown,
    isLandscapeDismissed,
    storyPlayed,
    problemText,
    closeProblem,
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
} = useGameScreens({
    saveStore: () => saveStore.value,
    settings: profileSettings,
    messages: () => messages.value.app,
    openIn: (gameId, language) => library.open(gameId, profile.value?.id ?? '', language),
    keepLanguage: async (game, language) => saveStore.value !== null && typeof await keepLanguage(saveStore.value, game, language) !== 'string',
})
/** The screens speak the interface's language, and those of a game played, its routes included, the game's. */
const screenLocale = computed(() => storyPlayed.value === null ? locale.value : storyLocale(storyPlayed.value.project, locale.value))
const messages = useDatajackMessages(screenLocale)

provideLocale(screenLocale)
watchEffect(() => {
    page.showLanguage(screenLocale.value)
})
/** The language a new game of the story plays in while the profile picked none for it. */
const defaultLanguageOf = (project: ProjectDocument) => gameLanguage({ languages: languagesOf(project) }, undefined, locale.value)
const systemLessMotion = useSystemLessMotion(page.mediaQueries)

provide(LESS_MOTION, computed(() => wantsLessMotion(motion.value, systemLessMotion.value)))

/**
 * The application's screens drawn at the interface size the player chose. `--interface-scale` keeps
 * them to the window's height.
 */
const zoomed = (scale: number) => ({ zoom: scale, '--interface-scale': scale })

onMounted(async () => {
    try {
        await openLast()
    } finally {
        // The splash screen stays until the first screen is drawn under it.
        await nextTick()
        removeSplash(document)
    }
})
</script>

<template>
    <template v-if="!isLoading">
        <ProfilesView
            v-if="profile === null || saveStore === null"
            v-model:language-choice="languageChoice"
            :store="profileStore"
            :locks="locks"
            :transfer="transfer"
            :entering="entering"
            @chosen="choose"
        />
        <MapView
            v-else-if="mapShown !== null"
            :story="mapShown.story"
            :progress="mapShown.progress"
            :close-label="mapCloseLabel"
            :close-inputs="gameSettings.bindings.routes"
            :shows-keys="gameSettings.showKeys"
            :style="zoomed(gameSettings.interfaceScale)"
            @play="playFrom"
            @close="closeMap"
        />
        <SettingsScreen
            v-else-if="settingsShown"
            v-model:language-choice="languageChoice"
            :model-value="settings"
            @update:model-value="changeSettings"
            @close="closeSettings"
        />
        <SettingsScreen
            v-else-if="gameSettingsShown !== null && gameLanguageShown !== null && settingsScope !== null"
            :model-value="gameSettings"
            :scope="settingsScope"
            :game-language="gameLanguageMenu(gameSettingsShown.languages, gameLanguageShown)"
            @update:model-value="changeGameSettings"
            @scope="chooseOwnSettings"
            @game-language="pickGameLanguage"
            @close="closeGameSettings"
        />
        <GalleryView
            v-else-if="galleryShown !== null"
            :story="galleryShown.story"
            :progress="galleryShown.progress"
            :shows-keys="galleryShown.settings.showKeys"
            :style="zoomed(galleryShown.settings.interfaceScale)"
            @close="closeGallery"
        />
        <PlayerView
            v-else-if="playing !== null"
            :key="playing.newGame ?? 0"
            :story="playing.story"
            :save-store="saveStore"
            :settings="gameSettings"
            :resume-from="playing.resumeFrom"
            :resumes-from-map="playing.fromMap === true"
            :settings-of="settingsOwner"
            :default-language="defaultLanguageOf(playing.story.project)"
            :leave-label="leaveLabel"
            can-open-map
            @update:settings="changeGameSettings"
            @own-settings="chooseOwnSettings"
            @leave="leaveGame"
            @map="showMap(playing.story, 'game')"
            @new-game="startNewGame"
        />
        <LibraryView
            v-else
            v-model:language-choice="languageChoice"
            :library="library"
            :save-store="saveStore"
            :profile="profile"
            :locks="locks"
            :open-games="openGames"
            :sample-record="sampleRecord"
            :own-settings="profileSettings"
            :load-sample="loadSample"
            :style="zoomed(settings.interfaceScale)"
            @play="play"
            @map="story => showMap(story, 'library')"
            @gallery="showGallery"
            @settings="showSettings"
            @game-settings="showGameSettings"
            @switch-profile="switchProfile"
        />
        <ScreenProblem
            v-if="problemText !== null"
            :message="problemText"
            :close-label="messages.app.closeProblem"
            @close="closeProblem"
        />
        <!-- On a phone or a tablet, asked over the game itself, until the player says *Not now* for that game. -->
        <LandscapeOffer
            v-if="isGameShown"
            :is-dismissed="isLandscapeDismissed"
            @dismiss="dismissLandscape"
        />
    </template>
</template>
