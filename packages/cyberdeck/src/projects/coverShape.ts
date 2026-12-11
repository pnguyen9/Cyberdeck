/** The shape the library shows a cover in, cutting what overflows. */
const LIBRARY_RATIO = 16 / 9

/** How far from that shape a cover may be, as a share of it, before the author is told. */
const TOLERATED_DIFFERENCE = 0.05

export interface CoverSize {
    width: number
    height: number
}

/**
 * The cover's size when it is far from 16:9, so that the author is told before players see only part
 * of it. Null for a cover close enough, or one whose size is not known.
 */
export function coverShape(width: number, height: number): CoverSize | null {
    const isCut = width > 0 && height > 0 && Math.abs(width / height - LIBRARY_RATIO) / LIBRARY_RATIO > TOLERATED_DIFFERENCE

    return isCut ? { width, height } : null
}
