import {
    DocxError,
    docxToText,
    flattenNodes,
    languageCode,
    languageNameOrCode,
    languagesOf,
    normalizeName,
    previewImport,
    type ImportProblem,
    type ImportTarget,
    type PageLayout,
    type StoryWords,
} from '@cyberdeck/core'
import type { Locale, ScheduledTask, Scheduler } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { languageLabel } from '../i18n/languageNames'
import { joinSentences } from '../i18n/joinSentences'
import { SAMPLE_STORIES } from '../importing/sampleStory'
import type { PickedFile } from './givenFiles'
import type { ImportDraft } from './importDraft'
import { AuthorError } from './session/authorError'
import { problemLines } from './session/problemLines'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** The files the author may open to import: plain text and Word documents. */
export const IMPORTED_FILE_TYPES = `.txt,.docx,text/plain,${DOCX_TYPE}`

/**
 * The text previewed follows the draft once typing pauses, a whole novel taking a moment to read
 * again. Importing always reads the draft as it is.
 */
export const PREVIEW_DELAY_MILLISECONDS = 250

export type ImportDestination = ImportTarget['type']

/** A file the author opened: its name and media type, and what reads its content. */
export type OpenedFile = PickedFile & Pick<Blob, 'text'>

/** What an import did, as its message names it once done. */
interface ImportOutcome {
    targetType: ImportTarget['type']
    titles: string[]
    chapterTitle: string | null
    sceneNames: string[]
    pageCount: number
    importedLanguage: string
    /** The story is shown in the language imported from now on. */
    isShownNow: boolean
}

export interface ImportTabDependencies extends Pick<ProjectModel, 'open' | 'project' | 'chapters' | 'documents' | 'language' | 'act'> {
    /** The text being prepared, kept while the author visits other tabs. */
    draft: Ref<ImportDraft>
    /** The timer of the preview's pause. */
    scheduler: Scheduler
    /** The text box's measures, which pages are cut by. */
    layout: PageLayout
    locale: () => Locale
    messages: () => Messages['import']
    common: () => Pick<Messages['common'], 'untitledChapter' | 'line'>
    words: () => StoryWords
    describeProblem: (problem: ImportProblem) => string
    /** Called once a text is imported, to show the story it went into. */
    onImported: () => void
}

/** What a text says of itself in its first lines, before the import proper: its kind, its language, its first title. */
function declaredBy(text: string) {
    const importLine = /^\s*\[import:\s*(\w+)(?:\s+([A-Za-z0-9-]+))?\s*\]/i.exec(text)

    return {
        kind: importLine?.[1]?.toLowerCase() ?? null,
        language: importLine?.[2] === undefined ? null : languageCode(importLine[2]),
        title: /^#+[ \t]*(.*)$/m.exec(text)?.[1]?.trim() ?? null,
    }
}

/**
 * The import of a text: where it goes (new chapters, the end of a chapter, in place of one) and in
 * which language, what it will make, said before importing, its problems, and the message once it
 * is imported.
 */
export function useImportTab(dependencies: ImportTabDependencies) {
    const { open, project, chapters, documents, language, act, draft, scheduler, layout, locale, messages, common } = dependencies

    /**
     * Null follows what the text declares: `[import: pages]` goes at the end of a chapter,
     * `[import: chapter]` titled like one replaces it.
     */
    const chosenDestination = ref<ImportDestination | null>(null)
    const chosenChapterId = ref<string | null>(null)
    const declared = computed(() => declaredBy(draft.value.text))

    /** The language of the text: the one it says, else the one picked, else the one shown. */
    const textLanguage = ref(language.value)

    watch(language, shown => {
        textLanguage.value = shown
    })
    const importLanguage = computed(() => declared.value.language ?? textLanguage.value)
    /** The story's chapters and scenes in that language, which the text is laid over, hollow where it has none yet. */
    const inLanguage = computed(() => {
        /* eslint-disable-next-line @typescript-eslint/no-unused-expressions --
           reading the documents makes this recompute whenever an edit changes them */
        documents.value
        return open.documentsIn(importLanguage.value)
    })
    const chaptersInLanguage = computed(() => inLanguage.value.filter(document => project.value.chapterOrder.includes(document.id)))
    const scenesInLanguage = computed(() => inLanguage.value.filter(document => project.value.sceneOrder.includes(document.id)))
    const nameOfLanguage = (code: string) => languageNameOrCode(code, locale())
    const chapterOptions = computed(() => chaptersInLanguage.value.map(chapter => ({
        id: chapter.id,
        title: chapter.title ?? common().untitledChapter,
    })))
    /** Moving pages into a chapter, or replacing one, needs a chapter. */
    const canTargetChapter = computed(() => chapters.value.length > 0)

    const chapterOfSameTitle = computed(() => {
        const declaredTitle = declared.value.title

        return declaredTitle === null
            ? undefined
            : chaptersInLanguage.value.find(
                chapter => chapter.hollow !== true && chapter.title !== null && normalizeName(chapter.title) === normalizeName(declaredTitle),
            )
    })
    const destination = computed((): ImportDestination => {
        if (chosenDestination.value !== null) {
            return chosenDestination.value
        }

        if (declared.value.kind === 'pages' && chaptersInLanguage.value.length > 0) {
            return 'endOfChapter'
        }
        return declared.value.kind === 'chapter' && chapterOfSameTitle.value !== undefined ? 'replaceChapter' : 'newChapters'
    })
    const targetChapterId = computed(() => chosenChapterId.value
        ?? (destination.value === 'replaceChapter' ? chapterOfSameTitle.value?.id : undefined)
        ?? chaptersInLanguage.value.at(-1)?.id
        ?? null)
    const target = computed((): ImportTarget | null => {
        if (destination.value === 'newChapters') {
            return { type: 'newChapters' }
        }
        return targetChapterId.value === null ? null : { type: destination.value, chapterId: targetChapterId.value }
    })

    const previewedText = ref(draft.value.text)
    let previewTimer: ScheduledTask | undefined

    watch(() => draft.value.text, text => {
        previewTimer?.cancel()
        previewTimer = scheduler.start(() => {
            previewedText.value = text
        }, PREVIEW_DELAY_MILLISECONDS)
    })
    onScopeDispose(() => previewTimer?.cancel())
    /**
     * Against every document, so that definitions are declared once. A chapter replaced may declare its
     * own again.
     */
    const preview = computed(() => previewedText.value.trim() === '' ? null : previewImport(previewedText.value, project.value, layout, {
        language: importLanguage.value,
        scenes: scenesInLanguage.value,
        places: {
            documents: inLanguage.value,
            words: dependencies.words(),
            ...(target.value?.type === 'replaceChapter' ? { replacing: { documentId: target.value.chapterId } } : {}),
        },
    }))
    /** The language the text says it is in, worded, or null when it says none and the author picks it. */
    const saidLanguage = computed(() => {
        const previewed = preview.value

        return previewed === null || previewed.result.language === null ? null : languageLabel(previewed.language, locale())
    })
    const summary = computed(() => {
        const result = preview.value?.result

        if (result === undefined) {
            return null
        }
        return {
            pageCount: [...result.chapters, ...result.scenes]
                .flatMap(chapter => flattenNodes(chapter.nodes))
                .filter(node => node.type === 'page').length,
            titles: result.chapters.map(chapter => chapter.title ?? common().untitledChapter),
            /** Scenes go in whatever the destination. A scene named like a scene of the project replaces it. */
            sceneNames: result.scenes.map(scene => scene.title ?? ''),
        }
    })
    /**
     * Where new chapters go in the language of the text, said before importing: over the story's chapters
     * by place for a whole translation, in the places it has no text for yet, or after the chapters it has.
     */
    const placesTaken = computed(() => {
        const titles = summary.value?.titles ?? []

        if (destination.value !== 'newChapters' || titles.length === 0) {
            return null
        }
        const name = nameOfLanguage(importLanguage.value)
        const isFirst = importLanguage.value === languagesOf(project.value)[0]

        if (declared.value.kind === 'story' && !isFirst && chaptersInLanguage.value.length > 0) {
            return messages().laidOverByPlace({ language: name })
        }
        const hollow = chaptersInLanguage.value.filter(chapter => chapter.hollow === true).slice(0, titles.length)

        if (hollow.length > 0) {
            const titles = hollow.map(chapter => chapter.title ?? common().untitledChapter)

            return messages().takesPlacesOf({ titles: listText(titles, locale()), count: titles.length, language: name })
        }
        const written = chaptersInLanguage.value.length

        return written > 0 ? messages().comesAfter({ count: written, language: name }) : null
    })
    /** What the text will make where it goes, said before importing. */
    const summaryText = computed(() => {
        const current = summary.value

        if (current === null) {
            return null
        }

        if (destination.value === 'newChapters') {
            const { titles, pageCount } = current
            const made = titles.length === 0
                ? messages().newPagesSummary({ pageCount })
                : messages().newChaptersSummary({ chapterCount: titles.length, titles: listText(titles, locale()), pageCount })

            return placesTaken.value === null ? made : `${made} ${placesTaken.value}`
        }
        return destination.value === 'replaceChapter'
            ? messages().replaceSummary({ pageCount: current.pageCount })
            : (current.titles.length > 1 ? messages().endOfChapterSummaryWithoutHeadings : messages().endOfChapterSummary)({ pageCount: current.pageCount })
    })
    const scenesText = computed(() => {
        const sceneNames = summary.value?.sceneNames ?? []

        return sceneNames.length === 0 ? null : messages().scenesSummary({ names: listText(sceneNames, locale()), count: sceneNames.length })
    })
    const problems = computed(() => problemLines(preview.value?.problems ?? [], dependencies.describeProblem, line => common().line({ line })))
    const errorsText = computed(() => {
        const errorCount = preview.value?.problems.filter(problem => problem.severity === 'error').length ?? 0

        return errorCount === 0 ? null : messages().errorsToFix({ count: errorCount })
    })
    /** A chapter is replaced by a chapter: a text of scenes alone has none to put in its place. */
    const replacesWithNoChapter = computed(() => destination.value === 'replaceChapter' && (summary.value?.titles.length ?? 0) === 0)
    const canImport = computed(() => preview.value !== null && !preview.value.hasErrors && target.value !== null
        && (summary.value?.pageCount ?? 0) > 0 && !replacesWithNoChapter.value)

    function chooseDestination(chosen: ImportDestination) {
        chosenDestination.value = chosen
    }

    function chooseChapter(chapterId: string) {
        chosenChapterId.value = chapterId
    }

    function chooseLanguage(code: string) {
        textLanguage.value = code
    }

    function takeSampleStory() {
        draft.value = { text: SAMPLE_STORIES[locale()], fileName: null }
    }

    function editText(text: string) {
        draft.value = { ...draft.value, text }
    }

    /** The text of a Word document, refused under the file's name when it is none. */
    async function wordDocumentText(file: OpenedFile): Promise<string> {
        try {
            return await docxToText(new Uint8Array(await file.arrayBuffer()))
        } catch (error) {
            if (error instanceof DocxError) {
                throw new AuthorError(text => text.notDocx({ fileName: file.name }))
            }
            throw error
        }
    }

    /** A Word document is shown as the text it gives, to be checked before importing. */
    async function openFile(file: OpenedFile | undefined) {
        if (file === undefined) {
            return
        }
        const isDocx = file.name.toLowerCase().endsWith('.docx') || file.type === DOCX_TYPE

        await act(async () => {
            const text = isDocx ? await wordDocumentText(file) : await file.text()

            draft.value = { text, fileName: file.name }
        }, isDocx ? () => messages().shownAsText({ fileName: file.name }) : undefined)
    }

    /**
     * What importing did, said once it is done. In another language than the one shown, the story is shown in it: the message says so.
     * The facts are taken now, before importing changes the summary and the chapters; the words, each time the message is shown.
     */
    function importedMessage(currentTarget: ImportTarget, importedLanguage: string): () => string {
        const titles = summary.value?.titles ?? []
        const chapterTitle = currentTarget.type === 'newChapters'
            ? null
            : chaptersInLanguage.value.find(chapter => chapter.id === currentTarget.chapterId)?.title ?? null
        const sceneNames = summary.value?.sceneNames ?? []
        const pageCount = summary.value?.pageCount ?? 0
        const isShownNow = importedLanguage !== language.value

        return () => importedSentences({ targetType: currentTarget.type, titles, chapterTitle, sceneNames, pageCount, importedLanguage, isShownNow })
    }

    /** The sentences saying what importing did, in the editor's language. */
    function importedSentences(imported: ImportOutcome): string {
        const { targetType, titles, chapterTitle, sceneNames, pageCount, importedLanguage, isShownNow } = imported
        const scenesPart = sceneNames.length === 0 ? '' : messages().scenesPart({ names: listText(sceneNames, locale()), count: sceneNames.length })
        const shownNow = isShownNow ? messages().nowShownIn({ language: nameOfLanguage(importedLanguage) }) : ''

        if (targetType === 'newChapters' && titles.length === 0) {
            return joinSentences([messages().importedScenes({ names: listText(sceneNames, locale()), count: sceneNames.length }), shownNow])
        }
        const done = {
            newChapters: () => messages().importedChapters({ titles: listText(titles, locale()), count: titles.length }),
            endOfChapter: () => chapterTitle === null
                ? messages().importedPagesUntitled({ pageCount })
                : messages().importedPages({ pageCount, chapterTitle }),
            replaceChapter: () => chapterTitle === null
                ? messages().replacedChapterUntitled({ pageCount })
                : messages().replacedChapter({ chapterTitle, pageCount }),
        }[targetType]()

        return joinSentences([done, scenesPart, shownNow])
    }

    /** Imports the draft as it is, previewing it now if typing has not paused yet, and only once it can be imported. */
    async function runImport() {
        previewTimer?.cancel()
        previewedText.value = draft.value.text
        const currentPreview = preview.value
        const currentTarget = target.value

        if (!canImport.value || currentPreview === null || currentTarget === null) {
            return
        }
        const succeeded = await act(
            () => open.importText(currentPreview, currentTarget, draft.value.fileName),
            importedMessage(currentTarget, currentPreview.language),
        )

        if (succeeded) {
            draft.value = { text: '', fileName: null }
            chosenDestination.value = null
            chosenChapterId.value = null
            dependencies.onImported()
        }
    }

    return {
        draftText: computed(() => draft.value.text),
        fileName: computed(() => draft.value.fileName),
        importLanguage,
        destination,
        targetChapterId,
        chapterOptions,
        canTargetChapter,
        preview,
        saidLanguage,
        summaryText,
        scenesText,
        problems,
        errorsText,
        canImport,
        chooseDestination,
        chooseChapter,
        chooseLanguage,
        takeSampleStory,
        editText,
        openFile,
        runImport,
    }
}
