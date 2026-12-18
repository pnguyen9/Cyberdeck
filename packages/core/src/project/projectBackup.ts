import { readArchiveDocument, type ArchiveEntries, type DocumentFault } from '../archive/archiveDocument'
import { readZip, writeZip } from '../archive/zip'
import { checkChapterDocument, checkProjectDocument, isPlainIdentifier } from '../format/checkDocuments'
import type { Asset, ChapterDocument, ProjectDocument } from '../format/storyFormat'

/**
 * A project as its folder, zipped: `<project id>/project.json`, `<project id>/chapters/<chapter
 * id>.json` and `<project id>/assets/<asset id>`, files kept under their identifier whatever their
 * original name. A backup holds everything the editor needs, the history of imports included.
 */
export interface ProjectBackup {
    project: ProjectDocument
    /** In the project's order. */
    chapters: ChapterDocument[]
    /** File contents by asset identifier. */
    assetFiles: Map<string, Uint8Array<ArrayBuffer>>
}

export async function createProjectBackup(
    project: ProjectDocument,
    chapters: readonly ChapterDocument[],
    readAsset: (asset: Asset) => Promise<Uint8Array<ArrayBuffer>>,
    now: Date,
): Promise<Uint8Array<ArrayBuffer>> {
    const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value, null, 2))
    const folder = project.id
    // Scenes are kept with the chapters, as in the project's folder.
    const ordered = [...project.chapterOrder, ...project.sceneOrder].flatMap(chapterId =>
        chapters.filter(chapter => chapter.id === chapterId))
    const assets = await Promise.all(project.assets.map(async asset => ({ asset, bytes: await readAsset(asset) })))

    return writeZip([
        { path: `${folder}/project.json`, bytes: encode(project), compress: true },
        ...ordered.map(chapter => ({ path: `${folder}/chapters/${chapter.id}.json`, bytes: encode(chapter), compress: true })),
        ...assets.map(({ asset, bytes }) => ({ path: `${folder}/assets/${asset.id}`, bytes, compress: false })),
    ], now)
}

/**
 * Why a backup is refused, for authors to understand in their own language: Cyberdeck words each
 * code, its parameters filled in.
 */
export type BackupProblem =
    /** The archive holds no project folder: it is something else. */
    | { code: 'notBackup' }
    | { code: 'missingChapter'; path: string }
    | { code: 'missingFile'; fileName: string }
    | { code: 'invalidJson'; path: string }
    /** `detail` names the faulty field and what it should be. */
    | { code: 'invalidDocument'; path: string; detail: string }
    | { code: 'otherFolder' }
    | { code: 'invalidIdentifier'; identifier: string }
    | { code: 'otherChapter'; path: string }
    | { code: 'damagedFile'; fileName: string }

/** A backup refused. Its message names the code, for code and tests; Cyberdeck words the problem. */
export class BackupError extends Error {
    constructor(readonly problem: BackupProblem) {
        super(`Backup refused: ${problem.code}`)
        this.name = 'BackupError'
    }
}

/** A document of a backup refused, a missing one being a missing chapter: the project file is found before it is read. */
function backupFault(path: string): (fault: DocumentFault) => BackupError {
    return fault => {
        switch (fault.code) {
            case 'missing':
                return new BackupError({ code: 'missingChapter', path })
            case 'invalidJson':
                return new BackupError({ code: 'invalidJson', path })
            case 'invalidDocument':
                return new BackupError({ code: 'invalidDocument', path, detail: fault.error.message })
        }
    }
}

/** Refuses a chapter's or a file's identifier that could not name a file of the backup's folder. */
function checkIdentifier(identifier: string) {
    if (!isPlainIdentifier(identifier)) {
        throw new BackupError({ code: 'invalidIdentifier', identifier })
    }
}

/**
 * Reads and checks a backup. Throws a `BackupError` when it cannot be restored, or the `ArchiveError`
 * of a file that cannot be unzipped.
 */
export async function readProjectBackup(bytes: Uint8Array<ArrayBuffer>): Promise<ProjectBackup> {
    const entries: ArchiveEntries = new Map(readZip(bytes).map(entry => [entry.path, entry]))
    const projectPath = [...entries.keys()].find(path => /^[^/]+\/project\.json$/.test(path))

    if (projectPath === undefined) {
        throw new BackupError({ code: 'notBackup' })
    }
    const folder = projectPath.slice(0, -'/project.json'.length)
    const project = await readArchiveDocument(entries, projectPath, value => checkProjectDocument(value, 'project'), backupFault(projectPath))

    if (!isPlainIdentifier(project.id) || project.id !== folder) {
        throw new BackupError({ code: 'otherFolder' })
    }
    const chapters: ChapterDocument[] = []

    for (const chapterId of [...project.chapterOrder, ...project.sceneOrder]) {
        checkIdentifier(chapterId)
        const path = `${folder}/chapters/${chapterId}.json`
        const chapter = await readArchiveDocument(entries, path, value => checkChapterDocument(value, 'chapter'), backupFault(path))

        if (chapter.id !== chapterId) {
            throw new BackupError({ code: 'otherChapter', path })
        }
        chapters.push(chapter)
    }
    const assetFiles = new Map<string, Uint8Array<ArrayBuffer>>()

    for (const asset of project.assets) {
        checkIdentifier(asset.id)
        const entry = entries.get(`${folder}/assets/${asset.id}`)

        if (entry === undefined) {
            throw new BackupError({ code: 'missingFile', fileName: asset.fileName })
        }
        const content = await entry.read()

        if (content.length !== asset.byteSize) {
            throw new BackupError({ code: 'damagedFile', fileName: asset.fileName })
        }
        assetFiles.set(asset.id, content)
    }
    return { project, chapters, assetFiles }
}
