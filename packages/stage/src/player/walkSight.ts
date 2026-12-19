import type { SquareSight, StoredDungeon } from '@cyberdeck/core'
import { viewReader, type PartyPlace } from './wallView'

/** A square the party sees along the corridor ahead, and what stands on its left and right. */
export interface SightSquare {
    /** 0 for the party's own square. */
    distance: number
    left: SquareSight
    right: SquareSight
}

/**
 * What the party sees from where it stands, facing the way it faces, `sight` squares on: the open squares of its
 * lane before that, and what ends the lane: a wall or a door, or `open` where the sight runs out.
 */
export interface WalkSight {
    squares: SightSquare[]
    end: { distance: number; kind: SquareSight }
}

/** What the party sees, from the dungeon's map and what it has opened. With no sight at all, nothing. */
export function walkSight(dungeon: StoredDungeon, party: PartyPlace, sight: number): WalkSight {
    const { kindAt } = viewReader(dungeon, party)
    const squares: SightSquare[] = []

    for (let distance = 0; distance < sight; distance++) {
        if (distance > 0 && kindAt(distance, 0) !== 'open') {
            return { squares, end: { distance, kind: kindAt(distance, 0) } }
        }
        squares.push({ distance, left: kindAt(distance, -1), right: kindAt(distance, 1) })
    }
    const kind = sight > 0 ? kindAt(sight, 0) : 'open'

    return { squares, end: { distance: sight, kind } }
}
