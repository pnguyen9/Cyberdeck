import {
    addFontFile,
    assignAsset,
    captionsMediaTypeOf,
    fontMediaTypeOf,
    isSupportedAssetMediaType,
    matchAssetFile,
    mediaTypeOfFile,
    readZip,
    unusedAssetIds,
    updateDetails,
    withoutAssets,
    type AssetTarget,
    type Environment,
    type ProjectDocument,
} from '@cyberdeck/core'
import { AuthorError } from './authorError'
import type { ProjectStore } from './projectStore'
import { isHeavyPicture, isMadeOfPixels, type PictureSize } from '../../model/pictureSize'

/** A file the author gave: dropped, or picked in a file dialog. */
export interface GivenFile {
    name: string
    mediaType: string
    bytes: Uint8Array<ArrayBuffer>
}

/** Where a file given went: to an entry of the cast, or to be the game's cover. */
export type FileTarget = AssetTarget | { type: 'cover' }

/**
 * What became of a file given: the entry it went to, or that it went nowhere and why, no entry
 * having its name or Datajack playing no file of its kind. A picture large enough to weigh on the
 * game is kept as it is, its size told.
 */
export type FileMatch =
    | { fileName: string; target: FileTarget; heavySize?: PictureSize }
    | { fileName: string; target: null; unused: 'noEntry' | 'unknownKind' }

/** Measures a font file: how much wider it draws than the text box's font. */
export type MeasureFont = (bytes: Uint8Array<ArrayBuffer>) => Promise<number>

/** Measures a picture's file: its size, or null when it cannot be read. */
export type MeasurePicture = (bytes: Uint8Array<ArrayBuffer>) => Promise<PictureSize | null>

/** What the files of an open project are kept through. */
export interface ProjectAssetsDependencies {
    store: ProjectStore
    /** Where the files' identifiers and the project's dates come from. */
    environment: Environment
    /** The project as last stored. */
    project: () => ProjectDocument
    /** Stores the project document, once the files it lists are written. */
    saveProject: (project: ProjectDocument) => Promise<void>
}

/**
 * The files of an open project: given to the entries named like them or to the cover, each written
 * before the project lists it, and deleted once the project stops listing it.
 */
export class ProjectAssets {
    constructor(private readonly dependencies: ProjectAssetsDependencies) {}

    /**
     * Gives each file to the entry it is named after, replacing the file it had. Files of no entry are
     * reported. A font file makes a font of its name, measured by `measureFont`: how much wider it
     * draws than the text box's font, so that pages in it fit. A picture `measurePicture` finds heavy is
     * told as such.
     */
    async addFiles(
        files: readonly GivenFile[],
        measureFont: MeasureFont,
        measurePicture: MeasurePicture = () => Promise.resolve(null),
    ): Promise<FileMatch[]> {
        let project = this.dependencies.project()
        const matches: FileMatch[] = []

        for (const file of await withZipsOpened(files)) {
            const fontMediaType = fontMediaTypeOf(file.name)
            const added = fontMediaType === null
                ? await this.withFile(project, file)
                : await this.withFont(project, file, fontMediaType, measureFont)

            project = added.project
            matches.push(await withHeavySize(added.match, file, measurePicture))
        }
        await this.saveWithoutUnusedFiles(project)
        return matches
    }

    /** A null file removes the cover. */
    async setCover(file: GivenFile | null) {
        let project = this.dependencies.project()

        if (file !== null) {
            const mediaType = mediaTypeOfFile(file.name, file.mediaType)

            if (!mediaType.startsWith('image/') || !isSupportedAssetMediaType(mediaType)) {
                throw new AuthorError(text => text.coverNotAnImage({ fileName: file.name }))
            }
            project = await this.withCover(project, file, mediaType)
        } else {
            project = updateDetails(project, { coverAssetId: null }, this.dependencies.environment.now())
        }
        await this.saveWithoutUnusedFiles(project)
    }

    /** An address the page can show or play an asset from. */
    assetUrl(assetId: string): Promise<string> {
        return this.dependencies.store.assetUrl(this.dependencies.project().id, assetId)
    }

    /** Files no entry uses any more are deleted once the project no longer lists them. */
    async saveWithoutUnusedFiles(project: ProjectDocument) {
        const unused = unusedAssetIds(project)

        await this.dependencies.saveProject({ ...withoutAssets(project, unused), updatedAt: this.dependencies.environment.now() })

        for (const assetId of unused) {
            await this.dependencies.store.deleteAsset(project.id, assetId)
        }
    }

    /** A font file made a font of its name, or left unused when it cannot be measured. */
    private async withFont(
        project: ProjectDocument,
        file: GivenFile,
        mediaType: string,
        measureFont: MeasureFont,
    ): Promise<{ project: ProjectDocument; match: FileMatch }> {
        let widthScale: number

        try {
            widthScale = await measureFont(file.bytes)
        } catch {
            return { project, match: { fileName: file.name, target: null, unused: 'unknownKind' } }
        }
        const assetId = await this.written(project, file, mediaType)
        const added = addFontFile(
            project,
            file.name,
            { id: assetId, fileName: file.name, mediaType, byteSize: file.bytes.length },
            widthScale,
            () => this.dependencies.environment.createId(),
        )

        return { project: added.project, match: { fileName: file.name, target: { type: 'font', fontId: added.fontId } } }
    }

    /** Any other file given to the entry named like it, or made the cover, or left unused and why. */
    private async withFile(project: ProjectDocument, file: GivenFile): Promise<{ project: ProjectDocument; match: FileMatch }> {
        // Systems name files many ways, or not at all: their extension says what they are.
        const mediaType = captionsMediaTypeOf(file.name) ?? mediaTypeOfFile(file.name, file.mediaType)

        if (!isSupportedAssetMediaType(mediaType)) {
            return { project, match: { fileName: file.name, target: null, unused: 'unknownKind' } }
        }
        const target = matchAssetFile(file.name, mediaType, project)

        // A picture named `cover` covers a game that has none yet: one the author chose stays.
        if (target === null && isCoverFileName(file.name) && mediaType.startsWith('image/') && project.details.coverAssetId === null) {
            return { project: await this.withCover(project, file, mediaType), match: { fileName: file.name, target: { type: 'cover' } } }
        }

        if (target === null) {
            return { project, match: { fileName: file.name, target: null, unused: 'noEntry' } }
        }
        const assetId = await this.written(project, file, mediaType)

        return {
            project: assignAsset(project, target, { id: assetId, fileName: file.name, mediaType, byteSize: file.bytes.length }),
            match: { fileName: file.name, target },
        }
    }

    /** Stores a picture and makes it the game's cover. */
    private async withCover(project: ProjectDocument, file: GivenFile, mediaType: string): Promise<ProjectDocument> {
        const assetId = await this.written(project, file, mediaType)
        const withAsset = {
            ...project,
            assets: [...project.assets, { id: assetId, fileName: file.name, mediaType, byteSize: file.bytes.length }],
        }

        return updateDetails(withAsset, { coverAssetId: assetId }, this.dependencies.environment.now())
    }

    /** Writes a file under a new asset identifier, which it returns. */
    private async written(project: ProjectDocument, file: GivenFile, mediaType: string): Promise<string> {
        const assetId = this.dependencies.environment.createId()

        await this.dependencies.store.writeAsset(project.id, assetId, file.bytes, mediaType)
        return assetId
    }
}

/** What became of a file, with its size when it is a picture an entry shows, large enough to weigh on the game. */
async function withHeavySize(match: FileMatch, file: GivenFile, measurePicture: MeasurePicture): Promise<FileMatch> {
    if (match.target === null || !isMadeOfPixels(mediaTypeOfFile(file.name, file.mediaType))) {
        return match
    }
    const size = await measurePicture(file.bytes)

    return size !== null && isHeavyPicture(size) ? { ...match, heavySize: size } : match
}

/**
 * The files given, with each zip among them replaced by the files it holds, as if it had been
 * unzipped and its files dropped. Its folders are passed over, and so is what systems add beside
 * the files (`__MACOSX`, `._x`, `.DS_Store`).
 */
async function withZipsOpened(files: readonly GivenFile[]): Promise<GivenFile[]> {
    const opened: GivenFile[] = []

    for (const file of files) {
        if (!/\.zip$/i.test(file.name)) {
            opened.push(file)
            continue
        }
        let entries

        try {
            entries = readZip(file.bytes)
        } catch {
            throw new AuthorError(text => text.zipUnreadable({ fileName: file.name }))
        }

        for (const entry of entries) {
            const name = entry.path.split('/').pop() ?? ''

            if (name === '' || name.startsWith('.') || entry.path.split('/').includes('__MACOSX') || /\.zip$/i.test(name)) {
                continue
            }
            opened.push({ name, mediaType: '', bytes: await entry.read() })
        }
    }
    return opened
}

/** `cover.png`, `Cover.webp`: a file named to be the game's cover. */
function isCoverFileName(fileName: string): boolean {
    const baseName = fileName.split('/').at(-1) ?? fileName

    return baseName.replace(/\.[^.]+$/, '').trim().toLowerCase() === 'cover'
}
