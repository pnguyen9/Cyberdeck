import { dungeonSquare, marksByLetter, squarePlaceText, squaresMarked, type SquarePlace } from '../format/dungeons'
import { required } from '../shared/required'
import { DEFAULT_SIGHT } from '../format/wallSets'
import { WALK_FACINGS, type DungeonMark, type StoredCondition, type StoredDungeon, type StoredWalk, type WalkFacing } from '../format/storyFormat'

/** What the player asks of the party during a walk. Stepping back is a step like any other, never an undo. */
export type WalkCommand = 'forward' | 'back' | 'turnLeft' | 'turnRight'

export const WALK_COMMANDS: readonly WalkCommand[] = ['forward', 'back', 'turnLeft', 'turnRight']

/**
 * What a command did, for the stage to show and sound: a step onto the next square, a quarter turn, a
 * bump into rock, a door opened (the party staying where it was) or a locked door that held.
 */
export type WalkOutcome = 'stepped' | 'turned' | 'bumped' | 'opened' | 'locked'

/**
 * Where the party stands in a dungeon and what it has done there, kept between walks so that
 * `[walk: Undercroft]` resumes it. Squares are written as authors write them, `4,2`.
 */
export interface DungeonWalkState {
    square: SquarePlace
    facing: WalkFacing
    /** The squares seen so far, for the dungeon map: `seenText` of their indices, row by row. */
    seen: string
    /** The squares whose `once` mark has played. */
    played?: readonly string[]
    /** The doors opened, which stay open. */
    opened?: readonly string[]
    /** The walk the party is in, while it is in the dungeon. Absent once it left by a way out. */
    walkId?: string
    /** The letter of the last named square the party stepped onto, whose name players read as the place's (`placeNameOf`). */
    area?: string
    /** A line `[observe]` found, its values filled in, which the walk says in the box under the view as it resumes. */
    said?: string
}

/** What the party holds of each dungeon walked in this playthrough, by dungeon identifier. */
export type DungeonStates = Readonly<Record<string, DungeonWalkState>>

const STEPS: Readonly<Record<WalkFacing, { column: number; row: number }>> = {
    north: { column: 0, row: -1 },
    east: { column: 1, row: 0 },
    south: { column: 0, row: 1 },
    west: { column: -1, row: 0 },
}

/** The square next to a place, `distance` squares the way given (backwards when negative). */
export function squareToward(place: SquarePlace, facing: WalkFacing, distance = 1): SquarePlace {
    const step = STEPS[facing]

    return { column: place.column + step.column * distance, row: place.row + step.row * distance }
}

/** The facing after a quarter turn, right or left. */
export function turnedFacing(facing: WalkFacing, toRight: boolean): WalkFacing {
    const count = WALK_FACINGS.length

    return WALK_FACINGS[(WALK_FACINGS.indexOf(facing) + (toRight ? 1 : count - 1)) % count] ?? facing
}

/** The squares the party may stand on, reading the map row by row. */
function openSquares(dungeon: StoredDungeon): SquarePlace[] {
    const marks = marksByLetter(dungeon)

    return dungeon.rows.flatMap((row, rowIndex) => Array.from(row, (_, columnIndex) => ({ column: columnIndex + 1, row: rowIndex + 1 })))
        .filter(place => dungeonSquare(dungeon, place, marks).kind === 'floor')
}

/** The first square the party may stand on, reading the map row by row: where a walk with nowhere to resume starts. */
function firstOpenSquare(dungeon: StoredDungeon): SquarePlace {
    return openSquares(dungeon)[0] ?? { column: 1, row: 1 }
}

/**
 * The square nearest a place that the party may stand on, counting steps along rows and columns, the first in reading
 * order among equals: the place itself when open. A save's square that the map, drawn again since, turned to rock
 * or pushed off its edge moves there.
 */
export function nearestOpenSquare(dungeon: StoredDungeon, place: SquarePlace): SquarePlace {
    const stepsTo = (square: SquarePlace) => Math.abs(square.column - place.column) + Math.abs(square.row - place.row)

    return openSquares(dungeon).reduce<SquarePlace | null>(
        (nearest, square) => nearest === null || stepsTo(square) < stepsTo(nearest) ? square : nearest,
        null,
    ) ?? place
}

/** How many squares wide a dungeon's map is, which the seen squares are counted along. */
export function mapColumns(dungeon: StoredDungeon): number {
    return dungeon.rows[0]?.length ?? 0
}

/**
 * The party as a walk starts: on the square `from` names, the way it says; else where it left the
 * dungeon, facing as it was; else on the first open square, facing north. What it played, opened and
 * saw in the dungeon before is kept.
 */
export function startingState(
    dungeon: StoredDungeon,
    walk: StoredWalk,
    previous: DungeonWalkState | undefined,
    sight = DEFAULT_SIGHT,
): DungeonWalkState {
    const start = walk.from === undefined ? undefined : squaresMarked(dungeon, walk.from.letter)[0]
    const placed = walk.from !== undefined && start !== undefined
        ? { square: start, facing: walk.from.facing }
        : previous === undefined ? { square: firstOpenSquare(dungeon), facing: 'north' as const } : { square: previous.square, facing: previous.facing }

    return withArrival(dungeon, { ...previous, seen: previous?.seen ?? '', ...placed, walkId: walk.id }, sight)
}

/** What a command did, and the party after it: on its new square, facing its new way, with what it now sees. */
export interface PartyMove {
    outcome: WalkOutcome
    state: DungeonWalkState
    /** The square stepped onto or towards. */
    target: SquarePlace
}

/**
 * Plays a command: a turn always turns; a step moves onto an open square, bumps into rock, opens a closed
 * door it may pass (`isLocked` telling which hold) and stays, or is stopped by a locked one.
 */
export function moveParty(
    dungeon: StoredDungeon,
    state: DungeonWalkState,
    command: WalkCommand,
    isLocked: (mark: DungeonMark) => boolean,
    sight = DEFAULT_SIGHT,
): PartyMove {
    if (command === 'turnLeft' || command === 'turnRight') {
        const facing = turnedFacing(state.facing, command === 'turnRight')

        return { outcome: 'turned', state: withSightSeen(dungeon, { ...state, facing }, sight), target: state.square }
    }
    const target = squareToward(state.square, state.facing, command === 'forward' ? 1 : -1)
    const square = dungeonSquare(dungeon, target)
    const targetText = squarePlaceText(target)

    if (square.kind === 'rock') {
        return { outcome: 'bumped', state, target }
    }

    if (square.kind === 'door' && !(state.opened ?? []).includes(targetText)) {
        const mark = square.mark

        if (mark !== null && isLocked(mark)) {
            return { outcome: 'locked', state, target }
        }
        return { outcome: 'opened', state: withSightSeen(dungeon, { ...state, opened: [...state.opened ?? [], targetText] }, sight), target }
    }
    return { outcome: 'stepped', state: withArrival(dungeon, { ...state, square: target }, sight), target }
}

/** Whether a door holds: it is locked until a condition that does not hold yet. */
export function isLockedDoor(mark: DungeonMark, holds: (condition: StoredCondition) => boolean): boolean {
    return mark.door?.lockedUntil !== undefined && !holds(mark.door.lockedUntil)
}

/**
 * What arriving on a square does: play a scene, say a line in the box under the view, or leave the dungeon by its way
 * out, the decision taking this value. `once` marks the square played, so that its mark does it the first time only.
 */
export type Arrival =
    | { type: 'scene'; sceneId: string; square: SquarePlace; once: boolean }
    | { type: 'line'; line: Readonly<Record<string, string>>; square: SquarePlace; once: boolean }
    | { type: 'wayOut'; valueId: string }

/**
 * What arriving on a square does, when its mark's condition holds: a way out is left by; a scene plays or a line is
 * said, a once mark's the first time only. A door's plays as the party bumps into it locked (`isBump`), any other's as
 * the party steps onto its square. Null when nothing happens.
 */
export function arrivalAt(
    dungeon: StoredDungeon,
    state: DungeonWalkState,
    square: SquarePlace,
    holds: (condition: StoredCondition) => boolean,
    isBump = false,
): Arrival | null {
    const mark = dungeonSquare(dungeon, square).mark

    if (mark === null || (mark.condition !== undefined && !holds(mark.condition))) {
        return null
    }

    if (!isBump && mark.wayOutValueId !== undefined) {
        return { type: 'wayOut', valueId: mark.wayOutValueId }
    }
    const isOver = mark.once === true && hasPlayed(state, square)

    // A mark played only when observed plays nothing on arrival: `observedAt` plays it.
    if ((mark.door !== undefined) !== isBump || isOver || mark.observed === true) {
        return null
    }
    const once = mark.once === true

    return mark.sceneId !== undefined ? { type: 'scene', sceneId: mark.sceneId, square, once }
        : mark.line === undefined ? null : { type: 'line', line: mark.line, square, once }
}

/**
 * What observing the party's square does, `[observe]`: the scene or the line of a mark there played only when observed,
 * while its condition holds, a once mark's the first time only. Null when there is nothing to observe.
 */
export function observedAt(dungeon: StoredDungeon, state: DungeonWalkState, holds: (condition: StoredCondition) => boolean): Arrival | null {
    const mark = dungeonSquare(dungeon, state.square).mark

    if (mark?.observed !== true || (mark.condition !== undefined && !holds(mark.condition)) || (mark.once === true && hasPlayed(state, state.square))) {
        return null
    }
    const once = mark.once === true

    return mark.sceneId !== undefined ? { type: 'scene', sceneId: mark.sceneId, square: state.square, once }
        : mark.line === undefined ? null : { type: 'line', line: mark.line, square: state.square, once }
}

/**
 * What a step does once the square stepped onto did nothing of its own: the dungeon's every step plays its scene or
 * says its line, while its condition holds. Null when it does neither.
 */
export function everyStepArrival(
    dungeon: StoredDungeon,
    square: SquarePlace,
    holds: (condition: StoredCondition) => boolean,
): Arrival | null {
    const everyStep = dungeon.everyStep

    if (everyStep === undefined || (everyStep.condition !== undefined && !holds(everyStep.condition))) {
        return null
    }
    return everyStep.sceneId !== undefined ? { type: 'scene', sceneId: everyStep.sceneId, square, once: false }
        : everyStep.line === undefined ? null : { type: 'line', line: everyStep.line, square, once: false }
}

/**
 * Where reaching a mark leads, as a search sends the party there: the first of its squares where arriving
 * plays a scene or leaves, bumping into it for a door. Null when none does: a line leads nowhere.
 */
export function markReached(
    dungeon: StoredDungeon,
    state: DungeonWalkState,
    letter: string,
    holds: (condition: StoredCondition) => boolean,
): { square: SquarePlace; arrival: Arrival; isBump: boolean } | null {
    const isBump = marksByLetter(dungeon).get(letter)?.door !== undefined

    for (const square of squaresMarked(dungeon, letter)) {
        const arrival = isBump && !isLockedDoor(required(dungeonSquare(dungeon, square).mark), holds) ? null : arrivalAt(dungeon, state, square, holds, isBump)

        if (arrival !== null && arrival.type !== 'line') {
            return { square, arrival, isBump }
        }
    }
    return null
}

/** The marks a search may send the party to, as `markReached` finds them. */
export function marksOffered(dungeon: StoredDungeon, state: DungeonWalkState, holds: (condition: StoredCondition) => boolean): DungeonMark[] {
    return dungeon.marks.filter(mark => markReached(dungeon, state, mark.letter, holds) !== null)
}

/** The party moved onto a square, facing as it was. */
export function placedParty(dungeon: StoredDungeon, state: DungeonWalkState, square: SquarePlace, sight = DEFAULT_SIGHT): DungeonWalkState {
    return withArrival(dungeon, { ...state, square }, sight)
}

/** Whether a once mark already played on this square. */
export function hasPlayed(state: DungeonWalkState, square: SquarePlace): boolean {
    return (state.played ?? []).includes(squarePlaceText(square))
}

/** The party once a once mark played on a square. */
export function withPlayed(state: DungeonWalkState, square: SquarePlace): DungeonWalkState {
    return hasPlayed(state, square) ? state : { ...state, played: [...state.played ?? [], squarePlaceText(square)] }
}

/** The party arrived on its square: it sees from there, and a named square names the place from there on. */
function withArrival(dungeon: StoredDungeon, state: DungeonWalkState, sight: number): DungeonWalkState {
    const mark = dungeonSquare(dungeon, state.square).mark

    return withSightSeen(dungeon, mark?.named === undefined ? state : { ...state, area: mark.letter }, sight)
}

/**
 * What the party sees from its square: up to `sight` squares ahead (`dungeonSight`) and the squares on either side
 * of each, as far as rock or a shut door, which are seen but hide what lies behind. With no sight, its own square
 * and those beside it.
 */
export function withSightSeen(dungeon: StoredDungeon, state: DungeonWalkState, sight: number): DungeonWalkState {
    const marks = marksByLetter(dungeon)
    const columns = mapColumns(dungeon)
    const seen: SquarePlace[] = []

    for (let distance = 0; distance <= sight; distance++) {
        const ahead = squareToward(state.square, state.facing, distance)

        seen.push(ahead, squareToward(ahead, turnedFacing(state.facing, false)), squareToward(ahead, turnedFacing(state.facing, true)))
        const kind = dungeonSquare(dungeon, ahead, marks).kind
        const isShut = kind === 'rock' || (kind === 'door' && !(state.opened ?? []).includes(squarePlaceText(ahead)))

        if (distance > 0 && isShut) {
            break
        }
    }
    const indices = seen
        .filter(place => place.column >= 1 && place.row >= 1 && place.column <= columns && place.row <= dungeon.rows.length)
        .map(place => (place.row - 1) * columns + place.column - 1)

    return { ...state, seen: withSquaresSeen(state.seen, indices) }
}

/** Six squares a character, as the seen squares are written: short for a large dungeon, and safe in JSON and file names. */
const SEEN_DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const SQUARES_PER_DIGIT = 6

/** Whether a seen text holds a square, by its index row by row from 0. */
export function isSquareSeen(seen: string, index: number): boolean {
    const digit = SEEN_DIGITS.indexOf(seen.charAt(Math.floor(index / SQUARES_PER_DIGIT)))

    return digit > 0 && (digit & (1 << (index % SQUARES_PER_DIGIT))) !== 0
}

/** A seen text with more squares in it, by their indices row by row from 0. */
export function withSquaresSeen(seen: string, indices: readonly number[]): string {
    const digits = Array.from(seen, character => Math.max(0, SEEN_DIGITS.indexOf(character)))

    for (const index of indices) {
        const at = Math.floor(index / SQUARES_PER_DIGIT)

        while (digits.length <= at) {
            digits.push(0)
        }
        digits[at] = (digits[at] ?? 0) | (1 << (index % SQUARES_PER_DIGIT))
    }
    return digits.map(digit => SEEN_DIGITS.charAt(digit)).join('')
}

/** The indices of the squares a seen text holds, row by row from 0. */
function seenIndices(seen: string): number[] {
    return Array.from(seen).flatMap((character, digitIndex) => {
        const digit = Math.max(0, SEEN_DIGITS.indexOf(character))

        return Array.from({ length: SQUARES_PER_DIGIT }, (_, bit) => bit)
            .filter(bit => (digit & (1 << bit)) !== 0)
            .map(bit => digitIndex * SQUARES_PER_DIGIT + bit)
    })
}

/**
 * A seen text counted on a map `fromColumns` wide, holding the same squares, by row and column, on a map `toColumns`
 * wide: squares past the new edge are left out.
 */
export function seenOnWidth(seen: string, fromColumns: number, toColumns: number): string {
    if (fromColumns === toColumns) {
        return seen
    }
    const indices = seenIndices(seen).flatMap(index => {
        const column = index % fromColumns

        return column < toColumns ? [Math.floor(index / fromColumns) * toColumns + column] : []
    })

    return withSquaresSeen('', indices)
}

/** Whether a text is one `withSquaresSeen` writes, as a save may hold it. */
export function isSeenText(text: string): boolean {
    return Array.from(text).every(character => SEEN_DIGITS.includes(character))
}
