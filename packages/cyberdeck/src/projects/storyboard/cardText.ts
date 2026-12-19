import type { LevelElement, StoredChoiceOption, StoredCondition, StoredPage, StoredWalk } from '@cyberdeck/core'
import { MARKER_SYMBOLS } from '../session/markerSymbols'
import type { BlockElement, EditableEntry } from './storyboardTypes'
import type { WalkMap } from './walkMap'
import type { Messages } from '../../i18n/messages'

/** The storyboard's messages that word a card, a block's marks and the tree's lines. */
export type CardWords = Pick<
    Messages['storyboard'],
    | 'everyRouteEnds'
    | 'routesEnd'
    | 'neverReached'
    | 'neverStops'
    | 'loop'
    | 'block'
    | 'collapsedLoop'
    | 'collapsedBranches'
    | 'choice'
    | 'optionIf'
    | 'optionWithCondition'
    | 'optionOfferedOnlyIf'
    | 'moreOptions'
>

type ConditionText = (condition: StoredCondition) => string

/** How many routes of a block end inside it, as its mark says. Null when none does. */
export function endingMark(block: BlockElement, words: CardWords): string | null {
    if (block.allRoutesEnd) {
        return words.everyRouteEnds
    }
    return block.endingRouteCount === 0 ? null : words.routesEnd({ count: block.endingRouteCount })
}

/** Pages inside a block that no path reaches. A block that is itself unreached is already shown faded, so has no mark. */
export function unreachableMark(block: BlockElement, words: CardWords): string | null {
    return block.isUnreachable || block.unreachablePageCount === 0 ? null : words.neverReached({ count: block.unreachablePageCount })
}

/** A block's title, on its card and in the path above the grid: a loop's word, or a condition's first branch. */
export function blockTitle(kind: 'condition' | 'loop', firstBranchText: string, words: CardWords): string {
    return kind === 'loop' ? words.loop : words.block({ condition: firstBranchText })
}

/** A block shown as one stacked card names its kind: a loop, or branches. */
export function collapsedTitle(kind: 'condition' | 'loop', words: CardWords): string {
    return kind === 'loop' ? words.collapsedLoop : words.collapsedBranches
}

/** An entry in one short line, as a block open on its branches lists it: a page's text, a choice's word, a marker's text. */
export function entryLine(entry: EditableEntry, words: CardWords): string {
    if (entry.type === 'marker') {
        return entry.text
    }
    return entry.node.type === 'page' ? entry.node.text : words.choice
}

/** A note after a block's title, styled by its kind. */
export interface BlockMark {
    kind: 'ending' | 'unreachable'
    text: string
}

/** The notes after a block's title, in order: a loop that never stops, the routes ending inside, the pages never reached. */
export function blockMarks(block: BlockElement, words: CardWords): BlockMark[] {
    const ending = endingMark(block, words)
    const unreachable = unreachableMark(block, words)

    return [
        ...block.isEndless ? [{ kind: 'unreachable' as const, text: words.neverStops }] : [],
        ...ending === null ? [] : [{ kind: 'ending' as const, text: ending }],
        ...unreachable === null ? [] : [{ kind: 'unreachable' as const, text: unreachable }],
    ]
}

/** How many stage commands a page holds, before its text and inside it. */
export function stagingCount(page: StoredPage): number {
    return page.commandsBefore.length + page.inlineCommands.length
}

/**
 * A card has room for this many lines of options. Past them, it shows the first ones and how many
 * more there are.
 */
const OPTION_LINES = 3

/**
 * An option as a card shows it: its symbol (a clock for the one taken when time runs out), its
 * condition worded short, and the hint saying when it is offered.
 */
export interface CardOption {
    id: string
    symbol: '⏱' | '›'
    text: string
    condition: string | null
    hint: string | undefined
}

/** The options a card has room for, and the line saying how many more there are, null when all fit. */
export function cardOptions(
    options: readonly StoredChoiceOption[],
    conditionText: ConditionText,
    words: CardWords,
): { shown: CardOption[], more: string | null } {
    const fits = options.length <= OPTION_LINES
    const shown = fits ? options : options.slice(0, OPTION_LINES - 1)

    return {
        shown: shown.map(option => {
            const condition = option.condition === null ? null : conditionText(option.condition)

            return {
                id: option.id,
                symbol: option.timeout === true ? '⏱' as const : '›' as const,
                text: option.text,
                condition: condition === null ? null : words.optionIf({ condition }),
                hint: condition === null ? undefined : words.optionOfferedOnlyIf({ condition }),
            }
        }),
        more: fits ? null : words.moreOptions({ count: options.length - shown.length }),
    }
}

/** A choice's options on one line, each with its condition, the one taken when time runs out marked. */
export function optionsLine(options: readonly StoredChoiceOption[], conditionText: ConditionText, words: CardWords): string {
    return options
        .map(option => {
            const shown = option.condition === null
                ? option.text
                : words.optionWithCondition({ option: option.text, condition: conditionText(option.condition) })

            return `${option.timeout === true ? '⏱ ' : ''}${shown}`
        })
        .join(' / ')
}

/** The storyboard's messages a card of the grid is worded with. */
export type CardFaceWords = CardWords & Pick<Messages['storyboard'], 'choiceOf' | 'routes' | 'nothing' | 'walkMap'>

/** The words, names and colours a card of the grid is written with. */
export interface CardFaceLabels {
    words: CardFaceWords
    pageCount: (count: number) => string
    speakerName: (speakerId: string | null) => string | null
    decisionName: (decisionId: string) => string
    conditionText: ConditionText
    branchColor: (branch: string) => string | undefined
    /** The dungeon a walk goes into, drawn small, and its name. Null for a dungeon the project no longer has. */
    walkMapOf: (walk: StoredWalk) => { dungeon: string; map: WalkMap } | null
}

/** An element inside a block open on its branches, in one short line: a nested block, a card after its number, a marker. */
export interface CardMini {
    id: string
    kind: 'nested' | 'card' | 'marker'
    /** A card's number, shown strong before its line. Null for a nested block or a marker. */
    number: string | null
    text: string
    isUnreachable: boolean
}

/** A branch of a block open on its branches: its colour, its name for a condition, and what it holds. */
export interface CardRoute {
    key: string
    colour: string | undefined
    /** A condition's branch, starred when it always stops. Null for a loop's body. */
    name: string | null
    /** The note of a branch holding nothing, null when it holds something. */
    empty: string | null
    minis: CardMini[]
}

/** What an element of the grid shows inside its frame, every word ready: a walk shows its dungeon as a small map. */
export type CardFace =
    | { kind: 'page', number: string, speaker: string | null, text: string, staging: string | null }
    | { kind: 'choice', number: string, heading: string, options: { shown: CardOption[], more: string | null } }
    | { kind: 'marker', symbol: string | undefined, text: string }
    | { kind: 'walk', symbol: string | undefined, text: string, map: WalkMap | null, mapLabel: string }
    | { kind: 'stack', numbers: string, title: string, text: string, summary: string, marks: BlockMark[] }
    | { kind: 'open', title: string, numbers: string, marks: BlockMark[], routes: CardRoute[] }

function miniOf(inner: LevelElement, words: CardWords): CardMini {
    const { id, isUnreachable } = inner

    if (inner.kind === 'block') {
        return { id, kind: 'nested', number: null, text: `◆ ${String(inner.pageCount)}`, isUnreachable }
    }
    const { entry } = inner

    return entry.type === 'card'
        ? { id, kind: 'card', number: entry.number, text: entryLine(entry, words), isUnreachable }
        : { id, kind: 'marker', number: null, text: `${MARKER_SYMBOLS[entry.node.type] ?? ''} ${entry.text}`, isUnreachable }
}

function entryFace(entry: EditableEntry, labels: CardFaceLabels): CardFace {
    const { words } = labels

    if (entry.type === 'marker' && entry.node.type === 'walk') {
        const drawn = labels.walkMapOf(entry.node)

        return {
            kind: 'walk',
            symbol: MARKER_SYMBOLS.walk,
            text: entry.text,
            map: drawn?.map ?? null,
            mapLabel: drawn === null ? '' : words.walkMap({ dungeon: drawn.dungeon }),
        }
    }

    if (entry.type === 'marker') {
        return { kind: 'marker', symbol: MARKER_SYMBOLS[entry.node.type], text: entryLine(entry, words) }
    }
    const { node } = entry

    if (node.type === 'page') {
        const staging = stagingCount(node)

        return {
            kind: 'page',
            number: entry.number,
            speaker: labels.speakerName(node.speakerId),
            text: node.text,
            staging: staging > 0 ? `◧ ${String(staging)}` : null,
        }
    }
    const heading = words.choiceOf({ decision: labels.decisionName(node.decisionId) })

    return {
        kind: 'choice',
        number: entry.number,
        heading: node.timeLimitMs === undefined ? heading : `${heading} · ⏱`,
        options: cardOptions(node.options, labels.conditionText, words),
    }
}

function blockFace(block: BlockElement, labels: CardFaceLabels): CardFace {
    const { words } = labels
    const firstText = block.branches[0]?.text ?? ''
    const marks = blockMarks(block, words)
    const isCondition = block.node.type === 'condition'

    if (block.isCollapsed) {
        const pages = labels.pageCount(block.pageCount)

        return {
            kind: 'stack',
            numbers: block.numbers,
            title: collapsedTitle(block.node.type, words),
            text: firstText,
            summary: isCondition ? `${words.routes({ count: block.branches.length })} · ${pages}` : pages,
            marks,
        }
    }
    return {
        kind: 'open',
        title: blockTitle(block.node.type, firstText, words),
        numbers: block.numbers,
        marks,
        routes: block.branches.map(lane => ({
            key: lane.containerId ?? '',
            colour: labels.branchColor(lane.branch),
            name: isCondition ? `${lane.text ?? ''}${lane.stops ? ' ★' : ''}` : null,
            empty: lane.elements.length === 0 ? words.nothing : null,
            minis: lane.elements.map(inner => miniOf(inner, words)),
        })),
    }
}

/** What an element of the grid shows inside its frame: a page, a choice, a marker, or a block stacked or open on its branches. */
export function cardFace(element: LevelElement, labels: CardFaceLabels): CardFace {
    return element.kind === 'entry' ? entryFace(element.entry, labels) : blockFace(element, labels)
}
