import type { ImportProblem } from '../importer/importTypes'
import type { PageLayout } from '../pagination/paginate'
import { dungeonSceneIds, dungeonsOf, walkSceneIds } from '../format/dungeons'
import {
    FORMAT_VERSION,
    type ChapterDocument,
    type Environment,
    type ProjectDocument,
    type StoredCondition,
    type StoredDungeon,
} from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'
import { storeImport } from '../storing/storeImport'
import { omit } from '../shared/omit'
import { previewImport } from './importEdits'
import type { NamePlaces } from './importNames'

/**
 * A chapter or a scene with no page yet, for a story begun in Cyberdeck and not imported, its pages
 * written in the storyboard. A chapter goes at the end of the story. A scene's name must be its own.
 */
export function addEmptyDocument(
    project: ProjectDocument,
    kind: 'chapter' | 'scene',
    title: string,
    environment: Environment,
): { project: ProjectDocument; document: ChapterDocument } {
    const now = environment.now()
    const document: ChapterDocument = {
        formatVersion: FORMAT_VERSION,
        id: environment.createId(),
        title: title.trim() === '' ? null : title.trim(),
        nodes: [],
        createdAt: now,
        updatedAt: now,
    }

    return {
        project: kind === 'chapter'
            ? { ...project, chapterOrder: [...project.chapterOrder, document.id], updatedAt: now }
            : { ...project, sceneOrder: [...project.sceneOrder, document.id], updatedAt: now },
        document,
    }
}

/** Removes a chapter, or a scene. */
export function removeChapter(project: ProjectDocument, chapterId: string, now: string): ProjectDocument {
    return {
        ...project,
        chapterOrder: project.chapterOrder.filter(candidate => candidate !== chapterId),
        sceneOrder: project.sceneOrder.filter(candidate => candidate !== chapterId),
        updatedAt: now,
    }
}

/** A place a scene is played from: a `[play]`, or a walk, of the dungeon given. */
export interface ScenePlace {
    chapter: ChapterDocument
    nodeId: string
    dungeon: StoredDungeon | null
}

/**
 * Where a scene is played from, in the chapters and scenes given, the scene itself included: every `[play]` of it, and
 * the walks playing it, by their menu, a mark or every step. Of a document's walks of one dungeon, the first stands for all.
 */
export function playPlacesOf(project: ProjectDocument, chapters: readonly ChapterDocument[], sceneId: string): ScenePlace[] {
    const dungeons = dungeonsOf(project)

    return chapters.flatMap(chapter => {
        const walkedIds = new Set<string>()

        return flattenStoredNodes(chapter.nodes).flatMap((node): ScenePlace[] => {
            if (node.type === 'play' && node.sceneId === sceneId) {
                return [{ chapter, nodeId: node.id, dungeon: null }]
            }

            if (node.type !== 'walk' || walkedIds.has(node.dungeonId) || !walkSceneIds(node, dungeons).includes(sceneId)) {
                return []
            }
            walkedIds.add(node.dungeonId)
            return [{ chapter, nodeId: node.id, dungeon: dungeons.find(dungeon => dungeon.id === node.dungeonId) ?? null }]
        })
    })
}

/** Chapters and scenes playing a scene by a `[play]` or the menu of a walk: nothing would play there if it were removed. */
export function playsOf(chapters: readonly ChapterDocument[], sceneId: string): ChapterDocument[] {
    return chapters.filter(chapter => chapter.id !== sceneId && flattenStoredNodes(chapter.nodes).some(node =>
        (node.type === 'play' && node.sceneId === sceneId) || (node.type === 'walk' && node.menuSceneId === sceneId)))
}

/** Dungeons whose marks or every step play a scene: nothing would play there if it were removed. */
export function dungeonsPlaying(project: ProjectDocument, sceneId: string): StoredDungeon[] {
    return dungeonsOf(project).filter(dungeon => dungeonSceneIds(dungeon).includes(sceneId))
}

export function moveChapter(project: ProjectDocument, chapterId: string, toIndex: number, now: string): ProjectDocument {
    const others = project.chapterOrder.filter(candidate => candidate !== chapterId)

    if (others.length === project.chapterOrder.length) {
        return project
    }
    const index = Math.max(0, Math.min(toIndex, others.length))

    return { ...project, chapterOrder: [...others.slice(0, index), chapterId, ...others.slice(index)], updatedAt: now }
}

export function renameChapter(chapter: ChapterDocument, title: string, now: string): ChapterDocument {
    const trimmedTitle = title.trim()

    return { ...chapter, title: trimmedTitle === '' ? null : trimmedTitle, updatedAt: now }
}

/**
 * The condition a chapter is played under, read from what `[only if: …]` would say and checked as an
 * import checks it. `undefined` for an empty text, which means a chapter always played.
 */
export function previewChapterCondition(
    text: string,
    project: ProjectDocument,
    layout: PageLayout,
    places: Omit<NamePlaces, 'replacing'>,
    environment: Environment,
): { condition: StoredCondition | undefined; problems: ImportProblem[] } {
    if (text.trim() === '') {
        return { condition: undefined, problems: [] }
    }
    // Written alone on a line, a bracket would end the tag: the condition is read as it would be there.
    const preview = previewImport(`#\n[only if: ${text.replace(/[[\]\n]/g, ' ')}]`, project, layout, { scenes: places.documents, places })
    const problems = preview.problems.filter(problem => problem.severity === 'error')

    if (problems.length > 0) {
        return { condition: undefined, problems }
    }
    const stored = storeImport(preview.result, project, { fileName: null }, environment, preview.knownScenes)

    return { condition: stored.chapters[0]?.condition, problems: [] }
}

/** The chapter played only under this condition, or always for `undefined`. */
export function withChapterCondition(chapter: ChapterDocument, condition: StoredCondition | undefined, now: string): ChapterDocument {
    const rest = omit(chapter, 'condition')

    return condition === undefined ? { ...rest, updatedAt: now } : { ...rest, condition, updatedAt: now }
}
