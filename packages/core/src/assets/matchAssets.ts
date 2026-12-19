import { dungeonsOf } from '../format/dungeons'
import type { Asset, Frames, ProjectDocument } from '../format/storyFormat'
import { isWallPieceName, wallPieceKey } from '../format/wallSets'

/**
 * Images named so are the frames of the text box and the name plate, whatever names the story
 * gives its own images.
 */
const FRAME_FILES: ReadonlyMap<string, keyof Frames> = new Map([['text-box', 'textBox'], ['name-plate', 'namePlate']])

/** The registry entry a file is meant for. */
export type AssetTarget =
    | { type: 'background'; backgroundId: string }
    /** `newPiece`: a wall set's piece it does not hold yet, which the file adds to it under that name and identifier. */
    | { type: 'expression'; characterId: string; expressionId: string; newPiece?: string }
    | { type: 'music'; musicId: string }
    | { type: 'sound'; soundId: string }
    | { type: 'illustration'; illustrationId: string }
    | { type: 'video'; videoId: string }
    | { type: 'captions'; videoId: string }
    | { type: 'frame'; frame: keyof Frames }
    | { type: 'font'; fontId: string }

/** The expression a file named after a character alone is meant for, such as `marie.png`. */
const DEFAULT_EXPRESSION = 'normal'

/** `Classroom Evening.PNG`, `classroom_evening` and `classroom-evening` all become `classroom-evening`. */
function matchingKey(name: string): string {
    return name.toLowerCase().replace(/[\s_-]+/g, '-').replace(/^-|-$/g, '')
}

function withoutExtension(fileName: string): string {
    return fileName.replace(/\.[^.]+$/, '')
}

/**
 * Finds the registry entry a file is meant for from its name, so that a whole folder can be
 * dropped at once. For example:
 * - `rooftop.jpg` goes to the background `rooftop`;
 * - `marie-smile.png` goes to Marie's `smile` expression, and `marie.png` to her `normal` one;
 * - `calm.mp3` goes to the track `calm`, and `door.ogg` to the sound `door`;
 * - `opening.webm` goes to the video `opening`, and `opening.vtt` to its captions.
 *
 * Images only go to backgrounds, illustrations and expressions. Audio only goes to music and
 * sounds, and videos only to videos. A name that both a track and a sound bear goes to the track.
 */
export function matchAssetFile(fileName: string, mediaType: string, project: ProjectDocument): AssetTarget | null {
    const fileKey = matchingKey(withoutExtension(fileName))

    if (mediaType.startsWith('font/')) {
        const font = project.fonts.find(candidate => matchingKey(candidate.name) === fileKey)

        return font === undefined ? null : { type: 'font', fontId: font.id }
    }

    if (mediaType === 'text/vtt') {
        const video = project.videos.find(candidate => matchingKey(candidate.name) === fileKey)

        return video === undefined ? null : { type: 'captions', videoId: video.id }
    }

    if (mediaType.startsWith('video/')) {
        const video = project.videos.find(candidate => matchingKey(candidate.name) === fileKey)

        return video === undefined ? null : { type: 'video', videoId: video.id }
    }

    if (mediaType.startsWith('audio/')) {
        const track = project.music.find(candidate => matchingKey(candidate.name) === fileKey)

        if (track !== undefined) {
            return { type: 'music', musicId: track.id }
        }
        const sound = project.sounds.find(candidate => matchingKey(candidate.name) === fileKey)

        return sound === undefined ? null : { type: 'sound', soundId: sound.id }
    }

    if (!mediaType.startsWith('image/')) {
        return null
    }
    const frame = FRAME_FILES.get(fileKey)

    if (frame !== undefined) {
        return { type: 'frame', frame }
    }

    const background = project.backgrounds.find(candidate => matchingKey(candidate.name) === fileKey)

    if (background !== undefined) {
        return { type: 'background', backgroundId: background.id }
    }
    const illustration = project.illustrations.find(candidate => matchingKey(candidate.name) === fileKey)

    if (illustration !== undefined) {
        return { type: 'illustration', illustrationId: illustration.id }
    }

    const charactersLongestNameFirst = [...project.characters]
        .sort((first, second) => matchingKey(second.name).length - matchingKey(first.name).length)

    for (const character of charactersLongestNameFirst) {
        const characterKey = matchingKey(character.name)
        const expressionKey = fileKey === characterKey
            ? DEFAULT_EXPRESSION
            : fileKey.startsWith(`${characterKey}-`) ? fileKey.slice(characterKey.length + 1) : null
        const expression = expressionKey === null
            ? undefined
            : character.expressions.find(candidate => matchingKey(candidate.name) === expressionKey)

        if (expression !== undefined) {
            return { type: 'expression', characterId: character.id, expressionId: expression.id }
        }
    }
    return wallPieceTarget(fileKey, project)
}

/**
 * A wall set's piece named by its file, `stone-front-left-2.png`, which the set does not hold yet: any piece of
 * `format/wallSets.ts` may be drawn, so the set holds only those the author gave a file.
 */
function wallPieceTarget(fileKey: string, project: ProjectDocument): AssetTarget | null {
    const wallSetIds = new Set(dungeonsOf(project).flatMap(dungeon => dungeon.wallSetId === undefined ? [] : [dungeon.wallSetId]))

    for (const wallSet of project.characters.filter(character => wallSetIds.has(character.id))) {
        const setKey = matchingKey(wallSet.name)
        const piece = fileKey.startsWith(`${setKey}-`) ? wallPieceKey(fileKey.slice(setKey.length + 1)) : null

        if (piece !== null && isWallPieceName(piece)) {
            return { type: 'expression', characterId: wallSet.id, expressionId: `${wallSet.id}-${matchingKey(piece)}`, newPiece: piece }
        }
    }
    return null
}

/** Adds the asset to the project and points the target at it. Returns a new project. */
export function assignAsset(project: ProjectDocument, target: AssetTarget, asset: Asset): ProjectDocument {
    const withAsset = { ...project, assets: [...project.assets, asset] }

    switch (target.type) {
        case 'background':
            return {
                ...withAsset,
                backgrounds: project.backgrounds.map(background =>
                    background.id === target.backgroundId ? { ...background, assetId: asset.id } : background),
            }
        case 'music':
            return {
                ...withAsset,
                music: project.music.map(track => track.id === target.musicId ? { ...track, assetId: asset.id } : track),
            }
        case 'illustration':
            return {
                ...withAsset,
                illustrations: project.illustrations.map(illustration =>
                    illustration.id === target.illustrationId ? { ...illustration, assetId: asset.id } : illustration),
            }
        case 'sound':
            return {
                ...withAsset,
                sounds: project.sounds.map(sound => sound.id === target.soundId ? { ...sound, assetId: asset.id } : sound),
            }
        case 'video':
            return {
                ...withAsset,
                videos: project.videos.map(video => video.id === target.videoId ? { ...video, assetId: asset.id } : video),
            }
        case 'frame':
            return { ...withAsset, frames: { ...project.frames, [target.frame]: asset.id } }
        case 'captions':
            return {
                ...withAsset,
                videos: project.videos.map(video => video.id === target.videoId ? { ...video, captionsAssetId: asset.id } : video),
            }
        case 'font':
            return {
                ...withAsset,
                fonts: project.fonts.map(font => font.id === target.fontId ? { ...font, assetId: asset.id } : font),
            }
        case 'expression':
            return {
                ...withAsset,
                characters: project.characters.map(character => character.id !== target.characterId ? character : {
                    ...character,
                    expressions: [
                        ...character.expressions.map(expression =>
                            expression.id === target.expressionId ? { ...expression, assetId: asset.id } : expression),
                        ...(target.newPiece === undefined ? [] : [{ id: target.expressionId, name: target.newPiece, assetId: asset.id }]),
                    ],
                }),
            }
    }
}

/** The font files a project takes, by extension, with the media type of each. */
const FONT_MEDIA_TYPES: Readonly<Record<string, string>> = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' }

/** The extensions of the font files a project takes, without their dot. */
export const FONT_EXTENSIONS: readonly string[] = Object.keys(FONT_MEDIA_TYPES)

/** The media type of a captions file (`.vtt`). Systems do not always name it. */
export function captionsMediaTypeOf(fileName: string): string | null {
    return /\.vtt$/i.test(fileName) ? 'text/vtt' : null
}

/**
 * The media type of a font file, found by its extension. Browsers and systems name font files in
 * many ways, or not at all.
 */
export function fontMediaTypeOf(fileName: string): string | null {
    return FONT_MEDIA_TYPES[fileName.split('.').pop()?.toLowerCase() ?? ''] ?? null
}

/**
 * Adds a font file to the font named like it, or to a new font named after the file. `widthScale`
 * says how much wider than the text box's font it draws text. Returns a new project and the font.
 */
export function addFontFile(
    project: ProjectDocument,
    fileName: string,
    asset: Asset,
    widthScale: number,
    createId: () => string,
): { project: ProjectDocument; fontId: string } {
    const target = matchAssetFile(fileName, asset.mediaType, project)
    const fontId = target?.type === 'font' ? target.fontId : createId()
    const withFont = target?.type === 'font'
        ? { ...project, fonts: project.fonts.map(font => font.id === fontId ? { ...font, widthScale } : font) }
        : { ...project, fonts: [...project.fonts, { id: fontId, name: withoutExtension(fileName), assetId: null, widthScale }] }

    return { project: assignAsset(withFont, { type: 'font', fontId }, asset), fontId }
}
