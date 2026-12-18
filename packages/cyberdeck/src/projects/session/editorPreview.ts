/** Playing the story being written, from a chapter or from a page or choice, as a player would. */

import { injectProvided } from '@cyberdeck/stage'
import type { PlayableStory, SaveData } from '@cyberdeck/core'
import { provide, type InjectionKey } from 'vue'
import { INSIDE_PROJECT } from './provided'
import type { OpenProject } from './openProject'
import type { PreviewNote } from '../../model/previewNote'
import type { ProjectModel } from './projectModel'

export interface EditorPreview {
    /** Plays from the start of a chapter, or of the story when null. */
    preview: (fromChapterId: string | null) => Promise<void>
    /** Plays from a page or choice, reached the way a player could. */
    previewFrom: (chapterId: string, nodeId: string) => Promise<void>
}

export interface EditorPreviewDependencies {
    model: Pick<ProjectModel, 'act'>
    open: Pick<OpenProject, 'playable' | 'previewFrom'>
    /** Hands the story to the player, resumed from the save given. */
    play: (story: PlayableStory, resumeFrom: SaveData | null) => void
    now: () => Date
    /** Words what the author should know about how the page was reached. */
    describeNote: (note: PreviewNote) => string
}

export function createEditorPreview(dependencies: EditorPreviewDependencies): EditorPreview {
    const { model, open, play, now, describeNote } = dependencies

    async function preview(fromChapterId: string | null) {
        await model.act(async () => play(await open.playable(fromChapterId), null))
    }

    async function previewFrom(chapterId: string, nodeId: string) {
        let note: PreviewNote | null = null

        await model.act(async () => {
            const prepared = await open.previewFrom(chapterId, nodeId, now())

            note = prepared.note
            play(prepared.story, prepared.resumeFrom)
        }, () => note === null ? '' : describeNote(note))
    }

    return { preview, previewFrom }
}

const EDITOR_PREVIEW: InjectionKey<EditorPreview> = Symbol('editor preview')

export function provideEditorPreview(preview: EditorPreview): void {
    provide(EDITOR_PREVIEW, preview)
}

export function useEditorPreview(): EditorPreview {
    return injectProvided(EDITOR_PREVIEW, 'editor preview', INSIDE_PROJECT)
}
