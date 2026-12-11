/**
 * Where a full-body sprite's feet are: the lowest row of its picture that is drawn, as a share of its
 * height. A sprite with empty space under its feet grows or shrinks with depth around them, not
 * around the bottom of its file. That way, a character nearer or farther keeps standing on the same
 * line. The feet are worked out once per picture, from a small copy of it. Until then, or when the
 * picture cannot be read, the feet are the bottom edge.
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

/** The point a sprite grows and shrinks around, in its own box: its middle, at its feet. */
export function feetOrigin(feet: number): string {
    return `50% ${String(Number((feet * 100).toFixed(2)))}%`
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
}

/** The feet of pictures read by `readPixels`, kept for as long as the application runs. */
export function createSpriteFeet(readPixels: PixelReader): SpriteFeet {
    const feetByUrl = new Map<string, number>()
    const measuring = new Map<string, Promise<number>>()

    return {
        known: url => feetByUrl.get(url),
        measure(url) {
            const known = feetByUrl.get(url)

            if (known !== undefined) {
                return Promise.resolve(known)
            }
            let pending = measuring.get(url)

            if (pending === undefined) {
                pending = readPixels(url, READ_HEIGHT)
                    .then(({ pixels, width, height }) => feetOfPixels(pixels, width, height))
                    .catch(() => 1)
                    .then(feet => {
                        feetByUrl.set(url, feet)
                        measuring.delete(url)
                        return feet
                    })
                measuring.set(url, pending)
            }
            return pending
        },
    }
}
