import type { ChapterDocument, ProjectDocument } from '../format/storyFormat'

/**
 * A game as players download it, a ZIP archive:
 *
 * - `game.json`: what belongs to the whole game. It holds:
 *   - the project: decisions, characters, backgrounds, music, positions and dates;
 *   - the release;
 *   - every chapter, with whether this archive includes it;
 *   - the file of each asset with its SHA-256, so that a file altered after export is refused.
 * - `chapters/<id>/chapter.json` for each included chapter.
 * - `scenes/<id>/scene.json` for each scene the included chapters reach (`shippedContent`): every scene in an
 *   archive of every chapter.
 * - `assets/cover.<extension>`, in every archive of the game, so that the library always shows it.
 * - `assets/backgrounds/<name>`, `assets/characters/<character>/<expression>`,
 *   `assets/illustrations/<name>`, `assets/music/<name>`, `assets/sounds/<name>` and
 *   `assets/videos/<name>`, named after their entries. Content used by several entries is stored
 *   once.
 *
 * The whole game and a few chapters are the same format. Installing merges archives of one game.
 * What only the editor needs, such as the file a chapter was imported from, is left out.
 *
 * An archive carrying every scene and dungeon of the game is of format 1, which every Datajack reads.
 */
export const ARCHIVE_FORMAT = 1

/**
 * The format of an archive leaving scenes or dungeons out (`leftOut`). Datajack before 3.15 would look for every
 * scene's file, and on merging would keep only the dungeons of the newer export: it refuses this format as a game made
 * for a newer Datajack.
 */
export const ARCHIVE_FORMAT_LEAVING_OUT = 2

export const MANIFEST_PATH = 'game.json'

export interface ArchivedChapter {
    id: string
    title: string | null
    included: boolean
    /** False for a chapter left out that players are not told of: neither named nor counted. */
    listed?: false
    /** For such a chapter, the endings it alone leads to among those shipped: not counted either until it is installed. */
    endingIds?: string[]
}

/** The endings players are not told of: those only chapters kept quiet about, and not installed, lead to. */
export function uncountedEndingIds(chapters: readonly ArchivedChapter[]): Set<string> {
    return new Set(chapters.filter(chapter => !chapter.included && chapter.listed === false).flatMap(chapter => chapter.endingIds ?? []))
}

/** How many endings players are told of: all but those kept quiet about, unless already reached. */
export function countedEndingCount(
    endings: readonly { id: string }[],
    uncountedIds: ReadonlySet<string> | undefined,
    reachedIds: readonly string[] = [],
): number {
    return endings.filter(ending => !(uncountedIds?.has(ending.id) ?? false) || reachedIds.includes(ending.id)).length
}

/** What players learn of the chapters an archive leaves out: their titles, how many there are, or nothing. */
export type LeftOutChapters = 'named' | 'counted' | 'hidden'

export interface ArchivedAssetFile {
    path: string
    sha256: string
}

/**
 * The scenes and dungeons of the game an archive leaves out, by identifier, no chapter it includes reaching them. The
 * project still lists every scene in `sceneOrder`; it holds only the dungeons carried.
 */
export interface LeftOutContent {
    sceneIds: string[]
    dungeonIds: string[]
}

export interface GameManifest {
    archiveFormat: typeof ARCHIVE_FORMAT | typeof ARCHIVE_FORMAT_LEAVING_OUT
    /** Chosen by the author and shown to players: `1.0`, `Chapter 3`… Installing orders archives by `exportedAt`. */
    release: string
    exportedAt: string
    project: ProjectDocument
    /** Every chapter of the game in playing order, so that players see which ones they do not have. */
    chapters: ArchivedChapter[]
    /** The file of each asset the archive includes, by asset identifier. */
    assetFiles: Record<string, ArchivedAssetFile>
    /** What the archive leaves out of the game's scenes and dungeons. Absent when it carries them all. */
    leftOut?: LeftOutContent
}

/** The format of an archive leaving this out: the oldest that says so. */
export function archiveFormatFor(leftOut: LeftOutContent | undefined): GameManifest['archiveFormat'] {
    return leftOut === undefined ? ARCHIVE_FORMAT : ARCHIVE_FORMAT_LEAVING_OUT
}

/** The scenes a manifest's archive carries, or a player installed, in the project's order. */
export function carriedSceneIds(manifest: GameManifest): string[] {
    const leftOut = new Set(manifest.leftOut?.sceneIds)

    return manifest.project.sceneOrder.filter(sceneId => !leftOut.has(sceneId))
}

export interface GameArchive {
    manifest: GameManifest
    /** The included chapters, in playing order. */
    chapters: ChapterDocument[]
    /** The scenes the archive carries (`carriedSceneIds`), in the order of `project.sceneOrder`. */
    scenes: ChapterDocument[]
    /** Contents of the asset files, by archive path. Each matches its SHA-256. */
    assetFiles: Map<string, Uint8Array<ArrayBuffer>>
}

/** The longest release an author may name. */
export const MAXIMUM_RELEASE_LENGTH = 40

export function chapterPath(chapterId: string): string {
    return `chapters/${chapterId}/chapter.json`
}

export function scenePath(sceneId: string): string {
    return `scenes/${sceneId}/scene.json`
}

/** The SHA-256 of a file, in lowercase hexadecimal, as the manifest holds it. */
export async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))

    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
}
