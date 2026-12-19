import type { CharacterLayers, StageCatalog } from '@cyberdeck/core'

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

/**
 * The frame and the overlay on a character, `edgeWidth` the width its frame's edges are drawn at, in pixels. An
 * overlay without a file is left out; a frame without one is a plain outline, so that the author sees it is there.
 */
export function characterLayersShown(
    layers: CharacterLayers | undefined,
    catalog: Pick<StageCatalog, 'expressionUrl'>,
    edgeWidth: number,
): CharacterLayersShown {
    if (layers === undefined) {
        return NO_LAYERS
    }
    const frameUrl = layers.frame === undefined ? null : catalog.expressionUrl(layers.frame.characterId, layers.frame.expressionId)
    const overlayUrl = layers.overlay === undefined ? null : catalog.expressionUrl(layers.overlay.picture.characterId, layers.overlay.picture.expressionId)
    const width = `${String(edgeWidth)}px`

    return {
        frame: layers.frame === undefined ? null : {
            style: frameUrl === null
                ? { border: `${width} solid rgb(255 255 255 / 0.45)` }
                : { borderStyle: 'solid', borderWidth: width, borderImage: `url("${frameUrl}") ${FRAME_SLICE} / ${width} stretch` },
        },
        overlay: layers.overlay === undefined || overlayUrl === null ? null : { url: overlayUrl, behind: layers.overlay.behind },
    }
}
