/**
 * The open project as the editor's tabs share it: what is stored, shown again after every change,
 * and the message saying how the last change went. ProjectEditor creates one per project opened.
 */

import { injectProvided } from '@cyberdeck/stage'
import type { ChapterDocument, ChapterView, ProjectDocument } from '@cyberdeck/core'
import { computed, provide, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import { INSIDE_PROJECT } from './provided'
import type { OpenProject } from './openProject'
import { createOutcomeMessages } from './outcomeMessages'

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
     * whether it succeeded. `successMessage` words the outcome each time the message is shown, so that it
     * follows the editor's language; the values it names are the ones taken when the change was made.
     */
    act: (change: () => Promise<unknown>, successMessage?: () => string) => Promise<boolean>
    /** Shows a message of its own, in place of the one the last change left, worded each time it is shown. */
    tell: (message: () => string) => void
    clearMessages: () => void
}

/**
 * The project `open` as the editor shows it. `describeError` words what a failed change threw, in the editor's
 * current language: the error is kept, and worded again after a language switch.
 */
export function createProjectModel(open: OpenProject, describeError: (error: unknown) => string): ProjectModel {
    const project = shallowRef<ProjectDocument>(open.project)
    const chapters = shallowRef<ChapterDocument[]>(open.chapters)
    const scenes = shallowRef<ChapterDocument[]>(open.scenes)
    const language = ref(open.language)
    const everyText = shallowRef<ChapterView[]>(open.everyText)
    const outcome = createOutcomeMessages(describeError)

    function showStored() {
        project.value = open.project
        chapters.value = open.chapters
        scenes.value = open.scenes
        everyText.value = open.everyText
        language.value = open.language
    }

    async function act(change: () => Promise<unknown>, successMessage?: () => string) {
        outcome.clear()

        try {
            await change()

            if (successMessage !== undefined) {
                outcome.tell(successMessage)
            }
            return true
        } catch (error) {
            outcome.fail(error)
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
        message: outcome.message,
        errorMessage: outcome.errorMessage,
        act,
        tell: outcome.tell,
        clearMessages: outcome.clear,
    }
}

const PROJECT_MODEL: InjectionKey<ProjectModel> = Symbol('project model')

export function provideProjectModel(model: ProjectModel): void {
    provide(PROJECT_MODEL, model)
}

export function useProjectModel(): ProjectModel {
    return injectProvided(PROJECT_MODEL, 'project model', INSIDE_PROJECT)
}
