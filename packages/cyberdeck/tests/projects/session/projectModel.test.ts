import type { PlayableStory, SaveData } from '@cyberdeck/core'
import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createDocumentStarter } from '../../../src/projects/session/documentStarter'
import { createEditorPreview } from '../../../src/projects/session/editorPreview'
import { createNewProject, OpenProject } from '../../../src/projects/session/openProject'
import type { PreviewNote } from '../../../src/model/previewNote'
import { createProjectModel } from '../../../src/projects/session/projectModel'
import { memoryProjectStore } from '../../../src/platform/memoryProjectStore'

const NOW = '2026-12-09T12:00:00.000Z'

/** The model of a new project held in memory, with no chapter yet. */
async function modelOfNewProject(
    describeError = (error: unknown) => `Failed: ${error instanceof Error ? error.message : String(error)}`,
) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)

    return createProjectModel(open, describeError)
}

/** The starter's titles, and its message saying a document is ready. */
const starterMessages = {
    newChapterTitle: ({ number }: { number: string | number }) => `Chapter ${String(number)}`,
    newSceneTitle: ({ number }: { number: string | number }) => `Scene ${String(number)}`,
    documentStarted: ({ title }: { title: string | number }) => `${String(title)} is ready`,
}

describe('project model', () => {
    it('shows the project as stored after a change, with the message it succeeded with', async () => {
        const model = await modelOfNewProject()

        expect(model.chapters.value).toEqual([])
        const succeeded = await model.act(() => model.open.addEmptyDocument('chapter', 'Opening'), () => 'Added')

        expect(succeeded).toBe(true)
        expect(model.chapters.value.map(chapter => chapter.title)).toEqual(['Opening'])
        expect(model.documents.value.map(document => document.title)).toEqual(['Opening'])
        expect(model.message.value).toBe('Added')
        expect(model.errorMessage.value).toBeNull()
    })

    it('words a failed change as the error shown, clearing the message before', async () => {
        const model = await modelOfNewProject()

        model.tell(() => 'Earlier')
        const succeeded = await model.act(() => Promise.reject(new Error('disk full')), () => 'Never said')

        expect(succeeded).toBe(false)
        expect(model.message.value).toBeNull()
        expect(model.errorMessage.value).toBe('Failed: disk full')
        model.clearMessages()
        expect(model.errorMessage.value).toBeNull()
    })

    it('words the message and the error again in the language the editor switches to', async () => {
        const words = { en: { added: 'Added', failed: 'Failed' }, fr: { added: 'Ajouté', failed: 'Échec' } }
        const editorLanguage = ref<'en' | 'fr'>('en')
        const model = await modelOfNewProject(error => `${words[editorLanguage.value].failed}: ${String(error)}`)

        await model.act(() => model.open.addEmptyDocument('chapter', 'Opening'), () => words[editorLanguage.value].added)
        expect(model.message.value).toBe('Added')
        editorLanguage.value = 'fr'
        expect(model.message.value).toBe('Ajouté')
        await model.act(() => Promise.reject(new Error('disk full')))
        expect(model.errorMessage.value).toBe('Échec: Error: disk full')
        editorLanguage.value = 'en'
        expect(model.errorMessage.value).toBe('Failed: Error: disk full')
    })

    it('shows the language the stored project is shown in after a change', async () => {
        const model = await modelOfNewProject()

        await model.act(() => model.open.showLanguage('fr'))
        expect(model.language.value).toBe('fr')
    })
})

describe('document starter', () => {
    /** A starter over a new project, recording the chapters opened in the storyboard. */
    async function starterOverNewProject() {
        const model = await modelOfNewProject()
        const opened: string[] = []
        const starter = createDocumentStarter({
            model,
            open: model.open,
            navigation: { openStoryboard: chapterId => opened.push(chapterId) },
            messages: () => starterMessages,
        })

        return { model, opened, starter }
    }

    it('begins a chapter under the first free title, opens it, then says so', async () => {
        const { model, opened, starter } = await starterOverNewProject()

        await model.act(() => model.open.addEmptyDocument('chapter', 'Chapter 2'))
        await starter.startEmptyDocument('chapter')
        expect(model.chapters.value.map(chapter => chapter.title)).toEqual(['Chapter 2', 'Chapter 3'])
        expect(opened).toEqual([model.chapters.value[1]?.id])
        expect(model.message.value).toBe('Chapter 3 is ready')
    })

    it('numbers scenes apart from chapters, and places a chapter at the index given', async () => {
        const { model, starter } = await starterOverNewProject()

        await starter.startEmptyDocument('chapter')
        await starter.startEmptyDocument('scene')
        await starter.startEmptyDocument('chapter', 0)
        expect(model.chapters.value.map(chapter => chapter.title)).toEqual(['Chapter 2', 'Chapter 1'])
        expect(model.scenes.value.map(scene => scene.title)).toEqual(['Scene 1'])
    })

    it('opens nothing when the chapter could not be added', async () => {
        const model = await modelOfNewProject()
        const opened: string[] = []
        const starter = createDocumentStarter({
            model,
            open: { addEmptyDocument: () => Promise.reject(new Error('read only')) },
            navigation: { openStoryboard: chapterId => opened.push(chapterId) },
            messages: () => starterMessages,
        })

        await starter.startEmptyDocument('chapter')
        expect(opened).toEqual([])
        expect(model.errorMessage.value).toBe('Failed: read only')
    })
})

describe('editor preview', () => {
    const story = { title: 'The Letter' } as unknown as PlayableStory
    const save = { chapterId: 'chapter-1' } as unknown as SaveData

    /** A preview over a model, playing into `played`, with `note` as how the page was reached. */
    async function previewWith(note: PreviewNote | null) {
        const model = await modelOfNewProject()
        const played: { story: PlayableStory; resumeFrom: SaveData | null }[] = []
        const asked: string[] = []
        const preview = createEditorPreview({
            model,
            open: {
                playable: fromChapterId => {
                    asked.push(`from ${String(fromChapterId)}`)
                    return Promise.resolve(story)
                },
                previewFrom: (chapterId, nodeId, now) => {
                    asked.push(`${chapterId}:${nodeId} at ${now.toISOString()}`)
                    return Promise.resolve({ story, resumeFrom: save, note })
                },
            },
            play: (playedStory, resumeFrom) => played.push({ story: playedStory, resumeFrom }),
            now: () => new Date(NOW),
            describeNote: reached => `Note: ${reached}`,
        })

        return { model, played, asked, preview }
    }

    it('plays from a chapter with no save', async () => {
        const { model, played, asked, preview } = await previewWith(null)

        await preview.preview('chapter-1')
        expect(asked).toEqual(['from chapter-1'])
        expect(played).toEqual([{ story, resumeFrom: null }])
        expect(model.message.value).toBeNull()
    })

    it('plays from a page at the time given, saying how it was reached', async () => {
        const { model, played, asked, preview } = await previewWith('unreached')

        await preview.previewFrom('chapter-1', 'node-2')
        expect(asked).toEqual([`chapter-1:node-2 at ${NOW}`])
        expect(played).toEqual([{ story, resumeFrom: save }])
        expect(model.message.value).toBe('Note: unreached')
    })

    it('leaves an empty message when the page was reached plainly', async () => {
        const { model, preview } = await previewWith(null)

        await preview.previewFrom('chapter-1', 'node-2')
        expect(model.message.value).toBe('')
    })
})
