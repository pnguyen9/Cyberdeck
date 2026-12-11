import type { ProjectDocument } from '../format/storyFormat'

/** Characters Windows refuses in file names. Control characters are removed too. */
const UNSAFE_FILE_NAME_CHARACTERS = /[<>:"/\\|?*\p{Cc}]/gu
const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/**
 * The path of an asset's file in the archive, after the entry that uses it, among the paths already
 * taken, which it joins.
 */
export function assetArchivePath(project: ProjectDocument, assetId: string, extension: string, takenPaths: Set<string>): string {
    return uniquePath(assetFolderAndName(project, assetId), extension, takenPaths)
}

/** Where an asset goes in the archive, after the entry that uses it. */
function assetFolderAndName(project: ProjectDocument, assetId: string): { folder: string; name: string } {
    if (project.details.coverAssetId === assetId) {
        return { folder: 'assets', name: 'cover' }
    }
    const background = project.backgrounds.find(candidate => candidate.assetId === assetId)

    if (background !== undefined) {
        return { folder: 'assets/backgrounds', name: background.name }
    }
    const track = project.music.find(candidate => candidate.assetId === assetId)

    if (track !== undefined) {
        return { folder: 'assets/music', name: track.name }
    }
    const illustration = project.illustrations.find(candidate => candidate.assetId === assetId)

    if (illustration !== undefined) {
        return { folder: 'assets/illustrations', name: illustration.name }
    }
    const sound = project.sounds.find(candidate => candidate.assetId === assetId)

    if (sound !== undefined) {
        return { folder: 'assets/sounds', name: sound.name }
    }
    const video = project.videos.find(candidate => candidate.assetId === assetId || candidate.captionsAssetId === assetId)

    if (video !== undefined) {
        return { folder: 'assets/videos', name: video.name }
    }

    if (project.frames.textBox === assetId || project.frames.namePlate === assetId) {
        return { folder: 'assets/frames', name: project.frames.textBox === assetId ? 'text-box' : 'name-plate' }
    }
    const font = project.fonts.find(candidate => candidate.assetId === assetId)

    if (font !== undefined) {
        return { folder: 'assets/fonts', name: font.name }
    }

    for (const character of project.characters) {
        const expression = character.expressions.find(candidate => candidate.assetId === assetId)

        if (expression !== undefined) {
            return { folder: `assets/characters/${safeFileName(character.name)}`, name: expression.name }
        }
    }
    throw new Error(`No entry uses the asset ${assetId}`)
}

/** Names differing only in case are one file on Windows and macOS: the later one gets a number. */
function uniquePath({ folder, name }: { folder: string; name: string }, extension: string, takenPaths: Set<string>): string {
    const baseName = safeFileName(name)

    for (let number = 1; ; number++) {
        const path = `${folder}/${number === 1 ? baseName : `${baseName} ${String(number)}`}.${extension}`

        if (!takenPaths.has(path.toLocaleLowerCase())) {
            takenPaths.add(path.toLocaleLowerCase())
            return path
        }
    }
}

/** A name every system accepts for a file: `fallback` when nothing of the name is left. */
export function safeFileName(name: string, fallback = 'file'): string {
    const cleaned = name.replace(UNSAFE_FILE_NAME_CHARACTERS, '').trim().replace(/[. ]+$/, '')

    return cleaned === '' ? fallback : RESERVED_WINDOWS_NAMES.test(cleaned) ? `${cleaned}_` : cleaned
}
