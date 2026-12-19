import {
    dungeonSquare,
    marksByLetter,
    squarePlaceText,
    squareToward,
    turnedFacing,
    VIEW_LANES,
    type DungeonWalkState,
    type SquarePlace,
    type StoredDungeon,
    type ViewSlot,
} from '@cyberdeck/core'

/** What stands at a place of the view: rock, a closed door, or a way on (an open door is one). */
export type SightKind = 'wall' | 'door' | 'open'

/**
 * A layer of a composed view, drawn over the ones before it: a piece of wall at its slot, or a picture standing in
 * a square, `depth` squares on and in `lane`, negative to the left.
 */
export type ViewLayer =
    | { type: 'piece'; slot: ViewSlot }
    | { type: 'object'; characterId: string; depth: number; lane: number }

/** The party's place and what it opened, as a view reads them. */
export type PartyPlace = Pick<DungeonWalkState, 'square' | 'facing' | 'opened'>

/** What stands at each place of the view, by depth (squares on) and lane (negative to the left), and the mark there. */
export function viewReader(dungeon: StoredDungeon, party: PartyPlace) {
    const marks = marksByLetter(dungeon)
    const opened = new Set(party.opened ?? [])
    const leftFacing = turnedFacing(party.facing, false)
    const rightFacing = turnedFacing(party.facing, true)
    const placeAt = (depth: number, lane: number): SquarePlace =>
        squareToward(squareToward(party.square, party.facing, depth), lane < 0 ? leftFacing : rightFacing, Math.abs(lane))
    const squareAt = (depth: number, lane: number) => dungeonSquare(dungeon, placeAt(depth, lane), marks)

    return {
        kindAt: (depth: number, lane: number): SightKind => {
            const kind = squareAt(depth, lane).kind

            return kind === 'rock' ? 'wall' : kind === 'door' && !opened.has(squarePlaceText(placeAt(depth, lane))) ? 'door' : 'open'
        },
        shownAt: (depth: number, lane: number): string | null => {
            const square = squareAt(depth, lane)

            return square.kind === 'floor' ? square.mark?.showCharacterId ?? null : null
        },
    }
}

/** The lanes drawn at a depth, the outer ones first, so that the party's own lane covers them where they meet. */
function lanesOuterFirst(depth: number): number[] {
    return [...VIEW_LANES].filter(lane => depth >= Math.abs(lane)).sort((first, second) => Math.abs(second) - Math.abs(first))
}

/**
 * The layers of the view from where the party stands, the farthest first: at each depth, the walls along the
 * party's lane and the pictures standing in that row of squares, then the walls facing the party at the row's near
 * edge. The party sees `sight` squares on, walls facing it as far as that; its own lane stops at the first wall or
 * closed door, which hides what lies behind.
 */
export function viewLayers(dungeon: StoredDungeon, party: PartyPlace, sight: number): ViewLayer[] {
    const { kindAt, shownAt } = viewReader(dungeon, party)
    let reach = sight

    for (let depth = 1; depth < sight && reach === sight; depth++) {
        reach = kindAt(depth, 0) === 'open' ? sight : depth
    }
    const layers: ViewLayer[] = []

    for (let depth = sight; depth >= 0; depth--) {
        const lanes = lanesOuterFirst(depth).filter(lane => lane !== 0 || depth <= reach)

        if (depth < reach) {
            for (const lane of [-1, 1]) {
                const kind = kindAt(depth, lane)

                if (kind !== 'open') {
                    layers.push({ type: 'piece', slot: { face: 'side', depth, lane, isDoor: kind === 'door' } })
                }
            }
        }

        if (depth >= 1 && depth < sight) {
            for (const lane of lanes.filter(candidate => Math.abs(candidate) <= 1)) {
                const characterId = kindAt(depth, lane) === 'open' ? shownAt(depth, lane) : null

                if (characterId !== null) {
                    layers.push({ type: 'object', characterId, depth, lane })
                }
            }
        }

        for (const lane of depth >= 1 ? lanes : []) {
            const kind = kindAt(depth, lane)

            if (kind !== 'open') {
                layers.push({ type: 'piece', slot: { face: 'front', depth, lane, isDoor: kind === 'door' } })
            }
        }
    }
    return layers
}
