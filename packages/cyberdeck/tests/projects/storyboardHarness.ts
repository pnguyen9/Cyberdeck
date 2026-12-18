import { flattenStoredNodes, previewImport, type ChapterDocument, type StoredNode } from '@cyberdeck/core'
import { expect } from 'vitest'
import { computed, nextTick, ref, shallowRef } from 'vue'
import { storyWords } from '../../src/i18n/storyWords'
import type { StoryboardRequest } from '../../src/projects/session/editorNavigation'
import { createNewProject, OpenProject } from '../../src/projects/session/openProject'
import type { ProjectModel } from '../../src/projects/session/projectModel'
import type { ScreenRect, StoryboardScreen, FocusPlace } from '../../src/projects/storyboard/storyboardScreen'
import { useStoryboardTab } from '../../src/projects/storyboard/useStoryboardTab'
import { DEFAULT_SHORTCUTS } from '../../src/shortcuts/shortcuts'
import type { Locale } from '@cyberdeck/stage'
import { inScope } from '@cyberdeck/stage/testing'
import { memoryProjectStore } from '../../src/platform/memoryProjectStore'
import { messagesIn } from '../../src/i18n/messages'
import { problemMessage } from '../../src/i18n/problemSentences'

const layout = { lineWidth: 40, maxLines: 2, measureText: (text: string) => Array.from(text).length }
const NOW = '2026-12-09T12:00:00.000Z'

/** The screen as a test sees it: what was focused and scrolled to, with the rectangles the test lays out. */
function fakeScreen() {
    const calls: string[] = []
    const rects = new Map<string, ScreenRect>()
    const place = ref<FocusPlace>('elsewhere')
    const screen: StoryboardScreen = {
        focusBoard: () => calls.push('board'),
        focusEditor: () => calls.push('editor'),
        focusStoryLevel: () => calls.push('story'),
        scrollToElement: elementId => calls.push(`scroll:${elementId}`),
        rectOf: elementId => rects.get(elementId),
        focusPlace: () => place.value,
    }

    return { screen, calls, rects, place }
}

/**
 * The storyboard's presenters over a project held in memory, made from the text given, with the
 * editor's shared state as ProjectEditor keeps it and the first chapter shown. Warnings, such as
 * pages never reached, are allowed; errors are not.
 */
export async function storyboardOver(storyText: string) {
    let nextId = 1
    const environment = { createId: () => `id-${String(nextId++)}`, now: () => NOW }
    const memory = memoryProjectStore()
    const created = await createNewProject(memory.store, 'The Letter', 'en', environment)
    const open = await OpenProject.open(memory.store, created.id, environment)
    const preview = previewImport(storyText, open.project, layout)

    expect(preview.problems.filter(problem => problem.severity === 'error')).toEqual([])
    await open.importText(preview, { type: 'newChapters' }, 'letter.txt')

    const project = shallowRef(open.project)
    const chapters = shallowRef<ChapterDocument[]>(open.chapters)
    const scenes = shallowRef<ChapterDocument[]>(open.scenes)
    const documents = computed(() => [...chapters.value, ...scenes.value])
    const successes: string[] = []
    const previews: string[] = []
    const storyboardRequest = ref<StoryboardRequest | null>(null)

    function showStored() {
        project.value = open.project
        chapters.value = open.chapters
        scenes.value = open.scenes
    }
    const act: ProjectModel['act'] = async (change, successMessage) => {
        try {
            await change()
            successes.push(successMessage?.() ?? '')
            return true
        } catch {
            return false
        } finally {
            showStored()
        }
    }
    const storyboardChapterId = ref<string | null>(null)
    const context = {
        open,
        project,
        chapters,
        scenes,
        documents,
        language: ref('en'),
        act,
        storyboardChapterId,
        showStoryboardChapter: (chapterId: string) => {
            storyboardChapterId.value = chapterId
        },
        storyboardRequest,
        answeredStoryboardRequests: new WeakSet<object>(),
        previewFrom: (chapterId: string, nodeId: string) => {
            previews.push(`${chapterId}:${nodeId}`)
            return Promise.resolve()
        },
    }
    const { screen, calls, rects, place } = fakeScreen()
    const text = messagesIn('en').storyboard
    const common = messagesIn('en').common
    /** The editor's language, which the words shown follow; the story's words stay English. */
    const shownLocale = ref<Locale>('en')
    const presenters = inScope(() => useStoryboardTab({
        ...context,
        words: () => storyWords.en,
        blockPageLimit: () => 99,
        locale: () => shownLocale.value,
        layout,
        now: () => new Date(NOW),
        shortcuts: () => DEFAULT_SHORTCUTS,
        keysOf: () => 'Ctrl+V',
        messages: () => messagesIn(shownLocale.value).storyboard,
        common: () => messagesIn(shownLocale.value).common,
        indexKinds: () => messagesIn(shownLocale.value).index.kindLabels,
        describeProblem: problem => problemMessage(problem, 'en'),
        screen,
    }))

    storyboardChapterId.value = chapters.value[0]?.id ?? null
    await nextTick()

    /** The nodes of the chapter shown, inside its blocks too. */
    const nodes = (): StoredNode[] => flattenStoredNodes(presenters.board.chapter.value?.nodes ?? [])
    const pageTexts = () => nodes().flatMap(node => node.type === 'page' ? [node.text] : [])
    const idOf = (pageText: string) => {
        const found = nodes().find(node => node.type === 'page' && node.text === pageText)

        if (found === undefined) {
            throw new Error(`No page "${pageText}"`)
        }
        return found.id
    }

    return { ...presenters, context, open, screen, calls, rects, place, successes, previews, text, common, shownLocale, pageTexts, idOf, nodes }
}

export type StoryboardHarness = Awaited<ReturnType<typeof storyboardOver>>

/** Lets the edit, the moves and the board settle: the project's writes, then what waits for the next tick. */
export async function settle() {
    for (let round = 0; round < 5; round++) {
        await nextTick()
        await Promise.resolve()
    }
}
