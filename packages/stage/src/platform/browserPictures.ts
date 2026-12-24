import { required } from '@cyberdeck/core'
import type { DecodedAnimation, PictureDecoder } from '../player/animatedPictures'
import type { PictureCanvasPort } from '../player/pictureSurroundings'
import type { PixelReader } from '../player/spriteFeet'

/** A frame said to last no time at all, as many GIFs are, lasts what browsers give it. */
const SHORTEST_FRAME_MS = 20
const UNSAID_FRAME_MS = 100

/**
 * The kind of picture its bytes say it is, whatever the file is called, when it may move: a GIF, a
 * WebP marked animated, a PNG with an animation chunk before its image data. A still PNG or WebP is
 * told apart from its first chunks, without decoding it.
 */
function movingPictureType(bytes: Uint8Array): string | null {
    const text = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))

    if (text(0, 4) === 'GIF8') {
        return 'image/gif'
    }

    if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') {
        const ANIMATION_FLAG = 0x02

        return text(12, 16) === 'VP8X' && ((bytes[20] ?? 0) & ANIMATION_FLAG) !== 0 ? 'image/webp' : null
    }

    if (bytes[0] === 0x89 && text(1, 4) === 'PNG') {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

        // Chunks follow the 8-byte signature: length, type, data, checksum.
        for (let offset = 8; offset + 8 <= bytes.length; offset += 12 + view.getUint32(offset)) {
            const type = text(offset + 4, offset + 8)

            if (type === 'acTL') {
                return 'image/png'
            }

            if (type === 'IDAT') {
                return null
            }
        }
        return null
    }
    return null
}

/** An SVG that moves: its own animation elements, or a stylesheet's. */
const MOVING_SVG = /<(?:animate|animateMotion|animateTransform|set)[\s>]|@keyframes/

/** Whether a picture moves by itself where a page shows it: an animated GIF, WebP or PNG, or an SVG with an animation in it. */
function movesByItself(bytes: Uint8Array): boolean {
    const start = new TextDecoder().decode(bytes.subarray(0, 1024))

    return movingPictureType(bytes) !== null || (start.includes('<svg') && MOVING_SVG.test(new TextDecoder().decode(bytes)))
}

async function decodeFrames(url: string): Promise<DecodedAnimation | null> {
    if (typeof ImageDecoder === 'undefined') {
        return null
    }
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
    const type = movingPictureType(bytes)

    if (type === null || !(await ImageDecoder.isTypeSupported(type))) {
        return null
    }
    const decoder = new ImageDecoder({ data: bytes, type })

    try {
        await decoder.tracks.ready
        const track = decoder.tracks.selectedTrack

        if (track === null || !track.animated || track.frameCount < 2) {
            return null
        }
        await decoder.completed
        const frames: { bitmap: ImageBitmap; durationMs: number }[] = []

        for (let frameIndex = 0; frameIndex < track.frameCount; frameIndex++) {
            const { image } = await decoder.decode({ frameIndex })
            const durationMs = image.duration === null ? UNSAID_FRAME_MS : image.duration / 1000

            frames.push({ bitmap: await createImageBitmap(image), durationMs: durationMs < SHORTEST_FRAME_MS ? UNSAID_FRAME_MS : durationMs })
            image.close()
        }
        const first = required(frames[0], 'first frame').bitmap

        return { frames, repetitions: track.repetitionCount, width: first.width, height: first.height }
    } finally {
        decoder.close()
    }
}

/** An image of the page, loading from the address as soon as made. */
function browserImage(url: string): HTMLImageElement {
    const image = new Image()

    image.src = url
    return image
}

/** An image of the page, ready to draw once decoded. Rejects when it cannot be. */
export async function loadBrowserImage(url: string): Promise<HTMLImageElement> {
    const image = browserImage(url)

    await image.decode()
    return image
}

/** A picture loaded to be drawn on canvases, until `releaseImage` lets go of it. */
export interface CanvasPicture {
    /** Null for a file that cannot be shown. */
    image: HTMLImageElement | null
    /** It moves by itself where a page shows it. */
    moves: boolean
}

/**
 * A picture loaded from an address of its own, revoked at once: Firefox keeps what it drew of an SVG, several megabytes
 * for one as large as the view, for as long as any image of its address may be shown again.
 */
export async function loadCanvasPicture(url: string): Promise<CanvasPicture> {
    const file = await fetch(url).then(response => response.blob()).catch(() => null)

    if (file === null) {
        return { image: await loadBrowserImage(url).catch(() => null), moves: false }
    }
    const ownUrl = URL.createObjectURL(file)

    try {
        const [image, bytes] = await Promise.all([loadBrowserImage(ownUrl).catch(() => null), file.arrayBuffer()])

        return { image, moves: movesByItself(new Uint8Array(bytes)) }
    } finally {
        URL.revokeObjectURL(ownUrl)
    }
}

/** Gives back the memory of an image no longer drawn. Dropping it is not enough: Firefox keeps its drawings until it is emptied. */
export function releaseImage(image: HTMLImageElement) {
    image.src = ''
}

/** Pictures decoded by the browser: frames by its `ImageDecoder`, stills by an image kept while held. */
export const browserPictureDecoder: PictureDecoder = {
    frames: decodeFrames,
    still(url) {
        const image = browserImage(url)

        return { decode: () => image.decode() }
    },
}

/**
 * The pixels of a picture, from a copy drawn on a canvas at most `maxHeight` tall. A picture from
 * another origin taints the canvas, and reading it throws.
 */
export const browserPixelReader: PixelReader = async (url, maxHeight) => {
    const image = await loadBrowserImage(url)
    const scale = Math.min(1, maxHeight / image.naturalHeight)
    const width = Math.max(1, Math.round(image.naturalWidth * scale))
    const height = Math.max(1, Math.round(image.naturalHeight * scale))
    const canvas = document.createElement('canvas')

    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })

    if (context === null) {
        throw new Error('No canvas to read the picture on')
    }
    context.drawImage(image, 0, 0, width, height)
    return { pixels: context.getImageData(0, 0, width, height).data, width, height }
}

/** Frames drawn on the canvas's own 2D context. */
export const browserPictureCanvas: PictureCanvasPort = {
    drawFrame: (canvas, animation, frameIndex) => {
        const context = canvas?.getContext('2d')

        if (context == null) {
            return
        }
        context.clearRect(0, 0, animation.width, animation.height)
        context.drawImage(required(animation.frames[frameIndex], 'frame').bitmap, 0, 0)
    },
}
