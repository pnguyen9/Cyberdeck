import { shownCardName } from '../format/cardNames'
import { cardCounterIdsOf, cardHeldIn, cardValueId, counterIdHeld, type FoeCountersProject } from '../format/foeCounters'
import {
    cardKey,
    FOE_LETTERS,
    type CardRef,
    type CardRow,
    type CharacterPicture,
    type ProjectDocument,
    type StageCommand,
    type StoredGauge,
} from '../format/storyFormat'
import { omit, withoutEntry } from '../shared/omit'

/** A foe's card as the stage holds it: its character's picture, and its letter when its character is in the row more than once. */
export interface FoeOnStage extends CharacterPicture {
    letter?: string
}

/** The foes of `[foes: Rat, Rat, Bat]` as cards: each character there more than once lettered in order, `Rat A`, `Rat B`. */
export function letteredFoes(members: readonly CharacterPicture[]): FoeOnStage[] {
    const counts = new Map<string, number>()

    members.forEach(member => counts.set(member.characterId, (counts.get(member.characterId) ?? 0) + 1))
    const lettered = new Map<string, number>()

    return members.map(member => {
        if ((counts.get(member.characterId) ?? 0) < 2) {
            return { ...member }
        }
        const index = lettered.get(member.characterId) ?? 0

        lettered.set(member.characterId, index + 1)
        return { ...member, letter: FOE_LETTERS.charAt(Math.min(index, FOE_LETTERS.length - 1)) }
    })
}

/**
 * The foes with one more card at the end, `[foes: add Rat]`, lettered as `[foes]` would letter the whole row: a lone Rat
 * becomes Rat A as Rat B enters. With Rat B left alone, the new card takes the letter after the last one there, Rat C.
 * The row stays as it is when its character already holds the last letter.
 */
export function withFoeAdded(foes: readonly FoeOnStage[], member: CharacterPicture): readonly FoeOnStage[] {
    const same = foes.filter(foe => foe.characterId === member.characterId)
    const lastLetter = Math.max(-1, ...same.map(foe => foe.letter === undefined ? 0 : FOE_LETTERS.indexOf(foe.letter)))

    if (same.length === 0) {
        return [...foes, { ...member }]
    }

    if (lastLetter >= FOE_LETTERS.length - 1) {
        return foes
    }
    const lettered = foes.map(foe => foe.characterId === member.characterId && foe.letter === undefined ? { ...foe, letter: FOE_LETTERS.charAt(0) } : foe)

    return [...lettered, { ...member, letter: FOE_LETTERS.charAt(lastLetter + 1) }]
}

/**
 * The counters of the foes' cards, `[stats]`, as cards enter the row: a card entering starts at its stats, and a lone
 * card lettered as another of its character enters, Rat becoming Rat A, keeps what it held. Cards already there keep
 * theirs.
 */
export function countersAsFoesEnter(
    counters: Readonly<Record<string, number>>,
    before: readonly CardRef[],
    after: readonly CardRef[],
    project: Pick<ProjectDocument, 'foeStats'>,
): Readonly<Record<string, number>> {
    const keysBefore = new Set(before.map(cardKey))
    let changed = counters

    for (const card of after.filter(candidate => !keysBefore.has(cardKey(candidate)))) {
        const lone = { characterId: card.characterId }
        const wasLone = card.letter === FOE_LETTERS.charAt(0) && keysBefore.has(cardKey(lone)) && !after.some(other => isCard(other, lone))
        const ids = cardCounterIdsOf(project, card)
        const formerIds = cardCounterIdsOf(project, lone)

        ids.forEach((counterId, index) => {
            const formerId = formerIds[index] ?? ''

            changed = wasLone && Object.hasOwn(changed, formerId)
                ? { ...withoutEntry(changed, formerId), [counterId]: changed[formerId] ?? 0 }
                : withoutEntry(changed, counterId)
        })
    }
    return changed
}

/** Whether a card is the one named: the same character, and the same letter or none on both. */
export function isCard(card: CardRef, named: CardRef): boolean {
    return card.characterId === named.characterId && card.letter === named.letter
}

/** The foes without those named, `[foes: remove Rat A]`: the others keep their letters. */
export function withoutFoes(foes: readonly FoeOnStage[], removed: readonly CardRef[]): readonly FoeOnStage[] {
    return foes.filter(foe => !removed.some(named => isCard(foe, named)))
}

/** The foes with every card of a character showing the picture it changes to, as `[Rat: hurt]` changes it on the stage. */
export function withFoePicture(foes: readonly FoeOnStage[], picture: CharacterPicture): readonly FoeOnStage[] {
    return foes.some(foe => foe.characterId === picture.characterId)
        ? foes.map(foe => foe.characterId === picture.characterId ? { ...foe, expressionId: picture.expressionId } : foe)
        : foes
}

/** A card a choice on cards may offer: its name as players read it, `Rat A`, and the decision's value picking it gives. */
export interface CardOffered {
    name: string
    valueId: string
}

/** The cards a row shows now, as a choice on them offers them: each named as players read it, and the value picking it gives. */
export function cardsOffered(stage: { party: readonly CardRef[]; foes: readonly CardRef[] }, row: CardRow, project: ProjectDocument): CardOffered[] {
    return (row === 'party' ? stage.party : stage.foes).flatMap(card => {
        const name = shownCardName(project, card)

        return name === undefined ? [] : [{ name, valueId: cardValueId(card) }]
    })
}

/**
 * The command as it plays, its cards those decisions' values name now: `[flash: red on {Aim}]` on the card `Aim` holds,
 * `[foes: add {Kind}]` adding the character `Kind` holds. Null when a value names no card, or no character: nothing plays.
 */
export function withCardsChosen(
    command: StageCommand,
    project: FoeCountersProject,
    decisions: Readonly<Record<string, readonly string[]>>,
): StageCommand | null {
    switch (command.type) {
        case 'shake':
        case 'flash':
        case 'frame':
        case 'overlay': {
            const card = command.cardFrom === undefined ? undefined : cardHeldIn(project, decisions, command.cardFrom)

            return command.cardFrom === undefined ? command : card === undefined ? null : { ...omit(command, 'cardFrom', 'letter'), ...card } as StageCommand
        }
        case 'removeFoes': {
            const cards = (command.cardsFrom ?? []).map(decisionId => cardHeldIn(project, decisions, decisionId))

            return command.cardsFrom === undefined
                ? command
                : { type: 'removeFoes', foes: [...command.foes, ...cards.filter(card => card !== undefined)] }
        }
        case 'addFoe': {
            const valueId = command.byValue === undefined || !Object.hasOwn(decisions, command.byValue.decisionId)
                ? undefined
                : decisions[command.byValue.decisionId]?.[0]
            const member = valueId === undefined ? undefined : command.byValue?.members[valueId]

            return command.byValue === undefined ? command : member === undefined ? null : { type: 'addFoe', member }
        }
        default:
            return command
    }
}

/**
 * The gauge as it is shown, on the card and of the counter decisions' values name now: `[gauge: HP of {Aim} / 12 on {Aim}]`
 * stays on the card `Aim` held then, whatever `Aim` holds later.
 */
export function gaugeWithCardChosen(
    node: StoredGauge,
    project: FoeCountersProject,
    decisions: Readonly<Record<string, readonly string[]>>,
): StoredGauge {
    const cardFrom = node.shown?.cardFrom
    const card = cardFrom === undefined ? undefined : cardHeldIn(project, decisions, cardFrom)
    const counterId = node.counterId === null ? null : counterIdHeld(project, decisions, node.counterId)
    const shown = node.shown === null || cardFrom === undefined ? node.shown : { ...omit(node.shown, 'cardFrom', 'letter', 'characterId'), ...card }

    return counterId === node.counterId && shown === node.shown ? node : { ...node, counterId, shown }
}
