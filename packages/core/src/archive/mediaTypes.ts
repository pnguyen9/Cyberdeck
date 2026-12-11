/** The files a game may carry, and the extension each is stored under. */
const EXTENSIONS_BY_MEDIA_TYPE: Readonly<Record<string, string>> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'audio/ogg': 'ogg',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/flac': 'flac',
    'audio/mp4': 'm4a',
    'audio/webm': 'weba',
    'video/webm': 'webm',
    'video/mp4': 'mp4',
    'text/vtt': 'vtt',
    'font/woff2': 'woff2',
    'font/woff': 'woff',
    'font/ttf': 'ttf',
    'font/otf': 'otf',
}

export const MEDIA_TYPES_BY_EXTENSION: Readonly<Record<string, string>> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    ogg: 'audio/ogg',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    weba: 'audio/webm',
    webm: 'video/webm',
    mp4: 'video/mp4',
    vtt: 'text/vtt',
    woff2: 'font/woff2',
    woff: 'font/woff',
    ttf: 'font/ttf',
    otf: 'font/otf',
}

/** The cover, or a file of one of the asset folders, with an extension Datajack plays. */
export const ASSET_FILE_PATH = new RegExp(
    `^assets/(cover|(backgrounds|illustrations|music|sounds|videos|fonts|frames|characters/[^/]+)/[^/]+)\\.(${Object.keys(MEDIA_TYPES_BY_EXTENSION).join('|')})$`,
)

/**
 * The media type of a file given by the author, by its extension when Datajack knows it: browsers and
 * systems name some kinds many ways (`.ogg` as `audio/ogg`, `application/ogg`, `audio/x-vorbis+ogg`, or
 * nothing at all). The type reported stands for extensions the table lacks.
 */
export function mediaTypeOfFile(fileName: string, reported: string): string {
    const extension = fileName.split('.').pop()?.toLowerCase() ?? ''

    return (Object.hasOwn(MEDIA_TYPES_BY_EXTENSION, extension) ? MEDIA_TYPES_BY_EXTENSION[extension] : undefined) ?? reported
}

export function isSupportedAssetMediaType(mediaType: string): boolean {
    return Object.hasOwn(EXTENSIONS_BY_MEDIA_TYPE, mediaType)
}

/** The extension a file of this media type is stored under, undefined for a kind Datajack does not play. */
export function extensionOfMediaType(mediaType: string): string | undefined {
    return EXTENSIONS_BY_MEDIA_TYPE[mediaType]
}
