<script setup lang="ts">
import type { Environment } from '@cyberdeck/core'
import {
    AboutApp,
    AppLookButton,
    NewVersionBar,
    SampleCard,
    SampleNotLoadedNote,
    StyledMessage,
    code,
    renderedElements,
    styledMessage,
    useAboutApp,
    useLocale,
    type SampleLoader,
    type SaveStore,
} from '@cyberdeck/stage'
import { computed, onMounted } from 'vue'
import { samples } from 'virtual:samples'
import { errorText } from './session/authorError'
import LanguageSelect from '../settings/LanguageSelect.vue'
import type { ProjectStore } from './session/projectStore'
import { useProjectsScreen, type ProjectsScreenFactory } from './useProjectsScreen'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

const props = defineProps<{
    store: ProjectStore
    environment: Environment
    previewSaves: SaveStore
    loadSample: SampleLoader
    /** Makes the screen the focus moves on, over the view's buttons. */
    screen: ProjectsScreenFactory
}>()
const emit = defineEmits<{ open: [projectId: string] }>()

const locale = useLocale()
const text = useCyberdeckMessages('projects')
const common = useCyberdeckMessages('common')
/** The buttons the focus goes back to: the clashing sample's *Open mine*, and each sample's start. */
const buttons = renderedElements(HTMLElement)
const OPEN_MINE = 'open-mine'
const sampleStartKey = (sampleId: string) => `start-${sampleId}`
const projectsScreen = useProjectsScreen({
    store: props.store,
    environment: props.environment,
    previewSaves: props.previewSaves,
    samples,
    loadSample: props.loadSample,
    about: useAboutApp(),
    locale: () => locale.value,
    messages: () => text.value,
    common: () => common.value,
    describeError: error => errorText(error, locale.value),
    openProject: projectId => emit('open', projectId),
    screen: props.screen({
        openMine: () => buttons.get(OPEN_MINE),
        sampleStart: sampleId => buttons.get(sampleStartKey(sampleId)),
    }),
})
const {
    projects,
    rows,
    isLoaded,
    newName,
    deletingId,
    erasingId,
    isConfirmingErase,
    projectsFolder,
    message,
    errorMessage,
    loadingSampleId,
    clashing,
    sampleError,
    eraseQuestion,
    sampleButtonLabel,
    shelf,
} = projectsScreen
const folderMessage = computed(() => styledMessage(text.value.folder, { folder: code(projectsFolder.value ?? '') }))

onMounted(projectsScreen.load)
</script>

<template>
    <main class="app-screen editor-page">
        <NewVersionBar />
        <header class="page-header">
            <h1>Cyberdeck</h1>
            <div class="header-tools">
                <LanguageSelect />
                <AppLookButton class="button" />
            </div>
        </header>

        <h2 class="section-title">{{ text.projects }}</h2>
        <p
            v-if="projectsFolder !== null"
            class="muted folder"
        >
            <StyledMessage v-bind="folderMessage" />
            <button
                class="link-button"
                @click="projectsScreen.chooseFolder"
            >{{ text.changeFolder }}</button>
        </p>
        <p
            v-if="isLoaded && projects.length === 0"
            class="muted"
        >{{ text.noProject }}</p>
        <ul class="projects">
            <li
                v-for="{ project, details, deleteQuestion } in rows"
                :key="project.id"
                class="project"
            >
                <div
                    v-if="deletingId === project.id"
                    class="confirmation"
                >
                    <p>{{ deleteQuestion }}</p>
                    <div class="actions">
                        <button
                            class="button danger"
                            @click="projectsScreen.remove(project)"
                        >{{ text.delete }}</button>
                        <button
                            class="button"
                            @click="projectsScreen.cancelDelete"
                        >{{ common.cancel }}</button>
                    </div>
                </div>
                <div
                    v-else-if="erasingId === project.id"
                    class="confirmation"
                >
                    <p>{{ text.confirmErasePreview({ name: project.name }) }}</p>
                    <div class="actions">
                        <button
                            class="button danger"
                            @click="projectsScreen.erasePreviewData(project, { saves: false, progress: true })"
                        >{{ text.erasePreviewProgress }}</button>
                        <button
                            class="button danger"
                            @click="projectsScreen.erasePreviewData(project, { saves: true, progress: false })"
                        >{{ text.erasePreviewSaves }}</button>
                        <button
                            class="button danger"
                            @click="projectsScreen.erasePreviewData(project, { saves: true, progress: true })"
                        >{{ text.erasePreviewBoth }}</button>
                        <button
                            class="button"
                            @click="projectsScreen.cancelErasePreviewData"
                        >{{ common.cancel }}</button>
                    </div>
                </div>
                <template v-else>
                    <button
                        class="open-project"
                        @click="projectsScreen.open(project.id)"
                    >
                        <span class="project-name">{{ project.name }}</span>
                        <span class="muted">{{ details }}</span>
                    </button>
                    <button
                        class="link-button"
                        @click="projectsScreen.askErasePreviewData(project.id)"
                    >{{ text.erasePreviewData }}</button>
                    <button
                        class="link-button"
                        @click="projectsScreen.askDelete(project.id)"
                    >{{ text.delete }}</button>
                </template>
            </li>
        </ul>

        <h2 class="section-title">{{ text.newProject }}</h2>
        <form
            class="new-project"
            @submit.prevent="projectsScreen.create"
        >
            <label class="field name">
                <span>{{ text.name }}</span>
                <input
                    v-model="newName"
                    class="text-input"
                    autocomplete="off"
                >
            </label>
            <button
                class="button primary"
                type="submit"
                :disabled="newName.trim() === ''"
            >{{ text.create }}</button>
        </form>
        <p class="muted">{{ text.languageComesWithText }}</p>

        <h2 class="section-title">{{ text.newFromSample }}</h2>
        <p class="muted">{{ text.samplesIntro }}</p>
        <ul class="samples">
            <SampleCard
                v-for="{ sample, shown } in shelf"
                :key="sample.id"
                :sample="shown"
            >
                <div
                    v-if="clashing?.sample.id === sample.id"
                    class="confirmation"
                >
                    <p>{{ text.sampleExists({ name: sample.name }) }}</p>
                    <div class="actions">
                        <button
                            :ref="element => buttons.keep(OPEN_MINE, element)"
                            class="button primary"
                            @click="projectsScreen.openMine"
                        >{{ text.openMine }}</button>
                        <button
                            class="button"
                            @click="projectsScreen.makeFreshCopy"
                        >{{ text.freshCopy }}</button>
                        <button
                            class="button"
                            @click="projectsScreen.cancelClash"
                        >{{ common.cancel }}</button>
                    </div>
                </div>
                <button
                    v-else
                    :ref="element => buttons.keep(sampleStartKey(sample.id), element)"
                    class="button"
                    :disabled="loadingSampleId !== null"
                    @click="projectsScreen.startFromSample(sample)"
                >
                    {{ sampleButtonLabel(sample.id) }}
                </button>
                <p
                    v-if="sampleError?.sampleId === sample.id"
                    class="error"
                    role="alert"
                ><SampleNotLoadedNote
                    :sample="shown.name"
                    :otherwise="sampleError?.text ?? ''"
                /></p>
            </SampleCard>
        </ul>

        <h2 class="section-title">{{ text.backups }}</h2>
        <label class="button file-button">
            {{ text.restoreBackup }}
            <input
                type="file"
                accept=".zip,application/zip"
                @change="projectsScreen.restore(($event.target as HTMLInputElement).files?.[0])"
            >
        </label>
        <p class="muted">{{ text.backupReplaces }}</p>

        <section class="erase">
            <button
                v-if="!isConfirmingErase"
                class="link-button"
                @click="projectsScreen.askEraseAll"
            >{{ text.eraseAll }}</button>
            <div
                v-else
                class="confirmation"
            >
                <p>{{ eraseQuestion }}</p>
                <div class="actions">
                    <button
                        class="button"
                        @click="projectsScreen.eraseAll(false)"
                    >{{ text.erasePreviews }}</button>
                    <button
                        class="button danger"
                        :disabled="projects.length === 0"
                        @click="projectsScreen.eraseAll(true)"
                    >{{ text.eraseEverything }}</button>
                    <button
                        class="button"
                        @click="projectsScreen.cancelEraseAll"
                    >{{ common.cancel }}</button>
                </div>
            </div>
        </section>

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
        <AboutApp />
    </main>
</template>

<style scoped>
.confirmation p {
  margin: 0;
}

.erase {
  margin-top: 40px;
}

.page-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px 24px;
}

.projects {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.project {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  border: var(--look-border-width) var(--look-border-style) var(--look-border-colour);
  border-radius: 8px;
  background: var(--look-surface);
}

.open-project {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.project-name {
  font-size: 18px;
  font-weight: 600;
}

.open-project:hover .project-name,
.open-project:focus-visible .project-name {
  color: var(--look-accent);
}

.folder {
  margin: 0 0 12px;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.new-project {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 16px;
}

.new-project .name {
  flex: 1 1 260px;
}

.samples {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
