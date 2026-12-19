import { dungeonSquare, marksByLetter, squarePlaceText } from '../format/dungeons'
import type { StoredDungeon } from '../format/storyFormat'
import { isSquareSeen, type DungeonWalkState } from './dungeonWalk'

/**
 * A square as the dungeon map draws it, from what the party knows: never seen, rock, floor, or a door, open once the
 * party opened it, locked while it has a lock and was never opened, closed otherwise.
 */
export type MapSquare = 'unseen' | 'rock' | 'floor' | 'doorClosed' | 'doorOpen' | 'doorLocked'

/** The dungeon's squares as the map draws them, top row first, each row left to right. */
export function mapSquares(dungeon: StoredDungeon, party: Pick<DungeonWalkState, 'seen' | 'opened'>): MapSquare[][] {
    const marks = marksByLetter(dungeon)
    const opened = new Set(party.opened ?? [])
    const columns = dungeon.rows[0]?.length ?? 0

    return dungeon.rows.map((row, rowIndex) => Array.from({ length: columns }, (_unused, columnIndex): MapSquare => {
        if (!isSquareSeen(party.seen, rowIndex * columns + columnIndex)) {
            return 'unseen'
        }
        const place = { column: columnIndex + 1, row: rowIndex + 1 }
        const square = dungeonSquare(dungeon, place, marks)

        if (square.kind !== 'door') {
            return square.kind
        }
        return opened.has(squarePlaceText(place)) ? 'doorOpen' : square.mark?.door?.lockedUntil === undefined ? 'doorClosed' : 'doorLocked'
    }))
}
