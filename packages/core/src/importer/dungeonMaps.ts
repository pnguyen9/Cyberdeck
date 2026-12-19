import { isMapCharacter, isMarkLetter, lettersDrawn, mapRowSquares, squareKind, squarePlaceText } from '../format/dungeons'
import { normalizeName } from '../format/names'
import type { DungeonDeclaration, ImportProblem, MarkSentence } from './importTypes'

/** The line closing a map. */
const MAP_END = /^\[\s*end\s*\]$/i

/**
 * A line of an open map: a row of squares, or `[end]`. Gives the dungeon while it stays open, null once
 * closed. A row holding a character no map draws is reported, at its first such character.
 */
export function readMapLine(dungeon: DungeonDeclaration, line: string, lineNumber: number, problems: ImportProblem[]): DungeonDeclaration | null {
    if (MAP_END.test(line)) {
        return null
    }
    const squares = mapRowSquares(line)
    const unknown = Array.from(squares).find(character => !isMapCharacter(character))

    if (unknown !== undefined) {
        problems.push({ severity: 'error', code: 'unknownSquare', line: lineNumber, subject: unknown })
    }
    dungeon.rows.push({ sourceLine: lineNumber, squares })
    return dungeon
}

/** What is wrong with the dungeons of a text once all of it is read: `unclosed` is a map still open at its end. */
export function dungeonProblems(dungeons: readonly DungeonDeclaration[], unclosed: DungeonDeclaration | null): ImportProblem[] {
    const problems: ImportProblem[] = unclosed === null
        ? []
        : [{ severity: 'error', code: 'unclosedDungeon', line: unclosed.sourceLine, subject: unclosed.name }]

    dungeons.forEach((dungeon, index) => {
        if (dungeons.slice(0, index).some(other => normalizeName(other.name) === normalizeName(dungeon.name))) {
            problems.push({ severity: 'error', code: 'duplicateDungeon', line: dungeon.sourceLine, subject: dungeon.name })
        }
        problems.push(...mapProblems(dungeon))
    })
    return problems
}

function mapProblems(dungeon: DungeonDeclaration): ImportProblem[] {
    const [firstRow] = dungeon.rows

    if (firstRow === undefined) {
        return [{ severity: 'error', code: 'emptyDungeon', line: dungeon.sourceLine, subject: dungeon.name }]
    }
    const ragged = dungeon.rows.find(row => row.squares.length !== firstRow.squares.length)
    const problems = markProblems(dungeon)

    if (ragged !== undefined) {
        return [{ severity: 'error', code: 'raggedDungeon', line: ragged.sourceLine, subject: dungeon.name }, ...problems]
    }
    return [...problems, ...layoutProblems(dungeon)]
}

/** Letters said and not drawn, or said twice; and a dungeon with no way out. A letter drawn and not said is a start square. */
function markProblems(dungeon: DungeonDeclaration): ImportProblem[] {
    const drawn = new Set(lettersDrawn(dungeon.rows.map(row => row.squares)))
    const said = new Set<string>()
    const problems: ImportProblem[] = dungeon.marks.flatMap((mark): ImportProblem[] => {
        const code = said.has(mark.letter) ? 'markSaidTwice' : drawn.has(mark.letter) ? null : 'markNotDrawn'

        said.add(mark.letter)
        return code === null ? [] : [{ severity: 'error', code, line: mark.sourceLine, subject: mark.letter }]
    })
    const wayOut = dungeon.marks.some(mark => mark.wayOut !== undefined)
        ? []
        : [{ severity: 'warning', code: 'noWayOut', line: dungeon.sourceLine, subject: dungeon.name } satisfies ImportProblem]

    return [...problems, ...wayOut]
}

/** A map whose rows are all as long, read square by square from 0 at the top left. */
class MapLayout {
    private readonly marks: ReadonlyMap<string, MarkSentence>

    constructor(private readonly dungeon: DungeonDeclaration) {
        this.marks = new Map(dungeon.marks.map(mark => [mark.letter, mark]))
    }

    get columns(): number {
        return this.dungeon.rows[0]?.squares.length ?? 0
    }

    get rows(): number {
        return this.dungeon.rows.length
    }

    character(column: number, row: number): string {
        return this.dungeon.rows[row]?.squares[column] ?? ''
    }

    mark(column: number, row: number): MarkSentence | null {
        return this.marks.get(this.character(column, row)) ?? null
    }

    isOpen(column: number, row: number): boolean {
        return squareKind(this.character(column, row), this.mark(column, row)) !== 'rock'
    }

    isDoor(column: number, row: number): boolean {
        return squareKind(this.character(column, row), this.mark(column, row)) === 'door'
    }

    lineOf(row: number): number {
        return this.dungeon.rows[row]?.sourceLine ?? this.dungeon.sourceLine
    }

    /** Each open square's region, by `column,row`: squares sharing a region reach each other, locked doors passed. */
    regions(): Map<string, number> {
        const regions = new Map<string, number>()
        let region = 0

        for (let row = 0; row < this.rows; row++) {
            for (let column = 0; column < this.columns; column++) {
                if (this.isOpen(column, row) && !regions.has(`${String(column)},${String(row)}`)) {
                    this.fill(column, row, region++, regions)
                }
            }
        }
        return regions
    }

    private fill(column: number, row: number, region: number, regions: Map<string, number>) {
        const waiting = [[column, row] as const]

        for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
            const [atColumn, atRow] = next
            const key = `${String(atColumn)},${String(atRow)}`

            if (!regions.has(key) && this.isOpen(atColumn, atRow)) {
                regions.set(key, region)
                waiting.push([atColumn - 1, atRow], [atColumn + 1, atRow], [atColumn, atRow - 1], [atColumn, atRow + 1])
            }
        }
    }
}

/** Doors with no open square on both sides, ways out no marked square leads to, and views from no floor. */
function layoutProblems(dungeon: DungeonDeclaration): ImportProblem[] {
    const layout = new MapLayout(dungeon)
    const problems: ImportProblem[] = []

    for (let row = 0; row < layout.rows; row++) {
        for (let column = 0; column < layout.columns; column++) {
            const isBetween = (layout.isOpen(column - 1, row) && layout.isOpen(column + 1, row))
                || (layout.isOpen(column, row - 1) && layout.isOpen(column, row + 1))

            if (layout.isDoor(column, row) && !isBetween) {
                const subject = squarePlaceText({ column: column + 1, row: row + 1 })

                problems.push({ severity: 'warning', code: 'doorNotBetweenFloors', line: layout.lineOf(row), subject })
            }
        }
    }
    return [...problems, ...unreachableWaysOut(layout, dungeon), ...viewsOffFloor(layout, dungeon)]
}

/** Views from a square the party never stands on: rock, a door, or beyond the map. */
function viewsOffFloor(layout: MapLayout, dungeon: DungeonDeclaration): ImportProblem[] {
    return dungeon.views.filter(view => {
        const [column = 0, row = 0] = view.square.split(',').map(Number)

        return !layout.isOpen(column - 1, row - 1) || layout.isDoor(column - 1, row - 1)
    })
        .map((view): ImportProblem => ({ severity: 'warning', code: 'viewNotOnFloor', line: view.sourceLine, subject: view.square }))
}

/**
 * A walk starts on a marked square: a way out is out of reach when no square of its region bears a
 * letter other than a way out's.
 */
function unreachableWaysOut(layout: MapLayout, dungeon: DungeonDeclaration): ImportProblem[] {
    const regions = layout.regions()
    const regionsOf = (isWanted: (mark: MarkSentence | null) => boolean) => {
        const found = new Set<number>()

        for (const [key, region] of regions) {
            const [column = 0, row = 0] = key.split(',').map(Number)

            if (isMarkLetter(layout.character(column, row)) && isWanted(layout.mark(column, row))) {
                found.add(region)
            }
        }
        return found
    }
    const startRegions = regionsOf(mark => mark?.wayOut === undefined)

    return dungeon.marks.filter(wayOut => {
        const wayOutRegions = wayOut.wayOut === undefined ? [] : [...regionsOf(mark => mark?.letter === wayOut.letter)]

        // A letter drawn nowhere is reported as such.
        return wayOutRegions.length > 0 && !wayOutRegions.some(region => startRegions.has(region))
    })
        .map((wayOut): ImportProblem => ({ severity: 'warning', code: 'wayOutUnreachable', line: wayOut.sourceLine, subject: wayOut.letter }))
}
