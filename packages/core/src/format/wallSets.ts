import type { StoredDungeon } from './storyFormat'

/**
 * A wall set, `[dungeon: Undercroft, walls of stone]`: the pictures a dungeon's views are composed of, each a
 * piece of wall drawn at its place on a full-stage transparent picture. The set is a character named like it,
 * its pieces its pictures, found by their file names: `stone-front-1.png`, `stone-left-0.png`,
 * `stone-door-front-2.png`, `stone-backdrop.png`.
 *
 * A piece is named by the face it shows and how far it stands, the party's own square being 0:
 * - `front 1` to `front 5`: the wall straight ahead, at the near edge of the square that many squares on;
 * - `front left 1`, `front far left 2`: the same wall in the lane beside the party's, or two lanes over;
 * - `left 0` to `left 4`: the wall along the corridor, on the left of the square that many squares on;
 * - `far left 1` to `far left 4`: in a room, the same wall one lane further out, beyond the lane beside the party's;
 * - each with `door` before it for a closed door there, `door front 1`, `door left 0`, and `open door` for a door the
 *   party has opened, its doorway open and the door swung back, `open door front 1`; `open door front 0` is the
 *   doorway of the party's own square, the party standing in it;
 * - `backdrop`: the floor and ceiling behind everything.
 *
 * A right-hand piece is the left one mirrored unless the author draws it (`right 0`, `front right 1`).
 */

/** How far the party sees, its own square not counted, unless the dungeon says otherwise. */
export const DEFAULT_SIGHT = 3

/** The farthest a dungeon may let the party see, past which the pieces grow too small to matter. */
export const MAXIMUM_SIGHT = 5

/** The piece behind every other: the floor and ceiling. */
export const BACKDROP_PIECE = 'backdrop'

/** The lanes a view shows, the party's own lane 0, negative to its left: two lanes over at most. */
export const VIEW_LANES = [-2, -1, 0, 1, 2] as const

/** The door a wall holds, if any: shut, or opened by the party, its doorway open to what lies beyond. */
export type SlotDoor = 'none' | 'closed' | 'open'

/** A place of a view a piece fills: a wall facing the party, or one along the corridor beside its lane or one lane further out. */
export interface ViewSlot {
    face: 'front' | 'side'
    /** Squares on from the party's own, 0. A front stands at the near edge of its square. */
    depth: number
    /** For a front, its lane, negative to the left; for a side, -1 on the left and 1 on the right, -2 and 2 one lane further out. */
    lane: number
    door: SlotDoor
}

const DOOR_WORDS: Readonly<Record<SlotDoor, string>> = { none: '', closed: 'door ', open: 'open door ' }

const sideWord = (lane: number) => lane < 0 ? 'left' : 'right'

/** The name of the piece filling a slot, as its file is named after the set: `front far left 2`, `door left 0`, `open door front 1`. */
export function wallPieceName(slot: ViewSlot): string {
    const where = slot.face === 'side' ? `${Math.abs(slot.lane) === 1 ? '' : 'far '}${sideWord(slot.lane)}`
        : slot.lane === 0 ? 'front'
            : Math.abs(slot.lane) === 1 ? `front ${sideWord(slot.lane)}` : `front far ${sideWord(slot.lane)}`

    return `${DOOR_WORDS[slot.door]}${where} ${String(slot.depth)}`
}

/** The same piece seen from the other side: a left piece for a right one and back; a piece in the middle is itself. */
export function mirroredPieceName(name: string): string {
    return name.replace(/\b(left|right)\b/, side => side === 'left' ? 'right' : 'left')
}

/** The slot of the doorway the party stands in: the open door at the near edge of its own square. */
export const OWN_DOORWAY: ViewSlot = { face: 'front', depth: 0, lane: 0, door: 'open' }

/** Every slot a view may hold, for a sight as far as `MAXIMUM_SIGHT`. */
function allSlots(): ViewSlot[] {
    const depths = Array.from({ length: MAXIMUM_SIGHT + 1 }, (_, depth) => depth)
    const doors: readonly SlotDoor[] = ['none', 'closed', 'open']

    return [OWN_DOORWAY, ...doors.flatMap(door => depths.flatMap(depth => [
        ...VIEW_LANES.filter(lane => depth >= Math.max(1, Math.abs(lane))).map((lane): ViewSlot => ({ face: 'front', depth, lane, door })),
        ...(depth < MAXIMUM_SIGHT ? [-1, 1].map((lane): ViewSlot => ({ face: 'side', depth, lane, door })) : []),
        ...(depth >= 1 && depth < MAXIMUM_SIGHT ? [-2, 2].map((lane): ViewSlot => ({ face: 'side', depth, lane, door })) : []),
    ]))]
}

const PIECE_NAMES: ReadonlySet<string> = new Set([BACKDROP_PIECE, ...allSlots().map(wallPieceName)])

/** Whether a picture's name, `front left 2`, is a piece a wall set may hold. Spaces, dashes and case do not matter. */
export function isWallPieceName(name: string): boolean {
    return PIECE_NAMES.has(wallPieceKey(name))
}

/** A piece's name as the set holds it, from its name or its file's: `Front-Left_2` is `front left 2`. */
export function wallPieceKey(name: string): string {
    return name.trim().toLowerCase().replace(/[\s_-]+/g, ' ')
}

/** How far the party sees, as a dungeon's `seeing …` phrase writes it: `1 square`, `3 squares`, `{Candle} squares`. */
export function sightPhrase(sight: number | string): string {
    return `${String(sight)} ${sight === 1 ? 'square' : 'squares'}`
}

/**
 * How far the party sees in a dungeon: `squares` whole squares lit past its own, and `fraction`, from 0 to under 1, how
 * much light reaches the square after them, which the view draws dimmed by as much. The count of a counter, `seeing
 * {Candle} squares`, gives both: 2.4 lights 2 squares and the third at 0.4, the whole part taken down as for any whole
 * count, so that 2.99 still lights 2 squares. The count is kept from 0 (too dark to see past its own square) to
 * `MAXIMUM_SIGHT`, which has no square after it. A number written, or `DEFAULT_SIGHT`, has no fraction, and is kept
 * in the same range.
 */
export interface DungeonSightReach {
    squares: number
    fraction: number
}

/** How far the party sees in a dungeon (`DungeonSightReach`), `amountOf` reading a counter's count with its decimals. */
export function dungeonSightReach(dungeon: Pick<StoredDungeon, 'sight' | 'sightFrom'>, amountOf: (counterId: string) => number): DungeonSightReach {
    const keptInSight = (squares: number) => Math.min(MAXIMUM_SIGHT, Math.max(0, squares))

    if (dungeon.sightFrom === undefined) {
        return { squares: keptInSight(Math.floor(dungeon.sight ?? DEFAULT_SIGHT)), fraction: 0 }
    }
    const amount = keptInSight(amountOf(dungeon.sightFrom))
    const squares = Math.floor(amount)

    return { squares, fraction: amount - squares }
}

/** How many steps the light on the square past sight takes from dark to lit: a change too small to see redraws nothing. */
const LIGHT_STEPS = 10

/** The light the view draws on the square past sight, in steps of `LIGHT_STEPS`: 0 for none, 1 for as lit as the rest. */
export function fadingLight(sightFraction: number): number {
    return Math.round(sightFraction * LIGHT_STEPS) / LIGHT_STEPS
}

/** How many squares on the party still makes out the walls around it in the dark, at a sight of 0: within reach of a hand. */
export const DARK_REACH = 1

/** The least light by which the party makes out the square past sight; with less, a wall there is lost in the black. */
const FAINTEST_LIGHT = 0.3

/**
 * How many squares on the party makes out: those in sight, and the square after them once enough light reaches it. The
 * dungeon map marks these, and the words of the view tell them, so that both follow what the view shows.
 */
export function squaresMadeOut({ squares, fraction }: DungeonSightReach): number {
    return fadingLight(fraction) >= FAINTEST_LIGHT ? squares + 1 : squares
}
