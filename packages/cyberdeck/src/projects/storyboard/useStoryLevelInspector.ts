import {
    definitionsOf,
    describeCondition,
    normalizeName,
    previewChapterCondition,
    type ChapterDocument,
    type ImportProblem,
    type PageLayout,
    type StoryWords,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { ShortcutId } from '../../shortcuts/shortcuts'
import { safeFileName, type PreparedDownload } from '../session/preparedDownload'
import type { ProjectModel } from '../session/projectModel'
import type { StoryCards } from './useStoryCards'
import type { Messages } from '../../i18n/messages'

export interface StoryLevelInspectorDependencies extends Pick<ProjectModel, 'open' | 'project' | 'scenes' | 'documents' | 'act'> {
    locale: () => Locale
    messages: () => Messages['storyLevel']
    common: () => Pick<Messages['common'], 'download'>
    words: () => StoryWords
    describeProblem: (problem: ImportProblem) => string
    /** The first keys of an action, as shown on buttons. */
    keysOf: (actionId: ShortcutId) => string
    /** The text box's measures, which pages are cut by. */
    layout: PageLayout
    /** Whether a chapter exported as text keeps its paragraphs as written, uncut into pages. */
    paragraphsAsWritten: () => boolean
    /** Where a chapter exported as text is offered. */
    textDownload: PreparedDownload
}

/** The card the inspector shows, as the board focuses it. */
export interface InspectedCard {
    focusedId: Readonly<Ref<string | null>>
    focused: ComputedRef<ChapterDocument | null>
    isScene: ComputedRef<boolean>
    /** Gives the keyboard back to the board, once a question is answered. */
    focusBoard: () => void
}

/**
 * What the story's level shows of the card focused, and does to it: its title and pages, renaming
 * it, removing it, exporting its text, and the condition it is played under, it or its route.
 */
export function useStoryLevelInspector(dependencies: StoryLevelInspectorDependencies, cards: StoryCards, card: InspectedCard) {
    const { open, project, scenes, documents, act, locale, messages, common, layout, textDownload } = dependencies
    const { titleOf, pageCountOf, playersOf, dungeonsPlayingOf, everyLanguage, languageShown, routes } = cards
    const { focusedId, focused, isScene, focusBoard } = card

    const renaming = ref<{ id: string; title: string } | null>(null)
    const removingId = ref<string | null>(null)
    const textChapterId = ref<string | null>(null)

    /** The focused card's heading, and below it its pages and where its text comes from, or why it is hollow. */
    const focusedTitle = computed(() => focused.value === null ? '' : isScene.value ? focused.value.title ?? '' : titleOf(focused.value))
    const focusedSummary = computed(() => {
        const document = focused.value

        if (document === null) {
            return ''
        }
        return document.hollow === true ? messages().hollowHelp({ language: languageShown.value }) : `${pageCountOf(document)} · ${originOf(document)}`
    })

    /** Where a chapter's text comes from: written here, or the file it was imported from and the day. */
    function originOf(document: ChapterDocument): string {
        if (document.importedFrom === undefined) {
            return messages().writtenHere
        }
        const importedOn = new Date(document.importedFrom.importedAt).toLocaleDateString(locale(), { dateStyle: 'medium' })

        const fileName = document.importedFrom.fileName

        return fileName === null ? messages().importedOn({ date: importedOn }) : messages().importedFrom({ fileName, date: importedOn })
    }

    /** Scenes are played by name in texts: two of the same name could not be told apart. */
    const renameProblem = computed(() => {
        const target = renaming.value

        if (target === null || !scenes.value.some(scene => scene.id === target.id)) {
            return null
        }

        if (target.title.trim() === '') {
            return messages().sceneNeedsName
        }
        return scenes.value.some(scene => scene.id !== target.id && normalizeName(scene.title ?? '') === normalizeName(target.title))
            ? messages().sceneNameTaken
            : null
    })

    function startRenaming() {
        if (focused.value !== null) {
            renaming.value = { id: focused.value.id, title: focused.value.title ?? '' }
        }
    }

    function cancelRenaming() {
        renaming.value = null
    }

    async function confirmRename() {
        const target = renaming.value

        if (target !== null && renameProblem.value === null && await act(() => open.renameChapter(target.id, target.title))) {
            renaming.value = null
            focusBoard()
        }
    }

    const movedDefinitions = (document: ChapterDocument) => definitionsOf(document, project.value)
    /** What removing the focused card would change: the definitions it moves, and the plays of a scene left playing nothing. */
    const movedNote = computed(() => {
        const moved = focused.value === null ? [] : movedDefinitions(focused.value)

        return moved.length === 0 ? null : messages().declarationsMove({ names: listText(moved, locale()) })
    })
    /** What would play nothing without the scene: the `[play]` tags and walk menus of chapters, the marks and every step of dungeons. */
    const playersWarning = computed(() => {
        const players = isScene.value && focused.value !== null ? playersOf(focused.value) : []
        const dungeons = isScene.value && focused.value !== null ? dungeonsPlayingOf(focused.value) : []
        const sentences = [
            ...players.length === 0 ? [] : [messages().scenePlayedBy({ titles: listText(players, locale()), count: players.length })],
            ...dungeons.length === 0 ? [] : [messages().sceneMarkedIn({ dungeons: listText(dungeons, locale()), count: dungeons.length })],
        ]

        return sentences.length === 0 ? null : sentences.join(' ')
    })

    /** Asks whether to remove the chapter or scene titled so, naming the languages it is removed in when there are several. */
    function removeQuestionOf(title: string): string {
        const languages = everyLanguage.value

        if (languages === null) {
            return isScene.value ? messages().confirmRemoveScene({ title }) : messages().confirmRemoveChapter({ title })
        }
        const inLanguages = { title, languages: listText(languages, locale()) }

        return isScene.value ? messages().confirmRemoveSceneInLanguages(inLanguages) : messages().confirmRemoveChapterInLanguages(inLanguages)
    }
    /** Asks whether to remove the focused card, in every language, and says the text imported stays. */
    const removeQuestion = computed(() => {
        const document = focused.value

        if (document === null) {
            return ''
        }
        const question = removeQuestionOf(isScene.value ? document.title ?? '' : titleOf(document))

        return document.importedFrom === undefined ? question : `${question} ${messages().importedTextKept}`
    })

    function askRemove() {
        removingId.value = focusedId.value
    }

    /** Drops the question, the keyboard staying where it is. */
    function dropRemove() {
        removingId.value = null
    }

    function cancelRemove() {
        dropRemove()
        focusBoard()
    }

    async function confirmRemove() {
        const document = focused.value

        if (document === null) {
            return
        }
        const moved = movedDefinitions(document)
        const removed = () => messages().removed({
            title: titleOf(document),
            moved: listText(moved, locale()),
            movedCount: moved.length,
            undoKey: dependencies.keysOf('undo'),
        })

        if (await act(() => open.removeChapter(document.id), removed)) {
            cancelRemove()
        }
    }

    function exportText() {
        const document = focused.value

        if (document === null) {
            return
        }
        textChapterId.value = document.id
        textDownload.offer(
            `${safeFileName(titleOf(document), locale())}.txt`,
            open.exportText([document.id], dependencies.paragraphsAsWritten() ? layout : null),
        )
    }

    /** The text of the focused card, once exported, with what to do with it. */
    const focusedText = computed(() => {
        const prepared = textDownload.prepared.value

        if (prepared === null || textChapterId.value !== focusedId.value) {
            return null
        }
        const help = isScene.value ? messages().sceneTextHelp : messages().chapterTextHelp

        return { url: prepared.url, fileName: prepared.fileName, label: common().download({ fileName: prepared.fileName }), help }
    })

    /** The condition written for the focused chapter, or its route, checked as it is typed. */
    const conditionDraft = ref('')

    watch(focused, document => {
        conditionDraft.value = document?.condition === undefined ? '' : describeCondition(document.condition, project.value)
        renaming.value = null
        removingId.value = null
    }, { immediate: true })
    const conditionPreview = computed(() => {
        const places = { documents: documents.value, words: dependencies.words() }

        return previewChapterCondition(conditionDraft.value, project.value, layout, places, open.environment)
    })
    const conditionProblems = computed(() => conditionPreview.value.problems.map(dependencies.describeProblem))

    /** The chapters of the focused chapter's route, when it plays under a condition with others. */
    const routeChapterIds = computed(() => {
        const route = routes.value.find(entry => entry.key !== null && entry.cards.some(routeCard => routeCard.chapter.id === focusedId.value))

        return route !== undefined && route.cards.length > 1 ? route.cards.map(routeCard => routeCard.chapter.id) : null
    })
    /** The button applying the condition to the whole route, when there is one. */
    const applyToRouteLabel = computed(() => routeChapterIds.value === null ? null : messages().applyToRoute({ count: routeChapterIds.value.length }))

    async function applyCondition(chapterIds: readonly string[]) {
        const { condition, problems } = conditionPreview.value

        if (problems.length > 0) {
            return
        }
        await act(
            () => open.setChapterConditions(chapterIds, condition),
            () => condition === undefined
                ? messages().alwaysPlayedNow({ count: chapterIds.length })
                : messages().conditionApplied({ count: chapterIds.length }),
        )
    }

    async function applyToChapter() {
        if (focusedId.value !== null) {
            await applyCondition([focusedId.value])
        }
    }

    async function applyToRoute() {
        if (routeChapterIds.value !== null) {
            await applyCondition(routeChapterIds.value)
        }
    }

    return {
        renaming,
        removingId,
        focusedTitle,
        focusedSummary,
        renameProblem,
        movedNote,
        playersWarning,
        removeQuestion,
        focusedText,
        conditionDraft,
        conditionProblems,
        applyToRouteLabel,
        startRenaming,
        cancelRenaming,
        confirmRename,
        askRemove,
        dropRemove,
        cancelRemove,
        confirmRemove,
        exportText,
        applyToChapter,
        applyToRoute,
    }
}
