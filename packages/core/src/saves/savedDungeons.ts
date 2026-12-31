import { dungeonsOf, isMarkLetter, mapColumns, squarePlaceText, type SquarePlace } from '../format/dungeons'
import { normalizeName } from '../format/names'
import { WALK_FACINGS, type ProjectDocument, type WalkFacing } from '../format/storyFormat'
import { isSeenText, nearestOpenSquare, seenOnWidth, type DungeonStates, type DungeonWalkState } from '../runtime/dungeonWalk'
import { isRecord, isString } from '../shared/jsonValues'
import { isOneOf } from '../shared/isOneOf'

/** Where the party stands in a dungeon, as a save writes it: squares as authors write them, `4,2`. */
export interface SavedDungeon {
    square: string
    facing: WalkFacing
    /** The squares seen, as the walk writes them. */
    seen: string
    /** How many squares wide the map was, which `seen` is counted along: a map drawn wider or narrower since keeps them in place. */
    columns?: number
    played?: string[]
    opened?: string[]
    /** The walk the party is in, by identifier, while it is in the dungeon. */
    walk?: string
    /** The letter of the named square whose name players read as the place's. */
    area?: string
    /** The line the last `[observe]`, or a square, said on pages of its own, said again when the save resumes on one of them. */
    said?: string
}

/** Far more squares than a dungeon has: a save holding more played or opened is refused. */
const MAXIMUM_SAVED_SQUARES = 10_000
/** Far longer than a line a dungeon says: a save holding a longer one is refused. */
const MAXIMUM_SAID_LENGTH = 10_000
const SQUARE_TEXT = /^[1-9]\d{0,4},[1-9]\d{0,4}$/

/** The dungeons walked, by name, for a save. Dungeons the story no longer has are left out. */
export function savedDungeons(project: ProjectDocument, states: DungeonStates): Record<string, SavedDungeon> {
    return Object.fromEntries(dungeonsOf(project).flatMap(dungeon => {
        const state = states[dungeon.id]

        return state === undefined ? [] : [[dungeon.name, {
            square: squarePlaceText(state.square),
            facing: state.facing,
            seen: state.seen,
            columns: mapColumns(dungeon),
            ...(state.played === undefined ? {} : { played: [...state.played] }),
            ...(state.opened === undefined ? {} : { opened: [...state.opened] }),
            ...(state.walkId === undefined ? {} : { walk: state.walkId }),
            ...(state.area === undefined ? {} : { area: state.area }),
            ...(state.said === undefined ? {} : { said: state.said }),
        } satisfies SavedDungeon] as const]
    }))
}

/**
 * The dungeons of a save, by identifier, read through their names: those the story no longer has are left out. On a
 * map drawn again since, the party moves to the open square nearest the one saved if that one is open no more, and
 * the squares seen keep their places if the map's width changed.
 */
export function dungeonStatesFromSave(project: ProjectDocument, saved: Readonly<Record<string, SavedDungeon>>): DungeonStates {
    return Object.fromEntries(Object.entries(saved).flatMap(([name, dungeon]) => {
        const stored = dungeonsOf(project).find(candidate => normalizeName(candidate.name) === normalizeName(name))

        if (stored === undefined) {
            return []
        }
        const state: DungeonWalkState = {
            square: nearestOpenSquare(stored, squarePlaceOf(dungeon.square)),
            facing: dungeon.facing,
            seen: dungeon.columns === undefined ? dungeon.seen : seenOnWidth(dungeon.seen, dungeon.columns, mapColumns(stored)),
            ...(dungeon.played === undefined ? {} : { played: dungeon.played }),
            ...(dungeon.opened === undefined ? {} : { opened: dungeon.opened }),
            ...(dungeon.walk === undefined ? {} : { walkId: dungeon.walk }),
            ...(dungeon.area === undefined ? {} : { area: dungeon.area }),
            ...(dungeon.said === undefined ? {} : { said: dungeon.said }),
        }

        return [[stored.id, state] as const]
    }))
}

/** Whether a value is a map's width as a save writes it. */
function isColumnCount(value: unknown): boolean {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAXIMUM_SAVED_SQUARES
}

function squarePlaceOf(text: string): SquarePlace {
    const [column = 1, row = 1] = text.split(',').map(Number)

    return { column, row }
}

/** Whether a value read from a save holds dungeons as `savedDungeons` writes them. */
export function isSavedDungeons(value: unknown): boolean {
    const isSquares = (squares: unknown) => squares === undefined
        || (Array.isArray(squares) && squares.length <= MAXIMUM_SAVED_SQUARES && squares.every(square => isString(square) && SQUARE_TEXT.test(square)))

    return isRecord(value) && Object.values(value).every(dungeon => isRecord(dungeon)
        && isString(dungeon.square) && SQUARE_TEXT.test(dungeon.square)
        && isOneOf(WALK_FACINGS, dungeon.facing)
        && isString(dungeon.seen) && dungeon.seen.length <= MAXIMUM_SAVED_SQUARES && isSeenText(dungeon.seen)
        && (dungeon.columns === undefined || isColumnCount(dungeon.columns))
        && isSquares(dungeon.played) && isSquares(dungeon.opened)
        && (dungeon.walk === undefined || isString(dungeon.walk))
        && (dungeon.area === undefined || (isString(dungeon.area) && isMarkLetter(dungeon.area)))
        && (dungeon.said === undefined || (isString(dungeon.said) && dungeon.said.length <= MAXIMUM_SAID_LENGTH)))
}
