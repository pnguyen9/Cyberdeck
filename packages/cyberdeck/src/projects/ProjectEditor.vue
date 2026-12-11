<script setup lang="ts">
import {
    languageName,
    languagesOf,
    type PlayableStory,
    type SaveData,
} from '@cyberdeck/core'
import { AppLookButton, useLocale, useMessages } from '@cyberdeck/stage'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import { editorMessages } from '../i18n/editorMessages'
import { errorText } from '../i18n/errorMessages'
import { projectsMessages } from '../i18n/projectsMessages'
import LanguageSelect from '../settings/LanguageSelect.vue'
import CastTab from './CastTab.vue'
import DefinitionsTab from './DefinitionsTab.vue'
import DetailsTab from './DetailsTab.vue'
import { createDocumentStarter, provideDocumentStarter } from './documentStarter'
import { provideEditorSurroundings, type EditorSurroundings } from './editorSurroundings'
import { createEditorNavigation, EDITOR_TABS, provideEditorNavigation } from './editorNavigation'
import { createEditorPreview, provideEditorPreview } from './editorPreview'
import ExportTab from './ExportTab.vue'
import ImportTab from './ImportTab.vue'
import { createImportDraft, provideImportDraft } from './importDraft'
import IndexTab from './IndexTab.vue'
import LanguagePicker from './LanguagePicker.vue'
import StoryboardTab from './StoryboardTab.vue'
import type { OpenProject } from './openProject'
import { createProjectModel, provideProjectModel } from './projectModel'
import { useShortcuts } from '../shortcuts/shortcutStore'
import { actionFor } from '../shortcuts/shortcuts'
import { formatSize, safeFileName, usePreparedDownload } from './preparedDownload'

const props = defineProps<{ open: OpenProject; surroundings: EditorSurroundings }>()
const emit = defineEmits<{ close: []; preview: [story: PlayableStory, resumeFrom: SaveData | null] }>()

const locale = useLocale()
const text = useMessages(editorMessages)
const common = useMessages(commonMessages)
const projectsText = useMessages(projectsMessages)

const model = createProjectModel(props.open, error => errorText(error, locale.value))
const { project, chapters, language, everyText, message, errorMessage, act } = model
const navigation = createEditorNavigation({
    initialTab: chapters.value.length === 0 ? 'import' : 'storyboard',
    clearMessages: model.clearMessages,
})
const { tab, whenFree, switchTab, showTab } = navigation
const { preview } = provideEditorParts()

/** The project's parts, provided to the tabs: each tab takes only those it uses. */
function provideEditorParts() {
    const editorPreview = createEditorPreview({
        model,
        open: props.open,
        play: (story, resumeFrom) => emit('preview', story, resumeFrom),
        now: props.surroundings.now,
        describeNote: note => text.value.previewNotes[note],
    })

    provideEditorSurroundings(props.surroundings)
    provideProjectModel(model)
    provideEditorNavigation(navigation)
    provideEditorPreview(editorPreview)
    provideImportDraft(createImportDraft())
    provideDocumentStarter(createDocumentStarter({
        model,
        open: props.open,
        navigation,
        titleOf: (kind, number) => kind === 'chapter' ? text.value.newChapterTitle(number) : text.value.newSceneTitle(number),
        startedMessage: title => text.value.documentStarted(title),
    }))
    return editorPreview
}

/** A language being picked: to add to the story, or to set right the one a story of one language is in. */
const pickingLanguage = ref<'add' | 'change' | null>(null)
const languagePicked = ref('')
/** A language added by mistake, with no text yet, can be taken out again. */
const isShownLanguageEmpty = computed(() => language.value !== languagesOf(project.value)[0]
    && !everyText.value.some(text => text.language === language.value && text.hollow !== true))

/** Shows the story in another of its languages, or in a new one. Nothing unsaved is lost on the way. */
function showLanguage(code: string) {
    pickingLanguage.value = null
    whenFree(() => void act(() => props.open.showLanguage(code)))
}

function startPicking(purpose: 'add' | 'change') {
    languagePicked.value = ''
    pickingLanguage.value = purpose
}

function confirmLanguage() {
    const code = languagePicked.value

    if (code === '') {
        return
    }

    if (pickingLanguage.value === 'change') {
        pickingLanguage.value = null
        void act(() => props.open.changeLanguage(code))
    } else {
        showLanguage(code)
    }
}

function removeShownLanguage() {
    const code = language.value

    whenFree(() => void act(() => props.open.removeLanguage(code)))
}

const renaming = ref<string | null>(null)
const backupDownload = usePreparedDownload(props.surroundings.downloadLinks)
const { shortcuts, isPanelOpen, openPanel } = useShortcuts()

async function confirmRename() {
    const name = renaming.value

    if (name !== null && await act(() => props.open.rename(name))) {
        renaming.value = null
    }
}

async function backUp() {
    await act(async () =>
        backupDownload.offer(
            text.value.backupFileName(safeFileName(props.open.project.name, locale.value)),
            await props.open.backup(props.surroundings.now()),
        ))
}

/** Shortcuts of the whole project, which work while typing too: they all take Alt by default. */
function onKeydown(event: KeyboardEvent) {
    if (isPanelOpen.value || !event.altKey && !event.ctrlKey && !event.metaKey) {
        return
    }

    if (navigation.followShortcut(actionFor(shortcuts.value, event, 'Everywhere'))) {
        event.preventDefault()
    }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
    <main class="app-screen editor-page">
        <header class="header">
            <button
                class="link-button"
                @click="whenFree(() => emit('close'))"
            >{{ projectsText.backToProjects }}</button>
            <div class="title-row">
                <form
                    v-if="renaming !== null"
                    class="rename"
                    @submit.prevent="confirmRename"
                >
                    <input
                        v-model="renaming"
                        class="text-input"
                        :aria-label="text.projectName"
                        autocomplete="off"
                    >
                    <button
                        class="button primary small"
                        type="submit"
                    >{{ common.rename }}</button>
                    <button
                        class="button small"
                        type="button"
                        @click="renaming = null"
                    >{{ common.cancel }}</button>
                </form>
                <h1 v-else>
                    {{ project.name }}
                    <button
                        class="link-button"
                        @click="renaming = project.name"
                    >{{ common.rename }}</button>
                </h1>
                <div class="header-tools">
                    <LanguageSelect />
                    <AppLookButton class="button" />
                    <button
                        class="button"
                        :title="text.keyboardShortcuts"
                        @click="openPanel"
                    >{{ text.shortcuts }}</button>
                    <button
                        class="button"
                        @click="backUp"
                    >{{ text.backUp }}</button>
                    <button
                        class="button primary"
                        :disabled="chapters.length === 0"
                        @click="preview(null)"
                    >{{ text.preview }}</button>
                </div>
            </div>
            <div
                class="story-language"
                role="group"
                :aria-label="text.storyLanguage"
                aria-describedby="story-language-help"
            >
                <span class="muted">{{ text.storyLanguage }}</span>
                <button
                    v-for="code in languagesOf(project)"
                    :key="code"
                    class="button small"
                    :class="{ primary: code === language }"
                    :aria-pressed="code === language"
                    @click="code !== language && showLanguage(code)"
                >
                    {{ languageName(code, locale) ?? code }}
                </button>
                <button
                    class="link-button"
                    @click="startPicking('add')"
                >{{ text.addLanguage }}</button>
                <button
                    v-if="languagesOf(project).length === 1"
                    class="link-button"
                    @click="startPicking('change')"
                >{{ text.changeLanguage }}</button>
                <button
                    v-if="isShownLanguageEmpty"
                    class="link-button"
                    @click="removeShownLanguage"
                >{{ text.removeLanguage }}</button>
                <span
                    id="story-language-help"
                    class="muted"
                >{{ text.storyLanguageHelp }}</span>
            </div>
            <form
                v-if="pickingLanguage !== null"
                class="add-language"
                @submit.prevent="confirmLanguage"
            >
                <LanguagePicker
                    v-model="languagePicked"
                    :label="pickingLanguage === 'add' ? text.languageToAdd : text.languageOfStory"
                    :is-focused="true"
                />
                <button
                    class="button primary small"
                    type="submit"
                    :disabled="languagePicked === ''"
                >{{ pickingLanguage === 'add' ? text.addThisLanguage : text.changeToThisLanguage }}</button>
                <button
                    class="button small"
                    type="button"
                    @click="pickingLanguage = null"
                >{{ common.cancel }}</button>
                <span class="muted">{{ pickingLanguage === 'add' ? text.addLanguageHelp : text.changeLanguageHelp }}</span>
            </form>
            <p
                v-if="backupDownload.prepared.value !== null"
                class="backup"
            >
                <a
                    class="download"
                    :href="backupDownload.prepared.value.url"
                    :download="backupDownload.prepared.value.fileName"
                >
                    {{ common.download(backupDownload.prepared.value.fileName) }}
                </a>
                <span class="muted"> {{ text.backupHelp(formatSize(backupDownload.prepared.value.byteSize, locale)) }}</span>
            </p>
        </header>

        <nav
            class="tabs"
            :aria-label="text.tabsLabel"
        >
            <button
                v-for="tabId in EDITOR_TABS"
                :key="tabId"
                class="tab"
                :class="{ current: tab === tabId }"
                :aria-current="tab === tabId ? 'page' : undefined"
                @click="switchTab(tabId)"
            >
                {{ text.tabs[tabId] }}
            </button>
        </nav>

        <p
            v-if="message !== null"
            class="message"
            role="status"
        >{{ message }}</p>
        <p
            v-if="errorMessage !== null"
            class="error"
            role="alert"
        >{{ errorMessage }}</p>

        <StoryboardTab
            v-if="tab === 'storyboard'"
            @import="showTab('import')"
        />
        <!-- Straight to the story's chapters, keeping the message that says what was imported. -->
        <ImportTab
            v-else-if="tab === 'import'"
            @imported="navigation.showImportedStory()"
        />
        <CastTab v-else-if="tab === 'cast'" />
        <DefinitionsTab v-else-if="tab === 'definitions'" />
        <IndexTab v-else-if="tab === 'index'" />
        <DetailsTab v-else-if="tab === 'details'" />
        <ExportTab v-else />
    </main>
</template>

<style scoped>
.header {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.header > .link-button {
  align-self: flex-start;
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px 24px;
}

h1 .link-button {
  margin-left: 8px;
  font-weight: 400;
}

.rename {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rename .text-input {
  width: auto;
  min-width: 240px;
}

.story-language {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.add-language {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.add-language .language-picker {
  min-width: 320px;
}

.backup {
  margin: 0;
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 24px 0 16px;
  border-bottom: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
}

.tab {
  padding: 8px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  font: inherit;
  color: var(--look-soft);
  cursor: pointer;
}

.tab.current {
  border-bottom-color: var(--look-accent);
  color: var(--look-accent);
}

.tab:hover,
.tab:focus-visible {
  color: var(--look-text);
}
</style>
