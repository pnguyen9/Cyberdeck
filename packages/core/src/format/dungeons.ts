import type { Character } from './stageFormat'
import { flattenStoredNodes } from './storyNodes'
import {
    DUNGEON_SOUND_KINDS,
    type ChapterDocument,
    type DungeonMark,
    type DungeonSoundKind,
    type ProjectDocument,
    type StoredCondition,
    type StoredDungeon,
    type StoredWalk,
    type WalkFacing,
} from './storyFormat'

/**
 * Dungeons as drawn, `[dungeon: Undercroft]` … `[end]`: one character per square, spaces between them
 * allowed, so that a map keeps its proportions in any font.
 */

/** The characters of a map but the capital letters of marks. */
export const DUNGEON_CHARACTERS = { rock: '#', floor: '.', door: '+' } as const

/** What a square is to the party walking: something to bump into, somewhere to stand, or a door to open. */
export type SquareKind = 'rock' | 'floor' | 'door'

/** A square as a walk reads it: its kind, and the mark of its letter when it has one. */
export interface DungeonSquare {
    kind: SquareKind
    mark: DungeonMark | null
}

/** A square named by column and row, both counted from 1 at the top left, as authors write `4,2`. */
export interface SquarePlace {
    column: number
    row: number
}

const ROCK: DungeonSquare = { kind: 'rock', mark: null }

/** The project's dungeons. None before 3.13. */
export function dungeonsOf(project: ProjectDocument): readonly StoredDungeon[] {
    return project.dungeons ?? []
}

/** A capital letter, which marks a square on a map: one UTF-16 unit, so that a row is indexed by column. */
export function isMarkLetter(character: string): boolean {
    return character.length === 1 && /^\p{Lu}$/u.test(character)
}

/** Whether a character may be drawn on a map. */
export function isMapCharacter(character: string): boolean {
    return Object.values(DUNGEON_CHARACTERS).some(drawn => drawn === character) || isMarkLetter(character)
}

/** A row as written, its spaces left out: `# S . #` is `#S.#`. */
export function mapRowSquares(written: string): string {
    return written.replace(/\s+/g, '')
}

/** A row as the export writes it, a space between squares: `#S.#` is `# S . #`. */
export function mapRowText(squares: string): string {
    return Array.from(squares).join(' ')
}

/**
 * The kind of a character drawn: a letter is floor, unless its mark makes it a door; a letter no sentence
 * describes is floor too, a square a walk starts on. Anything unknown is rock.
 */
export function squareKind(character: string, mark: { readonly door?: unknown } | null): SquareKind {
    if (mark !== null) {
        return mark.door === undefined ? 'floor' : 'door'
    }
    return character === DUNGEON_CHARACTERS.floor || isMarkLetter(character) ? 'floor' : character === DUNGEON_CHARACTERS.door ? 'door' : 'rock'
}

/**
 * The square at a place: rock beyond the map. `marksByLetter` is `marksByLetter(dungeon)`, made once per
 * dungeon by a walk reading many squares.
 */
export function dungeonSquare(
    dungeon: StoredDungeon,
    place: SquarePlace,
    marks: ReadonlyMap<string, DungeonMark> = marksByLetter(dungeon),
): DungeonSquare {
    const character = dungeon.rows[place.row - 1]?.[place.column - 1]

    if (character === undefined) {
        return ROCK
    }
    const mark = marks.get(character) ?? null

    return { kind: squareKind(character, mark), mark }
}

/**
 * Whether the party may stand on a square written as authors write it, `6,2`, of a map drawn with these rows, the
 * letters of `doorLetters` being doors.
 */
export function isFloorSquare(rows: readonly string[], doorLetters: readonly string[], square: string): boolean {
    const [column = 0, row = 0] = square.split(',').map(Number)
    const character = rows[row - 1]?.[column - 1]

    return character !== undefined && squareKind(character, doorLetters.includes(character) ? { door: true } : null) === 'floor'
}

/** The dungeon's marks by their letter. */
export function marksByLetter(dungeon: StoredDungeon): ReadonlyMap<string, DungeonMark> {
    return new Map(dungeon.marks.map(mark => [mark.letter, mark]))
}

/** The letters a map is drawn with, each once, in reading order. */
export function lettersDrawn(rows: readonly string[]): string[] {
    return [...new Set(rows.flatMap(row => Array.from(row).filter(isMarkLetter)))]
}

/** Every square drawn with a letter, top row first, left to right. */
export function squaresMarked(dungeon: StoredDungeon, letter: string): SquarePlace[] {
    return dungeon.rows.flatMap((row, rowIndex) =>
        Array.from(row).flatMap((character, columnIndex) => character === letter ? [{ column: columnIndex + 1, row: rowIndex + 1 }] : []))
}

/** How many squares wide a dungeon's map is, which the seen squares are counted along. */
export function mapColumns(dungeon: StoredDungeon): number {
    return dungeon.rows[0]?.length ?? 0
}

/** A square's index on the map, row by row from 0, as the seen squares count them: null off the map. */
export function squareIndex(dungeon: StoredDungeon, place: SquarePlace): number | null {
    const columns = mapColumns(dungeon)
    const isOnMap = place.column >= 1 && place.row >= 1 && place.column <= columns && place.row <= dungeon.rows.length

    return isOnMap ? (place.row - 1) * columns + place.column - 1 : null
}

/** The place as authors write it: `4,2`. */
export function squarePlaceText(place: SquarePlace): string {
    return `${String(place.column)},${String(place.row)}`
}

/** The background drawn for what the party sees from a square, facing one way: `[view: …]`. Null when the author drew none. */
export function viewOf(dungeon: StoredDungeon, place: SquarePlace, facing: WalkFacing): string | null {
    const square = squarePlaceText(place)

    return dungeon.views?.find(view => view.square === square && view.facing === facing)?.backgroundId ?? null
}

/**
 * A picture a dungeon is drawn with: a view drawn for a square and facing, a background of the project; a piece of
 * its wall set, a picture of the set's character (`front 1`); or what stands in the squares of a mark, the one
 * picture of the character it shows. Every kind of picture a dungeon draws with is one of these, so that Cast &
 * files lists it and nothing leaves it unused.
 */
export type DungeonPicture =
    | { kind: 'view'; backgroundId: string; square: string; facing: WalkFacing }
    | { kind: 'piece'; characterId: string; expressionId: string; wallSet: string; piece: string }
    | { kind: 'standing'; characterId: string; expressionId: string; letter: string }

/**
 * The pictures a dungeon is drawn with, `characters` the project's: its views in the order its sentences give them,
 * the pieces its wall set holds, then what stands in its marked squares.
 */
export function dungeonPictures(dungeon: StoredDungeon, characters: readonly Character[]): DungeonPicture[] {
    const characterOf = (characterId: string | undefined) => characters.find(character => character.id === characterId)
    const picturesOf = (character: Character | undefined, picture: (expressionId: string, name: string) => DungeonPicture) =>
        (character?.expressions ?? []).map(expression => picture(expression.id, expression.name))
    const wallSet = characterOf(dungeon.wallSetId)

    return [
        ...(dungeon.views ?? []).map((view): DungeonPicture => ({ kind: 'view', backgroundId: view.backgroundId, square: view.square, facing: view.facing })),
        ...picturesOf(wallSet, (expressionId, piece) =>
            ({ kind: 'piece', characterId: wallSet?.id ?? '', expressionId, wallSet: wallSet?.name ?? '', piece })),
        ...dungeon.marks.flatMap(mark => {
            const shown = characterOf(mark.showCharacterId)

            return picturesOf(shown, expressionId => ({ kind: 'standing', characterId: shown?.id ?? '', expressionId, letter: mark.letter }))
        }),
    ]
}

/** The scenes a dungeon plays as the party walks it: its marks', then its every step's. */
export function dungeonSceneIds(dungeon: StoredDungeon): string[] {
    return [...dungeon.marks, ...dungeon.everyStep === undefined ? [] : [dungeon.everyStep]].flatMap(playing => playing.sceneId ?? [])
}

/** The scenes a walk may play: its dungeon's, then its Menu button's. */
export function walkSceneIds(walk: StoredWalk, dungeons: readonly StoredDungeon[]): string[] {
    const dungeon = dungeons.find(candidate => candidate.id === walk.dungeonId)

    return [...dungeon === undefined ? [] : dungeonSceneIds(dungeon), ...walk.menuSceneId === undefined ? [] : [walk.menuSceneId]]
}

/** What a mark tests: the condition it plays under, its door's lock, and the one its picture stands under. */
export function conditionsOfMark(mark: DungeonMark): StoredCondition[] {
    return [mark.condition, mark.door?.lockedUntil, mark.showCondition].filter(condition => condition !== undefined)
}

/** What a dungeon's marks and every step test: each mark's conditions, the condition a step plays under. */
export function markConditions(dungeon: StoredDungeon): StoredCondition[] {
    return [...dungeon.marks.flatMap(conditionsOfMark), dungeon.everyStep?.condition].filter(condition => condition !== undefined)
}

/** The project's sounds a dungeon plays in place of the engine's own, by the moment: `[step sound: footstep]`. */
export function dungeonSounds(dungeon: StoredDungeon): { kind: DungeonSoundKind; soundId: string }[] {
    return DUNGEON_SOUND_KINDS.flatMap(kind => {
        const soundId = dungeon.sounds?.[kind]

        return soundId === undefined ? [] : [{ kind, soundId }]
    })
}

/** The values `[stop walking: Fled]` gives in the documents, each once: every dungeon's decision may take them. */
export function stopWalkingValues(documents: readonly Pick<ChapterDocument, 'nodes'>[]): string[] {
    const values = documents.flatMap(document => flattenStoredNodes(document.nodes)).flatMap(node => node.type === 'stopWalking' ? [node.value] : [])

    return [...new Set(values)]
}
