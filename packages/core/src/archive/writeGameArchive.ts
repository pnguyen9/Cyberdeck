import { dungeonsOf } from '../format/dungeons'
import { chapterIn, languagesOf, type ChapterView } from '../format/languages'
import type { Asset, ChapterDocument, ProjectDocument, StoredNode } from '../format/storyFormat'
import { flattenStoredNodes, mapInnerLists } from '../format/storyNodes'
import { required } from '../shared/required'
import { omit } from '../shared/omit'
import { assetArchivePath } from './assetPaths'
import { assetsUsedBy } from './assetsUsedBy'
import {
    archiveFormatFor,
    chapterPath,
    MANIFEST_PATH,
    MAXIMUM_RELEASE_LENGTH,
    scenePath,
    sha256,
    type ArchivedAssetFile,
    type ArchivedChapter,
    type GameManifest,
    type LeftOutChapters,
    type LeftOutContent,
} from './gameArchive'
import { extensionOfMediaType } from './mediaTypes'
import { playerFormatVersion } from './playerFormatVersion'
import { contentReachedBy, shippedContent, type ShippedContent } from './shippedContent'
import { writeZip, type ZipEntryToWrite } from './zip'

export interface GameArchiveSource {
    project: ProjectDocument
    /** Every chapter of the project, and its scenes: chapters left out are still listed by title. */
    chapters: readonly ChapterDocument[]
    includedChapterIds: readonly string[]
    /**
     * What players see of the chapters left out:
     * - their titles, by default;
     * - only how many there are, so that the titles give nothing away;
     * - nothing, for a story still being written or kept a mystery.
     */
    leftOutChapters?: LeftOutChapters
    /**
     * The languages players get, always including the story's first. By default, every one of its
     * languages.
     */
    languages?: readonly string[]
    readAsset: (asset: Asset) => Promise<Uint8Array<ArrayBuffer>>
    release: string
    exportedAt: Date
}

/**
 * What an archive ships of the story: the chapters included, the scenes and dungeons they reach, and the texts of
 * those chapters and scenes in each language players get.
 */
interface ShippedDocuments {
    included: ChapterDocument[]
    scenes: ChapterDocument[]
    content: ShippedContent
    languages: string[]
    everyText: ChapterView[]
}

export async function createGameArchive(source: GameArchiveSource): Promise<Uint8Array<ArrayBuffer>> {
    const { project } = source
    const { included, scenes, content, languages, everyText } = shippedDocuments(source)
    const release = checkedRelease(source.release)
    const shipped = shippedProject(project, languages, content.dungeonIds)
    const { assetFiles, assetEntries } = await archivedAssets(shipped, everyText, source.readAsset)
    const formatVersion = playerFormatVersion(shipped, everyText)
    const leftOut = leftOutOf(project, content)
    const manifest: GameManifest = {
        archiveFormat: archiveFormatFor(leftOut),
        release,
        exportedAt: source.exportedAt.toISOString(),
        project: { ...shipped, formatVersion },
        chapters: archivedChapters(source, [...included, ...scenes]),
        assetFiles,
        ...(leftOut === undefined ? {} : { leftOut }),
    }

    return writeZip([
        jsonEntry(MANIFEST_PATH, manifest),
        ...included.map(chapter => jsonEntry(chapterPath(chapter.id), forPlayers(chapter, formatVersion, languages))),
        ...scenes.map(scene => jsonEntry(scenePath(scene.id), forPlayers(scene, formatVersion, languages))),
        ...assetEntries,
    ], source.exportedAt)
}

/**
 * The chapters included, in playing order, and the scenes and dungeons they reach (`shippedContent`). Refused when
 * the project lacks one, or when a language players get has no text for one of them: none ships hollow.
 */
function shippedDocuments({ project, chapters, includedChapterIds, languages: chosenLanguages }: GameArchiveSource): ShippedDocuments {
    const chaptersById = new Map(chapters.map(chapter => [chapter.id, chapter]))
    const unknownChapterId = includedChapterIds.find(chapterId => !project.chapterOrder.includes(chapterId) || !chaptersById.has(chapterId))

    if (unknownChapterId !== undefined) {
        throw new Error(`No chapter ${unknownChapterId} in the project`)
    }
    const included = project.chapterOrder
        .filter(chapterId => includedChapterIds.includes(chapterId))
        .map(chapterId => required(chaptersById.get(chapterId)))
    const content = shippedContent(project, chapters, includedChapterIds)
    const scenes = content.sceneIds.map(sceneId => {
        const scene = chaptersById.get(sceneId)

        if (scene === undefined) {
            throw new Error(`No scene ${sceneId} in the project`)
        }
        return scene
    })
    const storyLanguages = languagesOf(project)
    const first = required(storyLanguages[0], 'story language')
    const languages = storyLanguages.filter(language => (chosenLanguages ?? storyLanguages).includes(language))

    if (!languages.includes(first)) {
        throw new Error(`A game always carries the story's first language, ${first}`)
    }
    const everyText = [...included, ...scenes].flatMap(document => languages.map(language => chapterIn(document, language, project)))
    const hollow = everyText.find(text => text.hollow === true)

    if (hollow !== undefined) {
        throw new Error(`${hollow.title ?? hollow.id} is not written in ${hollow.language} yet`)
    }
    return { included, scenes, content, languages, everyText }
}

/** The scenes and dungeons of the project an archive carrying this content leaves out. Undefined when none. */
function leftOutOf(project: ProjectDocument, content: ShippedContent): LeftOutContent | undefined {
    const sceneIds = project.sceneOrder.filter(sceneId => !content.sceneIds.includes(sceneId))
    const dungeonIds = dungeonsOf(project).map(dungeon => dungeon.id).filter(dungeonId => !content.dungeonIds.includes(dungeonId))

    return sceneIds.length === 0 && dungeonIds.length === 0 ? undefined : { sceneIds, dungeonIds }
}

function checkedRelease(written: string): string {
    const release = written.trim()

    if (release === '' || release.length > MAXIMUM_RELEASE_LENGTH) {
        throw new Error(`A release needs 1 to ${String(MAXIMUM_RELEASE_LENGTH)} characters`)
    }
    return release
}

/** The files of the assets the texts use, and the cover: each content stored once, under the name of the first entry using it. */
async function archivedAssets(
    project: ProjectDocument,
    everyText: readonly ChapterDocument[],
    readAsset: GameArchiveSource['readAsset'],
): Promise<{ assetFiles: Record<string, ArchivedAssetFile>; assetEntries: ZipEntryToWrite[] }> {
    const assetFiles: Record<string, ArchivedAssetFile> = {}
    const pathsByContent = new Map<string, string>()
    const takenPaths = new Set<string>()
    const assetEntries: ZipEntryToWrite[] = []
    const usedAssetIds = assetsUsedBy(project, everyText)

    if (project.details.coverAssetId !== null) {
        usedAssetIds.add(project.details.coverAssetId)
    }

    for (const asset of project.assets.filter(candidate => usedAssetIds.has(candidate.id))) {
        const extension = extensionOfMediaType(asset.mediaType)

        if (extension === undefined) {
            throw new Error(`${asset.fileName}: Datajack does not play ${asset.mediaType} files`)
        }
        const bytes = await readAsset(asset)
        const hash = await sha256(bytes)
        let path = pathsByContent.get(hash)

        if (path === undefined) {
            path = assetArchivePath(project, asset.id, extension, takenPaths)
            pathsByContent.set(hash, path)
            assetEntries.push({ path, bytes, compress: false })
        }
        assetFiles[asset.id] = { path, sha256: hash }
    }
    return { assetFiles, assetEntries }
}

/** The project in the languages players get, its endings' translations included, with the dungeons the archive carries. */
function shippedProject(project: ProjectDocument, languages: string[], dungeonIds: readonly string[]): ProjectDocument {
    const { inLanguages, ...details } = project.details
    const detailsShipped = onlyIn(inLanguages ?? {}, languages)

    return {
        ...project,
        ...(project.dungeons === undefined ? {} : { dungeons: project.dungeons.filter(dungeon => dungeonIds.includes(dungeon.id)) }),
        languages,
        details: Object.keys(detailsShipped).length === 0 ? details : { ...details, inLanguages: detailsShipped },
        endings: project.endings.map(({ translations, ...rest }) => {
            const shipped = onlyIn(translations ?? {}, languages)

            return Object.keys(shipped).length === 0 ? rest : { ...rest, translations: shipped }
        }),
    }
}

/** Every chapter of the game, as the manifest lists it: shipped, or left out and shown as the author wishes. */
function archivedChapters(source: GameArchiveSource, shippedDocuments: readonly ChapterDocument[]): ArchivedChapter[] {
    const { project, includedChapterIds } = source
    const chaptersById = new Map(source.chapters.map(chapter => [chapter.id, chapter]))
    // Endings the shipped chapters and scenes lead to: players may reach those, so they are always counted.
    const shippedEndingIds = new Set(shippedDocuments.flatMap(endingIdsIn))

    return project.chapterOrder.map(chapterId => {
        const isIncluded = includedChapterIds.includes(chapterId)
        const shown = isIncluded ? 'named' : source.leftOutChapters ?? 'named'
        const document = chaptersById.get(chapterId)
        const ownEndingIds =
            shown === 'hidden' && document !== undefined
                ? [...new Set(reachedDocuments(source, chapterId).flatMap(endingIdsIn))].filter(endingId => !shippedEndingIds.has(endingId))
                : []

        return {
            id: chapterId,
            title: shown === 'named' ? document?.title ?? null : null,
            included: isIncluded,
            ...(shown === 'hidden' ? { listed: false as const } : {}),
            ...(ownEndingIds.length === 0 ? {} : { endingIds: ownEndingIds }),
        }
    })
}

/** A chapter, and the scenes it reaches: where the endings it leads to are written. */
function reachedDocuments({ project, chapters }: GameArchiveSource, chapterId: string): ChapterDocument[] {
    const reachedIds = new Set([chapterId, ...contentReachedBy(project, chapters, [chapterId]).sceneIds])

    return chapters.filter(document => reachedIds.has(document.id))
}

/** The endings a document leads to. */
function endingIdsIn(document: ChapterDocument): string[] {
    return flattenStoredNodes(document.nodes).flatMap(node => node.type === 'ending' ? [node.endingId] : [])
}

/**
 * A chapter as players get it, in the languages they get: without where it was imported from, nor
 * where definitions are written, which play nothing.
 */
function forPlayers(document: ChapterDocument, formatVersion: string, languages: readonly string[]): ChapterDocument {
    const { translations } = document
    const chapter = omit(document, 'importedFrom', 'translations', 'hollow')
    const withoutDefinitions = (nodes: readonly StoredNode[]): StoredNode[] => nodes
        .filter(node => node.type !== 'definition')
        .map(node => mapInnerLists(node, list => withoutDefinitions(list.nodes)))
    const shipped = Object.entries(onlyIn(translations ?? {}, languages))
        .map(([language, translation]) => [language, { title: translation.title, nodes: withoutDefinitions(translation.nodes) }] as const)

    return {
        ...chapter,
        formatVersion,
        nodes: withoutDefinitions(chapter.nodes),
        ...(shipped.length === 0 ? {} : { translations: Object.fromEntries(shipped) }),
    }
}

/** What a record by language holds for the languages players get. */
function onlyIn<Value>(byLanguage: Readonly<Record<string, Value>>, languages: readonly string[]): Record<string, Value> {
    return Object.fromEntries(Object.entries(byLanguage).filter(([language]) => languages.includes(language)))
}

/**
 * A game as a player installed it, its archives merged, written again as one archive that the game
 * import reads. It serves to carry a player's library elsewhere. `readAsset` gives the content of a
 * file the manifest lists. Files of one path have one content, as `checkGameManifest` makes sure.
 */
export async function writeInstalledGameArchive(
    manifest: GameManifest,
    documents: { chapters: readonly ChapterDocument[]; scenes: readonly ChapterDocument[] },
    readAsset: (file: ArchivedAssetFile) => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Uint8Array<ArrayBuffer>> {
    const assetEntries: ZipEntryToWrite[] = []
    const writtenPaths = new Set<string>()

    for (const file of Object.values(manifest.assetFiles)) {
        if (!writtenPaths.has(file.path)) {
            writtenPaths.add(file.path)
            assetEntries.push({ path: file.path, bytes: await readAsset(file), compress: false })
        }
    }
    return writeZip([
        jsonEntry(MANIFEST_PATH, manifest),
        ...documents.chapters.map(chapter => jsonEntry(chapterPath(chapter.id), chapter)),
        ...documents.scenes.map(scene => jsonEntry(scenePath(scene.id), scene)),
        ...assetEntries,
    ], new Date(manifest.exportedAt))
}

function jsonEntry(path: string, value: unknown): ZipEntryToWrite {
    return { path, bytes: new TextEncoder().encode(JSON.stringify(value, null, 2)), compress: true }
}
