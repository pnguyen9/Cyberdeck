import type { StageCatalog, StageState } from '@cyberdeck/core'
import { loadedOnce } from '../app/loadedOnce'
import type { StagePictures } from '../player/pictureSurroundings'
import type { SpriteFeet } from '../player/spriteFeet'
import { stagePictureLayout, stagePictureUrls, type StageDrawStep } from '../player/stagePictureLayout'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../shared/textboxLayout'
import { loadBrowserImage } from './browserPictures'

/** A sixth of the stage, the shape of the game's cover: enough to recognise a moment in a list of saves. */
const PICTURE_WIDTH = 320
const PICTURE_HEIGHT = 180

/** An image of the game, or null when it cannot be drawn. */
type ImageAt = (url: string) => Promise<HTMLImageElement | null>

function drawImage(context: CanvasRenderingContext2D, step: Extract<StageDrawStep, { kind: 'image' }>, image: HTMLImageElement | undefined) {
    if (image === undefined) {
        return
    }

    if (step.mirroredAround !== null) {
        context.translate(step.mirroredAround * 2, 0)
        context.scale(-1, 1)
    }
    context.drawImage(image, step.x, step.y, step.width, step.height)
}

function drawStep(context: CanvasRenderingContext2D, step: StageDrawStep, images: ReadonlyMap<string, HTMLImageElement>) {
    context.save()
    context.filter = step.filter

    if (step.kind === 'fill') {
        context.fillStyle = step.colour
        context.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT)
    } else {
        drawImage(context, step, images.get(step.url))
    }
    context.restore()
}

/** The stage as it stands, as a small JPEG picture for a save. Null where the browser cannot draw. */
async function stagePicture(
    imageAt: ImageAt,
    stage: StageState,
    catalog: StageCatalog,
    knownFeet: SpriteFeet['known'],
    foesInView: boolean,
): Promise<string | null> {
    const canvas = document.createElement('canvas')

    canvas.width = PICTURE_WIDTH
    canvas.height = PICTURE_HEIGHT
    // In the computer's memory: a graphics card draws a detailed SVG shape by shape, which freezes a phone or loses its display.
    const context = canvas.getContext('2d', { willReadFrequently: true })

    if (context === null) {
        return null
    }
    const urls = stagePictureUrls(stage, catalog, foesInView)
    const loaded = await Promise.all(urls.map(imageAt))
    const images = new Map(urls.flatMap((url, urlIndex) => {
        const image = loaded[urlIndex] ?? null

        return image === null ? [] : [[url, image] as const]
    }))
    const sizeOf = (url: string) => {
        const image = images.get(url)

        return image === undefined ? null : { width: image.naturalWidth, height: image.naturalHeight }
    }

    context.scale(PICTURE_WIDTH / STAGE_WIDTH, PICTURE_HEIGHT / STAGE_HEIGHT)

    for (const step of stagePictureLayout(stage, catalog, sizeOf, knownFeet, foesInView)) {
        drawStep(context, step, images)
    }

    try {
        return canvas.toDataURL('image/jpeg', 0.8)
    } catch {
        // A picture from another origin taints the canvas: the save goes without one.
        return null
    }
}

/**
 * Pictures of the stage drawn on a canvas of the browser, each image of the game loaded once for
 * every picture. Each game comes with its own catalog: another game's images are let go.
 */
export function createBrowserStagePictures(): StagePictures {
    let game: { catalog: StageCatalog; imageAt: ImageAt } | null = null

    return (stage, catalog, knownFeet, foesInView) => {
        if (game?.catalog !== catalog) {
            game = { catalog, imageAt: loadedOnce(loadBrowserImage) }
        }
        return stagePicture(game.imageAt, stage, catalog, knownFeet, foesInView)
    }
}
