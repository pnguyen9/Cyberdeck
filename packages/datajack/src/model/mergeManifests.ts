import { archiveFormatFor, carriedSceneIds, dungeonsOf, omit, type GameManifest, type LeftOutContent, type StoredDungeon } from '@cyberdeck/core'

/** The manifest of a game once an archive is installed over it, and what of the archive's chapters and scenes to store. */
export interface MergedManifest {
    manifest: GameManifest
    chapterIdsToWrite: Set<string>
    sceneIdsToWrite: Set<string>
}

/**
 * The newer export, by date, brings the project, the release and the chapter list. Chapters it
 * includes replace the installed ones. An older archive only adds the chapters still missing.
 *
 * Scenes and dungeons are kept as a union: an archive of some chapters may leave out those its chapters do not reach
 * (`leftOut`). The newer export's replace the installed ones; those it leaves out stay as the other one had them, and
 * an older archive adds those still missing.
 */
export function mergeManifests(installed: GameManifest | null, archive: GameManifest): MergedManifest {
    if (installed === null) {
        return {
            manifest: archive,
            chapterIdsToWrite: new Set(archive.chapters.filter(chapter => chapter.included).map(chapter => chapter.id)),
            sceneIdsToWrite: new Set(carriedSceneIds(archive)),
        }
    }
    const isNewer = archive.exportedAt >= installed.exportedAt
    const [newer, older] = isNewer ? [archive, installed] : [installed, archive]
    const installedIds = new Set(installed.chapters.filter(chapter => chapter.included).map(chapter => chapter.id))
    const archiveIds = archive.chapters.filter(chapter => chapter.included).map(chapter => chapter.id)
    const chapterIdsToWrite = new Set(archiveIds.filter(chapterId =>
        newer.chapters.some(chapter => chapter.id === chapterId) && (isNewer || !installedIds.has(chapterId))))
    const assetFiles = { ...older.assetFiles, ...newer.assetFiles }
    const installedSceneIds = new Set(carriedSceneIds(installed))
    const sceneIdsToWrite = new Set(carriedSceneIds(archive).filter(sceneId =>
        newer.project.sceneOrder.includes(sceneId) && (isNewer || !installedSceneIds.has(sceneId))))
    const { dungeons, leftOut } = mergedContent(newer, older)

    return {
        manifest: {
            ...omit(newer, 'leftOut'),
            archiveFormat: archiveFormatFor(leftOut),
            project: dungeons === undefined ? newer.project : { ...newer.project, dungeons },
            chapters: newer.chapters.map(chapter => ({ ...chapter, included: installedIds.has(chapter.id) || chapterIdsToWrite.has(chapter.id) })),
            assetFiles: Object.fromEntries(
                Object.entries(assetFiles).filter(([assetId]) => newer.project.assets.some(asset => asset.id === assetId)),
            ),
            ...(leftOut === undefined ? {} : { leftOut }),
        },
        chapterIdsToWrite,
        sceneIdsToWrite,
    }
}

/**
 * The newer export's dungeons, and those it leaves out that the older one carries; what both leave out stays left
 * out. Undefined dungeons when the newer export's are kept as they are.
 */
function mergedContent(newer: GameManifest, older: GameManifest): { dungeons: StoredDungeon[] | undefined; leftOut: LeftOutContent | undefined } {
    const olderSceneIds = new Set(carriedSceneIds(older))
    const sceneIds = (newer.leftOut?.sceneIds ?? []).filter(sceneId => !olderSceneIds.has(sceneId))
    const leftOutDungeonIds = newer.leftOut?.dungeonIds ?? []
    const added = dungeonsOf(older.project).filter(dungeon => leftOutDungeonIds.includes(dungeon.id))
    const dungeonIds = leftOutDungeonIds.filter(dungeonId => !added.some(dungeon => dungeon.id === dungeonId))

    return {
        dungeons: added.length === 0 ? undefined : [...dungeonsOf(newer.project), ...added],
        leftOut: sceneIds.length === 0 && dungeonIds.length === 0 ? undefined : { sceneIds, dungeonIds },
    }
}
