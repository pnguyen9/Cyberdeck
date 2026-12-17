/**
 * The picture of the stage kept with a save, as steps to draw on a canvas the stage's size, as the
 * stage draws them (`StageView`, `useStageView`): its background, its characters where they stand,
 * full body or upper body, dimmed when far, the tint over both, an illustration over them, a screen
 * faded out. Names without a file, or whose image could not be loaded, are left out.
 */

import { effectiveFacing, type StageCatalog, type StageState } from '@cyberdeck/core'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../textboxLayout'
import type { SpriteFeet } from './spriteFeet'
import { coverColour, DEPTHS, EMPTY_STAGE_COLOUR, growthHeight, SPRITE_MAXIMUM, tintFilter, UPPER_BODY } from './stageDrawing'

/** An image's own size, in pixels. */
export interface ImageSize {
    width: number
    height: number
}

/** One thing drawn: a colour over the whole stage, or an image. Its `filter` is a CSS filter, `none` for none. */
export type StageDrawStep =
    | { kind: 'fill'; colour: string; filter: string }
    | {
        kind: 'image'
        url: string
        x: number
        y: number
        width: number
        height: number
        /** Where the image is mirrored around, a vertical line at this x, or null when drawn as it is. */
        mirroredAround: number | null
        filter: string
    }

/** The images the picture may draw, to load before laying it out. */
export function stagePictureUrls(stage: StageState, catalog: StageCatalog): string[] {
    const urls = [
        stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId),
        ...stage.characters.map(onStage => catalog.expressionUrl(onStage.characterId, onStage.expressionId)),
        stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId),
    ]

    return urls.filter(url => url !== null)
}

/** Over the whole stage, cut to its shape, as `background-size: cover` does. */
function coveringStep(url: string, size: ImageSize, filter: string): StageDrawStep {
    const scale = Math.max(STAGE_WIDTH / size.width, STAGE_HEIGHT / size.height)
    const width = size.width * scale
    const height = size.height * scale

    return { kind: 'image', url, x: (STAGE_WIDTH - width) / 2, y: (STAGE_HEIGHT - height) / 2, width, height, mirroredAround: null, filter }
}

/** A character's box on the stage at the middle depth, before it grows or shrinks: its size and its top. */
interface SpriteBox {
    width: number
    height: number
    top: number
}

/** Full body: at its file's size, shrunk to fit, standing on the bottom edge. */
function fullBodyBox(size: ImageSize): SpriteBox {
    const fit = Math.min(1, SPRITE_MAXIMUM.width / size.width, SPRITE_MAXIMUM.height / size.height)
    const height = size.height * fit

    return { width: size.width * fit, height, top: STAGE_HEIGHT - height }
}

/** Upper body: at its set height, its width following, past the bottom edge. */
function upperBodyBox(size: ImageSize): SpriteBox {
    const height = UPPER_BODY.height

    return { width: size.width * height / size.height, height, top: STAGE_HEIGHT + UPPER_BODY.below - height }
}

/** Filters drawn one after the other, the first nearest the picture: `none` when there are none. */
function filtersOf(...filters: string[]): string {
    const drawn = filters.filter(filter => filter !== 'none')

    return drawn.length === 0 ? 'none' : drawn.join(' ')
}

/**
 * A sprite at its depth, dimmed when far and tinted with the stage. The stage moves the character's
 * box back by half its width (its `transform`) and then grows or shrinks it (its `scale`) around a
 * point of the box as first placed, its middle at its growth height: a character nearer or farther
 * than the middle depth stands a little off its place, as on the stage. The tint covers all the
 * characters at once there and each one here, the same wherever they do not overlap.
 */
function spriteStep(
    onStage: StageState['characters'][number],
    catalog: StageCatalog,
    url: string,
    size: ImageSize,
    knownFeet: SpriteFeet['known'],
    tint: string,
): StageDrawStep {
    const isUpperBody = catalog.framing(onStage.characterId) === 'upperBody'
    const box = isUpperBody ? upperBodyBox(size) : fullBodyBox(size)
    const growth = growthHeight(isUpperBody, onStage.depth, knownFeet(url) ?? 1)
    const { scale, filter } = DEPTHS[onStage.depth]
    const left = onStage.x / 100 * STAGE_WIDTH
    const width = box.width * scale
    const drawnLeft = left + box.width / 2 - width
    const facing = effectiveFacing(onStage)
    const drawnFacing = catalog.drawnFacing(onStage.characterId)
    const isMirrored = drawnFacing !== null && facing !== null && facing !== drawnFacing

    return {
        kind: 'image',
        url,
        x: drawnLeft,
        y: box.top + box.height * growth * (1 - scale),
        width,
        height: box.height * scale,
        mirroredAround: isMirrored ? drawnLeft + width / 2 : null,
        filter: filtersOf(filter, tint),
    }
}

/**
 * The steps drawing the stage, in stage pixels and in order, the farthest characters first.
 * `sizeOf` gives the size of each loaded image, and null for one that could not be loaded.
 */
export function stagePictureLayout(
    stage: StageState,
    catalog: StageCatalog,
    sizeOf: (url: string) => ImageSize | null,
    knownFeet: SpriteFeet['known'],
): StageDrawStep[] {
    const tint = tintFilter(stage.tint)
    const steps: StageDrawStep[] = [{ kind: 'fill', colour: EMPTY_STAGE_COLOUR, filter: tint }]
    const covering = (url: string | null, filter: string) => {
        const size = url === null ? null : sizeOf(url)

        if (url !== null && size !== null) {
            steps.push(coveringStep(url, size, filter))
        }
    }

    covering(stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId), tint)

    for (const onStage of [...stage.characters].sort((first, second) => DEPTHS[first.depth].order - DEPTHS[second.depth].order)) {
        const url = catalog.expressionUrl(onStage.characterId, onStage.expressionId)
        const size = url === null ? null : sizeOf(url)

        if (url !== null && size !== null) {
            steps.push(spriteStep(onStage, catalog, url, size, knownFeet, tint))
        }
    }
    covering(stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId), 'none')

    if (stage.cover !== null) {
        steps.push({ kind: 'fill', colour: coverColour(stage.cover), filter: 'none' })
    }
    return steps
}
