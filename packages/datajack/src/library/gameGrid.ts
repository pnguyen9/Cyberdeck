/**
 * The card a key moves to in the library's grid of `count` cards, laid out in rows of `columns`:
 * the arrows move by one card or one row, Home and End to the first and the last card. Null for any
 * other key. Down from a card with none below it, the row below being shorter, goes to the last card.
 */
export function movedCardIndex(key: string, index: number, count: number, columns: number): number | null {
    const lastIndex = count - 1

    switch (key) {
        case 'ArrowLeft':
            return Math.max(index - 1, 0)
        case 'ArrowRight':
            return Math.min(index + 1, lastIndex)
        case 'ArrowUp':
            return index - columns >= 0 ? index - columns : index
        case 'ArrowDown':
            if (index + columns <= lastIndex) {
                return index + columns
            }
            return rowOf(index, columns) < rowOf(lastIndex, columns) ? lastIndex : index
        case 'Home':
            return 0
        case 'End':
            return lastIndex
        default:
            return null
    }
}

function rowOf(index: number, columns: number): number {
    return Math.floor(index / columns)
}
