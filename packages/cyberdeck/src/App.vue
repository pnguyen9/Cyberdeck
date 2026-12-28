<script setup lang="ts">
import type { Environment } from '@cyberdeck/core'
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
    createBrowserTextboxLayout,
    createSampleLoader,
    createSpriteFeet,
    createStorageLanguageChoices,
    createStorageSaveStore,
    currentDate,
    desktopBridgeAt,
    localeOfChoice,
    LocaleScope,
    MapView,
    PlayerView,
    provideApp,
    providePictureSurroundings,
    providePlayerSurroundings,
    randomSeed,
    provideLocale,
    storyLocale,
    useKeyboardLayout,
} from '@cyberdeck/stage'
import { computed, ref, watchEffect } from 'vue'
import { browserCloseWarning } from './platform/browserCloseWarning'
import { browserDownloadLinks } from './platform/browserDownloadLinks'
import { browserFontWidth } from './platform/browserFontWidth'
import { browserPictureSize } from './platform/browserPictureSize'
import { createBrowserIndexScreen } from './platform/browserIndexScreen'
import { createBrowserProjectHeaderScreen } from './platform/browserProjectHeaderScreen'
import { createBrowserProjectsScreen } from './platform/browserProjectsScreen'
import { browserShortcutKeys } from './platform/browserShortcutKeys'
import { createBrowserSidewaysScroll } from './platform/browserSidewaysScroll'
import { browserStoryboardDrag, createBrowserStoryboardScreen } from './platform/browserStoryboardScreen'
import { browserStoryGraphPointer, createBrowserStoryGraphScreen } from './platform/browserStoryGraphScreen'
import { createBrowserStoryLevelScreen } from './platform/browserStoryLevelScreen'
import { createBrowserTextField } from './platform/browserTextField'
import { createDesktopProjectStore } from './platform/desktopProjectStore'
import type { EditorSurroundings } from './projects/editorSurroundings'
import { createIndexedDbProjectStore } from './platform/indexedDbProjectStore'
import { DESKTOP_BRIDGE_NAME, type DesktopBridge } from '../shared/bridge'
import { provideTextFields } from './editing/textField'
import ProjectsView from './projects/ProjectsView.vue'
import ProjectView from './projects/ProjectView.vue'
import { usePreviewMap } from './projects/usePreviewMap'
import { createEditorSettings, provideEditorSettings } from './settings/editorSettings'
import { createLanguageChoice, provideLanguageChoice } from './settings/languageChoice'
import { usePreviewSettings } from './settings/previewSettings'
import { createShortcutStore, provideShortcuts } from './shortcuts/shortcutStore'
import ShortcutsPanel from './shortcuts/ShortcutsPanel.vue'
import { useShortcutsPanelKey } from './shortcuts/useShortcutsPanelKey'
import { inEveryLanguage, messagesIn } from './i18n/messages'

const desktop = desktopBridgeAt<DesktopBridge>(DESKTOP_BRIDGE_NAME)
const page = createBrowserAppPage(desktop !== undefined)
const keyboardLayout = useKeyboardLayout()
const scheduler = createBrowserScheduler()
const clock = createBrowserClock()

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
    clock,
    now: currentDate,
    audio: createBrowserAudio(),
    saveFiles: createBrowserSaveFiles(),
    authorStyles: browserAuthorStyles,
    newSeed: randomSeed,
    page: browserPlayerPage,
    elements: browserPlayerElements,
    mapScreen: createBrowserMapScreen,
})
const loadSample = createSampleLoader(document, scheduler)
/** Where the identifiers and dates of the projects' edits come from. */
const environment: Environment = { createId: () => crypto.randomUUID(), now: () => currentDate().toISOString() }
const editorSurroundings: EditorSurroundings = {
    now: currentDate,
    scheduler,
    textboxLayout: createBrowserTextboxLayout(),
    measureFontWidth: browserFontWidth,
    measurePicture: browserPictureSize,
    warnBeforeClosing: browserCloseWarning,
    downloadLinks: browserDownloadLinks,
    headerScreen: createBrowserProjectHeaderScreen,
    storyLevelScreen: createBrowserStoryLevelScreen,
    storyGraphScreen: createBrowserStoryGraphScreen,
    storyGraphPointer: browserStoryGraphPointer,
    indexScreen: createBrowserIndexScreen,
    storyboardScreen: createBrowserStoryboardScreen,
    storyboardDrag: browserStoryboardDrag,
    sidewaysScroll: createBrowserSidewaysScroll,
}
const store = desktop === undefined ? createIndexedDbProjectStore() : createDesktopProjectStore(desktop, location.origin)
/** Previews save in the browser, apart from the profiles of Datajack. */
const previewSaves = createStorageSaveStore(() => window.localStorage, 'cyberdeck:preview:')
const { settings: previewSettings, changeSettings: changePreviewSettings } = usePreviewSettings({
    storage: () => window.localStorage,
    keyboardLayout: () => keyboardLayout.value,
})
const openProjectId = ref<string | null>(null)

provideEditorSettings(createEditorSettings(() => window.localStorage))
provideTextFields(createBrowserTextField)

/** Every screen below speaks it, but the preview, which speaks its story's language as Datajack does. */
const languageChoice = createLanguageChoice(createStorageLanguageChoices(() => window.localStorage))

provideLanguageChoice(languageChoice)
const locale = computed(() => localeOfChoice(languageChoice.choice.value, page.system.languages))

provideLocale(locale)
const shortcutStore = createShortcutStore(() => window.localStorage, () => locale.value)

provideShortcuts(shortcutStore)
const { isPanelOpen } = shortcutStore

const {
    previewing,
    previewMap,
    switchLabel,
    preview,
    leavePreview,
    startNewGame,
    switchPreviewMap,
    showPreviewMap,
    closePreviewMap,
    previewFromPoint,
} = usePreviewMap({ saves: previewSaves, scheduler, now: () => clock.now(), messages: () => text.value })
/** The language of the screens shown: the story's during a preview, its routes included. */
const screenLocale = computed(() => {
    const story = previewing.value?.story ?? previewMap.value?.story

    return story === undefined ? locale.value : storyLocale(story.project, locale.value)
})
const text = computed(() => messagesIn(screenLocale.value).app)

watchEffect(() => {
    page.showLanguage(screenLocale.value)
})

/**
 * What the application provides to every screen:
 * - the version and how the page runs, for the projects screen;
 * - the service worker of the web build;
 * - Cyberdeck's own look, never the preview's, which plays as Datajack shows it.
 */
provideApp({
    name: 'Cyberdeck',
    version: __APP_VERSION__,
    isDevelopmentServer: import.meta.env.DEV,
    page,
    scheduler,
    aboutLinks: 'project',
    keepSafe: inEveryLanguage(locale => messagesIn(locale).app.keepSafe),
})

useShortcutsPanelKey({ keys: browserShortcutKeys, store: shortcutStore, hasOwnKeys: () => previewing.value !== null })
</script>

<template>
    <template v-if="openProjectId !== null">
        <!-- Kept while previewing, so that the author comes back to the same tab and draft. -->
        <ProjectView
            v-show="previewing === null && previewMap === null"
            :store="store"
            :environment="environment"
            :surroundings="editorSurroundings"
            :project-id="openProjectId"
            :preview-saves="previewSaves"
            @close="openProjectId = null"
            @preview="preview"
        />
        <LocaleScope :locale="screenLocale">
            <PlayerView
                v-if="previewing !== null"
                :key="previewing.newGame ?? 0"
                :settings="previewSettings"
                :story="previewing.story"
                :save-store="previewSaves"
                :resume-from="previewing.resumeFrom"
                :resumes-from-map="previewing.fromMap === true"
                :leave-label="text.leaveLabel"
                can-inspect
                can-open-map
                ignores-locks
                skips-unread
                @update:settings="changePreviewSettings"
                @leave="leavePreview"
                @new-game="startNewGame"
                @map="showPreviewMap(previewing.story)"
            />
            <MapView
                v-if="previewMap !== null"
                :story="previewMap.story"
                :progress="previewMap.drawn"
                :close-label="text.previewLabel"
                :every-path="previewMap.everyPath"
                :close-inputs="previewSettings.bindings.routes"
                :shows-keys="previewSettings.showKeys"
                :switch-label="switchLabel"
                ignores-locks
                @switch="switchPreviewMap"
                @play="previewFromPoint"
                @close="closePreviewMap"
            />
        </LocaleScope>
    </template>
    <ProjectsView
        v-else
        :store="store"
        :environment="environment"
        :preview-saves="previewSaves"
        :load-sample="loadSample"
        :screen="createBrowserProjectsScreen"
        @open="projectId => openProjectId = projectId"
    />
    <ShortcutsPanel v-if="isPanelOpen" />
</template>
