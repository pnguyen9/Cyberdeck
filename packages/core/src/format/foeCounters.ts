import { cardName, cardNamed, shownCardName } from './cardNames'
import { normalizeName } from './names'
import { cardKey, type CardRef } from './stageFormat'
import type { Counter, FoeStat, ProjectDocument, StoredNode } from './storyFormat'
import { commandsOf } from './storyNodes'
import { valueNamedIn } from './valueTags'

/**
 * `[stats: Rat has HP 12, Speed 4]` gives each foe's card its own counters, `HP of Rat A`, and `[choice: Aim on foes]`
 * gives its decision the card picked. Neither is listed with the project's counters and decisions: their identifiers
 * are made from the card, so that every card of every character has them without a list growing with each letter.
 */

/** What reading a foe's counter needs of the project: the stats, the characters naming the cards, the decisions naming them by value. */
export type FoeCountersProject = Pick<ProjectDocument, 'foeStats' | 'characters' | 'decisions'>

const CARD_COUNTER = 'card-counter:'
const VALUE_CARD_COUNTER = 'value-card-counter:'
const CARD_VALUE = 'card:'
const STAT_SEPARATOR = '#'

/** The identifier of a card's counter, `HP of Rat A`. */
export function cardCounterId(card: CardRef, stat: string): string {
    return `${CARD_COUNTER}${cardKey(card)}${STAT_SEPARATOR}${normalizeName(stat)}`
}

/** The identifier of the counter of the card a decision's value names, `HP of {Aim}`, read as the story plays. */
export function valueCardCounterId(decisionId: string, stat: string): string {
    return `${VALUE_CARD_COUNTER}${decisionId}${STAT_SEPARATOR}${normalizeName(stat)}`
}

/** The decision's value naming a card picked on the cards, `[choice: Aim on foes]`. */
export function cardValueId(card: CardRef): string {
    return `${CARD_VALUE}${cardKey(card)}`
}

/** Whether a decision's value is a card picked on the cards, `[choice: Aim on foes]`, not one of the decision's own values. */
export function isCardValueId(valueId: string): boolean {
    return valueId.startsWith(CARD_VALUE)
}

function cardOfKey(key: string): CardRef {
    const [characterId = '', letter] = key.split('/')

    return letter === undefined ? { characterId } : { characterId, letter }
}

/** A foe's counter as its identifier says it: the card, or the decision whose value names it, and the stat's name, normalized. */
type ReadCardCounter = { card: CardRef; stat: string } | { decisionId: string; stat: string }

function readCardCounterId(counterId: string): ReadCardCounter | null {
    const prefix = [CARD_COUNTER, VALUE_CARD_COUNTER].find(candidate => counterId.startsWith(candidate))
    const separator = counterId.lastIndexOf(STAT_SEPARATOR)

    if (prefix === undefined || separator < prefix.length) {
        return null
    }
    const subject = counterId.slice(prefix.length, separator)
    const stat = counterId.slice(separator + 1)

    return prefix === CARD_COUNTER ? { card: cardOfKey(subject), stat } : { decisionId: subject, stat }
}

/**
 * An identifier as it reads once the entries' identifiers are changed, `changes` giving each new one by the old: changed
 * whole, or, for a foe card's counter or a card picked on the cards, through the character or the decision it is made
 * from. A change that rewrites stored documents by whole strings alone would leave those pointing at entries gone.
 */
export function identifierWithChanges(identifier: string, changes: ReadonlyMap<string, string>): string {
    const prefix = [CARD_VALUE, CARD_COUNTER, VALUE_CARD_COUNTER].find(candidate => identifier.startsWith(candidate))
    // The character or the decision comes first after the prefix, up to a card's letter or a stat's name.
    const inner = prefix === undefined ? undefined : /^[^/#]*/.exec(identifier.slice(prefix.length))?.[0]
    const changed = inner === undefined ? undefined : changes.get(inner)

    if (prefix === undefined || inner === undefined || changed === undefined) {
        return changes.get(identifier) ?? identifier
    }
    return `${prefix}${changed}${identifier.slice(prefix.length + inner.length)}`
}

/** Whether a counter's identifier is a foe card's, `HP of Rat A` or `HP of {Aim}`. */
export function isCardCounterId(counterId: string): boolean {
    return readCardCounterId(counterId) !== null
}

/** The decision whose value names the card of a foe's counter, `Aim` in `HP of {Aim}`. Undefined for any other counter. */
export function decisionNamingCardCounter(counterId: string): string | undefined {
    const read = readCardCounterId(counterId)

    return read !== null && 'decisionId' in read ? read.decisionId : undefined
}

/** The decisions whose values name the cards a node aims at: an effect, a frame or an overlay `on {Aim}`, a gauge on it, foes taken off by it. */
export function decisionsNamingCards(node: StoredNode): string[] {
    const gauge = node.type === 'gauge' && node.shown?.cardFrom !== undefined ? [node.shown.cardFrom] : []
    const commands = commandsOf(node).flatMap(command => command.type === 'removeFoes' ? command.cardsFrom ?? []
        : 'cardFrom' in command ? [command.cardFrom] : [])

    return [...gauge, ...commands]
}

/** A stat of a character, by name ignoring case. */
export function foeStatOf(project: Pick<ProjectDocument, 'foeStats'>, characterId: string, stat: string): FoeStat | undefined {
    return project.foeStats?.find(stats => stats.characterId === characterId)?.stats.find(candidate => normalizeName(candidate.name) === normalizeName(stat))
}

/** The first stat so named of any character: what a counter named by a value, `HP of {Aim}`, counts like. */
function anyFoeStat(project: Pick<ProjectDocument, 'foeStats'>, stat: string): FoeStat | undefined {
    return project.foeStats?.flatMap(stats => stats.stats).find(candidate => normalizeName(candidate.name) === normalizeName(stat))
}

/** The card a decision's value names: one picked on the cards, or a value named like a card, `Rat A`. */
export function cardOfValue(project: FoeCountersProject, decisionId: string, valueId: string | undefined): CardRef | undefined {
    if (valueId === undefined) {
        return undefined
    }

    if (isCardValueId(valueId)) {
        return cardOfKey(valueId.slice(CARD_VALUE.length))
    }
    const value = project.decisions.find(decision => decision.id === decisionId)?.values.find(candidate => candidate.id === valueId)

    return value === undefined ? undefined : cardNamed(project.characters, value.name)
}

/** The card a decision's value names as the decisions held say. */
export function cardHeldIn(project: FoeCountersProject, decisions: Readonly<Record<string, readonly string[]>>, decisionId: string): CardRef | undefined {
    return cardOfValue(project, decisionId, Object.hasOwn(decisions, decisionId) ? decisions[decisionId]?.[0] : undefined)
}

/**
 * The counter an identifier counts in as the decisions stand: `HP of {Aim}` is `HP of Rat A` while `Aim` holds Rat A.
 * Any other identifier is itself; one whose decision names no card is too, and holds nothing.
 */
export function counterIdHeld(project: FoeCountersProject, decisions: Readonly<Record<string, readonly string[]>>, counterId: string): string {
    const read = readCardCounterId(counterId)
    const card = read === null || !('decisionId' in read) ? undefined : cardHeldIn(project, decisions, read.decisionId)

    return read === null || card === undefined ? counterId : cardCounterId(card, read.stat)
}

/**
 * A foe card's counter as the project knows its counters: its name, `HP of Rat A` or `HP of {Aim}`, and the number its
 * stat starts at. Undefined for any other identifier, or a card of a character without that stat.
 */
export function cardCounterOf(project: FoeCountersProject, counterId: string): Counter | undefined {
    const read = readCardCounterId(counterId)

    if (read === null) {
        return undefined
    }

    if ('decisionId' in read) {
        const decision = project.decisions.find(candidate => candidate.id === read.decisionId)
        const stat = anyFoeStat(project, read.stat)

        return decision === undefined || stat === undefined ? undefined : counterOfStat(counterId, `${stat.name} of {${decision.name}}`, stat)
    }
    const stat = foeStatOf(project, read.card.characterId, read.stat)
    const card = cardName(project.characters, read.card)

    return stat === undefined || card === undefined ? undefined : counterOfStat(counterId, `${stat.name} of ${card}`, stat)
}

function counterOfStat(id: string, name: string, stat: FoeStat): Counter {
    return { id, name, initial: stat.initial, ...(stat.decimals === undefined ? {} : { decimals: stat.decimals }) }
}

/**
 * The foe card's counter a name names, `HP of Rat A`, or with a decision's value, `HP of {Aim}`: the stat before an
 * `of`, the card or the value after it. Undefined when no character's stats hold it.
 */
export function cardCounterNamed(project: FoeCountersProject, written: string): string | undefined {
    const name = written.trim().replace(/\s+/g, ' ')
    const splits = [...name.matchAll(/ of /gi)].map(match => ({ stat: name.slice(0, match.index), subject: name.slice(match.index + 4) }))

    for (const { stat, subject } of splits) {
        const decisionName = valueNamedIn(subject)
        const decision = decisionName === null ? undefined : project.decisions.find(candidate => normalizeName(candidate.name) === normalizeName(decisionName))
        const card = decisionName === null ? cardNamed(project.characters, subject) : undefined

        if (decision !== undefined && anyFoeStat(project, stat) !== undefined) {
            return valueCardCounterId(decision.id, stat)
        }

        if (card !== undefined && foeStatOf(project, card.characterId, stat) !== undefined) {
            return cardCounterId(card, stat)
        }
    }
    return undefined
}

/** Whether a name is a stat's before an `of`, `HP of Rat A` with `HP` among the stats' names (normalized): a foe card's counter. */
export function namesFoeStat(statNames: ReadonlySet<string>, name: string): boolean {
    const written = name.trim().replace(/\s+/g, ' ')

    return [...written.matchAll(/ of /gi)].some(match => statNames.has(normalizeName(written.slice(0, match.index))))
}

/** A character's stats as names, before the import stores them: the character's name and its stats', as written. */
export interface StatsNamed {
    character: string
    stats: readonly string[]
}

/**
 * Whether a name is a foe card's counter, as an import checks it before storing: a stat before an `of`, and after it a
 * card of a character with that stat, `HP of Rat A`, or a decision's value, `HP of {Aim}`.
 */
export function isFoeCounterName(statsNamed: readonly StatsNamed[], isDecision: (name: string) => boolean, name: string): boolean {
    const written = name.trim().replace(/\s+/g, ' ')
    const hasStat = (stats: StatsNamed, stat: string) => stats.stats.some(candidate => normalizeName(candidate) === normalizeName(stat))

    return [...written.matchAll(/ of /gi)].some(match => {
        const stat = written.slice(0, match.index)
        const subject = written.slice(match.index + 4)
        const decision = valueNamedIn(subject)
        const characters = statsNamed.filter(stats => hasStat(stats, stat)).map(stats => ({ id: stats.character, name: stats.character }))

        return decision === null ? cardNamed(characters, subject) !== undefined : characters.length > 0 && isDecision(decision)
    })
}

/** The counters of a card's stats, by identifier: those its card enters the row with. */
export function cardCounterIdsOf(project: Pick<ProjectDocument, 'foeStats'>, card: CardRef): string[] {
    return (project.foeStats?.find(stats => stats.characterId === card.characterId)?.stats ?? []).map(stat => cardCounterId(card, stat.name))
}

/** A card value's name as written, `Rat A`, and as players read it in the language the project is read in. */
export function cardValueNames(project: ProjectDocument, valueId: string): { name: string; shown: string } | undefined {
    if (!isCardValueId(valueId)) {
        return undefined
    }
    const card = cardOfKey(valueId.slice(CARD_VALUE.length))
    const name = cardName(project.characters, card)
    const shown = shownCardName(project, card)

    return name === undefined || shown === undefined ? undefined : { name, shown }
}

/** A counter of the project, or a foe card's, by identifier. */
export function counterById(project: FoeCountersProject & Pick<ProjectDocument, 'counters'>, counterId: string | null | undefined): Counter | undefined {
    return counterId === null || counterId === undefined
        ? undefined
        : project.counters.find(counter => counter.id === counterId) ?? cardCounterOf(project, counterId)
}

/** A counter's name, a foe card's included, `HP of Rat A`: `?` when there is none, so that a description still reads. */
export function counterNameOf(project: FoeCountersProject & Pick<ProjectDocument, 'counters'>, counterId: string | null | undefined): string {
    return counterById(project, counterId)?.name ?? '?'
}
