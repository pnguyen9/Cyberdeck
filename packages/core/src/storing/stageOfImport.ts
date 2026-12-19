import type { Environment, ProjectDocument, StageCommand } from '../format/storyFormat'
import { valueNamedIn } from '../format/valueTags'
import type { Directive, ImportResult, StoryNode } from '../importer/importTypes'
import { interpretStageDirective } from '../importer/stageDirectives'
import type { DecisionRegistry } from './decisionRegistry'
import type { ListReading } from './listReading'
import { StageRegistry } from './stageRegistry'

/** A stage directive as a command naming the registry's entries by identifier, creating those it names first. */
export function stageCommandOf(directive: Directive, registry: StageRegistry): StageCommand {
    const instruction = interpretStageDirective(directive, registry.vocabulary())

    if (instruction === null) {
        throw new Error(`Invalid stage directive [${directive.name}]: the import reported it as an error`)
    }
    return registry.resolve(instruction)
}

/**
 * The project's characters, backgrounds, music, sounds, illustrations and videos with those the import
 * names: shared pictures, the tiles of its grids, the buildings of its streets, its speakers, the characters it names in
 * its language, then its stage directives. Speakers come before tags, so that a character takes the name as written
 * for speech (`Marie`) and not as written in tags (`[enter: marie]`).
 */
export function stageOfImport(
    project: ProjectDocument,
    result: ImportResult,
    nodes: readonly StoryNode[],
    environment: Environment,
    decisions: DecisionRegistry,
    reading: ListReading,
): StageRegistry {
    // A tag may name a picture by a decision's value, `[card1: {Drawn}]`: its decision is looked up among those of the import.
    const registry = new StageRegistry(project, environment, name => decisions.get(name))

    for (const shared of result.sharedPictures ?? []) {
        registry.sharePictures(shared.name, shared.from)
    }
    addGridTiles(registry, nodes, decisions, reading)
    addStreetBuildings(registry, nodes)

    for (const node of nodes) {
        if (node.type === 'page' && node.speaker !== null) {
            registry.character(node.speaker)
        }
    }

    for (const named of result.characterNames ?? []) {
        registry.character(named.name)
    }

    for (const node of nodes) {
        if (node.type === 'page') {
            [...node.directivesBefore, ...node.inlineDirectives].forEach(directive => stageCommandOf(directive, registry))
        } else if (node.type === 'stage') {
            node.directives.forEach(directive => stageCommandOf(directive, registry))
        }
    }
    return registry
}

/**
 * A grid's tiles show the pictures of a character named like the values its list may hold: what
 * lists hold at first, what the story writes in them, and every value of a decision it copies there.
 */
function addGridTiles(registry: StageRegistry, nodes: readonly StoryNode[], decisions: DecisionRegistry, reading: ListReading) {
    const gridCharacters = nodes.flatMap(node => node.type === 'grid' && node.character !== null ? [node.character] : [])

    if (gridCharacters.length === 0) {
        return
    }
    const tileNames = tileNamesOf(nodes, decisions, reading)

    for (const characterName of gridCharacters) {
        const character = registry.character(characterName)

        tileNames.forEach(name => registry.expression(character, name))
    }
}

/** A street's buildings are the pictures of a character named like its options' values: `shopfront Chandler`. */
function addStreetBuildings(registry: StageRegistry, nodes: readonly StoryNode[]) {
    for (const node of nodes) {
        if (node.type === 'choice' && node.street !== undefined) {
            const character = registry.character(node.street)

            node.options.forEach(option => registry.expression(character, option.value))
        }
    }
}

function tileNamesOf(nodes: readonly StoryNode[], decisions: DecisionRegistry, reading: ListReading): Set<string> {
    const written = nodes.flatMap(node =>
        node.type === 'listAdd' ? [node.value] : node.type === 'set' && reading.splitPlace(node.decision) !== null ? [node.value] : [])

    return new Set([
        ...reading.lists.all().flatMap(list => list.initial),
        ...written.filter(value => valueNamedIn(value) === null).map(value => value.trim()),
        ...written.flatMap(value => {
            const braced = valueNamedIn(value)

            return braced === null ? [] : decisions.get(braced)?.values.map(decisionValue => decisionValue.name) ?? []
        }),
    ].filter(name => name !== ''))
}
