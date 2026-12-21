import { checkChapterDocument } from '../format/checkDocuments'
import type { ChapterDocument } from '../format/storyFormat'
import { readArchiveDocument, type ArchiveEntries, type DocumentFault } from './archiveDocument'
import { ArchiveError } from './archiveError'
import { checkGameManifest, documentArchiveError } from './checkGameManifest'
import { carriedSceneIds, chapterPath, MANIFEST_PATH, scenePath, sha256, type GameArchive, type GameManifest } from './gameArchive'
import { readZip } from './zip'

/**
 * Reads and checks a downloaded archive. Throws an error worded for the player when it cannot be
 * played.
 */
export async function readGameArchive(bytes: Uint8Array<ArrayBuffer>): Promise<GameArchive> {
    const entries: ArchiveEntries = new Map(readZip(bytes).map(entry => [entry.path, entry]))
    const manifest = await readArchiveDocument(entries, MANIFEST_PATH, checkGameManifest, gameFault(MANIFEST_PATH))
    const chapters = await readDocuments(entries, manifest.chapters.filter(chapter => chapter.included).map(chapter => chapter.id), 'chapter')
    const scenes = await readDocuments(entries, carriedSceneIds(manifest), 'scene')

    return { manifest, chapters, scenes, assetFiles: await readAssetFiles(entries, manifest) }
}

/** The chapters or scenes of these identifiers, in their order, each checked and in its own file. */
async function readDocuments(entries: ArchiveEntries, documentIds: readonly string[], kind: 'chapter' | 'scene'): Promise<ChapterDocument[]> {
    const documents: ChapterDocument[] = []

    for (const documentId of documentIds) {
        const path = kind === 'chapter' ? chapterPath(documentId) : scenePath(documentId)
        const document = await readArchiveDocument(entries, path, value => checkChapterDocument(value, kind), gameFault(path))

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

/** A document of a game refused: missing, the archive is no game. */
function gameFault(path: string): (fault: DocumentFault) => ArchiveError {
    return fault => {
        switch (fault.code) {
            case 'missing':
                return new ArchiveError({ code: 'notAGame', path })
            case 'invalidJson':
                return new ArchiveError({ code: 'invalidJson', path })
            case 'invalidDocument':
                return documentArchiveError(path, fault.error)
        }
    }
}
