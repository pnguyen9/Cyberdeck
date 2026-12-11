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
 * - `scenes/<id>/scene.json` for every scene, in every archive, since any chapter may play them.
 * - `assets/cover.<extension>`, in every archive of the game, so that the library always shows it.
 * - `assets/backgrounds/<name>`, `assets/characters/<character>/<expression>`,
 *   `assets/illustrations/<name>`, `assets/music/<name>`, `assets/sounds/<name>` and
 *   `assets/videos/<name>`, named after their entries. Content used by several entries is stored
 *   once.
 *
 * The whole game and a few chapters are the same format. Installing merges archives of one game.
 * What only the editor needs, such as the file a chapter was imported from, is left out.
 */
export const ARCHIVE_FORMAT = 1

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

export interface GameManifest {
    archiveFormat: typeof ARCHIVE_FORMAT
    /** Chosen by the author and shown to players: `1.0`, `Chapter 3`… Installing orders archives by `exportedAt`. */
    release: string
    exportedAt: string
    project: ProjectDocument
    /** Every chapter of the game in playing order, so that players see which ones they do not have. */
    chapters: ArchivedChapter[]
    /** The file of each asset the archive includes, by asset identifier. */
    assetFiles: Record<string, ArchivedAssetFile>
}

export interface GameArchive {
    manifest: GameManifest
    /** The included chapters, in playing order. */
    chapters: ChapterDocument[]
    /** Every scene of the game, in the order of `project.sceneOrder`. */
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
