/** A picture's size, in pixels of its own. */
export interface PictureSize {
    width: number
    height: number
}

/**
 * How many pixels a picture may hold before the author is told that it is heavy: those of a 4K screen, four times the
 * stage's. A device showing a picture holds four bytes a pixel in memory, however small its file is.
 */
const MOST_PIXELS = 3840 * 2160

/** Whether a picture is large enough to slow a game down, or to be too much for a phone. */
export function isHeavyPicture({ width, height }: PictureSize): boolean {
    return width * height > MOST_PIXELS
}

/** Whether a picture of this media type is made of pixels: an SVG is drawn at the size it is shown, whatever its own. */
export function isMadeOfPixels(mediaType: string): boolean {
    return mediaType.startsWith('image/') && mediaType !== 'image/svg+xml'
}
