import {
    dungeonSquare,
    marksByLetter,
    OWN_DOORWAY,
    squarePlaceText,
    squareSight,
    squareToward,
    standingCharacter,
    turnedFacing,
    VIEW_LANES,
    type DungeonWalkState,
    type SlotDoor,
    type SquarePlace,
    type SquareSight,
    type StoredCondition,
    type StoredDungeon,
    type ViewSlot,
} from '@cyberdeck/core'

/**
 * A layer of a composed view, drawn over the ones before it: a piece of wall at its slot, or a picture standing in
 * a square or lying on its floor, `depth` squares on and in `lane`, negative to the left.
 */
export type ViewLayer =
    | { type: 'piece'; slot: ViewSlot }
    | { type: 'object'; characterId: string; depth: number; lane: number; isOnFloor: boolean }

/** The picture a square shows, standing in it or lying on its floor. */
interface ShownPicture {
    characterId: string
    isOnFloor: boolean
}

/** The party's place and what it opened, as a view reads them. */
export type PartyPlace = Pick<DungeonWalkState, 'square' | 'facing' | 'opened'>

/** Whether a condition holds where the story stands: a picture standing only if one does shows while it does. */
export type Holds = (condition: StoredCondition) => boolean

/** Every condition holding, for what reads no picture: every picture standing. */
const ALWAYS: Holds = () => true

/**
 * What stands at each place of the view, by depth (squares on) and lane (negative to the left): what the party sees
 * there, the wall it draws (a door shut or opened) and the picture standing there while `holds` says its condition does.
 */
export function viewReader(dungeon: StoredDungeon, party: PartyPlace, holds: Holds = ALWAYS) {
    const marks = marksByLetter(dungeon)
    const opened = new Set(party.opened ?? [])
    const leftFacing = turnedFacing(party.facing, false)
    const rightFacing = turnedFacing(party.facing, true)
    const placeAt = (depth: number, lane: number): SquarePlace =>
        squareToward(squareToward(party.square, party.facing, depth), lane < 0 ? leftFacing : rightFacing, Math.abs(lane))
    const squareAt = (depth: number, lane: number) => dungeonSquare(dungeon, placeAt(depth, lane), marks)
    const kindAt = (depth: number, lane: number): SquareSight => squareSight(dungeon, placeAt(depth, lane), opened, marks)

    return {
        kindAt,
        /** The wall drawn at a place: rock, a shut door, or a door the party opened, seen through; null for open floor. */
        wallAt: (depth: number, lane: number): SlotDoor | null => {
            const kind = kindAt(depth, lane)

            if (kind !== 'open') {
                return kind === 'door' ? 'closed' : 'none'
            }
            return squareAt(depth, lane).kind === 'door' && opened.has(squarePlaceText(placeAt(depth, lane))) ? 'open' : null
        },
        shownAt: (depth: number, lane: number): ShownPicture | null => {
            const { kind, mark } = squareAt(depth, lane)
            const characterId = kind === 'floor' && mark !== null ? standingCharacter(mark, holds) : null

            return characterId === null ? null : { characterId, isOnFloor: mark?.showOnFloor === true }
        },
    }
}

/** The lanes drawn at a depth, the outer ones first, so that the party's own lane covers them where they meet. */
function lanesOuterFirst(depth: number): number[] {
    return [...VIEW_LANES].filter(lane => depth >= Math.abs(lane)).sort((first, second) => Math.abs(second) - Math.abs(first))
}

/** How many squares on the lane beside the party's, -1 or 1, stays open from the first square on, short of `sight`. */
function openBeside(kindAt: (depth: number, lane: number) => SquareSight, lane: number, sight: number): number {
    let depth = 1

    while (depth < sight && kindAt(depth, lane) === 'open') {
        depth++
    }
    return depth - 1
}

/** How far the party still makes out the walls around it in the dark, at a sight of 0: within reach of a hand. */
export const DARK_REACH = 1

/**
 * The layers of the view from where the party stands, the farthest first: at each depth, the walls along the lanes
 * beside the party's (in a room), the walls along the party's lane and the pictures standing in that row of
 * squares, the party's own square's included, then the walls facing the party at the row's near edge. The party sees
 * `sight` squares on, walls facing it as far as that; its own lane stops at the first wall or closed door, which hides
 * what lies behind, while a door it opened shows its open doorway and what lies beyond. A wall along a lane beside the
 * party's is seen while that lane is open all the way from the party to it. Standing in a doorway, facing the way
 * through it, the party sees the doorway around it last of all. In the dark, at a sight of 0, it still makes out the
 * walls close around it, `DARK_REACH` squares on, which the view draws dimly, and no picture standing anywhere. A
 * picture standing only if a condition holds stands while `holds` says it does.
 */
export function viewLayers(dungeon: StoredDungeon, party: PartyPlace, seen: number, holds: Holds = ALWAYS): ViewLayer[] {
    const sight = Math.max(seen, DARK_REACH)
    const { kindAt, wallAt, shownAt } = viewReader(dungeon, party, holds)
    const openReach = new Map([-1, 1].map(lane => [lane, openBeside(kindAt, lane, sight)]))
    let reach = sight

    for (let depth = 1; depth < sight && reach === sight; depth++) {
        reach = kindAt(depth, 0) === 'open' ? sight : depth
    }
    const layers: ViewLayer[] = []

    for (let depth = sight; depth >= 0; depth--) {
        const lanes = lanesOuterFirst(depth).filter(lane => lane !== 0 || depth <= reach)

        for (const lane of [-1, 1].filter(beside => depth >= 1 && depth <= (openReach.get(beside) ?? 0))) {
            const door = wallAt(depth, 2 * lane)

            if (door !== null) {
                layers.push({ type: 'piece', slot: { face: 'side', depth, lane: 2 * lane, door } })
            }
        }

        if (depth < reach) {
            for (const lane of [-1, 1]) {
                const door = wallAt(depth, lane)

                if (door !== null) {
                    layers.push({ type: 'piece', slot: { face: 'side', depth, lane, door } })
                }
            }
        }

        if (depth < seen) {
            for (const lane of lanes.filter(candidate => Math.abs(candidate) <= 1)) {
                const picture = kindAt(depth, lane) === 'open' ? shownAt(depth, lane) : null

                if (picture !== null) {
                    layers.push({ type: 'object', ...picture, depth, lane })
                }
            }
        }

        for (const lane of depth >= 1 ? lanes : []) {
            const door = wallAt(depth, lane)

            if (door !== null) {
                layers.push({ type: 'piece', slot: { face: 'front', depth, lane, door } })
            }
        }
    }
    const standsInDoorway = sight > 0 && wallAt(0, 0) === 'open' && kindAt(1, 0) !== 'wall'

    return standsInDoorway ? [...layers, { type: 'piece', slot: OWN_DOORWAY }] : layers
}
