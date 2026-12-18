/** Beginning a chapter or a scene with no page yet, under the first free title, and opening it to write it. */

import { injectProvided } from '@cyberdeck/stage'
import { provide, type InjectionKey } from 'vue'
import { INSIDE_PROJECT } from './provided'
import type { EditorNavigation } from './editorNavigation'
import type { OpenProject } from './openProject'
import type { ProjectModel } from './projectModel'
import type { Messages } from '../../i18n/messages'

export type DocumentKind = 'chapter' | 'scene'

export interface DocumentStarter {
    /** Begins a chapter, or a scene, a chapter at `atIndex` when given, and opens it in the storyboard. */
    startEmptyDocument: (kind: DocumentKind, atIndex?: number) => Promise<void>
}

export interface DocumentStarterDependencies {
    model: Pick<ProjectModel, 'act' | 'chapters' | 'scenes' | 'documents' | 'tell'>
    open: Pick<OpenProject, 'addEmptyDocument'>
    navigation: Pick<EditorNavigation, 'openStoryboard'>
    /** The titles `Chapter N` and `Scene N`, and the message saying the document was started, in the author's language. */
    messages: () => Pick<Messages['editor'], 'newChapterTitle' | 'newSceneTitle' | 'documentStarted'>
}

export function createDocumentStarter(dependencies: DocumentStarterDependencies): DocumentStarter {
    const { model, open, navigation, messages } = dependencies
    const titleOf = (kind: DocumentKind, number: number) => kind === 'chapter' ? messages().newChapterTitle({ number }) : messages().newSceneTitle({ number })

    /** The first `Chapter N` or `Scene N` free: renamed at will in Chapters. */
    function freeTitle(kind: DocumentKind): string {
        const taken = new Set(model.documents.value.map(document => document.title))
        let number = (kind === 'chapter' ? model.chapters.value.length : model.scenes.value.length) + 1

        while (taken.has(titleOf(kind, number))) {
            number++
        }
        return titleOf(kind, number)
    }

    async function startEmptyDocument(kind: DocumentKind, atIndex?: number) {
        const title = freeTitle(kind)
        const started: { documentId: string | null } = { documentId: null }

        if (await model.act(async () => {
            started.documentId = await open.addEmptyDocument(kind, title, atIndex)
        }) && started.documentId !== null) {
            navigation.openStoryboard(started.documentId)
            // Said once there: showing a tab clears the message of the one left.
            model.tell(() => messages().documentStarted({ title }))
        }
    }

    return { startEmptyDocument }
}

const DOCUMENT_STARTER: InjectionKey<DocumentStarter> = Symbol('document starter')

export function provideDocumentStarter(starter: DocumentStarter): void {
    provide(DOCUMENT_STARTER, starter)
}

export function useDocumentStarter(): DocumentStarter {
    return injectProvided(DOCUMENT_STARTER, 'document starter', INSIDE_PROJECT)
}
