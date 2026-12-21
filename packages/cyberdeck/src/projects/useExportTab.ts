import { dungeonsOf, languageNameOrCode, languagesOf, shippedContent, type LeftOutChapters, type PageLayout } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed, ref, watch } from 'vue'
import { languageLabel } from '../i18n/languageNames'
import type { EditorClock } from './editorSurroundings'
import { formatSize, safeFileName, usePreparedDownload, type DownloadLinks } from './session/preparedDownload'
import type { ProjectModel } from './session/projectModel'
import type { Messages } from '../i18n/messages'

/** What players may see of the chapters left out: their titles, how many there are, or nothing. */
export const LEFT_OUT_CHOICES: readonly LeftOutChapters[] = ['named', 'counted', 'hidden']

/** The most scenes the note on what the game carries names: past it, the note only counts them. */
const SCENES_LISTED_AT_MOST = 5

export interface ExportTabDependencies extends Pick<ProjectModel, 'open' | 'project' | 'chapters' | 'scenes' | 'everyText' | 'language' | 'act'> {
    /** The date the game is exported on. */
    now: EditorClock
    /** The text box's measures, which a paragraph's pages are joined again by. */
    layout: PageLayout
    downloadLinks: DownloadLinks
    /** Whether the story's text is exported with a paragraph's pages joined again. */
    paragraphsAsWritten: () => boolean
    /** Changes that setting, which the editor keeps. */
    changeParagraphsAsWritten: (asWritten: boolean) => void
    locale: () => Locale
    messages: () => Messages['details']
    common: () => Pick<Messages['common'], 'untitled' | 'untitledChapter'>
}

/**
 * The export of the story: as a game, of the chapters and languages ticked under a release, or as
 * text in the language shown. A file prepared is offered until what it was made of changes, the
 * text's way of writing paragraphs included.
 */
export function useExportTab(dependencies: ExportTabDependencies) {
    const { open, project, chapters, scenes, everyText, language, act, locale, messages, common } = dependencies
    const download = usePreparedDownload(dependencies.downloadLinks)
    const textDownload = usePreparedDownload(dependencies.downloadLinks)

    const release = ref('1.0')
    const excludedChapterIds = ref<string[]>([])
    const leftOutChapters = ref<LeftOutChapters>('counted')
    const excludedLanguages = ref<string[]>([])

    const included = computed(() => chapters.value.filter(chapter => !excludedChapterIds.value.includes(chapter.id)))
    const chapterChoices = computed(() => chapters.value.map(chapter => ({
        id: chapter.id,
        title: chapter.title ?? common().untitledChapter,
        isIncluded: !excludedChapterIds.value.includes(chapter.id),
    })))
    const isLeavingOut = computed(() => included.value.length < chapters.value.length)
    /** The scenes and dungeons the game carries: those the chapters ticked reach, in any of the story's languages. */
    const shipped = computed(() => shippedContent(project.value, everyText.value, included.value.map(chapter => chapter.id)))
    const scenesText = computed(() => {
        const count = scenes.value.length
        const carried = scenes.value.filter(scene => shipped.value.sceneIds.includes(scene.id))
        const titles = listText(carried.map(scene => scene.title ?? ''), locale())
        const isListed = carried.length <= SCENES_LISTED_AT_MOST

        if (count === 0) {
            return null
        }

        if (carried.length === 0) {
            return messages().noSceneReached({ count })
        }

        if (carried.length === count) {
            return isListed ? messages().everyScene({ count, titles }) : messages().everySceneCounted({ count })
        }
        return isListed ? messages().scenesReached({ carried: carried.length, count, titles })
            : messages().scenesReachedCounted({ carried: carried.length, count })
    })
    const dungeonsText = computed(() => {
        const leftOut = dungeonsOf(project.value).filter(dungeon => !shipped.value.dungeonIds.includes(dungeon.id))
        const names = listText(leftOut.map(dungeon => dungeon.name), locale())

        return leftOut.length === 0 ? null : messages().dungeonsLeftOut({ names, count: leftOut.length })
    })

    watch(dependencies.paragraphsAsWritten, () => {
        textDownload.forget()
    })

    /**
     * The story's languages, each with the chapters and scenes shipped it has no text for yet: a
     * language players get has every one. The first always goes.
     */
    const languages = computed(() => {
        const shippedIds = new Set([...included.value.map(chapter => chapter.id), ...shipped.value.sceneIds])

        return languagesOf(project.value).map((code, index) => {
            const missing = everyText.value
                .filter(view => view.language === code && view.hollow === true && shippedIds.has(view.id))
                .map(view => view.title ?? common().untitledChapter)

            return { code, isFirst: index === 0, missing }
        })
    })
    /** The story's first language always goes: chapters it lacks must be written, or left out of the game. */
    const firstLanguageMissing = computed(() => languages.value[0]?.missing ?? [])
    const shippedLanguages = computed(() =>
        languages.value
            .filter(entry => entry.isFirst || (entry.missing.length === 0 && !excludedLanguages.value.includes(entry.code)))
            .map(entry => entry.code))
    /** Each language's tick, which the author may change unless it is the first or lacks text, and what it lacks. */
    const languageChoices = computed(() => languages.value.map(entry => {
        const lacksText = entry.missing.length > 0
        const missing = { titles: listText(entry.missing, locale()), count: entry.missing.length }
        const lacking = entry.isFirst ? messages().firstLanguageLacks(missing) : messages().notWrittenYet(missing)

        return {
            code: entry.code,
            label: languageLabel(entry.code, locale()),
            isShipped: shippedLanguages.value.includes(entry.code),
            isLocked: entry.isFirst || lacksText,
            note: lacksText ? lacking : (entry.isFirst ? messages().firstLanguage : null),
            isWarning: entry.isFirst && lacksText,
        }
    }))
    const canExport = computed(() => included.value.length > 0 && release.value.trim() !== '' && firstLanguageMissing.value.length === 0)
    const storyTextLabel = computed(() => messages().exportStoryText({ language: languageNameOrCode(language.value, locale()) }))
    /** The size of the game offered for download: null while none is. */
    const downloadSize = computed(() => {
        const prepared = download.prepared.value

        return prepared === null ? null : formatSize(prepared.byteSize, locale())
    })

    function editRelease(value: string) {
        release.value = value
        download.forget()
    }

    function setIncluded(chapterId: string, isIncluded: boolean) {
        const others = excludedChapterIds.value.filter(excluded => excluded !== chapterId)

        excludedChapterIds.value = isIncluded ? others : [...others, chapterId]
        download.forget()
    }

    function chooseLeftOut(choice: LeftOutChapters) {
        leftOutChapters.value = choice
        download.forget()
    }

    function setLanguageShipped(code: string, isShipped: boolean) {
        const others = excludedLanguages.value.filter(excluded => excluded !== code)

        excludedLanguages.value = isShipped ? others : [...others, code]
        download.forget()
    }

    function chooseParagraphsAsWritten(asWritten: boolean) {
        dependencies.changeParagraphsAsWritten(asWritten)
    }

    function exportStoryText() {
        textDownload.offer(
            `${safeFileName(project.value.name, locale())}.txt`,
            open.exportText(null, dependencies.paragraphsAsWritten() ? dependencies.layout : null),
        )
    }

    /** The game's file is named after the project and release, and the chapters it holds when some are left out. */
    function exportGame() {
        const releaseLabel = release.value.trim()
        const wholeGame = included.value.length === chapters.value.length
        const suffix = wholeGame ? '' : ` - ${included.value.map(chapter => chapter.title ?? common().untitled).join(', ')}`

        return act(async () => {
            const bytes = await open.exportGame(
                releaseLabel,
                included.value.map(chapter => chapter.id),
                dependencies.now(),
                shippedLanguages.value,
                leftOutChapters.value,
            )

            download.offer(`${safeFileName(`${project.value.name} ${releaseLabel}${suffix}`, locale())}.zip`, bytes)
        })
    }

    return {
        release,
        leftOutChapters,
        chapterChoices,
        isLeavingOut,
        scenesText,
        dungeonsText,
        languageChoices,
        shippedLanguages,
        canExport,
        storyTextLabel,
        download,
        downloadSize,
        textDownload,
        editRelease,
        setIncluded,
        chooseLeftOut,
        setLanguageShipped,
        chooseParagraphsAsWritten,
        exportStoryText,
        exportGame,
    }
}
