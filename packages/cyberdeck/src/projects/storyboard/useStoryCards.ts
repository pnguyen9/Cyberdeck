import {
    describeCondition,
    dungeonsPlaying,
    flattenStoredNodes,
    languageNameOrCode,
    languagesOf,
    playsOf,
    type ChapterDocument,
} from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import { computed } from 'vue'
import type { ProjectModel } from '../session/projectModel'
import type { Messages } from '../../i18n/messages'

export interface StoryCardsDependencies extends Pick<ProjectModel, 'project' | 'chapters' | 'scenes' | 'documents' | 'language'> {
    locale: () => Locale
    messages: () => Pick<Messages['storyLevel'], 'notWrittenIn' | 'playedNowhere' | 'playedBy'>
    common: () => Pick<Messages['common'], 'untitledChapter' | 'pageCount' | 'dungeonLabel'>
}

/** A chapter's card, in its route. `number` counts from 1, in playing order. */
export interface ChapterCard {
    chapter: ChapterDocument
    number: number
    title: string
    /** Its pages and endings, or the language it is not written in yet. */
    note: string
}

/** Chapters following one another under one condition, `condition` worded; alone when it plays always. */
export interface StoryRoute {
    key: string | null
    condition: string | null
    cards: ChapterCard[]
}

export interface SceneCard {
    scene: ChapterDocument
    /** Who plays it, or the language it is not written in yet. */
    note: string
}

const conditionKey = (document: ChapterDocument) => document.condition === undefined ? null : JSON.stringify(document.condition)
const isHollow = (document: ChapterDocument) => document.hollow === true

/** The cards of the story's level: the chapters gathered in routes, the scenes, and what each says of itself. */
export function useStoryCards(dependencies: StoryCardsDependencies) {
    const { project, chapters, scenes, documents, language, locale, messages, common } = dependencies

    /** The language shown, by its name in the editor's language. */
    const languageShown = computed(() => languageNameOrCode(language.value, locale()))
    /** Every language of the story, named, when there are several: removing a chapter removes it in all of them. */
    const everyLanguage = computed(() =>
        languagesOf(project.value).length > 1
            ? languagesOf(project.value).map(code => languageNameOrCode(code, locale()))
            : null)
    const titleOf = (document: ChapterDocument) => document.title ?? common().untitledChapter

    /** How many pages and endings each chapter and scene holds, counted once per change. */
    const countsById = computed(() => new Map(documents.value.map(document => {
        const nodes = flattenStoredNodes(document.nodes)

        return [
            document.id,
            { pages: nodes.filter(node => node.type === 'page').length, endings: nodes.filter(node => node.type === 'ending').length },
        ]
    })))
    const pageCountOf = (document: ChapterDocument) => common().pageCount({ count: countsById.value.get(document.id)?.pages ?? 0 })

    function chapterNote(chapter: ChapterDocument): string {
        if (isHollow(chapter)) {
            return messages().notWrittenIn({ language: languageShown.value })
        }
        const endings = countsById.value.get(chapter.id)?.endings ?? 0

        return endings > 0 ? `${pageCountOf(chapter)} · ★ ${String(endings)}` : pageCountOf(chapter)
    }

    /** Chapters in order, those following one another under the same condition gathered in a route. */
    const routes = computed(() => {
        const gathered: StoryRoute[] = []

        chapters.value.forEach((chapter, index) => {
            const key = conditionKey(chapter)
            const last = gathered.at(-1)
            const card = { chapter, number: index + 1, title: titleOf(chapter), note: chapterNote(chapter) }

            if (last !== undefined && key !== null && last.key === key) {
                last.cards.push(card)
            } else {
                gathered.push({
                    key,
                    condition: chapter.condition === undefined ? null : describeCondition(chapter.condition, project.value),
                    cards: [card],
                })
            }
        })
        return gathered
    })

    /** The titles of the chapters and scenes playing a scene. */
    const playersOf = (scene: ChapterDocument) => playsOf(documents.value, scene.id).map(titleOf)
    /** The names of the dungeons whose marks or every step play a scene. */
    const dungeonsPlayingOf = (scene: ChapterDocument) => dungeonsPlaying(project.value, scene.id).map(dungeon => dungeon.name)
    const sceneCards = computed((): SceneCard[] => scenes.value.map(scene => {
        const playedBy = [...playersOf(scene), ...dungeonsPlayingOf(scene).map(name => common().dungeonLabel({ name }))]
        const note = isHollow(scene)
            ? messages().notWrittenIn({ language: languageShown.value })
            : playedBy.length === 0 ? messages().playedNowhere : messages().playedBy({ titles: listText(playedBy, locale()) })

        return { scene, note }
    }))

    return { languageShown, everyLanguage, titleOf, pageCountOf, routes, playersOf, dungeonsPlayingOf, sceneCards }
}

export type StoryCards = ReturnType<typeof useStoryCards>
