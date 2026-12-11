import type { ScreenRect } from './storyboardScreen'

/** The element in the row above or below, nearest horizontally, as laid out on the screen. */
export function verticalNeighbour(
    rectOf: (elementId: string) => ScreenRect | undefined,
    fromId: string | null | undefined,
    candidateIds: readonly string[],
    direction: 1 | -1,
): string | undefined {
    const current = rectOf(fromId ?? '')

    if (current === undefined) {
        return undefined
    }
    const beyond = candidateIds
        .flatMap(id => {
            const rect = rectOf(id)

            return rect === undefined ? [] : [{ id, rect }]
        })
        .filter(({ rect }) => direction === 1 ? rect.top >= current.bottom - 1 : rect.bottom <= current.top + 1)

    if (beyond.length === 0) {
        return undefined
    }
    const nearest = beyond.reduce((best, candidate) =>
        (direction === 1 ? candidate.rect.top < best.rect.top : candidate.rect.bottom > best.rect.bottom) ? candidate : best)
    const centre = current.left + current.width / 2
    const distance = (rect: typeof current) => Math.abs(rect.left + rect.width / 2 - centre)

    return beyond
        .filter(({ rect }) => rect.top < nearest.rect.bottom && rect.bottom > nearest.rect.top)
        .reduce((best, candidate) => distance(candidate.rect) < distance(best.rect) ? candidate : best)
        .id
}
