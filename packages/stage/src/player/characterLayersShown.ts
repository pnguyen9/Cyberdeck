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
    /** From the one laid first to the last, drawn over the others. */
    overlays: readonly OverlayShown[]
}

export const NO_LAYERS: CharacterLayersShown = { frame: null, overlays: [] }

/** A frame picture's corners: the share of its width and height kept whole, as the text box's frame keeps them. */
const FRAME_SLICE = '30%'

/**
 * How far a point `share` of the way across a picture's box moves away from the edge the share is measured from, in
 * pixels, when the picture is drawn `inset` pixels inside the box on every side.
 */
export function insetShift(share: number, inset: number): number {
    return Math.round(inset * (1 - 2 * share))
}

/**
 * A box around the one a picture's drawing fills, `outside` past its edges, kept inside the picture's own box: a
 * drawing that reaches an edge of its picture (a shadow at its feet, on the stage's bottom edge) keeps the box's
 * edge in sight there. The picture is drawn `inset` pixels inside its box on every side, so a drawing that fills its
 * file still leaves room for a frame and a highlight around it.
 */
function aroundDrawing(drawn: DrawnBox, outside: string, inset: number): Record<string, string> {
    const insetTerm = (share: number) => inset === 0 ? '' : ` + ${String(insetShift(share, inset))}px`
    const edge = (share: number) => `max(0px, calc(${String(Math.round(share * 1000) / 10)}%${insetTerm(share)} - ${outside}))`

    return { top: edge(drawn.top), left: edge(drawn.left), right: edge(1 - drawn.right), bottom: edge(1 - drawn.bottom) }
}

/** Where a frame stands around the box a picture's drawing fills, its edges just outside the drawing. */
function hugging(drawn: DrawnBox, width: string, inset: number): Record<string, string> {
    return drawn === WHOLE_PICTURE && inset === 0 ? {} : aroundDrawing(drawn, width, inset)
}

/** Between the drawing, or the frame around it, and the rectangle around the foe a choice on cards highlights. */
const TARGET_MARK_GAP = 12

/**
 * How far inside its box a foe's picture with a frame laid on it is drawn, in pixels: room for the frame's edges and the
 * highlight around them, so that the drawing fits inside the frame whatever its file's shape.
 */
export function insetInFrame(frameWidth: number): number {
    return frameWidth + TARGET_MARK_GAP
}

/**
 * Where the rectangle around a targeted character stands: around the box its picture's drawing fills, outside the
 * frame laid on it (`frameWidth` its edges' width, 0 without), never past the picture's own box, the picture drawn `inset`
 * pixels inside it.
 */
export function targetMarkStyle(drawn: DrawnBox, frameWidth: number, inset: number): Record<string, string> {
    return aroundDrawing(drawn, `${String(frameWidth + TARGET_MARK_GAP)}px`, inset)
}

/**
 * The frame and the overlays on a character, `edgeWidth` the width its frame's edges are drawn at, in pixels. An
 * overlay without a file is left out; a frame without one is a plain outline, so that the author sees it is there.
 * Given the box the character's picture fills (`drawn`), the frame hugs it, not the whole picture's, the picture drawn
 * `inset` pixels inside its box.
 */
export function characterLayersShown(
    layers: CharacterLayers | undefined,
    catalog: Pick<StageCatalog, 'expressionUrl'>,
    edgeWidth: number,
    drawn: DrawnBox = WHOLE_PICTURE,
    inset = 0,
): CharacterLayersShown {
    if (layers === undefined) {
        return NO_LAYERS
    }
    const frameUrl = layers.frame === undefined ? null : catalog.expressionUrl(layers.frame.characterId, layers.frame.expressionId)
    const width = `${String(edgeWidth)}px`

    return {
        frame: layers.frame === undefined ? null : {
            style: {
                ...frameUrl === null
                    ? { border: `${width} solid rgb(255 255 255 / 0.45)` }
                    : { borderStyle: 'solid', borderWidth: width, borderImage: `url("${frameUrl}") ${FRAME_SLICE} / ${width} stretch` },
                ...hugging(drawn, width, inset),
            },
        },
        overlays: (layers.overlays ?? []).flatMap(({ picture, behind }) => {
            const url = catalog.expressionUrl(picture.characterId, picture.expressionId)

            return url === null ? [] : [{ url, behind }]
        }),
    }
}
