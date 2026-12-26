import { checkAuthorCss, styleClassName } from '../format/authorCss'
import { firstLanguageOf, languagesOf } from '../format/languages'
import { normalizeName } from '../format/names'
import { stopWalkingValues } from '../format/dungeons'
import type { ChapterDocument, Environment, ProjectDocument } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import { LARGE_WIDTH_SCALE } from '../format/textStyles'
import { possibleValues } from '../format/textValues'
import { checkReferences } from '../importer/checkReferences'
import type { KnownNames } from '../importer/knownNames'
import { importText } from '../importer/importText'
import type { ImportProblem, ImportResult } from '../importer/importTypes'
import type { PageLayout } from '../pagination/paginate'
import { storeImport, type KnownScene, type StoredImport } from '../storing/storeImport'
import { omit } from '../shared/omit'
import { required } from '../shared/required'
import { withoutCutPageOpenings } from './cutPageOpenings'
import { knownNamesFor, type NamePlaces } from './importNames'

export interface ImportPreview {
    result: ImportResult
    /** Import and reference problems together, by line. */
    problems: ImportProblem[]
    hasErrors: boolean
    /** The project's scenes, which plays may name and the import's scenes replace. */
    knownScenes: KnownScene[]
    /** The language of the text: what it says on its first line, else the one it was imported in. */
    language: string
}

/**
 * Where imported text goes: new chapters, the end of a chapter already in the project, or in place
 * of a chapter, edited outside Cyberdeck after a text export for instance.
 */
export type ImportTarget =
    | { type: 'newChapters' }
    | { type: 'endOfChapter'; chapterId: string }
    | { type: 'replaceChapter'; chapterId: string }

export interface AppliedImport {
    project: ProjectDocument
    /** The chapters created, extended or replaced, and the scenes written: to be stored. */
    chapters: ChapterDocument[]
    created: StoredImport['created']
}

/** How much wider each style of the project draws text, by class: its `large` property, and its CSS. */
export function styleWidthScales(project: ProjectDocument): Map<string, number> {
    const checked = checkAuthorCss(project.css)
    const scales = new Map(checked.widthScales)

    // A class drawn in one of the project's fonts is as much wider as that font is.
    for (const [className, family] of checked.fontFamilies) {
        const font = project.fonts.find(candidate => normalizeName(candidate.name) === normalizeName(family))

        if (font !== undefined) {
            scales.set(className, (scales.get(className) ?? 1) * font.widthScale)
        }
    }

    for (const style of project.styles) {
        const className = styleClassName(style.name)

        scales.set(className, Math.max(scales.get(className) ?? 1, style.properties.includes('large') ? LARGE_WIDTH_SCALE : 1))
    }
    return scales
}

/**
 * Imports text against what the project already has: its characters, positions, decisions,
 * endings, memories and scenes are known names. `scenes` are the documents of the project's scenes.
 * `places` hold all of the project's documents. They tell where each definition lives and what is
 * still used, apart from the part that `replacing` writes over.
 */
export function previewImport(
    text: string,
    project: ProjectDocument,
    layout: PageLayout,
    options: {
        isInsideLoop?: boolean
        scenes?: readonly ChapterDocument[]
        places?: NamePlaces
        /** Worked out once by `knownNamesFor`, then shared by every preview of the same place. */
        knownNames?: KnownNames
        /**
         * The language the text is imported in, unless the text says its own. By default, the story's
         * first language.
         */
        language?: string
    } = {},
): ImportPreview {
    const scenes = (options.scenes ?? []).filter(scene => project.sceneOrder.includes(scene.id))
    const result = importText(text, {
        ...(options.isInsideLoop === undefined ? {} : { isInsideLoop: options.isInsideLoop }),
        styleWidthScales: styleWidthScales(project),
        possibleValues: possibleValues(project),
        layout,
        locale: options.language ?? firstLanguageOf(project),
        knownCharacterNames: project.characters.map(character => character.name),
        knownPositionNames: project.positions.map(position => position.name),
    })
    const language = result.language ?? options.language ?? firstLanguageOf(project)
    const problems = [
        // A chapter exported as text comes back with each page on its own line, those the import had cut included.
        ...withoutCutPageOpenings(result.problems, project, options.places?.documents ?? [], layout, language),
        ...checkReferences(result, {
            ...(options.knownNames ?? knownNamesFor(project, options.places)),
            styleClasses: checkAuthorCss(project.css).classes,
            scenes: scenes.map(scene => ({ name: scene.title ?? '', plays: playedSceneNames(scene, scenes) })),
            stopWalkingValues: stopWalkingValues(scenes),
        }),
    ].sort((first, second) => first.line - second.line)

    return {
        result,
        problems,
        hasErrors: problems.some(problem => problem.severity === 'error'),
        knownScenes: scenes.map(scene => ({ name: scene.title ?? '', id: scene.id, stopValues: stopWalkingValues([scene]) })),
        language,
    }
}

export function applyImport(
    preview: ImportPreview,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    target: ImportTarget,
    source: { fileName: string | null },
    environment: Environment,
): AppliedImport {
    if (preview.hasErrors) {
        throw new Error('The text has errors: fix them before importing')
    }
    const now = environment.now()
    // A story with nothing yet takes the language of its first text. A text in a language the story
    // was not written in yet adds that language.
    const isEmpty = project.chapterOrder.length === 0 && project.sceneOrder.length === 0
    const languages = languagesOf(project)
    const inLanguage = isEmpty ? { ...project, locale: preview.language, languages: [preview.language], updatedAt: now }
        : languages.includes(preview.language) ? project : { ...project, languages: [...languages, preview.language], updatedAt: now }
    const sourceInLanguage = { ...source, language: preview.language }

    if (target.type === 'replaceChapter') {
        return withLanguage(replaceChapter(preview, inLanguage, chapters, target.chapterId, sourceInLanguage, environment), preview.language)
    }
    const stored = storeImport(preview.result, inLanguage, sourceInLanguage, environment, preview.knownScenes)

    if (target.type === 'newChapters') {
        // A whole story in another language than the first lays its chapters over the story's, by their
        // place. Other new chapters first fill the places the language has no text for yet, then take
        // new places.
        const isWholeTranslation = preview.result.kind === 'story' && preview.language !== firstLanguageOf(inLanguage)
        const placeIds = isWholeTranslation
            ? project.chapterOrder
            : project.chapterOrder.filter(chapterId => chapters.find(chapter => chapter.id === chapterId)?.hollow === true)
        const filled = stored.chapters.slice(0, placeIds.length).map((chapter, index) => {
            const place = required(chapters.find(candidate => candidate.id === placeIds[index]))

            return {
                ...chapter,
                id: place.id,
                createdAt: place.createdAt,
                ...(place.condition === undefined ? {} : { condition: place.condition }),
            }
        })
        const added = stored.chapters.slice(placeIds.length)
        const addedIds = new Set(added.map(chapter => chapter.id))
        const storedIds = new Set(stored.chapters.map(chapter => chapter.id))
        const chapterOrder = stored.project.chapterOrder.filter(chapterId => !storedIds.has(chapterId) || addedIds.has(chapterId))

        return withLanguage(
            {
                project: { ...stored.project, chapterOrder, updatedAt: now },
                chapters: [...filled, ...added, ...stored.scenes],
                created: stored.created,
            },
            preview.language,
        )
    }
    const chapter = chapters.find(candidate => candidate.id === target.chapterId)

    if (chapter === undefined) {
        throw new Error(`No chapter ${target.chapterId} in the project`)
    }
    const newChapterIds = new Set(stored.chapters.map(storedChapter => storedChapter.id))
    const extended = omit(chapter as ChapterDocument & { language?: string }, 'hollow', 'language')

    return withLanguage(
        {
            project: {
                ...stored.project,
                chapterOrder: stored.project.chapterOrder.filter(chapterId => !newChapterIds.has(chapterId)),
                updatedAt: now,
            },
            chapters: [
                { ...extended, nodes: [...chapter.nodes, ...stored.chapters.flatMap(storedChapter => storedChapter.nodes)], updatedAt: now },
                ...stored.scenes,
            ],
            created: stored.created,
        },
        preview.language,
    )
}

/**
 * The chapters an import gives back. In the story's first language, they are documents as stored.
 * In another language, they are views in that language, which the caller puts in their documents'
 * translations (`withTextOf`).
 */
function withLanguage(applied: AppliedImport, language: string): AppliedImport {
    return language === languagesOf(applied.project)[0]
        ? applied
        : { ...applied, chapters: applied.chapters.map(chapter => ({ ...chapter, language }) as ChapterDocument) }
}

/** The imported chapter takes the place and identifier of the replaced one, so that saves inside it resume at its start. */
function replaceChapter(
    preview: ImportPreview,
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    chapterId: string,
    source: { fileName: string | null },
    environment: Environment,
): AppliedImport {
    const now = environment.now()
    const replaced = chapters.find(chapter => chapter.id === chapterId)

    if (replaced === undefined) {
        throw new Error(`No chapter ${chapterId} in the project`)
    }
    const stored = storeImport(preview.result, project, source, environment, preview.knownScenes)
    const [first, ...more] = stored.chapters

    if (first === undefined) {
        throw new Error('The text holds no chapter')
    }
    const imported = [{ ...first, id: chapterId, createdAt: replaced.createdAt }, ...more]

    return {
        project: {
            ...stored.project,
            chapterOrder: project.chapterOrder.flatMap(candidate => candidate === chapterId ? imported.map(chapter => chapter.id) : [candidate]),
            updatedAt: now,
        },
        chapters: [...imported, ...stored.scenes],
        created: stored.created,
    }
}

/** Names of the scenes a scene plays, for finding scenes that would play themselves. */
function playedSceneNames(scene: ChapterDocument, scenes: readonly ChapterDocument[]): string[] {
    return flattenStoredNodes(scene.nodes).flatMap(node => node.type === 'play'
        ? [scenes.find(candidate => candidate.id === node.sceneId)?.title ?? '']
        : [])
}
