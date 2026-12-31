import { withoutPageBreaks } from '../format/textPages'
import { counterById, counterNameOf } from '../format/foeCounters'
import { writtenAmount } from '../format/counterNumbers'
import { listName, listPlaceText, listValueText } from '../format/lists'
import { cardName } from '../format/cardNames'
import { nameOf } from '../format/names'
import {
    DEFAULT_GAUGE_PLACE,
    type Counter,
    type DefinitionKind,
    type ProjectDocument,
    type StoredAskBound,
    type StoredAskCode,
    type StoredAskNumber,
    type StoredCopy,
    type StoredCount,
    type StoredDraw,
    type StoredGauge,
    type StoredGrid,
    type StoredListChange,
    type StoredObserve,
    type StoredPlaceParty,
    type StoredStopWalking,
    type StoredTake,
    type StoredWalk,
} from '../format/storyFormat'
import type { StoryWords } from './storyWords'

/** Short descriptions of what nodes do, in the words of the writing syntax, for the storyboard. */

export function describeAssignment(decisionId: string, valueId: string, project: ProjectDocument): string {
    const decision = project.decisions.find(candidate => candidate.id === decisionId)

    return `${decision?.name ?? '?'} = ${nameOf(decision?.values, valueId)}`
}

/** `Trust + 2`, `Trust − 1`, `Trust = 3`, `Weather = random 1–6`. */
export function describeCount(node: StoredCount, project: ProjectDocument): string {
    const counter = counterById(project, node.counterId)
    const name = counter?.name ?? '?'
    const amount = (units: number) => writtenAmount(units, counter ?? {})

    if (node.fromItem !== undefined) {
        return `${name} = ${listValueText({ type: 'item', ...node.fromItem }, project)}`
    }

    if (node.from !== undefined) {
        const value = counterValueText(node.from, project)

        return node.operation === 'set' ? `${name} = ${value}` : `${name} + ${value}`
    }
    return node.operation === 'set' ? `${name} = ${amount(node.amount)}`
        : node.operation === 'random' ? `${name} = random ${amount(node.amount)}–${amount(node.maximum ?? node.amount)}`
            : `${name} ${node.amount < 0 ? '−' : '+'} ${amount(Math.abs(node.amount))}`
}

/** `add: Trust 2`, `set: Trust = 3`, `set: Weather = random 1 6`: a counter's change as the tag is written. */
export function countTagText(node: StoredCount, project: ProjectDocument): string {
    const counter = counterById(project, node.counterId)
    const name = counter?.name ?? '?'
    // A number in the counter's units, as a tag writes it, with the decimals the counter keeps.
    const amount = (units: number) => writtenAmount(units, counter ?? {})
    const from = node.fromItem !== undefined ? listValueText({ type: 'item', ...node.fromItem }, project)
        : node.from === undefined ? null : counterValueText(node.from, project)

    return node.operation === 'add' ? `add: ${name} ${from ?? amount(node.amount)}`
        : node.operation === 'random' ? `set: ${name} = random ${amount(node.amount)} ${amount(node.maximum ?? node.amount)}`
            : `set: ${name} = ${from ?? amount(node.amount)}`
}

/** Another counter's value as a tag writes it: `{Bet}`, `-{Bet}`, `{Bet} * 2.5`. */
export function counterValueText(from: { counterId: string; factor: number }, project: ProjectDocument): string {
    const name = counterNameOf(project, from.counterId)
    const size = Math.abs(from.factor)

    return `${from.factor < 0 ? '-' : ''}{${name}}${size === 1 ? '' : ` * ${String(size)}`}`
}

/** `choice: Cell grid 4 × 4 from Shown with tile`, as the tag is written. */
export function describeGrid(node: StoredGrid, project: ProjectDocument): string {
    const counter = counterNameOf(project, node.counterId)
    const character = node.characterId === null ? null : nameOf(project.characters, node.characterId)
    const size = (counterId: string | undefined, written: number) =>
        counterId === undefined ? String(written) : `{${counterNameOf(project, counterId)}}`
    const marked = counterById(project, node.markCounterId)
    const marking = node.markCounterId === undefined ? '' : `, marking ${marked?.name ?? '?'}`
    const edgeToEdge = node.edgeToEdge === true ? ', edge to edge' : ''
    const grid = `${size(node.columnsFrom, node.columns)} × ${size(node.rowsFrom, node.rows)}`

    return `choice: ${counter} grid ${grid} from ${listName(node.listId, project)}${character === null ? '' : ` with ${character}`}${edgeToEdge}${marking}`
}

/** A list's change or a value taken from it, as the tag is written: `set: Board 3 = cat`, `shuffle: Board`. */
export function describeListNode(node: StoredListChange | StoredTake, project: ProjectDocument): string {
    const name = listName(node.listId, project)

    if (node.type === 'take') {
        const target = node.into
        const into = target.type === 'counter' ? counterById(project, target.counterId)?.name
            : project.decisions.find(decision => decision.id === target.decisionId)?.name

        return `take: ${into ?? '?'} = ${node.end} of ${name}`
    }

    switch (node.change.type) {
        case 'set':
            return `set: ${name} ${listPlaceText(node.change.place, project)} = ${listValueText(node.change.value, project)}`
        case 'add':
            return `add: ${name} = ${listValueText(node.change.value, project)}`
        case 'shuffle':
            return `shuffle: ${name}`
        case 'clear':
            return `unset: ${name}`
        case 'places':
            return `sort: ${name} = places of ${listName(node.change.fromListId, project)}, ${node.change.order} first`
        case 'members':
            return `sort: ${name} = members of the party`
    }
}

/** `Dealt = {Drawn}`, as the tag is written. */
export function describeCopy(node: StoredCopy, project: ProjectDocument): string {
    const name = (decisionId: string) => nameOf(project.decisions, decisionId)

    return `${name(node.decisionId)} = {${name(node.fromDecisionId)}}`
}

/** `Drawn = random`, `Drawn = random not in Dealt`, as the tag is written. */
export function describeDraw(node: StoredDraw, project: ProjectDocument): string {
    const name = (decisionId: string | null) => nameOf(project.decisions, decisionId)

    return `${name(node.decisionId)} = random${node.notInDecisionId === null ? '' : ` not in ${name(node.notInDecisionId)}`}`
}

/** A bound as written: a number with the decimals of the counter it bounds, or a counter in braces. */
function boundText(bound: StoredAskBound, counter: Counter | undefined, project: ProjectDocument): string {
    return bound.type === 'amount'
        ? writtenAmount(bound.amount, counter ?? {})
        : `{${counterNameOf(project, bound.counterId)}}`
}

/** ` as Énigme` after the name asked for, when the field shows another name; nothing otherwise. */
function shownAsText(shownAs: string | undefined): string {
    return shownAs === undefined ? '' : ` as ${shownAs}`
}

/** `ask number: Bet = 10, from 1 to {Money}`, as the tag is written. */
export function describeAskNumber(node: StoredAskNumber, project: ProjectDocument): string {
    const counter = counterById(project, node.counterId)
    const bound = (written: StoredAskBound | null) => written === null ? null : boundText(written, counter, project)
    const minimum = bound(node.minimum)
    const maximum = bound(node.maximum)
    const bounds = [...(minimum === null ? [] : [`from ${minimum}`]), ...(maximum === null ? [] : [`to ${maximum}`])].join(' ')

    const asked = `${counter?.name ?? '?'}${shownAsText(node.shownAs)}`

    return `ask number: ${asked} = ${writtenAmount(node.defaultAmount, counter ?? {})}${bounds === '' ? '' : `, ${bounds}`}`
}

/** `ask code: Vault door = swordfish | sword fish, exact`, as the tag is written. */
export function describeAskCode(node: StoredAskCode, project: ProjectDocument): string {
    const asked = `${nameOf(project.decisions, node.decisionId)}${shownAsText(node.shownAs)}`

    return `ask code: ${asked} = ${node.answers.join(' | ')}${node.exact === true ? ', exact' : ''}`
}

/**
 * `walk: Undercroft from S facing north, menu Camp`, or `walk: Undercroft` resuming, as the tag is written. `scenes` name
 * the menu's scene.
 */
export function describeWalk(node: StoredWalk, project: ProjectDocument, scenes: readonly { id: string; title: string | null }[] = []): string {
    const from = node.from === undefined ? '' : ` from ${node.from.letter} facing ${node.from.facing}`
    const menu = node.menuSceneId === undefined ? '' : `, menu ${scenes.find(scene => scene.id === node.menuSceneId)?.title ?? '?'}`

    return `walk: ${nameOf(project.dungeons, node.dungeonId)}${from}${menu}`
}

/** `stop walking: Fled`, as the tag is written. */
export function describeStopWalking(node: StoredStopWalking): string {
    return `stop walking: ${node.value}`
}

/** `observe`, `observe: otherwise "Nothing here."`, as the tag is written. */
export function describeObserve(node: StoredObserve): string {
    return node.otherwise === undefined ? 'observe' : `observe: otherwise ${quotedLine(node.otherwise)}`
}

/** A line between quotation marks, as dungeon sentences write it: curly ones when it holds a straight one. */
export function quotedLine(line: string): string {
    const written = withoutPageBreaks(line)

    return written.includes('"') ? `“${written}”` : `"${written}"`
}

/** `place party: Undercroft 6,2 facing west`, as the tag is written. */
export function describePlaceParty(node: StoredPlaceParty, project: ProjectDocument): string {
    const facing = node.facing === undefined ? '' : ` facing ${node.facing}`

    return `place party: ${nameOf(project.dungeons, node.dungeonId)} ${node.square}${facing}`
}

/**
 * `gauge: HP / {MaxHP} top right numbers = {Name}`, `gauge: Bryn HP / 30 on Bryn`, `gauge: XP / 15 on the party`, as the tag is
 * written. `gauge: none` takes every bar away.
 */
export function describeGauge(node: StoredGauge, project: ProjectDocument): string {
    const counter = counterById(project, node.counterId)

    if (node.counterId === null) {
        return 'gauge: none'
    }

    if (node.shown === null) {
        return `gauge: ${counter?.name ?? '?'} none`
    }
    const { maximum, place, color, numbers, label, characterId, letter, cardFrom, onParty } = node.shown
    const valueCard = cardFrom === undefined ? undefined : `{${nameOf(project.decisions, cardFrom)}}`
    const card = characterId === undefined
        ? undefined
        : valueCard ?? cardName(project.characters, { characterId, ...(letter === undefined ? {} : { letter }) })
    const onCharacter = onParty === true ? 'on the party' : characterId === undefined ? '' : `on ${card ?? '?'}`
    const corner = place === DEFAULT_GAUGE_PLACE || characterId !== undefined || onParty === true ? '' : place
    const words = [corner, color ?? '', numbers ? 'numbers' : '', onCharacter].filter(word => word !== '')
    const labelled = label === null ? '' : ` = ${label}`

    return `gauge: ${counter?.name ?? '?'} / ${boundText(maximum, counter, project)}${words.map(word => ` ${word}`).join('')}${labelled}`
}

/** `Confession: Accept | Refuse`, `Clues (several): Letter | Key`, `Trust: starts at 2`, `Whisper: italic, small`. */
export function describeDefinition(
    kind: DefinitionKind,
    definedId: string,
    project: ProjectDocument,
    words: StoryWords,
): string {
    if (kind === 'decision') {
        const decision = project.decisions.find(candidate => candidate.id === definedId)

        if (decision === undefined) {
            return '?'
        }
        const name = decision.multiple ? words.several(decision.name) : decision.name

        return words.holding(name, decision.values.map(value => value.name).join(' | '))
    }

    if (kind === 'counter') {
        const counter = project.counters.find(candidate => candidate.id === definedId)

        return counter === undefined ? '?' : words.holding(counter.name, words.startsAt(writtenAmount(counter.initial, counter)))
    }
    const style = project.styles.find(candidate => candidate.id === definedId)

    return style === undefined ? '?' : words.holding(style.name, style.properties.join(', ') || words.fromTheCss)
}

/** `Clues: no more Key`, or `Clues: none` when every value is taken away. */
export function describeUnset(
    decisionId: string,
    valueId: string | null,
    project: ProjectDocument,
    words: StoryWords,
): string {
    const decision = project.decisions.find(candidate => candidate.id === decisionId)

    return valueId === null
        ? words.holding(decision?.name ?? '?', words.none)
        : words.holding(decision?.name ?? '?', words.noMore(nameOf(decision?.values, valueId)))
}
