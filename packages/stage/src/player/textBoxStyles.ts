/** The inline styles of the text box and its name plate, from the game's looks and the player's settings. */

/** Keeps the plate over the box, whatever the length of the name. */
const PLATE_MARGIN = 160

/** The width of the edges a frame's picture is drawn with: the box's and the plate's. */
const BOX_FRAME_WIDTH = 48
const PLATE_FRAME_WIDTH = 20

/** A picture stretched by its edges, its corners whole: a frame of any size from one image. */
function frameStyle(url: string | null | undefined, width: number): Record<string, string> {
    return url == null ? {} : {
        borderImage: `url("${url}") 30% fill / ${String(width)}px stretch`,
        background: 'none',
        borderColor: 'transparent',
        boxShadow: 'none',
    }
}

/** The text box's style: in the game's frame, when it has one. */
export function boxStyle(boxFrame: string | null | undefined): Record<string, string> {
    return frameStyle(boxFrame, BOX_FRAME_WIDTH)
}

/** What places the name plate and gives it its looks. */
export interface PlatePlacement {
    /** Where the speaker stands on stage, in percent of its width. Null puts the plate at the left. */
    speakerX?: number | null | undefined
    /** The width of the stage the box is laid out on. */
    stageWidth: number
    /** The box's own width, padding included. */
    boxWidth: number
    /** As the player chose: sliding to the speaker, jumping there, or staying at one place over the box. */
    plateMotion?: 'slide' | 'jump' | 'fixed' | undefined
    platePlace?: 'left' | 'middle' | 'right' | undefined
    plateFrame?: string | null | undefined
    plateColor?: string | null | undefined
}

/** The centre of the plate over the box, in pixels from its left edge. Null where the styles place it. */
function plateCentre(placement: PlatePlacement, fixedPlace: PlatePlacement['platePlace'] | null): number | null {
    const { speakerX, stageWidth, boxWidth } = placement

    if (fixedPlace === 'middle') {
        return boxWidth / 2
    }

    if (fixedPlace !== null || speakerX == null) {
        return null
    }
    return Math.min(Math.max(speakerX / 100 * stageWidth - (stageWidth - boxWidth) / 2, PLATE_MARGIN), boxWidth - PLATE_MARGIN)
}

/** The name plate's style: over its speaker, or at the place the player fixed, in the game's frame and colour. */
export function plateStyle(placement: PlatePlacement): Record<string, string> {
    const fixedPlace = placement.plateMotion === 'fixed' ? placement.platePlace ?? 'left' : null
    const centre = plateCentre(placement, fixedPlace)

    return {
        // At the right, the plate keeps the margin it has at the left.
        ...(fixedPlace === 'right'
            ? { left: 'auto', right: '56px' }
            : centre === null
                ? {}
                : { left: `${String(centre)}px`, transform: 'translateX(-50%)' }),
        ...(placement.plateMotion === 'slide' || placement.plateMotion === undefined ? {} : { transition: 'none' }),
        ...frameStyle(placement.plateFrame, PLATE_FRAME_WIDTH),
        ...(placement.plateColor == null ? {} : { color: placement.plateColor }),
    }
}
