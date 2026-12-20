import { cardName } from '../format/cardNames'
import { cardOfValue } from '../format/foeCounters'
import { findNamed, normalizeName } from '../format/names'
import type { Character } from '../format/stageFormat'
import type { ChapterDocument, DecisionValue, ProjectDocument, StageCommand, StoredNode } from '../format/storyFormat'
import { commandsOf, flattenStoredNodes } from '../format/storyNodes'
import { picturesOfValue } from '../format/valueTags'

/**
 * The pictures and cards the story finds by a decision's value's name as it plays: the expression `[enter: Rat
 * attack-{Foe}]` shows, a street's building, a grid's tile, the foe `[foes: add {Kind}]` brings in, the card `on {Aim}`
 * strikes. Renaming the value leaves them named as they are, so the story stops finding them under the new name.
 */
export type ValuePicture =
    | { kind: 'background' | 'illustration' | 'character'; name: string }
    | { kind: 'expression'; character: string; name: string }

/** The pictures and cards named after the value, each once, in the order the story first names them. */
export function picturesNamedByValue(project: ProjectDocument, documents: readonly ChapterDocument[], decisionId: string, valueId: string): ValuePicture[] {
    const value = project.decisions.find(decision => decision.id === decisionId)?.values.find(candidate => candidate.id === valueId)

    if (value === undefined) {
        return []
    }
    const nodes = documents.flatMap(document => flattenStoredNodes(document.nodes))
    const listsGiven = new Set(nodes.flatMap(node => listGivenValue(node, decisionId)))
    const found = nodes.flatMap(node => [
        ...commandsOf(node).flatMap(command => commandPictures(command, project, decisionId, value)),
        ...nodePictures(node, project, decisionId, value, listsGiven),
    ])
    const cardsFromValue = nodes.some(node => namesCardByValue(node, decisionId))
    const card = cardsFromValue ? cardOfValue(project, decisionId, valueId) : undefined
    const cardShown = card === undefined ? undefined : cardName(project.characters, card)
    const all = cardShown === undefined ? found : [...found, { kind: 'character' as const, name: cardShown }]

    return [...new Map(all.map(picture => [JSON.stringify(picture), picture])).values()]
}

/** The pictures a tag shows by the value: those of a tag choosing by the decision, and the foe it brings in by it. */
function commandPictures(command: StageCommand, project: ProjectDocument, decisionId: string, value: DecisionValue): ValuePicture[] {
    if (command.type === 'addFoe') {
        const member = command.byValue?.decisionId === decisionId ? command.byValue.members[value.id] : undefined
        const character = member === undefined ? undefined : project.characters.find(candidate => candidate.id === member.characterId)

        return character === undefined || normalizeName(character.name) !== normalizeName(value.name) ? [] : [{ kind: 'character', name: character.name }]
    }

    if (!('from' in command) || command.from !== decisionId) {
        return []
    }
    const pictures = picturesOfValue(command, project, value.name)

    switch (command.type) {
        case 'background':
        case 'illustration':
            return pictures.map(picture => ({ kind: command.type, name: picture.name }))
        case 'enter':
        case 'expression': {
            const character = project.characters.find(candidate => candidate.id === command.characterId)

            return character === undefined ? [] : pictures.map(picture => ({ kind: 'expression', character: character.name, name: picture.name }))
        }
    }
}

/** A street's building for the value, among its options, and a grid's tile, over a list the value is put in. */
function nodePictures(node: StoredNode, project: ProjectDocument, decisionId: string, value: DecisionValue, listsGiven: ReadonlySet<string>): ValuePicture[] {
    const isStreetOfValue = node.type === 'choice' && node.decisionId === decisionId && node.options.some(option => option.valueId === value.id)
    const characterId = isStreetOfValue ? node.streetCharacterId : node.type === 'grid' && listsGiven.has(node.listId) ? node.characterId : null
    const character = characterId == null ? undefined : project.characters.find(candidate => candidate.id === characterId)

    return expressionNamed(character, value.name)
}

function expressionNamed(character: Character | undefined, name: string): ValuePicture[] {
    const expression = character === undefined ? undefined : findNamed(character.expressions, name)

    return character === undefined || expression === undefined ? [] : [{ kind: 'expression', character: character.name, name: expression.name }]
}

/** The list a node puts the decision's value in, `[add: Board = {Cell}]`. */
function listGivenValue(node: StoredNode, decisionId: string): string[] {
    return node.type === 'list' && node.change.type !== 'shuffle' && node.change.type !== 'clear' && node.change.type !== 'places'
        && node.change.value.type === 'decision' && node.change.value.decisionId === decisionId
        ? [node.listId]
        : []
}

/** Whether a node names a card by the decision's value: an effect, a frame or an overlay `on {Aim}`, a gauge on it, foes taken off by it. */
function namesCardByValue(node: StoredNode, decisionId: string): boolean {
    if (node.type === 'gauge' && node.shown?.cardFrom === decisionId) {
        return true
    }
    return commandsOf(node).some(command => ('cardFrom' in command && command.cardFrom === decisionId)
        || (command.type === 'removeFoes' && (command.cardsFrom ?? []).includes(decisionId)))
}
