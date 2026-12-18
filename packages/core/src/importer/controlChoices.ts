import { normalizeName } from '../format/names'
import { MAXIMUM_GRID } from '../format/storyFormat'
import { required } from '../shared/required'
import type { ControlContext, ControlHandler, WrittenControl } from './controlContext'
import type { GridNode } from './importTypes'
import { readChoiceHeading } from './readControl'

const GRID_PATTERN = /^(.+?)\s+grid\s+(\d{1,2}|\{[^{}]+\})\s*[×x*]\s*(\d{1,2}|\{[^{}]+\})\s+from\s+(.+?)(?:\s+with\s+(.+))?$/i

/** `, marking Flag` at the end of a grid: a second way to pick a tile, which gives its number to another counter. */
const GRID_MARKING = /(?:,\s*|\s+)marking\s+(\S.*)$/i

/** A grid's columns or rows: a number up to `largest`, or a counter in braces. Null for anything else. */
function gridSize(written: string | undefined, largest: number): number | string | null {
    if (written === undefined) {
        return null
    }

    if (written.startsWith('{')) {
        return written.slice(1, -1).trim()
    }
    return Number(written) >= 1 && Number(written) <= largest ? Number(written) : null
}

/**
 * `[choice: Cell grid 4 × 4 from Shown with tile]`: a grid of picture buttons, no options written.
 * Null when the text is no grid at all, `invalid` when it names one wrongly.
 */
function readGrid(text: string, line: number): GridNode | 'invalid' | null {
    const marking = GRID_MARKING.exec(text.trim())
    const gridText = marking === null ? text.trim() : text.trim().slice(0, marking.index).trim()
    const grid = GRID_PATTERN.exec(gridText)

    if (grid === null && !/\sgrid\s/i.test(` ${text} `)) {
        return null
    }
    const columns = gridSize(grid?.[2], MAXIMUM_GRID.columns)
    const rows = gridSize(grid?.[3], MAXIMUM_GRID.rows)

    if (grid === null || columns === null || rows === null) {
        return 'invalid'
    }
    return {
        type: 'grid',
        sourceLine: line,
        counter: required(grid[1]).trim(),
        columns,
        rows,
        list: required(grid[4]).trim(),
        character: grid[5]?.trim() ?? null,
        ...(marking === null ? {} : { marking: required(marking[1]).trim() }),
    }
}

function readChoice({ text, line }: WrittenControl, context: ControlContext) {
    if (text === '') {
        context.addProblem('error', 'missingDecisionName', line)
        return
    }
    const grid = readGrid(text, line)

    if (grid === 'invalid') {
        context.addProblem('error', 'invalidGrid', line, text)
        return
    }

    if (grid !== null) {
        context.addNodeAfterStage(grid)
        context.awaitCaption(grid)
        return
    }
    context.flushPendingDirectives()
    const heading = readChoiceHeading(text, name => context.isValueKnown(normalizeName(name)))

    context.openChoice({
        type: 'choice',
        sourceLine: line,
        decision: heading.decision,
        options: [],
        ...(heading.timeLimitMs === null ? {} : { timeLimitMs: heading.timeLimitMs }),
        ...(heading.below ? { below: true as const } : {}),
    })
}

/** Directives opening a choice or a grid, and `[timeout]`, which belongs on an option's line. */
export const CHOICE_HANDLERS: Readonly<Record<string, ControlHandler>> = {
    choice: readChoice,
    timeout: ({ line }, context) => {
        context.addProblem('error', 'timeoutOutsideOption', line)
    },
}
