import { scaleOf } from '../format/counterNumbers'
import { normalizeName } from '../format/names'
import {
    MAXIMUM_GRID,
    type CardRow,
    type StoredAsk,
    type StoredAskCode,
    type StoredAskNumber,
    type StoredChoice,
    type StoredChoiceOption,
    type StoredGrid,
    type StoredNode,
} from '../format/storyFormat'
import { textPages } from '../format/textPages'
import { withValues, type ValueOf } from '../format/textValues'
import { required } from '../shared/required'
import { pagesSaying } from './observedPages'
import type { PlayerSnapshot, PlayerStep } from './playerSnapshot'
import type { PlaythroughHeld, PlaythroughValues } from './playthroughValues'
import type { CardOffered } from './foeCards'

/** A node where the player is asked something: a choice, a name, a number, a code, a place of a grid. */
export type QuestionNode = StoredChoice | StoredAsk | StoredGrid | StoredAskNumber | StoredAskCode

const QUESTION_NODE_TYPES: ReadonlySet<StoredNode['type']> = new Set(['choice', 'ask', 'grid', 'askNumber', 'askCode'])

export function isQuestionNode(node: StoredNode): node is QuestionNode {
    return QUESTION_NODE_TYPES.has(node.type)
}

/**
 * The step a question stops at, as the player sees it now: its values in its text, its bounds and
 * sizes read from the counters. Null for a choice none of whose options holds, which is skipped.
 * `cards` are the cards a row shows now, by the names players read and the value picking each gives, which a choice on
 * cards offers.
 */
export function questionStep(
    values: PlaythroughValues,
    held: PlaythroughHeld,
    valueOf: () => ValueOf,
    node: QuestionNode,
    cards: (row: CardRow) => readonly CardOffered[] = () => [],
): PlayerStep | null {
    switch (node.type) {
        case 'choice':
            return choiceStep(values, held, valueOf, node, cards)
        case 'ask':
            return { type: 'ask', ask: node }
        case 'askCode':
            return { type: 'askCode', ask: node }
        case 'grid':
            return gridStep(values, held, valueOf, node)
        case 'askNumber': {
            const minimum = values.boundOf(held, node.minimum, node.counterId, 'up')
            const maximum = values.boundOf(held, node.maximum, node.counterId, 'down')

            return { type: 'askNumber', ask: node, minimum, maximum, proposed: within(node.defaultAmount, minimum, maximum) }
        }
    }
}

/**
 * The choice as offered: options whose condition does not hold are left out, and in a choice on cards, those whose
 * text names no card of its row, but for the one that cancels. A choice on cards with no option but those cancelling,
 * `[choice: Aim on foes]`, offers every card of its row, before them.
 */
function choiceStep(
    values: PlaythroughValues,
    held: PlaythroughHeld,
    valueOf: () => ValueOf,
    node: StoredChoice,
    cardsOf: (row: CardRow) => readonly CardOffered[],
): PlayerStep | null {
    const shownValueOf = valueOf()
    const offered = node.onCards === undefined ? [] : cardsOf(node.onCards)
    const cards = node.onCards === undefined ? null : new Set(offered.map(card => normalizeName(card.name)))
    const options: readonly StoredChoiceOption[] = node.onCards !== undefined && node.options.every(option => option.cancel === true)
        ? [...offered.map(card => ({ id: `${node.id}/${card.valueId}`, text: card.name, valueId: card.valueId, condition: null })), ...node.options]
        : node.options
    const shown = options
        .filter(option => option.condition === null || values.holds(held, option.condition))
        .map(option => option.text.includes('{') ? { ...option, text: withValues(option.text, shownValueOf) } : option)
        .filter(option => cards === null || option.cancel === true || cards.has(normalizeName(option.text)))

    if (shown.length === 0) {
        return null
    }
    const isUnchanged = shown.length === node.options.length && shown.every((option, index) => option === node.options[index])

    return { type: 'choice', choice: isUnchanged ? node : { ...node, options: shown } }
}

/** The grid with each place's value. A size given by counters, `grid {Columns} × {Rows}`, is read now, within what a grid may be. */
function gridStep(values: PlaythroughValues, held: PlaythroughHeld, valueOf: () => ValueOf, node: StoredGrid): PlayerStep {
    const sized = (counterId: string | undefined, written: number, largest: number) => counterId === undefined
        ? written
        : within(values.wholeCountOf(held, counterId), 1, largest)
    const grid = {
        ...node,
        columns: sized(node.columnsFrom, node.columns, MAXIMUM_GRID.columns),
        rows: sized(node.rowsFrom, node.rows, MAXIMUM_GRID.rows),
        ...(node.caption === undefined ? {} : { caption: withValues(node.caption, valueOf()) }),
    }
    const items = values.listOf(held, node.listId)

    return { type: 'grid', grid, items: Array.from({ length: grid.columns * grid.rows }, (_, index) => items[index] ?? '') }
}

/** A question's step, after the pages of a grid's caption too long for one: the grid keeps the last. */
export function captionPages(step: PlayerStep): PlayerStep[] {
    const texts = step.type === 'grid' && step.grid.caption !== undefined ? textPages(step.grid.caption) : []

    if (step.type !== 'grid' || texts.length < 2) {
        return [step]
    }
    const pages = pagesSaying(texts.slice(0, -1), step.grid.id).map(page => ({ type: 'page', page }) as const)

    return [...pages, { ...step, grid: { ...step.grid, caption: required(texts.at(-1)) } }]
}

/**
 * A place of a grid picked, from 1: the grid's counter takes its number and the marking counter 0, or, for a place
 * marked, the other way round.
 */
export function withCellPicked(values: PlaythroughValues, snapshot: PlayerSnapshot, grid: StoredGrid, number: number, isMark: boolean): PlayerSnapshot {
    const units = (counterId: string, wanted: boolean) => (wanted ? number : 0) * scaleOf(values.counterOf(counterId))

    return {
        ...snapshot,
        counters: {
            ...snapshot.counters,
            [grid.counterId]: units(grid.counterId, !isMark),
            ...(grid.markCounterId === undefined ? {} : { [grid.markCounterId]: units(grid.markCounterId, isMark) }),
        },
    }
}

/** A number kept within bounds. A highest bound below the lowest gives the lowest. */
export function within(units: number, minimum: number | null, maximum: number | null): number {
    const capped = maximum === null ? units : Math.min(units, maximum)

    return minimum === null ? capped : Math.max(capped, minimum)
}
