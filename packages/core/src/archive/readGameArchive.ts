import { checkChapterDocument } from '../format/checkDocuments'
import type { ChapterDocument } from '../format/storyFormat'
import { ArchiveError } from './archiveError'
import { checkGameManifest, withDocumentPath } from './checkGameManifest'
import { chapterPath, MANIFEST_PATH, scenePath, sha256, type GameArchive, type GameManifest } from './gameArchive'
import { readZip, type ZipEntry } from './zip'

/** An archive's files, by path. */
type ArchiveEntries = ReadonlyMap<string, ZipEntry>

/**
 * Reads and checks a downloaded archive. Throws an error worded for the player when it cannot be
 * played.
 */
export async function readGameArchive(bytes: Uint8Array<ArrayBuffer>): Promise<GameArchive> {
    const entries: ArchiveEntries = new Map(readZip(bytes).map(entry => [entry.path, entry]))
    const manifest = checkGameManifest(await readJson(entries, MANIFEST_PATH))
    const chapters = await readDocuments(entries, manifest.chapters.filter(chapter => chapter.included).map(chapter => chapter.id), 'chapter')
    const scenes = await readDocuments(entries, manifest.project.sceneOrder, 'scene')

    return { manifest, chapters, scenes, assetFiles: await readAssetFiles(entries, manifest) }
}

/** The chapters or scenes of these identifiers, in their order, each checked and in its own file. */
async function readDocuments(entries: ArchiveEntries, documentIds: readonly string[], kind: 'chapter' | 'scene'): Promise<ChapterDocument[]> {
    const documents: ChapterDocument[] = []

    for (const documentId of documentIds) {
        const path = kind === 'chapter' ? chapterPath(documentId) : scenePath(documentId)
        const value = await readJson(entries, path)
        const document = withDocumentPath(path, () => checkChapterDocument(value, kind))

        if (document.id !== documentId) {
            throw new ArchiveError({ code: kind === 'chapter' ? 'otherChapter' : 'otherScene', path })
        }
        documents.push(document)
    }
    return documents
}

/** The asset files the manifest lists, each read once and refused unless it is the file exported. */
async function readAssetFiles(entries: ArchiveEntries, manifest: GameManifest): Promise<Map<string, Uint8Array<ArrayBuffer>>> {
    const assetFiles = new Map<string, Uint8Array<ArrayBuffer>>()

    for (const { path, sha256: expectedHash } of Object.values(manifest.assetFiles)) {
        if (assetFiles.has(path)) {
            continue
        }
        const entry = entries.get(path)

        if (entry === undefined) {
            throw new ArchiveError({ code: 'missingFile', path })
        }
        const content = await entry.read()

        if (await sha256(content) !== expectedHash) {
            throw new ArchiveError({ code: 'alteredFile', path })
        }
        assetFiles.set(path, content)
    }
    return assetFiles
}

/** A file of the archive read as JSON: missing, the archive is no game. */
async function readJson(entries: ArchiveEntries, path: string): Promise<unknown> {
    const entry = entries.get(path)

    if (entry === undefined) {
        throw new ArchiveError({ code: 'notAGame', path })
    }

    try {
        return JSON.parse(new TextDecoder().decode(await entry.read())) as unknown
    } catch (error) {
        throw error instanceof SyntaxError ? new ArchiveError({ code: 'invalidJson', path }) : error
    }
}
