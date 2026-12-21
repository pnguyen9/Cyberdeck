import { checkProjectDocument, isPlainIdentifier } from '../format/checkDocuments'
import { dungeonsOf } from '../format/dungeons'
import { DocumentError } from '../format/documentChecks'
import type { ProjectDocument } from '../format/storyFormat'
import { ArchiveError } from './archiveError'
import {
    ARCHIVE_FORMAT,
    ARCHIVE_FORMAT_LEAVING_OUT,
    archiveFormatFor,
    MANIFEST_PATH,
    MAXIMUM_RELEASE_LENGTH,
    type ArchivedAssetFile,
    type ArchivedChapter,
    type GameManifest,
    type LeftOutContent,
} from './gameArchive'
import { ASSET_FILE_PATH } from './mediaTypes'
import { isSafeArchivePath } from './zip'
import { fieldsOf, isRecord } from '../shared/jsonValues'

const SHA_256 = /^[0-9a-f]{64}$/

/** Checks a manifest read from an archive, or from where a player stored it. */
export function checkGameManifest(value: unknown): GameManifest {
    return withDocumentPath(MANIFEST_PATH, () => {
        if (!isRecord(value)) {
            throw new DocumentError('game', 'an object')
        }
        const fields = value

        if (fields.archiveFormat !== ARCHIVE_FORMAT && fields.archiveFormat !== ARCHIVE_FORMAT_LEAVING_OUT) {
            throw new ArchiveError({ code: 'newerPlayer' })
        }

        if (typeof fields.release !== 'string' || fields.release.trim() === '' || fields.release.length > MAXIMUM_RELEASE_LENGTH) {
            throw new DocumentError('game.release', `1 to ${String(MAXIMUM_RELEASE_LENGTH)} characters`)
        }

        if (typeof fields.exportedAt !== 'string' || Number.isNaN(Date.parse(fields.exportedAt))) {
            throw new DocumentError('game.exportedAt', 'a date')
        }
        const project = checkProjectDocument(fields.project, 'game.project')

        if (!isPlainIdentifier(project.id)) {
            throw new DocumentError('game.project.id', 'a plain identifier')
        }
        const chapters = checkArchivedChapters(fields.chapters, project)

        checkSceneOrder(project)
        const leftOut = checkLeftOut(fields.leftOut, project)

        return {
            archiveFormat: archiveFormatFor(leftOut),
            release: fields.release,
            exportedAt: fields.exportedAt,
            project,
            chapters,
            assetFiles: checkAssetFiles(fields.assetFiles, project),
            ...(leftOut === undefined ? {} : { leftOut }),
        }
    })
}

/** The chapters the manifest lists: each of the project's, in its order. */
function checkArchivedChapters(value: unknown, project: ProjectDocument): ArchivedChapter[] {
    const chapterList = Array.isArray(value) ? value : []
    const chapters = chapterList.map((chapter: unknown, index) => checkArchivedChapter(chapter, `game.chapters[${String(index)}]`))

    if (chapters.map(chapter => chapter.id).join('/') !== project.chapterOrder.join('/')) {
        throw new DocumentError('game.chapters', 'the chapters of game.project.chapterOrder')
    }
    return chapters
}

function checkArchivedChapter(chapter: unknown, path: string): ArchivedChapter {
    const chapterFields = fieldsOf(chapter)

    if (typeof chapterFields.id !== 'string' || !isPlainIdentifier(chapterFields.id)) {
        throw new DocumentError(`${path}.id`, 'a plain identifier')
    }

    if (chapterFields.title !== null && typeof chapterFields.title !== 'string') {
        throw new DocumentError(`${path}.title`, 'a string')
    }

    if (typeof chapterFields.included !== 'boolean') {
        throw new DocumentError(`${path}.included`, 'true or false')
    }

    if (chapterFields.listed !== undefined && chapterFields.listed !== false) {
        throw new DocumentError(`${path}.listed`, 'false, or nothing')
    }
    const endingIds = chapterFields.endingIds

    if (endingIds !== undefined && !(Array.isArray(endingIds) && endingIds.every(endingId => typeof endingId === 'string'))) {
        throw new DocumentError(`${path}.endingIds`, 'a list of identifiers')
    }
    return {
        id: chapterFields.id,
        title: chapterFields.title,
        included: chapterFields.included,
        ...(chapterFields.listed === false ? { listed: false as const } : {}),
        ...(endingIds === undefined ? {} : { endingIds }),
    }
}

/** Scene identifiers name folders of the archive: none may leave them. */
function checkSceneOrder(project: ProjectDocument): void {
    project.sceneOrder.forEach((sceneId, index) => {
        if (!isPlainIdentifier(sceneId)) {
            throw new DocumentError(`game.project.sceneOrder[${String(index)}]`, 'a plain identifier')
        }
    })
}

/**
 * The scenes and dungeons an archive leaves out: scenes of the project's order, dungeons it does not hold, whose
 * identifiers are plain. Undefined when it leaves none out, an archive from before 3.15 included.
 */
function checkLeftOut(value: unknown, project: ProjectDocument): LeftOutContent | undefined {
    if (value === undefined) {
        return undefined
    }
    const { sceneIds, dungeonIds } = fieldsOf(value)
    const isIdList = (list: unknown): list is string[] => Array.isArray(list) && list.every(item => typeof item === 'string' && isPlainIdentifier(item))

    if (!isIdList(sceneIds) || sceneIds.some(sceneId => !project.sceneOrder.includes(sceneId))) {
        throw new DocumentError('game.leftOut.sceneIds', 'scenes of game.project.sceneOrder')
    }

    if (!isIdList(dungeonIds) || dungeonsOf(project).some(dungeon => dungeonIds.includes(dungeon.id))) {
        throw new DocumentError('game.leftOut.dungeonIds', 'dungeons game.project does not hold')
    }
    return sceneIds.length === 0 && dungeonIds.length === 0 ? undefined : { sceneIds, dungeonIds }
}

/** The file of each asset: a path Datajack plays, of one SHA-256 wherever it is named, for an asset of the project. */
function checkAssetFiles(value: unknown, project: ProjectDocument): Record<string, ArchivedAssetFile> {
    if (!isRecord(value)) {
        throw new DocumentError('game.assetFiles', 'an object')
    }
    const assetFiles: Record<string, ArchivedAssetFile> = {}
    const hashesByPath = new Map<string, string>()

    for (const [assetId, file] of Object.entries(value)) {
        const fileFields = fieldsOf(file)
        const { path, sha256: hash } = fileFields

        if (typeof path !== 'string' || !ASSET_FILE_PATH.test(path) || !isSafeArchivePath(path)) {
            throw new DocumentError(`game.assetFiles.${assetId}.path`, 'an asset file Datajack plays')
        }

        if (typeof hash !== 'string' || !SHA_256.test(hash) || (hashesByPath.get(path) ?? hash) !== hash) {
            throw new DocumentError(`game.assetFiles.${assetId}.sha256`, 'the SHA-256 of the file')
        }

        if (!project.assets.some(asset => asset.id === assetId)) {
            throw new DocumentError(`game.assetFiles.${assetId}`, 'an asset of the project')
        }
        hashesByPath.set(path, hash)
        assetFiles[assetId] = { path, sha256: hash }
    }
    return assetFiles
}

/** Prefixes document errors with the file they are in. */
function withDocumentPath<Result>(fileName: string, check: () => Result): Result {
    try {
        return check()
    } catch (error) {
        throw error instanceof DocumentError ? documentArchiveError(fileName, error) : error
    }
}

/** A document of a game refused for a faulty field: a format version this player does not read means a newer game. */
export function documentArchiveError(fileName: string, error: DocumentError): ArchiveError {
    const code = error.path.endsWith('.formatVersion') ? 'newerFormat' : 'invalidDocument'

    return new ArchiveError({ code, path: fileName, detail: error.message })
}
