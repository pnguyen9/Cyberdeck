import { dungeonsOf } from '../format/dungeons'
import type { ChapterDocument, ProjectDocument, StoredNode } from '../format/storyFormat'
import { flattenStoredNodes } from '../format/storyNodes'

/** The scenes and dungeons a game carries, by identifier, in the project's order. */
export interface ShippedContent {
    sceneIds: string[]
    dungeonIds: string[]
}

/**
 * The scenes and dungeons the chapters given reach, followed as far as they lead: a chapter or a scene plays a
 * scene, or walks a dungeon or places the party in one; a walk's Menu button plays a scene; a dungeon's marks and
 * every step play scenes. What no path from those chapters reaches, players of them cannot play either.
 *
 * The documents may hold a chapter or a scene several times, once per language it is written in: each text is followed.
 */
export function contentReachedBy(project: ProjectDocument, documents: readonly ChapterDocument[], chapterIds: readonly string[]): ShippedContent {
    const documentsById = new Map<string, ChapterDocument[]>()

    for (const document of documents) {
        documentsById.set(document.id, [...documentsById.get(document.id) ?? [], document])
    }
    const dungeonsById = new Map(dungeonsOf(project).map(dungeon => [dungeon.id, dungeon]))
    const sceneIds = new Set<string>()
    const dungeonIds = new Set<string>()
    const nodesToFollow = chapterIds.flatMap(chapterId => nodesOf(documentsById.get(chapterId)))

    const reachScene = (sceneId: string | undefined) => {
        if (sceneId !== undefined && !sceneIds.has(sceneId) && project.sceneOrder.includes(sceneId)) {
            sceneIds.add(sceneId)
            nodesToFollow.push(...nodesOf(documentsById.get(sceneId)))
        }
    }
    const reachDungeon = (dungeonId: string) => {
        const dungeon = dungeonsById.get(dungeonId)

        if (dungeon !== undefined && !dungeonIds.has(dungeonId)) {
            dungeonIds.add(dungeonId)
            dungeon.marks.forEach(mark => { reachScene(mark.sceneId) })
            reachScene(dungeon.everyStep?.sceneId)
            nodesToFollow.push(...flattenStoredNodes(dungeon.everyStep?.changes ?? []))
        }
    }

    for (let node = nodesToFollow.pop(); node !== undefined; node = nodesToFollow.pop()) {
        switch (node.type) {
            case 'play':
                reachScene(node.sceneId)
                break
            case 'walk':
                reachDungeon(node.dungeonId)
                reachScene(node.menuSceneId)
                break
            case 'placeParty':
                reachDungeon(node.dungeonId)
                break
        }
    }
    return {
        sceneIds: project.sceneOrder.filter(sceneId => sceneIds.has(sceneId)),
        dungeonIds: dungeonsOf(project).map(dungeon => dungeon.id).filter(dungeonId => dungeonIds.has(dungeonId)),
    }
}

/**
 * The scenes and dungeons an archive of these chapters carries: every one when it carries every chapter, which
 * keeps a scene no chapter plays yet in the whole game; those the chapters reach otherwise (`contentReachedBy`).
 */
export function shippedContent(project: ProjectDocument, documents: readonly ChapterDocument[], includedChapterIds: readonly string[]): ShippedContent {
    const isWholeGame = project.chapterOrder.every(chapterId => includedChapterIds.includes(chapterId))

    return isWholeGame
        ? { sceneIds: [...project.sceneOrder], dungeonIds: dungeonsOf(project).map(dungeon => dungeon.id) }
        : contentReachedBy(project, documents, includedChapterIds)
}

/** Every node of the texts of a document, at any depth, its translations' included. None for a document not there. */
function nodesOf(texts: readonly ChapterDocument[] | undefined): StoredNode[] {
    return (texts ?? [])
        .flatMap(text => [text.nodes, ...Object.values(text.translations ?? {}).map(translation => translation.nodes)])
        .flatMap(flattenStoredNodes)
}
