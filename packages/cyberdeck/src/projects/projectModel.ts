/**
 * The open project as the editor's tabs share it: what is stored, shown again after every change,
 * and the message saying how the last change went. ProjectEditor creates one per project opened.
 */

import { injectProvided } from '@cyberdeck/stage'
import type { ChapterDocument, ChapterView, ProjectDocument } from '@cyberdeck/core'
import { computed, provide, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import { INSIDE_PROJECT } from '../provided'
import type { OpenProject } from './openProject'

export interface ProjectModel {
    open: OpenProject
    project: Readonly<ShallowRef<ProjectDocument>>
    chapters: Readonly<ShallowRef<ChapterDocument[]>>
    /** Pages of no chapter, played wherever a `[play]` names them. Stored as chapters are. */
    scenes: Readonly<ShallowRef<ChapterDocument[]>>
    /** The chapters, then the scenes. */
    documents: Readonly<Ref<ChapterDocument[]>>
    /** The language the story is shown in: chapters and scenes are its texts in it, hollow where it has none yet. */
    language: Readonly<Ref<string>>
    /** Every text of the story, in each of its languages: what names are used by. */
    everyText: Readonly<ShallowRef<ChapterView[]>>
    /** What the last change did, when it says so. */
    message: Readonly<Ref<string | null>>
    /** Why the last change failed. */
    errorMessage: Readonly<Ref<string | null>>
    /**
     * Runs a change, then shows the project as stored. An error becomes the message shown. Resolves to
     * whether it succeeded.
     */
    act: (change: () => Promise<unknown>, successMessage?: string | (() => string)) => Promise<boolean>
    /** Shows a message of its own, in place of the one the last change left. */
    tell: (message: string) => void
    clearMessages: () => void
}

/** The project `open` as the editor shows it. `describeError` words what a failed change threw. */
export function createProjectModel(open: OpenProject, describeError: (error: unknown) => string): ProjectModel {
    const project = shallowRef<ProjectDocument>(open.project)
    const chapters = shallowRef<ChapterDocument[]>(open.chapters)
    const scenes = shallowRef<ChapterDocument[]>(open.scenes)
    const language = ref(open.language)
    const everyText = shallowRef<ChapterView[]>(open.everyText)
    const message = ref<string | null>(null)
    const errorMessage = ref<string | null>(null)

    function showStored() {
        project.value = open.project
        chapters.value = open.chapters
        scenes.value = open.scenes
        everyText.value = open.everyText
        language.value = open.language
    }

    function clearMessages() {
        message.value = null
        errorMessage.value = null
    }

    async function act(change: () => Promise<unknown>, successMessage?: string | (() => string)) {
        clearMessages()

        try {
            await change()
            message.value = typeof successMessage === 'function' ? successMessage() : successMessage ?? null
            return true
        } catch (error) {
            errorMessage.value = describeError(error)
            return false
        } finally {
            showStored()
        }
    }

    return {
        open,
        project,
        chapters,
        scenes,
        documents: computed(() => [...chapters.value, ...scenes.value]),
        language,
        everyText,
        message,
        errorMessage,
        act,
        tell: (text: string) => {
            message.value = text
        },
        clearMessages,
    }
}

const PROJECT_MODEL: InjectionKey<ProjectModel> = Symbol('project model')

export function provideProjectModel(model: ProjectModel): void {
    provide(PROJECT_MODEL, model)
}

export function useProjectModel(): ProjectModel {
    return injectProvided(PROJECT_MODEL, 'project model', INSIDE_PROJECT)
}
