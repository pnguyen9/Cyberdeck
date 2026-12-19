import {
    dungeonSquare,
    lettersOnMap,
    marksByLetter,
    squarePlaceText,
    squareToward,
    WALK_FACINGS,
    type DungeonWalkState,
    type MapSquare,
    type StoredDungeon,
    type WalkFacing,
} from '@cyberdeck/core'

/** How many squares across and down a map shows at most. */
export interface MapWindow {
    columns: number
    rows: number
}

/** The full-screen map's window: a dungeon larger than this is cropped around the party. */
export const FULL_MAP_WINDOW: MapWindow = { columns: 25, rows: 13 }
/** The corner map's window: a few squares around the party. */
export const CORNER_MAP_WINDOW: MapWindow = { columns: 7, rows: 5 }

/** A square seen, drawn at its place in the window, counted in squares from its top left. */
export interface MapTile {
    /** The square as authors write it, `4,2`: the same tile as the window scrolls. */
    key: string
    x: number
    y: number
    square: Exclude<MapSquare, 'unseen'>
    /** A door not between a square north and one south of it: its leaf drawn upright, across a way running east and west. */
    isUpright: boolean
    /** The letter of a mark shown on the map, `[at T: …, shown on the map]`. */
    letter?: string
}

/** What a map draws: its size in squares, the squares seen inside it, and the party's arrow. */
export interface DungeonMapDrawing {
    columns: number
    rows: number
    tiles: MapTile[]
    /** The party's arrow: its place in the window, its square as authors write it, and the way it points. */
    party: { x: number; y: number; key: string; facing: WalkFacing }
}

/** What lies on one side of the party: a way on, a door, or nothing to pass. */
export type SideKind = 'open' | 'door' | 'blocked'

/** The first column or row the window shows: the party in its middle, the window kept inside the map. */
function windowStart(partyAt: number, mapSize: number, windowSize: number): number {
    const shown = Math.min(windowSize, mapSize)
    const centred = partyAt - Math.floor(shown / 2)

    return Math.min(Math.max(1, centred), mapSize - shown + 1)
}

/**
 * The squares seen of a dungeon (`squares`, its `mapSquares`), centred on the party and cropped to a window, so that a
 * dungeon of any size fits: the window follows the party as it walks, and stops at the map's edges.
 */
export function dungeonMapDrawing(
    dungeon: StoredDungeon,
    party: DungeonWalkState,
    squares: readonly (readonly MapSquare[])[],
    window: MapWindow,
): DungeonMapDrawing {
    const marks = marksByLetter(dungeon)
    const letters = lettersOnMap(dungeon, party)
    const mapColumns = dungeon.rows[0]?.length ?? 0
    const columns = Math.min(window.columns, mapColumns)
    const rows = Math.min(window.rows, dungeon.rows.length)
    const firstColumn = windowStart(party.square.column, mapColumns, window.columns)
    const firstRow = windowStart(party.square.row, dungeon.rows.length, window.rows)
    const tiles: MapTile[] = []

    for (let windowRow = 0; windowRow < rows; windowRow++) {
        for (let windowColumn = 0; windowColumn < columns; windowColumn++) {
            const place = { column: firstColumn + windowColumn, row: firstRow + windowRow }
            const square = squares[place.row - 1]?.[place.column - 1] ?? 'unseen'

            if (square !== 'unseen') {
                const isUpright = square.startsWith('door') && (dungeonSquare(dungeon, { column: place.column, row: place.row - 1 }, marks).kind === 'rock'
                    || dungeonSquare(dungeon, { column: place.column, row: place.row + 1 }, marks).kind === 'rock')

                const key = squarePlaceText(place)
                const letter = letters.get(key)

                tiles.push({ key, x: windowColumn, y: windowRow, square, isUpright, ...(letter === undefined ? {} : { letter }) })
            }
        }
    }
    return { columns, rows, tiles, party: {
        x: party.square.column - firstColumn,
        y: party.square.row - firstRow,
        key: squarePlaceText(party.square),
        facing: party.facing,
    } }
}

/** What lies next to the party toward each compass point, as the map's `squares` know it, north first. */
export function sidesOfParty(squares: readonly (readonly MapSquare[])[], party: DungeonWalkState): { facing: WalkFacing; kind: SideKind }[] {
    return WALK_FACINGS.map(facing => {
        const next = squareToward(party.square, facing)
        const square = squares[next.row - 1]?.[next.column - 1] ?? 'rock'
        const kind: SideKind = square === 'floor' || square === 'doorOpen' ? 'open' : square === 'doorClosed' || square === 'doorLocked' ? 'door' : 'blocked'

        return { facing, kind }
    })
}
