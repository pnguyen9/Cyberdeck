<script setup lang="ts">
import type { Environment, PlayableStory, SaveData } from '@cyberdeck/core'
import { keepWithIds, useLocale, type SaveStore } from '@cyberdeck/stage'
import { errorText } from './session/authorError'
import { OpenProject } from './session/openProject'
import type { EditorSurroundings } from './editorSurroundings'
import ProjectEditor from './ProjectEditor.vue'
import type { ProjectStore } from './session/projectStore'
import { useOpenedProject } from './useOpenedProject'
import { useCyberdeckMessages } from '../i18n/useCyberdeckMessages'

const props = defineProps<{
    store: ProjectStore
    environment: Environment
    /** What the editor's tabs work with, which ProjectEditor provides to them. */
    surroundings: EditorSurroundings
    projectId: string
    /** The previews' progress and saves, whose identifiers follow the story's when opening changes them. */
    previewSaves: SaveStore
}>()
const emit = defineEmits<{ close: []; preview: [story: PlayableStory, resumeFrom: SaveData | null] }>()

const locale = useLocale()
const text = useCyberdeckMessages('projects')
const { open, errorMessage } = useOpenedProject({
    open: () => OpenProject.open(props.store, props.projectId, props.environment, changes => keepWithIds(props.previewSaves, props.projectId, changes)),
    failureMessage: error => text.value.cannotOpen({ reason: errorText(error, locale.value) }),
})
</script>

<template>
    <ProjectEditor
        v-if="open !== null"
        :open="open"
        :surroundings="surroundings"
        @close="emit('close')"
        @preview="(story, resumeFrom) => emit('preview', story, resumeFrom)"
    />
    <main
        v-else-if="errorMessage !== null"
        class="app-screen editor-page"
    >
        <button
            class="link-button"
            @click="emit('close')"
        >{{ text.backToProjects }}</button>
        <p
            class="error"
            role="alert"
        >{{ errorMessage }}</p>
    </main>
</template>
