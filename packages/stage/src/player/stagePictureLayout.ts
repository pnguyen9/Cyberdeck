/**
 * The picture of the stage kept with a save, as steps to draw on a canvas the stage's size: its
 * background, its characters where they stand (around their feet, where they are known), an
 * illustration over them, a screen faded out. Names without a file, or whose image could not be
 * loaded, are left out.
 */

import { effectiveFacing, type StageCatalog, type StageState } from '@cyberdeck/core'
import { STAGE_HEIGHT, STAGE_WIDTH } from '../textboxLayout'
import type { SpriteFeet } from './spriteFeet'
import { coverColour, DEPTHS, EMPTY_STAGE_COLOUR, SPRITE_MAXIMUM } from './stageDrawing'

/** An image's own size, in pixels. */
export interface ImageSize {
    width: number
    height: number
}

export type StageDrawStep =
    | { kind: 'fill'; colour: string }
    | {
        kind: 'image'
        url: string
        x: number
        y: number
        width: number
        height: number
        /** Where the image is mirrored around, a vertical line at this x, or null when drawn as it is. */
        mirroredAround: number | null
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
function coveringStep(url: string, size: ImageSize): StageDrawStep {
    const scale = Math.max(STAGE_WIDTH / size.width, STAGE_HEIGHT / size.height)
    const width = size.width * scale
    const height = size.height * scale

    return { kind: 'image', url, x: (STAGE_WIDTH - width) / 2, y: (STAGE_HEIGHT - height) / 2, width, height, mirroredAround: null }
}

/** A sprite at its depth, nearer or farther around its feet: they stand where they would at the middle depth. */
function spriteStep(
    onStage: StageState['characters'][number],
    catalog: StageCatalog,
    url: string,
    size: ImageSize,
    knownFeet: SpriteFeet['known'],
): StageDrawStep {
    const fit = Math.min(1, SPRITE_MAXIMUM.width / size.width, SPRITE_MAXIMUM.height / size.height)
    const width = size.width * fit * DEPTHS[onStage.depth].scale
    const height = size.height * fit * DEPTHS[onStage.depth].scale
    const feet = knownFeet(url) ?? 1
    const feetLine = STAGE_HEIGHT - size.height * fit * (1 - feet)
    const centre = onStage.x / 100 * STAGE_WIDTH
    const facing = effectiveFacing(onStage)
    const drawnFacing = catalog.drawnFacing(onStage.characterId)
    const isMirrored = drawnFacing !== null && facing !== null && facing !== drawnFacing

    return { kind: 'image', url, x: centre - width / 2, y: feetLine - height * feet, width, height, mirroredAround: isMirrored ? centre : null }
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
    const steps: StageDrawStep[] = [{ kind: 'fill', colour: EMPTY_STAGE_COLOUR }]
    const covering = (url: string | null) => {
        const size = url === null ? null : sizeOf(url)

        if (url !== null && size !== null) {
            steps.push(coveringStep(url, size))
        }
    }

    covering(stage.backgroundId === null ? null : catalog.backgroundUrl(stage.backgroundId))

    for (const onStage of [...stage.characters].sort((first, second) => DEPTHS[first.depth].order - DEPTHS[second.depth].order)) {
        const url = catalog.expressionUrl(onStage.characterId, onStage.expressionId)
        const size = url === null ? null : sizeOf(url)

        if (url !== null && size !== null) {
            steps.push(spriteStep(onStage, catalog, url, size, knownFeet))
        }
    }
    covering(stage.illustrationId === null ? null : catalog.illustrationUrl(stage.illustrationId))

    if (stage.cover !== null) {
        steps.push({ kind: 'fill', colour: coverColour(stage.cover) })
    }
    return steps
}
