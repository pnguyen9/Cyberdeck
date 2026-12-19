import type { CharacterLayers, StageCatalog } from '@cyberdeck/core'
import { WHOLE_PICTURE, type DrawnBox } from './spriteFeet'

/** A frame around a character as drawn: its picture stretched by its edges, or a plain outline while it has no file. */
export interface FrameShown {
    style: Record<string, string>
}

/** An overlay on a character as drawn: its file, in front of the character or behind it. */
export interface OverlayShown {
    url: string
    behind: boolean
}

/** The pictures laid on a character, as the stage or a party card draws them. */
export interface CharacterLayersShown {
    frame: FrameShown | null
    overlay: OverlayShown | null
}

export const NO_LAYERS: CharacterLayersShown = { frame: null, overlay: null }

/** A frame picture's corners: the share of its width and height kept whole, as the text box's frame keeps them. */
const FRAME_SLICE = '30%'

/** Where a frame stands around the box a picture's drawing fills, its edges just outside the drawing. */
function hugging(drawn: DrawnBox, width: string): Record<string, string> {
    const outside = (share: number) => `calc(${String(Math.round(share * 1000) / 10)}% - ${width})`

    return drawn === WHOLE_PICTURE
        ? {}
        : { top: outside(drawn.top), left: outside(drawn.left), right: outside(1 - drawn.right), bottom: outside(1 - drawn.bottom) }
}

/**
 * The frame and the overlay on a character, `edgeWidth` the width its frame's edges are drawn at, in pixels. An
 * overlay without a file is left out; a frame without one is a plain outline, so that the author sees it is there.
 * Given the box the character's picture fills (`drawn`), the frame hugs it, not the whole picture's.
 */
export function characterLayersShown(
    layers: CharacterLayers | undefined,
    catalog: Pick<StageCatalog, 'expressionUrl'>,
    edgeWidth: number,
    drawn: DrawnBox = WHOLE_PICTURE,
): CharacterLayersShown {
    if (layers === undefined) {
        return NO_LAYERS
    }
    const frameUrl = layers.frame === undefined ? null : catalog.expressionUrl(layers.frame.characterId, layers.frame.expressionId)
    const overlayUrl = layers.overlay === undefined ? null : catalog.expressionUrl(layers.overlay.picture.characterId, layers.overlay.picture.expressionId)
    const width = `${String(edgeWidth)}px`

    return {
        frame: layers.frame === undefined ? null : {
            style: {
                ...frameUrl === null
                    ? { border: `${width} solid rgb(255 255 255 / 0.45)` }
                    : { borderStyle: 'solid', borderWidth: width, borderImage: `url("${frameUrl}") ${FRAME_SLICE} / ${width} stretch` },
                ...hugging(drawn, width),
            },
        },
        overlay: layers.overlay === undefined || overlayUrl === null ? null : { url: overlayUrl, behind: layers.overlay.behind },
    }
}
