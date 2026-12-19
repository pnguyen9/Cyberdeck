/**
 * Where a full-body sprite's feet are: the lowest row of its picture that is drawn, as a share of its
 * height; and the box its drawing fills, which a frame laid on the character hugs. A sprite with empty
 * space under its feet grows or shrinks with depth around them, not around the bottom of its file.
 * That way, a character nearer or farther keeps standing on the same line. The feet are worked out
 * once per picture, from a small copy of it. Until then, or when the picture cannot be read, the feet
 * are the bottom edge.
 */

/** A pixel this opaque or more is drawn. Fainter ones, such as a soft shadow's edge, are not. */
const DRAWN_ALPHA = 32
/** A row is drawn when this share of its pixels is, and at least this many: a few stray pixels are not feet. */
const DRAWN_SHARE_OF_ROW = 0.01
const DRAWN_PIXELS_AT_LEAST = 3
/** The copy read is at most this tall: a fraction of a percent, enough on a stage 1080 pixels high. */
const READ_HEIGHT = 540

/**
 * The feet of a picture given as RGBA pixels, row after row: the bottom of its lowest drawn row, as a
 * share of the height. It is 1 when that row is the last, and 1 too for a picture with nothing
 * drawn.
 */
export function feetOfPixels(pixels: ArrayLike<number>, width: number, height: number): number {
    const drawnInRow = Math.max(DRAWN_PIXELS_AT_LEAST, Math.ceil(width * DRAWN_SHARE_OF_ROW))

    for (let row = height - 1; row >= 0; row--) {
        let drawn = 0

        for (let column = 0, alpha = (row * width) * 4 + 3; column < width; column++, alpha += 4) {
            if ((pixels[alpha] ?? 0) >= DRAWN_ALPHA && ++drawn >= drawnInRow) {
                return (row + 1) / height
            }
        }
    }
    return 1
}

/** The box a picture's drawing fills, each edge as a share of the picture's width or height from its left or top. */
export interface DrawnBox {
    top: number
    left: number
    right: number
    bottom: number
}

/** The whole picture: what stands in for a picture not read yet, unreadable, or with nothing drawn. */
export const WHOLE_PICTURE: DrawnBox = { top: 0, left: 0, right: 1, bottom: 1 }

/**
 * The box a picture's drawing fills, given as RGBA pixels, row after row: from its highest drawn row to its lowest (its
 * feet), and from its leftmost drawn column to its rightmost, a few stray pixels left out.
 */
export function drawnBoxOfPixels(pixels: ArrayLike<number>, width: number, height: number): DrawnBox {
    const isDrawn = (column: number, row: number) => (pixels[(row * width + column) * 4 + 3] ?? 0) >= DRAWN_ALPHA
    const leastIn = (length: number) => Math.max(DRAWN_PIXELS_AT_LEAST, Math.ceil(length * DRAWN_SHARE_OF_ROW))
    const countRow = (row: number) => Array.from({ length: width }, (_unused, column) => isDrawn(column, row)).filter(Boolean).length
    const countColumn = (column: number) => Array.from({ length: height }, (_unused, row) => isDrawn(column, row)).filter(Boolean).length
    const rows = Array.from({ length: height }, (_unused, row) => countRow(row) >= leastIn(width))
    const columns = Array.from({ length: width }, (_unused, column) => countColumn(column) >= leastIn(height))
    const top = rows.indexOf(true)
    const left = columns.indexOf(true)
    const across = left === -1 ? { left: 0, right: 1 } : { left: left / width, right: (columns.lastIndexOf(true) + 1) / width }

    return top === -1 ? WHOLE_PICTURE : { top: top / height, ...across, bottom: feetOfPixels(pixels, width, height) }
}

/** A picture's pixels, read from a copy at most `maxHeight` tall: RGBA, row after row. */
export interface ReadPixels {
    pixels: ArrayLike<number>
    width: number
    height: number
}

/** Reads a picture's pixels (`browserPixelReader`). Rejects when the picture cannot be read. */
export type PixelReader = (url: string, maxHeight: number) => Promise<ReadPixels>

/** The feet of the pictures of an application, each worked out once. */
export interface SpriteFeet {
    /** The feet of a picture already worked out. Undefined until then. */
    known: (url: string) => number | undefined
    /** The feet of a picture, worked out the first time only. The bottom edge when it cannot be read. */
    measure: (url: string) => Promise<number>
    /** The box a picture's drawing fills, already worked out with its feet. Undefined until then. */
    knownBox: (url: string) => DrawnBox | undefined
    /** The box a picture's drawing fills, worked out with its feet. The whole picture when it cannot be read. */
    measureBox: (url: string) => Promise<DrawnBox>
}

/** The feet of pictures read by `readPixels`, kept for as long as the application runs. */
export function createSpriteFeet(readPixels: PixelReader): SpriteFeet {
    const boxByUrl = new Map<string, DrawnBox>()
    const measuring = new Map<string, Promise<DrawnBox>>()

    function measureBox(url: string): Promise<DrawnBox> {
        const known = boxByUrl.get(url)

        if (known !== undefined) {
            return Promise.resolve(known)
        }
        let pending = measuring.get(url)

        if (pending === undefined) {
            pending = readPixels(url, READ_HEIGHT)
                .then(({ pixels, width, height }) => drawnBoxOfPixels(pixels, width, height))
                .catch(() => WHOLE_PICTURE)
                .then(box => {
                    boxByUrl.set(url, box)
                    measuring.delete(url)
                    return box
                })
            measuring.set(url, pending)
        }
        return pending
    }

    return {
        known: url => boxByUrl.get(url)?.bottom,
        measure: url => measureBox(url).then(box => box.bottom),
        knownBox: url => boxByUrl.get(url),
        measureBox,
    }
}
