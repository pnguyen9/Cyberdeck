/**
 * Animated pictures decoded frame by frame, for the stage to play them itself. Each file is decoded
 * once, the first time it is shown or readied ahead of it, and its frames kept while it is shown and
 * for a while after, for an expression shown again soon.
 */

import type { ScheduledTask, Scheduler } from '../playback/timers'

export interface DecodedAnimation {
    frames: readonly { bitmap: ImageBitmap; durationMs: number }[]
    /** Times played again after the first. `Infinity` for one that loops for ever. */
    repetitions: number
    width: number
    height: number
}

/** A still picture held decoded, which the browser keeps ready while it is held. */
export interface HeldStill {
    decode(): Promise<void>
}

/** How pictures are decoded: `browserPictureDecoder` in the applications. */
export interface PictureDecoder {
    /** The picture's frames if it moves. Null for a still picture, or one that cannot be decoded. */
    frames(url: string): Promise<DecodedAnimation | null>
    still(url: string): HeldStill
}

/** Frames no picture shows any more are let go of after this long. */
const KEPT_UNSHOWN_MS = 60_000

/**
 * A picture being decoded or decoded. `decoded` is set once that is over, so that a picture shown
 * then needs no wait at all.
 */
interface DecodingEntry {
    decoding: Promise<DecodedAnimation | null>
    decoded?: DecodedAnimation | null
    shownBy: number
    releaseTimer?: ScheduledTask
}

/** The pictures of an application, decoded once for every screen that shows them. */
export interface AnimatedPictures {
    /**
     * The picture's frames if it moves. Null for a still picture, or in a browser that cannot decode
     * them. Each call is matched by `releaseAnimation` once the picture is not shown any more.
     */
    decodedAnimation(url: string): Promise<DecodedAnimation | null>
    /** A picture no longer shown: its frames are let go of a while after nothing shows them. */
    releaseAnimation(url: string): void
    /**
     * A picture readied already, to show at once: its frames, or null for a still one decoded.
     * Undefined while it is not ready. A picture shown this way is matched by `releaseAnimation`, as
     * one asked for is.
     */
    readyPicture(url: string): DecodedAnimation | null | undefined
    /**
     * A picture readied before it is needed: its frames if it moves, else the picture decoded, so that
     * it is drawn at once when shown, instead of after a moment empty.
     */
    preparePicture(url: string): Promise<void>
    /**
     * The picture's frames once decoded, or null for a still picture once it is decoded too. Each call
     * is matched by `releaseAnimation`, as `decodedAnimation` is.
     */
    readiedPicture(url: string): Promise<DecodedAnimation | null>
}

export function createAnimatedPictures(scheduler: Scheduler, decoder: PictureDecoder): AnimatedPictures {
    const decodedByUrl = new Map<string, DecodingEntry>()
    /** Still pictures decoded ahead of their showing, held as long as frames are, so that the browser keeps them ready. */
    const stillsReady = new Map<string, { still: HeldStill; isDecoded: boolean; releaseTimer: ScheduledTask }>()

    function decodedAnimation(url: string): Promise<DecodedAnimation | null> {
        const known = decodedByUrl.get(url)

        if (known !== undefined) {
            known.releaseTimer?.cancel()
            known.shownBy++
            return known.decoding
        }
        const decoding = decoder.frames(url).catch(() => null)
        const entry: DecodingEntry = { decoding, shownBy: 1 }

        decodedByUrl.set(url, entry)
        void decoding.then(decoded => {
            entry.decoded = decoded
        })
        return decoding
    }

    function releaseAnimation(url: string) {
        const known = decodedByUrl.get(url)

        if (known === undefined || --known.shownBy > 0) {
            return
        }
        known.releaseTimer = scheduler.start(() => {
            decodedByUrl.delete(url)
            void known.decoding.then(decoded => decoded?.frames.forEach(frame => frame.bitmap.close()))
        }, KEPT_UNSHOWN_MS)
    }

    /**
     * A still picture decoded, so that an image showing it draws it at once. A broken file is let
     * through, and shows broken.
     */
    async function decodedStill(url: string): Promise<void> {
        const known = stillsReady.get(url)

        known?.releaseTimer.cancel()
        const still = known?.still ?? decoder.still(url)
        const isDecoded = known?.isDecoded ?? false

        stillsReady.set(url, { still, isDecoded, releaseTimer: scheduler.start(() => stillsReady.delete(url), KEPT_UNSHOWN_MS) })
        await still.decode().catch(() => undefined)
        const ready = stillsReady.get(url)

        if (ready !== undefined) {
            ready.isDecoded = true
        }
    }

    function readyPicture(url: string): DecodedAnimation | null | undefined {
        const known = decodedByUrl.get(url)

        if (known === undefined || known.decoded === undefined || (known.decoded === null && stillsReady.get(url)?.isDecoded !== true)) {
            return undefined
        }
        known.releaseTimer?.cancel()
        known.shownBy++
        return known.decoded
    }

    async function readiedPicture(url: string): Promise<DecodedAnimation | null> {
        const decoded = await decodedAnimation(url)

        if (decoded === null) {
            await decodedStill(url)
        }
        return decoded
    }

    async function preparePicture(url: string): Promise<void> {
        await readiedPicture(url)
        releaseAnimation(url)
    }

    return { decodedAnimation, releaseAnimation, readyPicture, preparePicture, readiedPicture }
}
