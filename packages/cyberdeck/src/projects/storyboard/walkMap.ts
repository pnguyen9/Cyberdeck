import { dungeonSquare, isMarkLetter, marksByLetter, type StoredDungeon } from '@cyberdeck/core'

/** What a square of a walk's small map is: rock is the map's ground, drawn under every other square. */
export type MapSquareKind = 'floor' | 'door' | 'mark' | 'wayOut'

/** A square of the small map that is not rock, at its column and row counted from 0, with its letter when it has one. */
export interface MapSquare {
    key: string
    column: number
    row: number
    kind: MapSquareKind
    letter: string | null
    /** The square the walk starts the party on. */
    isStart: boolean
}

/** A dungeon drawn small, from above: its size in squares and every square the party may stand on or open. */
export interface WalkMap {
    columns: number
    rows: number
    squares: MapSquare[]
}

/** The small map of a dungeon as a walk's card draws it, the walk's start letter marked. */
export function walkMap(dungeon: StoredDungeon, startLetter: string | null): WalkMap {
    const marks = marksByLetter(dungeon)
    const squares = dungeon.rows.flatMap((row, rowIndex) => Array.from(row).flatMap((character, columnIndex): MapSquare[] => {
        const square = dungeonSquare(dungeon, { column: columnIndex + 1, row: rowIndex + 1 }, marks)

        if (square.kind === 'rock') {
            return []
        }
        const letter = isMarkLetter(character) ? character : null
        const kind: MapSquareKind = square.kind === 'door' ? 'door'
            : square.mark?.wayOutValueId !== undefined ? 'wayOut'
                : letter === null ? 'floor' : 'mark'

        return [{
            key: `${String(columnIndex)},${String(rowIndex)}`,
            column: columnIndex,
            row: rowIndex,
            kind,
            letter,
            isStart: letter !== null && letter === startLetter,
        }]
    }))

    return { columns: Math.max(0, ...dungeon.rows.map(row => row.length)), rows: dungeon.rows.length, squares }
}
