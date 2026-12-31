import { dungeonSquare, marksByLetter, squareIndex, squarePlaceText, squaresMarked, type SquarePlace } from '../format/dungeons'
import { required } from '../shared/required'
import { DARK_REACH, DEFAULT_SIGHT } from '../format/wallSets'
import { WALK_FACINGS, type DungeonMark, type StoredCondition, type StoredDungeon, type StoredWalk, type WalkFacing } from '../format/storyFormat'

/** What the player asks of the party during a walk. Stepping back is a step like any other, never an undo. */
export type WalkCommand = 'forward' | 'back' | 'turnLeft' | 'turnRight'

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
    /** The squares seen so far, for the dungeon map: their indices as `withSquaresSeen` writes them, row by row. */
    seen: string
    /** The squares whose `once` mark has played. */
    played?: readonly string[]
    /** The doors opened, which stay open. */
    opened?: readonly string[]
    /** The walk the party is in, while it is in the dungeon. Absent once it left by a way out. */
    walkId?: string
    /** The letter of the last named square the party stepped onto, whose name players read as the place's (`placeNameOf`). */
    area?: string
    /** The line the last `[observe]`, or a square, said on pages of its own, which a playthrough saved on one of them says again as it resumes. */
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
    const marks = marksByLetter(dungeon)
    const target = squareToward(state.square, state.facing, command === 'forward' ? 1 : -1)
    const square = dungeonSquare(dungeon, target, marks)
    const targetText = squarePlaceText(target)

    if (square.kind === 'rock') {
        return { outcome: 'bumped', state, target }
    }

    if (square.kind === 'door' && !(state.opened ?? []).includes(targetText)) {
        const mark = square.mark

        if (mark !== null && isLocked(mark)) {
            return { outcome: 'locked', state, target }
        }
        return { outcome: 'opened', state: withSightSeen(dungeon, { ...state, opened: [...state.opened ?? [], targetText] }, sight, marks), target }
    }
    return { outcome: 'stepped', state: withArrival(dungeon, { ...state, square: target }, sight, marks), target }
}

/** Whether a door holds: it is locked until a condition that does not hold yet. */
export function isLockedDoor(mark: DungeonMark, holds: (condition: StoredCondition) => boolean): boolean {
    return mark.door?.lockedUntil !== undefined && !holds(mark.door.lockedUntil)
}

/** The character whose picture stands in a mark's squares, `show barrel`: null when it shows none, or while its `only if` does not hold. */
export function standingCharacter(mark: DungeonMark, holds: (condition: StoredCondition) => boolean): string | null {
    return mark.showCharacterId !== undefined && holdsIfAny(mark.showCondition, holds) ? mark.showCharacterId : null
}

/**
 * What arriving on a square does: play a scene, say a line in the box under the view, or leave the dungeon by its way
 * out, the decision taking this value. `once` marks the square played, so that its mark does it the first time only.
 */
export type Arrival =
    | { type: 'scene'; sceneId: string; square: SquarePlace; once: boolean }
    | { type: 'line'; line: Readonly<Record<string, string>>; square: SquarePlace; once: boolean }
    | { type: 'wayOut'; valueId: string }

/** What a mark or every step plays on a square: a scene or a line. */
export type PlayedArrival = Exclude<Arrival, { type: 'wayOut' }>

/** What a mark or every step plays: its scene, else its line. Null when it gives neither. */
function playedArrival(
    played: { sceneId?: string; line?: Readonly<Record<string, string>> },
    square: SquarePlace,
    once: boolean,
): PlayedArrival | null {
    return played.sceneId !== undefined ? { type: 'scene', sceneId: played.sceneId, square, once }
        : played.line === undefined ? null : { type: 'line', line: played.line, square, once }
}

/** Whether a condition holds, when there is one. */
function holdsIfAny(condition: StoredCondition | undefined, holds: (condition: StoredCondition) => boolean): boolean {
    return condition === undefined || holds(condition)
}

/** Whether a once mark already played on a square, and so does nothing more there. */
function isPlayedOut(mark: DungeonMark, state: DungeonWalkState, square: SquarePlace): boolean {
    return mark.once === true && hasPlayed(state, square)
}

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
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): Arrival | null {
    const mark = dungeonSquare(dungeon, square, marks).mark

    if (mark === null || !holdsIfAny(mark.condition, holds)) {
        return null
    }

    if (!isBump && mark.wayOutValueId !== undefined) {
        return { type: 'wayOut', valueId: mark.wayOutValueId }
    }

    // A mark played only when observed plays nothing on arrival: `observedAt` plays it.
    if ((mark.door !== undefined) !== isBump || isPlayedOut(mark, state, square) || mark.observed === true) {
        return null
    }
    return playedArrival(mark, square, mark.once === true)
}

/**
 * What observing the party's square does, `[observe]`: the scene or the line of a mark there played only when observed,
 * while its condition holds, a once mark's the first time only; or that of a mark played also when observed, each time,
 * its condition and `once` telling only of arrivals. Null when there is nothing to observe.
 */
export function observedAt(dungeon: StoredDungeon, state: DungeonWalkState, holds: (condition: StoredCondition) => boolean): PlayedArrival | null {
    const mark = dungeonSquare(dungeon, state.square).mark

    if (mark?.alsoObserved === true) {
        return playedArrival(mark, state.square, mark.once === true)
    }

    if (mark?.observed !== true || !holdsIfAny(mark.condition, holds) || isPlayedOut(mark, state, state.square)) {
        return null
    }
    return playedArrival(mark, state.square, mark.once === true)
}

/**
 * What a step does once the square stepped onto did nothing of its own: the dungeon's every step plays its scene or
 * says its line, while its condition holds. Null when it does neither.
 */
export function everyStepArrival(
    dungeon: StoredDungeon,
    square: SquarePlace,
    holds: (condition: StoredCondition) => boolean,
): PlayedArrival | null {
    const everyStep = dungeon.everyStep

    return everyStep === undefined || !holdsIfAny(everyStep.condition, holds) ? null : playedArrival(everyStep, square, false)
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
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): { square: SquarePlace; arrival: Arrival; isBump: boolean } | null {
    const mark = marks.get(letter)
    const isBump = mark?.door !== undefined

    for (const square of squaresMarked(dungeon, letter)) {
        const arrival = isBump && !isLockedDoor(required(mark), holds) ? null : arrivalAt(dungeon, state, square, holds, isBump, marks)

        if (arrival !== null && arrival.type !== 'line') {
            return { square, arrival, isBump }
        }
    }
    return null
}

/** The marks a search may send the party to, as `markReached` finds them. */
export function marksOffered(dungeon: StoredDungeon, state: DungeonWalkState, holds: (condition: StoredCondition) => boolean): DungeonMark[] {
    const marks = marksByLetter(dungeon)

    return dungeon.marks.filter(mark => markReached(dungeon, state, mark.letter, holds, marks) !== null)
}

/** The party moved onto a square, facing as it was. */
export function placedParty(dungeon: StoredDungeon, state: DungeonWalkState, square: SquarePlace, sight = DEFAULT_SIGHT): DungeonWalkState {
    return withArrival(dungeon, { ...state, square }, sight)
}

/** Whether a once mark already played on this square. */
function hasPlayed(state: DungeonWalkState, square: SquarePlace): boolean {
    return (state.played ?? []).includes(squarePlaceText(square))
}

/** The party once a once mark played on a square. */
export function withPlayed(state: DungeonWalkState, square: SquarePlace): DungeonWalkState {
    return hasPlayed(state, square) ? state : { ...state, played: [...state.played ?? [], squarePlaceText(square)] }
}

/** The party arrived on its square: it sees from there, and a named square names the place from there on. */
function withArrival(
    dungeon: StoredDungeon,
    state: DungeonWalkState,
    sight: number,
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): DungeonWalkState {
    const mark = dungeonSquare(dungeon, state.square, marks).mark

    return withSightSeen(dungeon, mark?.named === undefined ? state : { ...state, area: mark.letter }, sight, marks)
}

/** What a square shows the party looking along a lane: rock as a wall, a door it has not opened, or open floor. */
export type SquareSight = 'wall' | 'door' | 'open'

/** What a square shows the party, `opened` holding the doors it opened as authors write squares, `4,2`. */
export function squareSight(
    dungeon: StoredDungeon,
    place: SquarePlace,
    opened: ReadonlySet<string>,
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): SquareSight {
    const kind = dungeonSquare(dungeon, place, marks).kind

    return kind === 'rock' ? 'wall' : kind === 'door' && !opened.has(squarePlaceText(place)) ? 'door' : 'open'
}

/**
 * What the party sees from its square: up to `sight` squares ahead (`squaresMadeOut`) and the squares on either
 * side of each, as far as rock or a shut door, which are seen but hide what lies behind. With no sight, the party makes
 * out the walls and shut doors within reach, ahead and on either side: an open square there stays unseen in the dark.
 */
export function withSightSeen(
    dungeon: StoredDungeon,
    state: DungeonWalkState,
    sight: number,
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): DungeonWalkState {
    const opened = new Set(state.opened ?? [])
    const leftFacing = turnedFacing(state.facing, false)
    const rightFacing = turnedFacing(state.facing, true)
    const seen: SquarePlace[] = []

    if (sight === 0) {
        seen.push(...[state.facing, leftFacing, rightFacing]
            .map(facing => squareToward(state.square, facing, DARK_REACH))
            .filter(place => squareSight(dungeon, place, opened, marks) !== 'open'))
    }

    for (let distance = 0; distance <= sight; distance++) {
        const ahead = squareToward(state.square, state.facing, distance)

        seen.push(ahead)

        if (sight > 0) {
            seen.push(squareToward(ahead, leftFacing), squareToward(ahead, rightFacing))
        }

        if (distance > 0 && squareSight(dungeon, ahead, opened, marks) !== 'open') {
            break
        }
    }
    const indices = seen.flatMap(place => {
        const index = squareIndex(dungeon, place)

        return index === null ? [] : [index]
    })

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

/** Whether the party has seen a square of a dungeon: never one off its map. */
export function isPlaceSeen(dungeon: StoredDungeon, seen: string, place: SquarePlace): boolean {
    const index = squareIndex(dungeon, place)

    return index !== null && isSquareSeen(seen, index)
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
