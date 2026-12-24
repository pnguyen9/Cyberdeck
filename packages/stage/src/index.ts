// The looks of styled text, shared by every component drawing the story's text: global, as the classes runs carry are.
import './textStyles.css'
// The stage's cyan and the focus ring of its panels, shared by the panels' components.
import './stageLook.css'
// The fonts of the story's text, bundled: the text box's and the plainer one a player may choose.
import './fonts/textFonts.css'
// The apps' own look behind their screens, and a look's swatch.
import './look/appLook.css'

export { default as PlayerView } from './components/PlayerView.vue'
export { describeInput } from './input/bindings'
export { keyboardLayoutPlugin, readKeyboardLayout, useKeyboardLayout, type KeyboardLayout } from './input/keyboardLayout'
export { AUTOSAVE_SLOT, MANUAL_SLOTS, PROGRESS_SLOT } from './shared/saveSlots'
export { keepWithIds, slotsErased, type ErasedData, type SaveStore } from './shared/saveStore'
export { createStorageSaveStore } from './platform/storageSaveStore'
export type { Clock, NextFrame, ScheduledTask, Scheduler } from './ports/timers'
export type { SaveFiles } from './player/useSaves'
export type { SettingsOwner } from './player/playerOptions'
export { createBrowserClock, createBrowserScheduler, currentDate, nextBrowserFrame } from './platform/browserTimers'
export { browserLayoutReader } from './platform/browserKeyboard'
export { browserPlayerPage, createBrowserAppPage } from './platform/browserPage'
export { browserPlayerElements } from './platform/browserPlayerElements'
export { createBrowserMapScreen } from './platform/browserMapScreen'
export { browserPictureCanvas, browserPictureDecoder, browserPixelReader } from './platform/browserPictures'
export { createBrowserViewCanvas } from './platform/browserViewCanvas'
export { createBrowserStagePictures } from './platform/browserStagePictures'
export { createAnimatedPictures } from './player/animatedPictures'
export { createSpriteFeet } from './player/spriteFeet'
export { providePictureSurroundings } from './player/pictureSurroundings'
export { providePlayerSurroundings, usePlayerSurroundings, type PlayerSurroundings } from './player/playerSurroundings'
export { createBrowserAudio } from './platform/browserAudio'
export { createBrowserSaveFiles } from './platform/browserSaveFiles'
export { randomSeed } from './platform/randomSeeds'
export { browserAuthorStyles } from './platform/browserAuthorStyles'
export { TEXTBOX_FONT_FAMILY, TEXTBOX_FONT_SIZE } from './shared/textboxLayout'
export { createBrowserTextboxLayout } from './platform/browserTextboxLayout'
export { loadTextboxFont } from './platform/browserTextFonts'
export { keysStartingWith, transactionRunner, type TransactionRun } from './platform/indexedDbTransaction'
export { createObjectUrlCache, type ObjectUrlCache, type ObjectUrls } from './platform/objectUrlCache'
export { databaseOpener, type DatabaseShape, type OpeningFailures } from './platform/indexedDbOpening'
export { desktopBridgeAt } from './platform/desktopBridge'
export {
    readStoredJson,
    readStoredText,
    removeStored,
    removeStoredStartingWith,
    storageKeysStartingWith,
    writeStoredJson,
    writeStoredText,
} from './platform/storedValues'
export { default as MapView } from './components/MapView.vue'
export { default as StagePicture } from './components/StagePicture.vue'
export { default as SettingsScreen } from './components/SettingsScreen.vue'
export { default as LanguageSelect } from './components/LanguageSelect.vue'
export { default as AboutApp } from './components/AboutApp.vue'
export { default as NewVersionBar } from './components/NewVersionBar.vue'
export { default as SampleNotLoadedNote } from './components/SampleNotLoadedNote.vue'
export { provideApp, useAboutApp } from './app/aboutApp'
export { useBackdropClose } from './app/backdropClose'
export { useDialogFocus } from './app/useDialogFocus'
export { usePageKeys } from './app/pageKeys'
export { useFocusedElement } from './app/focusedElement'
export { useObservedSize, type ElementSize } from './app/observedSize'
export { renderedElements, type RenderedElements } from './shared/renderedElements'
export { sampleGameId, sampleInLanguage, type SampleIndexEntry, type SampleLoader, type SampleShelfWords } from './app/samples'
export { createSampleLoader } from './platform/browserSampleLoader'
export { default as SampleCard } from './components/SampleCard.vue'
export { isHosted, type HowItRuns } from './shared/howItRuns'
export { TOUCH_SCREEN_QUERY, useMediaQueries, useMediaQuery } from './app/mediaQuery'
export { useFullscreenPort, type FullscreenPort } from './app/fullscreen'
export { useSystemFacts, type OperatingSystem } from './app/system'
export { removeSplash } from './app/splash'
export { injectProvided, INSIDE_APP } from './shared/provided'
export { defaultPlayerSettings, type PlayerSettings } from './settings/playerSettings'
export { createStorageSettingsStore } from './platform/storageSettingsStore'
export { createStorageLanguageChoices } from './platform/storageLanguageChoices'
export { default as AppLookButton } from './components/AppLookButton.vue'
export { LESS_MOTION, useSystemLessMotion, wantsLessMotion } from './settings/lessMotion'
export {
    localeOfChoice,
    provideLocale,
    useLocale,
    type LanguageChoice,
    type LanguageChoiceStore,
    type Locale,
} from './i18n/locale'
export { messagesOf, type CompiledLanguage, type CompiledLanguages, type PackageMessages } from './i18n/compiledMessages'
export { code, styledMessage, wordsFor, type StyledMessageParts, type StyledValue } from './i18n/messageWords'
export { default as StyledMessage } from './components/StyledMessage.vue'
