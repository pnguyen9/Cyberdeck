import { ARROW_DIRECTIONS, boxToward, type Box } from '@cyberdeck/stage/arrowNavigation'

/**
 * The card a key moves to in the library's grid of `count` cards, laid out in rows of `columns`:
 * the arrows move as in every grid of the stage (`boxToward`), round from the end of a row or a column,
 * Home and End to the first and the last card. Null for any other key.
 */
export function movedCardIndex(key: string, index: number, count: number, columns: number): number | null {
    const direction = ARROW_DIRECTIONS[key]

    if (direction !== undefined) {
        return boxToward(cardBoxes(count, columns), index, direction)
    }

    switch (key) {
        case 'Home':
            return 0
        case 'End':
            return count - 1
        default:
            return null
    }
}

/** Where each card stands, in cells of the grid: one unit wide and high, `columns` to a row. */
function cardBoxes(count: number, columns: number): Box[] {
    return Array.from({ length: count }, (_card, cardIndex) => ({
        left: cardIndex % columns,
        top: Math.floor(cardIndex / columns),
        width: 1,
        height: 1,
    }))
}
